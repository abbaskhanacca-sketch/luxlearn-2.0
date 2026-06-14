import { useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useProgressStore } from '../../stores/useProgressStore';

export function MatchingPairs({ exercise, onAnswer }) {
  const [selectedLeft, setSelectedLeft] = useState(null);
  const [selectedRight, setSelectedRight] = useState(null);
  const [matchedIds, setMatchedIds] = useState([]);
  const [wrongPair, setWrongPair] = useState(null);
  const [mistakeCount, setMistakeCount] = useState(0);

  const totalPairs = exercise.pairs.length;

  const tryMatch = useCallback(
    (leftId, rightId) => {
      const isMatch = leftId === rightId;

      if (isMatch) {
        const newMatched = [...matchedIds, leftId];
        setMatchedIds(newMatched);
        setSelectedLeft(null);
        setSelectedRight(null);

        // Check if all matched
        if (newMatched.length === totalPairs) {
          // Record SRS for EVERY matched word (a matched word counts as 'good'),
          // not just one — previously only the first word got credit.
          const { updateCardProgress } = useProgressStore.getState();
          newMatched.forEach((id) => updateCardProgress(id, 'good'));
          setTimeout(() => {
            onAnswer(mistakeCount === 0, `${newMatched.length}/${totalPairs}`, 'All pairs');
          }, 400);
        }
      } else {
        setWrongPair({ left: leftId, right: rightId });
        setMistakeCount((m) => m + 1);
        setTimeout(() => {
          setWrongPair(null);
          setSelectedLeft(null);
          setSelectedRight(null);
        }, 600);
      }
    },
    [matchedIds, totalPairs, mistakeCount, onAnswer]
  );

  const handleLeftSelect = (id) => {
    if (matchedIds.includes(id)) return;
    setSelectedLeft(id);
    if (selectedRight !== null) {
      tryMatch(id, selectedRight);
    }
  };

  const handleRightSelect = (id) => {
    if (matchedIds.includes(id)) return;
    setSelectedRight(id);
    if (selectedLeft !== null) {
      tryMatch(selectedLeft, id);
    }
  };

  return (
    <div className="flex flex-col flex-1">
      <p className="text-sm font-medium text-gray-500 dark:text-gray-400 mb-2">
        {exercise.promptLabel}
      </p>
      <p className="text-lg font-bold text-gray-900 dark:text-white mb-6">
        Tap to match the pairs
      </p>

      <div className="flex gap-4">
        {/* Left column — Luxembourgish */}
        <div className="flex-1 space-y-2">
          {exercise.leftItems.map((item) => {
            const isMatched = matchedIds.includes(item.id);
            const isSelected = selectedLeft === item.id;
            const isWrong = wrongPair?.left === item.id;

            return (
              <AnimatePresence key={item.id}>
                {!isMatched ? (
                  <motion.button
                    onClick={() => handleLeftSelect(item.id)}
                    className={`w-full p-3.5 rounded-xl text-sm font-medium text-center transition-all duration-200 ${
                      isWrong
                        ? 'bg-red-100 dark:bg-red-900/30 border-2 border-red-500 text-red-700 dark:text-red-300'
                        : isSelected
                        ? 'bg-blue-100 dark:bg-blue-900/30 border-2 border-blue-500 text-blue-700 dark:text-blue-300'
                        : 'bg-white dark:bg-gray-800 border-2 border-gray-200 dark:border-gray-700 text-gray-800 dark:text-gray-200 hover:border-blue-300 dark:hover:border-blue-600'
                    }`}
                    animate={isWrong ? { x: [0, -4, 4, -2, 2, 0] } : {}}
                    transition={{ duration: 0.3 }}
                    layout
                  >
                    {item.text}
                  </motion.button>
                ) : (
                  <motion.div
                    initial={{ scale: 1, opacity: 1 }}
                    animate={{ scale: 0.95, opacity: 0.4 }}
                    className="w-full p-3.5 rounded-xl text-sm font-medium text-center bg-green-50 dark:bg-green-900/20 border-2 border-green-300 dark:border-green-700 text-green-600 dark:text-green-400"
                  >
                    {item.text} ✓
                  </motion.div>
                )}
              </AnimatePresence>
            );
          })}
        </div>

        {/* Right column — English */}
        <div className="flex-1 space-y-2">
          {exercise.rightItems.map((item) => {
            const isMatched = matchedIds.includes(item.id);
            const isSelected = selectedRight === item.id;
            const isWrong = wrongPair?.right === item.id;

            return (
              <AnimatePresence key={item.id}>
                {!isMatched ? (
                  <motion.button
                    onClick={() => handleRightSelect(item.id)}
                    className={`w-full p-3.5 rounded-xl text-sm font-medium text-center transition-all duration-200 ${
                      isWrong
                        ? 'bg-red-100 dark:bg-red-900/30 border-2 border-red-500 text-red-700 dark:text-red-300'
                        : isSelected
                        ? 'bg-blue-100 dark:bg-blue-900/30 border-2 border-blue-500 text-blue-700 dark:text-blue-300'
                        : 'bg-white dark:bg-gray-800 border-2 border-gray-200 dark:border-gray-700 text-gray-800 dark:text-gray-200 hover:border-blue-300 dark:hover:border-blue-600'
                    }`}
                    animate={isWrong ? { x: [0, -4, 4, -2, 2, 0] } : {}}
                    transition={{ duration: 0.3 }}
                    layout
                  >
                    {item.text}
                  </motion.button>
                ) : (
                  <motion.div
                    initial={{ scale: 1, opacity: 1 }}
                    animate={{ scale: 0.95, opacity: 0.4 }}
                    className="w-full p-3.5 rounded-xl text-sm font-medium text-center bg-green-50 dark:bg-green-900/20 border-2 border-green-300 dark:border-green-700 text-green-600 dark:text-green-400"
                  >
                    {item.text} ✓
                  </motion.div>
                )}
              </AnimatePresence>
            );
          })}
        </div>
      </div>

      {/* Progress indicator */}
      <p className="text-center text-sm text-gray-400 dark:text-gray-500 mt-4">
        {matchedIds.length}/{totalPairs} matched
      </p>
    </div>
  );
}
