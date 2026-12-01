# NFL Champions-style Short — montage engine (do not edit per episode; edit episode.py)
# Run from the episode folder:  python build.py [shots|ass|audio|final|all]
#   ONLY=3,7 python build.py shots   -> re-render only shots 3 and 7
# Needs: ffmpeg + ffprobe (PATH or env FFMPEG / FFPROBE), Python 3.10+, numpy, pillow
import importlib.util, json, os, re, shutil, subprocess, sys
import numpy as np
from PIL import Image

FF = os.environ.get("FFMPEG") or shutil.which("ffmpeg")
FP = os.environ.get("FFPROBE") or shutil.which("ffprobe")
if not FF or not FP: sys.exit("ffmpeg/ffprobe not found: put them on PATH or set FFMPEG / FFPROBE")

spec = importlib.util.spec_from_file_location("episode", os.path.join(os.getcwd(), "episode.py"))
E = importlib.util.module_from_spec(spec); spec.loader.exec_module(E)

W, H, FG_Y, FG_H = 1080, 1920, 240, 1440        # 9:16 canvas, 3:4 footage band at y=240
TEMPO = getattr(E, "TEMPO", 1.1)

_dims = {}
def dims(key):
    if key not in _dims:
        out = subprocess.run([FP, "-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height",
                              "-of", "csv=p=0", E.SOURCES[key]], capture_output=True, text=True).stdout.strip()
        w, h = out.split(",")[:2]; _dims[key] = (int(w), int(h))
    return _dims[key]

# ---- words / timeline -------------------------------------------------------
HOOK = E.HOOK["dur"]
words = []
for w in json.load(open(E.VO_WORDS, encoding="utf8")):
    t = w["w"].strip()
    if not t: continue
    if t[0] in "-–" and words:                          # "24" "-21" -> "24-21"
        words[-1]["w"] += t; words[-1]["e"] = HOOK + w["e"] / TEMPO; continue
    words.append({"w": t, "s": HOOK + w["s"] / TEMPO, "e": HOOK + w["e"] / TEMPO})
VO_END = words[-1]["e"] + 0.15
END0 = VO_END
TOTAL = END0 + E.END["dur"]

def norm(t): return re.sub(r"[^\w'-]", "", t.lower())
TOK = [norm(w["w"]) for w in words]

def at(phrase):
    """'the jets' -> start time of that word sequence in the VO; 'clock#2' = 2nd occurrence."""
    occ = 1
    if "#" in phrase: phrase, occ = phrase.split("#"); occ = int(occ)
    seq = [norm(x) for x in phrase.split()]
    n = 0
    for i in range(len(TOK) - len(seq) + 1):
        if TOK[i:i + len(seq)] == seq:
            n += 1
            if n == occ: return words[i]["s"]
    raise KeyError(f"phrase not found in VO words: {phrase!r} (occurrence {occ})")

def T(x):
    if isinstance(x, (int, float)): return float(x)
    m = re.fullmatch(r"(VO|END)([+-][\d.]+)?", x)
    if m: return (HOOK if m.group(1) == "VO" else END0) + float(m.group(2) or 0)
    return at(x)

capw = [{"w": a, "s": s, "e": e} for a, s, e in E.HOOK["caps"]] + words + \
       [{"w": a, "s": END0 + s, "e": END0 + e} for a, s, e in E.END["caps"]]

S = E.SHOTS
for i, s in enumerate(S):
    s["t0"] = T(s["at"])
for i, s in enumerate(S):
    s["t1"] = S[i + 1]["t0"] if i + 1 < len(S) else TOTAL
    s["d"] = s["t1"] - s["t0"]
    assert s["d"] > 0.2, f"shot {i} too short / cuts out of order ({s['d']:.2f}s)"
    s.setdefault("file", E.DEFAULT_SOURCE); s.setdefault("sp", 1.0); s.setdefault("z", 1.0)
    s.setdefault("cx", .5); s.setdefault("cy", .5); s.setdefault("k", (1.0, 1.08))

# ---- geometry ---------------------------------------------------------------
def geom(s):
    SW, SH = dims(s["file"])
    w, h = SH * 0.75 / s["z"], SH / s["z"]
    if w > SW: w, h = SW / s["z"], SW / s["z"] / 0.75          # source narrower than 3:4
    x0 = min(max(s["cx"] * SW - w / 2, 0), SW - w); y0 = min(max(s["cy"] * SH - h / 2, 0), SH - h)
    return x0, y0, w, h

