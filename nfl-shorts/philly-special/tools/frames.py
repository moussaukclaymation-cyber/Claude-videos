# Gridded frames (10x10 grid = 0.1 steps) to read exact source FRACTIONS for crops / circles / triangles.
# usage: python tools/frames.py <video> <out.png> t1 t2 t3 ...   (3 per row, 704x540 each)
import os, shutil, subprocess, sys, tempfile
FF = os.environ.get("FFMPEG") or shutil.which("ffmpeg")
v, out, times = sys.argv[1], sys.argv[2], sys.argv[3:]
font = "fonts/Montserrat-ExtraBoldItalic.ttf"
tmp = tempfile.mkdtemp(); files = []
for i, t in enumerate(times):
    dt = f",drawtext=fontfile={font}:text='{t}':x=6:y=6:fontsize=26:fontcolor=red:box=1:boxcolor=white" if os.path.exists(font) else ""
    f = os.path.join(tmp, f"{i:02d}.png")
    subprocess.run([FF, "-v", "error", "-y", "-ss", t, "-i", v, "-frames:v", "1", "-vf",
                    f"scale=704:540,drawgrid=w=70.4:h=54:t=1:c=yellow@0.5{dt}", f], check=True)
    files.append(f)
while len(files) % 3: files.append(files[-1])
args = sum([["-i", f] for f in files], [])
rows = len(files) // 3
fc = ";".join(f"[{3*r}][{3*r+1}][{3*r+2}]hstack=3[r{r}]" for r in range(rows))
fc += (";" + "".join(f"[r{r}]" for r in range(rows)) + f"vstack={rows}[o]") if rows > 1 else ""
subprocess.run([FF, "-v", "error", "-y", *args, "-filter_complex", fc, "-map", "[o]" if rows > 1 else "[r0]", out], check=True)
print(out)
