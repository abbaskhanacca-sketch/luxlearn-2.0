# 🇱🇺 LuxLearn 2.0 — Luxembourgish learning + AI Sproochentest tutor

The original **LuxLearn** flashcard/exercise PWA, now with an **AI speaking tutor**
layer to prepare for the naturalisation **Sproochentest** (oral exam: **A2 speaking**,
**B1 listening**).

Two parts:
- **Frontend** — the existing React/Vite + Electron app (475+ vocab, lessons, SRS,
  exercises, lod.lu audio), plus a new **Tutor** tab.
- **AI engine** — a local Python/FastAPI backend that the frontend calls:
  - 🎙️ **Converse** — speak (push-to-talk) or type; the tutor replies in spoken
    Luxembourgish, translates on tap, and gently corrects you, with an end-of-session debrief.
  - 👂 **AI Listening (B1)** — freshly generated radio/conversation/presentation clips
    with multiple-choice questions and explanations.
  - 🔊 **Speak any text** — local Luxembourgish TTS (not limited to dictionary words).

**Speech is free and 100% local** (your voice never leaves your Mac): ZLS VITS voice +
uni.lu Whisper. The **brain** is the **Gemini free tier** (text only). See
[SPEC.md](SPEC.md) and [poc/POC_RESULTS.md](poc/POC_RESULTS.md).

## One-time setup
The Python venv + speech models are already installed under `poc/`. Add a free Gemini key:
```bash
cp .env.example .env      # then paste your key from https://aistudio.google.com/apikey
```

## Run

**Simple (one server — also how you use it on your phone):**
```bash
npm run build      # build the React app into dist/
./run.sh           # FastAPI serves the app + AI engine on http://localhost:8000
```
Open **http://localhost:8000**.

**Dev (hot-reloading frontend):**
```bash
./run.sh                 # terminal A: AI engine on :8000
npm run dev              # terminal B: Vite on :5173 (proxies /api → :8000)
```
Open **http://localhost:5173**. Go to the **Tutor** tab.

## Phone access anywhere — Tailscale
Phone browsers need HTTPS for the mic. Tailscale gives your Mac HTTPS + remote reach:
```bash
brew install --cask tailscale      # open it, sign in (free personal plan)
./run.sh                           # serve on :8000
tailscale serve --bg 8000          # exposes https://<mac>.<tailnet>.ts.net
tailscale serve status             # shows the URL
```
Install Tailscale on your phone (same account), open that HTTPS URL → Tutor tab.
Your Mac must be awake.

## Layout
```
src/                 React app (frontend)
  pages/TutorPage.jsx    NEW — Converse + AI Listening
  utils/aiApi.js         NEW — client for the AI engine + speak()
app/backend/         Python AI engine (FastAPI): speech.py (TTS+ASR) · brain.py (Gemini) · routers/
app/data/            themes.json (official Sproochentest themes) · seed_vocab.json
poc/                 speech proof-of-concept + the shared venv & model cache
```
(`app/web/` is a standalone fallback UI used only if `dist/` isn't built.)

## Notes & limits
- Luxembourgish is low-resource: the brain is instructed to use correct, LOD-consistent
  Lëtzebuergesch, but **double-check anything before the real exam**.
- Conversation *text* (not audio) is sent to Gemini. Tutor progress is local SQLite
  (`app/luxtutor.db`); flashcard/SRS progress stays in the React app as before.
- Targets verified vs INLL: **speaking A2**, **listening B1** (often quoted reversed).

---
_Original LuxLearn: a React 18 + Vite + Tailwind PWA with spaced repetition and lod.lu
audio. The 2.0 AI layer is additive — the original flashcard/exercise app is unchanged._
