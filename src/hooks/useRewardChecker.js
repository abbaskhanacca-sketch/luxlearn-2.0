import { useEffect, useRef } from 'react';
import confetti from 'canvas-confetti';
import { useProgressStore } from '../stores/useProgressStore';
import { useAppStore } from '../stores/useAppStore';
import { playSound } from '../utils/soundEffects';

// Streak lengths worth celebrating. Day 1 = "streak started", then the
// habit-forming round numbers (week, fortnight, month, ...). Hitting any of
// these for the FIRST time fires a one-shot streak celebration. Achievements
// already cover 3/7/30/100 as badges; here they double as reward MOMENTS so a
// milestone reached mid-Review isn't silent.
const STREAK_MILESTONES = [1, 3, 7, 14, 30, 60, 100, 365];

// A light confetti puff. canvas-confetti's own disableForReducedMotion honours
// the OS "reduce motion" setting, matching how AchievementToast guards confetti.
function celebrate(colors) {
  confetti({
    particleCount: 36,
    spread: 65,
    startVelocity: 26,
    gravity: 0.9,
    ticks: 110,
    origin: { y: 0.18 },
    colors,
    disableForReducedMotion: true,
  });
}

/**
 * Global reward-moment watcher. Mount once, app-wide (alongside the achievement
 * checker) so daily-goal and streak-milestone celebrations fire wherever the
 * user crosses the threshold — including mid-Review, not just on the
 * lesson-complete screen.
 *
 * Mirrors useAchievementChecker: subscribes to the progress store, compares the
 * previous snapshot to the new one in an effect, and fires exactly once per
 * upward transition.
 */
export function useRewardChecker() {
  const todayXp = useProgressStore((s) => s.todayXp);
  const lastXpDate = useProgressStore((s) => s.lastXpDate);
  // dailyGoal is a user preference owned by useAppStore (Settings/Onboarding
  // write it). Read it from there so this watcher fires at the user's chosen
  // goal, not a stale hardcoded default.
  const dailyGoal = useAppStore((s) => s.dailyGoal);
  const streak = useProgressStore((s) => s.streak);
  const soundEnabled = useAppStore((s) => s.soundEnabled);

  // Seed refs from the FIRST render's values. Because the comparison only runs
  // inside the effect (which reads these refs, then updates them), the very
  // first effect pass sees prev === current for everything and fires nothing.
  // This is the on-mount guard: an already-satisfied goal/streak from a prior
  // session never re-celebrates.
  const prevTodayXp = useRef(todayXp);
  const prevXpDate = useRef(lastXpDate);
  const prevStreak = useRef(streak);

  // --- Daily goal reached ---------------------------------------------------
  useEffect(() => {
    const goalMet = dailyGoal > 0 && todayXp >= dailyGoal;
    const wasMet = dailyGoal > 0 && prevTodayXp.current >= dailyGoal;
    // A day rollover resets todayXp to a smaller number; treat the new day as a
    // clean slate so the next genuine crossing celebrates again.
    const sameDay = prevXpDate.current === lastXpDate;

    if (goalMet && (!wasMet || !sameDay)) {
      if (soundEnabled) playSound('goal');
      celebrate(['#58cc02', '#ffc800', '#ff9600']);
    }

    prevTodayXp.current = todayXp;
    prevXpDate.current = lastXpDate;
  }, [todayXp, lastXpDate, dailyGoal, soundEnabled]);

  // --- Streak milestone -----------------------------------------------------
  useEffect(() => {
    const prev = prevStreak.current;
    // Only react to an upward move (updateStreak only ever increments), and only
    // when the NEW streak value is itself a listed milestone. Comparing to prev
    // means re-mounting at streak 7 won't re-fire — it fires on the transition
    // into 7, never on arriving already at 7.
    if (streak > prev && STREAK_MILESTONES.includes(streak)) {
      if (soundEnabled) playSound('streak');
      celebrate(['#ff9600', '#ffc800', '#ff4b4b']);
    }

    prevStreak.current = streak;
  }, [streak, soundEnabled]);
}
