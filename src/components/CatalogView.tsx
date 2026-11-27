import { useEffect, useState } from 'react';
import { RotateCcw, Search } from 'lucide-react';
import type { Book, CategorySummary } from '../types';
import { api } from '../lib/api';
import { BookCard } from './LibraryComponents';

interface CatalogViewProps {
  initialQuery: string;
  initialCategory: string;
  initialSort: string;
  categories: CategorySummary[];
  onSelectBook: (bookId: number) => void;
}

const STATUS_OPTIONS = [
  { value: 'Todos', label: 'Todos' },
  { value: 'Disponível', label: 'Disponíveis' },
  { value: 'Indisponiveis', label: 'Indisponíveis / Emprestados' },
];

const SORT_OPTIONS = [
  { value: 'recent', label: 'Adicionados recentemente' },
  { value: 'top-rated', label: 'Mais bem avaliados' },
  { value: 'title', label: 'Título (A–Z)' },
  { value: 'year', label: 'Ano de publicação' },
];

export function CatalogView({
  initialQuery,
  initialCategory,
  initialSort,
  categories,
  onSelectBook,
}: CatalogViewProps) {
  const [query, setQuery] = useState(initialQuery);
  const [category, setCategory] = useState(initialCategory || 'Todas');
  const [status, setStatus] = useState('Todos');
  const [sort, setSort] = useState(initialSort || 'recent');

  const [books, setBooks] = useState<Book[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setQuery(initialQuery);
  }, [initialQuery]);

  useEffect(() => {
    setCategory(initialCategory || 'Todas');
  }, [initialCategory]);

  useEffect(() => {
    setSort(initialSort || 'recent');
  }, [initialSort]);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await api.getBooks({ q: query, category, status, sort });
        if (active) {
          setBooks(res.books);
        }
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : 'Erro ao consultar o acervo.');
        }
      } finally {
        if (active) setLoading(false);
      }
    }, 150);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query, category, status, sort]);

  const hasActiveFilters =
    query.trim().length > 0 || category !== 'Todas' || status !== 'Todos' || sort !== 'recent';

  const resetFilters = () => {
    setQuery('');
    setCategory('Todas');
    setStatus('Todos');
    setSort('recent');
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 pb-20">
      <div className="pb-6 border-b border-teal-100">
        <p className="text-xs font-mono uppercase tracking-widest text-teal-700">
          Consulta ao Catálogo Físico
        </p>
        <h1 className="mt-1 font-serif text-3xl sm:text-4xl font-semibold text-slate-950">
          Acervo da Biblioteca
        </h1>
        <p className="mt-2 text-sm text-slate-600 max-w-2xl">
          Pesquise obras por título, autor, gênero literário, categoria, editora ou ISBN e combine filtros para verificar exemplares disponíveis.
        </p>
      </div>

      {/* Search & Multi-Filter Bar */}
      <div className="mt-8 bg-teal-50/40 border border-teal-200 p-5 space-y-4">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-6 relative">
            <label htmlFor="catalog-search" className="block text-xs font-medium text-slate-700 mb-1.5">
              Pesquisa rápida
            </label>
            <div className="relative">
              <Search
                className="w-4 h-4 text-teal-600 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="catalog-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Título, autor, gênero, categoria, editora ou ISBN..."
                className="w-full h-10 pl-10 pr-4 bg-white border border-teal-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-teal-600 focus:ring-1 focus:ring-teal-600"
              />
            </div>
          </div>

          <div className="lg:col-span-3">
            <label htmlFor="catalog-category" className="block text-xs font-medium text-slate-700 mb-1.5">
              Categoria
            </label>
            <select
              id="catalog-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full h-10 px-3 bg-white border border-teal-200 text-sm text-slate-900 focus:outline-none focus:border-teal-600"
            >
              <option value="Todas">Todas as categorias</option>
              {categories.map((c) => (
                <option key={c.name} value={c.name}>
                  {c.name} ({c.total_books})
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-3">
            <label htmlFor="catalog-sort" className="block text-xs font-medium text-slate-700 mb-1.5">
              Ordenação
            </label>
            <select
              id="catalog-sort"
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              className="w-full h-10 px-3 bg-white border border-teal-200 text-sm text-slate-900 focus:outline-none focus:border-teal-600"
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="pt-3 border-t border-teal-200/70 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filtrar por disponibilidade">
            <span className="text-xs text-slate-600 mr-2">Disponibilidade:</span>
            {STATUS_OPTIONS.map((opt) => {
              const active = status === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setStatus(opt.value)}
                  className={`px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 border ${
                    active
                      ? 'bg-teal-700 text-white border-teal-700'
                      : 'bg-white text-slate-700 border-teal-200 hover:border-teal-500'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-4 text-xs text-slate-600 tabular-nums">
            <span>
              {loading
                ? 'Consultando...'
                : `${books.length} ${books.length === 1 ? 'obra encontrada' : 'obras encontradas'}`}
            </span>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1 text-teal-800 hover:underline font-medium"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Limpar filtros</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Results Grid */}
      {error ? (
        <div className="mt-8 border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-900">
          {error}
        </div>
      ) : !loading && books.length === 0 ? (
        <div className="mt-10 bg-white border border-teal-200 p-12 text-center">
          <p className="font-serif text-xl font-medium text-slate-900">
            Nenhuma obra corresponde aos filtros aplicados.
          </p>
          <p className="mt-2 text-sm text-slate-600">
            Tente buscar por outro termo ou limpar os filtros selecionados.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-5 px-5 py-2.5 bg-teal-700 text-white text-xs font-medium hover:bg-teal-800 transition-colors"
          >
            Exibir todo o acervo
          </button>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {books.map((book) => (
            <BookCard key={book.id} book={book} onSelect={onSelectBook} />
          ))}
        </div>
      )}
    </div>
  );
}
