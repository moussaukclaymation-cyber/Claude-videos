# Shorten every pause of a voice take: pauses longer than MAXP s are cut down to KEEP s.
# usage: python tools/desilence.py in.wav out.wav [maxp=0.14] [keep=0.07] [thresh_db=-40]
import sys, numpy as np, soundfile as sf
a, sr = sf.read(sys.argv[1], dtype="float32")
if a.ndim > 1: a = a.mean(1)
MAXP = float(sys.argv[3]) if len(sys.argv) > 3 else 0.14
KEEP = float(sys.argv[4]) if len(sys.argv) > 4 else 0.07
TH = 10 ** ((float(sys.argv[5]) if len(sys.argv) > 5 else -40) / 20)
hop = int(sr * 0.01); n = len(a) // hop
rms = np.sqrt(np.mean(a[: n * hop].reshape(n, hop) ** 2, 1))
loud = rms > TH * np.abs(a).max()
segs, k = [], 0
while k < n:
    j = k
    while j < n and loud[j] == loud[k]: j += 1
    segs.append((loud[k], k * hop, j * hop)); k = j
out, cut = [], 0.0
for is_loud, s, e in segs:
    d = (e - s) / sr
    if not is_loud and d > MAXP:
        h = int(KEEP * sr / 2); out.append(a[s:s + h]); out.append(a[e - h:e]); cut += d - KEEP
    else: out.append(a[s:e])
y = np.concatenate(out); sf.write(sys.argv[2], y, sr)
print(f"{len(a)/sr:.1f}s -> {len(y)/sr:.1f}s (cut {cut:.1f}s)")
