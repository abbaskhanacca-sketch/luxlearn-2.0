import { useState, useCallback, useMemo, useEffect } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, RotateCcw, Volume2 } from 'lucide-react';
import { Flashcard } from '../components/Flashcard';
import { SRSControls } from '../components/SRSControls';
import { useProgressStore } from '../stores/useProgressStore';
import { useAppStore } from '../stores/useAppStore';
import { ChapterSelect } from '../components/ChapterSelect';
import { playPhraseAudio } from '../utils/audioUtils';
import { cardsFromStartIndex, clampStartIndex } from '../utils/flashcardNavigation';
import { reportCardRating } from '../utils/weakSpots';
import data from '../data/data.json';

export function FlashcardPage() {
  const { chapter } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  // Deck driven by URL: no param -> chapter grid; chapter study route -> study mode.
  const selectedChapter = chapter ? parseInt(chapter, 10) : null;
  const requestedStartIndex = searchParams.get('start');

  const autoPlayAudio = useAppStore((s) => s.autoPlayAudio);
  const { updateCardProgress, cardProgress } = useProgressStore();

  const chapterCards = useMemo(() => {
    if (!selectedChapter) return [];
    return data.vocabulary.filter((v) => v.chapter === selectedChapter);
  }, [selectedChapter]);

  const startIndex = useMemo(
    () => clampStartIndex(requestedStartIndex, chapterCards.length),
    [requestedStartIndex, chapterCards.length]
  );

  const handleSelectChapter = useCallback(
    (chapterId) => {
      // From grid, go to chapter's card list layer, not straight into deck.
      navigate(`/flashcards/${chapterId}`);
    },
    [navigate]
  );

  if (!selectedChapter) {
    return (
      <div>
        <header className="sticky top-0 z-10 bg-white/80 dark:bg-gray-900/80 backdrop-blur-lg border-b border-gray-100 dark:border-gray-800">
          <div className="max-w-2xl mx-auto px-4 py-4">
            <h1 className="text-xl font-bold text-gray-900 dark:text-white">Flashcards</h1>
            <p className="text-xs text-gray-500 dark:text-gray-400">Choose chapter practice</p>
          </div>
        </header>
        <main className="max-w-2xl mx-auto px-4 py-6">
          <ChapterSelect
            chapters={data.chapters}
            vocabulary={data.vocabulary}
            progress={cardProgress}
            onSelect={handleSelectChapter}
          />
        </main>
      </div>
    );
  }

  return (
    <FlashcardStudy
      key={`${selectedChapter}:${startIndex}`}
      selectedChapter={selectedChapter}
      chapterCards={chapterCards}
      startIndex={startIndex}
      autoPlayAudio={autoPlayAudio}
      cardProgress={cardProgress}
      updateCardProgress={updateCardProgress}
    />
  );
}

