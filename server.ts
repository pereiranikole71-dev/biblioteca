import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express, { type NextFunction, type Request, type Response } from 'express';
import {
  db,
  getApprovedReviewsForBook,
  getBookById,
  getBookSuggestions,
  getCategoriesSummary,
  getModerationMode,
  queryBooks,
  UPLOADS_DIR,
} from './server/db.ts';
import type { BookStatus, ModerationMode, ReviewStatus, SuggestionStatus } from './src/types.ts';

dotenv.config();

const PORT = 3000;
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const TOKEN_TTL_MS = 12 * 60 * 60 * 1000;

const VALID_BOOK_STATUSES: ReadonlySet<BookStatus> = new Set(['Disponível', 'Emprestado', 'Indisponível']);
const VALID_REVIEW_STATUSES: ReadonlySet<ReviewStatus> = new Set(['Aprovada', 'Pendente', 'Oculta']);
const VALID_SUGGESTION_STATUSES: ReadonlySet<SuggestionStatus> = new Set([
  'Em análise',
  'Aprovada',
  'Já no acervo',
  'Recusada',
]);

interface AdminSessionPayload {
  role: 'admin';
  username: string;
  displayName: string;
  exp: number;
}

interface StudentSessionPayload {
  role: 'student';
  studentId: number;
  name: string;
  email: string;
  gradeOrCourse: string;
  exp: number;
}

type SessionPayload = AdminSessionPayload | StudentSessionPayload;

interface AuthenticatedRequest extends Request {
  admin?: AdminSessionPayload;
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, originalHex] = parts;
  const derived = crypto.scryptSync(password, salt, 64);
  const original = Buffer.from(originalHex, 'hex');
  if (derived.length !== original.length) return false;
  return crypto.timingSafeEqual(derived, original);
}

function signSessionToken(payload: SessionPayload): string {
  const data = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(data).digest('base64url');
  return `${data}.${sig}`;
}

function verifySessionToken(token: string): SessionPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [data, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(data).digest('base64url');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(data, 'base64url').toString('utf8')) as SessionPayload;
    if (!parsed || typeof parsed.exp !== 'number' || Date.now() > parsed.exp) {
      return null;
    }
    if (parsed.role === 'admin' && typeof parsed.username === 'string') {
      return parsed;
    }
    if (parsed.role === 'student' && typeof parsed.studentId === 'number' && typeof parsed.email === 'string') {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

function extractBearerAdmin(req: Request): AdminSessionPayload | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  if (!token) return null;
  const parsed = verifySessionToken(token);
  return parsed && parsed.role === 'admin' ? parsed : null;
}

function extractBearerStudent(req: Request): StudentSessionPayload | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  const token = header.slice(7).trim();
  if (!token) return null;
  const parsed = verifySessionToken(token);
  return parsed && parsed.role === 'student' ? parsed : null;
}

function requireAdmin(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const admin = extractBearerAdmin(req);
  if (!admin) {
    res.status(401).json({ error: 'Sessão administrativa expirada ou não autenticada.' });
    return;
  }
  req.admin = admin;
  next();
}

function sanitizeCoverUrl(rawUrl: unknown): string | null {
  if (typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 500) return null;
  if (
    trimmed.startsWith('/src/assets/images/') ||
    trimmed.startsWith('/assets/aistudio/') ||
    trimmed.startsWith('/covers/') ||
    trimmed.startsWith('/uploads/')
  ) {
    if (trimmed.includes('..')) return null;
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return null;
  }
  return null;
}

