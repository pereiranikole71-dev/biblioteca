import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import { LibraryLogo } from './LibraryComponents';

export type AppRoute =
  | 'home'
  | 'acervo'
  | 'categorias'
  | 'mais-avaliadas'
  | 'sugestoes'
  | 'livro'
  | 'regente';

interface HeaderProps {
  currentRoute: AppRoute;
  isAdminAuthenticated: boolean;
  onNavigate: (route: AppRoute) => void;
}

const NAV_ITEMS: Array<{ route: AppRoute; label: string }> = [
  { route: 'home', label: 'Início' },
  { route: 'acervo', label: 'Acervo' },
  { route: 'categorias', label: 'Categorias' },
  { route: 'mais-avaliadas', label: 'Mais avaliadas' },
  { route: 'sugestoes', label: 'Sugestões' },
];

export function Header({ currentRoute, isAdminAuthenticated, onNavigate }: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleNav = (route: AppRoute) => {
    setMobileMenuOpen(false);
    onNavigate(route);
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-teal-100">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand Title with logo */}
        <button
          type="button"
          onClick={() => handleNav('home')}
          className="inline-flex items-center gap-2.5 text-slate-900 hover:text-teal-700 transition-colors whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
        >
          <LibraryLogo className="w-9 h-9" />
          <span className="font-serif text-base sm:text-lg font-semibold tracking-tight">
            Acervo digital: Rejane de Souza
          </span>
        </button>

        {/* Zone 2: 5 concise single-line navigation links */}
        <nav className="hidden lg:flex items-center gap-6" aria-label="Navegação principal">
          {NAV_ITEMS.map((item) => {
            const active =
              currentRoute === item.route ||
              (currentRoute === 'livro' && item.route === 'acervo');
            return (
              <button
                key={item.route}
                type="button"
                onClick={() => handleNav(item.route)}
                className={`relative py-1 text-sm font-medium whitespace-nowrap shrink-0 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 ${
                  active
                    ? 'text-teal-800 after:absolute after:left-0 after:right-0 after:-bottom-0.5 after:h-0.5 after:bg-teal-600'
                    : 'text-slate-600 hover:text-teal-800'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => handleNav('regente')}
            className={`hidden sm:inline-flex items-center px-4 py-2 text-xs font-medium whitespace-nowrap shrink-0 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600 ${
              currentRoute === 'regente'
                ? 'bg-teal-800 text-white'
                : 'bg-teal-700 text-white hover:bg-teal-800'
            }`}
          >
            {isAdminAuthenticated ? 'Painel do Regente' : 'Área do Regente'}
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="lg:hidden inline-flex items-center justify-center w-10 h-10 text-teal-800 hover:text-teal-950 border border-teal-200 bg-white"
            aria-label={mobileMenuOpen ? 'Fechar menu' : 'Abrir menu'}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-teal-100 bg-white px-4 py-4">
          <nav className="flex flex-col gap-1" aria-label="Navegação móvel">
            {NAV_ITEMS.map((item) => {
              const active = currentRoute === item.route;
              return (
                <button
                  key={item.route}
                  type="button"
                  onClick={() => handleNav(item.route)}
                  className={`text-left px-3 py-2.5 text-sm font-medium transition-colors ${
                    active
                      ? 'bg-teal-50 text-teal-900'
                      : 'text-slate-700 hover:bg-teal-50/50'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => handleNav('regente')}
              className="mt-2 text-left px-3 py-2.5 text-sm font-medium bg-teal-700 text-white"
            >
              {isAdminAuthenticated ? 'Painel do Regente' : 'Área do Regente'}
            </button>
          </nav>
        </div>
      )}
    </header>
  );
}