def kexpr(s):
    if "punch" in s:                                    # step zoom-in on each listed word
        ts_ = [T(p) - s["t0"] for p in s["punch"]]
        e = "1.0"
        for n, t in enumerate(ts_):
            e = f"if(gte(t,{t:.3f}),{1.0 + 0.12 * (n + 1):.2f},{e})"
        return e, lambda t: 1.0 + 0.12 * sum(t >= x for x in ts_)
    k0, k1 = s["k"]
    return f"({k0}+({k1}-{k0})*t/{s['d']:.3f})", lambda t: k0 + (k1 - k0) * t / s["d"]

def anchor_px(s):
    if "anchor" not in s: return W / 2, FG_H / 2
    SW, SH = dims(s["file"]); x0, y0, w, h = geom(s)
    return (s["anchor"][0] * SW - x0) / w * W, (s["anchor"][1] * SH - y0) / h * FG_H

def to_out(s, fx, fy, t):
    SW, SH = dims(s["file"]); x0, y0, w, h = geom(s)
    px = (fx * SW - x0) / w * W; py = (fy * SH - y0) / h * FG_H
    ax, ay = anchor_px(s); k = kexpr(s)[1](t)
    return ax + (px - ax) * k, FG_Y + ay + (py - ay) * k

def spot_png():
    if os.path.exists("assets/spot.png"): return
    os.makedirs("assets", exist_ok=True)
    yy, xx = np.mgrid[0:FG_H * 2, 0:W * 2]
    r = np.hypot(xx - W, yy - FG_H)
    a = np.clip((r - 230) / 380, 0, 1) * 0.72
    img = np.zeros((FG_H * 2, W * 2, 4), np.uint8); img[..., 3] = (a * 255).astype(np.uint8)
    Image.fromarray(img, "RGBA").save("assets/spot.png")

# ---- shots ------------------------------------------------------------------
def render_shots():
    spot_png(); os.makedirs("shots", exist_ok=True)
    only = [int(x) for x in os.environ.get("ONLY", "").split(",") if x]
    for i, s in enumerate(S):
        if only and i not in only: continue
        SW, SH = dims(s["file"]); x0, y0, w, h = geom(s)
        ke, _ = kexpr(s); ax, ay = anchor_px(s)
        speed = f"setpts=(PTS-STARTPTS)/{s['sp']}," + \
                ("minterpolate=fps=60:mi_mode=mci:mc_mode=aobmc:vsbmc=1," if s["sp"] < 0.9 else "fps=60,")
        fg = (f"[a]crop={w:.0f}:{h:.0f}:{x0:.0f}:{y0:.0f},scale={W}:{FG_H},"
              f"scale=w='trunc({W}*{ke}/2)*2':h='trunc({FG_H}*{ke}/2)*2':eval=frame,"
              f"crop={W}:{FG_H}:x='(iw-{W})*{ax / W:.4f}':y='(ih-{FG_H})*{ay / FG_H:.4f}',"
              f"eq=saturation=1.12:contrast=1.06" + (f",{E.GRADE}" if getattr(E, "GRADE", "") else "") + "[fg0]")
        inputs = ["-ss", f"{s['src']}", "-t", f"{s['d'] * s['sp'] + 0.1:.3f}", "-i", E.SOURCES[s["file"]]]
        if "spot" in s:
            sx, sy = to_out(s, *s["spot"], 0)
            inputs += ["-loop", "1", "-i", "assets/spot.png"]
            fg += f";[fg0][1:v]overlay=x={sx - W:.0f}:y={sy - FG_Y - FG_H:.0f}:shortest=1[fg]"
        else:
            fg += ";[fg0]null[fg]"
        bw = min(SH * W / H, SW)
        bg = f"[b]crop={bw:.0f}:{SH}:{(SW - bw) / 2:.0f}:0,scale={W}:{H},boxblur=40:4,eq=brightness=-0.06:saturation=1.1[bg]"
        fc = f"[0:v]{speed}split[a][b];{fg};{bg};[bg][fg]overlay=0:{FG_Y},format=yuv420p[v]"
        subprocess.run([FF, "-v", "error", "-y", *inputs, "-filter_complex", fc, "-map", "[v]", "-t", f"{s['d']:.4f}",
                        "-r", "60", "-c:v", "libx264", "-preset", "veryfast", "-crf", "17", f"shots/s{i:02d}.mp4"], check=True)
        print(f"shot {i:02d}  {s['t0']:6.2f}-{s['t1']:6.2f}  ({s['d']:.2f}s)  src {s['file']}@{s['src']}", flush=True)
    with open("shots/list.txt", "w") as f:
        for i in range(len(S)): f.write(f"file 's{i:02d}.mp4'\n")
    subprocess.run([FF, "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", "shots/list.txt", "-c", "copy",
                    "shots/base.mp4"], check=True)

