# Contact sheet with timestamps, to read a clip frame by frame.
# usage: python tools/sheet.py <video> <out.jpg> [fps=1] [start=0] [dur=all] [cols=8] [thumb_w=240]
# One image holds cols x rows thumbs; for long clips use fps=1, for a key moment fps=4 with start/dur.
import os, shutil, subprocess, sys, math
FF = os.environ.get("FFMPEG") or shutil.which("ffmpeg"); FP = os.environ.get("FFPROBE") or shutil.which("ffprobe")
v, out = sys.argv[1], sys.argv[2]
fps = float(sys.argv[3]) if len(sys.argv) > 3 else 1; st = float(sys.argv[4]) if len(sys.argv) > 4 else 0
du = sys.argv[5] if len(sys.argv) > 5 else None; cols = int(sys.argv[6]) if len(sys.argv) > 6 else 8
tw = int(sys.argv[7]) if len(sys.argv) > 7 else 240
if du is None or du == "all":
    du = float(subprocess.run([FP, "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", v], capture_output=True, text=True).stdout) - st
rows = max(1, math.ceil(float(du) * fps / cols))
font = "fonts/Montserrat-ExtraBoldItalic.ttf"
dt = rf"drawtext=fontfile={font}:text='%{{pts\:hms}}':x=4:y=4:fontsize={tw//13}:fontcolor=yellow:box=1:boxcolor=black," if os.path.exists(font) else ""
vf = f"setpts=PTS-STARTPTS+{st}/TB,fps={fps},scale={tw}:-2,{dt}tile={cols}x{rows}"
subprocess.run([FF, "-v", "error", "-y", "-ss", str(st), "-t", str(du), "-i", v, "-vf", vf, "-frames:v", "1", out], check=True)
print(out, f"{cols}x{rows}")
