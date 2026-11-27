export type BookStatus = 'Disponível' | 'Emprestado' | 'Indisponível';

export type ReviewStatus = 'Aprovada' | 'Pendente' | 'Oculta';

export type ModerationMode = 'auto' | 'manual';

export type SuggestionStatus = 'Em análise' | 'Aprovada' | 'Já no acervo' | 'Recusada';

export interface Book {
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
  featured: boolean;
  avg_rating: number;
  review_count: number;
  created_at: string;
  updated_at: string;
}

export interface Review {
  id: number;
  book_id: number;
  book_title?: string;
  reviewer_name: string;
  rating: number;
  comment: string;
  status: ReviewStatus;
  created_at: string;
}

export interface RatingBreakdown {
  stars: number;
  count: number;
}

export interface BookDetailResponse {
  book: Book;
  reviews: Review[];
  breakdown: RatingBreakdown[];
  moderationMode: ModerationMode;
}

export interface CategorySummary {
  name: string;
  total_books: number;
  available_books: number;
  sample_covers: string[];
}

export interface HighlightsResponse {
  featured: Book[];
  recent: Book[];
  topRated: Book[];
  categories: CategorySummary[];
  stats: {
    totalBooks: number;
    availableBooks: number;
    totalCategories: number;
    totalReviews: number;
  };
}

export interface AdminDashboardResponse {
  stats: {
    totalBooks: number;
    availableBooks: number;
    borrowedBooks: number;
    unavailableBooks: number;
    totalCategories: number;
    totalReviews: number;
    approvedReviews: number;
    pendingReviews: number;
    totalSuggestions: number;
    pendingSuggestions: number;
  };
  topRatedBooks: Book[];
  moderationMode: ModerationMode;
}

export interface AdminAuthStatus {
  needsSetup: boolean;
  envConfigured: boolean;
  authenticated: boolean;
  admin: {
    username: string;
    displayName: string;
  } | null;
}

export interface StudentUser {
  id: number;
  name: string;
  email: string;
  grade_or_course: string;
  created_at: string;
}

export interface BookSuggestion {
  id: number;
  is_anonymous: boolean;
  display_author: string;
  student_email?: string | null;
  book_title: string;
  author: string;
  category: string;
  justification: string;
  status: SuggestionStatus;
  manager_reply: string;
  replied_at: string | null;
  created_at: string;
}