# ---- ASS: captions + stickers -------------------------------------------------
RED = "&H1414E6&"                                       # BGR of #E61414
def ts(t):
    t = max(t, 0); return f"{int(t // 3600)}:{int(t % 3600 // 60):02d}:{t % 60:05.2f}"

def circle(r):
    k = r * 0.5523
    return (f"m 0 {-r:.0f} b {k:.0f} {-r:.0f} {r:.0f} {-k:.0f} {r:.0f} 0 b {r:.0f} {k:.0f} {k:.0f} {r:.0f} 0 {r:.0f} "
            f"b {-k:.0f} {r:.0f} {-r:.0f} {k:.0f} {-r:.0f} 0 b {-r:.0f} {-k:.0f} {-k:.0f} {-r:.0f} 0 {-r:.0f}")

def chunks(ws):                                         # 1-2 words per caption, break on punctuation
    out, cur = [], []
    for w in ws:
        cur.append(w)
        txt = " ".join(x["w"] for x in cur).strip(",.")
        end = w["w"][-1] in ",.!?;:"
        if len(cur) == 2 or end or len(txt) > 9:
            if len(cur) == 2 and len(txt) > 13:
                out.append([cur[0]]); cur = [cur[1]]
                if end: out.append(cur); cur = []
                continue
            out.append(cur); cur = []
    if cur: out.append(cur)
    return out

def write_ass():
    L = ["[Script Info]", "ScriptType: v4.00+", f"PlayResX: {W}", f"PlayResY: {H}", "WrapStyle: 2", "",
         "[V4+ Styles]",
         "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
         "Style: Cap,Montserrat ExtraBold,60,&H00FFFFFF,&H00FFFFFF,&H00000000,&H90000000,0,-1,0,0,100,100,0,0,1,1.2,3,5,0,0,0,1",
         f"Style: Lab,Montserrat Black,88,{RED[:-1].replace('&H', '&H00')},&H00FFFFFF,&H00000000,&H00000000,0,-1,0,0,100,100,0,0,1,5,0,5,0,0,0,1",
         "Style: Shp,Arial,20,&H001414E6,&H001414E6,&H001414E6,&H00000000,0,0,0,0,100,100,0,0,1,0,0,7,0,0,0,1",
         "", "[Events]", "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text"]
    ch = chunks(capw)
    for i, c in enumerate(ch):
        t0 = c[0]["s"]; t1 = ch[i + 1][0]["s"] if i + 1 < len(ch) else TOTAL
        if c[-1]["e"] + 0.6 < t1: t1 = c[-1]["e"] + 0.35
        txt = " ".join(x["w"] for x in c).replace(",", "").replace(".", "")
        L.append(f"Dialogue: 5,{ts(t0)},{ts(t1)},Cap,,0,0,0,,{{\\pos(540,1085)}}{txt}")
    for s in S:
        a, b = s["t0"], s["t1"]
        for m in s.get("marks", []):
            if m[0] == "circle":                        # ("circle", x, y, radius_px [, x_end, y_end])
                e = m[4:6] if len(m) >= 6 else m[1:3]
                (x1, y1), (x2, y2) = to_out(s, m[1], m[2], 0), to_out(s, e[0], e[1], s["d"])
                r = m[3] * kexpr(s)[1](s["d"] / 2)
                L.append(f"Dialogue: 3,{ts(a)},{ts(b)},Shp,,0,0,0,,{{\\an7\\move({x1:.0f},{y1:.0f},{x2:.0f},{y2:.0f})\\1a&HFF&\\bord7\\3c{RED}\\shad0\\p1}}{circle(r)}")
            elif m[0] == "tri":                         # ("tri", x, y [, x_end, y_end]) tip points DOWN at (x,y)
                e = m[3:5] if len(m) >= 5 else m[1:3]
                (x1, y1), (x2, y2) = to_out(s, m[1], m[2], 0), to_out(s, e[0], e[1], s["d"])
                L.append(f"Dialogue: 3,{ts(a)},{ts(b)},Shp,,0,0,0,,{{\\an7\\move({x1:.0f},{y1:.0f},{x2:.0f},{y2:.0f})\\1c{RED}\\bord3\\3c&H000000&\\shad0\\p1}}m -26 -44 l 26 -44 l 0 0")
        if "label" in s:                                # ("*Fake Spike*", x, y)
            txt, fx, fy = s["label"]
            x, y = to_out(s, fx, fy, 0)
            L.append(f"Dialogue: 4,{ts(a)},{ts(b)},Lab,,0,0,0,,{{\\pos({min(max(x, 300), 780):.0f},{max(y, 330):.0f})}}{txt}")
        if "flash" in s:                                # red flash on a VO word
            f = T(s["flash"])
            L.append(f"Dialogue: 2,{ts(f)},{ts(f + 0.3)},Shp,,0,0,0,,{{\\an7\\pos(0,0)\\1c&H1010E0&\\1a&H50&\\bord0\\fad(0,120)\\p1}}m 0 0 l {W} 0 l {W} {H} l 0 {H}")
    open("subs.ass", "w", encoding="utf8").write("\n".join(L) + "\n")
    print(f"ass ok: {len(ch)} captions, total {TOTAL:.2f}s, VO {HOOK:.2f}-{VO_END:.2f}s")

