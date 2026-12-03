// build.js – Montage « analyse de but » format @kalaboch11
// Usage: node build.js                         -> brouillon (minutage estimé, sans voix)
//        node build.js voice_tight.wav words_tight.json -> vidéo finale
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

// =============================== CONFIG ===============================
const SRC = __dirname.replace(/\\/g, '/') + '/src.mp4';    // clip source 16:9 (1920x1080, 50 i/s)
const OUT_NAME = 'fermin_villarreal';                       // nom de sortie
const LOGO = '';                                            // pas de filigrane demandé
const WM_W = 240, WM_ALPHA = 0.35;
const GEO = {}, BLUR = {};
// Flous fixes : score, bandeau LIVE, hashtag ; + filigrane « X.com/marfawe » qui défile vers la gauche (période ~1912 px)
const FIXED = [[80, 40, 245, 140], [1550, 35, 300, 85], [1615, 985, 255, 65]];
const wmX = (t) => 550 - 100 * t;                           // bord gauche du filigrane diffuseur (mesuré)
function G(a, b) {
  const key = `E_${a}_${b}`;
  GEO[key] = { cw: 940, ch: 1080, cy: 0 };
  const rects = [...FIXED];
  for (const off of [0, 1912]) {
    let x0 = Math.round(wmX(b) - 20 + off), x1 = Math.round(wmX(a) + 335 + off);
    x0 = Math.max(0, x0); x1 = Math.min(1920, x1);
    if (x1 - x0 > 10) rects.push([x0, 885, x1 - x0, 75]);
  }
  BLUR[key] = rects;
  return key;
}
const BLOCKS = [
  // 0 – accroche : début de l'action, coupé bien avant la frappe (7,33 s)
  { text: 'This assist proves Lamine Yamal is the best player in the world.',
    segs: [{ k: 'clip', a: 0.0, b: 2.4, cx: 500, cx1: 450, g: G(0, 2.4), interp: true }] },
  // 1 – contexte : Raphinha porte le ballon
  { text: 'Minute sixty. Barça trail Villarreal two one, and Raphinha drives through midfield.',
    segs: [{ k: 'clip', a: 0.0, b: 0.6, speed: 0.4, cx: 500, cx1: 600, g: G(0, 0.6), interp: true },
           { k: 'freeze', t: 0.6, cx: 600, g: G(0.6, 0.6) }],
    stickers: [{ type: 'tri', at: { seg: 1, off: 0.05 }, x: 699, tip: 671, w: 34, h: 28 }] },
  // 2 – passe en tombant vers Yamal
  { text: 'He goes to ground, but the pass has already gone: Yamal has the ball on the right.',
    segs: [{ k: 'clip', a: 0.6, b: 2.0, speed: 0.5, cx: 600, cx1: 500, g: G(0.6, 2.0), interp: true },
           { k: 'freeze', t: 2.0, cx: 500, g: G(2.0, 2.0) }],
    stickers: [{ type: 'tri', at: { seg: 1, off: 0.05 }, x: 394, tip: 592, w: 34, h: 28 }] },
  // 3 – Yamal attaque son défenseur (plan rapproché) jusqu'au coin de la surface
  { text: 'Yamal attacks his defender at full speed and reaches the corner of the box.',
    segs: [{ k: 'clip', a: 2.0, b: 6.05, cx: 500, cx1: 700, g: G(2.0, 6.05) }] },
  // 4 – quatre joueurs de Villarreal autour de lui
  { text: 'Now look: four Villarreal players close him down.',
    segs: [{ k: 'freeze', t: 6.05, cx: 700, g: G(6.05, 6.05) }],
    stickers: [{ type: 'tri', at: { seg: 0, off: 0.05 }, x: 764, tip: 767, w: 34, h: 28 },
               { type: 'tri', at: { word: 2 }, x: 594, tip: 780, w: 34, h: 28 },
               { type: 'tri', at: { word: 2 }, x: 697, tip: 792, w: 34, h: 28 },
               { type: 'tri', at: { word: 2 }, x: 947, tip: 847, w: 34, h: 28 },
               { type: 'tri', at: { word: 2 }, x: 908, tip: 941, w: 30, h: 24 }] },
  // 5 – la passe entre eux
  { text: 'But Yamal slips the ball between them.',
    segs: [{ k: 'clip', a: 6.05, b: 6.9, cx: 700, cx1: 350, g: G(6.05, 6.9), interp: true }] },
  // 6 – Fermín au bord de la surface, Adeyemi dedans
  { text: 'Fermín López arrives at the edge of the box, with Adeyemi inside.',
    segs: [{ k: 'freeze', t: 6.9, cx: 350, g: G(6.9, 6.9) }],
    stickers: [{ type: 'tri', at: { word: 0 }, x: 780, tip: 1092, w: 34, h: 28 },
               { type: 'tri', at: { word: 10 }, x: 318, tip: 1025, w: 34, h: 28 }] },
  // 7 – rebond et frappe
  { text: 'Fermín lets the ball bounce, and shoots low.',
    segs: [{ k: 'clip', a: 6.9, b: 7.45, cx: 350, cx1: 300, g: G(6.9, 7.45), interp: true }] },
  // 8 – tension : plongeon du gardien, gel
  { text: 'The keeper dives at full stretch...',
    segs: [{ k: 'clip', a: 7.45, b: 7.75, speed: 0.3, cx: 300, g: G(7.45, 7.75), interp: true },
           { k: 'freeze', t: 7.75, cx: 300, g: G(7.75, 7.75) }],
    stickers: [{ type: 'circle', at: { seg: 1, off: 0.05 }, x: 433, y: 995, r: 24, th: 5 }] },
  // 9 – révélation : « Goal » quand le ballon franchit la ligne (~7,97 s)
  { text: "but he can't reach it. Goal for Barça!",
    segs: [{ k: 'clip', a: 7.75, b: 8.3, speed: 0.2, flex: 'trim', cx: 300, g: G(7.75, 8.3), interp: true }] },
  // 10 – conclusion : action entière
  { text: "A perfect counter: Raphinha's pass, Yamal's dribble, and Fermín's finish. Two two, what an assist from Lamine Yamal!", tail: 0.4,
    segs: [{ k: 'clip', a: 0.0, b: 8.3, cx: 500, cx1: 300, g: G(0, 8.3) }] },
];
// ======================================================================

