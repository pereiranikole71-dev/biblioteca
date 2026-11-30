import type { Book, BookStatus, Review, ReviewStatus, SuggestionStatus } from '../types';

export interface SeedBookInput {
  id: string;
  title: string;
  author: string;
  publisher: string;
  publicationYear: number;
  pages: number;
  isbn: string;
  category: string;
  genre: string;
  synopsis: string;
  coverUrl: string;
  status: BookStatus;
  language: string;
  featured: boolean;
  daysAgo: number;
}

export interface SeedReviewInput {
  bookId: string;
  bookTitle: string;
  reviewerName: string;
  rating: number;
  comment: string;
  status: ReviewStatus;
  daysAgo: number;
}

export interface SeedSuggestionInput {
  id: string;
  isAnonymous: boolean;
  studentId: string;
  displayAuthor: string;
  bookTitle: string;
  author: string;
  category: string;
  justification: string;
  status: SuggestionStatus;
  managerReply: string;
  repliedDaysAgo: number | null;
  daysAgo: number;
}

// Ordered oldest-first so sequential Firestore seeding reflects natural recency
export const INITIAL_SEED_BOOKS: SeedBookInput[] = [
  {
    id: 'dom-casmurro',
    title: 'Dom Casmurro',
    author: 'Machado de Assis',
    publisher: 'Editora Garnier / Edição Crítica Acervo',
    publicationYear: 1899,
    pages: 256,
    isbn: '978-85-359-0877-0',
    category: 'Literatura Brasileira',
    genre: 'Romance Realista',
    synopsis:
      'Narrado em primeira pessoa por Bento Santiago — o solitário Dom Casmurro —, o romance reconstitui as memórias de juventude na Rua de Matacavalos, o seminário e o casamento com Capitu. Com ironia refinada e ambiguidade psicológica insuperável, Machado de Assis constrói um dos maiores enigmas da literatura em língua portuguesa sobre o ciúme, a memória e a dúvida.',
    coverUrl: '/src/assets/images/cover_dom_casmurro_1795548910588.jpg',
    status: 'Disponível',
    language: 'Português',
    featured: true,
    daysAgo: 45,
  },
  {
    id: 'os-sertoes',
    title: 'Os Sertões',
    author: 'Euclides da Cunha',
    publisher: 'Laemmert & Cia / Edição Histórica',
    publicationYear: 1902,
    pages: 612,
    isbn: '978-85-359-2711-5',
    category: 'História & Sociedade',
    genre: 'Ensaio Histórico e Reportagem',
    synopsis:
      'Dividido em três partes monumentais — A Terra, O Homem e A Luta —, Euclides da Cunha analisa a geologia, o sertanejo e a campanha militar de Canudos no interior da Bahia. Obra fundadora do pensamento social brasileiro, combina rigor científico, jornalismo de guerra e força literária trágica.',
    coverUrl: '/src/assets/images/cover_sertoes_1795548911132.jpg',
    status: 'Disponível',
    language: 'Português',
    featured: true,
    daysAgo: 38,
  },
  {
    id: 'macunaima',
    title: 'Macunaíma: O Herói sem Nenhum Caráter',
    author: 'Mário de Andrade',
    publisher: 'Oficinas Gráficas Eugênio Cupolo',
    publicationYear: 1928,
    pages: 224,
    isbn: '978-85-209-2561-4',
    category: 'Literatura Brasileira',
    genre: 'Romance Modernista',
    synopsis:
      'Rapsódia fundamental do Modernismo brasileiro, narra as peripécias de Macunaíma desde o nascimento às margens do Uraricoera até sua jornada por São Paulo em busca da pedra muiraquitã. Mário de Andrade funde lendas indígenas, mitologia popular, humor e invenção linguística em um retrato plural do Brasil.',
    coverUrl: '/src/assets/images/cover_modernismo_1795548911682.jpg',
    status: 'Emprestado',
    language: 'Português',
    featured: true,
    daysAgo: 29,
  },
  {
    id: 'grande-sertao-veredas',
    title: 'Grande Sertão: Veredas',
    author: 'João Guimarães Rosa',
    publisher: 'José Olympio Editora',
    publicationYear: 1956,
    pages: 560,
    isbn: '978-85-359-3198-3',
    category: 'Literatura Brasileira',
    genre: 'Romance Regionalista e Filosófico',
    synopsis:
      'Em um longo e hipnótico monólogo diante de um interlocutor silencioso, o ex-jagunço Riobaldo rememora suas travessias pelos gerais mineiros, o pacto metafísico nas Veredas Mortas e o amor velado por Diadorim. Obra-prima absoluta pela reinvenção sintática e poética da língua.',
    coverUrl: '/covers/grande_sertao.svg',
    status: 'Disponível',
    language: 'Português',
    featured: false,
    daysAgo: 20,
  },
  {
    id: 'raizes-do-brasil',
    title: 'Raízes do Brasil',
    author: 'Sérgio Buarque de Holanda',
    publisher: 'Companhia das Letras',
    publicationYear: 1936,
    pages: 220,
    isbn: '978-85-359-2548-7',
    category: 'História & Sociedade',
    genre: 'Sociologia e História',
    synopsis:
      'Ensaio clássico que investiga a herança ibérica na formação social e política do país, cunhando conceitos fundamentais como o "homem cordial" e a tensão entre o universo rural e a urbanização moderna.',
    coverUrl: '/covers/raizes_do_brasil.svg',
    status: 'Disponível',
    language: 'Português',
    featured: false,
    daysAgo: 16,
  },
  {
    id: 'a-republica',
    title: 'A República',
    author: 'Platão',
    publisher: 'Edipro / Acervo Filosófico',
    publicationYear: 2019,
    pages: 416,
    isbn: '978-85-7283-902-0',
    category: 'Filosofia',
    genre: 'Filosofia Clássica',
    synopsis:
      'Diálogo socrático fundamental sobre a natureza da justiça, a organização da pólis ideal, a educação dos cidadãos e a célebre Alegoria da Caverna. Exemplar atualmente encaminhado ao setor de restauro de encadernação.',
    coverUrl: '/covers/a_republica.svg',
    status: 'Indisponível',
    language: 'Português / Grego Clássico',
    featured: false,
    daysAgo: 14,
  },
  {
    id: 'a-hora-da-estrela',
    title: 'A Hora da Estrela',
    author: 'Clarice Lispector',
    publisher: 'Rocco / Edição de Acervo',
    publicationYear: 1977,
    pages: 88,
    isbn: '978-85-325-0812-6',
    category: 'Literatura Brasileira',
    genre: 'Novela Psicológica',
    synopsis:
      'Por meio do narrador Rodrigo S.M., Clarice Lispector acompanha a existência frágil de Macabéa, datilógrafa alagoana recém-chegada ao Rio de Janeiro. Breve e lancinante, o livro interroga o direito à voz, a solidão urbana e o próprio ato de narrar.',
    coverUrl: '/covers/hora_da_estrela.svg',
    status: 'Disponível',
    language: 'Português',
    featured: false,
    daysAgo: 12,
  },
  {
    id: 'alguma-poesia',
    title: 'Alguma Poesia',
    author: 'Carlos Drummond de Andrade',
    publisher: 'Edições Pindorama / Companhia das Letras',
    publicationYear: 1930,
    pages: 144,
    isbn: '978-85-359-2285-1',
    category: 'Poesia',
    genre: 'Poesia Moderna',
    synopsis:
      'Livro de estreia de Carlos Drummond de Andrade, reunindo poemas icônicos como "Poema de Sete Faces" e "No Meio do Caminho". Com concisão irônica e lirismo contido, inaugura uma dicção decisiva na poesia brasileira contemporânea.',
    coverUrl: '/covers/alguma_poesia.svg',
    status: 'Emprestado',
    language: 'Português',
    featured: false,
    daysAgo: 9,
  },
  {
    id: 'ficcoes',
    title: 'Ficções',
    author: 'Jorge Luis Borges',
    publisher: 'Companhia das Letras',
    publicationYear: 1944,
    pages: 176,
    isbn: '978-85-359-0991-3',
    category: 'Contos & Fantástico',
    genre: 'Contos Filosóficos',
    synopsis:
      'Coletânea célebre que reúne "A Biblioteca de Babel", "O Jardim de Veredas que se Bifurcam" e "Funes, o Memorioso". Borges transforma labirintos, espelhos, enciclopédias imaginárias e bibliotecas infinitas em narrativas de precisão geométrica.',
    coverUrl: '/covers/ficcoes.svg',
    status: 'Disponível',
    language: 'Português',
    featured: false,
    daysAgo: 5,
  },
  {
    id: 'arquitetura-da-luz',
    title: 'Arquitetura da Luz e do Concreto no Brasil',
    author: 'Lina Bo Bardi & Roberto Burle Marx',
    publisher: 'Imprensa Oficial / Acervo Paulista',
    publicationYear: 1994,
    pages: 340,
    isbn: '978-85-7526-412-6',
    category: 'Artes & Arquitetura',
    genre: 'Monografia Arquitetônica',
    synopsis:
      'Volume fotográfico e documental dedicado às relações entre estrutura brutalista, travertino, iluminação natural e paisagismo tropical na arquitetura brasileira do século XX. Reúne plantas originais, cadernos de esboços e ensaios curatoriais preservados para consulta em mesa de leitura.',
    coverUrl: '/src/assets/images/cover_arquitetura_luz_1795548912091.jpg',
    status: 'Disponível',
    language: 'Português / Inglês',
    featured: true,
    daysAgo: 3,
  },
  {
    id: 'mundo-assombrado',
    title: 'O Mundo Assombrado pelos Demônios',
    author: 'Carl Sagan',
    publisher: 'Companhia das Letras',
    publicationYear: 1995,
    pages: 512,
    isbn: '978-85-359-0834-3',
    category: 'Ciências',
    genre: 'Divulgação Científica',
    synopsis:
      'Em defesa apaixonada da razão e da curiosidade investigativa, o astrônomo Carl Sagan apresenta o método científico como uma vela acesa na escuridão, desconstruindo pseudociências e celebrando o pensamento crítico cidadão.',
    coverUrl: '/covers/mundo_assombrado.svg',
    status: 'Disponível',
    language: 'Português',
    featured: false,
    daysAgo: 2,
  },
  {
    id: 'quarto-de-despejo',
    title: 'Quarto de Despejo: Diário de uma Favelada',
    author: 'Carolina Maria de Jesus',
    publisher: 'Editora Ática',
    publicationYear: 1960,
    pages: 200,
    isbn: '978-85-08-17127-9',
    category: 'Memórias & Biografias',
    genre: 'Diário e Crônica Social',
    synopsis:
      'Escrito em cadernos encontrados no lixo entre 1955 e 1960 na favela do Canindé, em São Paulo, o diário de Carolina Maria de Jesus testemunha com lucidez poética e força documental a luta diária pela sobrevivência e pela dignidade.',
    coverUrl: '/covers/quarto_de_despejo.svg',
    status: 'Disponível',
    language: 'Português',
    featured: false,
    daysAgo: 1,
  },
];

