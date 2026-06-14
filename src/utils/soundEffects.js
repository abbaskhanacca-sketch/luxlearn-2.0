/**
 * Lightweight UI sound effects synthesized with the Web Audio API.
 * (The previous /sounds/*.mp3 files were 0-byte placeholders, so nothing played.)
 * No binary assets, works offline, and resumes within a user gesture.
 */
let ctx = null;

function getCtx() {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try {
      ctx = new AC();
    } catch {
      return null;
    }
  }
  if (ctx.state === 'suspended') ctx.resume().catch(() => {});
  return ctx;
}

// notes: array of [frequencyHz, startSeconds, durationSeconds]
function playTones(notes, { type = 'sine', gain = 0.18 } = {}) {
  const ac = getCtx();
  if (!ac) return;
  const t0 = ac.currentTime;
  for (const [freq, start, dur] of notes) {
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    osc.connect(g);
    g.connect(ac.destination);
    const s = t0 + start;
    g.gain.setValueAtTime(0, s);
    g.gain.linearRampToValueAtTime(gain, s + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, s + dur);
    osc.start(s);
    osc.stop(s + dur + 0.02);
  }
}

const PATTERNS = {
  correct: () => playTones([[660, 0, 0.12], [880, 0.1, 0.18]]),                       // rising ding
  incorrect: () => playTones([[196, 0, 0.18], [147, 0.12, 0.22]], { type: 'square', gain: 0.1 }), // low buzz
  levelup: () => playTones([[523, 0, 0.12], [659, 0.1, 0.12], [784, 0.2, 0.12], [1046, 0.32, 0.26]]), // C-E-G-C
  achievement: () => playTones([[784, 0, 0.12], [988, 0.12, 0.12], [1318, 0.26, 0.3]]), // chime
  // --- reward moments -------------------------------------------------------
  // streak milestone: bright triplet that climbs like a flame catching
  streak: () => playTones([[587, 0, 0.1], [880, 0.09, 0.1], [1175, 0.2, 0.28]], { type: 'triangle', gain: 0.16 }),
  // daily goal reached: warm two-note "ta-da" resolve
  goal: () => playTones([[784, 0, 0.14], [1046, 0.13, 0.34]], { type: 'triangle', gain: 0.17 }),
  // perfect lesson: full ascending major arpeggio with a sparkly top note
  perfect: () => playTones(
    [[523, 0, 0.1], [659, 0.09, 0.1], [784, 0.18, 0.1], [1046, 0.27, 0.14], [1568, 0.42, 0.32]],
    { gain: 0.16 }
  ),
};

export function playSound(name) {
  const fn = PATTERNS[name];
  if (!fn) return;
  try {
    fn();
  } catch {
    // Ignore audio errors (autoplay policy, unsupported, etc.)
  }
}
