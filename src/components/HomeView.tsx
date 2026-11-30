import { type FormEvent, useState } from 'react';
import { ArrowRight, BookOpenCheck, Search } from 'lucide-react';
import type { HighlightsResponse } from '../types';
import { BookCard } from './LibraryComponents';

interface HomeViewProps {
  highlights: HighlightsResponse | null;
  loading: boolean;
  error: string | null;
  onSearch: (query: string) => void;
  onSelectCategory: (category: string) => void;
  onSelectBook: (bookId: string) => void;
  onNavigateCatalog: (sort?: string) => void;
  onNavigateCategories: () => void;
  onNavigateSuggestions: () => void;
}

export function HomeView({
  highlights,
  loading,
  error,
  onSearch,
  onSelectCategory,
  onSelectBook,
  onNavigateCatalog,
  onNavigateCategories,
  onNavigateSuggestions,
}: HomeViewProps) {
  const [searchInput, setSearchInput] = useState('');

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSearch(searchInput.trim());
  };

  return (
    <div className="pb-24 bg-white">
      {/* Operational Utility Ribbon */}
      <div className="bg-teal-50/75 border-b border-teal-100 text-teal-900">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs">
          <p className="font-medium text-teal-950">
            Acervo digital: Rejane de Souza · Consulta e empréstimo presencial na biblioteca
          </p>
          <button
            type="button"
            onClick={onNavigateSuggestions}
            className="inline-flex items-center gap-1.5 font-medium text-teal-800 hover:text-teal-950 underline underline-offset-4 transition-colors"
          >
            <BookOpenCheck className="w-3.5 h-3.5 text-teal-700 shrink-0" aria-hidden="true" />
            <span>Sugerir novos livros para o acervo</span>
          </button>
        </div>
      </div>

      {/* Modern Harmonious Hero */}
      <section className="border-b border-teal-100 bg-gradient-to-b from-teal-50/60 via-teal-50/20 to-white">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-7 flex flex-col justify-center gap-7">
              <div>
                <p className="text-xs font-mono uppercase tracking-widest text-teal-700 mb-3">
                  Catálogo Físico · Consulta Escolar e Comunitária
                </p>
                <h1 className="font-serif text-4xl sm:text-5xl font-semibold tracking-tight text-slate-950 leading-[1.12] [text-wrap:balance]">
                  Bem-vindo à biblioteca online Rejane de Souza.
                </h1>
                <p className="mt-5 text-base sm:text-lg text-slate-600 leading-relaxed max-w-2xl">
                  Explore o catálogo de livros físicos disponíveis em nosso espaço, acompanhe a situação de empréstimo de cada exemplar, leia opiniões de outros leitores e envie sugestões de novas obras.
                </p>
              </div>

              {/* Prominent Search Bar */}
              <div className="bg-white rounded-2xl border border-teal-200/90 shadow-xs p-4 sm:p-5">
                <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-3" role="search">
                  <label htmlFor="hero-search" className="sr-only">
                    Pesquisar livros por nome, autor ou categoria
                  </label>
                  <div className="relative flex-1">
                    <Search
                      className="w-4 h-4 text-teal-600 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      id="hero-search"
                      type="search"
                      value={searchInput}
                      onChange={(e) => setSearchInput(e.target.value)}
                      placeholder="Pesquisar por título, autor, categoria ou editora..."
                      className="w-full h-11 pl-10 pr-4 rounded-lg bg-teal-50/35 border border-teal-200 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-teal-600 focus:ring-1 focus:ring-teal-600 transition-colors"
                    />
                  </div>
                  <button
                    type="submit"
                    className="h-11 px-6 rounded-lg bg-teal-700 text-white text-sm font-medium hover:bg-teal-800 transition-colors whitespace-nowrap shrink-0 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
                  >
                    Consultar Acervo
                  </button>
                </form>

                <div className="mt-3.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-500">
                  <span>Sugestões rápidas:</span>
                  {['Clarice Lispector', 'Literatura Brasileira', 'História & Sociedade', 'Poesia'].map(
                    (term) => (
                      <button
                        key={term}
                        type="button"
                        onClick={() => onSearch(term)}
                        className="text-teal-800 hover:text-teal-950 underline underline-offset-4 decoration-teal-300 hover:decoration-teal-700 transition-colors"
                      >
                        {term}
                      </button>
                    )
                  )}
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 flex flex-col">
              <figure className="flex-1 flex flex-col rounded-2xl bg-white border border-teal-200/90 shadow-xs overflow-hidden">
                <div className="relative w-full aspect-[4/3] lg:aspect-auto lg:flex-1 min-h-[280px] overflow-hidden bg-teal-50">
                  <img
                    src="/assets/aistudio/biblioteca_40463628.jpg"
                    alt="Mesa de exposição de livros do Acervo digital: Rejane de Souza"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover object-center"
                  />
                </div>
                <figcaption className="px-5 py-3.5 text-xs text-teal-900 bg-white border-t border-teal-100 font-serif italic">
                  Acervo físico Rejane de Souza · Consulta e empréstimo presencial para alunos e visitantes.
                </figcaption>
              </figure>
            </div>
          </div>

          {/* Harmonized Full-Width Institutional Metrics Strip */}
          {highlights && (
            <dl className="mt-10 grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white rounded-xl border border-teal-100 p-5">
                <dt className="text-xs text-slate-500">Obras catalogadas</dt>
                <dd className="mt-1.5 font-serif text-3xl font-semibold text-slate-900 tabular-nums">
                  {highlights.stats.totalBooks}
                </dd>
              </div>
              <div className="bg-white rounded-xl border border-teal-100 p-5">
                <dt className="text-xs text-slate-500">Disponíveis agora</dt>
                <dd className="mt-1.5 font-serif text-3xl font-semibold text-teal-700 tabular-nums">
                  {highlights.stats.availableBooks}
                </dd>
              </div>
              <div className="bg-white rounded-xl border border-teal-100 p-5">
                <dt className="text-xs text-slate-500">Áreas temáticas</dt>
                <dd className="mt-1.5 font-serif text-3xl font-semibold text-slate-900 tabular-nums">
                  {highlights.stats.totalCategories}
                </dd>
              </div>
              <div className="bg-white rounded-xl border border-teal-100 p-5">
                <dt className="text-xs text-slate-500">Opiniões registradas</dt>
                <dd className="mt-1.5 font-serif text-3xl font-semibold text-slate-900 tabular-nums">
                  {highlights.stats.totalReviews}
                </dd>
              </div>
            </dl>
          )}
        </div>
      </section>

      {loading && (
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-16 text-sm text-slate-500">
          Carregando registros do acervo...
        </div>
      )}

      {error && (
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12">
          <div className="rounded-xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-900">
            {error}
          </div>
        </div>
      )}

      {highlights && (
        <>
          {/* Featured Books */}
          <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-16">
            <div className="flex flex-wrap items-end justify-between gap-4 pb-5 border-b border-teal-100">
              <div>
                <p className="text-xs font-mono uppercase tracking-widest text-teal-700">
                  Seleção Curatorial
                </p>
                <h2 className="mt-1 font-serif text-2xl sm:text-3xl font-semibold text-slate-950">
                  Livros em Destaque
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigateCatalog('recent')}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-teal-700 hover:text-teal-900 hover:underline underline-offset-4 whitespace-nowrap shrink-0"
              >
                <span>Ver todo o acervo</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {highlights.featured.map((book) => (
                <BookCard key={book.id} book={book} onSelect={onSelectBook} />
              ))}
            </div>
          </section>

          {/* Recently Added Books */}
          <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-16">
            <div className="flex flex-wrap items-end justify-between gap-4 pb-5 border-b border-teal-100">
              <div>
                <p className="text-xs font-mono uppercase tracking-widest text-teal-700">
                  Novas Aquisições
                </p>
                <h2 className="mt-1 font-serif text-2xl sm:text-3xl font-semibold text-slate-950">
                  Adicionados Recentemente
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigateCatalog('recent')}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-teal-700 hover:text-teal-900 hover:underline underline-offset-4 whitespace-nowrap shrink-0"
              >
                <span>Explorar novidades</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {highlights.recent.map((book) => (
                <BookCard key={book.id} book={book} onSelect={onSelectBook} />
              ))}
            </div>
          </section>

          {/* Top Rated Books */}
          <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-16">
            <div className="flex flex-wrap items-end justify-between gap-4 pb-5 border-b border-teal-100">
              <div>
                <p className="text-xs font-mono uppercase tracking-widest text-teal-700">
                  Opinião dos Leitores
                </p>
                <h2 className="mt-1 font-serif text-2xl sm:text-3xl font-semibold text-slate-950">
                  Mais Bem Avaliados
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigateCatalog('top-rated')}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-teal-700 hover:text-teal-900 hover:underline underline-offset-4 whitespace-nowrap shrink-0"
              >
                <span>Ver ranking completo</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {highlights.topRated.map((book) => (
                <BookCard key={book.id} book={book} onSelect={onSelectBook} />
              ))}
            </div>
          </section>

          {/* Categories Index */}
          <section className="max-w-6xl mx-auto px-4 sm:px-6 pt-16">
            <div className="flex flex-wrap items-end justify-between gap-4 pb-5 border-b border-teal-100">
              <div>
                <p className="text-xs font-mono uppercase tracking-widest text-teal-700">
                  Classificação Temática
                </p>
                <h2 className="mt-1 font-serif text-2xl sm:text-3xl font-semibold text-slate-950">
                  Categorias do Acervo
                </h2>
              </div>
              <button
                type="button"
                onClick={onNavigateCategories}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-teal-700 hover:text-teal-900 hover:underline underline-offset-4 whitespace-nowrap shrink-0"
              >
                <span>Todas as categorias</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {highlights.categories.map((cat) => (
                <button
                  key={cat.name}
                  type="button"
                  onClick={() => onSelectCategory(cat.name)}
                  className="text-left rounded-xl bg-teal-50/35 border border-teal-100 p-5 hover:border-teal-400 hover:bg-teal-50/75 hover:-translate-y-0.5 transition-all duration-200 group focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
                >
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-serif text-lg font-semibold text-slate-900 group-hover:text-teal-800 transition-colors">
                      {cat.name}
                    </h3>
                    <ArrowRight
                      className="w-4 h-4 text-teal-500 group-hover:text-teal-700 shrink-0 mt-1 transition-transform group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </div>
                  <p className="mt-2 text-xs text-slate-600 tabular-nums">
                    {cat.total_books} {cat.total_books === 1 ? 'título' : 'títulos'} · {cat.available_books}{' '}
                    {cat.available_books === 1 ? 'disponível' : 'disponíveis'}
                  </p>
                </button>
              ))}
            </div>
          </section>
        </>
      )}
    </div>
  );
}
