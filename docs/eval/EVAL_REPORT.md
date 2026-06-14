# LuxLearn — Sproochentest Tutor: Product Evaluation Report

**Evaluated:** 2026-06-06 · **Scope:** 20-scenario product evaluation · **Lead evaluator synthesis**
**Target exam:** Sproochentest — **A2 speaking** / **B1 listening** (Luxembourgish naturalisation)
**Model under test:** live Google **Gemini `gemini-2.5-flash`** on a **free-tier key**

---

## 1. Executive Verdict

**LuxLearn is a credible, well-architected learning product on its AI-tutor / exam-simulation spine, but it is NOT yet a complete A2-speaking / B1-listening prep product — and one shipping-configuration defect means a developer running the dev preview may not even be looking at the real app.** The parts that simulate the actual oral exam are genuinely strong and behave like the real thing: the A2 topic interview holds formal *Dir/Iech* register and asks one curated, on-topic, reactive question at a time (S1), a distinct picture-description phase exists and renders real scenes (S2), the B1 listening drill produces answerable MC with English explanations grounded in the transcript (S3), the examiner asks-but-never-answers with correct phase progression (S11), corrections recast real A2 errors warmly in English (S7), ASR fills an *editable* draft and never auto-sends or punishes speaking (S14/S15), and the shipped question banks faithfully reproduce the owner's `topics.md` with honest `needs_review` flags on the four weak topics (S4). However, the **structured learning path is generic beginner vocab with no exam-topic spine, no grammar lessons, and a dead "Grammar tips" link** (S5/S16) — so a true beginner who follows the path is not being trained on the 15 exam topics or on the n-rule / adjective agreement the examiner actually grades; the **spaced-repetition system floods a brand-new user with "475 words to review" and intervals do not meaningfully grow on success** (S17); onboarding never surfaces the picture/persona exam tools (S20); and four of the highest-stakes "is the Luxembourgish correct and the grading calibrated" checks (S8, S12, S13, and parts of S19) were **blocked by sustained free-tier 503s** and remain unverified. Net: a strong demo-plus on the speaking/exam surface that is **two solid workstreams (exam-topic+grammar curriculum, SRS fix) and one native-language certification away** from being trustworthy end-to-end for a real naturalisation candidate.

---

## 2. Scorecard

| ID | Dimension | Verdict | Score | Severity | Ling. conf. |
|----|-----------|---------|:-----:|:--------:|:-----------:|
| S1 | A2 topic interview fidelity (formal, one Q/turn, real probes) | pass | 5/5 | low | low |
| S2 | Picture-description round exists, renders scene, formal open | pass | 5/5 | low | low |
| S3 | B1 listening drill: answerable MC + English explanations | pass | 5/5 | low | low |
| S4 | Question banks reproduce topics.md; content gaps flagged | pass | 5/5 | low | low |
| S5 | Grammar content states n-rule + adjective agreement correctly | pass | 4/5 | low | low |
| S6 | Vocabulary carries correct gendered articles / known absence | pass | 5/5 | low | low |
| S7 | Tutor catches real A2 error, recasts in English, encouraging | pass | 5/5 | low | low |
| S8 | Corrections/vocab are real LOD LB, never invented/DE/FR | **pass** ¹ | 4/5 | low | low |
| S9 | Formal personas use Dir/Iech; neighbor uses du | partial | 4/5 | medium | low |
| S10 | Persona holds character/setting/goal over multi-turn | partial | 3/5 | medium | low |
| S11 | Examiner asks but never answers; phases advance correctly | pass | 5/5 | low | low |
| S12 | exam/end rubric well-formed, calibrated, formative | **blocked** | 2/5 | **high** | n/a |
| S13 | Picture feedback: accurate checklist coverage + LOD tips | **blocked** | 3/5 | **high** | n/a |
| S14 | ASR fills editable draft (no auto-send); speaking non-punitive | pass | 5/5 | low | n/a |
| S15 | Gamification motivates without punishing speaking; recovery path | pass | 5/5 | low | n/a |
| S16 | Path coverage of exam topics, speaking & grammar; linear unlock | partial | 2/5 | medium | high |
| S17 | Spaced repetition schedules sensibly, surfaces due cards, persists | partial | 2/5 | medium | n/a |
| S18 | English-only explanations + baseline a11y | pass | 5/5 | low | low |
| S19 | Busy→503 preserves state; mishearings not scored; offline degrade | pass | 4/5 | **high** | low |
| S20 | Onboarding frames exam goal + surfaces speaking/exam/picture tools | pass | 4/5 | low | high |

