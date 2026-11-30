import { ArrowRight } from 'lucide-react';
import type { Book, CategorySummary } from '../types';
import { BookCard, BookCover } from './LibraryComponents';

export function CategoriesView({
  categories,
  onSelectCategory,
}: {
  categories: CategorySummary[];
  onSelectCategory: (category: string) => void;
}) {
  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 pb-20">
      <div className="pb-6 border-b border-teal-100">
        <p className="text-xs font-mono uppercase tracking-widest text-teal-700">
          Organização Temática
        </p>
        <h1 className="mt-1 font-serif text-3xl sm:text-4xl font-semibold text-slate-950">
          Categorias do Acervo
        </h1>
        <p className="mt-2 text-sm text-slate-600 max-w-2xl">
          Navegue pelas áreas do conhecimento e gêneros literários disponíveis no acervo físico.
        </p>
      </div>

      <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-6">
        {categories.map((cat) => (
          <button
            key={cat.name}
            type="button"
            onClick={() => onSelectCategory(cat.name)}
            className="text-left bg-white border border-teal-200 p-6 hover:border-teal-600 hover:bg-teal-50/30 transition-colors group flex items-center justify-between gap-6 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
          >
            <div className="min-w-0">
              <h2 className="font-serif text-2xl font-semibold text-slate-900 group-hover:text-teal-800 transition-colors">
                {cat.name}
              </h2>
              <p className="mt-2 text-sm text-slate-600 tabular-nums">
                {cat.total_books} {cat.total_books === 1 ? 'obra catalogada' : 'obras catalogadas'} ·{' '}
                <span className="text-teal-700 font-medium">
                  {cat.available_books} {cat.available_books === 1 ? 'disponível' : 'disponíveis'}
                </span>
              </p>
              <span className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium text-teal-700">
                <span>Consultar títulos da categoria</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </span>
            </div>

            <div className="hidden sm:flex items-center -space-x-6 shrink-0 pr-2">
              {cat.sample_covers.slice(0, 3).map((cover, i) => (
                <div
                  key={`${cat.name}-${i}`}
                  className="w-16 h-22 border border-teal-200 bg-teal-50 shadow-sm overflow-hidden"
                >
                  <BookCover src={cover} title={cat.name} className="w-full h-full" />
                </div>
              ))}
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

export function TopRatedView({
  books,
  loading,
  onSelectBook,
}: {
  books: Book[];
  loading: boolean;
  onSelectBook: (bookId: string) => void;
}) {
  const ratedBooks = books.filter((b) => b.review_count > 0);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12 pb-20">
      <div className="pb-6 border-b border-teal-100">
        <p className="text-xs font-mono uppercase tracking-widest text-teal-700">
          Leitura Recomendada pelos Visitantes
        </p>
        <h1 className="mt-1 font-serif text-3xl sm:text-4xl font-semibold text-slate-950">
          Obras Mais Avaliadas
        </h1>
        <p className="mt-2 text-sm text-slate-600 max-w-2xl">
          Classificação ordenada pela média de estrelas atribuída pelos leitores que consultaram e leram as obras do acervo. As avaliações representam opiniões individuais dos visitantes e não uma recomendação oficial da instituição.
        </p>
      </div>

      {loading ? (
        <div className="py-12 text-sm text-slate-500">Carregando ranking de avaliações...</div>
      ) : ratedBooks.length === 0 ? (
        <div className="mt-8 bg-white border border-teal-200 p-10 text-center text-sm text-slate-600">
          Ainda não há avaliações registradas no acervo.
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {ratedBooks.map((book) => (
            <BookCard key={book.id} book={book} onSelect={onSelectBook} />
          ))}
        </div>
      )}
    </div>
  );
}
