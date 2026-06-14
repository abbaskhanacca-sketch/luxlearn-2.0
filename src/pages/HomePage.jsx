import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Settings,
  Flame,
  Heart,
  Gem,
  BookOpen,
  CheckCircle2,
  Clock,
  Lock,
  ChevronRight,
  Check,
  Crown,
  Play,
  Sparkles,
  Lightbulb,
  Star,
  GraduationCap,
  Timer,
  Target,
  Music,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { useProgressStore } from '../stores/useProgressStore';
import { useAppStore } from '../stores/useAppStore';
import { ai } from '../utils/aiApi';
import curriculum from '../data/curriculum.json';
import {
  isSkillUnlocked,
  isLessonUnlocked,
  isSkillComplete,
} from '../utils/progression';
import { Card, IconButton, StatPill, Button } from '../components/ui';
import { TutorAvatar } from '../components/avatar/TutorAvatar';

const SKILL_ICONS = {
  wave: '👋',
  globe: '🌍',
  hash: '🔢',
  calendar: '📅',
  cloud: '🌤️',
  car: '🚗',
  gamepad: '🎮',
  utensils: '🍽️',
  people: '👨‍👩‍👧',
  speech: '💬',
  shop: '🛒',
  clock: '⏰',
  briefcase: '💼',
  bus: '🚌',
  music: '🎵',
  coffee: '☕',
  lightbulb: '💡',
};

// Track display metadata for the grouped learning path. Foundation is the
// default (vocab) chain; grammar + exam are independent unlocked-from-start
// tracks, so we surface them under their own headers.
const TRACK_META = {
  foundation: { label: 'Foundation', hint: 'Build your core vocabulary' },
  grammar: { label: 'Grammar Essentials', hint: 'Rules that make sentences correct' },
  exam: { label: 'Exam Topics', hint: 'Sproochentest speaking themes' },
};
const TRACK_ORDER = ['foundation', 'grammar', 'exam'];

// Geometry for the progress ring (r=26 → circumference ≈ 163.36).
const RING_R = 26;
const RING_C = 2 * Math.PI * RING_R;

/**
 * ProgressRing — SVG ring that animates its fill on mount (transform/opacity-
 * safe via animating strokeDashoffset; honors reduced-motion through the
 * app-wide MotionConfig). `color` is the skill's brand color from curriculum.
 */
function ProgressRing({ percent, color, size = 64, children, dim = false }) {
  const offset = RING_C - (Math.min(percent, 100) / 100) * RING_C;
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox="0 0 64 64" className="-rotate-90">
        <circle
          cx="32"
          cy="32"
          r={RING_R}
          fill="none"
          strokeWidth="6"
          className="text-surface-sunken"
          stroke="currentColor"
        />
        <motion.circle
          cx="32"
          cy="32"
          r={RING_R}
          fill="none"
          stroke={color}
          strokeWidth="6"
          strokeLinecap="round"
          strokeDasharray={RING_C}
          initial={{ strokeDashoffset: RING_C }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 0.9, ease: 'easeOut', delay: 0.15 }}
          opacity={dim ? 0.5 : 1}
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center">
        {children}
      </span>
    </div>
  );
}

