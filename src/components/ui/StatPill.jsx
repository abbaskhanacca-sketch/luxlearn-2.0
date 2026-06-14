import { forwardRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

/**
 * StatPill — the streak / hearts / gems / XP HUD chip: an icon + value in a
 * rounded pill. When `animateOnChange` is true, the value pops (scale spring)
 * each time it changes — rewarding feedback for the core game counters.
 *
 * Props:
 *   icon            — node, usually a lucide icon or emoji (rendered leading).
 *   value           — string | number, the displayed value.
 *   tone            — color theme for icon + value text:
 *                     'streak' | 'heart' | 'gem' | 'xp' | 'success' |
 *                     'warning' | 'danger' | 'info' | 'neutral'  (neutral default)
 *   animateOnChange — boolean (default false). Pop/scale the value on change.
 *   solid           — boolean (default false). Filled tinted background pill
 *                     vs. the default subtle surface-sunken pill.
 *   size            — 'sm' | 'md'  (md default).
 *   label           — optional aria-label (e.g. "5 day streak").
 *
 * Presentational; className passes through to the pill; ref forwards to it.
 */
const TONE = {
  streak: { text: 'text-streak', soft: 'bg-warning-soft' },
  heart: { text: 'text-heart', soft: 'bg-danger-soft' },
  gem: { text: 'text-gem', soft: 'bg-info-soft' },
  xp: { text: 'text-xp', soft: 'bg-warning-soft' },
  success: { text: 'text-success', soft: 'bg-success-soft' },
  warning: { text: 'text-warning', soft: 'bg-warning-soft' },
  danger: { text: 'text-danger', soft: 'bg-danger-soft' },
  info: { text: 'text-info', soft: 'bg-info-soft' },
  neutral: { text: 'text-content-muted', soft: 'bg-surface-sunken' },
};

const SIZE = {
  sm: 'h-7 px-2 gap-1 text-caption',
  md: 'h-8 px-2.5 gap-1.5 text-footnote',
};

export const StatPill = forwardRef(function StatPill(
  {
    icon,
    value,
    tone = 'neutral',
    animateOnChange = false,
    solid = false,
    size = 'md',
    label,
    className = '',
    ...props
  },
  ref
) {
  const t = TONE[tone] || TONE.neutral;
  const classes = [
    'inline-flex items-center font-extrabold rounded-pill select-none',
    SIZE[size] || SIZE.md,
    solid ? `${t.soft} ${t.text}` : `bg-surface-sunken ${t.text}`,
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <span ref={ref} className={classes} aria-label={label} {...props}>
      <span className={`flex items-center ${t.text}`} aria-hidden={label ? 'true' : undefined}>
        {icon}
      </span>
      {animateOnChange ? (
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={String(value)}
            initial={{ scale: 0.4, opacity: 0, y: -4 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.4, opacity: 0, y: 4 }}
            transition={{ type: 'spring', stiffness: 600, damping: 22 }}
            className="tabular-nums leading-none"
          >
            {value}
          </motion.span>
        </AnimatePresence>
      ) : (
        <span className="tabular-nums leading-none">{value}</span>
      )}
    </span>
  );
});
