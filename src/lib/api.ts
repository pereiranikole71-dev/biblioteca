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

export function getSafeImageUrl(url: string | undefined | null): string {
  if (!url) return '';
  const trimmed = url.trim();
  if (
    trimmed.startsWith('/src/assets/images/') ||
    trimmed.startsWith('/assets/aistudio/') ||
    trimmed.startsWith('/covers/') ||
    trimmed.startsWith('/uploads/')
  ) {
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

async function requestJson<T>(url: string, options: RequestInit = {}, token?: string | null): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const response = await fetch(url, { ...options, headers });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || 'Ocorreu um erro ao processar a solicitação.');
  }
  return data as T;
}

export const api = {
  getHighlights: () => requestJson<HighlightsResponse>('/api/highlights'),

  getCategories: () => requestJson<{ categories: CategorySummary[] }>('/api/categories'),

  getBooks: (params: {
    q?: string;
    category?: string;
    status?: string;
    sort?: string;
    featured?: boolean;
  }) => {
    const search = new URLSearchParams();
    if (params.q) search.set('q', params.q);
    if (params.category && params.category !== 'Todas') search.set('category', params.category);
    if (params.status && params.status !== 'Todos') search.set('status', params.status);
    if (params.sort) search.set('sort', params.sort);
    if (params.featured) search.set('featured', '1');
    const qs = search.toString();
    return requestJson<{ books: Book[] }>(`/api/books${qs ? `?${qs}` : ''}`);
  },

  getBookDetail: (id: number) => requestJson<BookDetailResponse>(`/api/books/${id}`),

  submitReview: (
    bookId: number,
    payload: { reviewer_name: string; rating: number; comment: string }
  ) =>
    requestJson<{ review: Review; pendingModeration: boolean }>(`/api/books/${bookId}/reviews`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // --- Student Accounts & Suggestions ---
  registerStudent: (payload: {
    name: string;
    email: string;
    grade_or_course: string;
    password: string;
  }) =>
    requestJson<{ token: string; student: StudentUser }>('/api/students/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  loginStudent: (payload: { email: string; password: string }) =>
    requestJson<{ token: string; student: StudentUser }>('/api/students/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getStudentMe: (token: string) => requestJson<{ student: StudentUser }>('/api/students/me', {}, token),

  getSuggestions: () => requestJson<{ suggestions: BookSuggestion[] }>('/api/suggestions'),

  submitSuggestion: (
    payload: {
      book_title: string;
      author: string;
      category: string;
      justification: string;
      is_anonymous: boolean;
    },
    token?: string | null
  ) =>
    requestJson<{ suggestion: BookSuggestion }>(
      '/api/suggestions',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      token
    ),

  // --- Admin ---
  getAuthStatus: (token?: string | null) =>
    requestJson<AdminAuthStatus>('/api/admin/auth-status', {}, token),

  bootstrapAdmin: (payload: { username: string; displayName: string; password: string }) =>
    requestJson<{ token: string; admin: { username: string; displayName: string } }>(
      '/api/admin/bootstrap',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  loginAdmin: (payload: { username: string; password: string }) =>
    requestJson<{ token: string; admin: { username: string; displayName: string } }>(
      '/api/admin/login',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  getAdminDashboard: (token: string) =>
    requestJson<AdminDashboardResponse>('/api/admin/dashboard', {}, token),

  getAdminBooks: (token: string) => requestJson<{ books: Book[] }>('/api/admin/books', {}, token),

  createBook: (token: string, payload: Record<string, unknown>) =>
    requestJson<{ book: Book }>(
      '/api/admin/books',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      token
    ),

  updateBook: (token: string, id: number, payload: Record<string, unknown>) =>
    requestJson<{ book: Book }>(
      `/api/admin/books/${id}`,
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      },
      token
    ),

  updateBookStatus: (token: string, id: number, status: BookStatus) =>
    requestJson<{ book: Book }>(
      `/api/admin/books/${id}/status`,
      {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      },
      token
    ),

  deleteBook: (token: string, id: number) =>
    requestJson<{ deleted: boolean }>(
      `/api/admin/books/${id}`,
      {
        method: 'DELETE',
      },
      token
    ),

  uploadCover: (token: string, filename: string, data: string) =>
    requestJson<{ url: string }>(
      '/api/admin/upload-cover',
      {
        method: 'POST',
        body: JSON.stringify({ filename, data }),
      },
      token
    ),

  getAdminReviews: (token: string, status: string = 'Todas') =>
    requestJson<{ reviews: Review[]; moderationMode: ModerationMode }>(
      `/api/admin/reviews?status=${encodeURIComponent(status)}`,
      {},
      token
    ),

  updateReviewStatus: (token: string, id: number, status: ReviewStatus) =>
    requestJson<{ updated: boolean; status: ReviewStatus }>(
      `/api/admin/reviews/${id}`,
      {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      },
      token
    ),

  deleteReview: (token: string, id: number) =>
    requestJson<{ deleted: boolean }>(
      `/api/admin/reviews/${id}`,
      {
        method: 'DELETE',
      },
      token
    ),

  updateSettings: (token: string, moderationMode: ModerationMode) =>
    requestJson<{ moderationMode: ModerationMode }>(
      '/api/admin/settings',
      {
        method: 'PATCH',
        body: JSON.stringify({ moderationMode }),
      },
      token
    ),

  getAdminSuggestions: (token: string) =>
    requestJson<{ suggestions: BookSuggestion[] }>('/api/admin/suggestions', {}, token),

  updateAdminSuggestion: (
    token: string,
    id: number,
    payload: { status: SuggestionStatus; manager_reply: string }
  ) =>
    requestJson<{ updated: boolean }>(
      `/api/admin/suggestions/${id}`,
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      },
      token
    ),

  deleteAdminSuggestion: (token: string, id: number) =>
    requestJson<{ deleted: boolean }>(
      `/api/admin/suggestions/${id}`,
      {
        method: 'DELETE',
      },
      token
    ),
};
