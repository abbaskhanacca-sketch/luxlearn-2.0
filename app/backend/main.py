"""Luxembourgish Tutor — FastAPI app entrypoint."""
import threading
from pathlib import Path
from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.responses import Response, FileResponse
from pydantic import BaseModel

from . import config
from .db import init_db, get_session
from .content import seed_vocab_if_empty
from .speech import fish_worker_up, get_engine, speak
from .routers import converse, listening, vocab, progress, exam, weak_spots, fix

app = FastAPI(title="Luxembourgish Tutor")

app.include_router(converse.router)
app.include_router(listening.router)
app.include_router(vocab.router)
app.include_router(progress.router)
app.include_router(exam.router)
app.include_router(weak_spots.router)
app.include_router(fix.router)


@app.on_event("startup")
def _startup():
    init_db()
    with get_session() as s:
        seed_vocab_if_empty(s)
    # warm the speech models in the background so the first turn is snappy
    threading.Thread(target=_safe_warm, daemon=True).start()


def _safe_warm():
    try:
        get_engine()
    except Exception as e:  # pragma: no cover
        print(f"[warm] speech engine failed to load: {e!r}")


@app.get("/api/health")
def health():
    provider = config.BRAIN_PROVIDER
    if provider == "openai":
        model = config.OPENAI_MODEL
        brain_configured = bool(config.OPENAI_API_KEY)
    elif provider == "ollama":
        model = config.OLLAMA_MODEL
        brain_configured = True  # local, no key needed
    else:
        model = config.GEMINI_MODEL
        brain_configured = bool(config.GEMINI_API_KEY)
    return {
        "ok": True,
        "brain_configured": brain_configured,
        "provider": provider,
        "model": model,
        "gemini_model": config.GEMINI_MODEL,  # kept for backward compat
        "speaking_target": config.TARGET_SPEAKING,
        "listening_target": config.TARGET_LISTENING,
        "tts_provider": config.TTS_PROVIDER,
        "tts_worker_up": fish_worker_up() if config.TTS_PROVIDER == "fish" else None,
    }


@app.post("/api/warm")
def warm():
    get_engine()
    return {"ready": True}


@app.post("/api/asr")
async def asr(audio: UploadFile = File(...)):
    data = await audio.read()
    if not data:
        raise HTTPException(400, "empty audio")
    try:
        text = get_engine().transcribe(data)
    except Exception as e:
        raise HTTPException(500, f"ASR failed: {e}")
    return {"text": text}


class TTSReq(BaseModel):
    text: str


@app.post("/api/tts")
def tts(req: TTSReq):
    if not req.text.strip():
        raise HTTPException(400, "empty text")
    try:
        wav = speak(req.text)
    except Exception as e:
        raise HTTPException(500, f"TTS failed: {e}")
    return Response(content=wav, media_type="audio/wav")


# Serve the web UI (SPA). Registered last so /api/* routes win. Serves a real
# file when it exists, otherwise falls back to index.html for client-side routing.
_WEB = Path(config.WEB_DIR).resolve()


@app.get("/{full_path:path}")
def spa(full_path: str):
    if full_path:
        target = (_WEB / full_path).resolve()
        if str(target).startswith(str(_WEB)) and target.is_file():
            return FileResponse(target)
    return FileResponse(_WEB / "index.html")