# ---- audio: commentator hook -> VO alone (original MUTED) -> commentator ending; NO SFX, NO music
def audio():
    ins = ["-ss", f"{E.HOOK['start']}", "-t", f"{HOOK}", "-i", E.SOURCES[E.HOOK["file"]],
           "-i", "vo/vo.wav",
           "-ss", f"{E.END['start']}", "-t", f"{E.END['dur']}", "-i", E.SOURCES[E.END["file"]]]
    d0, d1 = int(HOOK * 1000), int(END0 * 1000)
    fc = [f"[0:a]afade=t=out:st={HOOK - 0.15:.3f}:d=0.15[h]",
          f"[1:a]atempo={TEMPO},adelay={d0}|{d0}[v]",
          f"[2:a]afade=t=in:d=0.1,afade=t=out:st={E.END['dur'] - 0.3:.3f}:d=0.3,adelay={d1}|{d1}[e]",
          f"[h][v][e]amix=inputs=3:normalize=0,apad,atrim=0:{TOTAL:.3f},loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000[out]"]
    subprocess.run([FF, "-v", "error", "-y", *ins, "-filter_complex", ";".join(fc), "-map", "[out]", "-c:a", "pcm_s16le",
                    "mix.wav"], check=True)
    print("audio ok")

def final():
    out = getattr(E, "OUTPUT", "final.mp4")
    subprocess.run([FF, "-v", "error", "-y", "-i", "shots/base.mp4", "-i", "mix.wav", "-vf", "subtitles=subs.ass:fontsdir=fonts",
                    "-map", "0:v", "-map", "1:a", "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p",
                    "-c:a", "aac", "-b:a", "192k", "-shortest", "-movflags", "+faststart", out], check=True)
    print("final ok ->", out)

if __name__ == "__main__":
    step = sys.argv[1] if len(sys.argv) > 1 else "all"
    if step == "plan":
        for i, s in enumerate(S): print(f"{i:02d} {s['t0']:6.2f}-{s['t1']:6.2f} {s['d']:.2f}s   {s['file']}@{s['src']} sp{s['sp']}")
        print(f"TOTAL {TOTAL:.2f}s"); sys.exit()
    if step in ("shots", "all"): render_shots()
    if step in ("ass", "all"): write_ass()
    if step in ("audio", "all"): audio()
    if step in ("final", "all"): final()
