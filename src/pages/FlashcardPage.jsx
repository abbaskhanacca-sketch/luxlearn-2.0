import { useState, useCallback, useMemo, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ChevronLeft, ChevronRight, RotateCcw, Volume2 } from 'lucide-react';
import { Flashcard } from '../components/Flashcard';
import { SRSControls } from '../components/SRSControls';
import { useProgressStore } from '../stores/useProgressStore';
import { useAppStore } from '../stores/useAppStore';
import { ChapterSelect } from '../components/ChapterSelect';
import { playPhraseAudio } from '../utils/audioUtils';
import { reportCardRating } from '../utils/weakSpots';
import data from '../data/data.json';

export function FlashcardPage() {
  const { chapter } = useParams();
  const navigate = useNavigate();
  // The deck is driven entirely by the URL: no param → chapter grid;
  // `:chapter` present (the /study route) → study mode for that chapter.
  const selectedChapter = chapter ? parseInt(chapter) : null;
  const [currentCardIndex, setCurrentCardIndex] = useState(0);
  const [isFlipped, setIsFlipped] = useState(false);

  const autoPlayAudio = useAppStore((s) => s.autoPlayAudio);
  const { updateCardProgress, cardProgress } = useProgressStore();

  const chapterCards = useMemo(() => {
    if (!selectedChapter) return [];
    return data.vocabulary.filter((v) => v.chapter === selectedChapter);
  }, [selectedChapter]);

  const currentCard = chapterCards[currentCardIndex];

  const handleSelectChapter = useCallback(
    (chapterId) => {
      // From the grid, go to the chapter's card list (browse layer), not
      // straight into the deck.
      navigate(`/flashcards/${chapterId}`);
    },
    [navigate]
  );

  const handleRate = useCallback(
    (rating) => {
      if (currentCard) {
        // Feed the shared mistake ledger BEFORE the store overwrites the
        // previous rating ('hard' = miss; recovery after 'hard' = healing rep).
        reportCardRating(currentCard, rating, cardProgress[currentCard.id]?.rating);
        updateCardProgress(currentCard.id, rating);
      }
      if (currentCardIndex < chapterCards.length - 1) {
        setCurrentCardIndex((prev) => prev + 1);
        setIsFlipped(false);
      } else {
        // Deck finished — return to the chapter's card list.
        navigate(`/flashcards/${selectedChapter}`);
      }
    },
    [currentCard, currentCardIndex, chapterCards.length, updateCardProgress, cardProgress, navigate, selectedChapter]
  );

  const handleSkip = useCallback(() => {
    if (currentCardIndex < chapterCards.length - 1) {
      setCurrentCardIndex((prev) => prev + 1);
      setIsFlipped(false);
    } else {
      navigate(`/flashcards/${selectedChapter}`);
    }
  }, [currentCardIndex, chapterCards.length, navigate, selectedChapter]);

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
    if (currentCardIndex < chapterCards.length - 1) {
      setCurrentCardIndex((prev) => prev + 1);
      setIsFlipped(false);
    }
  }, [currentCardIndex, chapterCards.length]);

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

  // Keyboard shortcuts
  useEffect(() => {
    if (!selectedChapter) return;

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
  }, [selectedChapter, isFlipped, handlePrevious, handleNext, handleFlip, handlePlayAudio, handleLearned]);

  // Chapter selection screen
  if (!selectedChapter) {
    return (
      <div>
        <header className="sticky top-0 z-10 bg-white/80 dark:bg-gray-900/80 backdrop-blur-lg border-b border-gray-100 dark:border-gray-800">
          <div className="max-w-2xl mx-auto px-4 py-4">
            <h1 className="text-xl font-bold text-gray-900 dark:text-white">Flashcards</h1>
            <p className="text-xs text-gray-500 dark:text-gray-400">Choose a chapter to practice</p>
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

  // Study mode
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
              <p className="text-xs text-gray-500 dark:text-gray-400">
                {data.chapters.find((c) => c.id === selectedChapter)?.name}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-sm text-gray-500 dark:text-gray-400">
              {currentCardIndex + 1} / {chapterCards.length}
            </span>
            <button onClick={handleRestart} className="btn-icon" aria-label="Restart">
              <RotateCcw size={18} />
            </button>
          </div>
        </div>
        <div className="h-1 bg-gray-100 dark:bg-gray-800">
          <div
            className="h-full bg-blue-500 transition-all duration-300"
            style={{
              width: `${((currentCardIndex + 1) / chapterCards.length) * 100}%`,
            }}
          />
        </div>
      </header>

      <main className="flex-1 flex flex-col items-center justify-center px-4 py-6">
        {currentCard && (
          <Flashcard
            card={currentCard}
            autoPlayAudio={autoPlayAudio}
            onFlip={setIsFlipped}
          />
        )}
      </main>

      <footer
        className={`px-4 pb-4 pt-4 bg-white dark:bg-gray-900 border-t border-gray-100 dark:border-gray-800 transition-all duration-300 ${
          isFlipped
            ? 'opacity-100 translate-y-0'
            : 'opacity-0 translate-y-4 pointer-events-none'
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
            disabled={currentCardIndex >= chapterCards.length - 1}
            className={`w-10 h-10 rounded-full flex items-center justify-center transition-all duration-200 ${
              currentCardIndex >= chapterCards.length - 1
                ? 'bg-gray-100 dark:bg-gray-800 text-gray-300 dark:text-gray-600 cursor-not-allowed'
                : 'bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-700 active:scale-95'
            }`}
            aria-label="Next card"
          >
            <ChevronRight size={20} />
          </button>
        </div>
        <div className="flex items-center justify-center gap-4 text-[10px] text-gray-400">
          <span className="flex items-center gap-1">
            <kbd className="px-1.5 py-0.5 bg-gray-100 dark:bg-gray-800 rounded text-gray-500 font-mono">
              ←
            </kbd>
            <kbd className="px-1.5 py-0.5 bg-gray-100 dark:bg-gray-800 rounded text-gray-500 font-mono">
              →
            </kbd>
            Navigate
          </span>
          <span className="flex items-center gap-1">
            <kbd className="px-1.5 py-0.5 bg-gray-100 dark:bg-gray-800 rounded text-gray-500 font-mono">
              Space
            </kbd>
            Flip
          </span>
          <span className="flex items-center gap-1">
            <kbd className="px-1.5 py-0.5 bg-gray-100 dark:bg-gray-800 rounded text-gray-500 font-mono">
              Enter
            </kbd>
            Audio
          </span>
          <span className="flex items-center gap-1">
            <kbd className="px-1.5 py-0.5 bg-gray-100 dark:bg-gray-800 rounded text-gray-500 font-mono">
              L
            </kbd>
            Learned
          </span>
        </div>
      </div>
    </div>
  );
}
