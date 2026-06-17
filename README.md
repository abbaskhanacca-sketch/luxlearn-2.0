# 🇱🇺 LuxLearn 2.0

A Luxembourgish learning PWA with an AI **Sproochentest** tutor, built to prepare for
the naturalisation oral exam (**A2 speaking**, **B1 listening**).

- **Flashcards & SRS** — 475+ vocab words with real lod.lu human audio, spaced
  repetition, and a browsable card list per chapter.
- **AI Tutor** — speak (push-to-talk) or type; the tutor replies in spoken
  Luxembourgish, translates on tap, and corrects you, with an end-of-session debrief.
- **AI Listening (B1)** — freshly generated clips with multiple-choice questions.
- **Exam practice, weak-spots tracking, grammar, and singing.**

Speech is **free and 100% local** (your voice never leaves your Mac): local VITS/fish-speech
TTS + Whisper ASR. The text "brain" uses the Gemini free tier.

## Setup (one time)

The Python venv and speech models are already installed under `poc/`. Add a free Gemini key:

```bash
cp .env.example .env      # then paste your key from https://aistudio.google.com/apikey
```

## Run

Double-click **`start-luxlearn.command`** in Finder — or run it in a terminal:

```bash
./start-luxlearn.command
```

It pulls the latest code from GitHub, rebuilds the app, starts the backend + voice
worker, and opens **http://localhost:8010**.

To stop everything: **`stop-luxlearn.command`** (or `./stop-luxlearn.command`).

## Use it on your phone

```bash
./phone.sh
```

This serves the app over **Tailscale HTTPS** (private to your tailnet — never public).
Phone browsers need HTTPS for the microphone; the script prints the
`https://<your-mac>.<tailnet>.ts.net` URL to open. Your Mac must be awake and signed
into Tailscale.

## Develop (hot-reloading UI)

```bash
./start-luxlearn.command   # backend + AI engine on :8010
npm run dev                # Vite on :5173, proxies /api → :8010
```

Open **http://localhost:5173** for instant UI reloads while editing `src/`.

## Layout

```
src/              React app — pages/, components/, stores/, utils/, data/
app/backend/      Python AI engine (FastAPI): speech, brain, exam, routers
app/data/         tutor themes, seed vocab, skills taxonomy
poc/              speech proof-of-concept + the shared venv & model cache
docs/             specs, knowledge base, redesign notes
SPEC.md           product specification for the AI tutor
```

## Notes & limits

- Luxembourgish is low-resource: the brain is instructed to use correct, LOD-consistent
  Lëtzebuergesch, but **double-check anything before the real exam**.
- Conversation *text* (not audio) is sent to Gemini. Tutor progress is local SQLite
  (`app/luxtutor.db`); flashcard/SRS progress stays in the browser as before.
- Source of truth is GitHub: <https://github.com/abbaskhanacca-sketch/luxlearn-2.0>
