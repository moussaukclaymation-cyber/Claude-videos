# Word-level transcription with faster-whisper (model "small", CPU int8; downloads once ~460 MB).
# usage: python tools/tx.py <media> <out.json> <lang: en|fr|es|pt|de|it...> ["names prompt"]
# prints the text + words/min. Audio is decoded with ffmpeg (PATH or env FFMPEG).
import json, os, shutil, subprocess, sys
import numpy as np
from faster_whisper import WhisperModel
FF = os.environ.get("FFMPEG") or shutil.which("ffmpeg")
args = [a for a in sys.argv[1:] if a != "--times"]
media, out, lang = args[0], args[1], args[2]
prompt = args[3] if len(args) > 3 else None
raw = subprocess.run([FF, "-v", "error", "-i", media, "-ac", "1", "-ar", "16000", "-f", "f32le", "-"], capture_output=True).stdout
a = np.frombuffer(raw, dtype="float32")
m = WhisperModel(os.environ.get("WHISPER_MODEL", "small"), device="cpu", compute_type="int8", cpu_threads=2)
segs, _ = m.transcribe(a, language=lang, word_timestamps=True, initial_prompt=prompt)
W = [{"w": w.word.strip(), "s": round(w.start, 3), "e": round(w.end, 3)} for s in segs for w in s.words]
os.makedirs(os.path.dirname(out) or ".", exist_ok=True)
json.dump(W, open(out, "w", encoding="utf8"), ensure_ascii=False, indent=0)
dur = (W[-1]["e"] - W[0]["s"]) if W else 1
print(f"{len(a)/16000:.2f}s audio, {len(W)} words, {len(W)/dur*60:.0f} wpm")
print(" ".join(f"{x['w']}@{x['s']}" for x in W) if "--times" in sys.argv else " ".join(x["w"] for x in W))
