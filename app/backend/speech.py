"""Local Luxembourgish speech engine: fish-speech (via worker) / ZLS VITS TTS
+ uni.lu Whisper ASR.

TTS goes through speak(): a content-hash cache, then the configured provider.
The default "fish" provider calls the local fish-speech worker (OpenAudio
S1-mini Luxembourgish fine-tune — natural prosody, several seconds per NOVEL
sentence, instant afterwards thanks to the cache). The in-process Coqui VITS
voice remains as the automatic fallback whenever the worker is unreachable, so
the app keeps speaking (robotically) even if the worker was never started.
Fallback audio is deliberately NOT cached — a later request retries fish and
the cache only ever holds the good voice.
ASR is unchanged (uni.lu Whisper, ~2.6s on M-series MPS).
"""
import hashlib
import io
import json
import logging
import os
import re
import subprocess
import tempfile
import urllib.error
import urllib.request
from pathlib import Path

from . import config  # sets HF_HOME / MPS fallback on import
from .tts_normalize import normalize_for_fish, normalize_for_tts

import numpy as np
import soundfile as sf

log = logging.getLogger(__name__)


def _sentences(text: str) -> list[str]:
    parts = re.split(r"(?<=[.!?])\s+", (text or "").strip())
    return [p for p in parts if p.strip()] or ([text] if text else [])


class SpeechEngine:
    """ASR is loaded eagerly (every mode needs it); the VITS synthesizer is
    lazy because with the fish provider it only runs as a fallback."""

    def __init__(self) -> None:
        from transformers import pipeline
        import torch

        self._synth = None  # lazy: see synth property

        device = "mps" if torch.backends.mps.is_available() else "cpu"
        self._asr = pipeline(
            "automatic-speech-recognition",
            model=config.ASR_MODEL,
            chunk_length_s=30,
            device=device,
        )

    @property
    def synth(self):
        if self._synth is None:
            from huggingface_hub import hf_hub_download
            from TTS.utils.synthesizer import Synthesizer

            ckpt = hf_hub_download(config.TTS_REPO, config.TTS_CHECKPOINT)
            cfg = hf_hub_download(config.TTS_REPO, "config.json")
            self._synth = Synthesizer(tts_checkpoint=ckpt, tts_config_path=cfg, use_cuda=False)
        return self._synth

    # ---- text -> Luxembourgish audio (wav bytes), VITS path ---------------
    def synthesize(self, text: str) -> bytes:
        sr = int(self.synth.output_sample_rate)
        gap = np.zeros(int(sr * 0.15), dtype=np.float32)  # 150ms between sentences
        pieces = []
        for sent in _sentences(text):
            norm = normalize_for_tts(sent)  # lowercase + safe punctuation + numbers->words
            if not norm:
                continue  # nothing speakable left (e.g. a bare "..." / number-only fragment)
            wav = self.synth.tts(norm)
            pieces.append(np.asarray(wav, dtype=np.float32).squeeze())
            pieces.append(gap)
        arr = np.concatenate(pieces) if pieces else np.zeros(1, dtype=np.float32)
        buf = io.BytesIO()
        sf.write(buf, arr, sr, format="WAV")
        return buf.getvalue()

    # ---- user audio -> text ----------------------------------------------
    def transcribe(self, audio_bytes: bytes) -> str:
        """Accepts any browser-recorded audio (webm/opus/m4a/wav); ffmpeg
        normalizes it to 16 kHz mono before Whisper."""
        with tempfile.TemporaryDirectory() as d:
            src = os.path.join(d, "in")
            wav = os.path.join(d, "out.wav")
            with open(src, "wb") as f:
                f.write(audio_bytes)
            subprocess.run(
                ["ffmpeg", "-y", "-i", src, "-ar", "16000", "-ac", "1", wav],
                check=True, capture_output=True,
            )
            res = self._asr(wav, generate_kwargs={"language": "lb", "task": "transcribe"})
        return (res.get("text") or "").strip()


_engine: SpeechEngine | None = None


def get_engine() -> SpeechEngine:
    global _engine
    if _engine is None:
        _engine = SpeechEngine()
    return _engine


# --------------------------------------------------------------------------
# Provider dispatch + cache
# --------------------------------------------------------------------------

def _fish_synthesize(norm_text: str) -> bytes:
    payload = json.dumps({"text": norm_text}).encode()
    req = urllib.request.Request(
        config.FISH_TTS_URL + "/tts",
        data=payload,
        headers={"Content-Type": "application/json"},
    )
    with urllib.request.urlopen(req, timeout=config.FISH_TTS_TIMEOUT) as r:
        return r.read()


def fish_worker_up() -> bool:
    try:
        req = urllib.request.Request(config.FISH_TTS_URL + "/health")
        with urllib.request.urlopen(req, timeout=2) as r:
            return json.loads(r.read()).get("ok") is True
    except Exception:
        return False


def speak(text: str) -> bytes:
    """Main TTS entry point: cache -> fish worker -> VITS fallback."""
    if config.TTS_PROVIDER == "fish":
        norm = normalize_for_fish(text)
        if norm:
            key = hashlib.sha1(f"fish:v1:{norm}".encode()).hexdigest()
            cached = Path(config.TTS_CACHE_DIR) / f"{key}.wav"
            if cached.exists():
                return cached.read_bytes()
            try:
                wav = _fish_synthesize(norm)
                cached.parent.mkdir(parents=True, exist_ok=True)
                tmp = cached.with_suffix(".tmp")
                tmp.write_bytes(wav)  # atomic-ish: full write, then rename
                tmp.rename(cached)
                return wav
            except (urllib.error.URLError, OSError, TimeoutError) as e:
                log.warning("fish TTS unavailable (%s) — falling back to VITS", e)
    return get_engine().synthesize(text)
