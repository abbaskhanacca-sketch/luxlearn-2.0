import { useState, useMemo, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ChevronLeft, CheckCircle2, Play } from 'lucide-react';
import { useProgressStore } from '../stores/useProgressStore';
import data from '../data/data.json';

/**
 * Chapter card-list (browse) screen — the layer between the chapter grid and
 * the swipe-through study deck. Shows every card in the chapter with a
 * "mastered" tick, and each tile flips in place to reveal its English meaning.
 * "Study all" launches the existing study deck.
 */
export function CardListPage() {
  const { chapter } = useParams();
  const navigate = useNavigate();
  const chapterId = chapter ? parseInt(chapter) : null;

  const cardProgress = useProgressStore((s) => s.cardProgress);

  // Which tiles are currently flipped to their English side.
  const [flipped, setFlipped] = useState(() => new Set());

  const chapterCards = useMemo(
    () => data.vocabulary.filter((v) => v.chapter === chapterId),
    [chapterId]
  );

  const chapterMeta = data.chapters.find((c) => c.id === chapterId);
  const masteredCount = useMemo(
    () => chapterCards.filter((c) => cardProgress[c.id]?.mastered).length,
    [chapterCards, cardProgress]
  );
  const total = chapterCards.length;
  const pct = total > 0 ? Math.round((masteredCount / total) * 100) : 0;

  const toggleFlip = useCallback((id) => {
    setFlipped((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const handleBack = useCallback(() => navigate('/flashcards'), [navigate]);
  const handleStudy = useCallback(
    () => navigate(`/flashcards/${chapterId}/study`),
    [navigate, chapterId]
  );

  // Guard against a bad/empty chapter id in the URL.
  if (!chapterMeta || total === 0) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center">
        <p className="text-content-muted mb-6">That chapter has no cards.</p>
        <button onClick={handleBack} className="btn-primary px-5 py-3 rounded-btn">
          Back to chapters
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      <header className="sticky top-0 z-10 bg-surface/80 backdrop-blur-lg border-b border-border">
        <div className="max-w-2xl mx-auto px-4 py-3">
          <div className="flex items-center gap-3">
            <button onClick={handleBack} className="btn-icon" aria-label="Back to chapters">
              <ChevronLeft size={20} />
            </button>
            <div className="min-w-0">
              <h1 className="text-sm font-semibold text-content truncate">
                Chapter {chapterId} · {chapterMeta.name}
              </h1>
              <p className="text-xs text-content-subtle">
                {masteredCount} / {total} mastered
              </p>
            </div>
          </div>
          <div className="h-1.5 bg-surface-sunken rounded-full overflow-hidden mt-3">
            <div
              className="h-full bg-primary rounded-full transition-all duration-500"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-2xl w-full mx-auto px-4 py-5">
        <button
          onClick={handleStudy}
          className="btn-primary w-full py-3.5 rounded-btn flex items-center justify-center gap-2 mb-5"
        >
          <Play size={18} fill="currentColor" />
          Study all {total} cards
        </button>

        <p className="text-xs text-content-subtle mb-3 px-0.5">
          Tap a card to flip it. The green check marks words you&apos;ve mastered.
        </p>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {chapterCards.map((card) => {
            const isMastered = !!cardProgress[card.id]?.mastered;
            const isFlipped = flipped.has(card.id);
            return (
              <button
                key={card.id}
                onClick={() => toggleFlip(card.id)}
                aria-pressed={isFlipped}
                aria-label={`${card.luxembourgish} — ${card.english}${
                  isMastered ? ', mastered' : ''
                }`}
                className={`minicard card relative h-24 px-2 text-center active:scale-[0.98] transition-transform ${
                  isMastered ? 'ring-1 ring-primary/30' : ''
                }`}
              >
                {isMastered && (
                  <CheckCircle2
                    size={16}
                    className="text-primary absolute top-1.5 right-1.5 z-10"
                    aria-hidden="true"
                  />
                )}
                <span
                  className={`absolute top-1.5 left-2 text-[9px] font-semibold uppercase tracking-wide ${
                    isFlipped ? 'text-secondary' : 'text-content-faint'
                  }`}
                >
                  {isFlipped ? 'EN' : 'LB'}
                </span>
                <div className="minicard-inner">
                  <div className="minicard-face">
                    <span className="text-[15px] font-semibold text-content leading-tight break-words px-1">
                      {card.luxembourgish}
                    </span>
                  </div>
                  <div className="minicard-face minicard-back">
                    <span className="text-[14px] text-content-muted leading-tight break-words px-1">
                      {card.english}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </main>
    </div>
  );
}
