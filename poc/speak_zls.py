"""POC: synthesize Luxembourgish with the official ZLS Coqui VITS voice."""
import os, sys
os.environ.setdefault("HF_HOME", os.path.join(os.path.dirname(__file__), ".hf_cache"))
from huggingface_hub import hf_hub_download
from TTS.utils.synthesizer import Synthesizer

TEXT = sys.argv[1] if len(sys.argv) > 1 else "Moien, ech léiere Lëtzebuergesch fir den Sproochentest."
OUT = sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.dirname(__file__), "zls_sample.wav")

repo = "denZLS/luxembourgish-male-vits-tts"
print("[zls] fetching model files ...", flush=True)
ckpt = hf_hub_download(repo, "checkpoint_53442.pth")
cfg  = hf_hub_download(repo, "config.json")

print("[zls] loading synthesizer ...", flush=True)
synth = Synthesizer(tts_checkpoint=ckpt, tts_config_path=cfg, use_cuda=False)

print(f"[zls] synthesizing: {TEXT!r}", flush=True)
wav = synth.tts(TEXT.lower())  # model vocab is lowercase-only
synth.save_wav(wav, OUT)
print(f"[zls] wrote {OUT}", flush=True)
