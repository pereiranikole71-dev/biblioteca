import { type ChangeEvent, type FormEvent, useCallback, useEffect, useState } from 'react';
import {
  Check,
  Edit3,
  EyeOff,
  Lock,
  LogOut,
  Plus,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  AdminAuthStatus,
  AdminDashboardResponse,
  Book,
  BookStatus,
  BookSuggestion,
  ModerationMode,
  Review,
  ReviewStatus,
  SuggestionStatus,
} from '../types';
import { api, compressCoverToDataUrl } from '../lib/api';
import { BookCover, StarRatingDisplay } from './LibraryComponents';

interface AdminViewProps {
  authStatus: AdminAuthStatus;
  authLoading: boolean;
  onAdminAuthenticated: (status: AdminAuthStatus) => void;
  onLogout: () => Promise<void> | void;
  onCatalogMutated: () => void;
}

type AdminTab = 'dashboard' | 'acervo' | 'avaliacoes' | 'sugestoes';

interface BookFormState {
  title: string;
  author: string;
  publisher: string;
  publication_year: string;
  pages: string;
  isbn: string;
  category: string;
  genre: string;
  synopsis: string;
  cover_url: string;
  status: BookStatus;
  language: string;
  featured: boolean;
}

const EMPTY_BOOK_FORM: BookFormState = {
  title: '',
  author: '',
  publisher: '',
  publication_year: String(new Date().getFullYear()),
  pages: '200',
  isbn: '',
  category: 'Literatura Brasileira',
  genre: 'Romance',
  synopsis: '',
  cover_url: '/covers/grande_sertao.svg',
  status: 'Disponível',
  language: 'Português',
  featured: false,
};

