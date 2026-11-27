import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type {
  Book,
  BookStatus,
  BookSuggestion,
  CategorySummary,
  ModerationMode,
  Review,
  ReviewStatus,
  SuggestionStatus,
} from '../src/types.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = path.join(DATA_DIR, 'library.db');
export const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR, { recursive: true });
}

export const db = new DatabaseSync(DB_PATH);

db.exec('PRAGMA foreign_keys = ON;');
db.exec('PRAGMA journal_mode = WAL;');

db.exec(`
  CREATE TABLE IF NOT EXISTS books (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    title TEXT NOT NULL,
    author TEXT NOT NULL,
    publisher TEXT NOT NULL,
    publication_year INTEGER NOT NULL,
    pages INTEGER NOT NULL,
    isbn TEXT NOT NULL DEFAULT '',
    category TEXT NOT NULL,
    genre TEXT NOT NULL,
    synopsis TEXT NOT NULL,
    cover_url TEXT NOT NULL,
    status TEXT NOT NULL CHECK(status IN ('Disponível', 'Emprestado', 'Indisponível')) DEFAULT 'Disponível',
    shelf_location TEXT NOT NULL,
    edition TEXT NOT NULL DEFAULT '',
    language TEXT NOT NULL DEFAULT 'Português',
    featured INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS reviews (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    book_id INTEGER NOT NULL REFERENCES books(id) ON DELETE CASCADE,
    reviewer_name TEXT NOT NULL,
    rating INTEGER NOT NULL CHECK(rating >= 1 AND rating <= 5),
    comment TEXT NOT NULL,
    status TEXT NOT NULL CHECK(status IN ('Aprovada', 'Pendente', 'Oculta')) DEFAULT 'Aprovada',
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS admin_users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    display_name TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS library_settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS student_users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT UNIQUE NOT NULL,
    grade_or_course TEXT NOT NULL DEFAULT '',
    password_hash TEXT NOT NULL,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS book_suggestions (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    student_id INTEGER REFERENCES student_users(id) ON DELETE SET NULL,
    student_name TEXT NOT NULL DEFAULT '',
    student_email TEXT NOT NULL DEFAULT '',
    is_anonymous INTEGER NOT NULL DEFAULT 1,
    book_title TEXT NOT NULL,
    author TEXT NOT NULL DEFAULT '',
    category TEXT NOT NULL DEFAULT '',
    justification TEXT NOT NULL,
    status TEXT NOT NULL CHECK(status IN ('Em análise', 'Aprovada', 'Já no acervo', 'Recusada')) DEFAULT 'Em análise',
    manager_reply TEXT NOT NULL DEFAULT '',
    replied_at TEXT,
    created_at TEXT NOT NULL
  );
`);

