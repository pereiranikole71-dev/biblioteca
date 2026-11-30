import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import type {
  AdminAuthStatus,
  AdminDashboardResponse,
  Book,
  BookDetailResponse,
  BookStatus,
  BookSuggestion,
  CategorySummary,
  HighlightsResponse,
  ModerationMode,
  Review,
  ReviewStatus,
  StudentUser,
  SuggestionStatus,
} from '../types';
import {
  buildPreviewCatalog,
  INITIAL_SEED_BOOKS,
  INITIAL_SEED_REVIEWS,
  INITIAL_SEED_SUGGESTIONS,
} from './seedData';

const VALID_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;

export function getSafeImageUrl(url: string | undefined | null): string {
  if (!url) return '';
  const trimmed = url.trim();
  if (
    trimmed.startsWith('/src/assets/images/') ||
    trimmed.startsWith('/assets/aistudio/') ||
    trimmed.startsWith('/covers/')
  ) {
    return trimmed;
  }
  if (/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed)) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    return '';
  }
  return '';
}

function timestampToIso(value: unknown): string {
  if (value instanceof Timestamp) {
    return value.toDate().toISOString();
  }
  if (
    value &&
    typeof value === 'object' &&
    'toDate' in value &&
    typeof (value as { toDate: () => Date }).toDate === 'function'
  ) {
    return (value as { toDate: () => Date }).toDate().toISOString();
  }
  if (typeof value === 'string' && value.length > 0) {
    return value;
  }
  return new Date().toISOString();
}

function mapBookDoc(
  id: string,
  data: Record<string, unknown>,
  stats?: { sum: number; count: number }
): Book {
  const count = stats?.count ?? 0;
  const avg = count > 0 ? Math.round(((stats?.sum ?? 0) / count) * 10) / 10 : 0;
  return {
    id,
    title: String(data.title ?? ''),
    author: String(data.author ?? ''),
    publisher: String(data.publisher ?? ''),
    publication_year: Number(data.publicationYear ?? new Date().getFullYear()),
    pages: Number(data.pages ?? 1),
    isbn: String(data.isbn ?? ''),
    category: String(data.category ?? 'Geral'),
    genre: String(data.genre ?? 'Geral'),
    synopsis: String(data.synopsis ?? ''),
    cover_url: String(data.coverUrl ?? ''),
    status: (data.status as BookStatus) || 'Disponível',
    language: String(data.language ?? 'Português'),
    featured: Boolean(data.featured),
    avg_rating: avg,
    review_count: count,
    created_at: timestampToIso(data.createdAt),
    updated_at: timestampToIso(data.updatedAt),
  };
}

function mapReviewDoc(id: string, data: Record<string, unknown>): Review {
  return {
    id,
    book_id: String(data.bookId ?? ''),
    book_title: String(data.bookTitle ?? ''),
    reviewer_name: String(data.reviewerName ?? ''),
    rating: Number(data.rating ?? 5),
    comment: String(data.comment ?? ''),
    status: (data.status as ReviewStatus) || 'Aprovada',
    created_at: timestampToIso(data.createdAt),
  };
}

function mapSuggestionDoc(id: string, data: Record<string, unknown>): BookSuggestion {
  return {
    id,
    is_anonymous: Boolean(data.isAnonymous),
    display_author: String(data.displayAuthor ?? 'Sugestão Anônima'),
    book_title: String(data.bookTitle ?? ''),
    author: String(data.author ?? ''),
    category: String(data.category ?? ''),
    justification: String(data.justification ?? ''),
    status: (data.status as SuggestionStatus) || 'Em análise',
    manager_reply: String(data.managerReply ?? ''),
    replied_at: data.repliedAt ? timestampToIso(data.repliedAt) : null,
    created_at: timestampToIso(data.createdAt),
  };
}

function computeCategories(books: Book[]): CategorySummary[] {
  const map = new Map<string, { total: number; available: number; covers: string[] }>();
  for (const book of books) {
    const entry = map.get(book.category) || { total: 0, available: 0, covers: [] };
    entry.total += 1;
    if (book.status === 'Disponível') entry.available += 1;
    if (book.cover_url && entry.covers.length < 3) {
      entry.covers.push(book.cover_url);
    }
    map.set(book.category, entry);
  }
  return Array.from(map.entries())
    .map(([name, info]) => ({
      name,
      total_books: info.total,
      available_books: info.available,
      sample_covers: info.covers,
    }))
    .sort((a, b) => b.total_books - a.total_books || a.name.localeCompare(b.name, 'pt-BR'));
}

