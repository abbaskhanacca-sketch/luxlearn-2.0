# UI / Design-System Map — LuxLearn 2.0

Purpose: ground a UI-experience overhaul (more polished, game-like, alive). This documents the **current** design language, IA, component inventory, and a prioritized upgrade backlog. All paths absolute.

Stack (from `vite.config.js`, `package.json`): React 19 + Vite 7 + **Tailwind v4** (`@tailwindcss/vite`) + zustand 5 + **framer-motion 12** + **lucide-react** icons + **canvas-confetti**. PWA via `vite-plugin-pwa`; also packaged as Electron. No component library — everything is hand-rolled Tailwind utility classes + a few CSS component classes in `index.css`.

---

## 1. Design language

### 1.1 Color tokens
Defined as CSS custom properties in `/Users/abbaskhan/Desktop/Projects/Luxembourgish 2.0/src/index.css` (`:root`, lines 28–44):

| Token | Value | Notes |
|---|---|---|
| `--color-primary` | `#007AFF` | iOS blue. **Only used by `:focus-visible` outline + `.btn` radius.** |
| `--color-primary-light` | `#5AC8FA` | unused in components |
| `--color-success` | `#34C759` | |
| `--color-warning` | `#FF9500` | |
| `--color-danger` | `#FF3B30` | |
| `--color-gray-50…900` | Tailwind-gray hex | mirror Tailwind's gray ramp |