export const INITIAL_SEED_REVIEWS: SeedReviewInput[] = [
  {
    bookId: 'dom-casmurro',
    bookTitle: 'Dom Casmurro',
    reviewerName: 'Helena Vasconcelos',
    rating: 5,
    comment:
      'A edição da biblioteca possui notas de rodapé excelentes sobre o Rio de Janeiro oitocentista. A encadernação está muito bem conservada.',
    status: 'Aprovada',
    daysAgo: 18,
  },
  {
    bookId: 'dom-casmurro',
    bookTitle: 'Dom Casmurro',
    reviewerName: 'Rafael Mendonça',
    rating: 5,
    comment:
      'Cada releitura revela novas nuances no discurso de Bentinho. Recomendo consultar no salão principal pela tranquilidade do ambiente.',
    status: 'Aprovada',
    daysAgo: 10,
  },
  {
    bookId: 'grande-sertao-veredas',
    bookTitle: 'Grande Sertão: Veredas',
    reviewerName: 'Beatriz Alencar',
    rating: 5,
    comment:
      'Obra monumental. O glossário ao final deste volume ajuda imensamente nas primeiras cinquenta páginas.',
    status: 'Aprovada',
    daysAgo: 11,
  },
  {
    bookId: 'ficcoes',
    bookTitle: 'Ficções',
    reviewerName: 'Lucas Cavalcanti',
    rating: 5,
    comment:
      'Ler "A Biblioteca de Babel" sentado entre as estantes reais desta biblioteca foi uma experiência inesquecível.',
    status: 'Aprovada',
    daysAgo: 4,
  },
  {
    bookId: 'os-sertoes',
    bookTitle: 'Os Sertões',
    reviewerName: 'Mariana Tavares',
    rating: 4,
    comment:
      'Texto denso e exige fôlego na primeira parte geográfica, mas os capítulos finais sobre Canudos são avassaladores.',
    status: 'Aprovada',
    daysAgo: 22,
  },
  {
    bookId: 'quarto-de-despejo',
    bookTitle: 'Quarto de Despejo: Diário de uma Favelada',
    reviewerName: 'Camila Nogueira',
    rating: 5,
    comment:
      'Leitura urgente e comovente. A lucidez da escrita de Carolina atravessa décadas com impressionante atualidade.',
    status: 'Aprovada',
    daysAgo: 1,
  },
  {
    bookId: 'a-hora-da-estrela',
    bookTitle: 'A Hora da Estrela',
    reviewerName: 'Pedro Henrique Costa',
    rating: 5,
    comment:
      'Curto na extensão, gigantesco na profundidade. Este exemplar é uma joia do acervo.',
    status: 'Aprovada',
    daysAgo: 7,
  },
  {
    bookId: 'mundo-assombrado',
    bookTitle: 'O Mundo Assombrado pelos Demônios',
    reviewerName: 'Thiago Ferreira',
    rating: 5,
    comment:
      'Essencial para compreender como funciona o ceticismo saudável e a beleza da investigação científica.',
    status: 'Aprovada',
    daysAgo: 2,
  },
  {
    bookId: 'arquitetura-da-luz',
    bookTitle: 'Arquitetura da Luz e do Concreto no Brasil',
    reviewerName: 'Sofia Rezende',
    rating: 5,
    comment:
      'Pranchas fotográficas impecáveis e papel de alta gramatura. Excelente material de pesquisa para estudantes.',
    status: 'Aprovada',
    daysAgo: 2,
  },
  {
    bookId: 'macunaima',
    bookTitle: 'Macunaíma: O Herói sem Nenhum Caráter',
    reviewerName: 'André Silveira',
    rating: 4,
    comment:
      'A edição comentada esclarece inúmeras expressões regionais. Aguardando a devolução para concluir minha pesquisa.',
    status: 'Aprovada',
    daysAgo: 8,
  },
  {
    bookId: 'raizes-do-brasil',
    bookTitle: 'Raízes do Brasil',
    reviewerName: 'Gustavo Pires',
    rating: 4,
    comment: 'Clássico indispensável para entender a formação institucional brasileira.',
    status: 'Pendente',
    daysAgo: 0,
  },
];