const DIR = __dirname.replace(/\\/g, '/');
const TMP = DIR + '/tmp';
fs.mkdirSync(TMP, { recursive: true });
const [, , VOICE, WORDS] = process.argv;
const W = 1080, H = 1920, FG_Y = 340, FG_H = 1240, FPS = 30;

// ---- Minutage des mots ----
const clean = (w) => w.toLowerCase().replace(/[¡!¿?.,;:…"«»]/g, '').replace(/\.\.\./g, '');
let words = [];
if (WORDS) {
  const real = JSON.parse(fs.readFileSync(WORDS, 'utf8'));
  let i = 0;
  BLOCKS.forEach((b, bi) => b.text.split(/\s+/).forEach((w) => {
    const r = real[i++];
    if (!r) throw new Error('words.json trop court');
    words.push({ w: clean(w), start: r.start, end: r.end, block: bi });
  }));
  if (i !== real.length) throw new Error(`nombre de mots différent: script ${i} / voix ${real.length}`);
} else {
  let t = 0.15;
  BLOCKS.forEach((b, bi) => b.text.split(/\s+/).forEach((w) => {
    const d = 0.1 + 0.058 * clean(w).length;
    words.push({ w: clean(w), start: t, end: t + d, block: bi });
    t += d + 0.03;
    if (/[,]$/.test(w)) t += 0.18;
    if (/[.!]$/.test(w) || /\.\.\.$/.test(w)) t += 0.35;
  }));
}
// durée minimale par mot (les mots de durée nulle cassent le rendu ASS)
for (let i = 0; i < words.length; i++) {
  if (i > 0 && words[i].start < words[i - 1].start + 0.1) words[i].start = words[i - 1].start + 0.1;
  if (words[i].end < words[i].start + 0.1) words[i].end = words[i].start + 0.1;
}
BLOCKS.forEach((b, bi) => { b.words = words.filter((w) => w.block === bi); b.start = bi === 0 ? 0 : b.words[0].start - 0.08; });
BLOCKS.forEach((b, bi) => {
  const lastEnd = b.words[b.words.length - 1].end;
  b.adur = bi < BLOCKS.length - 1 ? BLOCKS[bi + 1].start - b.start : lastEnd - b.start + 0.3;
  b.dur = b.adur + (b.tail || 0);
});

// ---- Durées des segments ----
const q = (x) => Math.round(x * FPS) / FPS;
BLOCKS.forEach((b) => {
  let fixed = 0, flexSeg = null;
  b.segs.forEach((s) => {
    if (s.k === 'clip' && s.speed && s.flex !== 'trim') { s.dur = q((s.b - s.a) / s.speed); fixed += s.dur; }
    else flexSeg = s;
  });
  const rest = b.dur - fixed;
  if (!flexSeg) throw new Error('pas de segment flexible: ' + b.text);
  if (rest < 0.3) throw new Error('bloc trop court pour ses clips: ' + b.text + ' rest=' + rest.toFixed(2));
  flexSeg.dur = q(rest);
  if (flexSeg.k === 'clip' && flexSeg.flex === 'trim') flexSeg.b = flexSeg.a + flexSeg.dur * flexSeg.speed;
  else if (flexSeg.k === 'clip') flexSeg.speed = (flexSeg.b - flexSeg.a) / flexSeg.dur;
  let t = 0; b.segs.forEach((s) => { s.t0 = t; t += s.dur; }); b.qdur = t;
});
let acc = 0; BLOCKS.forEach((b) => { b.vstart = acc; acc += b.qdur; });
const TOTAL = acc;
if (process.env.PLAN) {
  BLOCKS.forEach((b, i) => console.log(i, b.vstart.toFixed(2), b.qdur.toFixed(2), b.segs.map((s) => `${s.k}:${(s.a ?? s.t)}-${s.b ?? ''} sp=${s.speed ? s.speed.toFixed(3) : '-'} d=${s.dur.toFixed(2)}`).join(' | ')));
  BLOCKS.forEach((b, i) => b.words.forEach((w, j) => console.log('  ', i, j, w.w, (b.vstart + w.start - b.start).toFixed(2))));
  process.exit(0);
}

// ---- Rendu des segments ----
const ff = (args) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...args], { stdio: 'inherit' });
function blurChain(regs) {
  const n = regs.length;
  let f = `split=${n + 1}[m0]${regs.map((_, i) => `[r${i}]`).join('')};`;
  regs.forEach(([x, y, w, h], i) => { f += `[r${i}]crop=${w}:${h}:${x}:${y},gblur=sigma=24:steps=3[b${i}];[m${i}][b${i}]overlay=${x}:${y}[m${i + 1}];`; });
  return f + `[m${n}]`;
}
function chain(s, durOut) {
  const g = GEO[s.g];
  const pre = blurChain(BLUR[s.g]) + 'null';
  const cx0 = s.cx, cx1 = s.cx1 ?? s.cx;
  const X = cx0 === cx1 ? `${cx0}` : `'${cx0}+(${cx1 - cx0})*min(t/${durOut.toFixed(4)}\\,1)'`;
  const bgW = Math.round(g.ch * 9 / 16 / 2) * 2;
  const BX = cx0 === cx1 ? `${Math.round(cx0 + g.cw / 2 - bgW / 2)}` : `'${cx0 + g.cw / 2 - bgW / 2}+(${cx1 - cx0})*min(t/${durOut.toFixed(4)}\\,1)'`;
  const interp = s.interp && s.speed < 0.75 ? `,minterpolate=fps=${FPS}:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1` : '';
  return `${pre},split=2[a][b];` +
    `[a]crop=${g.cw}:${g.ch}:${X}:${g.cy}${interp},scale=${W}:${FG_H}:flags=lanczos,fps=${FPS}[fg];` +
    `[b]crop=${bgW}:${g.ch}:${BX}:${g.cy},scale=${W}:${H},gblur=sigma=42,eq=brightness=-0.07:saturation=1.15,fps=${FPS}[bg];` +
    `[bg][fg]overlay=0:${FG_Y}:shortest=1,format=yuv420p,setsar=1[v]`;
}
const segFiles = []; let n = 0;
BLOCKS.forEach((b) => b.segs.forEach((s) => {
  const out = `${TMP}/seg_${String(n++).padStart(2, '0')}.mp4`;
  segFiles.push(out);
  if (process.env.REUSE && fs.existsSync(out)) return;
  if (s.k === 'freeze') {
    const png = `${TMP}/fz_${s.t}.png`;
    if (!fs.existsSync(png)) ff(['-ss', `${s.t}`, '-i', SRC, '-frames:v', '1', png]);
    ff(['-loop', '1', '-framerate', `${FPS}`, '-t', (s.dur + 0.2).toFixed(4), '-i', png, '-filter_complex', `[0:v]${chain(s, s.dur)}`,
      '-map', '[v]', '-frames:v', `${Math.round(s.dur * FPS)}`, '-c:v', 'libx264', '-crf', '16', '-preset', 'medium', '-r', `${FPS}`, out]);
  } else {
    ff(['-ss', `${s.a}`, '-t', `${(s.b - s.a + 0.1).toFixed(4)}`, '-i', SRC,
      '-filter_complex', `[0:v]setpts=(PTS-STARTPTS)/${s.speed.toFixed(5)},${chain(s, s.dur)}`, '-map', '[v]',
      '-frames:v', `${Math.round(s.dur * FPS)}`, '-c:v', 'libx264', '-crf', '16', '-preset', 'medium', '-r', `${FPS}`, '-an', out]);
  }
  console.log('segment', path.basename(out), s.k, s.dur.toFixed(2) + 's');
}));
fs.writeFileSync(`${TMP}/concat.txt`, segFiles.map((f) => `file '${f}'`).join('\n'));
ff(['-f', 'concat', '-safe', '0', '-i', `${TMP}/concat.txt`, '-c', 'copy', `${TMP}/base.mp4`]);