export function HomePage() {
  const navigate = useNavigate();
  const {
    xp,
    todayXp,
    streak,
    gems,
    hearts,
    skillLevels,
    cardProgress,
    checkHeartRefill,
    refreshDaily,
  } = useProgressStore();
  const { dailyGoal } = useAppStore();
  const [expandedSkill, setExpandedSkill] = useState(null);
  const [weakSpots, setWeakSpots] = useState(null); // null = loading/offline
  const [fixDue, setFixDue] = useState(0);          // mistakes due for review

  // On open: refill hearts if the timer elapsed, and roll the daily-goal ring
  // over to today (so it doesn't show yesterday's stale "Goal reached!").
  useEffect(() => {
    checkHeartRefill();
    refreshDaily();
  }, [checkHeartRefill, refreshDaily]);

  // Weak Spots summary + Fix-My-Mistakes due count (backend SQLite).
  // Best-effort: if the engine is offline the card simply doesn't render.
  useEffect(() => {
    let alive = true;
    ai.weakSpots(3).then((d) => { if (alive) setWeakSpots(d); });
    ai.fixDue().then((d) => { if (alive) setFixDue(d.count); });
    return () => { alive = false; };
  }, []);

  const dailyProgress = Math.min((todayXp / dailyGoal) * 100, 100);
  const goalReached = dailyProgress >= 100;

  const getSkillProgress = (skill) => {
    const completedLessons = skillLevels[skill.id]?.lessonsCompleted || [];
    return {
      completed: completedLessons.length,
      total: skill.lessons.length,
      percent:
        skill.lessons.length > 0
          ? Math.round((completedLessons.length / skill.lessons.length) * 100)
          : 0,
    };
  };

  const getSkillVocabStats = (skill) => {
    // Grammar/exam lessons carry no vocabIds — guard so the flatMap and counts
    // stay numeric and these skills don't crash the SRS stat row.
    const vocabIds = skill.lessons.flatMap((l) => l.vocabIds || []);
    let mastered = 0;
    let learning = 0;
    let newCount = 0;
    vocabIds.forEach((id) => {
      const cp = cardProgress[id];
      if (!cp) newCount++;
      else if (cp.mastered) mastered++;
      else learning++;
    });
    return { mastered, learning, newCount, total: vocabIds.length };
  };

  // Compute the single "next up" lesson for the hero CTA: the first unlocked,
  // not-yet-completed lesson walking the path top-to-bottom. Falls back to the
  // last lesson if everything is done (all-clear celebration state).
  const nextUp = useMemo(() => {
    for (let s = 0; s < curriculum.skills.length; s++) {
      const skill = curriculum.skills[s];
      if (!isSkillUnlocked(curriculum, skillLevels, s)) continue;
      const completed = skillLevels[skill.id]?.lessonsCompleted || [];
      for (let l = 0; l < skill.lessons.length; l++) {
        const lesson = skill.lessons[l];
        if (
          !completed.includes(lesson.id) &&
          isLessonUnlocked(curriculum, skillLevels, s, l)
        ) {
          return {
            skill,
            skillIndex: s,
            lessonIndex: l,
            lessonNumber: l + 1,
            done: false,
          };
        }
      }
    }
    return { allDone: true };
  }, [skillLevels]);

  // Group skills by `track` for the path UI while preserving each skill's TRUE
  // index into curriculum.skills (progression locking is index-based, so the
  // index must stay stable regardless of display grouping). Tracks render in a
  // fixed order; "foundation" covers the default (track omitted) vocab chain.
  const trackGroups = useMemo(() => {
    const buckets = {};
    curriculum.skills.forEach((skill, skillIndex) => {
      const track = skill.track || 'foundation';
      (buckets[track] ||= []).push({ skill, skillIndex });
    });
    return TRACK_ORDER.filter((t) => buckets[t]?.length).map((track) => ({
      track,
      meta: TRACK_META[track],
      items: buckets[track],
    }));
  }, []);

  const handleContinue = () => {
    if (nextUp.allDone) {
      navigate('/review');
    } else {
      navigate(`/lesson/${nextUp.skill.id}/${nextUp.lessonIndex}`);
    }
  };

  return (
    <div>
      {/* ---- Frosted sticky header + HUD --------------------------------- */}
      <header
        className="frosted sticky top-0 z-20"
        style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}
      >
        <div className="max-w-2xl mx-auto px-4 py-3">
          <div className="flex items-center gap-3 min-h-header">
            <div className="flex items-center gap-2 flex-1 min-w-0">
              <span className="text-2xl" aria-hidden="true">
                🦁
              </span>
              <h1 className="text-title font-extrabold text-content truncate">
                LuxLearn
              </h1>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <StatPill
                tone="streak"
                icon={<Flame size={16} className={streak > 0 ? 'fill-streak' : ''} />}
                value={streak}
                animateOnChange
                label={`${streak} day streak`}
              />
              <StatPill
                tone="heart"
                icon={<Heart size={16} className={hearts > 0 ? 'fill-heart' : ''} />}
                value={hearts}
                animateOnChange
                label={`${hearts} hearts`}
              />
              <StatPill
                tone="gem"
                icon={<Gem size={16} />}
                value={gems}
                animateOnChange
                label={`${gems} gems`}
              />
              <IconButton
                label="Settings"
                variant="ghost"
                onClick={() => navigate('/settings')}
              >
                <Settings size={18} />
              </IconButton>
            </div>
          </div>

          {/* Daily goal progress row */}
          <div className="flex items-center gap-3 pb-1">
            <div className="flex-1 h-3 bg-surface-sunken rounded-pill overflow-hidden">
              <motion.div
                className="h-full bg-primary rounded-pill"
                initial={{ width: 0 }}
                animate={{ width: `${dailyProgress}%` }}
                transition={{ duration: 0.6, ease: 'easeOut' }}
              />
            </div>
            <span className="text-footnote font-bold text-content-muted whitespace-nowrap tabular-nums">
              {todayXp}/{dailyGoal} XP
            </span>
          </div>
        </div>
      </header>

      {/* ---- Content ----------------------------------------------------- */}
      <main className="max-w-2xl mx-auto px-4 py-6">
        {/* Hero: Continue / Next-lesson CTA */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: 'easeOut' }}
          className="mb-6"
        >
          <Card
            elevated
            padding="lg"
            className="relative overflow-hidden bg-secondary border-secondary-press"
          >
            {/* soft glow accents (transform/opacity only) */}
            <div
              className="pointer-events-none absolute -right-10 -top-12 h-40 w-40 rounded-full bg-white/15 blur-2xl"
              aria-hidden="true"
            />
            <div
              className="pointer-events-none absolute -left-8 -bottom-12 h-32 w-32 rounded-full bg-white/10 blur-2xl"
              aria-hidden="true"
            />
            <div className="relative flex items-center gap-4">
              <div className="flex-1 min-w-0">
                {nextUp.allDone ? (
                  <>
                    <p className="flex items-center gap-1.5 text-overline font-extrabold uppercase tracking-wide text-on-secondary/80">
                      <Sparkles size={13} /> All caught up
                    </p>
                    <h2 className="text-subtitle font-extrabold text-on-secondary mt-1 truncate">
                      You finished the path!
                    </h2>
                    <p className="text-footnote text-on-secondary/80 mt-0.5">
                      Keep your words sharp with a review.
                    </p>
                  </>
                ) : (
                  <>
                    <p className="flex items-center gap-1.5 text-overline font-extrabold uppercase tracking-wide text-on-secondary/80">
                      <Play size={13} /> Continue learning
                    </p>
                    <h2 className="text-subtitle font-extrabold text-on-secondary mt-1 truncate">
                      {nextUp.skill.name}
                    </h2>
                    <p className="text-footnote text-on-secondary/80 mt-0.5">
                      Lesson {nextUp.lessonNumber}
                      {nextUp.skill.lessons[nextUp.lessonIndex].vocabIds
                        ? ` · ${nextUp.skill.lessons[nextUp.lessonIndex].vocabIds.length} words`
                        : ''}
                    </p>
                  </>
                )}
              </div>
              <span
                className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-white/15 text-3xl"
                aria-hidden="true"
              >
                {nextUp.allDone
                  ? '🎉'
                  : SKILL_ICONS[nextUp.skill.icon] || '📚'}
              </span>
            </div>

            <div className="relative mt-4">
              <Button
                variant="primary"
                size="lg"
                fullWidth
                onClick={handleContinue}
                rightIcon={<ChevronRight size={20} />}
                className="shadow-pop"
              >
                {nextUp.allDone ? 'Review words' : 'Start lesson'}
              </Button>
            </div>

            {goalReached && (
              <motion.div
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ type: 'spring', stiffness: 500, damping: 20 }}
                className="relative mt-3 flex items-center justify-center gap-1.5 rounded-pill bg-white/15 py-1.5 text-footnote font-bold text-on-secondary"
              >
                <CheckCircle2 size={15} /> Daily goal reached — nice!
              </motion.div>
            )}
          </Card>
        </motion.div>

        {/* Exam practice — distinct accent (purple) "exam" identity, set apart
            from green lessons / blue continue. Routes to /exam (ExamPage). */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.08, ease: 'easeOut' }}
          className="mb-6"
        >
          <Card
            as={motion.button}
            interactive
            padding="lg"
            onClick={() => navigate('/exam')}
            whileTap={{ scale: 0.985 }}
            className="w-full text-left min-h-11"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--color-accent) 8%, var(--color-surface))',
              borderColor: 'color-mix(in srgb, var(--color-accent) 35%, var(--color-border))',
            }}
            aria-label="Take a mock exam — timed Sproochentest practice"
          >
            <div className="flex items-center gap-4">
              <span
                className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-accent text-on-accent shadow-soft"
                aria-hidden="true"
              >
                <GraduationCap size={26} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1.5 text-overline font-extrabold uppercase tracking-wide text-accent">
                  <Timer size={13} /> Exam practice
                </p>
                <h2 className="mt-1 truncate text-subtitle font-extrabold text-content">
                  Take a mock exam
                </h2>
                <p className="mt-0.5 text-footnote text-content-muted">
                  A timed Sproochentest mock to practise under real conditions.
                </p>
              </div>
              <ChevronRight
                size={22}
                className="shrink-0 text-accent"
                aria-hidden="true"
              />
            </div>
          </Card>
        </motion.div>

        {/* Weak spots — exam-impact-ranked mistake tracker. Renders only when the
            engine reports at least one active weak spot (new users see nothing). */}
        {weakSpots && weakSpots.count > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay: 0.1, ease: 'easeOut' }}
            className="mb-6"
          >
            <Card
              as={motion.button}
              interactive
              padding="lg"
              onClick={() => navigate(fixDue > 0 ? '/fix-mistakes' : '/weak-spots')}
              whileTap={{ scale: 0.985 }}
              className="w-full text-left min-h-11"
              style={{
                backgroundColor: 'color-mix(in srgb, var(--color-danger) 8%, var(--color-surface))',
                borderColor: 'color-mix(in srgb, var(--color-danger) 35%, var(--color-border))',
              }}
              aria-label={
                fixDue > 0
                  ? `Fix my mistakes — ${fixDue} due for review`
                  : `Your weak spots — ${weakSpots.count} to work on`
              }
            >
              <div className="flex items-center gap-4">
                {fixDue > 0 ? (
                  <TutorAvatar mood="encouraging" size={56} className="shrink-0" />
                ) : (
                  <span
                    className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-danger text-on-danger shadow-soft"
                    aria-hidden="true"
                  >
                    <Target size={26} />
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1.5 text-overline font-extrabold uppercase tracking-wide text-danger">
                    <Target size={13} /> {fixDue > 0 ? 'Fix my mistakes' : 'Weak spots'}
                  </p>
                  <h2 className="mt-1 truncate text-subtitle font-extrabold text-content">
                    {fixDue > 0
                      ? `${fixDue} mistake${fixDue === 1 ? '' : 's'} ready to review`
                      : weakSpots.count === 1
                        ? '1 thing to work on'
                        : `${weakSpots.count} things to work on`}
                  </h2>
                  <p className="mt-0.5 truncate text-footnote text-content-muted">
                    {fixDue > 0
                      ? 'A quick 5-minute review — Lëtzi remembers what tripped you up'
                      : `Top: ${weakSpots.items[0]?.label}`}
                  </p>
                </div>
                <ChevronRight size={22} className="shrink-0 text-danger" aria-hidden="true" />
              </div>
            </Card>
            {fixDue > 0 && (
              <button
                type="button"
                onClick={() => navigate('/weak-spots')}
                className="mt-1.5 h-11 w-full text-center text-caption font-bold text-content-subtle"
              >
                See all weak spots
              </button>
            )}
          </motion.div>
        )}

        {/* Singing cards — words that stick through short songs */}
        <div className="mb-6">
          <Card
            as={motion.button}
            interactive
            padding="lg"
            onClick={() => navigate('/sing')}
            whileTap={{ scale: 0.985 }}
            className="w-full text-left min-h-11"
            aria-label="Singing cards — learn words with short songs"
          >
            <div className="flex items-center gap-4">
              <span
                className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-accent text-white shadow-soft"
                aria-hidden="true"
              >
                <Music size={26} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1.5 text-overline font-extrabold uppercase tracking-wide text-accent">
                  <Music size={13} /> Singing cards
                </p>
                <h2 className="mt-1 truncate text-subtitle font-extrabold text-content">
                  Words that stick — with songs
                </h2>
                <p className="mt-0.5 truncate text-footnote text-content-muted">
                  Daily-routine words · hear it, sing it, say it yourself
                </p>
              </div>
              <ChevronRight size={22} className="shrink-0 text-accent" aria-hidden="true" />
            </div>
          </Card>
        </div>

        {/* Total XP strip */}
        <div className="mb-6 flex items-center gap-3">
          <Card padding="sm" className="flex-1 flex items-center gap-3">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-warning-soft text-xp">
              <Star size={18} className="fill-xp" />
            </span>
            <div className="min-w-0">
              <p className="text-caption font-bold uppercase tracking-wide text-content-subtle">
                Total XP
              </p>
              <p className="text-subtitle font-extrabold text-content tabular-nums leading-tight">
                {xp.toLocaleString()}
              </p>
            </div>
          </Card>
        </div>

        {/* ---- Learning path ------------------------------------------- */}
        <h2 className="mb-4 flex items-center gap-2 text-callout font-extrabold text-content">
          <BookOpen size={18} className="text-primary" /> Learning path
        </h2>

        <div className="space-y-8">
          {trackGroups.map((group) => (
            <section key={group.track}>
              {/* Track header — makes the new grammar/exam tracks visually
                  distinct from the foundation vocab chain. */}
              <div className="mb-3 flex items-center gap-2">
                <span
                  className="h-5 w-1 shrink-0 rounded-pill"
                  style={{
                    backgroundColor:
                      group.track === 'foundation'
                        ? 'var(--color-primary)'
                        : group.track === 'grammar'
                        ? 'var(--color-accent)'
                        : 'var(--color-secondary)',
                  }}
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <h3 className="text-callout font-extrabold text-content">
                    {group.meta.label}
                  </h3>
                  <p className="text-caption text-content-subtle">
                    {group.meta.hint}
                  </p>
                </div>
                <span className="ml-auto shrink-0 rounded-pill bg-surface-sunken px-2 py-0.5 text-caption font-bold tabular-nums text-content-muted">
                  {group.items.length}
                </span>
              </div>

              <div className="space-y-3">
                {group.items.map(({ skill, skillIndex }) => {
            const progress = getSkillProgress(skill);
            const vocabStats = getSkillVocabStats(skill);
            const isExpanded = expandedSkill === skill.id;
            const completedLessons =
              skillLevels[skill.id]?.lessonsCompleted || [];
            const skillUnlocked = isSkillUnlocked(
              curriculum,
              skillLevels,
              skillIndex
            );
            const skillDone = isSkillComplete(skillLevels, skill);
            const isActiveSkill =
              !nextUp.allDone && nextUp.skillIndex === skillIndex;

            // state ring: locked → neutral, else skill color
            const ringColor = skillUnlocked ? skill.color : 'var(--color-border-strong)';

            return (
              <motion.div
                key={skill.id}
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{
                  duration: 0.35,
                  delay: Math.min(skillIndex * 0.04, 0.4),
                  ease: 'easeOut',
                }}
              >
                <Card
                  as={motion.button}
                  interactive={skillUnlocked}
                  padding="md"
                  onClick={() =>
                    setExpandedSkill(isExpanded ? null : skill.id)
                  }
                  whileTap={skillUnlocked ? { scale: 0.985 } : undefined}
                  className={[
                    'w-full text-left',
                    !skillUnlocked ? 'opacity-70' : '',
                    isActiveSkill
                      ? 'ring-2 ring-secondary ring-offset-2 ring-offset-background'
                      : '',
                  ]
                    .filter(Boolean)
                    .join(' ')}
                  aria-expanded={isExpanded}
                >
                  <div className="flex items-center gap-4">
                    {/* Node: progress ring + emoji / lock / crown */}
                    <div className="relative shrink-0">
                      <ProgressRing
                        percent={progress.percent}
                        color={ringColor}
                        dim={!skillUnlocked}
                      >
                        <span
                          className="text-2xl"
                          aria-hidden="true"
                          style={{ opacity: skillUnlocked ? 1 : 0.45 }}
                        >
                          {SKILL_ICONS[skill.icon] || '📚'}
                        </span>
                      </ProgressRing>

                      {!skillUnlocked && (
                        <span className="absolute inset-0 grid place-items-center rounded-full bg-surface/70">
                          <Lock size={18} className="text-content-faint" />
                        </span>
                      )}

                      {skillDone && (
                        <motion.span
                          initial={{ scale: 0, rotate: -30 }}
                          animate={{ scale: 1, rotate: 0 }}
                          transition={{
                            type: 'spring',
                            stiffness: 500,
                            damping: 14,
                            delay: 0.2,
                          }}
                          className="absolute -right-1 -top-1 grid h-6 w-6 place-items-center rounded-full bg-warning text-on-warning shadow-soft"
                        >
                          <Crown size={13} className="fill-on-warning" />
                        </motion.span>
                      )}
                    </div>

                    {/* Info */}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <h3 className="truncate font-extrabold text-content">
                          {skill.name}
                        </h3>
                        {isActiveSkill && (
                          <span className="shrink-0 rounded-pill bg-secondary-soft px-2 py-0.5 text-caption font-bold text-secondary">
                            Active
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 truncate text-footnote text-content-muted">
                        {skill.description}
                      </p>
                      <div className="mt-2 flex items-center gap-3 text-caption font-bold">
                        <span className="flex items-center gap-1 text-success">
                          <CheckCircle2 size={12} /> {vocabStats.mastered}
                        </span>
                        <span className="flex items-center gap-1 text-streak">
                          <Clock size={12} /> {vocabStats.learning}
                        </span>
                        <span className="flex items-center gap-1 text-info">
                          <BookOpen size={12} /> {vocabStats.newCount}
                        </span>
                        <span className="ml-auto text-content-subtle tabular-nums">
                          {progress.completed}/{progress.total}
                        </span>
                      </div>
                    </div>

                    {/* Expand chevron */}
                    <motion.div
                      animate={{ rotate: isExpanded ? 90 : 0 }}
                      transition={{ duration: 0.2 }}
                      className="shrink-0"
                    >
                      <ChevronRight size={20} className="text-content-faint" />
                    </motion.div>
                  </div>
                </Card>

                {/* Expanded lesson list */}
                <AnimatePresence initial={false}>
                  {isExpanded && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.22, ease: 'easeOut' }}
                      className="overflow-hidden"
                    >
                      <div className="ml-6 mt-2 space-y-1.5 border-l-2 border-border pl-4 pb-1">
                        {/* Grammar Tips */}
                        {skill.tips && (
                          <button
                            onClick={() => navigate(`/tips/${skill.id}`)}
                            className="flex w-full items-center gap-2 rounded-md bg-accent/10 px-4 py-2.5 text-left text-footnote font-bold text-accent transition-colors hover:bg-accent/20"
                          >
                            <Lightbulb size={16} /> Grammar tips
                          </button>
                        )}

                        {/* Lessons */}
                        {skill.lessons.map((lesson, lessonIndex) => {
                          const isCompleted = completedLessons.includes(
                            lesson.id
                          );
                          const unlocked = isLessonUnlocked(
                            curriculum,
                            skillLevels,
                            skillIndex,
                            lessonIndex
                          );
                          const isNextLesson =
                            isActiveSkill &&
                            nextUp.lessonIndex === lessonIndex;

                          return (
                            <button
                              key={lesson.id}
                              onClick={() =>
                                unlocked &&
                                navigate(
                                  `/lesson/${skill.id}/${lessonIndex}`
                                )
                              }
                              disabled={!unlocked}
                              aria-disabled={!unlocked}
                              className={[
                                'flex w-full items-center gap-3 rounded-md px-4 py-3 text-left transition-all duration-200',
                                !unlocked
                                  ? 'cursor-not-allowed bg-surface-sunken opacity-60'
                                  : isCompleted
                                  ? 'bg-success-soft hover:brightness-95'
                                  : isNextLesson
                                  ? 'bg-secondary-soft ring-1 ring-inset ring-secondary hover:brightness-95'
                                  : 'bg-surface-sunken hover:brightness-95',
                              ].join(' ')}
                            >
                              <span
                                className={[
                                  'grid h-8 w-8 shrink-0 place-items-center rounded-full text-footnote font-extrabold',
                                  isCompleted
                                    ? 'bg-success text-on-success'
                                    : isNextLesson
                                    ? 'bg-secondary text-on-secondary'
                                    : unlocked
                                    ? 'bg-surface-raised text-content-muted'
                                    : 'bg-surface-raised text-content-faint',
                                ].join(' ')}
                              >
                                {isCompleted ? (
                                  <Check size={16} strokeWidth={3} />
                                ) : unlocked ? (
                                  lessonIndex + 1
                                ) : (
                                  <Lock size={14} />
                                )}
                              </span>
                              <div className="min-w-0 flex-1">
                                <span className="block text-footnote font-bold text-content">
                                  Lesson {lessonIndex + 1}
                                </span>
                                <span className="block text-caption text-content-muted">
                                  {!unlocked
                                    ? 'Complete the previous lesson to unlock'
                                    : lesson.kind === 'grammar'
                                    ? 'Grammar module'
                                    : lesson.kind === 'exam_topic'
                                    ? 'Exam topic'
                                    : `${(lesson.vocabIds || []).length} words`}
                                </span>
                              </div>
                              {isNextLesson && (
                                <span className="shrink-0 rounded-pill bg-secondary px-2 py-0.5 text-caption font-bold text-on-secondary">
                                  Next
                                </span>
                              )}
                              {unlocked && !isNextLesson && (
                                <ChevronRight
                                  size={16}
                                  className="shrink-0 text-content-faint"
                                />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            );
                })}
              </div>
            </section>
          ))}
        </div>
      </main>
    </div>
  );
}
