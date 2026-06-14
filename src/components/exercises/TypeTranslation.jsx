import { useState, useRef, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Send, Volume2 } from 'lucide-react';
import { checkAnswer } from '../../utils/fuzzyMatch';
import { playPhraseAudio } from '../../utils/audioUtils';

export function TypeTranslation({ exercise, onAnswer }) {
  const [input, setInput] = useState('');
  const [answered, setAnswered] = useState(false);
  const [result, setResult] = useState(null);
  const inputRef = useRef(null);

  useEffect(() => {
    // Auto-focus input on mount
    const timer = setTimeout(() => inputRef.current?.focus(), 100);
    return () => clearTimeout(timer);
  }, []);

  const handleSubmit = (e) => {
    e?.preventDefault();
    if (answered || !input.trim()) return;

    const { isCorrect, isClose } = checkAnswer(input, exercise.correctAnswer);
    setResult({ isCorrect, isClose });
    setAnswered(true);

    // Play audio for Luxembourgish answer
    if (exercise.direction === 'en_to_lb') {
      playPhraseAudio(exercise.correctAnswer);
    }

    setTimeout(() => {
      onAnswer(isCorrect, input.trim(), exercise.correctAnswer);
    }, 800);
  };

  return (
    <div className="flex flex-col flex-1">
      {/* Prompt label */}
      <p className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-2">
        {exercise.promptLabel}
      </p>

      {/* Prompt */}
      <div className="flex items-center gap-3 mb-8">
        <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
          {exercise.prompt}
        </h2>
        {exercise.direction === 'lb_to_en' && (
          <button
            onClick={() => playPhraseAudio(exercise.prompt)}
            className="w-10 h-10 rounded-full bg-blue-50 dark:bg-blue-900/30 flex items-center justify-center text-blue-500 hover:bg-blue-100 dark:hover:bg-blue-900/50 transition-colors"
            aria-label="Play audio"
          >
            <Volume2 size={18} />
          </button>
        )}
      </div>

      {/* Input */}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="relative">
          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={answered}
            placeholder="Type your answer..."
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck="false"
            className={`w-full p-4 pr-14 rounded-2xl border-2 text-base font-medium outline-none transition-all duration-200 bg-white dark:bg-gray-800 ${
              !answered
                ? 'border-gray-200 dark:border-gray-700 focus:border-blue-500 dark:focus:border-blue-400'
                : result?.isCorrect
                ? 'border-green-500 bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-300'
                : 'border-red-500 bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-300'
            } text-gray-800 dark:text-gray-200 placeholder-gray-400 dark:placeholder-gray-500`}
          />
          {!answered && (
            <button
              type="submit"
              disabled={!input.trim()}
              className={`absolute right-2 top-1/2 -translate-y-1/2 w-10 h-10 rounded-xl flex items-center justify-center transition-all duration-200 ${
                input.trim()
                  ? 'bg-blue-500 text-white hover:bg-blue-600'
                  : 'bg-gray-100 dark:bg-gray-700 text-gray-400'
              }`}
            >
              <Send size={18} />
            </button>
          )}
        </div>

        {/* Feedback for close answers */}
        {answered && result?.isClose && result?.isCorrect && (
          <motion.p
            initial={{ opacity: 0, y: -5 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-sm text-amber-600 dark:text-amber-400 font-medium"
          >
            Almost! Pay attention to the spelling.
          </motion.p>
        )}
      </form>
    </div>
  );
}
