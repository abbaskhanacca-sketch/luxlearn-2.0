import { useEffect, useRef } from 'react';
import { useProgressStore } from '../stores/useProgressStore';
import { playSound } from '../utils/soundEffects';
import { useAppStore } from '../stores/useAppStore';

const ACHIEVEMENT_CONDITIONS = {
  first_lesson: (s) => s.totalLessonsCompleted >= 1,
  lessons_5: (s) => s.totalLessonsCompleted >= 5,
  lessons_25: (s) => s.totalLessonsCompleted >= 25,
  streak_3: (s) => s.streak >= 3,
  streak_7: (s) => s.streak >= 7,
  streak_30: (s) => s.streak >= 30,
  streak_100: (s) => s.streak >= 100,
  words_25: (s) => s.totalWordsLearned >= 25,
  words_50: (s) => s.totalWordsLearned >= 50,
  words_100: (s) => s.totalWordsLearned >= 100,
  words_250: (s) => s.totalWordsLearned >= 250,
  perfect_1: (s) => s.perfectLessons >= 1,
  perfect_5: (s) => s.perfectLessons >= 5,
  perfect_10: (s) => s.perfectLessons >= 10,
  xp_500: (s) => s.xp >= 500,
  xp_2000: (s) => s.xp >= 2000,
  xp_5000: (s) => s.xp >= 5000,
};

/**
 * Hook that checks for newly unlocked achievements after state changes.
 * Returns newly unlocked achievement IDs so the UI can show popups.
 */
export function useAchievementChecker(onUnlock) {
  const state = useProgressStore();
  const soundEnabled = useAppStore((s) => s.soundEnabled);
  const prevAchievements = useRef(state.achievements);

  useEffect(() => {
    const currentUnlocked = state.achievements;
    const newlyUnlocked = [];

    for (const [id, condition] of Object.entries(ACHIEVEMENT_CONDITIONS)) {
      if (!currentUnlocked.includes(id) && condition(state)) {
        state.unlockAchievement(id);
        newlyUnlocked.push(id);
      }
    }

    if (newlyUnlocked.length > 0) {
      if (soundEnabled) {
        playSound('achievement');
      }
      if (onUnlock) {
        newlyUnlocked.forEach((id) => onUnlock(id));
      }
    }

    prevAchievements.current = currentUnlocked;
  }, [
    state.xp,
    state.streak,
    state.totalLessonsCompleted,
    state.totalWordsLearned,
    state.perfectLessons,
  ]);
}