function validateBookInput(body: Record<string, unknown>) {
  const title = typeof body.title === 'string' ? body.title.trim() : '';
  const author = typeof body.author === 'string' ? body.author.trim() : '';
  const publisher = typeof body.publisher === 'string' ? body.publisher.trim() : '';
  const publication_year = Number(body.publication_year);
  const pages = Number(body.pages);
  const isbn = typeof body.isbn === 'string' ? body.isbn.trim() : '';
  const category = typeof body.category === 'string' ? body.category.trim() : '';
  const genre = typeof body.genre === 'string' ? body.genre.trim() : '';
  const synopsis = typeof body.synopsis === 'string' ? body.synopsis.trim() : '';
  const cover_url = sanitizeCoverUrl(body.cover_url);
  const status = typeof body.status === 'string' && VALID_BOOK_STATUSES.has(body.status as BookStatus)
    ? (body.status as BookStatus)
    : 'Disponível';
  const shelf_location = typeof body.shelf_location === 'string' ? body.shelf_location.trim() : '';
  const edition = typeof body.edition === 'string' ? body.edition.trim() : '';
  const language = typeof body.language === 'string' && body.language.trim() ? body.language.trim() : 'Português';
  const featured = body.featured ? 1 : 0;

  if (!title || title.length > 200) return { error: 'Informe um título válido (até 200 caracteres).' };
  if (!author || author.length > 160) return { error: 'Informe o nome do autor (até 160 caracteres).' };
  if (!publisher || publisher.length > 160) return { error: 'Informe a editora (até 160 caracteres).' };
  if (!Number.isInteger(publication_year) || publication_year < 1000 || publication_year > 2100) {
    return { error: 'Informe um ano de publicação válido.' };
  }
  if (!Number.isInteger(pages) || pages < 1 || pages > 20000) {
    return { error: 'Informe um número de páginas válido.' };
  }
  if (!category || category.length > 80) return { error: 'Informe uma categoria literária válida.' };
  if (!genre || genre.length > 80) return { error: 'Informe o gênero literário.' };
  if (!synopsis || synopsis.length < 15 || synopsis.length > 4000) {
    return { error: 'A sinopse deve ter entre 15 e 4000 caracteres.' };
  }
  if (!cover_url) {
    return { error: 'Informe uma URL de capa válida (https://) ou envie uma imagem de capa.' };
  }

  return {
    data: {
      title,
      author,
      publisher,
      publication_year,
      pages,
      isbn: isbn.slice(0, 40),
      category,
      genre,
      synopsis,
      cover_url,
      status,
      shelf_location: shelf_location.slice(0, 140),
      edition: edition.slice(0, 120),
      language: language.slice(0, 60),
      featured,
    },
  };
}

function hasEnvAdminPasscode(): boolean {
  return Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0);
}

function countDbAdmins(): number {
  const row = db.prepare('SELECT COUNT(*) as total FROM admin_users').get() as { total: number };
  return Number(row.total);
}

