import { useCallback, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ChevronLeft, Play } from 'lucide-react';
import { useProgressStore } from '../stores/useProgressStore';
import { progressStateForCard } from '../utils/flashcardNavigation';
import data from '../data/data.json';

const progressStyles = {
  new: 'bg-blue-50 text-blue-600 border-blue-100',
  learning: 'bg-orange-50 text-orange-600 border-orange-100',
  mastered: 'bg-green-50 text-green-600 border-green-100',
};

export function CardListPage() {
  const { chapter } = useParams();
  const navigate = useNavigate();
  const chapterId = chapter ? parseInt(chapter, 10) : null;

  const cardProgress = useProgressStore((s) => s.cardProgress);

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

  const handleBack = useCallback(() => navigate('/flashcards'), [navigate]);

  const handleStudyFrom = useCallback(
    (cardIndex) => {
      navigate(`/flashcards/${chapterId}/study?start=${cardIndex}`);
    },
    [navigate, chapterId]
  );

  if (!chapterMeta || total === 0) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center">
        <p className="text-content-muted mb-6">That chapter has no cards.</p>
        <button onClick={handleBack} className="btn-primary px-5 py-3 rounded-btn">
          Back chapters
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      <header className="sticky top-0 z-10 bg-surface/80 backdrop-blur-lg border-b border-border">
        <div className="max-w-2xl mx-auto px-4 py-3">
          <div className="flex items-center gap-3">
            <button onClick={handleBack} className="btn-icon" aria-label="Back chapters">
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
          onClick={() => handleStudyFrom(0)}
          className="btn-primary w-full py-3.5 rounded-btn flex items-center justify-center gap-2 mb-5"
        >
          <Play size={18} fill="currentColor" />
          Study from beginning
        </button>

        <p className="text-xs text-content-subtle mb-3 px-0.5">
          Choose the card you want to start from. Answers stay hidden until review.
        </p>

        <div className="space-y-2">
          {chapterCards.map((card, index) => {
            const state = progressStateForCard(cardProgress[card.id]);
            return (
              <button
                key={card.id}
                onClick={() => handleStudyFrom(index)}
                className="card w-full px-4 py-3 flex items-center gap-3 text-left active:scale-[0.99] transition-transform"
                aria-label={`Start at card ${index + 1}, ${card.english}, ${state}`}
              >
                <span className="w-8 shrink-0 text-sm font-semibold text-content-faint tabular-nums">
                  {index + 1}
                </span>
                <span className="min-w-0 flex-1 text-base font-semibold text-content truncate">
                  {card.english}
                </span>
                <span
                  className={`shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-semibold capitalize ${progressStyles[state]}`}
                >
                  {state}
                </span>
              </button>
            );
          })}
        </div>
      </main>
    </div>
  );
}
