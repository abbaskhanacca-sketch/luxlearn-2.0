import { motion } from 'framer-motion';

/**
 * PageLoader — a friendly, animated full-bleed loading state. Three bouncing
 * brand dots under an optional message. Use as a Suspense fallback or while a
 * page's data is loading.
 *
 * Props:
 *   message    — string under the animation (default "Lueden…", Luxembourgish
 *                for "Loading…").
 *   fullscreen — boolean (default true). Center within min-h-screen; set false
 *                to fill the parent instead.
 *   className  — passthrough to the wrapper.
 */
const DOTS = [0, 1, 2];

export function PageLoader({
  message = 'Lueden…',
  fullscreen = true,
  className = '',
}) {
  const classes = [
    'flex flex-col items-center justify-center gap-5 text-center px-6',
    fullscreen ? 'min-h-screen' : 'h-full w-full py-16',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={classes} role="status" aria-live="polite">
      <div className="flex items-end gap-2" aria-hidden="true">
        {DOTS.map((i) => (
          <motion.span
            key={i}
            className="block w-3.5 h-3.5 rounded-pill bg-primary"
            initial={{ y: 0, opacity: 0.5 }}
            animate={{ y: [0, -12, 0], opacity: [0.5, 1, 0.5] }}
            transition={{
              duration: 0.7,
              repeat: Infinity,
              ease: 'easeInOut',
              delay: i * 0.14,
            }}
          />
        ))}
      </div>
      {message && (
        <p className="text-footnote font-semibold text-content-subtle">{message}</p>
      )}
    </div>
  );
}
