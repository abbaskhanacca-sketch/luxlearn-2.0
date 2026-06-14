/**
 * Path progression. LESSONS ARE ALL UNLOCKED — by owner preference, any skill or
 * lesson can be practised in any order (you do NOT have to finish Greetings Basics
 * before Basic Phrases, etc.). `isSkillUnlocked`/`isLessonUnlocked` therefore always
 * return true.
 *
 * Completion is STILL tracked (`isLessonCompleted` / `isSkillComplete`) so the UI
 * keeps showing progress, "Active"/done states, checkmarks and progress rings — the
 * only thing removed is the gating/lock.
 *
 * (`getTrack` is retained for grouping skills into foundation / grammar / exam
 * sections on Home.) Used by HomePage and LessonPage so they agree.
 */

// A skill's track, defaulting to "foundation" for legacy/omitted values.
export function getTrack(skill) {
  return skill?.track || 'foundation';
}

export function isLessonCompleted(skillLevels, skillId, lessonId) {
  return !!skillLevels?.[skillId]?.lessonsCompleted?.includes(lessonId);
}

export function isSkillComplete(skillLevels, skill) {
  return (
    !!skill &&
    skill.lessons.length > 0 &&
    skill.lessons.every((l) => isLessonCompleted(skillLevels, skill.id, l.id))
  );
}

// Everything is open: no sequential gating. Signatures kept so callers (HomePage
// lock UI, LessonPage route guard) are unchanged — they just never see a lock.
export function isSkillUnlocked() {
  return true;
}

export function isLessonUnlocked() {
  return true;
}
