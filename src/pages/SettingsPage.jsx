import { useNavigate } from 'react-router-dom';
import { ChevronLeft, Volume2, VolumeX, Moon, Sun, Bell, BellOff, Target } from 'lucide-react';
import { useAppStore } from '../stores/useAppStore';
import { useProgressStore } from '../stores/useProgressStore';
import { ScreenHeader, Card, Button, IconButton } from '../components/ui';
import { DAILY_GOALS } from '../data/dailyGoals';
import data from '../data/data.json';

export function SettingsPage() {
  const navigate = useNavigate();
  const {
    autoPlayAudio,
    setAutoPlayAudio,
    soundEnabled,
    setSoundEnabled,
    darkMode,
    setDarkMode,
    dailyGoal,
    setDailyGoal,
  } = useAppStore();

  const resetAllProgress = useProgressStore((s) => s.resetAllProgress);

  return (
    <div>
      <ScreenHeader
        title="Settings"
        left={
          <IconButton label="Back" variant="ghost" onClick={() => navigate(-1)}>
            <ChevronLeft size={22} />
          </IconButton>
        }
      />

      <main className="max-w-2xl mx-auto px-4 py-6 space-y-4">
        {/* Auto-play audio */}
        <ToggleSetting
          icon={autoPlayAudio ? Volume2 : VolumeX}
          iconColor={autoPlayAudio ? 'text-info' : 'text-content-faint'}
          title="Auto-play Audio"
          description="Play pronunciation when card flips"
          value={autoPlayAudio}
          onChange={setAutoPlayAudio}
        />

        {/* Sound effects */}
        <ToggleSetting
          icon={soundEnabled ? Bell : BellOff}
          iconColor={soundEnabled ? 'text-info' : 'text-content-faint'}
          title="Sound Effects"
          description="Play sounds for correct/incorrect answers"
          value={soundEnabled}
          onChange={setSoundEnabled}
        />

        {/* Dark mode */}
        <ToggleSetting
          icon={darkMode ? Moon : Sun}
          iconColor={darkMode ? 'text-accent' : 'text-warning'}
          title="Dark Mode"
          description="Switch to dark theme"
          value={darkMode}
          onChange={setDarkMode}
        />

        {/* Daily goal */}
        <Card padding="md">
          <div className="flex items-center gap-3 mb-3">
            <Target size={20} className="text-success" />
            <div>
              <h3 className="font-bold text-content">Daily Goal</h3>
              <p className="text-footnote text-content-muted">
                How much do you want to practice each day?
              </p>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {DAILY_GOALS.map((goal) => (
              <button
                key={goal.value}
                onClick={() => setDailyGoal(goal.value)}
                className={`min-h-[44px] p-3 rounded-md border-2 transition-all duration-200 text-left ${
                  dailyGoal === goal.value
                    ? 'border-primary bg-success-soft'
                    : 'border-border hover:border-border-strong'
                }`}
              >
                <span className="text-footnote font-bold text-content">
                  {goal.label}
                </span>
                <span className="block text-caption text-content-muted">
                  {goal.xpLabel}
                </span>
              </button>
            ))}
          </div>
        </Card>

        {/* Reset progress */}
        <Card padding="md">
          <h3 className="font-bold text-content mb-2">
            Reset Progress
          </h3>
          <p className="text-footnote text-content-muted mb-4">
            This will reset all your learning progress, XP, streak, and achievements.
            This action cannot be undone.
          </p>
          <Button
            variant="danger"
            size="sm"
            onClick={() => {
              if (confirm('Are you sure you want to reset all progress? This cannot be undone.')) {
                resetAllProgress();
              }
            }}
          >
            Reset All Progress
          </Button>
        </Card>

        {/* About */}
        <Card padding="md">
          <h3 className="font-bold text-content mb-2">
            About LuxLearn
          </h3>
          <p className="text-footnote text-content-muted">
            A language learning app for Luxembourgish vocabulary. Audio pronunciations
            are provided by the Lëtzebuerger Online Dictionnaire (lod.lu).
          </p>
          <p className="text-footnote text-content-subtle mt-2">
            {data.vocabulary.length} vocabulary items across {data.chapters.length} chapters
          </p>
        </Card>
      </main>
    </div>
  );
}

function ToggleSetting({ icon: Icon, iconColor, title, description, value, onChange }) {
  return (
    <Card padding="md" className="flex items-center justify-between">
      <div className="flex items-center gap-3">
        <Icon size={20} className={iconColor} />
        <div>
          <h3 className="font-bold text-content">{title}</h3>
          <p className="text-footnote text-content-muted">{description}</p>
        </div>
      </div>
      <button
        onClick={() => onChange(!value)}
        className={`relative w-12 h-7 rounded-pill transition-colors duration-200 shrink-0 ${
          value ? 'bg-primary' : 'bg-surface-sunken border border-border'
        }`}
        role="switch"
        aria-checked={value}
        aria-label={title}
      >
        <div
          className={`w-5 h-5 bg-white rounded-full shadow-soft transition-transform duration-200 ml-1 ${
            value ? 'translate-x-5' : 'translate-x-0'
          }`}
        />
      </button>
    </Card>
  );
}