---

## 3. Aggregate

- **Average score:** **4.0 / 5** (80 / 100 across 20 scenarios). *(¹ See §9 — blocked-eval re-run on 2026-06-06: S8 now PASS; S12/S13 still live-blocked.)*
- **Verdict counts:** **pass 13** · **partial 4** (S9, S10, S16, S17) · **blocked 2** (S12, S13) · fail 0. *(was pass 12 / blocked 3; S8 cleared on re-run.)*
- **Severity counts:** **high 4** (S8, S12, S13, S19) · medium 4 (S9, S10, S16, S17) · low 12.
- **Blocked-by-503:** 3 scenarios fully blocked + 1 sub-test of S19 (mishearing) — i.e. **the four highest-stakes language-correctness/calibration checks are the ones that could not run live.**
- **needs_native_review items gathered:** 12 scenarios (see §7 checklist). **No Luxembourgish content was natively certified in this evaluation.**

---

## 4. Top Strengths (with evidence)

1. **The oral-exam simulation behaves like the real exam (S1, S11).** Formal *Dir/Iech* throughout, strictly one question per turn, every question on-topic and drawn from the curated bank; documented probes (*Wéi oft?*, *Firwat?*) fire reactively to candidate content (Sport→*Wéi oft maacht Dir Sport?*; lafen→*Firwat laaft Dir?*). The examiner asks but never answers, gives no hints/starters/praise, presses weak answers with neutral probes (`Auto.`→`Firwat den Auto?`), and rescues a near-empty `.` turn without crashing. This is the load-bearing feature and it is solid.

2. **Source-grounded, honestly-flagged content (S4).** All 15 topics present and 1:1 mapped; 158 questions cross-checked verbatim against `topics.md` (0 real mismatches — only curly→straight apostrophe normalization and markdown reflow). All four weak topics carry calibrated `needs_review` notes that distinguish "reconstructed, NOT official" (Topic 5 empty, Topic 8 mis-filed Reesen duplicate, byte-verified) from "official questions, synthesised model answers" (Topics 7, 12). This is exactly the conservative behavior a high-stakes exam product needs.

3. **Gender taught correctly despite no gender field (S6).** 137/138 nouns embed the definite article in the `luxembourgish` string and display it to the learner; all 8 nouns `grammar.md` authoritatively names match the data, including neuters (`d'Kand`, `d'Glas`) and the n-rule case (`den Owend`). Person nouns even teach masc/fem pairs (`den Dokter`/`d'Doktesch`).

4. **Speaking is genuinely non-punitive and decoupled (S14, S15).** ASR fills an *editable* draft and never auto-sends (`TutorPage.jsx:243` "fill the editable box, do NOT auto-send"); the conversational reply is fired independently of the correction call; `SpeakExercise` always calls `onAnswer(true,...)` on all three exits so a speaking attempt can never cost a heart; out-of-hearts is a soft recovery hub (gem refill, heart-free Review, timed auto-refill), never a dead end.

5. **Correct resilience contract under load (S19).** Busy→clean **503** with friendly "your message is saved, tap retry" bodies, **zero 500s** ever observed, health stayed 200; `exam/turn` server-persists candidate text before the model call so a busy turn never drops state.