async function fetchBooksAndApprovedReviews(): Promise<{
  books: Book[];
  approvedReviews: Review[];
  isPreview: boolean;
}> {
  let booksSnap;
  try {
    booksSnap = await getDocs(collection(db, 'books'));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'books');
  }

  if (booksSnap.empty) {
    const preview = buildPreviewCatalog();
    return {
      books: preview.books,
      approvedReviews: preview.reviews.filter((r) => r.status === 'Aprovada'),
      isPreview: true,
    };
  }

  let reviewsSnap;
  try {
    reviewsSnap = await getDocs(
      query(collection(db, 'reviews'), where('status', '==', 'Aprovada'))
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'reviews');
  }

  const approvedReviews: Review[] = [];
  const statsMap = new Map<string, { sum: number; count: number }>();

  reviewsSnap.forEach((docSnap) => {
    const rev = mapReviewDoc(docSnap.id, docSnap.data());
    approvedReviews.push(rev);
    const current = statsMap.get(rev.book_id) || { sum: 0, count: 0 };
    current.sum += rev.rating;
    current.count += 1;
    statsMap.set(rev.book_id, current);
  });

  const books: Book[] = [];
  booksSnap.forEach((docSnap) => {
    books.push(mapBookDoc(docSnap.id, docSnap.data(), statsMap.get(docSnap.id)));
  });

  return { books, approvedReviews, isPreview: false };
}

function sortBooks(books: Book[], sort = 'recent'): Book[] {
  const copy = [...books];
  if (sort === 'top-rated') {
    return copy.sort(
      (a, b) =>
        b.avg_rating - a.avg_rating ||
        b.review_count - a.review_count ||
        a.title.localeCompare(b.title, 'pt-BR')
    );
  }
  if (sort === 'title') {
    return copy.sort((a, b) => a.title.localeCompare(b.title, 'pt-BR'));
  }
  if (sort === 'year') {
    return copy.sort((a, b) => b.publication_year - a.publication_year);
  }
  return copy.sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );
}

function translateAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code: unknown }).code)
      : '';

  switch (code) {
    case 'auth/operation-not-allowed':
      return 'O método de cadastro por E-mail e Senha ainda precisa ser ativado no Console do Firebase (Authentication → Sign-in method → E-mail/senha).';
    case 'auth/email-already-in-use':
      return 'Este e-mail já está cadastrado no banco. Utilize a aba de login para entrar.';
    case 'auth/invalid-email':
      return 'Informe um endereço de e-mail válido.';
    case 'auth/weak-password':
      return 'A senha deve possuir no mínimo 6 caracteres.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'E-mail ou senha inválidos.';
    case 'auth/too-many-requests':
      return 'Muitas tentativas em sequência. Aguarde alguns instantes e tente novamente.';
    default:
      return error instanceof Error ? error.message : 'Erro ao processar autenticação.';
  }
}

function slugifyBookId(title: string): string {
  const base = title
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
  const suffix = Math.random().toString(36).slice(2, 7);
  return `${base || 'livro'}-${suffix}`;
}

