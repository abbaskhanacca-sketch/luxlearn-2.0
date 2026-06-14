/**
 * Levenshtein distance between two strings
 */
export function levenshtein(a, b) {
  const matrix = [];

  for (let i = 0; i <= b.length; i++) {
    matrix[i] = [i];
  }
  for (let j = 0; j <= a.length; j++) {
    matrix[0][j] = j;
  }

  for (let i = 1; i <= b.length; i++) {
    for (let j = 1; j <= a.length; j++) {
      if (b[i - 1] === a[j - 1]) {
        matrix[i][j] = matrix[i - 1][j - 1];
      } else {
        matrix[i][j] = Math.min(
          matrix[i - 1][j - 1] + 1, // substitution
          matrix[i][j - 1] + 1,     // insertion
          matrix[i - 1][j] + 1      // deletion
        );
      }
    }
  }

  return matrix[b.length][a.length];
}

/**
 * Normalize an answer for forgiving comparison: lowercase, drop fill-in
 * placeholders (…/...), strip surrounding punctuation, collapse whitespace.
 */
export function normalizeAnswer(s) {
  return (s || '')
    .toLowerCase()
    .replace(/\.\.\.|…/g, ' ')          // fill-in placeholders are not graded
    .replace(/[.,!?;:"“”'’()]/g, ' ')   // ignore punctuation differences
    .replace(/\s+/g, ' ')
    .trim();
}

function scoreOne(user, expected) {
  if (!expected) return { isCorrect: false, isClose: false, distance: Infinity };
  if (user === expected) return { isCorrect: true, isClose: false, distance: 0 };
  const distance = levenshtein(user, expected);
  const maxLen = Math.max(user.length, expected.length);
  const threshold = maxLen <= 5 ? 1 : 2;
  return distance <= threshold
    ? { isCorrect: true, isClose: true, distance }
    : { isCorrect: false, isClose: distance <= threshold + 1, distance };
}

/**
 * Check if an answer is close enough to the correct answer.
 * Accepts any of several "A / B" alternatives. Returns { isCorrect, isClose, distance }.
 */
export function checkAnswer(userAnswer, correctAnswer) {
  const user = normalizeAnswer(userAnswer);
  const raw = String(correctAnswer);

  // Build acceptable variants. A "/" can be a full alternative ("Boma / Oma")
  // or inline ("Hien / Hatt ass al."): keep-left and keep-right cover both.
  const candidates = new Set([raw]);
  if (raw.includes('/')) {
    candidates.add(raw.replace(/(\S+)\s*\/\s*(\S+)/, '$1')); // keep the left word
    candidates.add(raw.replace(/(\S+)\s*\/\s*(\S+)/, '$2')); // keep the right word
    raw.split('/').forEach((s) => candidates.add(s));        // whole alternatives
  }
  const alternatives = [...candidates].map(normalizeAnswer).filter(Boolean);
  if (alternatives.length === 0) alternatives.push(normalizeAnswer(raw));

  let best = { isCorrect: false, isClose: false, distance: Infinity };
  for (const expected of alternatives) {
    const res = scoreOne(user, expected);
    if (res.isCorrect) return res;
    if (res.distance < best.distance) best = res;
  }
  return best;
}
