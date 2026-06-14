import { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Trophy, Footprints, Flame, BookOpen, Star } from 'lucide-react';
import confetti from 'canvas-confetti';
import achievements from '../../data/achievements.json';

/**
 * A named achievement-unlocked toast. Mounted globally (AppLayout) so unlocks
 * from ANY screen — including Review — surface, not just lesson completion.
 *
 * Reward feel: spring pop-in with a radiating sparkle burst behind the icon
 * and a small confetti puff. (The unlock SOUND is played by
 * useAchievementChecker, so it is intentionally not duplicated here.)
 */
const ICONS = {
  footprints: Footprints,
  flame: Flame,
  book: BookOpen,
  star: Star,
  trophy: Trophy,
};

// 8 sparkles radiating outward from the icon badge
const RAYS = Array.from({ length: 8 }, (_, i) => (i * 360) / 8);

export function AchievementToast({ achievementId, onDone }) {
  const ach = achievements.find((a) => a.id === achievementId);

  useEffect(() => {
    if (!achievementId) return undefined;
    // Small celebratory confetti puff from just under the top toast.
    confetti({
      particleCount: 40,
      spread: 70,
      startVelocity: 28,
      gravity: 0.9,
      ticks: 120,
      origin: { y: 0.12 },
      colors: ['#ffc800', '#ff9600', '#58cc02', '#1cb0f6'],
      disableForReducedMotion: true,
    });
    const t = setTimeout(onDone, 3800);
    return () => clearTimeout(t);
  }, [achievementId, onDone]);

  const Icon = (ach && ICONS[ach.icon]) || Trophy;

  return (
    <AnimatePresence>
      {ach && (
        <motion.div
          key={ach.id}
          role="status"
          aria-live="polite"
          initial={{ y: -90, opacity: 0, scale: 0.9 }}
          animate={{ y: 0, opacity: 1, scale: 1 }}
          exit={{ y: -90, opacity: 0, scale: 0.9 }}
          transition={{ type: 'spring', damping: 18, stiffness: 280 }}
          className="fixed top-4 left-1/2 -translate-x-1/2 z-[60] flex items-center gap-3 pl-3 pr-5 py-3 rounded-2xl bg-surface-raised border border-warning shadow-pop max-w-[90vw]"
        >
          {/* Icon badge with radiating sparkle burst */}
          <div className="relative w-11 h-11 shrink-0">
            {RAYS.map((deg) => (
              <motion.span
                key={deg}
                aria-hidden="true"
                className="absolute left-1/2 top-1/2 w-1 h-2.5 rounded-full bg-warning"
                style={{ transformOrigin: 'center' }}
                initial={{ scale: 0, x: '-50%', y: '-50%', rotate: deg, opacity: 0 }}
                animate={{
                  scale: [0, 1, 0],
                  x: `calc(-50% + ${Math.cos((deg * Math.PI) / 180) * 26}px)`,
                  y: `calc(-50% + ${Math.sin((deg * Math.PI) / 180) * 26}px)`,
                  opacity: [0, 1, 0],
                }}
                transition={{ duration: 0.7, delay: 0.12, ease: 'easeOut' }}
              />
            ))}
            <motion.span
              className="relative w-11 h-11 rounded-2xl bg-warning-soft flex items-center justify-center"
              initial={{ rotate: -18, scale: 0.6 }}
              animate={{ rotate: [-18, 8, 0], scale: 1 }}
              transition={{ type: 'spring', stiffness: 380, damping: 12, delay: 0.05 }}
            >
              <Icon size={22} className="text-warning" />
            </motion.span>
          </div>

          <div className="min-w-0">
            <div className="text-overline uppercase tracking-wide text-warning font-extrabold">
              Achievement unlocked
            </div>
            <div className="font-extrabold text-content truncate">{ach.name}</div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