**Key inconsistency:** the token palette is largely *orphaned*. In practice the UI hardcodes Tailwind utility colors and these don't match the tokens:
- Primary brand blue in JSX is **`blue-500` (#3B82F6)** / gradients `from-blue-500 to-indigo-600`, **not** the `--color-primary` `#007AFF`. The `.btn-primary` CSS class (index.css L170) also uses `#3B82F6`. PWA `theme_color` is `#3B82F6`.
- Curriculum skill colors (`src/data/curriculum.json`) are a **Duolingo palette**: `#58CC02` (green), `#CE82FF` (purple), `#00CD9C` (teal) — used as SVG progress-ring strokes on HomePage. These are a *third* unrelated palette.
- Confetti colors in `LessonCompletePage.jsx` (L60) are yet another set: `#58CC02 #FFC800 #1CB0F6 #CE82FF #FF4B4B`.
- Semantic colors are ad-hoc Tailwind: success=`green-500`, hearts/error=`red-500`, streak=`orange-500`, gems=`💎` emoji, XP=`blue-500`, warning/correction=`amber`, achievements=`amber/yellow`, debrief=`indigo`.

→ There is **no single source of truth for brand color**. HANDOFF.md §6 explicitly lists "brand-color theme tokens" as remaining P3 tech-debt.

### 1.2 Typography
- Font: **Inter** (Google Fonts `@import` at top of `index.css`, weights 300–700), fallback system stack. Antialiased.
- No type scale tokens — sizes are inline Tailwind: page titles `text-xl font-bold`, hero numbers `text-2xl/text-3xl font-bold`, body `text-sm`, captions `text-xs` / `text-[10px]` / `text-[11px]`, tutor message bubbles use one-off `text-[15px]/[16px]`.
- `lang="lb"` is correctly set on Luxembourgish strings (e.g. `ExerciseFeedback.jsx` L51) for screen readers.

### 1.3 Spacing, radii, shadows
- Spacing: Tailwind defaults; pages share a `max-w-2xl mx-auto px-4` content frame; vertical rhythm `py-3/py-6`, `space-y-3`.
- Radii are large and consistent-ish: cards `rounded-2xl` (1rem), buttons/inputs `rounded-xl` (0.75rem), pills/icon-buttons `rounded-full`, flashcards `rounded-3xl`. The `.btn` class uses `0.75rem`.
- Shadows: `.card` = subtle 1px shadow; `.card-elevated` = lg shadow (index.css L230–253). CTAs use `shadow-lg hover:shadow-xl`.
- Component CSS classes in `index.css`: `.btn`, `.btn-primary`, `.btn-secondary`, `.btn-icon`, `.card`, `.card-elevated`. Active-press uses `transform: scale(0.97)`.

### 1.4 Dark mode
- Mechanism: **class-based**, `@custom-variant dark (&:where(.dark, .dark *))` in `index.css` L7 (Tailwind v4 — without this every `dark:` utility was inert; this was a shipped fix per HANDOFF §5).
- Toggled by `useAppStore.setDarkMode` (`src/stores/useAppStore.js` L19) which does `document.documentElement.classList.toggle('dark', value)` and persists; re-applied on rehydrate (L28). Settings page is the only toggle UI.
- Dark surfaces: body `#030712`; cards `gray-900/gray-950`; borders `gray-800`. Slight inconsistency: `AppLayout`/`LessonLayout` use `dark:bg-gray-950`, `BottomTabBar` uses `dark:bg-gray-900`.
- **No system-preference auto-detect** (no `prefers-color-scheme` listener) — defaults to light until the user toggles.

### 1.5 Motion (framer-motion)
- Global: `App.jsx` wraps the app in `<MotionConfig reducedMotion="user">` so all animations honor OS reduce-motion; `index.css` L16–26 also kills CSS animations under `prefers-reduced-motion`.
- Used in 16 files (all pages except Settings/Flashcard wrappers, all exercise components, AchievementToast). Patterns:
  - Page/exercise transitions: `AnimatePresence mode="wait"` + slide `x: ±30/50` + fade (LessonPage L257, OnboardingPage L208).
  - Spring entrances for emoji/icon heroes (`type: 'spring'`, scale-from-0) on completion/empty-state screens.
  - Animated progress bars (`animate={{ width }}`) on HomePage daily ring, LessonPage, ReviewPage.
  - Toast slide-in spring (AchievementToast L26–29), feedback sheet slide-up from `y:100%` (ExerciseFeedback L17–23).
  - Expand/collapse accordion for skill lessons on HomePage (`height: auto`, L236).
- Pure-CSS motion in `index.css`: 3D card flip (`.flip-card*` L76–104), recording pulse ring (`@keyframes pulse-ring` L107–126), spinner `animate-spin`.

### 1.6 Sound effects
- `src/utils/soundEffects.js`: **Web Audio API synthesized tones** (no binary assets — the old mp3s were 0-byte; HANDOFF §5). Patterns: `correct` (rising ding), `incorrect` (low square buzz), `levelup` (C-E-G-C arpeggio), `achievement` (chime). Single `playSound(name)` export; lazy AudioContext, resumes within gesture.
- Wired in 3 places (all gated on `useAppStore.soundEnabled`): `ExerciseFeedback.jsx` L12 (correct/incorrect), `hooks/useAchievementChecker.js` L48 (achievement), `LessonCompletePage.jsx` L52 (levelup). Confetti only in `LessonCompletePage`.
- TTS/ASR speech (separate from UI SFX): `src/utils/aiApi.js` (`speak`, `ai.asr`) → backend local VITS TTS + Whisper; `AudioService.js`/`audioUtils.js` play lod.lu word clips.

---

## 2. Navigation / IA

Router: `/Users/abbaskhan/Desktop/Projects/Luxembourgish 2.0/src/router.jsx` (createBrowserRouter, lazy pages, `RouteError` errorElement, `OnboardingGuard` redirect).

```
/onboarding                       OnboardingPage (no chrome; guard gate)
├─ LessonLayout (no tab bar)
│   /lesson/:skillId/:lessonIndex  LessonPage
│   /lesson-complete               LessonCompletePage
└─ AppLayout (BottomTabBar + global AchievementToast)
    /            (index)           HomePage
    /review                        ReviewPage
    /flashcards , /flashcards/:ch  FlashcardPage
    /tutor                         TutorPage   (the new AI speaking layer)
    /profile                       ProfilePage
    /settings                      SettingsPage  (reached from Home/Profile header, not a tab)
*  → redirect to /
```

- **Bottom tab bar** (`src/components/navigation/BottomTabBar.jsx`): 5 tabs — Home, Review, Flashcards, Tutor, Profile (lucide `Home/Dumbbell/Layers/Sparkles/User`). Fixed, `h-16`, `max-w-2xl`, active = `text-blue-500` + thicker stroke. Settings is **not** a tab (gear in headers).
- **Layouts**: `AppLayout.jsx` = `min-h-screen bg-gray-50 dark:bg-gray-950 safe-area-top` + `pb-20` content gap for the tab bar + mounts `useAchievementChecker` → global `AchievementToast`. `LessonLayout.jsx` = same shell, no tab bar, adds `safe-area-bottom`.
- **Headers**: each top-level page renders its own sticky frosted header (`bg-white/80 dark:bg-gray-900/80 backdrop-blur-lg border-b`). Not a shared component — duplicated across HomePage, TutorPage, ReviewPage, SettingsPage, LessonPage.

---

## 3. Component inventory

### Layout / nav
- `layouts/AppLayout.jsx`, `layouts/LessonLayout.jsx`
- `components/navigation/BottomTabBar.jsx`
- `router.jsx`: `PageLoader` (spinner), `RouteError` (😕 friendly error), `OnboardingGuard`

### Pages (`src/pages/`)
- `HomePage.jsx` — frosted header (streak/hearts/gems/settings) + animated daily-goal bar; "Total XP" gradient banner; **Chapters** list of expandable skill cards with SVG progress rings, emoji icons (`SKILL_ICONS` map L10), vocab stats, lock states, accordion lesson lists + Grammar Tips link.
- `TutorPage.jsx` — the AI layer. `Seg` segmented control (Converse / Listening B1); `ConverseView` (mode tabs incl. disabled **"Picture (soon)"** L212, theme `<select>`, chat with tutor/user/info/debrief `Message` bubbles, Help/Repeat/Slower `HelpBtn` row, mic + editable transcript composer `sticky bottom-16`); `ListeningView` (theme/genre selects, generated drill card, MC questions, score card, `Transcript` toggle). No-Gemini-key warning banner.
- `LessonPage.jsx` — sticky header (X close, animated progress bar, hearts); `ExerciseRenderer` switch over 7 exercise types; slide transitions; **Out-of-Hearts** screen (💔, gem-refill CTA); bottom feedback sheet.
- `LessonCompletePage.jsx` — 🏆/🎉 spring hero, **canvas-confetti** burst, levelup sound, XP count-up animation, 3 stat cards, achievement banner, gradient Continue CTA.
- `ReviewPage.jsx` — landing (Dumbbell hero, "N words to review" / all-caught-up empty state), active session (progress header + `ExerciseRenderer`), 💪 complete screen.
- `ProfilePage.jsx` — stats (xp/streak/gems/lessons/words/perfect), **monthly activity calendar** (active-days heatmap), achievements grid from `achievements.json`.
- `SettingsPage.jsx` — toggles: autoPlayAudio, soundEnabled, darkMode (Moon/Sun), daily goal picker, reminders (Bell), reset progress. `DAILY_GOALS` duplicated here and in OnboardingPage.
- `OnboardingPage.jsx` — 3 steps (welcome / daily-goal picker / ready) with progress dots, spring heroes, slide transitions; finishes straight into first lesson.
- `FlashcardPage.jsx` — chapter select → flip-card deck with prev/next, audio, SRS controls.

### Exercises (`src/components/exercises/`)
`MultipleChoice`, `TypeTranslation`, `ListeningExercise`, `MatchingPairs`, `FillInBlank`, `SentenceBuilder`, `SpeakExercise` (NEW — record→ASR→**non-punitive** score, never costs a heart), plus shared `ExerciseFeedback` (slide-up sheet, sound). Rendered via the `ExerciseRenderer` switch duplicated in LessonPage and ReviewPage.

### Other components
- `gamification/AchievementToast.jsx` — global top toast (Trophy, amber, spring).
- `Flashcard.jsx` (3D flip, English front / blue-gradient Lux back), `AudioPlayer.jsx`, `VoiceRecorder.jsx`, `SRSControls.jsx`, `ChapterSelect.jsx`, `ui/ErrorBoundary.jsx`.

### State / hooks / utils
- Stores: `useAppStore` (prefs/onboarding), `useProgressStore` (xp/streak/hearts/gems/SRS/achievements), `useLessonStore` (active lesson). All zustand + persist.
- Hooks: `useAchievementChecker`, `useProgress` (HANDOFF notes this is orphaned/dupe).
- Utils: `exerciseGenerator`, `fuzzyMatch`, `progression`, `aiApi`, `AudioService`, `audioUtils`, `soundEffects`.

---

## 4. Prioritized UI-upgrade opportunities

### P0 — foundation (do first; unblocks everything else)
1. **Unify a brand design-token layer** (`src/index.css`). Today three disjoint palettes (`#007AFF` tokens vs `#3B82F6` blue/indigo in JSX vs `#58CC02` Duolingo curriculum colors). Pick one brand identity, express as Tailwind v4 `@theme` tokens (color/space/radius/shadow/type scale), and refactor hardcoded utilities to them. Closes HANDOFF P3 "brand-color theme tokens." This is the precondition for a cohesive "alive" look.
2. **Extract shared primitives** to kill duplication and standardize polish: a `<ScreenHeader>` (frosted sticky header is copy-pasted in 5 pages), `<Button>`/`<IconButton>` variants, `<StatPill>` (streak/hearts/gems), `<Card>`. Also dedupe the `ExerciseRenderer` switch (LessonPage + ReviewPage) and the `DAILY_GOALS` array (Onboarding + Settings).

### P1 — visual polish & "game-like, alive" feel
3. **Hearts/streak/gems = emoji + flat numbers** in HomePage header (L78–92). Replace with animated, branded counters (pop/bounce on change, fill animation, a real gem asset instead of `💎`). These are the core game HUD — make them feel rewarding.
4. **Skill cards / progress rings** (HomePage L153–233) are functional but static. Add: hover/press depth, ring fill animation on mount, "next lesson" emphasis, completed-skill celebration (the Crown is tiny). Consider a Duolingo-style learning path instead of a flat accordion list.
5. **Reward moments**: confetti + sound only fire on lesson complete. Extend the celebration vocabulary — streak milestones, achievement unlock (toast is minimal: Trophy + name, no art/confetti), perfect-lesson, daily-goal-reached (currently just a static "Goal reached!" pill, HomePage L130). Add micro-animations on correct answers in `ExerciseFeedback` beyond the slide sheet.
6. **Empty / loading states** are bare: `PageLoader` is a lone spinner; Tutor empty chat is a gray sentence (TutorPage L237); Review empty state is plain. Add illustrated/animated empty states. (HANDOFF also flags a new-user Review "475 words" bug.)

### P1 — examiner / picture screens (exam-readiness, currently weakest UX)
7. **Picture-description mode is a disabled stub** ("Picture (soon)", TutorPage L212) — yet it's literally half the A2 oral exam. Build the picture screen: image display, prompt, record/transcribe, examiner feedback. HANDOFF §6 lists this as the top deferred feature.
8. **Tutor "examiner" framing is plain chat.** For a mock-exam feel, give the interview mode an examiner persona/avatar, a visible timer (the real test is 2×5 min), and a structured debrief screen (debrief is currently raw `whitespace-pre-wrap` text, `Message` L296). North-star is full mock-exam simulation (HANDOFF §6).

### P2 — onboarding
9. Onboarding is solid (3 animated steps) but **collects almost nothing** (only daily goal). Add a Sproochentest-goal/level intro, a value-prop carousel, and set expectations for the AI tutor. HANDOFF §6 notes missing Skip/resume.

### P2 — accessibility
10. Good baseline already (`:focus-visible` outline, `prefers-reduced-motion` + `MotionConfig`, `role`/`aria-live` on feedback & toast, `lang="lb"`, mic a11y). Gaps: **44px touch-target audit** (HANDOFF P3 — many buttons are `py-1.5`/`text-xs` pills, icon buttons `w-9 h-9` ≈ 36px); color-contrast pass on `gray-400` captions and `text-blue-100` on gradients; ensure `<select>` dropdowns and segmented controls are keyboard/SR friendly; no `prefers-color-scheme` auto-dark.

### P2 — mobile / notch
11. **Tutor composer overlaps the BottomTabBar on notched devices** (explicitly noted in HANDOFF §6 P3). Composer is `sticky bottom-16` (TutorPage L250) assuming a fixed 64px bar; doesn't account for `safe-area-inset-bottom`. Audit `safe-area-bottom` usage — `BottomTabBar` and `LessonLayout` apply it, but the Tutor composer and some fixed overlays may not stack correctly. `index.html` already has `viewport-fit=cover`.
12. **`theme-color` mismatch**: `index.html` meta is `#ffffff` while PWA manifest `theme_color` is `#3B82F6` — unify, and add a dark-mode theme-color.

### P3 — polish / consistency
13. Normalize dark surfaces (`gray-900` vs `gray-950` split between layouts and tab bar). Standardize the one-off font sizes (`text-[15px]/[16px]/[11px]`) into the new type scale. Replace remaining emoji-as-UI (💎, 🎲, ✓ glyph buttons) with consistent icon/asset choices where it matters for a premium feel.

---

## Quick reference — key files
- Tokens / global CSS / component classes: `/Users/abbaskhan/Desktop/Projects/Luxembourgish 2.0/src/index.css`
- Build / PWA / Tailwind v4: `/Users/abbaskhan/Desktop/Projects/Luxembourgish 2.0/vite.config.js`
- Motion config: `/Users/abbaskhan/Desktop/Projects/Luxembourgish 2.0/src/App.jsx`
- Dark-mode toggle: `/Users/abbaskhan/Desktop/Projects/Luxembourgish 2.0/src/stores/useAppStore.js`
- IA / routes: `/Users/abbaskhan/Desktop/Projects/Luxembourgish 2.0/src/router.jsx`
- Tab bar: `/Users/abbaskhan/Desktop/Projects/Luxembourgish 2.0/src/components/navigation/BottomTabBar.jsx`
- Sound: `/Users/abbaskhan/Desktop/Projects/Luxembourgish 2.0/src/utils/soundEffects.js`
- Skill palette: `/Users/abbaskhan/Desktop/Projects/Luxembourgish 2.0/src/data/curriculum.json`
- Known issues source: `/Users/abbaskhan/Desktop/Projects/Luxembourgish 2.0/HANDOFF.md` (§6), `PRODUCTION_READINESS.md`