export const INITIAL_SEED_SUGGESTIONS: SeedSuggestionInput[] = [
  {
    id: 'sug-vidas-secas',
    isAnonymous: true,
    studentId: '',
    displayAuthor: 'Sugestão Anônima',
    bookTitle: 'Vidas Secas',
    author: 'Graciliano Ramos',
    category: 'Literatura Brasileira',
    justification:
      'Seria muito útil termos mais exemplares deste clássico disponíveis para os trabalhos de literatura do 3º ano.',
    status: 'Aprovada',
    managerReply:
      'Sugestão excelente! Já incluímos dois novos exemplares na próxima lista de aquisição da biblioteca.',
    repliedDaysAgo: 2,
    daysAgo: 5,
  },
  {
    id: 'sug-torto-arado',
    isAnonymous: true,
    studentId: '',
    displayAuthor: 'Sugestão Anônima',
    bookTitle: 'Torto Arado',
    author: 'Itamar Vieira Junior',
    category: 'Literatura Brasileira',
    justification:
      'Muitos estudantes têm procurado esta obra para leitura complementar e debates sobre literatura contemporânea.',
    status: 'Em análise',
    managerReply: '',
    repliedDaysAgo: null,
    daysAgo: 1,
  },
];

export function buildPreviewCatalog(): { books: Book[]; reviews: Review[] } {
  const now = Date.now();
  const reviews: Review[] = INITIAL_SEED_REVIEWS.map((r, idx) => ({
    id: `preview-rev-${idx + 1}`,
    book_id: r.bookId,
    book_title: r.bookTitle,
    reviewer_name: r.reviewerName,
    rating: r.rating,
    comment: r.comment,
    status: r.status,
    created_at: new Date(now - r.daysAgo * 86400000).toISOString(),
  }));

  const approvedByBook = new Map<string, Review[]>();
  for (const r of reviews) {
    if (r.status === 'Aprovada') {
      const list = approvedByBook.get(r.book_id) || [];
      list.push(r);
      approvedByBook.set(r.book_id, list);
    }
  }

  const books: Book[] = INITIAL_SEED_BOOKS.map((b) => {
    const bookReviews = approvedByBook.get(b.id) || [];
    const avg =
      bookReviews.length > 0
        ? Math.round((bookReviews.reduce((acc, item) => acc + item.rating, 0) / bookReviews.length) * 10) / 10
        : 0;
    const iso = new Date(now - b.daysAgo * 86400000).toISOString();
    return {
      id: b.id,
      title: b.title,
      author: b.author,
      publisher: b.publisher,
      publication_year: b.publicationYear,
      pages: b.pages,
      isbn: b.isbn,
      category: b.category,
      genre: b.genre,
      synopsis: b.synopsis,
      cover_url: b.coverUrl,
      status: b.status,
      language: b.language,
      featured: b.featured,
      avg_rating: avg,
      review_count: bookReviews.length,
      created_at: iso,
      updated_at: iso,
    };
  });

  return { books, reviews };
}