function FlashcardStudy({
  selectedChapter,
  chapterCards,
  startIndex,
  autoPlayAudio,
  cardProgress,
  updateCardProgress,
}) {
  const navigate = useNavigate();
  const [currentCardIndex, setCurrentCardIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);

  const reviewCards = useMemo(
    () => cardsFromStartIndex(chapterCards, startIndex),
    [chapterCards, startIndex]
  );

  const currentCard = reviewCards[currentCardIndex];
  const absoluteCardNumber = startIndex + currentCardIndex + 1;
  const chapterName = data.chapters.find((c) => c.id === selectedChapter)?.name;

  const finishDeck = useCallback(() => {
    navigate(`/flashcards/${selectedChapter}`);
  }, [navigate, selectedChapter]);

  const handleRate = useCallback(
    (rating) => {
      if (currentCard) {
        // Feed shared mistake ledger before store overwrites previous rating.
        reportCardRating(currentCard, rating, cardProgress[currentCard.id]?.rating);
        updateCardProgress(currentCard.id, rating);
      }

      if (currentCardIndex < reviewCards.length - 1) {
        setCurrentCardIndex((prev) => prev + 1);
        setIsFlipped(false);
      } else {
        finishDeck();
      }
    },
    [
      currentCard,
      currentCardIndex,
      reviewCards.length,
      updateCardProgress,
      cardProgress,
      finishDeck,
    ]
  );

  const handleSkip = useCallback(() => {
    if (currentCardIndex < reviewCards.length - 1) {
      setCurrentCardIndex((prev) => prev + 1);
      setIsFlipped(false);
    } else {
      finishDeck();
    }
  }, [currentCardIndex, reviewCards.length, finishDeck]);

  const handleBack = useCallback(() => {
    navigate(`/flashcards/${selectedChapter}`);
  }, [navigate, selectedChapter]);

  const handleRestart = useCallback(() => {
    setCurrentCardIndex(0);
    setIsFlipped(false);
  }, []);

  const handlePrevious = useCallback(() => {
    if (currentCardIndex > 0) {
      setCurrentCardIndex((prev) => prev - 1);
      setIsFlipped(false);
    }
  }, [currentCardIndex]);

  const handleNext = useCallback(() => {
    if (currentCardIndex < reviewCards.length - 1) {
      setCurrentCardIndex((prev) => prev + 1);
      setIsFlipped(false);
    }
  }, [currentCardIndex, reviewCards.length]);

  const handleFlip = useCallback(() => {
    setIsFlipped((prev) => !prev);
  }, []);

  const handlePlayAudio = useCallback(() => {
    if (currentCard?.luxembourgish) {
      playPhraseAudio(currentCard.luxembourgish);
    }
  }, [currentCard]);

  const handleLearned = useCallback(() => {
    handleRate('easy');
  }, [handleRate]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

      switch (e.key) {
        case 'ArrowLeft':
          e.preventDefault();
          handlePrevious();
          break;
        case 'ArrowRight':
          e.preventDefault();
          handleNext();
          break;
        case ' ':
          e.preventDefault();
          handleFlip();
          break;
        case 'Enter':
          e.preventDefault();
          handlePlayAudio();
          break;
        case 'l':
        case 'L':
          e.preventDefault();
          if (isFlipped) handleLearned();
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isFlipped, handlePrevious, handleNext, handleFlip, handlePlayAudio, handleLearned]);

  if (reviewCards.length === 0) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center">
        <p className="text-gray-600 dark:text-gray-300 mb-6">This chapter has no cards to review.</p>
        <button onClick={handleBack} className="btn-primary px-5 py-3 rounded-btn">
          Back to cards
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      <header className="sticky top-0 z-10 bg-white/80 dark:bg-gray-900/80 backdrop-blur-lg border-b border-gray-100 dark:border-gray-800">
        <div className="max-w-2xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button onClick={handleBack} className="btn-icon" aria-label="Back">
              <ChevronLeft size={20} />
            </button>
            <div>
              <h1 className="text-sm font-semibold text-gray-800 dark:text-gray-200">
                Chapter {selectedChapter}
              </h1>
              <p className="text-xs text-gray-500 dark:text-gray-400">{chapterName}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-sm text-gray-500 dark:text-gray-400">
              {absoluteCardNumber} / {chapterCards.length}
            </span>
            <button onClick={handleRestart} className="btn-icon" aria-label="Restart from selected card">
              <RotateCcw size={18} />
            </button>
          </div>
        </div>
        <div className="h-1 bg-gray-100 dark:bg-gray-800">
          <div
            className="h-full bg-blue-500 transition-all duration-300"
            style={{ width: `${(absoluteCardNumber / chapterCards.length) * 100}%` }}
          />
        </div>
      </header>

      <main className="flex-1 flex flex-col items-center justify-center px-4 py-6">
        {currentCard && (
          <Flashcard card={currentCard} autoPlayAudio={autoPlayAudio} onFlip={setIsFlipped} />
        )}
      </main>

      <footer
        className={`px-4 pb-4 pt-4 bg-white dark:bg-gray-900 border-t border-gray-100 dark:border-gray-800 transition-all duration-300 ${
          isFlipped ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4 pointer-events-none'
        }`}
      >
        <div className="max-w-sm mx-auto">
          <p className="text-center text-xs text-gray-500 dark:text-gray-400 mb-3">
            How well did you know this?
          </p>
          <SRSControls onRate={handleRate} onSkip={handleSkip} />
        </div>
      </footer>

      <div className="px-4 pb-4 pt-2 bg-white dark:bg-gray-900 border-t border-gray-50 dark:border-gray-800">
        <div className="flex items-center justify-center gap-4 mb-3">
          <button
            onClick={handlePrevious}
            disabled={currentCardIndex === 0}
            className={`w-10 h-10 rounded-full flex items-center justify-center transition-all duration-200 ${
              currentCardIndex === 0
                ? 'bg-gray-100 dark:bg-gray-800 text-gray-300 dark:text-gray-600 cursor-not-allowed'
                : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700 active:scale-95'
            }`}
            aria-label="Previous card"
          >
            <ChevronLeft size={20} />
          </button>

          <button
            onClick={handlePlayAudio}
            className="w-10 h-10 rounded-full flex items-center justify-center bg-blue-50 dark:bg-blue-900/30 text-blue-500 hover:bg-blue-100 dark:hover:bg-blue-900/50 active:scale-95 transition-all duration-200"
            aria-label="Play audio"
          >
            <Volume2 size={20} />
          </button>

          <button
            onClick={handleNext}
            disabled={currentCardIndex >= reviewCards.length - 1}
            className={`w-10 h-10 rounded-full flex items-center justify-center transition-all duration-200 ${
              currentCardIndex >= reviewCards.length - 1
                ? 'bg-gray-100 dark:bg-gray-800 text-gray-300 dark:text-gray-600 cursor-not-allowed'
                : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700 active:scale-95'
            }`}
            aria-label="Next card"
          >
            <ChevronRight size={20} />
          </button>
        </div>

        <div className="flex items-center justify-center gap-4 text-[10px] text-gray-400">
          <span>Space: flip</span>
          <span>Enter: audio</span>
          <span>L: learned</span>
        </div>
      </div>
    </div>
  );
}