function validateAndFormatBookPayload(payload: Record<string, unknown>) {
  const title = String(payload.title ?? '').trim().slice(0, 200);
  const author = String(payload.author ?? '').trim().slice(0, 160);
  const publisher = String(payload.publisher ?? '').trim().slice(0, 160);
  const publicationYear = Math.trunc(Number(payload.publication_year));
  const pages = Math.trunc(Number(payload.pages));
  const isbn = String(payload.isbn ?? '').trim().slice(0, 40);
  const category = String(payload.category ?? '').trim().slice(0, 80);
  const genre = String(payload.genre ?? '').trim().slice(0, 80);
  const synopsis = String(payload.synopsis ?? '').trim().slice(0, 4000);
  const coverUrl = String(payload.cover_url ?? '').trim();
  const status = String(payload.status ?? 'Disponível') as BookStatus;
  const language = String(payload.language ?? 'Português').trim().slice(0, 60) || 'Português';
  const featured = Boolean(payload.featured);

  if (title.length < 1) throw new Error('Informe o título do livro.');
  if (author.length < 1) throw new Error('Informe o autor(a) do livro.');
  if (publisher.length < 1) throw new Error('Informe a editora do livro.');
  if (!Number.isInteger(publicationYear) || publicationYear < 1000 || publicationYear > 2100) {
    throw new Error('Informe um ano de publicação válido (entre 1000 e 2100).');
  }
  if (!Number.isInteger(pages) || pages < 1 || pages > 20000) {
    throw new Error('Informe um número de páginas válido.');
  }
  if (category.length < 1) throw new Error('Informe a categoria da obra.');
  if (genre.length < 1) throw new Error('Informe o gênero literário.');
  if (synopsis.length < 15) {
    throw new Error('A sinopse precisa ter pelo menos 15 caracteres.');
  }
  if (!getSafeImageUrl(coverUrl)) {
    throw new Error('Informe uma URL válida ou envie uma imagem de capa.');
  }
  if (coverUrl.length > 150000) {
    throw new Error('A imagem da capa excede o tamanho máximo suportado.');
  }
  if (!['Disponível', 'Emprestado', 'Indisponível'].includes(status)) {
    throw new Error('Status de disponibilidade inválido.');
  }

  return {
    title,
    author,
    publisher,
    publicationYear,
    pages,
    isbn,
    category,
    genre,
    synopsis,
    coverUrl,
    status,
    language,
    featured,
  };
}

export async function compressCoverToDataUrl(file: File): Promise<string> {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
    throw new Error('Selecione uma imagem PNG, JPG ou WEBP.');
  }

  const rawDataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Falha ao ler a imagem selecionada.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('Arquivo de imagem inválido.'));
    image.src = rawDataUrl;
  });

  const maxW = 360;
  const maxH = 480;
  const scale = Math.min(1, maxW / img.width, maxH / img.height);
  const width = Math.max(1, Math.round(img.width * scale));
  const height = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Não foi possível processar a imagem no navegador.');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  for (const quality of [0.82, 0.68, 0.52, 0.38]) {
    const candidate = canvas.toDataURL('image/jpeg', quality);
    if (candidate.length <= 145000) {
      return candidate;
    }
  }
  throw new Error('A imagem é muito grande mesmo após compressão. Escolha um arquivo menor.');
}

async function getModerationMode(): Promise<ModerationMode> {
  try {
    const snap = await getDoc(doc(db, 'settings', 'library'));
    if (snap.exists()) {
      const mode = snap.data().moderationMode;
      if (mode === 'manual' || mode === 'auto') return mode;
    }
    return 'auto';
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, 'settings/library');
  }
}

