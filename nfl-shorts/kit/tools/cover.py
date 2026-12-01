# Two thumbnails from a rendered shot (no captions): 9:16 1080x1920 and 3:4 1080x1440.
# usage: python tools/cover.py <shots/sNN.mp4> <time_in_shot> "LINE 1 (white)" "LINE 2 (red)" [circle_x circle_y radius]
# circle coords are in 3:4 cover pixels (1080x1440). Example: python tools/cover.py shots/s01.mp4 0.9 "HE FAKED" "THE SPIKE" 470 700 150
import os, shutil, subprocess, sys
from PIL import Image, ImageDraw, ImageFont
FF = os.environ.get("FFMPEG") or shutil.which("ffmpeg")
shot, t, l1, l2 = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4]
circ = [int(x) for x in sys.argv[5:8]] if len(sys.argv) >= 8 else None
os.makedirs("cover", exist_ok=True)
subprocess.run([FF, "-v", "error", "-y", "-ss", t, "-i", shot, "-frames:v", "1", "cover/raw.png"], check=True)
im = Image.open("cover/raw.png").convert("RGB")
F = "fonts/Montserrat-BlackItalic.ttf"
def fit(d, s, maxw, size):
    while size > 60:
        f = ImageFont.truetype(F, size)
        if d.textlength(s, font=f) <= maxw: return f
        size -= 6
    return ImageFont.truetype(F, size)
def deco(img, oy):
    d = ImageDraw.Draw(img)
    if circ:
        cx, cy, r = circ[0], circ[1] + oy, circ[2]
        d.ellipse([cx - r, cy - r, cx + r, cy + r], outline=(230, 20, 20), width=12)
    for s, y, col in ((l1, 250, "white"), (l2, 410, (230, 20, 20))):
        f = fit(d, s, 960, 150)
        d.text((540, y + oy), s, font=f, fill=col, anchor="mm", stroke_width=10, stroke_fill="black")
    return img
deco(im.copy(), 240).save("cover/cover-9x16.jpg", quality=93)
deco(im.crop((0, 240, 1080, 1680)), 0).save("cover/cover-3x4.jpg", quality=93)
print("cover/cover-9x16.jpg cover/cover-3x4.jpg")
