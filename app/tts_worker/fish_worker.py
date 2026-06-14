#!/usr/bin/env python3
"""Fish-speech Luxembourgish TTS worker.

A tiny stdlib-only HTTP server that loads the OpenAudio S1-mini Luxembourgish
fine-tune (vivienhenz/fish-speech-luxembourgish) ONCE and serves synthesis
requests from the main backend. Runs in its own venv (bakeoff/fish-speech/.venv,
torch 2.8) because the backend venv pins a different torch for Coqui/Whisper.

The worker is deliberately dumb: it receives ready-to-speak text (the backend
applies normalize_for_fish: lowercase + numbers spelled out, punctuation kept)
and returns 16-bit PCM WAV bytes.

Endpoints:
    GET  /health  -> {"ok": true, "device": "...", "model": "..."}
    POST /tts     -> body {"text": "..."}  ->  audio/wav

Launch (from project root) via app/tts_worker/start.sh, or directly:
    PYTHONPATH=bakeoff/fish-speech PYTORCH_ENABLE_MPS_FALLBACK=1 \
      bakeoff/fish-speech/.venv/bin/python app/tts_worker/fish_worker.py \
      --checkpoint bakeoff/fish-speech/checkpoints/s1-mini-lb --port 8333
"""

import argparse
import io
import json
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

parser = argparse.ArgumentParser()
parser.add_argument("--checkpoint", required=True, help="dir with model.pth/codec.pth/tokenizer")
parser.add_argument("--port", type=int, default=8333)
parser.add_argument("--host", default="127.0.0.1")
args = parser.parse_args()

print(f"[worker] loading models from {args.checkpoint} …", flush=True)
t0 = time.time()
import torch  # noqa: E402
import soundfile as sf  # noqa: E402

from fish_speech.models.text2semantic.inference import (  # noqa: E402
    generate_long,
    init_model,
)
from fish_speech.models.dac.inference import load_model as load_codec  # noqa: E402

DEVICE = "mps" if torch.backends.mps.is_available() else "cpu"
MODEL, DECODE_ONE_TOKEN = init_model(args.checkpoint, DEVICE, torch.bfloat16, compile=False)
CODEC = load_codec("modded_dac_vq", f"{args.checkpoint}/codec.pth", device=DEVICE)
print(f"[worker] ready on {DEVICE} in {time.time()-t0:.0f}s", flush=True)

_LOCK = threading.Lock()  # one generation at a time (single model instance)


def synthesize(text: str) -> bytes:
    with _LOCK:
        codes = None
        for resp in generate_long(
            model=MODEL,
            device=DEVICE,
            decode_one_token=DECODE_ONE_TOKEN,
            text=text,
            num_samples=1,
            max_new_tokens=0,
            top_p=0.8,
            repetition_penalty=1.1,
            temperature=0.8,
            compile=False,
            iterative_prompt=True,
            chunk_length=300,
            prompt_text=[],
            prompt_tokens=[],
        ):
            if resp.action == "sample":
                codes = resp.codes
        if codes is None:
            raise RuntimeError("no codes generated")
        indices = codes.to(DEVICE).long()
        if indices.ndim == 2:
            indices = indices[None]
        feature_lengths = torch.tensor([indices.shape[-1]], device=DEVICE)
        with torch.no_grad():
            audio, _ = CODEC.decode(indices=indices, feature_lengths=feature_lengths)
        wav = audio[0, 0].float().cpu().numpy()
    buf = io.BytesIO()
    sf.write(buf, wav, CODEC.sample_rate, format="WAV", subtype="PCM_16")
    return buf.getvalue()


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *a):  # quiet default request logging
        pass

    def _json(self, code: int, obj: dict):
        body = json.dumps(obj).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.path == "/health":
            self._json(200, {"ok": True, "device": DEVICE, "model": "fish-speech-luxembourgish"})
        else:
            self._json(404, {"error": "not found"})

    def do_POST(self):
        if self.path != "/tts":
            self._json(404, {"error": "not found"})
            return
        try:
            n = int(self.headers.get("Content-Length", 0))
            req = json.loads(self.rfile.read(n) or b"{}")
            text = (req.get("text") or "").strip()
            if not text:
                self._json(400, {"error": "empty text"})
                return
            t0 = time.time()
            wav = synthesize(text)
            print(f"[worker] tts {time.time()-t0:.1f}s  '{text[:60]}'", flush=True)
            self.send_response(200)
            self.send_header("Content-Type", "audio/wav")
            self.send_header("Content-Length", str(len(wav)))
            self.end_headers()
            self.wfile.write(wav)
        except Exception as e:  # report, don't die
            print(f"[worker] ERROR: {e}", flush=True)
            self._json(500, {"error": str(e)})


if __name__ == "__main__":
    print(f"[worker] listening on http://{args.host}:{args.port}", flush=True)
    ThreadingHTTPServer((args.host, args.port), Handler).serve_forever()
