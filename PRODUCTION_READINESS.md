# LuxLearn 2.0 — Production-Readiness Roadmap

> Adversarially-verified audit (verification-loop method): **66 findings raised, 63 verified real, 3 dropped** as false-positive. Deduped into 37 items across P0–P3.

## Executive summary

LuxLearn 2.0 has the skeleton of a Duolingo-grade app (skill path UI, XP/streak/hearts/gems stores, SRS, achievements, an AI Tutor, PWA scaffolding) but a large fraction of the retention and learning machinery is wired up incorrectly or not at all. Across 63 verified findings, the recurring pattern is "feature exists in code but is dead, duplicated, or broken at the seam": persisted hearts/refill/gem-sink are never called (lessons use a separate non-persisted heart counter that resets to 5 every attempt), the daily-goal ring never resets at midnight, streak-freeze math rewards skipped days, dark mode toggles a class that gates nothing under Tailwind v4, the audio cache calls an undefined `_playBlob` (so offline audio is fully broken and online never uses cache), and the ErrorBoundary is never mounted so any render throw white-screens the app. On content/correctness, the core lesson path trains zero speaking (the exam's graded A2 skill), grades against ungradable "/" and "..." answer strings, and stitches phrase audio from isolated single-word clips that frequently collide. I deduplicated the heavily-overlapping findings (hearts x3, dailyGoal x4, daily-goal reset x2, listening dead-end x2, reduced-motion x2, ErrorBoundary/white-screen x2, viewport zoom x2, matching SRS x2, audio-broken-offline + dead-prefetch) into a single prioritized P0-P3 roadmap. P0 = data-loss/core-promise-broken (offline audio, no speaking practice). P1 = the retention loop and robustness (hearts, daily goal, streak, dark mode, error boundary, broken routes, mastery never advances, onboarding dead-end, screen-reader feedback, broken manifest). P2/P3 = polish, a11y depth, content depth, and tech-debt deduplication.

## Biggest gaps vs Duolingo

Five gaps separate this from Duolingo quality. (1) The retention loop is decorative, not functional: hearts never deplete across lessons, the daily-goal ring shows stale "Goal reached!" every morning, streaks give credit for skipped days, there are no reminders/notifications, and gems have no sink. Duolingo's entire daily pull is these mechanics working precisely — here they are mostly dead code. (2) The product's headline promise (pass the ORAL Sproochentest) is undelivered by the main loop: you can finish all 8 chapters to 100% without speaking a single word, and "Words Learned"/mastery never advances through normal play because mastery requires an 'easy' rating only the Flashcards tab can produce. (3) Audio — the heart of a voice-first app — is broken offline (undefined `_playBlob`, no service-worker rule for lod.lu) and frequently wrong online (phrases stitched from single-word clips, 62 slugs reused across 221 entries, so formal/informal phrases sound identical). (4) Robustness is below bar: no mounted ErrorBoundary or catch-all route means a malformed Gemini JSON, a /tips button, or a stale lesson URL white-screens or dead-ends the app. (5) Polish/a11y debt: dark mode visibly half-works, no keyboard focus rings anywhere, no reduced-motion support, zoom disabled, Lux content marked lang="en", and no screen-reader announcement of right/wrong feedback. None of these are deep architectural rewrites — they are seams between systems that were built but never connected. Closing P0+P1 would get this to "honest MVP that does what it claims"; full Duolingo parity additionally needs the content depth (gender/articles, example sentences, missing exam topics) and the speaking-production loop with real ASR scoring.


## 🔴 P0 — ship-blockers

### P0.1 Fix offline pronunciation audio end-to-end (undefined _playBlob + no service-worker caching of lod.lu)  _( perf-pwa / content / audio · effort M )_

**Fix:** Define _playBlob(blobUrl, callbacks): create new Audio(blobUrl), wire onplay/onended/onerror to resolve(true/false), call play(), revoke the object URL on end (verified missing: AudioService.js:113 is the only reference). Add a workbox CacheFirst runtimeCaching rule for /^https:\/\/lod\.lu\/uploads\/.*\.(m4a|ogg)$/i (cacheableResponse statuses [0,200]) so the SW transparently caches opaque audio (no rule exists today). Wire a real prefetch: delete the dead src/hooks/useProgress.js (unreachable prefetch after an unconditional return), and call audioService.prefetch(cards.map(c=>c.luxembourgish)) from a useEffect in ReviewPage/LessonPage on the session's upcoming words.

**Done when:** Play a word online once; go DevTools-offline and reload; tapping the same word plays from cache with zero network requests and no 'this._playBlob is not a function' in console. Starting a review session issues background prefetch probes for upcoming words, and the 2nd-5th card plays with no added latency.

**Files:** `src/utils/AudioService.js`, `vite.config.js`, `src/hooks/useProgress.js`, `src/pages/ReviewPage.jsx`, `src/pages/LessonPage.jsx`

### P0.2 Add a speaking/pronunciation production exercise to the core lesson path  _( content / learn-loop · effort L )_

**Fix:** generateExercisesFromVocab currently emits only 6 recognition/typing types (exerciseGenerator.js:153-214) and renderExercise renders only those (LessonPage.jsx:251-262) — none speak. Add a 'speak' exercise type: prompt = phrase, capture mic via the existing VoiceRecorder (only wired into TutorPage today), POST to the backend ASR endpoint, and score pass/fail against the target. Include it in the Round-2 mix and gate lesson completion on at least one successful speaking rep for multi-word phrases.

**Done when:** Completing any chapter-1 lesson requires at least one speaking exercise that records audio, sends it to ASR, and returns pass/fail feedback; a learner cannot reach lesson-complete with zero speaking attempts.

**Files:** `src/utils/exerciseGenerator.js`, `src/pages/LessonPage.jsx`, `src/components/VoiceRecorder.jsx`, `app/backend/speech.py`


## 🟠 P1 — core experience & retention

### P1.1 Unify hearts onto the persisted store so the lives gate actually works (merges 3 duplicate hearts findings)  _( gamification / state-data / learn-loop · effort M )_

**Fix:** loseHeart/refillHearts/checkHeartRefill/refillHeartsWithGems and HEART_REFILL_MS exist in useProgressStore (verified, lines 187-213) but have zero callers; lessons use useLessonStore.hearts which hard-resets to 5 every startLesson/reset. Make LessonPage read/decrement useProgressStore.hearts via loseHeart on wrong answers, gate lesson start on hearts>0, call checkHeartRefill on app/Home mount and on a timer, and wire the out-of-hearts screen's button to refillHeartsWithGems (100 gems) plus a real time-to-refill display. Delete useLessonStore.hearts or make it a pure mirror. This also gives gems their only sink.

**Done when:** Losing 5 hearts decrements persisted hearts to 0 and the Home screen shows <5; you cannot start a new lesson at 0 hearts without waiting for the 4h timer or spending 100 gems; gem-refill deducts 100 gems; the heart count and refill timestamp survive reload; out-of-hearts copy matches actual behavior (no instant free retry).

**Files:** `src/stores/useProgressStore.js`, `src/stores/useLessonStore.js`, `src/pages/LessonPage.jsx`

### P1.2 Reset todayXp at the day boundary and accumulate correctly during Review (merges 2 daily-goal-ring findings)  _( gamification / state-data · effort S )_

**Fix:** todayXp only resets inside awardXp gated on lastActiveDate===today (useProgressStore.js:126-135), and lastActiveDate is set by updateStreak — so the ring shows stale 'Goal reached!' each morning, AND during the first Review of a new day every per-answer awardXp overwrites instead of accumulating. Introduce an independent todayXpDate field: in awardXp, if todayXpDate!==today set todayXp=amount and todayXpDate=today, else todayXp+=amount. Add a top-level effect in App.jsx (or onRehydrateStorage) that zeroes todayXp when the stored date != today. Optionally derive todayXp lazily in HomePage.

**Done when:** With lastActiveDate=yesterday and todayXp=120 in localStorage, loading Home shows '0/{goal} XP' and no 'Goal reached!' badge; a fresh-day 10-question review with 8 correct shows todayXp climbing 5,10,15... and ending at 8*5+bonus, not stuck at 5.

**Files:** `src/stores/useProgressStore.js`, `src/App.jsx`, `src/pages/HomePage.jsx`, `src/pages/ReviewPage.jsx`

### P1.3 Fix streak-freeze logic and add streak-loss recovery + at-risk surfacing  _( gamification / state-data · effort M )_

**Fix:** updateStreak (useProgressStore.js:152-165) currently does newFreezes-=1; newStreak+=1 on any gap, rewarding skipped days and covering arbitrarily large gaps with one freeze. Compute missed-day count from lastActiveDate: if exactly 1 day missed AND a freeze is available, consume one freeze and keep streak unchanged (no +1); otherwise reset to 1. Only increment in the contiguous-yesterday branch. Surface streakFreezes count and an at-risk warning on Home, show a 'Streak lost'/'Repair' screen on app open when a gap is detected (compute on open, not only on activity), and let users buy freezes with gems.

**Done when:** With 1 freeze and lastActiveDate=2 days ago: streak is preserved (freeze used, no increment) when 1 day missed, and resets to 1 when >=2 days missed with no freezes; the freeze count is visible in the UI; reopening after a missed day shows a streak-status screen.

**Files:** `src/stores/useProgressStore.js`, `src/pages/HomePage.jsx`, `src/pages/ProfilePage.jsx`

### P1.4 Make dark mode work under Tailwind v4 (class-based dark variant)  _( uiux / a11y · effort S )_

**Fix:** index.css imports Tailwind v4 with no @custom-variant dark (verified absent), so all ~374 dark: utilities respond only to prefers-color-scheme, while useAppStore toggles a .dark class that gates nothing. Add right after the Tailwind import: @custom-variant dark (&:where(.dark, .dark *)); Then audit the 7 hand-written .dark rules for redundancy and optionally initialize darkMode from matchMedia on first run.

**Done when:** With OS in light mode, toggling Dark Mode ON turns the ENTIRE app dark (headers, cards, exercises, tab bar, tutor) and OFF returns it fully light; with OS in dark mode and toggle OFF the app renders fully light; rebuilt dist CSS contains :where(.dark ... selectors, not just a prefers-color-scheme block.

**Files:** `src/index.css`, `src/stores/useAppStore.js`, `src/pages/SettingsPage.jsx`

### P1.5 Mount the ErrorBoundary + add catch-all and route guards so the app never white-screens (merges ErrorBoundary, /tips, infinite-spinner, malformed-listening-JSON findings)  _( resilience · effort M )_

**Fix:** ErrorBoundary is defined but imported nowhere and router.jsx has no errorElement or catch-all (both verified). Wrap <App/> in main.jsx with ErrorBoundary and set it as errorElement on the root route group; add a { path:'*', element:<NotFound/> } route. In LessonPage, validate skill/lesson up front (lesson=skill?.lessons[parseInt(lessonIndex)] at :47) and render a 'Lesson not found / Back home' state instead of the permanent spinner. Implement /tips/:skillId (HomePage:225-231 navigates there but no route exists) or remove the Grammar Tips button. Validate Gemini listening JSON server-side (listening.py) before returning and guard (ex.questions||[]).map in the Tutor.

**Done when:** Throwing inside any page renders the ErrorBoundary 'Try Again' UI (not blank); /tips/foo and /lesson/bad/99 render an in-app NotFound/'Lesson not found' with a working Back button within ~1s; a listening response missing questions/options_en shows a 'try again' card, not a white screen.

**Files:** `src/main.jsx`, `src/router.jsx`, `src/pages/LessonPage.jsx`, `src/pages/HomePage.jsx`, `app/backend/routers/listening.py`

### P1.6 Fix listening exercise dead-end: surface audio failure, show written fallback, no heart penalty (merges 2 listening findings)  _( learn-loop / resilience · effort M )_

**Fix:** ListeningExercise auto-plays playPhraseAudio with no callbacks and ignores AudioService's onError (ListeningExercise.jsx:11-20). Pass callbacks, track audioFailed state, show a loading indicator on the play button, and on failure reveal the written Luxembourgish phrase labeled 'Audio unavailable - read instead' and do not cost a heart for that item. Reuse AudioPlayer's existing VolumeX error UX.

**Done when:** With network disabled, every listening item either plays cached audio or shows the written phrase with an 'audio unavailable' note and a disabled/error replay button; answering it wrong due to missing audio does not silently cost a heart.

**Files:** `src/components/exercises/ListeningExercise.jsx`, `src/utils/AudioService.js`, `src/components/exercises/AudioPlayer.jsx`

### P1.7 Fix ungradable answer data ('/' alternatives and '...' placeholders) across grader and generators (merges TypeTranslation + SentenceBuilder content findings)  _( content / learn-loop · effort M )_

**Fix:** 54 entries contain '/' alternatives and 11 contain '...' placeholders, used verbatim as correctAnswer. Parse '/' into a list of accepted alternatives (pick one canonical form for prompts/distractors, accept any alternative in checkAnswer). Make createSentenceBuilder return null for entries containing '/', '(', ')', '...', '...'; strip trailing punctuation before scrambling and normalize it out of the comparison. Exclude '/'/'...' entries from TypeTranslation unless multi-answer matching is implemented. Add a build-time content-lint script that fails on any answer containing '/', '...', or '('.

**Done when:** For id 78, typing 'Boma' OR 'd'Groussmamm' is correct; no exercise prompt/option/tile ever renders a bare '/' or '...'; SentenceBuilder is never generated for such entries; the content-lint script passes with zero ungradable-answer warnings.

**Files:** `src/data/data.json`, `src/utils/exerciseGenerator.js`, `src/utils/fuzzyMatch.js`, `src/components/exercises/TypeTranslation.jsx`, `src/components/exercises/SentenceBuilder.jsx`

### P1.8 Fix SentenceBuilder grading: add an explicit Check step and tolerant normalization (no auto-submit on last tile)  _( learn-loop · effort M )_

**Fix:** SentenceBuilder.jsx:16-28 auto-locks the answer when the last tile is placed and compares strict lowercased equality to one canonical string. Add a 'Check' button enabled once all tiles are placed; allow removing/reordering until then; normalize whitespace/punctuation before comparing; for duplicate tokens compare multiset plus a known-good order rather than a single literal string.

**Done when:** Placing all tiles does not auto-submit; a Check button appears and tiles can be reordered first; a valid reconstruction with duplicate words is accepted; trailing-punctuation differences do not cause a false negative.

**Files:** `src/components/exercises/SentenceBuilder.jsx`, `src/utils/exerciseGenerator.js`

### P1.9 Make words reach 'mastered' through the normal lesson/review loop  _( state-data / learn-loop · effort M )_

**Fix:** mastered only sets when rating==='easy' && reviewCount>=2 (useProgressStore.js:45), but lesson and review flows only ever call updateCardProgress with 'good'/'hard' — so mastery, Words Learned, and chapter progress bars stay at 0 for anyone not using the Flashcards tab. Redefine mastery on the real SRS signal (e.g. N consecutive 'good' reviews and a sufficient interval) by tracking a per-card correct streak, independent of the 'easy' flashcard button.

**Done when:** Completing a lesson plus a couple of review sessions answering a word correctly several times marks it mastered in ChapterSelect and increments Profile 'Words Learned' without ever opening Flashcards.

**Files:** `src/stores/useProgressStore.js`, `src/pages/LessonPage.jsx`, `src/pages/ReviewPage.jsx`, `src/pages/ProfilePage.jsx`

### P1.10 Fix multi-word phrase audio (stop stitching single-word LOD clips; consume per-entry recording or backend TTS)  _( content / audio · effort M )_

**Fix:** audioUtils.playAudio ignores per-entry audioUrls and AudioService.play splits phrases into isolated word lookups (AudioService.js:178-217), so 266 multi-word entries play choppy/wrong audio and 62 LOD slugs are reused across 221 entries (e.g. formal id 17 and informal id 16 both play just 'wéi'). For any entry whose luxembourgish has >1 token, route to backend TTS (app/backend/speech.py) to synthesize the full phrase, or use a real phrase-level recording; remove the word-stitching path for multi-word entries.

**Done when:** Playing ids 16,17,21,22,23,25,52,55 yields distinct audio matching the full phrase; no two entries with different luxembourgish strings resolve to the same clip; a test asserts multi-word entries play a phrase-level source, not a single-word slug.

**Files:** `src/utils/AudioService.js`, `src/utils/audioUtils.js`, `app/backend/speech.py`

### P1.11 Get new users into their first lesson and introduce the Tutor/Sproochentest goal in onboarding  _( onboarding · effort M )_

**Fix:** Onboarding promises 'Start your first lesson' but handleFinish navigates to a HomePage of 8 collapsed chapters with no starting point (OnboardingPage.jsx:178-182; HomePage skills default collapsed). Either navigate directly into the first lesson, or on HomePage auto-expand the first incomplete skill and render a prominent hero 'Start Lesson 1'/'Continue' CTA when totalLessonsCompleted===0. Also add an onboarding step naming the speaking/listening goal and the AI Tutor (grep confirms zero mentions today).

**Done when:** After onboarding, a zero-progress user reaches the first exercise in at most one tap from the post-onboarding screen; onboarding visibly references speaking practice / the AI Tutor / the Sproochentest goal.

**Files:** `src/pages/OnboardingPage.jsx`, `src/pages/HomePage.jsx`

### P1.12 Surface backend-down state in the Tutor and translate 'Failed to fetch' into human-readable errors (merges 2 tutor-offline findings)  _( tutor / resilience · effort S )_

**Fix:** TutorPage health() .catch is empty and brainOk defaults true (TutorPage.jsx:14-20), so a fully-down backend shows a normal UI that fails only on Start with raw 'Failed to fetch'. Add a backendUp state: on health/themes failure set backendUp=false and render a distinct banner ('Tutor backend not reachable - start the local server and reload') that disables Start. In aiApi.js translate TypeError: Failed to fetch into a friendly message and make health()/themes() robust to non-JSON responses.

**Done when:** With the backend stopped, opening /tutor shows a clear 'backend not reachable' banner within ~2s and a disabled Start; pressing any action shows a human-readable message naming the backend, not 'Failed to fetch'.

**Files:** `src/pages/TutorPage.jsx`, `src/utils/aiApi.js`

### P1.13 Announce exercise feedback and lesson state to screen readers; add lang="lb" to Luxembourgish content (merges a11y live-region + language-of-parts findings)  _( a11y · effort M )_

**Fix:** ExerciseFeedback renders Correct/Incorrect with no role=alert/aria-live and feedback is only audible via a sound effect; heart loss and match counts are also silent. Give the feedback container role=alert (or aria-live=assertive) announcing 'Correct'/'Incorrect - correct answer: X', and add polite live regions for match count and heart loss. Separately, all content is lang=en (index.html only); wrap Luxembourgish strings (Flashcard, LB options, SentenceBuilder chips, tutor m.lb) in a small <Lux> component carrying lang="lb".

**Done when:** With a screen reader, submitting an answer announces the result and (when wrong) the correct answer without manual navigation; matching a pair announces the updated count; inspecting a flashcard back / LB option / tutor reply shows the text inside an element with lang="lb".

**Files:** `src/components/exercises/ExerciseFeedback.jsx`, `src/pages/LessonPage.jsx`, `src/components/Flashcard.jsx`, `src/components/exercises/MultipleChoice.jsx`, `index.html`

### P1.14 Add a global keyboard focus indicator  _( a11y · effort S )_

**Fix:** grep confirms zero focus-visible/focus:ring/outline rules in src and index.css globally sets -webkit-tap-highlight-color: transparent. Add :where(button,a,input,select,[role=switch],[tabindex]):focus-visible { outline: 2px solid var(--color-primary); outline-offset: 2px; border-radius: inherit; }. Remove outline-none from the TypeTranslation input (TypeTranslation.jsx:74) or pair it with a focus-visible ring. Verify visibility in light and dark.

**Done when:** Tabbing through Home skill cards, lesson options, the bottom tab bar, and Tutor controls shows a clearly visible focus ring on the focused element in both themes; axe-core reports no 'focus not visible' issues.

**Files:** `src/index.css`, `src/components/exercises/TypeTranslation.jsx`

### P1.15 Fix the broken PWA install manifest reference and ship real sound-effect assets  _( perf-pwa · effort S )_

**Fix:** index.html hardcodes <link rel=manifest href=/manifest.json> (verified line 14) but VitePWA emits manifest.webmanifest, so the install manifest 404s; remove the manual link and let VitePWA inject the correct one. Separately, public/sounds/*.mp3 are all 0 bytes (verified) so correct/incorrect/levelup/achievement feedback is silent; add real short non-zero MP3 assets (or gate playSound until assets exist).

**Done when:** dist/index.html contains exactly one manifest link to /manifest.webmanifest and no manifest.json 404; Chrome DevTools > Application > Manifest loads cleanly with an install prompt; answering correctly plays an audible cue and `file public/sounds/*.mp3` reports valid non-zero MP3 audio.

**Files:** `index.html`, `public/sounds/correct.mp3`, `src/utils/soundEffects.js`

### P1.16 Add lesson path locking / progression gating  _( learn-loop · effort M )_

**Fix:** HomePage renders every lesson of every skill as an always-enabled button with no prerequisite check (HomePage.jsx:235-272, Lock imported but unused), so advanced content is tappable cold and there is effectively no skill tree. Lock lessons whose previous lesson/skill isn't completed (compute from skillLevels), render the Lock icon + disabled style, and ignore taps on locked items.

**Done when:** On a fresh profile only the first lesson of the first skill is tappable; completing it unlocks the next; locked lessons show a lock icon and cannot be opened.

**Files:** `src/pages/HomePage.jsx`, `src/data/curriculum.json`


## 🟡 P2 — quality & polish

### P2.1 Add daily reminders / local notifications (re-engagement channel)  _( gamification · effort M )_

**Fix:** No notification/reminder code exists anywhere (verified). Add a notifications-enabled toggle + reminder-time picker in Settings persisted in useAppStore, request Notification permission, and schedule a daily local reminder via the service worker (PWA) and Electron's notification API, with streak-at-risk wording.

**Done when:** Enabling reminders and setting a time yields a daily local notification at that time on web (PWA) and Electron; the setting persists across reloads.

**Files:** `src/stores/useAppStore.js`, `src/pages/SettingsPage.jsx`

### P2.2 Record SRS for all matched words and pick one consistent penalty model in MatchingPairs (merges 2 matching findings)  _( learn-loop / state-data · effort M )_

**Fix:** createMatchingPairs sets one vocabId for the whole 4-pair exercise (exerciseGenerator.js:100) so only 1 of 4 words gets SRS credit; expose a vocabIds array and loop updateCardProgress over each matched word in LessonPage/ReviewPage. Decide one penalty model: treat matching as self-correcting (always-correct once completed) OR deduct a heart per mismatch in real time, but don't both void Perfect and skip the heart.

**Done when:** Completing a matching item records an SRS update for all 4 words; a single stray tap during matching does not silently void the lesson's Perfect status unless hearts are also deducted (consistent with the chosen model).

**Files:** `src/utils/exerciseGenerator.js`, `src/pages/LessonPage.jsx`, `src/pages/ReviewPage.jsx`, `src/components/exercises/MatchingPairs.jsx`

### P2.3 Fire achievement popups/sounds for Review-driven unlocks and name the achievement  _( gamification · effort M )_

**Fix:** useAchievementChecker is mounted only in LessonCompletePage, so streak/XP/word milestones crossed during Review never trigger a popup/sound, and the LessonComplete popup shows a generic 'New achievement unlocked!' with no name. Mount a shared achievement check at the app/layout level so it fires for any activity, and pass the unlocked achievement's name/icon into the popup.

**Done when:** Crossing a streak/XP/word threshold inside a review session shows a named achievement popup with its icon and plays the sound; the same popup names the achievement when earned via a lesson.

**Files:** `src/hooks/useAchievementChecker.js`, `src/pages/LessonCompletePage.jsx`, `src/pages/ReviewPage.jsx`

### P2.4 Add prefers-reduced-motion support across framer-motion and CSS (merges 2 reduced-motion findings)  _( a11y / perf-pwa · effort S )_

**Fix:** grep confirms no reduced-motion handling despite 13 framer-motion files plus confetti and a shake-on-wrong-answer that fires on every mistake. Wrap the app in <MotionConfig reducedMotion="user"> in main.jsx, add a CSS @media (prefers-reduced-motion: reduce) guard that neutralizes animations/transitions, gate explicit shake keyframe arrays on useReducedMotion(), and suppress confetti.

**Done when:** With OS Reduce Motion on, a wrong answer shows the red state with no shake, the feedback panel appears without sliding, the Tutor mic does not pulse, confetti is suppressed, and page transitions are instant.

**Files:** `src/main.jsx`, `src/index.css`, `src/components/exercises/MultipleChoice.jsx`

### P2.5 Remove maximum-scale/user-scalable=no so low-vision users can pinch-zoom  _( a11y · effort S )_

**Fix:** Viewport meta sets maximum-scale=1.0, user-scalable=no (verified line 8), failing WCAG 1.4.4 on the mobile-first surface used by older candidates. Remove those two tokens, keep width=device-width, initial-scale=1.0, viewport-fit=cover; if double-tap jitter was the motive, use touch-action on specific controls instead.

**Done when:** On a mobile device/emulator, pinch-to-zoom enlarges the page content; no user-scalable=no or maximum-scale remains in the viewport meta.

**Files:** `index.html`

### P2.6 Label the Tutor mic and announce async voice/transcription states; add aria-expanded to the Home skill toggle  _( a11y / tutor · effort M )_

**Fix:** The mic button is icon-only with no aria-label/aria-pressed; 'transcribing', 'thinking', and incoming replies are plain text with no live region. Add aria-label/aria-pressed to the mic, wrap the message list in role=log aria-live=polite (or a dedicated live region), and add aria-expanded to the HomePage skill toggle (HomePage.jsx:138).

**Done when:** With a screen reader, the mic announces its labeled state and toggles aria-pressed; transcription start and each new tutor reply are announced; the Home chapter button exposes expanded/collapsed state.

**Files:** `src/pages/TutorPage.jsx`, `src/pages/HomePage.jsx`

### P2.7 Harden Tutor TTS/ASR and mic recording (visible voice-loading state, mic-leak guard, no-speech handling)  _( tutor / resilience · effort M )_

**Fix:** speak() swallows all TTS failures silently (aiApi.js:51-70) so during the ~30s model warm-up the tutor produces no audio and Play/Repeat do nothing; toggleMic can throw and leak the mic if media is null mid-recording (TutorPage.jsx:154-187). Make speak() expose loading/error state and show a 'voice loading'/'audio unavailable - retry' hint; wrap mic stop in try/finally that always stops tracks and resets recording=false, add media.onerror, a max-recording cap, and skip ASR on a ~0-byte blob.

**Done when:** When TTS is warming/fails, Play/Repeat show a loading then 'audio unavailable - retry' instead of silence; forcing a MediaRecorder error always releases the mic (OS indicator clears) and resets the button; recording silence shows 'didn't catch that' instead of calling ASR with an empty blob.

**Files:** `src/utils/aiApi.js`, `src/pages/TutorPage.jsx`, `app/backend/speech.py`

### P2.8 Add BrainBusy/no-key handling to the listening router  _( tutor · effort S )_

**Fix:** listening.py calls get_brain().listening_exercise without the try/except that converse.py uses, so BrainBusy/BrainError surface as raw 500s and the frontend's busy retry (keyed on 503) never triggers. Wrap the brain call: except BrainBusy -> HTTPException(503, 'The tutor is busy - tap again.'), except BrainError -> HTTPException(500, str(e)); surface the no-key/brain-down state in the Listening view like Converse.

**Done when:** Simulating BrainBusy on listening returns 503 and the UI shows 'Tutor busy - tap again.'; with no GEMINI_API_KEY the Listening tab shows the same key-missing banner as Converse instead of a raw 500.

**Files:** `app/backend/routers/listening.py`, `src/pages/TutorPage.jsx`

### P2.9 Fix the brand-new-user Review experience ('475 words to review' / unreachable empty-state copy)  _( onboarding / learn-loop · effort S )_

**Fix:** getDueCards returns every unseen card as due (useProgressStore.js:72-77), so a fresh user sees '475 words to review' while the helpful 'Complete some lessons first' copy is unreachable. Distinguish never-seen from due: exclude unseen cards from the review queue until introduced in a lesson, or relabel as 'Learn new words' with explicit new-vs-due counts, and show the guidance copy when cardProgress is empty.

**Done when:** A zero-progress user opening Review sees accurate, non-misleading copy (guidance to start a lesson, or a clearly labeled new-words flow), not '475 words to review'.

**Files:** `src/pages/ReviewPage.jsx`, `src/stores/useProgressStore.js`

### P2.10 Dedupe distractors against synonyms / same-meaning entries  _( content · effort M )_

**Fix:** getDistractors (exerciseGenerator.js:16-27) excludes only the same id, so synonym pairs in the same chapter (52/55, 116/118, 213/259) can both appear, making two options correct. Exclude any candidate whose english (lb->en) or luxembourgish (en->lb) equals or is a known synonym of the correct item; add a content lint flagging same-chapter duplicate English.

**Done when:** For ids 52/55, 116/118, 213/259 the options never include the synonymous partner as a distractor; a generation test asserts no exercise has two options with identical english (or identical luxembourgish).

**Files:** `src/utils/exerciseGenerator.js`, `src/data/data.json`

### P2.11 Tighten TypeTranslation fuzzy matching and unify accent policy  _( learn-loop · effort S )_

**Fix:** checkAnswer allows distance<=1 for words up to 5 chars and returns isCorrect:true for 'close' (fuzzyMatch.js:47-52), so a real wrong short word one edit away ('do' for 'jo') passes; accents are significant in grading but stripped for audio. Make the threshold length-relative, treat 'close' as a half-credit/correction state rather than full correct, and document one consistent accent policy across grading and the displayed correct answer.

**Done when:** Typing a real wrong short word 1 edit from the target is not marked correct; near-miss typos show an explicit correction; accent handling between grading and the displayed correct answer is consistent.

**Files:** `src/utils/fuzzyMatch.js`, `src/components/exercises/TypeTranslation.jsx`

### P2.12 Trim data.json payload and stop loading the full dataset on Settings  _( perf-pwa · effort M )_

**Fix:** data.json (~180KB built) is statically imported by Settings just for two counts, forcing the chunk to load and inflating the SW precache; ~142KB (53%) of it is unused audioUrls. Expose vocab/chapter counts via a tiny meta JSON (or hard-code), dynamic-import the dataset only where vocab is needed, and delete the unused audioUrls arrays (playback re-derives or uses TTS). Consider excluding the data chunk and large icons from precache globs.

**Done when:** Opening /settings cold does not request the data-*.js chunk; vocab counts still render; data.json no longer ships unused audioUrls; Lighthouse no longer flags data.json unused JS on the Settings route.

**Files:** `src/pages/SettingsPage.jsx`, `src/data/data.json`, `vite.config.js`

### P2.13 Fill major Sproochentest topic gaps and add A2 grammar metadata (gender/articles, examples)  _( content · effort L )_

**Fix:** Curriculum stops at Food & Drinks with ~0 coverage of health/body, directions, clothing, housing-rooms, or Perfekt past-tense narration; vocab entries carry only {id, chapter, luxembourgish, english, audioUrls} with no gender/article, POS, plural, or example sentence. Add chapters for those exam topics (>=15 items each), extend the schema with gender/article + exampleSentence, backfill noun genders from lod.lu, and surface the article in flashcards/MC.

**Done when:** Curriculum includes health/body, directions, clothing, and housing chapters with >=15 items each mapped to an exam-topic checklist with no empty category; 100% of single-word noun entries carry a non-null gender/article shown with each noun; a schema test fails if any noun lacks gender.

**Files:** `src/data/curriculum.json`, `src/data/data.json`


## 🟢 P3 — tech-debt & nice-to-have

### P3.1 Collapse the duplicated dailyGoal to a single source of truth and remove the orphaned useProgress hook (merges 4 dailyGoal/orphan findings)  _( state-data · effort S )_

**Fix:** dailyGoal is declared in both useProgressStore.js:21 (dead, also reset in resetAllProgress) and useAppStore.js:11 (the live one all readers use). Delete it from useProgressStore (and its resetAllProgress) so useAppStore is the single source, and delete the unused src/hooks/useProgress.js (legacy localStorage SRS with unreachable code referencing an undefined dueCards). Confirm no persisted readers depend on the removed fields.

**Done when:** grep 'dailyGoal' shows a single declaration and all readers resolve to it; no live import of hooks/useProgress.js exists; changing the goal in Settings is reflected everywhere and survives reload with no ReferenceError reachable.

**Files:** `src/stores/useProgressStore.js`, `src/stores/useAppStore.js`, `src/hooks/useProgress.js`

### P3.2 Add robust persist schema versioning/migration and write-throttling to both stores  _( state-data / perf-pwa · effort M )_

**Fix:** useProgressStore migrate only handles v0->v1 and won't normalize cardProgress entries missing newer fields (a missing nextReview hides due cards); useAppStore has no version/migrate; rehydration isn't wrapped in try/catch; and persist has no partialize so the full growing state is stringified on every answer. Add versioned migrate switches to both stores that fill defaults and coerce missing cardProgress.nextReview to 0, wrap migrate in try/catch returning safe defaults, add a partialize whitelist (or debounce writes / move to IDB), and add a migrate unit test.

**Done when:** Seeding an old-shaped blob with cardProgress lacking nextReview yields those cards as due after load with no undefined/NaN; a corrupted blob loads clean defaults instead of throwing; a performance trace of a review answer shows no >16ms synchronous Storage task and localStorage contains only whitelisted keys.

**Files:** `src/stores/useProgressStore.js`, `src/stores/useAppStore.js`

### P3.3 Add a Skip control and make onboarding resumable  _( onboarding · effort S )_

**Fix:** Onboarding has no Skip and stepIndex is local state, so OnboardingGuard forces the full 3-screen sequence and any refresh restarts at step 0. Add a visible Skip (top-right) that calls completeOnboarding() + navigate('/'), and persist stepIndex so a reload resumes (goal already defaults to 20, so skipping is safe).

**Done when:** A user can leave onboarding at any step via a visible Skip and land in the app; reloading mid-onboarding resumes rather than discarding earlier steps.

**Files:** `src/pages/OnboardingPage.jsx`, `src/router.jsx`

### P3.4 Unify the brand/primary color into Tailwind v4 theme tokens  _( uiux · effort S )_

**Fix:** Three primaries coexist: the unused --color-primary #007AFF token, .btn-primary's hardcoded #3B82F6, and the scattered from-blue-500 to-indigo-600 CTA gradient/text-blue-500 active tab. Move the palette into a @theme block to generate real bg-primary/text-primary utilities, replace the hardcoded hexes and ad-hoc gradients with the single token (or one canonical gradient utility), and delete the dead :root color vars.

**Done when:** grep for from-blue-500 to-indigo-600, #3B82F6, and #007AFF shows CTAs, the active tab, and .btn-primary resolving to one defined primary token; the active tab, Home Start button, and Onboarding CTA are visibly the same blue.

**Files:** `src/index.css`, `src/pages/HomePage.jsx`, `src/components/navigation/BottomTabBar.jsx`

### P3.5 Standardize press/hover feedback, 44px touch targets, and header/surface chrome (merges 2 uiux-consistency findings)  _( uiux · effort M )_

**Fix:** Press feedback is applied unevenly (some buttons whileTap, many none), several Tutor controls (HelpBtn, mode chips, bubble Play/Slow/EN) are <44px, and LessonPage's header omits the border-b every other screen has while dark cards use three different grays (800/900/950). Route buttons through a shared pressable primitive, bump small controls to min-h-11/44px, give LessonPage's header the standard border, and define one dark elevation scale (page=950, card=900, elevated=800) applied consistently.

**Done when:** Every interactive button gives a visible press response; measured hit area of Tutor Help/Repeat/Slower and bubble controls is >=44px; all seven sticky headers share identical border treatment; each dark elevation uses one documented surface color.

**Files:** `src/pages/TutorPage.jsx`, `src/components/navigation/BottomTabBar.jsx`, `src/pages/LessonPage.jsx`, `src/index.css`

### P3.6 Fix the AI Tutor composer overlapping the BottomTabBar on notched devices  _( uiux · effort S )_

**Fix:** The composer is sticky bottom-16 (64px) with no safe-area offset, while the tab bar is h-16 plus env(safe-area-inset-bottom), so the input/Send/Mic row sits behind the tab bar on notched phones; the composer and tab-bar backgrounds also differ, creating a seam. Use bottom-[calc(4rem+env(safe-area-inset-bottom))], match the composer background to the tab bar, and reduce the message list's bottom padding accordingly.

**Done when:** On an iPhone with a home indicator (or simulated safe-area inset), the tutor input and Send/Mic buttons are fully visible and tappable above the tab bar with no clipped controls and no color seam.

**Files:** `src/pages/TutorPage.jsx`, `src/components/navigation/BottomTabBar.jsx`