export function AdminView({
  authStatus,
  authLoading,
  onAdminAuthenticated,
  onLogout,
  onCatalogMutated,
}: AdminViewProps) {
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [authSubmitting, setAuthSubmitting] = useState(false);

  // Admin Workspace State
  const [tab, setTab] = useState<AdminTab>('dashboard');
  const [dashboard, setDashboard] = useState<AdminDashboardResponse | null>(null);
  const [books, setBooks] = useState<Book[]>([]);
  const [reviews, setReviews] = useState<Review[]>([]);
  const [suggestions, setSuggestions] = useState<BookSuggestion[]>([]);
  const [suggestionDrafts, setSuggestionDrafts] = useState<
    Record<string, { status: SuggestionStatus; reply: string }>
  >({});
  const [reviewFilter, setReviewFilter] = useState<string>('Todas');
  const [moderationMode, setModerationMode] = useState<ModerationMode>('auto');
  const [bookSearch, setBookSearch] = useState('');
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [loadingWorkspace, setLoadingWorkspace] = useState(false);

  // Book Create / Edit Modal
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingBookId, setEditingBookId] = useState<string | null>(null);
  const [bookForm, setBookForm] = useState<BookFormState>(EMPTY_BOOK_FORM);
  const [uploadingCover, setUploadingCover] = useState(false);
  const [savingBook, setSavingBook] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Confirmation Dialog
  const [confirmDelete, setConfirmDelete] = useState<
    | { type: 'book'; id: string; label: string }
    | { type: 'review'; id: string; label: string }
    | { type: 'suggestion'; id: string; label: string }
    | null
  >(null);

  const loadWorkspaceData = useCallback(async () => {
    if (!authStatus.authenticated) return;
    setLoadingWorkspace(true);
    setWorkspaceError(null);
    try {
      const data = await api.getAdminWorkspaceData(reviewFilter);
      setDashboard(data.dashboard);
      setModerationMode(data.dashboard.moderationMode);
      setBooks(data.books);
      setReviews(data.reviews);
      setSuggestions(data.suggestions);

      const drafts: Record<string, { status: SuggestionStatus; reply: string }> = {};
      for (const s of data.suggestions) {
        drafts[s.id] = { status: s.status, reply: s.manager_reply || '' };
      }
      setSuggestionDrafts(drafts);
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : 'Erro ao carregar dados do painel.');
    } finally {
      setLoadingWorkspace(false);
    }
  }, [authStatus.authenticated, reviewFilter]);

  useEffect(() => {
    if (authStatus.authenticated) {
      void loadWorkspaceData();
    }
  }, [authStatus.authenticated, loadWorkspaceData]);

  const handleBootstrapSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (password !== confirmPassword) {
      setAuthError('As senhas digitadas não coincidem.');
      return;
    }
    setAuthSubmitting(true);
    try {
      const status = await api.bootstrapAdmin({
        displayName: displayName.trim(),
        email: email.trim().toLowerCase(),
        password,
      });
      setPassword('');
      setConfirmPassword('');
      onAdminAuthenticated(status);
      onCatalogMutated();
    } catch (err) {
      setAuthError(
        err instanceof Error ? err.message : 'Não foi possível cadastrar o regente.'
      );
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLoginSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setAuthSubmitting(true);
    try {
      const status = await api.loginAdmin({
        email: email.trim().toLowerCase(),
        password,
      });
      setPassword('');
      onAdminAuthenticated(status);
      onCatalogMutated();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'E-mail ou senha inválidos.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const openCreateModal = () => {
    setEditingBookId(null);
    setBookForm(EMPTY_BOOK_FORM);
    setFormError(null);
    setEditorOpen(true);
  };

  const openEditModal = (book: Book) => {
    setEditingBookId(book.id);
    setBookForm({
      title: book.title,
      author: book.author,
      publisher: book.publisher,
      publication_year: String(book.publication_year),
      pages: String(book.pages),
      isbn: book.isbn,
      category: book.category,
      genre: book.genre,
      synopsis: book.synopsis,
      cover_url: book.cover_url,
      status: book.status,
      language: book.language,
      featured: book.featured,
    });
    setFormError(null);
    setEditorOpen(true);
  };

  const handleCoverFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFormError(null);
    setUploadingCover(true);
    try {
      const compressedDataUrl = await compressCoverToDataUrl(file);
      setBookForm((prev) => ({ ...prev, cover_url: compressedDataUrl }));
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Erro ao processar imagem de capa.');
    } finally {
      setUploadingCover(false);
    }
  };

  const handleSaveBook = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSavingBook(true);

    const payload = {
      ...bookForm,
      publication_year: Number(bookForm.publication_year),
      pages: Number(bookForm.pages),
    };

    try {
      if (editingBookId) {
        await api.updateBook(editingBookId, payload);
        setActionNotice(`Obra "${bookForm.title}" atualizada no acervo.`);
      } else {
        await api.createBook(payload);
        setActionNotice(`Obra "${bookForm.title}" cadastrada no acervo.`);
      }
      setEditorOpen(false);
      await loadWorkspaceData();
      onCatalogMutated();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Não foi possível salvar a obra.');
    } finally {
      setSavingBook(false);
    }
  };

  const handleQuickStatusChange = async (bookId: string, status: BookStatus) => {
    try {
      await api.updateBookStatus(bookId, status);
      setActionNotice('Disponibilidade atualizada no catálogo público.');
      await loadWorkspaceData();
      onCatalogMutated();
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : 'Erro ao alterar disponibilidade.');
    }
  };

  const handleReviewStatusChange = async (reviewId: string, status: ReviewStatus) => {
    try {
      await api.updateReviewStatus(reviewId, status);
      setActionNotice(`Avaliação marcada como "${status}".`);
      await loadWorkspaceData();
      onCatalogMutated();
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : 'Erro ao moderar avaliação.');
    }
  };

  const handleToggleModerationMode = async (nextMode: ModerationMode) => {
    try {
      const savedMode = await api.updateSettings(nextMode);
      setModerationMode(savedMode);
      setActionNotice(
        savedMode === 'manual'
          ? 'Moderação prévia ativada: novas avaliações passarão por aprovação do regente.'
          : 'Publicação direta ativada: novas avaliações são exibidas imediatamente.'
      );
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : 'Erro ao atualizar configuração.');
    }
  };

  const handleSaveSuggestionResponse = async (suggestionId: string) => {
    const draft = suggestionDrafts[suggestionId];
    if (!draft) return;
    try {
      await api.updateAdminSuggestion(suggestionId, {
        status: draft.status,
        manager_reply: draft.reply.trim(),
      });
      setActionNotice('Avaliação e resposta à sugestão salvas com sucesso.');
      await loadWorkspaceData();
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : 'Erro ao salvar resposta.');
    }
  };

  const handleConfirmDelete = async () => {
    if (!confirmDelete) return;
    try {
      if (confirmDelete.type === 'book') {
        await api.deleteBook(confirmDelete.id);
        setActionNotice(`Livro "${confirmDelete.label}" removido permanentemente do acervo.`);
      } else if (confirmDelete.type === 'review') {
        await api.deleteReview(confirmDelete.id);
        setActionNotice('Comentário excluído permanentemente.');
      } else {
        await api.deleteAdminSuggestion(confirmDelete.id);
        setActionNotice('Sugestão removida permanentemente.');
      }
      setConfirmDelete(null);
      await loadWorkspaceData();
      onCatalogMutated();
    } catch (err) {
      setWorkspaceError(err instanceof Error ? err.message : 'Erro ao excluir registro.');
      setConfirmDelete(null);
    }
  };

  if (authLoading) {
    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-16 text-sm text-slate-500">
        Verificando credenciais administrativas no banco de dados...
      </div>
    );
  }

  // Unauthenticated View: First-Run Registration or Email/Password Login
  if (!authStatus.authenticated) {
    const isSetup = authStatus.needsSetup;

    return (
      <div className="max-w-lg mx-auto px-4 sm:px-6 py-16">
        <div className="bg-white border border-teal-200 p-8 space-y-5">
          <div className="flex items-center gap-2.5 text-teal-700">
            <Lock className="w-5 h-5" aria-hidden="true" />
            <span className="text-xs font-mono uppercase tracking-widest">
              {isSetup ? 'Cadastro Inicial' : 'Acesso Restrito'}
            </span>
          </div>

          <div>
            <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-slate-950">
              {isSetup ? 'Cadastrar Regente da Biblioteca' : 'Área Administrativa do Regente'}
            </h1>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              {isSetup
                ? 'Nenhum regente foi cadastrado ainda. Preencha os dados abaixo para salvar seu usuário e senha no banco de dados e inicializar o acervo.'
                : 'Informe o e-mail e a senha do regente cadastrados para gerenciar livros, disponibilidade física, avaliações e sugestões dos alunos.'}
            </p>
          </div>

          {!isSetup && authStatus.unauthorizedEmail && (
            <div className="p-4 bg-amber-50 border border-amber-200 text-xs text-amber-950 space-y-2">
              <div className="flex items-start gap-2 font-semibold">
                <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
                <span>Sessão atual de estudante sem permissão administrativa</span>
              </div>
              <p>
                Você está conectado como <span className="font-mono">{authStatus.unauthorizedEmail}</span>. Entre abaixo com as credenciais do regente para acessar o painel.
              </p>
              <button
                type="button"
                onClick={() => void onLogout()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-amber-300 text-amber-900 font-medium hover:bg-amber-100"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Sair da conta atual</span>
              </button>
            </div>
          )}

          <form
            onSubmit={isSetup ? handleBootstrapSubmit : handleLoginSubmit}
            className="space-y-4"
          >
            {isSetup && (
              <div>
                <label htmlFor="admin-display" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Nome completo do regente *
                </label>
                <input
                  id="admin-display"
                  type="text"
                  required
                  minLength={2}
                  maxLength={80}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Ex.: Rejane de Souza"
                  className="w-full h-10 px-3 bg-teal-50/30 border border-teal-200 text-sm text-slate-900 focus:outline-none focus:border-teal-600"
                />
              </div>
            )}

            <div>
              <label htmlFor="admin-email" className="block text-xs font-medium text-slate-700 mb-1.5">
                E-mail de acesso *
              </label>
              <input
                id="admin-email"
                type="email"
                required
                maxLength={140}
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="regente@biblioteca.edu.br"
                className="w-full h-10 px-3 bg-teal-50/30 border border-teal-200 text-sm text-slate-900 focus:outline-none focus:border-teal-600"
              />
            </div>

            <div>
              <label htmlFor="admin-password" className="block text-xs font-medium text-slate-700 mb-1.5">
                Senha *
              </label>
              <input
                id="admin-password"
                type="password"
                required
                minLength={6}
                autoComplete={isSetup ? 'new-password' : 'current-password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={isSetup ? 'Mínimo de 6 caracteres' : 'Digite sua senha'}
                className="w-full h-10 px-3 bg-teal-50/30 border border-teal-200 text-sm text-slate-900 focus:outline-none focus:border-teal-600"
              />
            </div>

            {isSetup && (
              <div>
                <label htmlFor="admin-confirm" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Confirmar senha *
                </label>
                <input
                  id="admin-confirm"
                  type="password"
                  required
                  minLength={6}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repita a senha escolhida"
                  className="w-full h-10 px-3 bg-teal-50/30 border border-teal-200 text-sm text-slate-900 focus:outline-none focus:border-teal-600"
                />
              </div>
            )}

            {authError && (
              <div className="p-3 bg-red-50 border border-red-200 text-xs text-red-900 leading-relaxed">
                {authError}
              </div>
            )}

            <button
              type="submit"
              disabled={authSubmitting}
              className="w-full py-2.5 px-4 bg-teal-700 text-white text-sm font-medium hover:bg-teal-800 disabled:opacity-60 transition-colors"
            >
              {authSubmitting
                ? 'Processando...'
                : isSetup
                ? 'Cadastrar regente e entrar'
                : 'Entrar no painel'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const filteredBooks = books.filter((b) => {
    const q = bookSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      b.title.toLowerCase().includes(q) ||
      b.author.toLowerCase().includes(q) ||
      b.category.toLowerCase().includes(q) ||
      b.isbn.toLowerCase().includes(q)
    );
  });

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 pb-20">
      {/* Admin Top Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-teal-100">
        <div>
          <p className="text-xs font-mono uppercase tracking-widest text-teal-700 inline-flex items-center gap-1.5">
            <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              Sessão Autenticada · {authStatus.admin?.displayName} ({authStatus.admin?.email})
            </span>
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-slate-950">
            Painel Administrativo do Regente
          </h1>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-teal-700 text-white text-xs font-medium hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" aria-hidden="true" />
            <span>Cadastrar livro</span>
          </button>
          <button
            type="button"
            onClick={() => void onLogout()}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-white border border-teal-200 text-slate-700 text-xs font-medium hover:border-teal-600 transition-colors whitespace-nowrap shrink-0"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Encerrar sessão</span>
          </button>
        </div>
      </div>

      {/* Sub-navigation Tabs */}
      <div className="mt-6 flex flex-wrap items-center gap-2 border-b border-teal-100 pb-4">
        {[
          { id: 'dashboard' as const, label: 'Painel Geral' },
          { id: 'acervo' as const, label: `Gerenciar Acervo (${books.length})` },
          {
            id: 'avaliacoes' as const,
            label: `Avaliações${
              dashboard?.stats.pendingReviews ? ` (${dashboard.stats.pendingReviews} pendentes)` : ''
            }`,
          },
          {
            id: 'sugestoes' as const,
            label: `Sugestões dos Alunos (${suggestions.length})`,
          },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`px-4 py-2 text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
              tab === item.id
                ? 'bg-teal-700 text-white border-teal-700'
                : 'bg-white text-slate-700 border-teal-200 hover:border-teal-500'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {actionNotice && (
        <div className="mt-5 p-3.5 bg-teal-50 border border-teal-200 text-xs text-teal-900 flex items-center justify-between gap-4">
          <span>{actionNotice}</span>
          <button type="button" onClick={() => setActionNotice(null)} aria-label="Fechar aviso">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {workspaceError && (
        <div className="mt-5 p-3.5 bg-red-50 border border-red-200 text-xs text-red-900">
          {workspaceError}
        </div>
      )}

      {loadingWorkspace && !dashboard && (
        <div className="py-12 text-sm text-slate-500">Carregando dados do acervo no Firestore...</div>
      )}

      {/* TAB 1: DASHBOARD */}
      {tab === 'dashboard' && dashboard && (
        <div className="mt-8 space-y-10">
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
            <div className="bg-white border border-teal-200 p-5">
              <p className="text-xs text-slate-500">Total de livros</p>
              <p className="mt-2 font-serif text-3xl font-semibold text-slate-950 tabular-nums">
                {dashboard.stats.totalBooks}
              </p>
            </div>
            <div className="bg-white border border-teal-200 p-5">
              <p className="text-xs text-slate-500">Disponíveis</p>
              <p className="mt-2 font-serif text-3xl font-semibold text-teal-700 tabular-nums">
                {dashboard.stats.availableBooks}
              </p>
            </div>
            <div className="bg-white border border-teal-200 p-5">
              <p className="text-xs text-slate-500">Emprestados</p>
              <p className="mt-2 font-serif text-3xl font-semibold text-amber-700 tabular-nums">
                {dashboard.stats.borrowedBooks}
              </p>
            </div>
            <div className="bg-white border border-teal-200 p-5">
              <p className="text-xs text-slate-500">Indisponíveis</p>
              <p className="mt-2 font-serif text-3xl font-semibold text-slate-700 tabular-nums">
                {dashboard.stats.unavailableBooks}
              </p>
            </div>
            <div className="bg-white border border-teal-200 p-5">
              <p className="text-xs text-slate-500">Categorias</p>
              <p className="mt-2 font-serif text-3xl font-semibold text-slate-950 tabular-nums">
                {dashboard.stats.totalCategories}
              </p>
            </div>
            <div className="bg-white border border-teal-200 p-5">
              <p className="text-xs text-slate-500">Sugestões em análise</p>
              <p className="mt-2 font-serif text-3xl font-semibold text-teal-700 tabular-nums">
                {dashboard.stats.pendingSuggestions}
              </p>
            </div>
          </div>

          <section className="bg-white border border-teal-200 p-6">
            <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-teal-100">
              <div>
                <h2 className="font-serif text-xl font-semibold text-slate-950">
                  Livros Mais Bem Avaliados pelos Leitores
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Ordenados por média de estrelas e quantidade de avaliações aprovadas.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setTab('acervo')}
                className="text-xs font-medium text-teal-700 hover:underline"
              >
                Gerenciar todos os livros
              </button>
            </div>

            <div className="mt-4 divide-y divide-teal-50">
              {dashboard.topRatedBooks.map((book) => (
                <div key={book.id} className="py-3.5 flex flex-wrap items-center justify-between gap-4">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-10 h-14 border border-teal-200 shrink-0 overflow-hidden bg-teal-50">
                      <BookCover src={book.cover_url} title={book.title} className="w-full h-full" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">{book.title}</p>
                      <p className="text-xs text-slate-500 truncate">
                        {book.author} · {book.category}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-6 shrink-0">
                    <StarRatingDisplay rating={book.avg_rating} count={book.review_count} />
                    <span className="text-xs font-medium text-slate-700">{book.status}</span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* TAB 2: ACERVO MANAGEMENT */}
      {tab === 'acervo' && (
        <div className="mt-8 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="relative w-full sm:w-96">
              <Search
                className="w-4 h-4 text-teal-600 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={bookSearch}
                onChange={(e) => setBookSearch(e.target.value)}
                placeholder="Filtrar acervo por título, autor, categoria ou ISBN..."
                className="w-full h-10 pl-9 pr-4 bg-white border border-teal-200 text-sm text-slate-900 focus:outline-none focus:border-teal-600"
              />
            </div>
            <p className="text-xs text-slate-600 tabular-nums">
              Exibindo {filteredBooks.length} de {books.length} livros
            </p>
          </div>

          <div className="bg-white border border-teal-200 overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-teal-200 bg-teal-50/60 text-xs font-medium text-slate-700">
                  <th className="py-3 px-4">Obra</th>
                  <th className="py-3 px-4">Categoria / Ano</th>
                  <th className="py-3 px-4">Editora / ISBN</th>
                  <th className="py-3 px-4">Disponibilidade Física</th>
                  <th className="py-3 px-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-teal-50 text-sm">
                {filteredBooks.map((book) => (
                  <tr key={book.id} className="hover:bg-teal-50/30">
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-14 border border-teal-200 shrink-0 overflow-hidden bg-teal-50">
                          <BookCover src={book.cover_url} title={book.title} className="w-full h-full" />
                        </div>
                        <div className="min-w-0 max-w-xs">
                          <p className="font-semibold text-slate-900 truncate">{book.title}</p>
                          <p className="text-xs text-slate-500 truncate">{book.author}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600">
                      <p className="font-medium text-slate-800">{book.category}</p>
                      <p className="tabular-nums">
                        {book.publication_year} · {book.pages} p.
                      </p>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600 max-w-[180px]">
                      <p className="truncate">{book.publisher}</p>
                      <p className="font-mono text-slate-500 truncate">{book.isbn || '—'}</p>
                    </td>
                    <td className="py-3.5 px-4">
                      <select
                        aria-label={`Disponibilidade de ${book.title}`}
                        value={book.status}
                        onChange={(e) =>
                          void handleQuickStatusChange(book.id, e.target.value as BookStatus)
                        }
                        className="h-9 px-2.5 bg-teal-50/40 border border-teal-200 text-xs font-medium text-slate-900 focus:outline-none focus:border-teal-600"
                      >
                        <option value="Disponível">Disponível</option>
                        <option value="Emprestado">Emprestado</option>
                        <option value="Indisponível">Indisponível</option>
                      </select>
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEditModal(book)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-teal-200 text-xs font-medium text-slate-700 hover:border-teal-600 hover:text-teal-800 transition-colors"
                        >
                          <Edit3 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Editar</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmDelete({ type: 'book', id: book.id, label: book.title })
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-red-200 text-xs font-medium text-red-700 hover:bg-red-50 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Excluir</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: REVIEWS & MODERATION */}
      {tab === 'avaliacoes' && (
        <div className="mt-8 space-y-6">
          <div className="bg-white border border-teal-200 p-5 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-serif text-lg font-semibold text-slate-950">
                Política de Moderação de Comentários
              </h2>
              <p className="text-xs text-slate-600 mt-0.5">
                Escolha se novas avaliações dos leitores exigem aprovação prévia do regente antes da publicação.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void handleToggleModerationMode('auto')}
                className={`px-3 py-1.5 text-xs font-medium border ${
                  moderationMode === 'auto'
                    ? 'bg-teal-700 text-white border-teal-700'
                    : 'bg-teal-50/40 text-slate-700 border-teal-200'
                }`}
              >
                Publicação imediata
              </button>
              <button
                type="button"
                onClick={() => void handleToggleModerationMode('manual')}
                className={`px-3 py-1.5 text-xs font-medium border ${
                  moderationMode === 'manual'
                    ? 'bg-teal-700 text-white border-teal-700'
                    : 'bg-teal-50/40 text-slate-700 border-teal-200'
                }`}
              >
                Exigir aprovação prévia
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {['Todas', 'Pendente', 'Aprovada', 'Oculta'].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setReviewFilter(st)}
                className={`px-3 py-1.5 text-xs font-medium border ${
                  reviewFilter === st
                    ? 'bg-teal-700 text-white border-teal-700'
                    : 'bg-white text-slate-700 border-teal-200 hover:border-teal-500'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          <div className="space-y-3">
            {reviews.length === 0 ? (
              <div className="bg-white border border-teal-200 p-8 text-center text-sm text-slate-500">
                Nenhuma avaliação encontrada neste filtro.
              </div>
            ) : (
              reviews.map((rev) => (
                <div key={rev.id} className="bg-white border border-teal-200 p-5 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="space-y-2 min-w-0">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                      <span className="font-semibold text-slate-900">{rev.reviewer_name}</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-teal-700 font-medium">{rev.book_title}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {new Date(rev.created_at).toLocaleDateString('pt-BR')}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={`font-medium ${
                          rev.status === 'Aprovada'
                            ? 'text-teal-700'
                            : rev.status === 'Pendente'
                            ? 'text-amber-700'
                            : 'text-slate-500'
                        }`}
                      >
                        Status: {rev.status}
                      </span>
                    </div>
                    <StarRatingDisplay rating={rev.rating} />
                    <p className="text-sm text-slate-700 leading-relaxed">{rev.comment}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {rev.status !== 'Aprovada' && (
                      <button
                        type="button"
                        onClick={() => void handleReviewStatusChange(rev.id, 'Aprovada')}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-teal-300 text-xs font-medium text-teal-800 hover:bg-teal-50"
                      >
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Aprovar</span>
                      </button>
                    )}
                    {rev.status !== 'Oculta' && (
                      <button
                        type="button"
                        onClick={() => void handleReviewStatusChange(rev.id, 'Oculta')}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-slate-300 text-xs font-medium text-slate-700 hover:bg-slate-100"
                      >
                        <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Ocultar</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        setConfirmDelete({
                          type: 'review',
                          id: rev.id,
                          label: `comentário de ${rev.reviewer_name}`,
                        })
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-red-200 text-xs font-medium text-red-700 hover:bg-red-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Excluir</span>
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 4: STUDENT BOOK SUGGESTIONS */}
      {tab === 'sugestoes' && (
        <div className="mt-8 space-y-4">
          {suggestions.length === 0 ? (
            <div className="bg-white border border-teal-200 p-8 text-center text-sm text-slate-500">
              Ainda não há sugestões enviadas pelos alunos.
            </div>
          ) : (
            suggestions.map((sug) => {
              const draft = suggestionDrafts[sug.id] || {
                status: sug.status,
                reply: sug.manager_reply || '',
              };
              return (
                <div key={sug.id} className="bg-white border border-teal-200 p-6 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-xs text-slate-500">
                        {sug.display_author} ·{' '}
                        <span className="tabular-nums">
                          {new Date(sug.created_at).toLocaleDateString('pt-BR')}
                        </span>
                      </p>
                      <h3 className="mt-1 font-serif text-xl font-semibold text-slate-950">
                        {sug.book_title}
                      </h3>
                      {(sug.author || sug.category) && (
                        <p className="text-xs text-slate-600 mt-0.5">
                          {sug.author}
                          {sug.author && sug.category ? ' · ' : ''}
                          {sug.category}
                        </p>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        setConfirmDelete({
                          type: 'suggestion',
                          id: sug.id,
                          label: `sugestão "${sug.book_title}"`,
                        })
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-red-200 text-xs font-medium text-red-700 hover:bg-red-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Excluir</span>
                    </button>
                  </div>

                  <p className="text-sm text-slate-700 leading-relaxed bg-teal-50/40 border border-teal-100 p-3.5">
                    {sug.justification}
                  </p>

                  <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end pt-2">
                    <div className="md:col-span-3">
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Parecer da gerência
                      </label>
                      <select
                        value={draft.status}
                        onChange={(e) =>
                          setSuggestionDrafts((prev) => ({
                            ...prev,
                            [sug.id]: { ...draft, status: e.target.value as SuggestionStatus },
                          }))
                        }
                        className="w-full h-10 px-3 bg-white border border-teal-200 text-xs font-medium text-slate-900 focus:outline-none focus:border-teal-600"
                      >
                        <option value="Em análise">Em análise</option>
                        <option value="Aprovada">Aprovada</option>
                        <option value="Já no acervo">Já no acervo</option>
                        <option value="Recusada">Recusada</option>
                      </select>
                    </div>

                    <div className="md:col-span-7">
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        Resposta aos alunos (visível na página de sugestões)
                      </label>
                      <input
                        type="text"
                        maxLength={1500}
                        value={draft.reply}
                        onChange={(e) =>
                          setSuggestionDrafts((prev) => ({
                            ...prev,
                            [sug.id]: { ...draft, reply: e.target.value },
                          }))
                        }
                        placeholder="Escreva uma resposta sobre a avaliação ou aquisição do livro..."
                        className="w-full h-10 px-3 bg-white border border-teal-200 text-sm text-slate-900 focus:outline-none focus:border-teal-600"
                      />
                    </div>

                    <div className="md:col-span-2">
                      <button
                        type="button"
                        onClick={() => void handleSaveSuggestionResponse(sug.id)}
                        className="w-full h-10 inline-flex items-center justify-center gap-1.5 bg-teal-700 text-white text-xs font-medium hover:bg-teal-800 transition-colors"
                      >
                        <Send className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Responder</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* BOOK CREATE / EDIT MODAL */}
      {editorOpen && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-label={editingBookId ? 'Editar obra do acervo' : 'Cadastrar nova obra'}
        >
          <div className="bg-white border border-teal-200 w-full max-w-3xl max-h-[90vh] overflow-y-auto p-6 sm:p-8 my-auto">
            <div className="flex items-center justify-between pb-4 border-b border-teal-100">
              <h2 className="font-serif text-2xl font-semibold text-slate-950">
                {editingBookId ? 'Editar Informações do Livro' : 'Cadastrar Novo Livro no Acervo'}
              </h2>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="p-2 text-slate-500 hover:text-slate-950"
                aria-label="Fechar formulário"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveBook} className="mt-6 space-y-5">
              {/* Cover Upload & Preview */}
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-start bg-teal-50/40 border border-teal-200 p-4">
                <div className="sm:col-span-3 aspect-[3/4] w-28 sm:w-full border border-teal-200 bg-white overflow-hidden">
                  <BookCover
                    src={bookForm.cover_url}
                    title={bookForm.title || 'Prévia da capa'}
                    author={bookForm.author}
                    className="w-full h-full"
                  />
                </div>
                <div className="sm:col-span-9 space-y-3">
                  <div>
                    <label htmlFor="book-cover-url" className="block text-xs font-medium text-slate-700 mb-1">
                      URL ou caminho da capa
                    </label>
                    <input
                      id="book-cover-url"
                      type="text"
                      required
                      value={bookForm.cover_url}
                      onChange={(e) => setBookForm((prev) => ({ ...prev, cover_url: e.target.value }))}
                      placeholder="https://... ou envie um arquivo abaixo"
                      className="w-full h-9 px-3 bg-white border border-teal-200 text-xs text-slate-900 focus:outline-none focus:border-teal-600"
                    />
                  </div>
                  <div>
                    <label className="inline-flex items-center gap-2 px-3 py-2 bg-white border border-teal-200 text-xs font-medium text-slate-700 hover:border-teal-600 cursor-pointer">
                      <Upload className="w-3.5 h-3.5 text-teal-700" aria-hidden="true" />
                      <span>{uploadingCover ? 'Otimizando imagem...' : 'Enviar imagem do computador (PNG, JPG, WEBP)'}</span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={handleCoverFileChange}
                        className="sr-only"
                      />
                    </label>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="book-title" className="block text-xs font-medium text-slate-700 mb-1">
                    Título completo *
                  </label>
                  <input
                    id="book-title"
                    type="text"
                    required
                    maxLength={200}
                    value={bookForm.title}
                    onChange={(e) => setBookForm((prev) => ({ ...prev, title: e.target.value }))}
                    className="w-full h-10 px-3 bg-teal-50/30 border border-teal-200 text-sm focus:outline-none focus:border-teal-600"
                  />
                </div>
                <div>
                  <label htmlFor="book-author" className="block text-xs font-medium text-slate-700 mb-1">
                    Autor(a) *
                  </label>
                  <input
                    id="book-author"
                    type="text"
                    required
                    maxLength={160}
                    value={bookForm.author}
                    onChange={(e) => setBookForm((prev) => ({ ...prev, author: e.target.value }))}
                    className="w-full h-10 px-3 bg-teal-50/30 border border-teal-200 text-sm focus:outline-none focus:border-teal-600"
                  />
                </div>
                <div>
                  <label htmlFor="book-publisher" className="block text-xs font-medium text-slate-700 mb-1">
                    Editora *
                  </label>
                  <input
                    id="book-publisher"
                    type="text"
                    required
                    maxLength={160}
                    value={bookForm.publisher}
                    onChange={(e) => setBookForm((prev) => ({ ...prev, publisher: e.target.value }))}
                    className="w-full h-10 px-3 bg-teal-50/30 border border-teal-200 text-sm focus:outline-none focus:border-teal-600"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="book-year" className="block text-xs font-medium text-slate-700 mb-1">
                      Ano *
                    </label>
                    <input
                      id="book-year"
                      type="number"
                      required
                      min={1000}
                      max={2100}
                      value={bookForm.publication_year}
                      onChange={(e) =>
                        setBookForm((prev) => ({ ...prev, publication_year: e.target.value }))
                      }
                      className="w-full h-10 px-3 bg-teal-50/30 border border-teal-200 text-sm tabular-nums focus:outline-none focus:border-teal-600"
                    />
                  </div>
                  <div>
                    <label htmlFor="book-pages" className="block text-xs font-medium text-slate-700 mb-1">
                      Páginas *
                    </label>
                    <input
                      id="book-pages"
                      type="number"
                      required
                      min={1}
                      max={20000}
                      value={bookForm.pages}
                      onChange={(e) => setBookForm((prev) => ({ ...prev, pages: e.target.value }))}
                      className="w-full h-10 px-3 bg-teal-50/30 border border-teal-200 text-sm tabular-nums focus:outline-none focus:border-teal-600"
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="book-category" className="block text-xs font-medium text-slate-700 mb-1">
                    Categoria *
                  </label>
                  <input
                    id="book-category"
                    type="text"
                    required
                    maxLength={80}
                    value={bookForm.category}
                    onChange={(e) => setBookForm((prev) => ({ ...prev, category: e.target.value }))}
                    className="w-full h-10 px-3 bg-teal-50/30 border border-teal-200 text-sm focus:outline-none focus:border-teal-600"
                  />
                </div>
                <div>
                  <label htmlFor="book-genre" className="block text-xs font-medium text-slate-700 mb-1">
                    Gênero literário *
                  </label>
                  <input
                    id="book-genre"
                    type="text"
                    required
                    maxLength={80}
                    value={bookForm.genre}
                    onChange={(e) => setBookForm((prev) => ({ ...prev, genre: e.target.value }))}
                    className="w-full h-10 px-3 bg-teal-50/30 border border-teal-200 text-sm focus:outline-none focus:border-teal-600"
                  />
                </div>
                <div>
                  <label htmlFor="book-isbn" className="block text-xs font-medium text-slate-700 mb-1">
                    ISBN (opcional)
                  </label>
                  <input
                    id="book-isbn"
                    type="text"
                    maxLength={40}
                    value={bookForm.isbn}
                    onChange={(e) => setBookForm((prev) => ({ ...prev, isbn: e.target.value }))}
                    placeholder="978-85-..."
                    className="w-full h-10 px-3 bg-teal-50/30 border border-teal-200 text-sm font-mono focus:outline-none focus:border-teal-600"
                  />
                </div>
                <div>
                  <label htmlFor="book-status" className="block text-xs font-medium text-slate-700 mb-1">
                    Disponibilidade física *
                  </label>
                  <select
                    id="book-status"
                    value={bookForm.status}
                    onChange={(e) =>
                      setBookForm((prev) => ({ ...prev, status: e.target.value as BookStatus }))
                    }
                    className="w-full h-10 px-3 bg-teal-50/30 border border-teal-200 text-sm focus:outline-none focus:border-teal-600"
                  >
                    <option value="Disponível">Disponível</option>
                    <option value="Emprestado">Emprestado</option>
                    <option value="Indisponível">Indisponível</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="book-lang" className="block text-xs font-medium text-slate-700 mb-1">
                    Idioma
                  </label>
                  <input
                    id="book-lang"
                    type="text"
                    maxLength={60}
                    value={bookForm.language}
                    onChange={(e) => setBookForm((prev) => ({ ...prev, language: e.target.value }))}
                    className="w-full h-10 px-3 bg-teal-50/30 border border-teal-200 text-sm focus:outline-none focus:border-teal-600"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="book-synopsis" className="block text-xs font-medium text-slate-700 mb-1">
                  Sinopse completa *
                </label>
                <textarea
                  id="book-synopsis"
                  required
                  minLength={15}
                  maxLength={4000}
                  rows={4}
                  value={bookForm.synopsis}
                  onChange={(e) => setBookForm((prev) => ({ ...prev, synopsis: e.target.value }))}
                  className="w-full p-3 bg-teal-50/30 border border-teal-200 text-sm focus:outline-none focus:border-teal-600"
                />
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={bookForm.featured}
                  onChange={(e) => setBookForm((prev) => ({ ...prev, featured: e.target.checked }))}
                  className="w-4 h-4 accent-teal-700"
                />
                <span>Exibir na seção &ldquo;Livros em Destaque&rdquo; da página inicial</span>
              </label>

              {formError && (
                <div className="p-3 bg-red-50 border border-red-200 text-xs text-red-900">
                  {formError}
                </div>
              )}

              <div className="pt-4 border-t border-teal-100 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setEditorOpen(false)}
                  className="px-4 py-2 border border-teal-200 text-xs font-medium text-slate-700 hover:bg-teal-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={savingBook || uploadingCover}
                  className="px-5 py-2 bg-teal-700 text-white text-xs font-medium hover:bg-teal-800 disabled:opacity-60"
                >
                  {savingBook
                    ? 'Salvando...'
                    : editingBookId
                    ? 'Salvar alterações'
                    : 'Cadastrar obra'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DELETE CONFIRMATION MODAL */}
      {confirmDelete && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Confirmar exclusão"
        >
          <div className="bg-white border border-teal-200 max-w-md w-full p-6 space-y-4">
            <h3 className="font-serif text-xl font-semibold text-slate-950">
              Confirmar exclusão permanente
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Tem certeza de que deseja remover <strong>{confirmDelete.label}</strong>? Esta ação não pode ser desfeita.
            </p>
            <div className="pt-2 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="px-4 py-2 border border-teal-200 text-xs font-medium text-slate-700 hover:bg-teal-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmDelete()}
                className="px-4 py-2 bg-red-700 text-white text-xs font-medium hover:bg-red-800"
              >
                Sim, excluir
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
