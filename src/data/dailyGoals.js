/**
 * Single source of truth for the daily-goal options.
 *
 * Previously duplicated (and slightly divergent) in OnboardingPage and
 * SettingsPage. Each goal carries every field both screens need so their
 * rendered output is preserved exactly:
 *
 *   value:    number  — XP/day target (the persisted goal value)
 *   label:    string  — short name ("Casual"…)
 *   emoji:    string  — used by the Onboarding picker
 *   minutes:  string  — "5 min/day" time hint (Onboarding picker)
 *   xpLabel:  string  — "10 XP per day" hint (Settings picker)
 *
 * Onboarding row reads: `{minutes} · {value} XP`  (e.g. "5 min/day · 10 XP")
 * Settings row reads:   `{xpLabel}`               (e.g. "10 XP per day")
 */
export const DAILY_GOALS = [
  { value: 10, label: 'Casual',  emoji: '🌱', minutes: '5 min/day',  xpLabel: '10 XP per day' },
  { value: 20, label: 'Regular', emoji: '📚', minutes: '10 min/day', xpLabel: '20 XP per day' },
  { value: 30, label: 'Serious', emoji: '🔥', minutes: '15 min/day', xpLabel: '30 XP per day' },
  { value: 50, label: 'Intense', emoji: '🚀', minutes: '20 min/day', xpLabel: '50 XP per day' },
];

export default DAILY_GOALS;