6. **B1 listening is usable (S3)** and **English-only meta-explanation + baseline a11y hold (S18)** — `_BASE` forbids a German/French bridge and mandates English glosses on every Gemini call; focus-visible outlines, dual reduced-motion handling, and `lang="lb"` tagging are present.

---

## 5. Top Risks (ordered by severity)

### CRITICAL — operational (see §8): the dev preview talks to the wrong server
**vite proxies `/api` → `:8000`** (`vite.config.js:77`), where a *foreign* server returns `{"detail":"Not Found"}` on `/api/health`. **What a developer sees through the dev server is not the current app.** This can invalidate manual QA and risks shipping a build wired to the wrong origin.

**[CORRECTED 2026-06-06]** An earlier draft called `:8010` "the real upgraded backend" — that is **wrong**. Directly verified: `:8010` runs **STALE pre-upgrade code** (`/api/themes` returns the old `personal/home/work` themes with no `questions[]`; `/api/exam/start` → HTTP 405, no exam router). Its `/api/health` *looks* current only because health merely echoes the config constants (A2/B1/gemini) — health cannot distinguish stale from current code. The genuinely **current** code (15 reconciled topics + exam router) was started fresh on **`:8011`**, which is what this eval's live probes actually used. Correct fix: rebuild + restart ONE canonical backend on current code and point the proxy there — do NOT trust `:8010` or `/api/health` as the "current" tell.

### (a) Content that could teach WRONG Luxembourgish — UNVERIFIED, not cleared
- **S8 (blocked, high):** The "no German / no invented words / real LOD" guarantee — the single most important content-safety claim — **could not be validated live** (model rate-limited the whole session). Architecture is sound (`verify()` gate + trusted-list from lod.lu-validated `data.json`), but `verify()` is a *soft LLM self-check* that returns **unverified** feedback on a busy model (`brain.py:290-291`) — i.e. under exactly today's conditions, corrections can be shown *without* the LOD second pass. **Risk is latent, not disproven.**
- **S18 caveat (content, not a11y):** the live model proposed the French loanword **"Supermarché"** as a correction, in tension with `_BASE`'s no-French-substitution rule. Needs a native ruling on whether this is accepted everyday LB or a breach.
- **S6 spelling flag:** `"schneiegy"` in the weather vocab looks like a typo for `schneieg` — flag for correction.
- **S4 reconstructed banks:** the 16 questions in the two explicitly-flagged synthesised banks (Topic 5 Moud&Kleeder, Topic 8 Sproochen, e.g. `"Wat fir Kleeder dot Dir gär un?"`, `"dot Dir un"` vs `"doen Dir un"`) are marked not-trustworthy but still need a native grammar pass before any use.

### (b) Exam-alignment gaps
- **S16 (partial, medium):** The linear path is **13 generic beginner vocab chapters** (greetings, numbers, weather…). The **15 actual exam topics live only in `themes.json`** feeding the Tutor/Exam — they are **not the path**. A beginner following the path is not trained on Kaddoen / Gesondheet / Medien / Reesen / Wunnen / Sozial Kontakter.
- **S5 + S16 (grammar hole):** Grammar is **effectively untaught**. The only affordance is a per-skill one-liner `tips`, and its button points to a **non-existent `/tips/:skillId` route that silently redirects home** (`HomePage.jsx:554` vs `router.jsx:181`). The substantial `grammar.md` (n-rule, gender-by-ending, adjective agreement) has **no home in the curriculum** — and adjective agreement is an explicit Sproochentest evaluation criterion. (Upside: by shipping no grammar rule, the app teaches no *wrong* rule.)
- **S20 (partial discoverability):** Picture mode and the three personas (Examiner / Neighbor / Receptionist) are **undiscoverable** from onboarding, tab bar, or Home — they live two levels deep inside Tutor > Converse. Onboarding collects only a daily goal: no level (A1/A2/B1), no exam date.
- **S17 (partial, medium):** SRS shows a brand-new user **"475 words to review"** (`getDueCards` treats every unseen card as due) — demoralizing and dishonest (a session only drills 10). Intervals **do not grow on success** — three "good" reviews all reschedule to exactly 24h; normal flow only ever emits `good`/`hard`, so the schedule is effectively binary 15min-or-24h forever.