function seedInitialData() {
  const existingSetting = db
    .prepare('SELECT value FROM library_settings WHERE key = ?')
    .get('moderation_mode') as { value: string } | undefined;

  if (!existingSetting) {
    db.prepare('INSERT INTO library_settings (key, value) VALUES (?, ?)').run('moderation_mode', 'auto');
  }

  const countRow = db.prepare('SELECT COUNT(*) as total FROM books').get() as { total: number };
  if (countRow.total > 0) {
    return;
  }

  const now = Date.now();
  const daysAgo = (days: number) => new Date(now - days * 86400000).toISOString();

  const initialBooks = [
    {
      title: 'Dom Casmurro',
      author: 'Machado de Assis',
      publisher: 'Editora Garnier / Edição Crítica Acervo',
      publication_year: 1899,
      pages: 256,
      isbn: '978-85-359-0877-0',
      category: 'Literatura Brasileira',
      genre: 'Romance Realista',
      synopsis:
        'Narrado em primeira pessoa por Bento Santiago — o solitário Dom Casmurro —, o romance reconstitui as memórias de juventude na Rua de Matacavalos, o seminário e o casamento com Capitu. Com ironia refinada e ambiguidade psicológica insuperável, Machado de Assis constrói um dos maiores enigmas da literatura em língua portuguesa sobre o ciúme, a memória e a dúvida.',
      cover_url: '/src/assets/images/cover_dom_casmurro_1795548910588.jpg',
      status: 'Disponível',
      shelf_location: 'Ala A · Estante 02 · Prateleira 01 · Tombo 1899-01',
      edition: 'Edição Crítica Anotada',
      language: 'Português',
      featured: 1,
      created_at: daysAgo(45),
    },
    {
      title: 'Os Sertões',
      author: 'Euclides da Cunha',
      publisher: 'Laemmert & Cia / Edição Histórica',
      publication_year: 1902,
      pages: 612,
      isbn: '978-85-359-2711-5',
      category: 'História & Sociedade',
      genre: 'Ensaio Histórico e Reportagem',
      synopsis:
        'Dividido em três partes monumentais — A Terra, O Homem e A Luta —, Euclides da Cunha analisa a geologia, o sertanejo e a campanha militar de Canudos no interior da Bahia. Obra fundadora do pensamento social brasileiro, combina rigor científico, jornalismo de guerra e força literária trágica.',
      cover_url: '/src/assets/images/cover_sertoes_1795548911132.jpg',
      status: 'Disponível',
      shelf_location: 'Ala B · Estante 04 · Prateleira 02 · Tombo 1902-04',
      edition: 'Edição Centenária Ilustrada',
      language: 'Português',
      featured: 1,
      created_at: daysAgo(38),
    },
    {
      title: 'Macunaíma: O Herói sem Nenhum Caráter',
      author: 'Mário de Andrade',
      publisher: 'Oficinas Gráficas Eugênio Cupolo',
      publication_year: 1928,
      pages: 224,
      isbn: '978-85-209-2561-4',
      category: 'Literatura Brasileira',
      genre: 'Romance Modernista',
      synopsis:
        'Rapsódia fundamental do Modernismo brasileiro, narra as peripécias de Macunaíma desde o nascimento às margens do Uraricoera até sua jornada por São Paulo em busca da pedra muiraquitã. Mário de Andrade funde lendas indígenas, mitologia popular, humor e invenção linguística em um retrato plural do Brasil.',
      cover_url: '/src/assets/images/cover_modernismo_1795548911682.jpg',
      status: 'Emprestado',
      shelf_location: 'Ala A · Estante 03 · Prateleira 04 · Tombo 1928-02',
      edition: 'Edição Crítica Telê Ancona Lopez',
      language: 'Português',
      featured: 1,
      created_at: daysAgo(29),
    },
    {
      title: 'Arquitetura da Luz e do Concreto no Brasil',
      author: 'Lina Bo Bardi & Roberto Burle Marx',
      publisher: 'Imprensa Oficial / Acervo Paulista',
      publication_year: 1994,
      pages: 340,
      isbn: '978-85-7526-412-6',
      category: 'Artes & Arquitetura',
      genre: 'Monografia Arquitetônica',
      synopsis:
        'Volume fotográfico e documental dedicado às relações entre estrutura brutalista, travertino, iluminação natural e paisagismo tropical na arquitetura brasileira do século XX. Reúne plantas originais, cadernos de esboços e ensaios curatoriais preservados para consulta em mesa de leitura.',
      cover_url: '/src/assets/images/cover_arquitetura_luz_1795548912091.jpg',
      status: 'Disponível',
      shelf_location: 'Ala D · Mesa de Arte 01 · Tombo 1994-11',
      edition: '1ª Edição Bilíngue',
      language: 'Português / Inglês',
      featured: 1,
      created_at: daysAgo(3),
    },
    {
      title: 'Grande Sertão: Veredas',
      author: 'João Guimarães Rosa',
      publisher: 'José Olympio Editora',
      publication_year: 1956,
      pages: 560,
      isbn: '978-85-359-3198-3',
      category: 'Literatura Brasileira',
      genre: 'Romance Regionalista e Filosófico',
      synopsis:
        'Em um longo e hipnótico monólogo diante de um interlocutor silencioso, o ex-jagunço Riobaldo rememora suas travessias pelos gerais mineiros, o pacto metafísico nas Veredas Mortas e o amor velado por Diadorim. Obra-prima absoluta pela reinvenção sintática e poética da língua.',
      cover_url: '/covers/grande_sertao.svg',
      status: 'Disponível',
      shelf_location: 'Ala A · Estante 05 · Prateleira 01 · Tombo 1956-07',
      edition: 'Edição Comemorativa Capa Dura',
      language: 'Português',
      featured: 0,
      created_at: daysAgo(20),
    },
    {
      title: 'A Hora da Estrela',
      author: 'Clarice Lispector',
      publisher: 'Rocco / Edição de Acervo',
      publication_year: 1977,
      pages: 88,
      isbn: '978-85-325-0812-6',
      category: 'Literatura Brasileira',
      genre: 'Novela Psicológica',
      synopsis:
        'Por meio do narrador Rodrigo S.M., Clarice Lispector acompanha a existência frágil de Macabéa, datilógrafa alagoana recém-chegada ao Rio de Janeiro. Breve e lancinante, o livro interroga o direito à voz, a solidão urbana e o próprio ato de narrar.',
      cover_url: '/covers/hora_da_estrela.svg',
      status: 'Disponível',
      shelf_location: 'Ala A · Estante 06 · Prateleira 03 · Tombo 1977-03',
      edition: 'Edição Manuscritos',
      language: 'Português',
      featured: 0,
      created_at: daysAgo(12),
    },
    {
      title: 'Raízes do Brasil',
      author: 'Sérgio Buarque de Holanda',
      publisher: 'Companhia das Letras',
      publication_year: 1936,
      pages: 220,
      isbn: '978-85-359-2548-7',
      category: 'História & Sociedade',
      genre: 'Sociologia e História',
      synopsis:
        'Ensaio clássico que investiga a herança ibérica na formação social e política do país, cunhando conceitos fundamentais como o "homem cordial" e a tensão entre o universo rural e a urbanização moderna.',
      cover_url: '/covers/raizes_do_brasil.svg',
      status: 'Disponível',
      shelf_location: 'Ala B · Estante 02 · Prateleira 02 · Tombo 1936-09',
      edition: 'Edição Crítica 80 Anos',
      language: 'Português',
      featured: 0,
      created_at: daysAgo(16),
    },
    {
      title: 'Alguma Poesia',
      author: 'Carlos Drummond de Andrade',
      publisher: 'Edições Pindorama / Companhia das Letras',
      publication_year: 1930,
      pages: 144,
      isbn: '978-85-359-2285-1',
      category: 'Poesia',
      genre: 'Poesia Moderna',
      synopsis:
        'Livro de estreia de Carlos Drummond de Andrade, reunindo poemas icônicos como "Poema de Sete Faces" e "No Meio do Caminho". Com concisão irônica e lirismo contido, inaugura uma dicção decisiva na poesia brasileira contemporânea.',
      cover_url: '/covers/alguma_poesia.svg',
      status: 'Emprestado',
      shelf_location: 'Ala C · Estante 01 · Prateleira 02 · Tombo 1930-05',
      edition: 'Edição Fac-similar Comentada',
      language: 'Português',
      featured: 0,
      created_at: daysAgo(9),
    },
    {
      title: 'Ficções',
      author: 'Jorge Luis Borges',
      publisher: 'Companhia das Letras',
      publication_year: 1944,
      pages: 176,
      isbn: '978-85-359-0991-3',
      category: 'Contos & Fantástico',
      genre: 'Contos Filosóficos',
      synopsis:
        'Coletânea célebre que reúne "A Biblioteca de Babel", "O Jardim de Veredas que se Bifurcam" e "Funes, o Memorioso". Borges transforma labirintos, espelhos, enciclopédias imaginárias e bibliotecas infinitas em narrativas de precisão geométrica.',
      cover_url: '/covers/ficcoes.svg',
      status: 'Disponível',
      shelf_location: 'Ala C · Estante 04 · Prateleira 01 · Tombo 1944-12',
      edition: 'Tradução Davi Arrigucci Jr.',
      language: 'Português',
      featured: 0,
      created_at: daysAgo(5),
    },
    {
      title: 'O Mundo Assombrado pelos Demônios',
      author: 'Carl Sagan',
      publisher: 'Companhia das Letras',
      publication_year: 1995,
      pages: 512,
      isbn: '978-85-359-0834-3',
      category: 'Ciências',
      genre: 'Divulgação Científica',
      synopsis:
        'Em defesa apaixonada da razão e da curiosidade investigativa, o astrônomo Carl Sagan apresenta o método científico como uma vela acesa na escuridão, desconstruindo pseudociências e celebrando o pensamento crítico cidadão.',
      cover_url: '/covers/mundo_assombrado.svg',
      status: 'Disponível',
      shelf_location: 'Ala E · Estante 03 · Prateleira 02 · Tombo 1995-08',
      edition: '5ª Reimpressão',
      language: 'Português',
      featured: 0,
      created_at: daysAgo(2),
    },
    {
      title: 'A República',
      author: 'Platão',
      publisher: 'Edipro / Acervo Filosófico',
      publication_year: 2019,
      pages: 416,
      isbn: '978-85-7283-902-0',
      category: 'Filosofia',
      genre: 'Filosofia Clássica',
      synopsis:
        'Diálogo socrático fundamental sobre a natureza da justiça, a organização da pólis ideal, a educação dos cidadãos e a célebre Alegoria da Caverna. Exemplar atualmente encaminhado ao setor de restauro de encadernação.',
      cover_url: '/covers/a_republica.svg',
      status: 'Indisponível',
      shelf_location: 'Ala F · Estante 01 · Prateleira 01 · Tombo 0380-01',
      edition: 'Tradução direta do grego · Edição Bilíngue',
      language: 'Português / Grego Clássico',
      featured: 0,
      created_at: daysAgo(14),
    },
    {
      title: 'Quarto de Despejo: Diário de uma Favelada',
      author: 'Carolina Maria de Jesus',
      publisher: 'Editora Ática',
      publication_year: 1960,
      pages: 200,
      isbn: '978-85-08-17127-9',
      category: 'Memórias & Biografias',
      genre: 'Diário e Crônica Social',
      synopsis:
        'Escrito em cadernos encontrados no lixo entre 1955 e 1960 na favela do Canindé, em São Paulo, o diário de Carolina Maria de Jesus testemunha com lucidez poética e força documental a luta diária pela sobrevivência e pela dignidade.',
      cover_url: '/covers/quarto_de_despejo.svg',
      status: 'Disponível',
      shelf_location: 'Ala B · Estante 05 · Prateleira 03 · Tombo 1960-02',
      edition: '10ª Edição de Acervo',
      language: 'Português',
      featured: 0,
      created_at: daysAgo(1),
    },
  ];

  const insertBook = db.prepare(`
    INSERT INTO books (
      title, author, publisher, publication_year, pages, isbn, category, genre,
      synopsis, cover_url, status, shelf_location, edition, language, featured,
      created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const bookIds: Record<string, number> = {};
  for (const b of initialBooks) {
    const res = insertBook.run(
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
      b.created_at,
      b.created_at
    );
    bookIds[b.title] = Number(res.lastInsertRowid);
  }

  const insertReview = db.prepare(`
    INSERT INTO reviews (book_id, reviewer_name, rating, comment, status, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  const seedReviews: Array<{
    title: string;
    reviewer_name: string;
    rating: number;
    comment: string;
    status: ReviewStatus;
    days: number;
  }> = [
    {
      title: 'Dom Casmurro',
      reviewer_name: 'Helena Vasconcelos',
      rating: 5,
      comment:
        'A edição crítica da biblioteca possui notas de rodapé excelentes sobre o Rio de Janeiro oitocentista. A encadernação está muito bem conservada.',
      status: 'Aprovada',
      days: 18,
    },
    {
      title: 'Dom Casmurro',
      reviewer_name: 'Rafael Mendonça',
      rating: 5,
      comment:
        'Cada releitura revela novas nuances no discurso de Bentinho. Recomendo consultar no salão principal pela tranquilidade do ambiente.',
      status: 'Aprovada',
      days: 10,
    },
    {
      title: 'Grande Sertão: Veredas',
      reviewer_name: 'Beatriz Alencar',
      rating: 5,
      comment:
        'Obra monumental. O glossário ao final desta edição de capa dura ajuda imensamente nas primeiras cinquenta páginas.',
      status: 'Aprovada',
      days: 11,
    },
    {
      title: 'Ficções',
      reviewer_name: 'Lucas Cavalcanti',
      rating: 5,
      comment:
        'Ler "A Biblioteca de Babel" sentado entre as estantes reais desta biblioteca foi uma experiência inesquecível.',
      status: 'Aprovada',
      days: 4,
    },
    {
      title: 'Os Sertões',
      reviewer_name: 'Mariana Tavares',
      rating: 4,
      comment:
        'Texto denso e exige fôlego na primeira parte geográfica, mas os capítulos finais sobre Canudos são avassaladores.',
      status: 'Aprovada',
      days: 22,
    },
    {
      title: 'Quarto de Despejo: Diário de uma Favelada',
      reviewer_name: 'Camila Nogueira',
      rating: 5,
      comment:
        'Leitura urgente e comovente. A lucidez da escrita de Carolina atravessa décadas com impressionante atualidade.',
      status: 'Aprovada',
      days: 1,
    },
    {
      title: 'A Hora da Estrela',
      reviewer_name: 'Pedro Henrique Costa',
      rating: 5,
      comment:
        'Curto na extensão, gigantesco na profundidade. Esta edição com reproduções dos manuscritos é uma joia do acervo.',
      status: 'Aprovada',
      days: 7,
    },
    {
      title: 'O Mundo Assombrado pelos Demônios',
      reviewer_name: 'Thiago Ferreira',
      rating: 5,
      comment:
        'Essencial para compreender como funciona o ceticismo saudável e a beleza da investigação científica.',
      status: 'Aprovada',
      days: 2,
    },
    {
      title: 'Arquitetura da Luz e do Concreto no Brasil',
      reviewer_name: 'Sofia Rezende',
      rating: 5,
      comment:
        'Pranchas fotográficas impecáveis e papel de alta gramatura. Excelente material de pesquisa para estudantes de arquitetura.',
      status: 'Aprovada',
      days: 2,
    },
    {
      title: 'Macunaíma: O Herói sem Nenhum Caráter',
      reviewer_name: 'André Silveira',
      rating: 4,
      comment:
        'A edição comentada esclarece inúmeras expressões regionais. Aguardando a devolução para concluir minha pesquisa.',
      status: 'Aprovada',
      days: 8,
    },
    {
      title: 'Raízes do Brasil',
      reviewer_name: 'Gustavo Pires',
      rating: 4,
      comment:
        'Clássico indispensável para entender a formação institucional brasileira.',
      status: 'Pendente',
      days: 0,
    },
  ];

  for (const r of seedReviews) {
    const bookId = bookIds[r.title];
    if (bookId) {
      insertReview.run(bookId, r.reviewer_name, r.rating, r.comment, r.status, daysAgo(r.days));
    }
  }
}

function seedInitialSuggestions() {
  const countRow = db.prepare('SELECT COUNT(*) as total FROM book_suggestions').get() as { total: number };
  if (countRow.total > 0) {
    return;
  }

  const now = Date.now();
  const daysAgo = (days: number) => new Date(now - days * 86400000).toISOString();

  const insertSuggestion = db.prepare(`
    INSERT INTO book_suggestions (
      student_id, student_name, student_email, is_anonymous,
      book_title, author, category, justification,
      status, manager_reply, replied_at, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  insertSuggestion.run(
    null,
    '',
    '',
    1,
    'Vidas Secas',
    'Graciliano Ramos',
    'Literatura Brasileira',
    'Seria muito útil termos mais exemplares deste clássico disponíveis para os trabalhos de literatura do 3º ano.',
    'Aprovada',
    'Sugestão excelente! Já incluímos dois novos exemplares na próxima lista de aquisição da biblioteca.',
    daysAgo(2),
    daysAgo(5)
  );

  insertSuggestion.run(
    null,
    '',
    '',
    1,
    'Torto Arado',
    'Itamar Vieira Junior',
    'Literatura Brasileira',
    'Muitos estudantes têm procurado esta obra para leitura complementar e debates sobre literatura contemporânea.',
    'Em análise',
    '',
    null,
    daysAgo(1)
  );
}

seedInitialData();
seedInitialSuggestions();

type RawBookRow = {
  id: number;
  title: string;
  author: string;
  publisher: string;
  publication_year: number;
  pages: number;
  isbn: string;
  category: string;
  genre: string;
  synopsis: string;
  cover_url: string;
  status: BookStatus;
  shelf_location: string;
  edition: string;
  language: string;
  featured: number;
  avg_rating: number | null;
  review_count: number;
  created_at: string;
  updated_at: string;
};

function mapBookRow(row: RawBookRow): Book {
  return {
    id: row.id,
    title: row.title,
    author: row.author,
    publisher: row.publisher,
    publication_year: row.publication_year,
    pages: row.pages,
    isbn: row.isbn,
    category: row.category,
    genre: row.genre,
    synopsis: row.synopsis,
    cover_url: row.cover_url,
    status: row.status,
    shelf_location: row.shelf_location,
    edition: row.edition,
    language: row.language,
    featured: Boolean(row.featured),
    avg_rating: row.avg_rating ? Number(Number(row.avg_rating).toFixed(1)) : 0,
    review_count: Number(row.review_count || 0),
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

const BOOK_WITH_RATINGS_SELECT = `
  SELECT
    b.*,
    COALESCE((
      SELECT AVG(r.rating) FROM reviews r
      WHERE r.book_id = b.id AND r.status = 'Aprovada'
    ), 0) AS avg_rating,
    COALESCE((
      SELECT COUNT(*) FROM reviews r
      WHERE r.book_id = b.id AND r.status = 'Aprovada'
    ), 0) AS review_count
  FROM books b
`;

export function queryBooks(filters: {
  q?: string;
  category?: string;
  status?: string;
  sort?: string;
  featured?: boolean;
}): Book[] {
  const conditions: string[] = [];
  const params: Array<string | number> = [];

  if (filters.q && filters.q.trim()) {
    const term = `%${filters.q.trim().toLowerCase()}%`;
    conditions.push(`(
      LOWER(b.title) LIKE ? OR
      LOWER(b.author) LIKE ? OR
      LOWER(b.category) LIKE ? OR
      LOWER(b.genre) LIKE ? OR
      LOWER(b.publisher) LIKE ? OR
      LOWER(b.isbn) LIKE ?
    )`);
    params.push(term, term, term, term, term, term);
  }

  if (filters.category && filters.category !== 'Todas') {
    conditions.push('b.category = ?');
    params.push(filters.category);
  }

  if (filters.status && filters.status !== 'Todos') {
    if (filters.status === 'Indisponiveis') {
      conditions.push("b.status IN ('Emprestado', 'Indisponível')");
    } else {
      conditions.push('b.status = ?');
      params.push(filters.status);
    }
  }

  if (filters.featured) {
    conditions.push('b.featured = 1');
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  let orderClause = 'ORDER BY b.created_at DESC, b.id DESC';
  if (filters.sort === 'top-rated') {
    orderClause = 'ORDER BY avg_rating DESC, review_count DESC, b.title ASC';
  } else if (filters.sort === 'title') {
    orderClause = 'ORDER BY b.title COLLATE NOCASE ASC';
  } else if (filters.sort === 'year') {
    orderClause = 'ORDER BY b.publication_year DESC, b.title ASC';
  }

  const sql = `${BOOK_WITH_RATINGS_SELECT} ${whereClause} ${orderClause}`;
  const rows = db.prepare(sql).all(...params) as RawBookRow[];
  return rows.map(mapBookRow);
}

export function getBookById(id: number): Book | null {
  const row = db
    .prepare(`${BOOK_WITH_RATINGS_SELECT} WHERE b.id = ?`)
    .get(id) as RawBookRow | undefined;
  return row ? mapBookRow(row) : null;
}

export function getApprovedReviewsForBook(bookId: number): Review[] {
  const rows = db
    .prepare(`
      SELECT id, book_id, reviewer_name, rating, comment, status, created_at
      FROM reviews
      WHERE book_id = ? AND status = 'Aprovada'
      ORDER BY created_at DESC, id DESC
    `)
    .all(bookId) as unknown as Array<{
    id: number;
    book_id: number;
    reviewer_name: string;
    rating: number;
    comment: string;
    status: ReviewStatus;
    created_at: string;
  }>;

  return rows.map((r) => ({
    id: Number(r.id),
    book_id: Number(r.book_id),
    reviewer_name: String(r.reviewer_name),
    rating: Number(r.rating),
    comment: String(r.comment),
    status: r.status,
    created_at: String(r.created_at),
  }));
}

export function getCategoriesSummary(): CategorySummary[] {
  const rows = db
    .prepare(`
      SELECT
        category as name,
        COUNT(*) as total_books,
        SUM(CASE WHEN status = 'Disponível' THEN 1 ELSE 0 END) as available_books
      FROM books
      GROUP BY category
      ORDER BY total_books DESC, category ASC
    `)
    .all() as Array<{ name: string; total_books: number; available_books: number }>;

  const coverStmt = db.prepare('SELECT cover_url FROM books WHERE category = ? ORDER BY featured DESC, created_at DESC LIMIT 3');
  return rows.map((row) => {
    const covers = (coverStmt.all(row.name) as Array<{ cover_url: string }>).map((c) => c.cover_url);
    return {
      name: row.name,
      total_books: Number(row.total_books),
      available_books: Number(row.available_books),
      sample_covers: covers,
    };
  });
}

export function getModerationMode(): ModerationMode {
  const row = db.prepare('SELECT value FROM library_settings WHERE key = ?').get('moderation_mode') as
    | { value: string }
    | undefined;
  return row?.value === 'manual' ? 'manual' : 'auto';
}

export function getBookSuggestions(includePrivateStudentEmail = false): BookSuggestion[] {
  const rows = db
    .prepare(`
      SELECT
        id, student_id, student_name, student_email, is_anonymous,
        book_title, author, category, justification,
        status, manager_reply, replied_at, created_at
      FROM book_suggestions
      ORDER BY created_at DESC, id DESC
    `)
    .all() as unknown as Array<{
    id: number;
    student_id: number | null;
    student_name: string;
    student_email: string;
    is_anonymous: number;
    book_title: string;
    author: string;
    category: string;
    justification: string;
    status: SuggestionStatus;
    manager_reply: string;
    replied_at: string | null;
    created_at: string;
  }>;

  return rows.map((row) => {
    const isAnon = Boolean(row.is_anonymous);
    return {
      id: Number(row.id),
      is_anonymous: isAnon,
      display_author: isAnon ? 'Sugestão Anônima' : row.student_name || 'Estudante cadastrado',
      student_email: includePrivateStudentEmail && !isAnon ? row.student_email || null : null,
      book_title: row.book_title,
      author: row.author,
      category: row.category,
      justification: row.justification,
      status: row.status,
      manager_reply: row.manager_reply,
      replied_at: row.replied_at,
      created_at: row.created_at,
    };
  });
}
