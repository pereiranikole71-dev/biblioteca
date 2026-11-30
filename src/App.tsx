import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import type {
  AdminAuthStatus,
  Book,
  CategorySummary,
  HighlightsResponse,
  StudentUser,
} from './types';
import { auth } from './firebase';
import { api } from './lib/api';
import { type AppRoute, Header } from './components/Header';
import { HomeView } from './components/HomeView';
import { CatalogView } from './components/CatalogView';
import { CategoriesView, TopRatedView } from './components/SecondaryViews';
import { SuggestionsView } from './components/SuggestionsView';
import { BookDetailView } from './components/BookDetailView';
import { AdminView } from './components/AdminView';
import { LibraryLogo } from './components/LibraryComponents';

function parseHashRoute(): { route: AppRoute; bookId: string | null } {
  const hash = window.location.hash.replace(/^#\/?/, '');
  if (!hash || hash === 'inicio') return { route: 'home', bookId: null };
  if (hash === 'acervo') return { route: 'acervo', bookId: null };
  if (hash === 'categorias') return { route: 'categorias', bookId: null };
  if (hash === 'mais-avaliadas') return { route: 'mais-avaliadas', bookId: null };
  if (hash === 'sugestoes') return { route: 'sugestoes', bookId: null };
  if (hash === 'regente') return { route: 'regente', bookId: null };
  if (hash.startsWith('livro/')) {
    const id = hash.slice(6).trim();
    if (/^[a-zA-Z0-9_-]{1,128}$/.test(id)) {
      return { route: 'livro', bookId: id };
    }
  }
  return { route: 'home', bookId: null };
}

function toHash(route: AppRoute, bookId?: string | null): string {
  if (route === 'home') return '#/';
  if (route === 'livro' && bookId) return `#/livro/${bookId}`;
  return `#/${route}`;
}

export default function App() {
  const initial = parseHashRoute();
  const [route, setRoute] = useState<AppRoute>(initial.route);
  const [selectedBookId, setSelectedBookId] = useState<string | null>(initial.bookId);

  // Catalog filter handoffs
  const [catalogQuery, setCatalogQuery] = useState('');
  const [catalogCategory, setCatalogCategory] = useState('Todas');
  const [catalogSort, setCatalogSort] = useState('recent');

  // Shared public data
  const [highlights, setHighlights] = useState<HighlightsResponse | null>(null);
  const [categories, setCategories] = useState<CategorySummary[]>([]);
  const [topRatedBooks, setTopRatedBooks] = useState<Book[]>([]);
  const [loadingPublic, setLoadingPublic] = useState(true);
  const [publicError, setPublicError] = useState<string | null>(null);

  // Firebase Auth state for Admin & Student
  const [authLoading, setAuthLoading] = useState(true);
  const [adminAuthStatus, setAdminAuthStatus] = useState<AdminAuthStatus>({
    needsSetup: false,
    authenticated: false,
    unauthorizedEmail: null,
    admin: null,
  });
  const [studentUser, setStudentUser] = useState<StudentUser | null>(null);

  const loadPublicData = useCallback(async () => {
    setLoadingPublic(true);
    setPublicError(null);
    try {
      const [hl, catRes, topRes] = await Promise.all([
        api.getHighlights(),
        api.getCategories(),
        api.getBooks({ sort: 'top-rated' }),
      ]);
      setHighlights(hl);
      setCategories(catRes.categories);
      setTopRatedBooks(topRes.books);
    } catch (err) {
      setPublicError(
        err instanceof Error ? err.message : 'Não foi possível carregar os dados do acervo.'
      );
    } finally {
      setLoadingPublic(false);
    }
  }, []);

  useEffect(() => {
    void loadPublicData();
  }, [loadPublicData]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setAuthLoading(true);
      try {
        const adminStatus = await api.getAdminAuthStatus(user);
        setAdminAuthStatus(adminStatus);

        if (!user) {
          setStudentUser(null);
          return;
        }

        if (adminStatus.authenticated) {
          setStudentUser(null);
          const seededNow = await api.ensureInitialCatalogSeeded();
          if (seededNow) {
            void loadPublicData();
          }
        } else {
          const studentProfile = await api.loadStudentProfile(user);
          setStudentUser(studentProfile);
        }
      } catch (err) {
        console.error('Auth state synchronization error:', err);
      } finally {
        setAuthLoading(false);
      }
    });

    return () => unsubscribe();
  }, [loadPublicData]);

  useEffect(() => {
    const handleHashChange = () => {
      const parsed = parseHashRoute();
      setRoute(parsed.route);
      setSelectedBookId(parsed.bookId);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  const navigate = (nextRoute: AppRoute, bookId?: string | null) => {
    const nextHash = toHash(nextRoute, bookId);
    if (window.location.hash !== nextHash) {
      window.location.hash = nextHash;
    }
    setRoute(nextRoute);
    setSelectedBookId(bookId ?? null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleHeroSearch = (query: string) => {
    setCatalogQuery(query);
    setCatalogCategory('Todas');
    setCatalogSort('recent');
    navigate('acervo');
  };

  const handleSelectCategory = (category: string) => {
    setCatalogQuery('');
    setCatalogCategory(category);
    setCatalogSort('recent');
    navigate('acervo');
  };

  const handleOpenCatalogWithSort = (sort = 'recent') => {
    setCatalogQuery('');
    setCatalogCategory('Todas');
    setCatalogSort(sort);
    navigate('acervo');
  };

  const handleSelectBook = (bookId: string) => {
    navigate('livro', bookId);
  };

  const handleLogout = async () => {
    await api.logout();
    setAdminAuthStatus((prev) => ({
      needsSetup: prev.needsSetup,
      authenticated: false,
      unauthorizedEmail: null,
      admin: null,
    }));
    setStudentUser(null);
  };

  return (
    <div className="min-h-screen flex flex-col bg-white text-slate-900">
      <Header
        currentRoute={route}
        isAdminAuthenticated={adminAuthStatus.authenticated}
        onNavigate={(r) => {
          if (r === 'acervo') {
            handleOpenCatalogWithSort('recent');
          } else {
            navigate(r);
          }
        }}
      />

      <main className="flex-1">
        {route === 'home' && (
          <HomeView
            highlights={highlights}
            loading={loadingPublic}
            error={publicError}
            onSearch={handleHeroSearch}
            onSelectCategory={handleSelectCategory}
            onSelectBook={handleSelectBook}
            onNavigateCatalog={handleOpenCatalogWithSort}
            onNavigateCategories={() => navigate('categorias')}
            onNavigateSuggestions={() => navigate('sugestoes')}
          />
        )}

        {route === 'acervo' && (
          <CatalogView
            initialQuery={catalogQuery}
            initialCategory={catalogCategory}
            initialSort={catalogSort}
            categories={categories}
            onSelectBook={handleSelectBook}
          />
        )}

        {route === 'categorias' && (
          <CategoriesView categories={categories} onSelectCategory={handleSelectCategory} />
        )}

        {route === 'mais-avaliadas' && (
          <TopRatedView
            books={topRatedBooks}
            loading={loadingPublic}
            onSelectBook={handleSelectBook}
          />
        )}

        {route === 'sugestoes' && (
          <SuggestionsView
            student={studentUser}
            onStudentAuthenticated={(student) => setStudentUser(student)}
            onStudentLogout={handleLogout}
          />
        )}

        {route === 'livro' && selectedBookId && (
          <BookDetailView
            bookId={selectedBookId}
            onBack={() => navigate('acervo')}
            onSelectCategory={handleSelectCategory}
          />
        )}

        {route === 'regente' && (
          <AdminView
            authStatus={adminAuthStatus}
            authLoading={authLoading}
            onAdminAuthenticated={(status) => setAdminAuthStatus(status)}
            onLogout={handleLogout}
            onCatalogMutated={() => void loadPublicData()}
          />
        )}
      </main>

      <footer className="border-t border-teal-100 bg-teal-50/60 text-slate-600">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2.5 text-slate-900">
              <LibraryLogo className="w-8 h-8" />
              <span className="font-serif text-base font-semibold">
                Acervo digital: Rejane de Souza
              </span>
            </div>
            <p className="text-xs text-slate-600">
              Consulta ao acervo físico, avaliações de leitores e sugestões de novas obras.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs">
            <button
              type="button"
              onClick={() => navigate('home')}
              className="hover:text-teal-800 transition-colors"
            >
              Início
            </button>
            <button
              type="button"
              onClick={() => handleOpenCatalogWithSort('recent')}
              className="hover:text-teal-800 transition-colors"
            >
              Acervo
            </button>
            <button
              type="button"
              onClick={() => navigate('categorias')}
              className="hover:text-teal-800 transition-colors"
            >
              Categorias
            </button>
            <button
              type="button"
              onClick={() => navigate('mais-avaliadas')}
              className="hover:text-teal-800 transition-colors"
            >
              Mais avaliadas
            </button>
            <button
              type="button"
              onClick={() => navigate('sugestoes')}
              className="hover:text-teal-800 transition-colors"
            >
              Sugestões
            </button>
            <button
              type="button"
              onClick={() => navigate('regente')}
              className="font-medium text-teal-800 hover:underline"
            >
              Área do Regente
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