// ---- Sous-titres + stickers (ASS) ----
const ts = (t) => { t = Math.max(0, t); const h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60, s = t % 60; return `${h}:${String(m).padStart(2, '0')}:${s.toFixed(2).padStart(5, '0')}`; };
const RED = '&H2C26E3&', RED2 = '&H1A14D7&';
const ev = [];
const add = (t0, t1, txt, layer = 1, style = 'Shp') => { if (t1 - t0 >= 0.04) ev.push(`Dialogue: ${layer},${ts(t0)},${ts(t1)},${style},,0,0,0,,${txt}`); };
const pop = '\\fscx0\\fscy0\\t(0,110,\\fscx118\\fscy118)\\t(110,190,\\fscx100\\fscy100)';
const r1 = (v) => Math.round(v * 10) / 10;
function polyEv(pts, tags) {
  const mx = Math.min(...pts.map((p) => p[0])), my = Math.min(...pts.map((p) => p[1]));
  const rel = pts.map((p) => `${(p[0] - mx).toFixed(1)} ${(p[1] - my).toFixed(1)}`);
  return `{\\an7\\pos(${mx.toFixed(1)},${my.toFixed(1)})${tags}\\p1}m ${rel[0]} l ${rel.slice(1).join(' ')}{\\p0}`;
}
function blockTime(b, at) {
  if (at.word !== undefined) return b.vstart + (b.words[at.word].start - b.start);
  return b.vstart + b.segs[at.seg].t0 + (at.off || 0);
}
BLOCKS.forEach((b) => (b.stickers || []).forEach((st) => {
  const t0 = blockTime(b, st.at);
  const t1 = !st.until ? b.vstart + b.qdur : st.until.word !== undefined ? blockTime(b, st.until) : b.vstart + b.segs[st.until.seg].t0 + b.segs[st.until.seg].dur;
  if (st.type === 'tri') {
    const w = st.w || 50, h = st.h || 42;
    add(t0, t1, `{\\an2\\pos(${st.x},${st.tip})\\bord2\\3c&H10107A&\\shad0\\1c${RED}${pop}\\p1}m 0 0 l ${w} 0 l ${w / 2} ${h}{\\p0}`);
  } else if (st.type === 'circle') {
    const r = st.r, k = 0.5523 * r, d = 2 * r;
    const p = `m 0 ${r} b 0 ${r1(r - k)} ${r1(r - k)} 0 ${r} 0 b ${r1(r + k)} 0 ${d} ${r1(r - k)} ${d} ${r} b ${d} ${r1(r + k)} ${r1(r + k)} ${d} ${r} ${d} b ${r1(r - k)} ${d} 0 ${r1(r + k)} 0 ${r}`;
    add(t0, t1, `{\\an5\\pos(${st.x},${st.y})\\1a&HFF&\\bord${st.th || 6}\\3c${RED2}\\shad0${pop}\\p1}${p}{\\p0}`);
  } else if (st.type === 'down') {
    add(t0, t1, `{\\an2\\pos(${st.x},${st.tip})\\bord0\\shad0\\1c${RED2}${pop}\\p1}m 13 0 l 27 0 l 27 58 l 40 58 l 20 92 l 0 58 l 13 58{\\p0}`);
  } else if (st.type === 'dash') {
    const [x0, y0] = st.p0, [cx, cy] = st.c, [x2, y2] = st.p2;
    const P = (t) => [(1 - t) ** 2 * x0 + 2 * (1 - t) * t * cx + t * t * x2, (1 - t) ** 2 * y0 + 2 * (1 - t) * t * cy + t * t * y2];
    const pts = []; let L = 0, prev = P(0);
    for (let i = 0; i <= 400; i++) { const p = P(i / 400); L += Math.hypot(p[0] - prev[0], p[1] - prev[1]); pts.push([p, L]); prev = p; }
    const at = (s) => { for (let i = 1; i < pts.length; i++) if (pts[i][1] >= s) return { p: pts[i][0], d: Math.atan2(pts[i][0][1] - pts[i - 1][0][1], pts[i][0][0] - pts[i - 1][0][0]) }; return { p: pts[pts.length - 1][0], d: 0 }; };
    const DL = 26, GAP = 14, TH = 10, HEAD = 44, drawDur = 0.6;
    const nd = Math.floor((L - HEAD - 6 + GAP) / (DL + GAP));
    for (let i = 0; i < nd; i++) {
      const m = at(i * (DL + GAP) + DL / 2), tt = t0 + drawDur * (i / nd);
      const u = [Math.cos(m.d), Math.sin(m.d)], nn = [-u[1], u[0]], a = DL / 2 - TH / 2, rb = TH / 2, caps = [];
      for (const [sgn, a0] of [[1, -90], [-1, 90]]) {
        const c = [m.p[0] + sgn * u[0] * a, m.p[1] + sgn * u[1] * a];
        for (let k = 0; k <= 6; k++) { const th = (a0 + k * 30) * Math.PI / 180; caps.push([c[0] + rb * (Math.cos(th) * u[0] + Math.sin(th) * nn[0]), c[1] + rb * (Math.cos(th) * u[1] + Math.sin(th) * nn[1])]); }
      }
      add(tt, t1, polyEv(caps, '\\bord0\\shad1\\4a&HA0&\\1c&HFFFFFF&\\blur0.6'));
    }
    const dir = at(L - 1).d, u = [Math.cos(dir), Math.sin(dir)], nn = [-u[1], u[0]];
    const base = [x2 - u[0] * HEAD, y2 - u[1] * HEAD], hw = HEAD * 0.42;
    add(t0 + drawDur, t1, polyEv([[x2, y2], [base[0] + nn[0] * hw, base[1] + nn[1] * hw], [base[0] - nn[0] * hw, base[1] - nn[1] * hw]], '\\bord0\\shad1\\4a&HA0&\\1c&HFFFFFF&'));
  }
}));
// sous-titres mot à mot
BLOCKS.forEach((b) => b.words.forEach((w, i) => {
  const t0 = b.vstart + (w.start - b.start), nxt = b.words[i + 1];
  let t1 = nxt ? b.vstart + (nxt.start - b.start) : b.vstart + (w.end - b.start) + 0.12;
  t1 = Math.min(t1, b.vstart + (w.end - b.start) + 0.35, b.vstart + b.qdur);
  add(t0, t1, `{\\an5\\pos(540,1527)}${w.w}`, 2, 'Cap');
}));
fs.writeFileSync(`${TMP}/overlay.ass`, `[Script Info]
ScriptType: v4.00+
PlayResX: ${W}
PlayResY: ${H}
WrapStyle: 2
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Cap,Inter Black,56,&H00FFFFFF,&H00FFFFFF,&H00000000,&H90000000,0,0,0,0,100,100,0,0,1,0,3,5,0,0,0,1
Style: Shp,Inter Black,20,&H00FFFFFF,&H00FFFFFF,&H00000000,&H00000000,0,0,0,0,100,100,0,0,1,0,0,7,0,0,0,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
${ev.join('\n')}
`);

