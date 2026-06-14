"""POC: transcribe a Luxembourgish wav with the uni.lu Whisper model."""
import os, sys
os.environ.setdefault("HF_HOME", os.path.join(os.path.dirname(__file__), ".hf_cache"))
from transformers import pipeline

WAV = sys.argv[1] if len(sys.argv) > 1 else os.path.join(os.path.dirname(__file__), "zls_sample.wav")

print("[asr] loading unilux/whisper-medium-v1-luxembourgish ...", flush=True)
asr = pipeline("automatic-speech-recognition",
               model="unilux/whisper-medium-v1-luxembourgish",
               chunk_length_s=30)
print(f"[asr] transcribing {WAV} ...", flush=True)
res = asr(WAV, generate_kwargs={"language": "lb", "task": "transcribe"})
print("[asr] TEXT:", res["text"].strip())
