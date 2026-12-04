# Suit le filigrane "X.com/marfawe" (bande y 895-945) image par image -> wm_<clip>.json
import sys, subprocess, json, numpy as np
src, out = sys.argv[1], sys.argv[2]
FPS=25; Y0=895; H=50; W=1920
raw = subprocess.run(['ffmpeg','-v','error','-i',src,'-vf',f'fps={FPS},crop={W}:{H}:0:{Y0},format=gray','-f','rawvideo','-'],capture_output=True).stdout
fr = np.frombuffer(raw,np.uint8).reshape(-1,H,W).astype(np.float32)
# gabarit depuis action.mp4 t=3.0 : texte x 268-582, y 905-937
tpl = subprocess.run(['ffmpeg','-v','error','-ss',sys.argv[4],'-i',sys.argv[3],'-frames:v','1','-vf',f'crop=320:{H}:{sys.argv[5]}:{Y0},format=gray','-f','rawvideo','-'],capture_output=True).stdout
tpl = np.frombuffer(tpl,np.uint8).reshape(H,320).astype(np.float32)
mask = tpl > 200
TW=320; res=[]
for i,f in enumerate(fr):
    f = f - np.median(f)
    pad = np.zeros((H,W+2*TW),np.float32); pad[:,TW:TW+W]=f
    best=(-1e9,0)
    for x in range(-TW+40, W-40, 3):
        win = pad[:, x+TW:x+2*TW]
        s = win[mask].mean() - win[~mask].mean()
        if s>best[0]: best=(s,x)
    # affinage
    x0=best[1]
    for x in range(x0-3,x0+4):
        win = pad[:, x+TW:x+2*TW]
        if win.shape[1]<TW: continue
        s = win[mask].mean() - win[~mask].mean()
        if s>best[0]: best=(s,x)
    res.append({'t':round(i/FPS,3),'x':best[1],'s':round(float(best[0]),1)})
json.dump(res,open(out,'w'))
for r in res[::5]: print(r['t'],r['x'],r['s'])
