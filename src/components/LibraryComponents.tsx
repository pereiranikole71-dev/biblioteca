import { useState } from 'react';
import { BookOpen, CheckCircle2, Clock, Slash, Star } from 'lucide-react';
import type { Book, BookStatus } from '../types';
import { getSafeImageUrl } from '../lib/api';

export function LibraryLogo({ className = 'w-9 h-9' }: { className?: string }) {
  return (
    <img
      src="/assets/aistudio/logo_bba815c4.png"
      alt="Logotipo Acervo digital: Rejane de Souza"
      className={`object-contain shrink-0 ${className}`}
    />
  );
}

export function BookCover({
  src,
  title,
  author,
  className = '',
}: {
  src: string;
  title: string;
  author?: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  const safeSrc = getSafeImageUrl(src);

  if (!safeSrc || failed) {
    return (
      <div
        className={`relative flex flex-col justify-between bg-teal-50 border border-teal-200 p-5 text-slate-900 select-none ${className}`}
        role="img"
        aria-label={`Capa de ${title}`}
      >
        <div className="flex items-center justify-between text-teal-700">
          <BookOpen className="w-5 h-5" aria-hidden="true" />
          <span className="font-mono text-[10px] tracking-widest uppercase">Acervo</span>
        </div>
        <div className="my-auto py-4 border-y border-teal-200">
          <p className="font-serif text-base font-semibold leading-snug text-slate-900 line-clamp-3">
            {title}
          </p>
          {author && <p className="mt-2 text-xs text-slate-600 line-clamp-1">{author}</p>}
        </div>
        <p className="text-[10px] font-mono uppercase tracking-widest text-teal-800">
          Acervo digital: Rejane de Souza
        </p>
      </div>
    );
  }

  return (
    <img
      src={safeSrc}
      alt={`Capa do livro ${title}`}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`object-cover bg-teal-50 ${className}`}
    />
  );
}

export function StarRatingDisplay({
  rating,
  count,
  size = 'sm',
}: {
  rating: number;
  count?: number;
  size?: 'sm' | 'md';
}) {
  const rounded = Math.round(rating * 2) / 2;
  const iconClass = size === 'md' ? 'w-4 h-4' : 'w-3.5 h-3.5';

  return (
    <div className="inline-flex items-center gap-1.5" aria-label={`Nota média ${rating.toFixed(1)} de 5`}>
      <div className="flex items-center gap-0.5 text-teal-600">
        {[1, 2, 3, 4, 5].map((idx) => {
          const filled = rounded >= idx;
          const half = !filled && rounded >= idx - 0.5;
          return (
            <Star
              key={idx}
              className={`${iconClass} ${
                filled
                  ? 'fill-teal-600 text-teal-600'
                  : half
                  ? 'fill-teal-600/45 text-teal-600'
                  : 'fill-transparent text-slate-300'
              }`}
              aria-hidden="true"
            />
          );
        })}
      </div>
      <span className="text-xs font-medium text-slate-800 tabular-nums">
        {rating > 0 ? rating.toFixed(1) : '—'}
      </span>
      {typeof count === 'number' && (
        <span className="text-xs text-slate-500 tabular-nums">
          ({count} {count === 1 ? 'avaliação' : 'avaliações'})
        </span>
      )}
    </div>
  );
}

export function AvailabilityIndicator({ status }: { status: BookStatus }) {
  if (status === 'Disponível') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-800">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-teal-600" aria-hidden="true" />
        <span>Disponível na biblioteca</span>
      </span>
    );
  }
  if (status === 'Emprestado') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-800">
        <Clock className="w-3.5 h-3.5 shrink-0 text-amber-600" aria-hidden="true" />
        <span>Emprestado no momento</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600">
      <Slash className="w-3.5 h-3.5 shrink-0 text-slate-500" aria-hidden="true" />
      <span>Indisponível para empréstimo</span>
    </span>
  );
}

export function BookCard({
  book,
  onSelect,
}: {
  book: Book;
  onSelect: (bookId: string) => void;
}) {
  return (
    <article className="group flex flex-col bg-white rounded-xl border border-teal-100/90 overflow-hidden shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-teal-400 hover:shadow-md">
      <button
        type="button"
        onClick={() => onSelect(book.id)}
        className="text-left flex flex-col h-full focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
      >
        <div className="relative aspect-[3/4] w-full overflow-hidden bg-teal-50/50 border-b border-teal-100">
          <BookCover
            src={book.cover_url}
            title={book.title}
            author={book.author}
            className="w-full h-full transition-transform duration-300 ease-out group-hover:scale-[1.03]"
          />
        </div>

        <div className="flex flex-col flex-1 p-5 gap-3">
          <div className="text-xs text-slate-500 truncate">
            <span>{book.category}</span>
            <span aria-hidden="true" className="mx-1.5">·</span>
            <span>{book.genre}</span>
          </div>

          <div>
            <h3 className="font-serif text-lg font-semibold leading-snug text-slate-900 group-hover:text-teal-700 transition-colors line-clamp-2">
              {book.title}
            </h3>
            <p className="mt-1 text-sm text-slate-600 line-clamp-1">{book.author}</p>
          </div>

          <div className="mt-auto pt-3 border-t border-teal-50 flex flex-col gap-2">
            <StarRatingDisplay rating={book.avg_rating} count={book.review_count} />
            <AvailabilityIndicator status={book.status} />
          </div>
        </div>
      </button>
    </article>
  );
}
