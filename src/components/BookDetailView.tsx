import { type FormEvent, useEffect, useState } from 'react';
import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  Info,
  Maximize2,
  MessageSquare,
  Star,
  X,
} from 'lucide-react';
import type { BookDetailResponse } from '../types';
import { api } from '../lib/api';
import { AvailabilityIndicator, BookCover, StarRatingDisplay } from './LibraryComponents';

interface BookDetailViewProps {
  bookId: string;
  onBack: () => void;
  onSelectCategory: (category: string) => void;
}

export function BookDetailView({ bookId, onBack, onSelectCategory }: BookDetailViewProps) {
  const [detail, setDetail] = useState<BookDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [zoomCover, setZoomCover] = useState(false);

  // Review Form State
  const [reviewerName, setReviewerName] = useState('');
  const [rating, setRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitMessage, setSubmitMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const loadDetail = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getBookDetail(bookId);
      setDetail(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível carregar os dados da obra.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDetail();
  }, [bookId]);

  const handleSubmitReview = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitMessage(null);

    if (rating < 1 || rating > 5) {
      setSubmitMessage({ type: 'error', text: 'Selecione de 1 a 5 estrelas para avaliar a obra.' });
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.submitReview(bookId, {
        reviewer_name: reviewerName.trim(),
        rating,
        comment: comment.trim(),
      });
      setReviewerName('');
      setRating(0);
      setComment('');
      setSubmitMessage({
        type: 'success',
        text: res.pendingModeration
          ? 'Sua avaliação foi registrada e aguarda aprovação do regente da biblioteca antes de ser exibida.'
          : 'Sua avaliação foi publicada com sucesso. Obrigado por compartilhar sua experiência de leitura.',
      });
      await loadDetail();
    } catch (err) {
      setSubmitMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Erro ao enviar avaliação.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-16 text-sm text-slate-500">
        Carregando ficha catalográfica da obra...
      </div>
    );
  }

  if (error || !detail) {
    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 py-16">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-sm text-slate-600 hover:text-teal-800 mb-6"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Voltar ao acervo</span>
        </button>
        <div className="border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-900">
          {error || 'Livro não encontrado.'}
        </div>
      </div>
    );
  }

  const { book, reviews, breakdown } = detail;
  const totalReviews = book.review_count;

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-10 pb-20">
      <button
        type="button"
        onClick={onBack}
        className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 hover:text-teal-700 transition-colors mb-8"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        <span>Voltar ao catálogo</span>
      </button>

      {/* Main Bibliographic Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
        {/* Left: Cover Presentation */}
        <div className="lg:col-span-4 space-y-4">
          <div className="relative bg-teal-50/60 border border-teal-200 p-4 sm:p-6">
            <div className="aspect-[3/4] w-full overflow-hidden border border-teal-100 shadow-sm bg-white">
              <BookCover
                src={book.cover_url}
                title={book.title}
                author={book.author}
                className="w-full h-full"
              />
            </div>
            <button
              type="button"
              onClick={() => setZoomCover(true)}
              className="mt-3 w-full inline-flex items-center justify-center gap-1.5 py-2 text-xs font-medium text-teal-800 hover:text-teal-950 border border-teal-200 bg-white transition-colors"
            >
              <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Ampliar imagem da capa</span>
            </button>
          </div>

          {/* Physical Consultation Callout (No Digital Reading / Downloads) */}
          <div className="bg-white border border-teal-200 p-5 space-y-3">
            <p className="text-xs font-mono uppercase tracking-widest text-teal-700">
              Situação no Acervo Físico
            </p>
            <div className="pt-1">
              <AvailabilityIndicator status={book.status} />
            </div>
            <div className="pt-3 border-t border-teal-100 text-xs text-slate-600 space-y-2">
              <p className="inline-flex items-start gap-2">
                <Building2 className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" aria-hidden="true" />
                <span>
                  Consulta e empréstimo realizados exclusivamente de forma presencial na biblioteca. Não há leitura online ou download de arquivos.
                </span>
              </p>
            </div>
          </div>
        </div>

        {/* Right: Complete Bibliographic Details & Synopsis */}
        <div className="lg:col-span-8 space-y-8">
          <div className="pb-6 border-b border-teal-100">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-3">
              <button
                type="button"
                onClick={() => onSelectCategory(book.category)}
                className="text-teal-700 font-medium hover:underline underline-offset-4"
              >
                {book.category}
              </button>
              <span aria-hidden="true">·</span>
              <span>{book.genre}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{book.publication_year}</span>
            </div>

            <h1 className="font-serif text-3xl sm:text-4xl lg:text-5xl font-semibold text-slate-950 leading-[1.15] [text-wrap:balance]">
              {book.title}
            </h1>
            <p className="mt-3 text-lg text-slate-700 font-medium">
              por <span className="text-slate-950">{book.author}</span>
            </p>

            <div className="mt-4 flex flex-wrap items-center gap-4">
              <StarRatingDisplay rating={book.avg_rating} count={book.review_count} size="md" />
            </div>
          </div>

          {/* Synopsis */}
          <section aria-labelledby="synopsis-heading">
            <h2 id="synopsis-heading" className="text-xs font-mono uppercase tracking-widest text-teal-700 mb-3">
              Sinopse da Obra
            </h2>
            <p className="text-base text-slate-800 leading-relaxed max-w-prose first-letter:text-5xl first-letter:font-serif first-letter:font-semibold first-letter:float-left first-letter:mr-3 first-letter:mt-1 first-letter:text-teal-900">
              {book.synopsis}
            </p>
          </section>

          {/* Accession Metadata Grid (dl) - without shelf_location and edition */}
          <section aria-labelledby="metadata-heading" className="pt-4 border-t border-teal-100">
            <h2 id="metadata-heading" className="text-xs font-mono uppercase tracking-widest text-teal-700 mb-4">
              Ficha Bibliográfica Completa
            </h2>
            <dl className="grid grid-cols-1 sm:grid-cols-2 border-t border-teal-100">
              <div className="py-3 sm:pr-4 border-b border-teal-100">
                <dt className="text-xs text-slate-500">Título completo</dt>
                <dd className="mt-0.5 text-sm font-medium text-slate-900">{book.title}</dd>
              </div>
              <div className="py-3 sm:pl-4 border-b border-teal-100">
                <dt className="text-xs text-slate-500">Autor(a)</dt>
                <dd className="mt-0.5 text-sm font-medium text-slate-900">{book.author}</dd>
              </div>
              <div className="py-3 sm:pr-4 border-b border-teal-100">
                <dt className="text-xs text-slate-500">Editora</dt>
                <dd className="mt-0.5 text-sm font-medium text-slate-900">{book.publisher}</dd>
              </div>
              <div className="py-3 sm:pl-4 border-b border-teal-100">
                <dt className="text-xs text-slate-500">Ano de publicação</dt>
                <dd className="mt-0.5 text-sm font-medium text-slate-900 tabular-nums">
                  {book.publication_year}
                </dd>
              </div>
              <div className="py-3 sm:pr-4 border-b border-teal-100">
                <dt className="text-xs text-slate-500">Número de páginas</dt>
                <dd className="mt-0.5 text-sm font-medium text-slate-900 tabular-nums">
                  {book.pages} páginas
                </dd>
              </div>
              <div className="py-3 sm:pl-4 border-b border-teal-100">
                <dt className="text-xs text-slate-500">ISBN</dt>
                <dd className="mt-0.5 text-sm font-mono text-slate-900">
                  {book.isbn ? book.isbn : 'Não informado'}
                </dd>
              </div>
              <div className="py-3 sm:pr-4 border-b border-teal-100">
                <dt className="text-xs text-slate-500">Categoria e Gênero</dt>
                <dd className="mt-0.5 text-sm font-medium text-slate-900">
                  {book.category} · {book.genre}
                </dd>
              </div>
              <div className="py-3 sm:pl-4 border-b border-teal-100">
                <dt className="text-xs text-slate-500">Idioma</dt>
                <dd className="mt-0.5 text-sm font-medium text-slate-900">{book.language}</dd>
              </div>
            </dl>
          </section>
        </div>
      </div>

      {/* Reader Reviews & Rating System */}
      <section className="mt-16 pt-12 border-t border-teal-200" aria-labelledby="reviews-heading">
        <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
          <div>
            <p className="text-xs font-mono uppercase tracking-widest text-teal-700">
              Experiências de Leitura
            </p>
            <h2 id="reviews-heading" className="mt-1 font-serif text-2xl sm:text-3xl font-semibold text-slate-950">
              Avaliações e Comentários dos Leitores
            </h2>
          </div>
        </div>

        {/* Mandatory Disclaimer */}
        <div className="mb-8 bg-teal-50 border border-teal-200 px-5 py-3.5 flex items-start gap-3 text-xs sm:text-sm text-teal-950">
          <Info className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" aria-hidden="true" />
          <p>
            <strong>Aviso aos visitantes:</strong> As notas e comentários publicados nesta seção representam exclusivamente as opiniões pessoais dos leitores e não constituem uma avaliação oficial ou parecer curatorial do Acervo digital: Rejane de Souza.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* Summary + Submission Form */}
          <div className="lg:col-span-5 space-y-6">
            {/* Rating Breakdown */}
            <div className="bg-white border border-teal-200 p-6">
              <div className="flex items-baseline gap-3">
                <span className="font-serif text-4xl font-semibold text-slate-950 tabular-nums">
                  {book.avg_rating > 0 ? book.avg_rating.toFixed(1) : '0.0'}
                </span>
                <div>
                  <StarRatingDisplay rating={book.avg_rating} size="md" />
                  <p className="mt-1 text-xs text-slate-500 tabular-nums">
                    Com base em {totalReviews} {totalReviews === 1 ? 'avaliação aprovada' : 'avaliações aprovadas'}
                  </p>
                </div>
              </div>

              <div className="mt-5 space-y-2">
                {breakdown.map((row) => {
                  const pct = totalReviews > 0 ? Math.round((row.count / totalReviews) * 100) : 0;
                  return (
                    <div key={row.stars} className="flex items-center gap-3 text-xs">
                      <span className="w-10 text-slate-600 tabular-nums">{row.stars} ★</span>
                      <div className="flex-1 h-2 bg-teal-50 border border-teal-100 overflow-hidden">
                        <div
                          className="h-full bg-teal-600"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <span className="w-8 text-right text-slate-500 tabular-nums">{row.count}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Submit Review Form */}
            <form onSubmit={handleSubmitReview} className="bg-white border border-teal-200 p-6 space-y-4">
              <h3 className="font-serif text-xl font-semibold text-slate-950">
                Registrar sua avaliação
              </h3>

              <div>
                <span className="block text-xs font-medium text-slate-700 mb-2">
                  Sua nota (1 a 5 estrelas)
                </span>
                <div className="flex items-center gap-1.5" role="radiogroup" aria-label="Nota de 1 a 5 estrelas">
                  {[1, 2, 3, 4, 5].map((value) => {
                    const active = (hoverRating || rating) >= value;
                    return (
                      <button
                        key={value}
                        type="button"
                        onClick={() => setRating(value)}
                        onMouseEnter={() => setHoverRating(value)}
                        onMouseLeave={() => setHoverRating(0)}
                        className="p-1.5 border border-teal-200 hover:border-teal-600 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
                        aria-label={`${value} ${value === 1 ? 'estrela' : 'estrelas'}`}
                      >
                        <Star
                          className={`w-5 h-5 ${
                            active ? 'fill-teal-600 text-teal-600' : 'fill-transparent text-slate-300'
                          }`}
                        />
                      </button>
                    );
                  })}
                  {rating > 0 && (
                    <span className="ml-2 text-xs text-slate-600 tabular-nums">
                      {rating} de 5
                    </span>
                  )}
                </div>
              </div>

              <div>
                <label htmlFor="reviewer-name" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Seu nome
                </label>
                <input
                  id="reviewer-name"
                  type="text"
                  required
                  minLength={2}
                  maxLength={80}
                  value={reviewerName}
                  onChange={(e) => setReviewerName(e.target.value)}
                  placeholder="Ex.: Maria Clara Souza"
                  className="w-full h-10 px-3 bg-teal-50/40 border border-teal-200 text-sm text-slate-900 focus:outline-none focus:border-teal-600"
                />
              </div>

              <div>
                <label htmlFor="reviewer-comment" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Comentário sobre sua experiência de leitura
                </label>
                <textarea
                  id="reviewer-comment"
                  required
                  minLength={5}
                  maxLength={1500}
                  rows={4}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Conte o que achou da obra ou da consulta presencial..."
                  className="w-full p-3 bg-teal-50/40 border border-teal-200 text-sm text-slate-900 focus:outline-none focus:border-teal-600"
                />
              </div>

              {submitMessage && (
                <div
                  className={`p-3 text-xs border ${
                    submitMessage.type === 'success'
                      ? 'bg-teal-50 border-teal-200 text-teal-900'
                      : 'bg-red-50 border-red-200 text-red-900'
                  }`}
                >
                  <div className="flex items-start gap-2">
                    {submitMessage.type === 'success' && (
                      <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-teal-700" aria-hidden="true" />
                    )}
                    <span>{submitMessage.text}</span>
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-2.5 px-4 bg-teal-700 text-white text-sm font-medium hover:bg-teal-800 disabled:opacity-60 transition-colors"
              >
                {submitting ? 'Enviando avaliação...' : 'Publicar avaliação'}
              </button>
            </form>
          </div>

          {/* Reviews List */}
          <div className="lg:col-span-7 space-y-4">
            {reviews.length === 0 ? (
              <div className="bg-white border border-teal-200 p-10 text-center">
                <MessageSquare className="w-6 h-6 text-teal-500 mx-auto mb-3" aria-hidden="true" />
                <p className="font-serif text-lg font-medium text-slate-900">
                  Nenhuma avaliação publicada ainda.
                </p>
                <p className="mt-1 text-sm text-slate-600">
                  Seja o primeiro leitor a compartilhar sua impressão sobre esta obra.
                </p>
              </div>
            ) : (
              reviews.map((rev) => (
                <article key={rev.id} className="bg-white border border-teal-200 p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-teal-100">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{rev.reviewer_name}</p>
                      <p className="text-xs text-slate-500 tabular-nums">
                        {new Date(rev.created_at).toLocaleDateString('pt-BR', {
                          day: '2-digit',
                          month: 'long',
                          year: 'numeric',
                        })}
                      </p>
                    </div>
                    <StarRatingDisplay rating={rev.rating} />
                  </div>
                  <p className="mt-3 text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                    {rev.comment}
                  </p>
                </article>
              ))
            )}
          </div>
        </div>
      </section>

      {/* Cover Zoom Modal (Cover Image Only) */}
      {zoomCover && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/80 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Ampliação da capa de ${book.title}`}
        >
          <div className="relative max-w-md w-full bg-white border border-teal-200 p-4">
            <button
              type="button"
              onClick={() => setZoomCover(false)}
              className="absolute top-3 right-3 w-9 h-9 bg-white/95 border border-teal-200 flex items-center justify-center text-slate-700 hover:text-teal-900"
              aria-label="Fechar ampliação"
            >
              <X className="w-4 h-4" />
            </button>
            <div className="aspect-[3/4] w-full overflow-hidden bg-teal-50">
              <BookCover src={book.cover_url} title={book.title} author={book.author} className="w-full h-full" />
            </div>
            <p className="mt-3 text-xs text-slate-600 text-center font-serif italic">
              {book.title} — {book.author}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
