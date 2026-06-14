"""Measure warm inference latency for the local speech loop (models kept in RAM)."""
import os, time
os.environ.setdefault("HF_HOME", os.path.join(os.path.dirname(__file__), ".hf_cache"))
from huggingface_hub import hf_hub_download
from TTS.utils.synthesizer import Synthesizer
from transformers import pipeline

print("loading models (one-time)...", flush=True)
t=time.time()
repo="denZLS/luxembourgish-male-vits-tts"
synth=Synthesizer(tts_checkpoint=hf_hub_download(repo,"checkpoint_53442.pth"),
                  tts_config_path=hf_hub_download(repo,"config.json"), use_cuda=False)
asr=pipeline("automatic-speech-recognition",
             model="unilux/whisper-medium-v1-luxembourgish", chunk_length_s=30)
print(f"  model load: {time.time()-t:.1f}s (paid once at startup)\n", flush=True)

S="ech hunn dräi kanner an ech schaffen zu lëtzebuerg."
synth.save_wav(synth.tts(S.lower()), "poc/_b.wav")            # warmup
asr("poc/_b.wav", generate_kwargs={"language":"lb","task":"transcribe"})  # warmup

for i in range(3):
    t=time.time(); synth.save_wav(synth.tts(S.lower()), "poc/_b.wav"); tt=time.time()-t
    t=time.time(); asr("poc/_b.wav", generate_kwargs={"language":"lb","task":"transcribe"}); ta=time.time()-t
    print(f"  run {i+1}:  TTS {tt:.2f}s   |   ASR {ta:.2f}s", flush=True)
