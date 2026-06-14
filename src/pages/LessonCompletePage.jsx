import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Flame, Zap, Target, Star, Trophy, PartyPopper } from 'lucide-react';
import confetti from 'canvas-confetti';
import { useLessonStore } from '../stores/useLessonStore';
import { useProgressStore } from '../stores/useProgressStore';
import { useAchievementChecker } from '../hooks/useAchievementChecker';
import { playSound } from '../utils/soundEffects';
import { useAppStore } from '../stores/useAppStore';
import { Button, Card } from '../components/ui';

const CONFETTI_COLORS = ['#58cc02', '#ffc800', '#1cb0f6', '#ce82ff', '#ff4b4b'];
const STREAK_MILESTONES = [3, 7, 14, 30, 50, 100, 365];

export function LessonCompletePage() {
  const navigate = useNavigate();
  const { xpEarned, getAccuracy, getTimeSpent, isPerfect, reset } = useLessonStore();
  const { streak, todayXp } = useProgressStore();
  const soundEnabled = useAppStore((s) => s.soundEnabled);
  // dailyGoal is a user preference owned by useAppStore (what Settings/Onboarding
  // write and the Home ring reads) — read it here too so the banner/sound match.
  const dailyGoal = useAppStore((s) => s.dailyGoal);

  const [displayXp, setDisplayXp] = useState(0);
  const [newAchievement, setNewAchievement] = useState(null);

  const accuracy = getAccuracy();
  const timeSpent = getTimeSpent();
  const perfect = isPerfect();
  const goalReached = dailyGoal > 0 && todayXp >= dailyGoal;
  const streakMilestone = STREAK_MILESTONES.includes(streak);

  // Check for new achievements
  useAchievementChecker((achievementId) => {
    setNewAchievement(achievementId);
  });

  // XP counting animation
  useEffect(() => {
    const totalXp = xpEarned + (perfect ? 20 : 0);
    const duration = 1500;
    const steps = 30;
    const increment = totalXp / steps;
    let current = 0;
    let step = 0;

    const interval = setInterval(() => {
      step++;
      current = Math.min(Math.round(increment * step), totalXp);
      setDisplayXp(current);
      if (step >= steps) clearInterval(interval);
    }, duration / steps);

    return () => clearInterval(interval);
  }, [xpEarned, perfect]);

  // Confetti and sound on mount — escalating reward feel.
  useEffect(() => {
    if (soundEnabled) {
      // Perfect runs get the full ascending arpeggio; otherwise the level-up cue.
      playSound(perfect ? 'perfect' : 'levelup');
      // Layer secondary reward cues shortly after the primary one.
      if (streakMilestone) setTimeout(() => playSound('streak'), 650);
      else if (goalReached) setTimeout(() => playSound('goal'), 650);
    }

    // Confetti burst
    confetti({
      particleCount: perfect ? 160 : 90,
      spread: perfect ? 110 : 75,
      origin: { y: 0.6 },
      colors: CONFETTI_COLORS,
      disableForReducedMotion: true,
    });

    if (perfect) {
      // Side cannons + a sustained drizzle for perfect runs.
      setTimeout(() => {
        confetti({ particleCount: 60, angle: 60, spread: 60, origin: { x: 0 }, colors: CONFETTI_COLORS, disableForReducedMotion: true });
        confetti({ particleCount: 60, angle: 120, spread: 60, origin: { x: 1 }, colors: CONFETTI_COLORS, disableForReducedMotion: true });
      }, 450);

      const end = Date.now() + 1400;
      const drizzle = () => {
        confetti({ particleCount: 8, startVelocity: 24, spread: 80, gravity: 0.9, ticks: 120, origin: { x: Math.random(), y: -0.05 }, colors: CONFETTI_COLORS, disableForReducedMotion: true });
        if (Date.now() < end) requestAnimationFrame(drizzle);
      };
      requestAnimationFrame(drizzle);
    } else if (streakMilestone) {
      // A streak-flavoured pop (warm tones) for milestone streaks.
      setTimeout(() => {
        confetti({ particleCount: 70, spread: 90, origin: { y: 0.5 }, colors: ['#ff9600', '#ffc800', '#ff4b4b'], disableForReducedMotion: true });
      }, 500);
    }
  }, [perfect, soundEnabled, streakMilestone, goalReached]);

  const formatTime = (seconds) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return m > 0 ? `${m}m ${s}s` : `${s}s`;
  };

  const handleContinue = () => {
    reset();
    navigate('/', { replace: true });
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center px-6 text-center bg-gradient-to-b from-success-soft to-background">
      {/* Hero with a soft glowing halo */}
      <motion.div
        initial={{ scale: 0, rotate: -20 }}
        animate={{ scale: 1, rotate: 0 }}
        transition={{ type: 'spring', duration: 0.7, bounce: 0.55 }}
        className="relative mb-5"
      >
        <motion.span
          aria-hidden="true"
          className="absolute inset-0 -m-6 rounded-full bg-warning/20 blur-2xl"
          animate={{ scale: [1, 1.18, 1], opacity: [0.6, 0.9, 0.6] }}
          transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
        />
        <span className="relative text-7xl drop-shadow-sm" role="img" aria-label={perfect ? 'Trophy' : 'Party popper'}>
          {perfect ? '🏆' : '🎉'}
        </span>
      </motion.div>

      <motion.h1
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.3 }}
        className="text-headline font-extrabold text-content mb-1"
      >
        {perfect ? 'Perfect!' : 'Lesson Complete!'}
      </motion.h1>

      {perfect && (
        <motion.div
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.5, type: 'spring', stiffness: 400, damping: 16 }}
          className="inline-flex items-center gap-1.5 px-3 py-1 mb-5 rounded-pill bg-warning-soft text-warning"
        >
          <Star size={15} className="fill-current" />
          <span className="text-footnote font-extrabold">No mistakes!</span>
          <Star size={15} className="fill-current" />
        </motion.div>
      )}

      {/* Bonus reward banners (streak milestone / daily goal) */}
      <AnimatePresence>
        {(streakMilestone || goalReached) && (
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ delay: 0.6, type: 'spring', stiffness: 380, damping: 18 }}
            className="flex flex-wrap items-center justify-center gap-2 mb-6"
          >
            {streakMilestone && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-pill bg-streak/15 text-streak text-footnote font-extrabold">
                <Flame size={15} className="fill-current" />
                {streak}-day streak!
              </span>
            )}
            {goalReached && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-pill bg-success-soft text-success text-footnote font-extrabold">
                <Target size={15} />
                Daily goal reached!
              </span>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Stats */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.5 }}
        className="grid grid-cols-3 gap-3 mb-8 w-full max-w-sm"
      >
        <Card padding="sm" className="flex flex-col items-center">
          <Zap size={20} className="text-xp mb-1" />
          <p className="text-title font-extrabold text-xp tabular-nums">+{displayXp}</p>
          <p className="text-caption text-content-subtle">XP Earned</p>
        </Card>
        <Card padding="sm" className="flex flex-col items-center">
          <Target size={20} className="text-success mb-1" />
          <p className="text-title font-extrabold text-success tabular-nums">{accuracy}%</p>
          <p className="text-caption text-content-subtle">Accuracy</p>
        </Card>
        <Card padding="sm" className="flex flex-col items-center">
          <Flame size={20} className={streak > 0 ? 'text-streak mb-1' : 'text-content-faint mb-1'} />
          <p className={`text-title font-extrabold tabular-nums ${streak > 0 ? 'text-streak' : 'text-content-faint'}`}>{streak}</p>
          <p className="text-caption text-content-subtle">Day Streak</p>
        </Card>
      </motion.div>

      {/* Time */}
      <motion.p
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 0.7 }}
        className="text-footnote text-content-subtle mb-8"
      >
        Completed in {formatTime(timeSpent)}
      </motion.p>

      {/* Achievement notification */}
      <AnimatePresence>
        {newAchievement && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            className="mb-6 px-4 py-3 rounded-card bg-warning-soft border border-warning flex items-center gap-2"
          >
            <Trophy size={18} className="text-warning" />
            <span className="text-footnote font-extrabold text-warning">
              New achievement unlocked!
            </span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Continue button */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.9 }}
        className="w-full max-w-xs"
      >
        <Button
          variant="primary"
          size="lg"
          fullWidth
          onClick={handleContinue}
          rightIcon={<PartyPopper size={20} />}
        >
          Continue
        </Button>
      </motion.div>
    </div>
  );
}
