import { useNavigate } from 'react-router-dom';
import {
  Settings,
  Flame,
  Trophy,
  BookOpen,
  Target,
  Calendar,
  Star,
  Zap,
  Gem,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { useProgressStore } from '../stores/useProgressStore';
import { useAppStore } from '../stores/useAppStore';
import achievements from '../data/achievements.json';
import { Card, IconButton, ScreenHeader, StatPill } from '../components/ui';

export function ProfilePage() {
  const navigate = useNavigate();
  const {
    xp,
    streak,
    gems,
    totalLessonsCompleted,
    totalWordsLearned,
    perfectLessons,
    achievements: unlockedIds,
    activeDays,
  } = useProgressStore();
  const { dailyGoal } = useAppStore();

  // Generate calendar data for current month
  const now = new Date();
  const currentMonth = now.getMonth();
  const currentYear = now.getFullYear();
  const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
  const firstDayOfWeek = new Date(currentYear, currentMonth, 1).getDay();

  const calendarDays = [];
  for (let i = 0; i < firstDayOfWeek; i++) {
    calendarDays.push(null); // empty slots before month starts
  }
  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    calendarDays.push({
      day: d,
      isActive: activeDays.includes(dateStr),
      isToday: d === now.getDate(),
    });
  }

  const stats = [
    { icon: Zap, label: 'Total XP', value: xp.toLocaleString(), tone: 'xp', soft: 'bg-warning-soft', color: 'text-xp' },
    { icon: Flame, label: 'Day Streak', value: streak, tone: 'streak', soft: 'bg-warning-soft', color: 'text-streak' },
    { icon: BookOpen, label: 'Words Learned', value: totalWordsLearned, tone: 'success', soft: 'bg-success-soft', color: 'text-success' },
    { icon: Trophy, label: 'Lessons Done', value: totalLessonsCompleted, tone: 'info', soft: 'bg-info-soft', color: 'text-accent' },
    { icon: Star, label: 'Perfect Lessons', value: perfectLessons, tone: 'warning', soft: 'bg-warning-soft', color: 'text-warning' },
    { icon: Target, label: 'Daily Goal', value: `${dailyGoal} XP`, tone: 'info', soft: 'bg-info-soft', color: 'text-info' },
  ];

  const activeDaysThisMonth = activeDays.filter((d) =>
    d.startsWith(`${currentYear}-${String(currentMonth + 1).padStart(2, '0')}`)
  ).length;

  return (
    <div>
      <ScreenHeader
        title="Profile"
        right={
          <>
            <StatPill
              tone="streak"
              icon={<Flame size={16} className={streak > 0 ? 'fill-streak' : ''} />}
              value={streak}
              animateOnChange
              label={`${streak} day streak`}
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
          </>
        }
      />

      <main className="max-w-2xl mx-auto px-4 py-6 space-y-6">
        {/* Stats grid */}
        <div className="grid grid-cols-3 gap-3">
          {stats.map(({ icon: Icon, label, value, soft, color }, i) => (
            <motion.div
              key={label}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05, duration: 0.3, ease: 'easeOut' }}
            >
              <Card padding="sm" className="h-full text-center">
                <span
                  className={`mx-auto mb-1.5 grid h-9 w-9 place-items-center rounded-xl ${soft} ${color}`}
                >
                  <Icon size={18} />
                </span>
                <p className="text-subtitle font-extrabold text-content tabular-nums leading-tight">
                  {value}
                </p>
                <p className="text-caption text-content-subtle mt-0.5">{label}</p>
              </Card>
            </motion.div>
          ))}
        </div>

        {/* Streak Calendar */}
        <Card padding="md">
          <div className="mb-4 flex items-center gap-2">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-warning-soft text-streak">
              <Calendar size={16} />
            </span>
            <h2 className="font-extrabold text-content">
              {now.toLocaleString('default', { month: 'long', year: 'numeric' })}
            </h2>
          </div>
          <div className="grid grid-cols-7 gap-1 text-center">
            {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, i) => (
              <span
                key={i}
                className="py-1 text-caption font-bold text-content-faint"
              >
                {d}
              </span>
            ))}
            {calendarDays.map((day, i) => (
              <div
                key={i}
                className={[
                  'flex aspect-square items-center justify-center rounded-md text-footnote font-bold transition-colors',
                  !day
                    ? ''
                    : day.isActive
                    ? 'bg-primary text-on-primary'
                    : day.isToday
                    ? 'bg-info-soft text-info ring-2 ring-info'
                    : 'text-content-faint',
                ].join(' ')}
              >
                {day?.day}
              </div>
            ))}
          </div>
          <p className="mt-3 text-center text-footnote text-content-subtle">
            {activeDaysThisMonth} active days this month
          </p>
        </Card>

        {/* Achievements */}
        <div>
          <h2 className="mb-3 flex items-center gap-2 font-extrabold text-content">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-warning-soft text-warning">
              <Trophy size={16} />
            </span>
            Achievements
          </h2>
          <div className="grid grid-cols-2 gap-3">
            {achievements.map((achievement) => {
              const isUnlocked = unlockedIds.includes(achievement.id);
              return (
                <Card
                  key={achievement.id}
                  padding="sm"
                  className={[
                    'transition-opacity',
                    isUnlocked
                      ? 'opacity-100'
                      : 'opacity-50 grayscale',
                  ].join(' ')}
                >
                  <div className="mb-1 flex items-center gap-2">
                    <span className="text-xl" aria-hidden="true">
                      {getAchievementEmoji(achievement.icon)}
                    </span>
                    <span className="truncate text-footnote font-extrabold text-content">
                      {achievement.name}
                    </span>
                  </div>
                  <p className="text-caption text-content-muted">
                    {achievement.desc}
                  </p>
                </Card>
              );
            })}
          </div>
        </div>

        {/* Gems */}
        <Card padding="md" className="flex items-center gap-4">
          <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-info-soft text-gem">
            <Gem size={24} />
          </span>
          <div className="min-w-0">
            <p className="text-subtitle font-extrabold text-content tabular-nums">
              {gems.toLocaleString()} Gems
            </p>
            <p className="text-footnote text-content-muted">
              Earn gems by completing lessons and achievements
            </p>
          </div>
        </Card>
      </main>
    </div>
  );
}

function getAchievementEmoji(icon) {
  const map = {
    footprints: '👣',
    flame: '🔥',
    book: '📖',
    star: '⭐',
    trophy: '🏆',
  };
  return map[icon] || '🏅';
}
