import { useReducedMotion } from 'framer-motion';

/**
 * TutorAvatar — "Lëtzi", the practice companion: a friendly illustrated lion
 * (a nod to the Roude Léiw) drawn as inline SVG. Lightweight by design (brief:
 * no talking-head video) — personality comes from a small set of expressions:
 *
 *   greeting    — ready to practise (open smile, raised brows)
 *   listening   — attentive (soft smile, slight head tilt)
 *   thinking    — checking your answer (eyes up, "..." )
 *   correcting  — gentle correction (calm, kind face)
 *   encouraging — try again (determined smile)
 *   celebrating — independent recall! (starry eyes, sparkles)
 *   neutral     — formal/exam contexts (straight face, no antics)
 *
 * Subtle idle bob + blink only; both disabled when the user prefers reduced
 * motion. Decorative: aria-hidden by default, callers add text labels.
 */

const MANE = '#E8533F'; // warm Luxembourg-ish red
const FACE = '#FFD8A8';
const SNOUT = '#FFEAD1';
const DARK = '#4A2E1E';
const BLUSH = '#FFB199';

function Eyes({ mood }) {
  if (mood === 'celebrating') {
    // starry eyes
    const star = (cx) => (
      <path
        d={`M ${cx} 38 l 2.2 4.4 4.8 .7 -3.5 3.4 .8 4.8 -4.3 -2.3 -4.3 2.3 .8 -4.8 -3.5 -3.4 4.8 -.7 z`}
        fill={DARK}
      />
    );
    return (
      <g>
        {star(40)}
        {star(72)}
      </g>
    );
  }
  if (mood === 'thinking') {
    return (
      <g fill={DARK}>
        <circle cx="40" cy="42" r="4.5" />
        <circle cx="72" cy="42" r="4.5" />
      </g>
    );
  }
  const cy = 46;
  return (
    <g fill={DARK}>
      <circle cx="40" cy={cy} r="5" className="avatar-blink" />
      <circle cx="72" cy={cy} r="5" className="avatar-blink" />
      {(mood === 'greeting' || mood === 'encouraging') && (
        <g stroke={DARK} strokeWidth="3" strokeLinecap="round" fill="none">
          <path d="M32 34 q8 -6 16 -2" />
          <path d="M64 32 q8 -4 16 2" />
        </g>
      )}
    </g>
  );
}

function Mouth({ mood }) {
  const common = { stroke: DARK, strokeWidth: 3.5, strokeLinecap: 'round', fill: 'none' };
  switch (mood) {
    case 'celebrating':
    case 'greeting':
      return <path d="M44 66 q12 12 24 0" {...common} fill={DARK} stroke="none" />;
    case 'neutral':
      return <path d="M46 70 h20" {...common} />;
    case 'thinking':
      return <path d="M48 70 q8 -4 16 0" {...common} />;
    case 'correcting':
      return <path d="M46 69 q10 6 20 0" {...common} />;
    default: // listening / encouraging
      return <path d="M44 67 q12 9 24 0" {...common} />;
  }
}

export function TutorAvatar({ mood = 'listening', size = 96, className = '', label = null }) {
  const reduceMotion = useReducedMotion();
  const animate = !reduceMotion && mood !== 'neutral';
  const tilt = mood === 'listening' ? -4 : mood === 'thinking' ? 3 : 0;

  return (
    <span
      className={`inline-block ${animate ? 'avatar-idle' : ''} ${className}`}
      style={{ width: size, height: size }}
      role={label ? 'img' : undefined}
      aria-label={label || undefined}
      aria-hidden={label ? undefined : true}
    >
      <svg viewBox="0 0 112 112" width={size} height={size}>
        <g transform={`rotate(${tilt} 56 56)`}>
          {/* mane */}
          <circle cx="56" cy="56" r="50" fill={MANE} />
          {Array.from({ length: 12 }).map((_, i) => {
            const a = (i / 12) * Math.PI * 2;
            return (
              <circle
                key={i}
                cx={56 + Math.cos(a) * 47}
                cy={56 + Math.sin(a) * 47}
                r="9"
                fill={MANE}
              />
            );
          })}
          {/* ears */}
          <circle cx="22" cy="22" r="9" fill={FACE} />
          <circle cx="90" cy="22" r="9" fill={FACE} />
          {/* face */}
          <circle cx="56" cy="56" r="36" fill={FACE} />
          {/* cheeks */}
          <circle cx="32" cy="60" r="6" fill={BLUSH} opacity="0.7" />
          <circle cx="80" cy="60" r="6" fill={BLUSH} opacity="0.7" />
          {/* snout */}
          <ellipse cx="56" cy="64" rx="14" ry="11" fill={SNOUT} />
          <path d="M50 56 q6 -5 12 0 q-3 5 -6 5 q-3 0 -6 -5z" fill={DARK} />
          <Eyes mood={mood} />
          <Mouth mood={mood} />
          {/* thinking dots */}
          {mood === 'thinking' && (
            <g fill={DARK} opacity="0.55">
              <circle cx="92" cy="18" r="3" />
              <circle cx="100" cy="10" r="4" />
            </g>
          )}
          {/* celebration sparkles */}
          {mood === 'celebrating' && (
            <g fill="#FFC400">
              <path d="M14 14 l2.5 5 5 2.5 -5 2.5 -2.5 5 -2.5 -5 -5 -2.5 5 -2.5z" />
              <path d="M96 12 l2 4 4 2 -4 2 -2 4 -2 -4 -4 -2 4 -2z" />
              <path d="M100 86 l2 4 4 2 -4 2 -2 4 -2 -4 -4 -2 4 -2z" />
            </g>
          )}
        </g>
      </svg>
    </span>
  );
}

export default TutorAvatar;