async function startServer() {
  const app = express();

  app.disable('x-powered-by');
  app.use(express.json({ limit: '5mb' }));

  app.use('/uploads', express.static(UPLOADS_DIR, {
    fallthrough: false,
    setHeaders: (res) => {
      res.setHeader('X-Content-Type-Options', 'nosniff');
    },
  }));

  // --- Public Catalog Routes ---

  app.get('/api/highlights', (_req, res) => {
    const featured = queryBooks({ featured: true }).slice(0, 4);
    const recent = queryBooks({ sort: 'recent' }).slice(0, 4);
    const topRated = queryBooks({ sort: 'top-rated' })
      .filter((b) => b.review_count > 0)
      .slice(0, 4);
    const categories = getCategoriesSummary();

    const bookCounts = db.prepare(`
      SELECT
        COUNT(*) as totalBooks,
        SUM(CASE WHEN status = 'Disponível' THEN 1 ELSE 0 END) as availableBooks
      FROM books
    `).get() as { totalBooks: number; availableBooks: number };

    const reviewCount = db
      .prepare("SELECT COUNT(*) as totalReviews FROM reviews WHERE status = 'Aprovada'")
      .get() as { totalReviews: number };

    res.json({
      featured,
      recent,
      topRated,
      categories,
      stats: {
        totalBooks: Number(bookCounts.totalBooks || 0),
        availableBooks: Number(bookCounts.availableBooks || 0),
        totalCategories: categories.length,
        totalReviews: Number(reviewCount.totalReviews || 0),
      },
    });
  });

  app.get('/api/categories', (_req, res) => {
    res.json({ categories: getCategoriesSummary() });
  });

  app.get('/api/books', (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q : undefined;
    const category = typeof req.query.category === 'string' ? req.query.category : undefined;
    const status = typeof req.query.status === 'string' ? req.query.status : undefined;
    const sort = typeof req.query.sort === 'string' ? req.query.sort : 'recent';
    const featured = req.query.featured === '1' || req.query.featured === 'true';

    const books = queryBooks({ q, category, status, sort, featured });
    res.json({ books });
  });

  app.get('/api/books/:id', (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Identificador de obra inválido.' });
      return;
    }

    const book = getBookById(id);
    if (!book) {
      res.status(404).json({ error: 'Livro não encontrado no acervo.' });
      return;
    }

    const reviews = getApprovedReviewsForBook(id);
    const breakdownCounts = db
      .prepare(`
        SELECT rating, COUNT(*) as count
        FROM reviews
        WHERE book_id = ? AND status = 'Aprovada'
        GROUP BY rating
      `)
      .all(id) as Array<{ rating: number; count: number }>;

    const countMap = new Map<number, number>();
    for (const row of breakdownCounts) {
      countMap.set(Number(row.rating), Number(row.count));
    }

    const breakdown = [5, 4, 3, 2, 1].map((stars) => ({
      stars,
      count: countMap.get(stars) || 0,
    }));

    res.json({
      book,
      reviews,
      breakdown,
      moderationMode: getModerationMode(),
    });
  });

  app.post('/api/books/:id/reviews', (req, res) => {
    const bookId = Number(req.params.id);
    if (!Number.isInteger(bookId) || bookId <= 0) {
      res.status(400).json({ error: 'Identificador de obra inválido.' });
      return;
    }

    const book = getBookById(bookId);
    if (!book) {
      res.status(404).json({ error: 'Livro não encontrado no acervo.' });
      return;
    }

    const reviewerName = typeof req.body?.reviewer_name === 'string' ? req.body.reviewer_name.trim() : '';
    const comment = typeof req.body?.comment === 'string' ? req.body.comment.trim() : '';
    const rating = Number(req.body?.rating);

    if (!reviewerName || reviewerName.length < 2 || reviewerName.length > 80) {
      res.status(400).json({ error: 'Informe seu nome (entre 2 e 80 caracteres).' });
      return;
    }
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      res.status(400).json({ error: 'Selecione uma nota de 1 a 5 estrelas.' });
      return;
    }
    if (!comment || comment.length < 5 || comment.length > 1500) {
      res.status(400).json({ error: 'O comentário deve ter entre 5 e 1500 caracteres.' });
      return;
    }

    const mode = getModerationMode();
    const status: ReviewStatus = mode === 'manual' ? 'Pendente' : 'Aprovada';
    const createdAt = new Date().toISOString();

    const result = db
      .prepare(`
        INSERT INTO reviews (book_id, reviewer_name, rating, comment, status, created_at)
        VALUES (?, ?, ?, ?, ?, ?)
      `)
      .run(bookId, reviewerName, rating, comment, status, createdAt);

    res.status(201).json({
      review: {
        id: Number(result.lastInsertRowid),
        book_id: bookId,
        reviewer_name: reviewerName,
        rating,
        comment,
        status,
        created_at: createdAt,
      },
      pendingModeration: status === 'Pendente',
    });
  });

  // --- Admin Auth Routes ---

  app.get('/api/admin/auth-status', (req, res) => {
    const envConfigured = hasEnvAdminPasscode();
    const needsSetup = !envConfigured && countDbAdmins() === 0;
    const admin = extractBearerAdmin(req);

    res.json({
      needsSetup,
      envConfigured,
      authenticated: Boolean(admin),
      admin: admin ? { username: admin.username, displayName: admin.displayName } : null,
    });
  });

  app.post('/api/admin/bootstrap', (req, res) => {
    if (hasEnvAdminPasscode() || countDbAdmins() > 0) {
      res.status(409).json({ error: 'A conta do regente já foi configurada.' });
      return;
    }

    const username = typeof req.body?.username === 'string' ? req.body.username.trim().toLowerCase() : '';
    const displayName = typeof req.body?.displayName === 'string' ? req.body.displayName.trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!username || username.length < 3 || username.length > 40 || !/^[a-z0-9._-]+$/.test(username)) {
      res.status(400).json({ error: 'Usuário inválido (use 3 a 40 letras minúsculas, números ou . _ -).' });
      return;
    }
    if (!displayName || displayName.length < 2 || displayName.length > 80) {
      res.status(400).json({ error: 'Informe o nome completo do regente.' });
      return;
    }
    if (password.length < 8 || password.length > 128) {
      res.status(400).json({ error: 'A senha deve possuir no mínimo 8 caracteres.' });
      return;
    }

    const passwordHash = hashPassword(password);
    const createdAt = new Date().toISOString();

    db.prepare(`
      INSERT INTO admin_users (username, display_name, password_hash, created_at)
      VALUES (?, ?, ?, ?)
    `).run(username, displayName, passwordHash, createdAt);

    const token = signSessionToken({
      role: 'admin',
      username,
      displayName,
      exp: Date.now() + TOKEN_TTL_MS,
    });

    res.status(201).json({
      token,
      admin: { username, displayName },
    });
  });

  app.post('/api/admin/login', (req, res) => {
    const usernameInput = typeof req.body?.username === 'string' ? req.body.username.trim().toLowerCase() : '';
    const passwordInput = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!usernameInput || !passwordInput) {
      res.status(400).json({ error: 'Informe usuário e senha para acessar.' });
      return;
    }

    const envPasscode = process.env.ADMIN_PASSCODE?.trim();
    const envUsername = (process.env.ADMIN_USERNAME?.trim() || 'regente').toLowerCase();

    if (envPasscode) {
      const passBuf = Buffer.from(passwordInput, 'utf8');
      const expectedBuf = Buffer.from(envPasscode, 'utf8');
      const userMatches = usernameInput === envUsername;
      const passMatches =
        passBuf.length === expectedBuf.length && crypto.timingSafeEqual(passBuf, expectedBuf);

      if (userMatches && passMatches) {
        const token = signSessionToken({
          role: 'admin',
          username: envUsername,
          displayName: 'Regente da Biblioteca',
          exp: Date.now() + TOKEN_TTL_MS,
        });
        res.json({
          token,
          admin: { username: envUsername, displayName: 'Regente da Biblioteca' },
        });
        return;
      }
    }

    const adminRow = db
      .prepare('SELECT username, display_name, password_hash FROM admin_users WHERE username = ?')
      .get(usernameInput) as { username: string; display_name: string; password_hash: string } | undefined;

    if (!adminRow || !verifyPassword(passwordInput, adminRow.password_hash)) {
      res.status(401).json({ error: 'Usuário ou senha inválidos.' });
      return;
    }

    const token = signSessionToken({
      role: 'admin',
      username: adminRow.username,
      displayName: adminRow.display_name,
      exp: Date.now() + TOKEN_TTL_MS,
    });

    res.json({
      token,
      admin: { username: adminRow.username, displayName: adminRow.display_name },
    });
  });

  // --- Student Accounts & Suggestions Routes ---

  app.post('/api/students/register', (req, res) => {
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const gradeOrCourse =
      typeof req.body?.grade_or_course === 'string' ? req.body.grade_or_course.trim().slice(0, 80) : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!name || name.length < 2 || name.length > 80) {
      res.status(400).json({ error: 'Informe seu nome completo (entre 2 e 80 caracteres).' });
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    if (!email || email.length > 140 || !emailRegex.test(email)) {
      res.status(400).json({ error: 'Informe um e-mail institucional válido.' });
      return;
    }

    if (password.length < 6 || password.length > 128) {
      res.status(400).json({ error: 'A senha deve possuir no mínimo 6 caracteres.' });
      return;
    }

    const existing = db.prepare('SELECT id FROM student_users WHERE email = ?').get(email);
    if (existing) {
      res.status(409).json({ error: 'Já existe uma conta cadastrada com este e-mail institucional.' });
      return;
    }

    const passwordHash = hashPassword(password);
    const createdAt = new Date().toISOString();

    const result = db
      .prepare(`
        INSERT INTO student_users (name, email, grade_or_course, password_hash, created_at)
        VALUES (?, ?, ?, ?, ?)
      `)
      .run(name, email, gradeOrCourse, passwordHash, createdAt);

    const studentId = Number(result.lastInsertRowid);
    const token = signSessionToken({
      role: 'student',
      studentId,
      name,
      email,
      gradeOrCourse,
      exp: Date.now() + TOKEN_TTL_MS,
    });

    res.status(201).json({
      token,
      student: {
        id: studentId,
        name,
        email,
        grade_or_course: gradeOrCourse,
        created_at: createdAt,
      },
    });
  });

  app.post('/api/students/login', (req, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!email || !password) {
      res.status(400).json({ error: 'Informe seu e-mail institucional e senha.' });
      return;
    }

    const row = db
      .prepare('SELECT id, name, email, grade_or_course, password_hash, created_at FROM student_users WHERE email = ?')
      .get(email) as
      | {
          id: number;
          name: string;
          email: string;
          grade_or_course: string;
          password_hash: string;
          created_at: string;
        }
      | undefined;

    if (!row || !verifyPassword(password, row.password_hash)) {
      res.status(401).json({ error: 'E-mail institucional ou senha inválidos.' });
      return;
    }

    const token = signSessionToken({
      role: 'student',
      studentId: Number(row.id),
      name: row.name,
      email: row.email,
      gradeOrCourse: row.grade_or_course,
      exp: Date.now() + TOKEN_TTL_MS,
    });

    res.json({
      token,
      student: {
        id: Number(row.id),
        name: row.name,
        email: row.email,
        grade_or_course: row.grade_or_course,
        created_at: row.created_at,
      },
    });
  });

  app.get('/api/students/me', (req, res) => {
    const student = extractBearerStudent(req);
    if (!student) {
      res.status(401).json({ error: 'Sessão de estudante não autenticada.' });
      return;
    }
    const row = db
      .prepare('SELECT id, name, email, grade_or_course, created_at FROM student_users WHERE id = ?')
      .get(student.studentId);
    if (!row) {
      res.status(404).json({ error: 'Conta não encontrada.' });
      return;
    }
    res.json({ student: row });
  });

  app.get('/api/suggestions', (_req, res) => {
    res.json({ suggestions: getBookSuggestions(false) });
  });

  app.post('/api/suggestions', (req, res) => {
    const student = extractBearerStudent(req);
    const requestedAnonymous = req.body?.is_anonymous !== false;
    const isAnonymous = !student || requestedAnonymous;

    const bookTitle = typeof req.body?.book_title === 'string' ? req.body.book_title.trim() : '';
    const author = typeof req.body?.author === 'string' ? req.body.author.trim().slice(0, 140) : '';
    const category = typeof req.body?.category === 'string' ? req.body.category.trim().slice(0, 80) : '';
    const justification =
      typeof req.body?.justification === 'string' ? req.body.justification.trim() : '';

    if (!bookTitle || bookTitle.length < 2 || bookTitle.length > 200) {
      res.status(400).json({ error: 'Informe o título do livro sugerido (2 a 200 caracteres).' });
      return;
    }

    if (!justification || justification.length < 10 || justification.length > 1500) {
      res.status(400).json({ error: 'Descreva o motivo da sugestão (10 a 1500 caracteres).' });
      return;
    }

    const createdAt = new Date().toISOString();
    const studentId = isAnonymous ? null : student.studentId;
    const studentName = isAnonymous ? '' : student.name;
    const studentEmail = isAnonymous ? '' : student.email;

    const result = db
      .prepare(`
        INSERT INTO book_suggestions (
          student_id, student_name, student_email, is_anonymous,
          book_title, author, category, justification, status, manager_reply, replied_at, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Em análise', '', NULL, ?)
      `)
      .run(
        studentId,
        studentName,
        studentEmail,
        isAnonymous ? 1 : 0,
        bookTitle,
        author,
        category,
        justification,
        createdAt
      );

    res.status(201).json({
      suggestion: {
        id: Number(result.lastInsertRowid),
        is_anonymous: isAnonymous,
        display_author: isAnonymous ? 'Sugestão Anônima' : studentName,
        book_title: bookTitle,
        author,
        category,
        justification,
        status: 'Em análise' as SuggestionStatus,
        manager_reply: '',
        replied_at: null,
        created_at: createdAt,
      },
    });
  });

  // --- Protected Admin Routes ---

  app.get('/api/admin/dashboard', requireAdmin, (_req, res) => {
    const counts = db.prepare(`
      SELECT
        COUNT(*) as totalBooks,
        SUM(CASE WHEN status = 'Disponível' THEN 1 ELSE 0 END) as availableBooks,
        SUM(CASE WHEN status = 'Emprestado' THEN 1 ELSE 0 END) as borrowedBooks,
        SUM(CASE WHEN status = 'Indisponível' THEN 1 ELSE 0 END) as unavailableBooks,
        COUNT(DISTINCT category) as totalCategories
      FROM books
    `).get() as {
      totalBooks: number;
      availableBooks: number;
      borrowedBooks: number;
      unavailableBooks: number;
      totalCategories: number;
    };

    const reviewStats = db.prepare(`
      SELECT
        COUNT(*) as totalReviews,
        SUM(CASE WHEN status = 'Aprovada' THEN 1 ELSE 0 END) as approvedReviews,
        SUM(CASE WHEN status = 'Pendente' THEN 1 ELSE 0 END) as pendingReviews
      FROM reviews
    `).get() as {
      totalReviews: number;
      approvedReviews: number;
      pendingReviews: number;
    };

    const suggestionStats = db.prepare(`
      SELECT
        COUNT(*) as totalSuggestions,
        SUM(CASE WHEN status = 'Em análise' THEN 1 ELSE 0 END) as pendingSuggestions
      FROM book_suggestions
    `).get() as {
      totalSuggestions: number;
      pendingSuggestions: number;
    };

    const topRatedBooks = queryBooks({ sort: 'top-rated' })
      .filter((b) => b.review_count > 0)
      .slice(0, 5);

    res.json({
      stats: {
        totalBooks: Number(counts.totalBooks || 0),
        availableBooks: Number(counts.availableBooks || 0),
        borrowedBooks: Number(counts.borrowedBooks || 0),
        unavailableBooks: Number(counts.unavailableBooks || 0),
        totalCategories: Number(counts.totalCategories || 0),
        totalReviews: Number(reviewStats.totalReviews || 0),
        approvedReviews: Number(reviewStats.approvedReviews || 0),
        pendingReviews: Number(reviewStats.pendingReviews || 0),
        totalSuggestions: Number(suggestionStats.totalSuggestions || 0),
        pendingSuggestions: Number(suggestionStats.pendingSuggestions || 0),
      },
      topRatedBooks,
      moderationMode: getModerationMode(),
    });
  });

  app.get('/api/admin/books', requireAdmin, (_req, res) => {
    const books = queryBooks({ sort: 'recent' });
    res.json({ books });
  });

  app.post('/api/admin/books', requireAdmin, (req, res) => {
    const validated = validateBookInput(req.body || {});
    if ('error' in validated) {
      res.status(400).json({ error: validated.error });
      return;
    }
    const b = validated.data;
    const now = new Date().toISOString();

    const result = db.prepare(`
      INSERT INTO books (
        title, author, publisher, publication_year, pages, isbn, category, genre,
        synopsis, cover_url, status, shelf_location, edition, language, featured,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      b.title,
      b.author,
      b.publisher,
      b.publication_year,
      b.pages,
      b.isbn,
      b.category,
      b.genre,
      b.synopsis,
      b.cover_url,
      b.status,
      b.shelf_location,
      b.edition,
      b.language,
      b.featured,
      now,
      now
    );

    const created = getBookById(Number(result.lastInsertRowid));
    res.status(201).json({ book: created });
  });

  app.put('/api/admin/books/:id', requireAdmin, (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Identificador inválido.' });
      return;
    }

    const existing = getBookById(id);
    if (!existing) {
      res.status(404).json({ error: 'Livro não encontrado.' });
      return;
    }

    const validated = validateBookInput(req.body || {});
    if ('error' in validated) {
      res.status(400).json({ error: validated.error });
      return;
    }
    const b = validated.data;
    const now = new Date().toISOString();

    db.prepare(`
      UPDATE books SET
        title = ?, author = ?, publisher = ?, publication_year = ?, pages = ?,
        isbn = ?, category = ?, genre = ?, synopsis = ?, cover_url = ?,
        status = ?, shelf_location = ?, edition = ?, language = ?, featured = ?,
        updated_at = ?
      WHERE id = ?
    `).run(
      b.title,
      b.author,
      b.publisher,
      b.publication_year,
      b.pages,
      b.isbn,
      b.category,
      b.genre,
      b.synopsis,
      b.cover_url,
      b.status,
      b.shelf_location,
      b.edition,
      b.language,
      b.featured,
      now,
      id
    );

    const updated = getBookById(id);
    res.json({ book: updated });
  });

  app.patch('/api/admin/books/:id/status', requireAdmin, (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Identificador inválido.' });
      return;
    }

    const status = typeof req.body?.status === 'string' ? req.body.status : '';
    if (!VALID_BOOK_STATUSES.has(status as BookStatus)) {
      res.status(400).json({ error: 'Status de disponibilidade inválido.' });
      return;
    }

    const existing = getBookById(id);
    if (!existing) {
      res.status(404).json({ error: 'Livro não encontrado.' });
      return;
    }

    db.prepare('UPDATE books SET status = ?, updated_at = ? WHERE id = ?').run(
      status,
      new Date().toISOString(),
      id
    );

    res.json({ book: getBookById(id) });
  });

  app.delete('/api/admin/books/:id', requireAdmin, (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Identificador inválido.' });
      return;
    }

    const existing = getBookById(id);
    if (!existing) {
      res.status(404).json({ error: 'Livro não encontrado.' });
      return;
    }

    db.prepare('DELETE FROM books WHERE id = ?').run(id);
    res.json({ deleted: true });
  });

  app.post('/api/admin/upload-cover', requireAdmin, (req, res) => {
    const filename = typeof req.body?.filename === 'string' ? req.body.filename : '';
    const base64Data = typeof req.body?.data === 'string' ? req.body.data : '';

    if (!filename || !base64Data) {
      res.status(400).json({ error: 'Arquivo de capa inválido.' });
      return;
    }

    const cleanBase64 = base64Data.includes(',') ? base64Data.split(',')[1] : base64Data;
    const buffer = Buffer.from(cleanBase64, 'base64');

    if (buffer.length === 0 || buffer.length > 3 * 1024 * 1024) {
      res.status(400).json({ error: 'A imagem deve ter no máximo 3 MB.' });
      return;
    }

    let detectedExt: 'png' | 'jpg' | 'webp' | null = null;
    if (buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47) {
      detectedExt = 'png';
    } else if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
      detectedExt = 'jpg';
    } else if (
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    ) {
      detectedExt = 'webp';
    }

    if (!detectedExt) {
      res.status(400).json({ error: 'Formato não suportado. Envie uma imagem PNG, JPG ou WEBP.' });
      return;
    }

    const safeName = `cover_${crypto.randomUUID()}.${detectedExt}`;
    const resolvedTarget = path.resolve(UPLOADS_DIR, safeName);
    if (!resolvedTarget.startsWith(UPLOADS_DIR + path.sep)) {
      res.status(400).json({ error: 'Caminho de arquivo inválido.' });
      return;
    }

    fs.writeFileSync(resolvedTarget, buffer);
    res.status(201).json({ url: `/uploads/${safeName}` });
  });

  app.get('/api/admin/reviews', requireAdmin, (req, res) => {
    const statusFilter = typeof req.query.status === 'string' ? req.query.status : 'Todas';
    let sql = `
      SELECT r.id, r.book_id, b.title as book_title, r.reviewer_name, r.rating, r.comment, r.status, r.created_at
      FROM reviews r
      JOIN books b ON b.id = r.book_id
    `;
    const params: string[] = [];
    if (statusFilter !== 'Todas' && VALID_REVIEW_STATUSES.has(statusFilter as ReviewStatus)) {
      sql += ' WHERE r.status = ?';
      params.push(statusFilter);
    }
    sql += ' ORDER BY r.created_at DESC, r.id DESC';

    const reviews = db.prepare(sql).all(...params);
    res.json({ reviews, moderationMode: getModerationMode() });
  });

  app.patch('/api/admin/reviews/:id', requireAdmin, (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Identificador inválido.' });
      return;
    }

    const status = typeof req.body?.status === 'string' ? req.body.status : '';
    if (!VALID_REVIEW_STATUSES.has(status as ReviewStatus)) {
      res.status(400).json({ error: 'Status de moderação inválido.' });
      return;
    }

    const existing = db.prepare('SELECT id FROM reviews WHERE id = ?').get(id);
    if (!existing) {
      res.status(404).json({ error: 'Avaliação não encontrada.' });
      return;
    }

    db.prepare('UPDATE reviews SET status = ? WHERE id = ?').run(status, id);
    res.json({ updated: true, status });
  });

  app.delete('/api/admin/reviews/:id', requireAdmin, (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Identificador inválido.' });
      return;
    }
    const result = db.prepare('DELETE FROM reviews WHERE id = ?').run(id);
    if (result.changes === 0) {
      res.status(404).json({ error: 'Avaliação não encontrada.' });
      return;
    }
    res.json({ deleted: true });
  });

  app.patch('/api/admin/settings', requireAdmin, (req, res) => {
    const mode = req.body?.moderationMode === 'manual' ? 'manual' : req.body?.moderationMode === 'auto' ? 'auto' : null;
    if (!mode) {
      res.status(400).json({ error: 'Modo de moderação inválido.' });
      return;
    }
    db.prepare('INSERT OR REPLACE INTO library_settings (key, value) VALUES (?, ?)').run(
      'moderation_mode',
      mode as ModerationMode
    );
    res.json({ moderationMode: mode });
  });

  app.get('/api/admin/suggestions', requireAdmin, (_req, res) => {
    res.json({ suggestions: getBookSuggestions(true) });
  });

  app.patch('/api/admin/suggestions/:id', requireAdmin, (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Identificador inválido.' });
      return;
    }

    const status = typeof req.body?.status === 'string' ? req.body.status : '';
    if (!VALID_SUGGESTION_STATUSES.has(status as SuggestionStatus)) {
      res.status(400).json({ error: 'Status de avaliação inválido.' });
      return;
    }

    const managerReply =
      typeof req.body?.manager_reply === 'string' ? req.body.manager_reply.trim().slice(0, 1500) : '';

    const existing = db.prepare('SELECT id FROM book_suggestions WHERE id = ?').get(id);
    if (!existing) {
      res.status(404).json({ error: 'Sugestão não encontrada.' });
      return;
    }

    const repliedAt = managerReply ? new Date().toISOString() : null;
    db.prepare('UPDATE book_suggestions SET status = ?, manager_reply = ?, replied_at = ? WHERE id = ?').run(
      status,
      managerReply,
      repliedAt,
      id
    );

    res.json({ updated: true });
  });

  app.delete('/api/admin/suggestions/:id', requireAdmin, (req, res) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Identificador inválido.' });
      return;
    }
    const result = db.prepare('DELETE FROM book_suggestions WHERE id = ?').run(id);
    if (result.changes === 0) {
      res.status(404).json({ error: 'Sugestão não encontrada.' });
      return;
    }
    res.json({ deleted: true });
  });

  // --- Vite / Static SPA Middleware ---
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Acervo digital: Rejane de Souza ativo na porta ${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Erro ao iniciar servidor:', err);
  process.exit(1);
});