// ---- Rendu final (filigrane mobile + sous-titres + voix) ----
const OUT = `${DIR}/${OUT_NAME}${VOICE ? '_final' : '_brouillon'}.mp4`;
const subs = `subtitles=filename=tmp/overlay.ass:fontsdir=fonts`;
const args = ['-v', 'error', '-y', '-i', 'tmp/base.mp4'];
let fc, ai = null;
if (VOICE) {
  const list = [];
  BLOCKS.forEach((b, bi) => {                     // piste voix construite à part (évite le blocage ffmpeg)
    const piece = `${TMP}/a_${String(bi).padStart(2, '0')}.wav`;
    ff(['-ss', b.start.toFixed(3), '-t', Math.min(b.adur, b.qdur).toFixed(3), '-i', VOICE, '-af', 'apad', '-t', b.qdur.toFixed(4), '-ar', '48000', '-ac', '2', piece]);
    list.push(`file '${piece}'`);
  });
  fs.writeFileSync(`${TMP}/alist.txt`, list.join(String.fromCharCode(10)));
  ff(['-f', 'concat', '-safe', '0', '-i', `${TMP}/alist.txt`, '-af', 'loudnorm=I=-14:TP=-1.5', '-ar', '48000', `${TMP}/voice_track.wav`]);
  args.push('-i', 'tmp/voice_track.wav'); ai = 1;
}
if (LOGO) {
  const li = ai === null ? 1 : 2;
  args.push('-loop', '1', '-i', LOGO);
  fc = `[${li}:v]scale=${WM_W}:-1,format=rgba,colorchannelmixer=aa=${WM_ALPHA}[lg];` +
    `[0:v][lg]overlay=x='(W-w)/2+(W-w)/2*0.9*sin(2*PI*t/11)':y='(H-h)/2+(H-h)/2*0.85*sin(2*PI*t/7.3)':shortest=1[wm];[wm]${subs}[vout]`;
} else {
  fc = `[0:v]${subs}[vout]`;
}
args.push('-filter_complex', fc, '-map', '[vout]');
if (ai !== null) args.push('-map', `${ai}:a`, '-c:a', 'aac', '-b:a', '192k');
args.push('-c:v', 'libx264', '-crf', '17', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-t', TOTAL.toFixed(3), '-movflags', '+faststart', OUT);
execFileSync('ffmpeg', args, { cwd: DIR, stdio: 'inherit' });
fs.writeFileSync(`${TMP}/timeline.json`, JSON.stringify(BLOCKS.map((b) => ({ text: b.text, vstart: b.vstart, dur: b.qdur,
  segs: b.segs.map((s) => ({ k: s.k, a: s.a, b: s.b, t: s.t, speed: s.speed, t0: s.t0, dur: s.dur })) })), null, 1));
console.log('OK', OUT, 'durée', TOTAL.toFixed(2) + 's');