export const api = {
  getHighlights: async (): Promise<HighlightsResponse> => {
    const { books, approvedReviews } = await fetchBooksAndApprovedReviews();
    const recent = sortBooks(books, 'recent').slice(0, 4);
    const featured = sortBooks(
      books.filter((b) => b.featured),
      'recent'
    ).slice(0, 4);
    const topRated = sortBooks(
      books.filter((b) => b.review_count > 0),
      'top-rated'
    ).slice(0, 4);
    const categories = computeCategories(books);

    return {
      featured: featured.length > 0 ? featured : recent,
      recent,
      topRated,
      categories,
      stats: {
        totalBooks: books.length,
        availableBooks: books.filter((b) => b.status === 'Disponível').length,
        totalCategories: categories.length,
        totalReviews: approvedReviews.length,
      },
    };
  },

  getCategories: async (): Promise<{ categories: CategorySummary[] }> => {
    const { books } = await fetchBooksAndApprovedReviews();
    return { categories: computeCategories(books) };
  },

  getBooks: async (params: {
    q?: string;
    category?: string;
    status?: string;
    sort?: string;
    featured?: boolean;
  }): Promise<{ books: Book[] }> => {
    const { books } = await fetchBooksAndApprovedReviews();
    const q = (params.q || '').trim().toLowerCase();

    const filtered = books.filter((b) => {
      if (params.featured && !b.featured) return false;
      if (params.category && params.category !== 'Todas' && b.category !== params.category) {
        return false;
      }
      if (params.status === 'Disponível' && b.status !== 'Disponível') return false;
      if (params.status === 'Indisponiveis' && b.status === 'Disponível') return false;
      if (q) {
        const hay = `${b.title} ${b.author} ${b.genre} ${b.category} ${b.publisher} ${b.isbn}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return { books: sortBooks(filtered, params.sort || 'recent') };
  },

  getBookDetail: async (id: string): Promise<BookDetailResponse> => {
    if (!VALID_ID_REGEX.test(id)) {
      throw new Error('Identificador de obra inválido.');
    }

    let bookSnap;
    try {
      bookSnap = await getDoc(doc(db, 'books', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `books/${id}`);
    }

    if (!bookSnap.exists()) {
      let anyBook;
      try {
        anyBook = await getDocs(query(collection(db, 'books'), limit(1)));
      } catch (error) {
        handleFirestoreError(error, OperationType.LIST, 'books');
      }
      if (anyBook.empty) {
        const preview = buildPreviewCatalog();
        const found = preview.books.find((b) => b.id === id);
        if (found) {
          const revs = preview.reviews
            .filter((r) => r.book_id === id && r.status === 'Aprovada')
            .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
          const breakdown = [5, 4, 3, 2, 1].map((stars) => ({
            stars,
            count: revs.filter((r) => r.rating === stars).length,
          }));
          return { book: found, reviews: revs, breakdown, moderationMode: 'auto' };
        }
      }
      throw new Error('Livro não encontrado no acervo.');
    }

    let reviewsSnap;
    try {
      reviewsSnap = await getDocs(
        query(
          collection(db, 'reviews'),
          where('bookId', '==', id),
          where('status', '==', 'Aprovada')
        )
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'reviews');
    }

    const reviews: Review[] = [];
    let sum = 0;
    reviewsSnap.forEach((docSnap) => {
      const rev = mapReviewDoc(docSnap.id, docSnap.data());
      reviews.push(rev);
      sum += rev.rating;
    });
    reviews.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

    const book = mapBookDoc(bookSnap.id, bookSnap.data(), {
      sum,
      count: reviews.length,
    });
    const breakdown = [5, 4, 3, 2, 1].map((stars) => ({
      stars,
      count: reviews.filter((r) => r.rating === stars).length,
    }));
    const moderationMode = await getModerationMode();

    return { book, reviews, breakdown, moderationMode };
  },

  submitReview: async (
    bookId: string,
    payload: { reviewer_name: string; rating: number; comment: string }
  ): Promise<{ pendingModeration: boolean }> => {
    if (!VALID_ID_REGEX.test(bookId)) {
      throw new Error('Identificador do livro inválido.');
    }
    const reviewerName = payload.reviewer_name.trim().slice(0, 80);
    const comment = payload.comment.trim().slice(0, 1500);
    const rating = Math.trunc(payload.rating);

    if (reviewerName.length < 2) {
      throw new Error('Informe seu nome com pelo menos 2 caracteres.');
    }
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      throw new Error('Selecione uma nota entre 1 e 5 estrelas.');
    }
    if (comment.length < 5) {
      throw new Error('O comentário precisa ter pelo menos 5 caracteres.');
    }

    let bookSnap;
    try {
      bookSnap = await getDoc(doc(db, 'books', bookId));
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `books/${bookId}`);
    }

    if (!bookSnap.exists()) {
      throw new Error(
        'O acervo ainda aguarda o cadastro do regente na Área do Regente para liberar o registro de novas avaliações.'
      );
    }

    const moderationMode = await getModerationMode();
    const status: ReviewStatus = moderationMode === 'manual' ? 'Pendente' : 'Aprovada';
    const bookTitle = String(bookSnap.data().title ?? 'Obra do Acervo').slice(0, 200);

    try {
      await addDoc(collection(db, 'reviews'), {
        bookId,
        bookTitle,
        reviewerName,
        rating,
        comment,
        status,
        createdAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'reviews');
    }

    return { pendingModeration: moderationMode === 'manual' };
  },

  // --- Student Accounts & Suggestions ---
  loadStudentProfile: async (user: User): Promise<StudentUser | null> => {
    const ref = doc(db, 'students', user.uid);
    let snap;
    try {
      snap = await getDoc(ref);
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `students/${user.uid}`);
    }

    if (!snap.exists()) {
      return null;
    }

    const data = snap.data();
    return {
      id: user.uid,
      name: String(data.name ?? user.displayName ?? 'Estudante'),
      email: String(data.email ?? user.email ?? ''),
      grade_or_course: String(data.gradeOrCourse ?? ''),
      created_at: timestampToIso(data.createdAt),
    };
  },

  registerStudent: async (payload: {
    name: string;
    email: string;
    grade_or_course: string;
    password: string;
  }): Promise<{ student: StudentUser }> => {
    const name = payload.name.trim().slice(0, 80);
    const email = payload.email.trim().toLowerCase().slice(0, 140);
    const gradeOrCourse = payload.grade_or_course.trim().slice(0, 80);

    if (name.length < 2) throw new Error('Informe seu nome completo.');
    if (email.length < 5 || !email.includes('@')) {
      throw new Error('Informe um e-mail institucional válido.');
    }

    let user: User;
    try {
      const cred = await createUserWithEmailAndPassword(auth, email, payload.password);
      user = cred.user;
      await updateProfile(user, { displayName: name });
    } catch (error) {
      throw new Error(translateAuthError(error));
    }

    try {
      await setDoc(doc(db, 'students', user.uid), {
        uid: user.uid,
        name,
        email: (user.email || email).toLowerCase(),
        gradeOrCourse,
        createdAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `students/${user.uid}`);
    }

    return {
      student: {
        id: user.uid,
        name,
        email: (user.email || email).toLowerCase(),
        grade_or_course: gradeOrCourse,
        created_at: new Date().toISOString(),
      },
    };
  },

  loginStudent: async (payload: {
    email: string;
    password: string;
  }): Promise<{ student: StudentUser }> => {
    try {
      const cred = await signInWithEmailAndPassword(
        auth,
        payload.email.trim().toLowerCase(),
        payload.password
      );
      const student = await api.loadStudentProfile(cred.user);
      if (!student) {
        const fallbackName = (cred.user.displayName || cred.user.email?.split('@')[0] || 'Estudante')
          .trim()
          .slice(0, 80);
        const fallbackEmail = (cred.user.email || payload.email).trim().toLowerCase().slice(0, 140);
        await setDoc(doc(db, 'students', cred.user.uid), {
          uid: cred.user.uid,
          name: fallbackName,
          email: fallbackEmail,
          gradeOrCourse: '',
          createdAt: serverTimestamp(),
        });
        return {
          student: {
            id: cred.user.uid,
            name: fallbackName,
            email: fallbackEmail,
            grade_or_course: '',
            created_at: new Date().toISOString(),
          },
        };
      }
      return { student };
    } catch (error) {
      if (error instanceof Error && error.message.startsWith('{')) throw error;
      throw new Error(translateAuthError(error));
    }
  },

  logout: async (): Promise<void> => {
    await signOut(auth);
  },

  getSuggestions: async (): Promise<{ suggestions: BookSuggestion[] }> => {
    let snap;
    try {
      snap = await getDocs(collection(db, 'suggestions'));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'suggestions');
    }

    if (snap.empty) {
      const now = Date.now();
      return {
        suggestions: INITIAL_SEED_SUGGESTIONS.map((s) => ({
          id: s.id,
          is_anonymous: s.isAnonymous,
          display_author: s.displayAuthor,
          book_title: s.bookTitle,
          author: s.author,
          category: s.category,
          justification: s.justification,
          status: s.status,
          manager_reply: s.managerReply,
          replied_at:
            s.repliedDaysAgo !== null
              ? new Date(now - s.repliedDaysAgo * 86400000).toISOString()
              : null,
          created_at: new Date(now - s.daysAgo * 86400000).toISOString(),
        })),
      };
    }

    const list: BookSuggestion[] = [];
    snap.forEach((docSnap) => {
      list.push(mapSuggestionDoc(docSnap.id, docSnap.data()));
    });
    list.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
    return { suggestions: list };
  },

  submitSuggestion: async (
    payload: {
      book_title: string;
      author: string;
      category: string;
      justification: string;
      is_anonymous: boolean;
    },
    student?: StudentUser | null
  ): Promise<void> => {
    const bookTitle = payload.book_title.trim().slice(0, 200);
    const author = payload.author.trim().slice(0, 140);
    const category = payload.category.trim().slice(0, 80);
    const justification = payload.justification.trim().slice(0, 1500);

    if (bookTitle.length < 2) {
      throw new Error('Informe o título do livro sugerido (mínimo 2 caracteres).');
    }
    if (justification.length < 10) {
      throw new Error('Explique em pelo menos 10 caracteres por que o livro seria importante.');
    }

    const currentUser = auth.currentUser;
    const isAnonymous = payload.is_anonymous || !currentUser || !student;
    const studentId = isAnonymous ? '' : currentUser.uid;
    const displayAuthor = isAnonymous
      ? 'Sugestão Anônima'
      : (student?.name || currentUser?.displayName || 'Estudante').trim().slice(0, 80);

    try {
      await addDoc(collection(db, 'suggestions'), {
        isAnonymous,
        studentId,
        displayAuthor,
        bookTitle,
        author,
        category,
        justification,
        status: 'Em análise',
        managerReply: '',
        repliedAt: null,
        createdAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'suggestions');
    }
  },

  // --- Admin Auth & Database-Stored Registration ---
  getAdminAuthStatus: async (user: User | null): Promise<AdminAuthStatus> => {
    let bootstrapSnap;
    try {
      bootstrapSnap = await getDoc(doc(db, 'settings', 'adminBootstrap'));
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, 'settings/adminBootstrap');
    }
    const needsSetup = !bootstrapSnap.exists();

    if (!user) {
      return { needsSetup, authenticated: false, unauthorizedEmail: null, admin: null };
    }

    const adminRef = doc(db, 'admins', user.uid);
    let adminSnap;
    try {
      adminSnap = await getDoc(adminRef);
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `admins/${user.uid}`);
    }

    if (adminSnap.exists()) {
      const data = adminSnap.data();
      return {
        needsSetup: false,
        authenticated: true,
        unauthorizedEmail: null,
        admin: {
          uid: user.uid,
          email: String(data.email ?? user.email ?? ''),
          displayName: String(data.displayName ?? user.displayName ?? 'Regente'),
        },
      };
    }

    return {
      needsSetup,
      authenticated: false,
      unauthorizedEmail: user.email || null,
      admin: null,
    };
  },

  bootstrapAdmin: async (payload: {
    displayName: string;
    email: string;
    password: string;
  }): Promise<AdminAuthStatus> => {
    const displayName = payload.displayName.trim().slice(0, 80);
    const email = payload.email.trim().toLowerCase().slice(0, 140);

    if (displayName.length < 2) {
      throw new Error('Informe o nome completo do regente (mínimo 2 caracteres).');
    }
    if (email.length < 5 || !email.includes('@')) {
      throw new Error('Informe um e-mail válido para acesso.');
    }
    if (payload.password.length < 6) {
      throw new Error('A senha precisa ter pelo menos 6 caracteres.');
    }

    // Ensure no previous student session stays active
    if (auth.currentUser) {
      await signOut(auth);
    }

    let user: User;
    try {
      const cred = await createUserWithEmailAndPassword(auth, email, payload.password);
      user = cred.user;
      await updateProfile(user, { displayName });
    } catch (error) {
      throw new Error(translateAuthError(error));
    }

    const normalizedEmail = (user.email || email).toLowerCase();
    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'admins', user.uid), {
        uid: user.uid,
        email: normalizedEmail,
        displayName,
        createdAt: serverTimestamp(),
      });
      batch.set(doc(db, 'settings', 'adminBootstrap'), {
        initialized: true,
        createdAt: serverTimestamp(),
      });
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `admins/${user.uid}`);
    }

    await api.ensureInitialCatalogSeeded();

    return {
      needsSetup: false,
      authenticated: true,
      unauthorizedEmail: null,
      admin: {
        uid: user.uid,
        email: normalizedEmail,
        displayName,
      },
    };
  },

  loginAdmin: async (payload: {
    email: string;
    password: string;
  }): Promise<AdminAuthStatus> => {
    let user: User;
    try {
      const cred = await signInWithEmailAndPassword(
        auth,
        payload.email.trim().toLowerCase(),
        payload.password
      );
      user = cred.user;
    } catch (error) {
      throw new Error(translateAuthError(error));
    }

    const status = await api.getAdminAuthStatus(user);
    if (!status.authenticated) {
      await signOut(auth);
      throw new Error('Esta conta não possui cadastro de regente autorizado.');
    }

    await api.ensureInitialCatalogSeeded();
    return status;
  },

  ensureInitialCatalogSeeded: async (): Promise<boolean> => {
    let seededNow = false;
    let settingsSnap;
    try {
      settingsSnap = await getDoc(doc(db, 'settings', 'library'));
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, 'settings/library');
    }

    if (!settingsSnap.exists()) {
      try {
        await setDoc(doc(db, 'settings', 'library'), {
          moderationMode: 'auto',
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, 'settings/library');
      }
    }

    let booksCheck;
    try {
      booksCheck = await getDocs(query(collection(db, 'books'), limit(1)));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'books');
    }

    if (booksCheck.empty) {
      seededNow = true;
      for (const b of INITIAL_SEED_BOOKS) {
        try {
          await setDoc(doc(db, 'books', b.id), {
            title: b.title,
            author: b.author,
            publisher: b.publisher,
            publicationYear: b.publicationYear,
            pages: b.pages,
            isbn: b.isbn,
            category: b.category,
            genre: b.genre,
            synopsis: b.synopsis,
            coverUrl: b.coverUrl,
            status: b.status,
            language: b.language,
            featured: b.featured,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.CREATE, `books/${b.id}`);
        }
      }

      for (const r of INITIAL_SEED_REVIEWS) {
        try {
          await addDoc(collection(db, 'reviews'), {
            bookId: r.bookId,
            bookTitle: r.bookTitle,
            reviewerName: r.reviewerName,
            rating: r.rating,
            comment: r.comment,
            status: r.status,
            createdAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.CREATE, 'reviews');
        }
      }
    }

    let suggestionsCheck;
    try {
      suggestionsCheck = await getDocs(query(collection(db, 'suggestions'), limit(1)));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'suggestions');
    }

    if (suggestionsCheck.empty) {
      for (const s of INITIAL_SEED_SUGGESTIONS) {
        try {
          await setDoc(doc(db, 'suggestions', s.id), {
            isAnonymous: s.isAnonymous,
            studentId: s.studentId,
            displayAuthor: s.displayAuthor,
            bookTitle: s.bookTitle,
            author: s.author,
            category: s.category,
            justification: s.justification,
            status: s.status,
            managerReply: s.managerReply,
            repliedAt: s.repliedDaysAgo !== null ? serverTimestamp() : null,
            createdAt: serverTimestamp(),
          });
        } catch (error) {
          handleFirestoreError(error, OperationType.CREATE, `suggestions/${s.id}`);
        }
      }
    }

    return seededNow;
  },

  getAdminWorkspaceData: async (
    reviewFilter: string = 'Todas'
  ): Promise<{
    dashboard: AdminDashboardResponse;
    books: Book[];
    reviews: Review[];
    suggestions: BookSuggestion[];
  }> => {
    let booksSnap;
    let reviewsSnap;
    let suggestionsSnap;
    try {
      booksSnap = await getDocs(collection(db, 'books'));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'books');
    }
    try {
      reviewsSnap = await getDocs(collection(db, 'reviews'));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'reviews');
    }
    try {
      suggestionsSnap = await getDocs(collection(db, 'suggestions'));
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, 'suggestions');
    }

    const moderationMode = await getModerationMode();

    const allReviews: Review[] = [];
    const approvedStats = new Map<string, { sum: number; count: number }>();
    reviewsSnap.forEach((docSnap) => {
      const rev = mapReviewDoc(docSnap.id, docSnap.data());
      allReviews.push(rev);
      if (rev.status === 'Aprovada') {
        const cur = approvedStats.get(rev.book_id) || { sum: 0, count: 0 };
        cur.sum += rev.rating;
        cur.count += 1;
        approvedStats.set(rev.book_id, cur);
      }
    });
    allReviews.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

    const books: Book[] = [];
    booksSnap.forEach((docSnap) => {
      books.push(mapBookDoc(docSnap.id, docSnap.data(), approvedStats.get(docSnap.id)));
    });
    const sortedBooks = sortBooks(books, 'recent');

    const suggestions: BookSuggestion[] = [];
    suggestionsSnap.forEach((docSnap) => {
      suggestions.push(mapSuggestionDoc(docSnap.id, docSnap.data()));
    });
    suggestions.sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

    const categories = new Set(books.map((b) => b.category));
    const dashboard: AdminDashboardResponse = {
      stats: {
        totalBooks: books.length,
        availableBooks: books.filter((b) => b.status === 'Disponível').length,
        borrowedBooks: books.filter((b) => b.status === 'Emprestado').length,
        unavailableBooks: books.filter((b) => b.status === 'Indisponível').length,
        totalCategories: categories.size,
        totalReviews: allReviews.length,
        approvedReviews: allReviews.filter((r) => r.status === 'Aprovada').length,
        pendingReviews: allReviews.filter((r) => r.status === 'Pendente').length,
        totalSuggestions: suggestions.length,
        pendingSuggestions: suggestions.filter((s) => s.status === 'Em análise').length,
      },
      topRatedBooks: sortBooks(
        books.filter((b) => b.review_count > 0),
        'top-rated'
      ).slice(0, 5),
      moderationMode,
    };

    const filteredReviews =
      reviewFilter === 'Todas'
        ? allReviews
        : allReviews.filter((r) => r.status === reviewFilter);

    return {
      dashboard,
      books: sortedBooks,
      reviews: filteredReviews,
      suggestions,
    };
  },

  createBook: async (payload: Record<string, unknown>): Promise<void> => {
    const clean = validateAndFormatBookPayload(payload);
    const id = slugifyBookId(clean.title);
    try {
      await setDoc(doc(db, 'books', id), {
        ...clean,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `books/${id}`);
    }
  },

  updateBook: async (id: string, payload: Record<string, unknown>): Promise<void> => {
    if (!VALID_ID_REGEX.test(id)) throw new Error('Identificador inválido.');
    const clean = validateAndFormatBookPayload(payload);
    try {
      await updateDoc(doc(db, 'books', id), {
        ...clean,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `books/${id}`);
    }
  },

  updateBookStatus: async (id: string, status: BookStatus): Promise<void> => {
    if (!VALID_ID_REGEX.test(id)) throw new Error('Identificador inválido.');
    try {
      await updateDoc(doc(db, 'books', id), {
        status,
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `books/${id}`);
    }
  },

  deleteBook: async (id: string): Promise<void> => {
    if (!VALID_ID_REGEX.test(id)) throw new Error('Identificador inválido.');
    try {
      await deleteDoc(doc(db, 'books', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `books/${id}`);
    }
  },

  updateReviewStatus: async (id: string, status: ReviewStatus): Promise<void> => {
    if (!VALID_ID_REGEX.test(id)) throw new Error('Identificador inválido.');
    try {
      await updateDoc(doc(db, 'reviews', id), { status });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `reviews/${id}`);
    }
  },

  deleteReview: async (id: string): Promise<void> => {
    if (!VALID_ID_REGEX.test(id)) throw new Error('Identificador inválido.');
    try {
      await deleteDoc(doc(db, 'reviews', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `reviews/${id}`);
    }
  },

  updateSettings: async (moderationMode: ModerationMode): Promise<ModerationMode> => {
    try {
      await setDoc(doc(db, 'settings', 'library'), {
        moderationMode,
        updatedAt: serverTimestamp(),
      });
      return moderationMode;
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'settings/library');
    }
  },

  updateAdminSuggestion: async (
    id: string,
    payload: { status: SuggestionStatus; manager_reply: string }
  ): Promise<void> => {
    if (!VALID_ID_REGEX.test(id)) throw new Error('Identificador inválido.');
    const reply = payload.manager_reply.trim().slice(0, 1500);
    try {
      await updateDoc(doc(db, 'suggestions', id), {
        status: payload.status,
        managerReply: reply,
        repliedAt: reply.length > 0 ? serverTimestamp() : null,
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `suggestions/${id}`);
    }
  },

  deleteAdminSuggestion: async (id: string): Promise<void> => {
    if (!VALID_ID_REGEX.test(id)) throw new Error('Identificador inválido.');
    try {
      await deleteDoc(doc(db, 'suggestions', id));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `suggestions/${id}`);
    }
  },
};