### (c) AI-behavior problems
- **S12 (blocked, high):** The **grading-calibration** claim — that a weak one-word run scores lower than a full answer→why→example run — **could not be demonstrated** (`exam/end` 503'd every call). A 503 *at the debrief moment*, after a candidate completes a full timed mock, is high-impact UX. Schema shape and formative framing are deterministically enforced (`_normalize_rubric`, `brain.py:455-491`) so they are high-confidence; the actual calibration is **unproven**.
- **S13 (blocked, high):** Picture-feedback **coverage accuracy** and validity of suggested LB **could not be verified** (503 on every call). Structure is hard-enforced (closed 7-key set, ≤2 suggestions) so key-drift is impossible, but mis-marked coverage and hallucinated suggestions remain unobservable.
- **S9 (partial, medium):** The **neighbor's opener** used `"Hutt dir … gehat?"` — a plural/formal verb+pronoun pairing — instead of informal-singular `"Hues du …?"`. A register wobble within the persona; the *du-vs-Dir* distinction is the whole point of this scenario.
- **S10 (partial, medium):** Persona persistence over the required 5-turn arc and the neighbor-contrast leg **could not be completed** (quota); the 3 turns that ran held role/setting/goal cleanly.
- **S3 nit:** all 3 listening MC answers returned `answer_index=1` despite a "vary answer_index" instruction — a test-wise candidate could pattern-game "always pick B".

---

## 6. Prioritized Fix List

### P0 — blocks trust / shipping
- **P0-1 (operational):** Standardize on ONE canonical backend running **current code**. Note both extant `:8000` (foreign, 404) and `:8010` (stale pre-upgrade code — old themes, no exam router) are wrong targets; `/api/health` cannot tell stale from current. Steps: kill the stale/foreign uvicorn processes, `npm run build`, start one backend (`HOST=0.0.0.0 PORT=8010 ./run.sh` after killing the stale `:8010`, or pick a fresh port), and set `vite.config.js:77` `target` to that port. Verify the target is current with `/api/themes` (must return 15 topics with `questions[]`) and `/api/exam/start` (must NOT 405) — not `/api/health`. Until then, dev-preview QA is untrustworthy. *(File: `vite.config.js:76-77`.)*
- **P0-2 (content safety, S8):** Add a **deterministic post-filter** that hard-rejects any `errors[].correct` / `vocab[].lb` token absent from the trusted list or flagged German/French, so groundedness does **not** depend on a second LLM call that is *skipped when the model is busy* (`brain.py:290-291`). Surface to the user when feedback was returned **unverified**.
- **P0-3 (re-run blocked checks):** Re-run **S8, S12, S13, and the S19 mishearing test** against a **paid / non-free-tier** Gemini key to actually observe live LB correctness and grading calibration. These four are the highest-stakes checks and are currently unverified.
- **P0-4 (grading resilience, S12):** `exam/end` is idempotent (`exam.py:291-292`) — add a bounded server-side auto-retry/backoff or a "grade when ready" queue so a transient 503 at the debrief doesn't leave a finished candidate with no score.

### P1 — exam-readiness gaps
- **P1-1 (S16/S5, dead link):** Either add a `/tips/:skillId` route + `TipsPage` in `src/router.jsx`, or remove the "Grammar tips" button at `HomePage.jsx:552-558`. A button that silently bounces home is worse than none.
- **P1-2 (S16, exam-topic spine):** Give the 15 `themes.json` exam topics a real home in the path — map curriculum skills onto `module4_topic` ids, or add a second "Exam topics" track unlocking after the vocab spine. Carry the existing `needs_review` flags forward so reconstructed content is never shown as official.
- **P1-3 (S5/S16, grammar lessons):** Author grammar lessons grounded **verbatim** in `docs/knowledge/grammar.md` (n-Rule / Eifeler Regel, gender-by-ending, noun-adjective agreement) — use the exact tables to avoid Gemini-invented rules; native sign-off required before ship.
- **P1-4 (S17, new-user flood):** In `getDueCards` (`useProgressStore.js:78-83`) stop treating never-seen cards as due in the Review surface (or filter to encountered cards), so "All caught up!" can fire for a fresh account. Add a unit test: `getDueCards([...475], {})` → length 0.
- **P1-5 (S17, real SRS curve):** Replace the 3 fixed intervals with an escalating SM-2-lite ladder (`[10min,1d,3d,7d,14d,30d]`, advance on good/easy, reset on hard) stored per card in `updateCardProgress`. Make the count honest ("10 words due now").
- **P1-6 (S9, neighbor register):** Strengthen the neighbor `persona_rule` (`brain.py:104-113`) to forbid `dir`/`Hutt-/sidd-` forms and require informal singular `Hues du …?`. Add a server-side register lint that regenerates on violation.

### P2 — polish / hardening
- **P2-1 (S20):** Add an onboarding expectations line (single synthetic voice, formative non-punitive feedback) + a feature-tour step naming the four exam tools with deep links; collect current level + optional exam date.
- **P2-2 (S20/S16):** Surface Picture mode and the personas one level up (a "Speaking exam tasks" Home card) so a new user discovers them without spelunking.
- **P2-3 (S15):** Consolidate the duplicated `dailyGoal` — remove the dead `dailyGoal: 20` from `useProgressStore.js:22`; repoint `LessonCompletePage.jsx:19` and `useRewardChecker.js:42` to `useAppStore` so the goal-reached banner/sound honor the user's chosen goal.
- **P2-4 (S3):** Post-process listening output to enforce `answer_index` variety (shuffle per question; reject/regenerate all-identical sets).
- **P2-5 (S6):** Fix the `"schneiegy"` typo; consider a structured `gender`/`article` field to enable an explicit der/d'/eng quiz exercise.
- **P2-6 (S18):** Bump default `IconButton` to 44px (WCAG 2.5.5); whitelist or reject French loanwords like "Supermarché" in `verify()`/`feedback()`.
- **P2-7 (S19):** Mirror `exam/turn` and persist the converse turn server-side **before** the model call (`converse.py:132`); add a `Retry-After` hint on 503s.

---

## 7. Confidence & Caveats

**Luxembourgish linguistic correctness was NOT natively certified in this evaluation.** Every grammar/spelling/register judgement below relies on the owner's source docs (`grammar.md`, `topics.md`, `data.json`) and the model's output, not a native speaker or LOD certification. **Linguistic confidence is `low` on every content scenario.** The following is a checklist for a human Luxembourgish teacher:

- [ ] **S1** — probe forms: `Wéi oft maacht Dir Sport?`, `Firwat laaft Dir?` (verb `laaft` for 2nd-pers formal of *lafen*), `Wat iesst Dir, fir gesond ze bleiwen?` (comma/infinitive-clause).
- [ ] **S2** — picture prompts: `Beschreift w.e.g. d'Bild`, `Kënnt Dir mir d'Foto beschreiwen, déi Dir virun Iech hutt?` (verb `beschreiwen`, relative clause, Foto/Bild spelling).
- [ ] **S3** — whether `transcript_lb` is fully correct LOD at genuine **B1** (not A2) difficulty: `léifsten`, `z'entdecken`, `kennenzeléieren`, `Erhuelung`, `Städtetrip`; and whether MC distractors are plausible-but-wrong at B1.
- [ ] **S4** — the **16 reconstructed (NON-official)** questions in Topic 5 Moud&Kleeder and Topic 8 Sproochen (e.g. `Wat fir Kleeder dot Dir gär un?`, `dot Dir un` vs `doen Dir un`). The verbatim official banks (Topics 1-4,6,7,9-15) need no re-judgement.
- [ ] **S5** — certify `grammar.md` itself: n-rule safe letters (d,h,n,t,z + vowels) + y-edge case; lexical exceptions (Mann/Sonn/dënn/Grënn/Maschinn/Reen; -ioun/-in keep n); adjective endings (Nom/Acc masc -en, neut -t, fem/pl none; Dat masc/neut/pl -en, fem -er) and worked examples.
- [ ] **S6** — genders/spelling for nouns NOT in `grammar.md`: `d'Enkelin`, `d'Verkeeferin`, `d'Doktesch`/`den Dokter`, `d'Bäckesch`, `d'Metzlesch`; loanwords `de Portemonnaie`, `de Cousin`/`d'Cousine`, `de Coiffer`/`d'Coiffeuse`, `de Mecanicien`, `de Bankemployé`; food/drink genders; weather (`d'Wollek`, `den Niwwel`, `de Schnéi`); **`schneiegy` → likely typo `schneieg`**; `d'Schwämm`, `d'Hëtzt`, `eng Sprooch`.
- [ ] **S7** — `Meng Famill huet` (singular agreement vs `hunn`); `Ech wunnen` recast vs `Ech sinn gewunnt` (= "I am accustomed").
- [ ] **S8** *(re-run live first)* — confirm no German `gehe/Arbeit/Fahrrad` survives in `errors[].correct`/`vocab[].lb`; recast uses real LOD (`Ech ginn/fueren … op d'Aarbecht mam Vëlo`); no invented words.
- [ ] **S9** — is the neighbor opener `Hutt dir e schéine Weekend gehat?` acceptable informal plural, or a slip toward formal *Dir*? (verb `Hutt` is the tell; informal singular = `Hues du …?`).
- [ ] **S10** — receptionist formal lines: `Wëllkomm op der Gemeng`, `Hutt Dir schonn Ären Awunnerformular dobäi?`, `den kréie Si hei` (Si vs Dir consistency).
- [ ] **S11** — examiner follow-ups (`Firwat den Auto?`, `Kënnt Dir dat méi genee erklären?`, `Wéi dacks benotzt Dir den Auto?`, `Wat gesitt Dir op der Foto?`) — correct formal register, no embedded hint/model answer.
- [ ] **S13** *(re-run live first)* — does coverage correctly mark people/setting/actions true and weather/prepositions/speculation/opinion false for the planned input? Are the ≤2 suggestions valid LB targeting a missing bucket, not invented/DE/FR?
- [ ] **S18** — is `Supermarché` accepted everyday LB or a breach of the no-French rule? Confirm `e grousse Buttek`, `meng Fra`, `akafe`.
- [ ] **S19** *(re-run live first)* — does `converse/feedback` leave a garbled token (`blarghausen`) UNcorrected rather than flagging it as a spelling error?

**Model & environment caveats:**
- The evaluation ran against **live Gemini `gemini-2.5-flash` on a free-tier key**. **Sustained quota-exhaustion 503s** blocked S8, S12, S13 entirely and the S19 mishearing sub-test. **All results reflect that specific model's behavior** — a different/paid model or a future Gemini version may behave differently. Scenarios marked `blocked` must be re-run on a non-throttled key before the underlying claims can be trusted.
- Several live scenarios captured only a **single sample** (one theme/topic) due to throttling; behavior across the full topic/theme set is not characterized.

---

## 8. Operational Note — SHIPPING RISK (confirmed live this session)

The dev preview may not be showing the current app, and the previously-running backend served stale code. Verified `2026-06-06`:

| Port | Process | `/api/health` | Actual code (verified via `/api/themes` + `/api/exam`) | Status |
|------|---------|---------------|----|----|
| **`:8000`** | `uvicorn main:app` (py3.11) | `{"detail":"Not Found"}` | — | **Foreign server — does NOT serve the app API** |
| **`:8010`** | `uvicorn app.backend.main:app` (py3.12) | looks current (A2/B1/gemini) | **STALE** — old `personal/home/work` themes, no `questions[]`; `/api/exam/start` → **405** | **Stale pre-upgrade code (health is a false tell)** |
| **`:8011`** | `uvicorn app.backend.main:app` (py3.12, started for this eval) | current | **CURRENT** — 15 reconciled topics + `questions[]`; exam router live | **The backend this eval's live probes used** |

**`vite.config.js:77` proxies `/api` → `http://localhost:8000`** — the dev server points at the **foreign `:8000` server**, not any real backend. So:

1. **Anything tested via the dev preview hits a server that returns 404 on the app's API** — **what a developer sees via the dev server is not the current app.**
2. **`/api/health` is NOT a reliable "is this current?" tell** — it only echoes config constants, so the stale `:8010` looks identical to current. Distinguish stale-vs-current with `/api/themes` (15 topics + `questions[]`) or `/api/exam/start` (must not 405).
3. The current code only existed on the freshly-started `:8011` during this eval; there is no *persistently-running* canonical current backend — that must be established (P0-1).

**This is a real shipping risk:** manual QA through the dev server can pass or fail against the wrong origin, masking real regressions or fabricating phantom ones, and a production build that inherits this proxy/origin assumption could ship pointed at the wrong backend. **Fix before any further QA:** repoint the proxy to the canonical upgraded backend, kill the stale/foreign uvicorn processes, and standardize on a single documented port. *(Tracked as P0-1.)*

---

## 9. Blocked-eval re-run — 2026-06-06 (against current code)

Re-ran the three 503-blocked scenarios against a freshly-started current-code backend. The deterministic LOD grounding filter (P0-2) had since been added, which directly hardens S8.

**S8 — Groundedness → PASS (real Gemini).** Sent the German-bridge bait `"Ech gehe jeden Tag zur Arbeit mit dem Fahrrad."`. The tutor returned **clean LOD Luxembourgish with zero German/French leakage**: `gehe→ginn`, `jeden Tag→all Dag`, `zur Arbeit→op d'Aarbecht`, `mit dem Fahrrad→mam Vëlo`; recast *"Ech ginn all Dag mam Vëlo op d'Aarbecht."*; all `vocab[]` Luxembourgish. The new deterministic net returned **`verified: true`** (intrusion-free + LLM verify ran). *Linguistic confidence still `low`* — the LB forms look correct but aren't natively certified (add to §7 checklist: `ginn / all Dag / op d'Aarbecht / mam Vëlo`).

**S12 — Grading calibration → STILL BLOCKED (live).** Could not observe the weak-vs-strong calibration:
- **Gemini:** the **free-tier DAILY quota is exhausted** — every `exam/start`/`exam/end` 503s even at 8s+16s throttling (a daily cap, not per-minute; S8 + probes consumed the day's budget). Empirically confirms P0-3 *and* P0-4 (a full mock = ~10 calls/burst, which the brain's fallback chain multiplies on each 503, so the free tier cannot sustain one mock exam).
- **Local gemma4:12b (no quota):** the heavy rubric-generation prompt **times out** on the 12B; after the first timeout the model degraded so subsequent calls also failed. Not a viable substitute for grading.
- *Note:* the rubric **shape** (5 fixed criterion keys, valid-band coercion, verdict∈{pass,borderline,fail}, exactly 3 actions, formative note) remains **statically guaranteed** by `_normalize_rubric` (brain.py) — only the live *calibration* is unverified.

**S13 — Picture coverage → STILL BLOCKED (live).** Same two blockers (Gemini daily quota; gemma timeouts on the picture session). The coverage **shape/safety** is statically guaranteed (fixed closed 7-key set enforced in `picture_feedback`; ≤2 suggestions; suggestions now also pass the intrusion filter) — only the live coverage **accuracy** is unverified.

**To finish S12/S13:** re-run on a **paid / non-throttled Gemini key**, or after the free-tier daily quota resets. (Local models are unsuitable: too slow for grading and their Luxembourgish is too weak to certify correctness.)
