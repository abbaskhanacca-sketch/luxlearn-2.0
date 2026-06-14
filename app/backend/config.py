"""Central configuration. Reads from environment / .env."""
import os
from pathlib import Path
from dotenv import load_dotenv

# project root = .../Luxembourgish 2.0
ROOT = Path(__file__).resolve().parents[2]
load_dotenv(ROOT / ".env")

# Reuse the models already downloaded by the POC (≈3 GB) instead of re-fetching.
HF_HOME = os.environ.get("HF_HOME", str(ROOT / "poc" / ".hf_cache"))
os.environ.setdefault("HF_HOME", HF_HOME)
# Allow CPU fallback for any op MPS doesn't implement yet.
os.environ.setdefault("PYTORCH_ENABLE_MPS_FALLBACK", "1")

DATA_DIR = ROOT / "app" / "data"
# Serve the built React app (LuxLearn) if present, else the dev vanilla UI.
_DIST = ROOT / "dist"
WEB_DIR = _DIST if (_DIST / "index.html").exists() else (ROOT / "app" / "web")
DB_PATH = os.environ.get("LUXTUTOR_DB", str(ROOT / "app" / "luxtutor.db"))

# Speech models (validated in the POC)
TTS_REPO = "denZLS/luxembourgish-male-vits-tts"
TTS_CHECKPOINT = "checkpoint_53442.pth"
ASR_MODEL = os.environ.get("LUXTUTOR_ASR", "unilux/whisper-medium-v1-luxembourgish")

# TTS provider: "fish" (OpenAudio S1-mini lb fine-tune via the local worker —
# natural prosody, slower first render, cached forever) | "vits" (in-process
# Coqui VITS — instant, robotic; also the automatic fallback when the fish
# worker is down). Worker: app/tts_worker/start.sh, model CC-BY-NC-SA.
TTS_PROVIDER = os.environ.get("TTS_PROVIDER", "fish").strip().lower()
FISH_TTS_URL = os.environ.get("FISH_TTS_URL", "http://127.0.0.1:8333").rstrip("/")
FISH_TTS_TIMEOUT = float(os.environ.get("FISH_TTS_TIMEOUT", "180"))  # listening passages are long
TTS_CACHE_DIR = os.environ.get("TTS_CACHE_DIR", str(ROOT / "app" / "tts_cache"))

# Brain provider: "gemini" (cloud, default) | "openai" (OpenAI API) | "ollama" (local).
#   BRAIN_PROVIDER=openai  -> uses the OpenAI API (needs OPENAI_API_KEY; this is the
#     paid pay-per-token API, SEPARATE from a ChatGPT subscription — the subscription
#     cannot be used as an API). OPENAI_MODEL picks the model (default gpt-4o-mini).
#   BRAIN_PROVIDER=ollama  -> a local model (no key, no rate limits); OLLAMA_MODEL
#     picks which pulled model (e.g. gemma4:12b, qwen2.5:14b).
BRAIN_PROVIDER = os.environ.get("BRAIN_PROVIDER", "gemini").strip().lower()

OPENAI_API_KEY = os.environ.get("OPENAI_API_KEY", "")
OPENAI_MODEL = os.environ.get("OPENAI_MODEL", "gpt-4o-mini")
OPENAI_BASE_URL = os.environ.get("OPENAI_BASE_URL", "https://api.openai.com/v1").rstrip("/")

OLLAMA_BASE_URL = os.environ.get("OLLAMA_BASE_URL", "http://localhost:11434").rstrip("/")
OLLAMA_MODEL = os.environ.get("OLLAMA_MODEL", "gemma4:12b")

# Brain (Gemini free tier). Get a free key at https://aistudio.google.com/apikey
GEMINI_API_KEY = os.environ.get("GEMINI_API_KEY", "")
GEMINI_MODEL = os.environ.get("GEMINI_MODEL", "gemini-2.5-flash")

# Exam targets (verified against INLL): speaking A2, listening B1.
TARGET_SPEAKING = "A2"
TARGET_LISTENING = "B1"

# AI-examiner mock-exam phase budgets (seconds). The server sets a per-phase
# deadline; a phase advances when its question budget is spent OR the deadline
# passes. "default" mirrors the real exam (~5 min topic Q&A, ~5 min picture);
# "short" is a quick daily mock (~2 min each). The "intro" and "wrap" phases are
# brief framing turns and are not separately timed (they fold into topic_qa).
EXAM_PHASE_SECONDS = {
    "default": {"topic_qa": 300, "picture": 300},
    "short": {"topic_qa": 120, "picture": 120},
}
# How many curated topic questions to draw per exam (the topic_qa budget).
EXAM_TOPIC_QUESTIONS = 5
