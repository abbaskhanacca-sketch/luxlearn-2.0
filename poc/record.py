"""POC: record yourself, then transcribe with the uni.lu Whisper model.

Run interactively in YOUR terminal so macOS grants mic permission:
    poc/.venv/bin/python poc/record.py            # records 6s
    poc/.venv/bin/python poc/record.py 8          # records 8s
Speak Luxembourgish after the countdown.
"""
import os, sys, time
os.environ.setdefault("HF_HOME", os.path.join(os.path.dirname(__file__), ".hf_cache"))
import numpy as np, soundfile as sf, sounddevice as sd
from transformers import pipeline

SECS = float(sys.argv[1]) if len(sys.argv) > 1 else 6.0
SR = 16000
WAV = os.path.join(os.path.dirname(__file__), "my_voice.wav")

for n in (3, 2, 1):
    print(f"recording in {n}...", flush=True); time.sleep(1)
print(f"🎙  SPEAK NOW ({SECS:.0f}s) ...", flush=True)
audio = sd.rec(int(SECS * SR), samplerate=SR, channels=1, dtype="float32")
sd.wait()
sf.write(WAV, audio.squeeze(), SR)
print(f"saved {WAV}", flush=True)

print("[asr] loading model + transcribing ...", flush=True)
asr = pipeline("automatic-speech-recognition",
               model="unilux/whisper-medium-v1-luxembourgish", chunk_length_s=30)
res = asr(WAV, generate_kwargs={"language": "lb", "task": "transcribe"})
print("\n[asr] I HEARD:", res["text"].strip())
