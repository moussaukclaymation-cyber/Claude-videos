// Montage "analyse d'action" façon @kalaboch11 – Bones Hyland vs Clippers (tir de la gagne)
// Usage: node build.js                      -> timing estimé (pas de voix)
//        node build.js voice.wav words.json -> timing réel (voix + minutage des mots)
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

const SRC = __dirname.replace(/\\/g, '/') + '/src/clip.mp4';
const DIR = __dirname.replace(/\\/g, '/');
const TMP = DIR + '/tmp';
fs.mkdirSync(TMP, { recursive: true });
const [, , VOICE, WORDS] = process.argv;
const FONT = 'Montserrat ExtraBold';

// ---- Géométrie -------------------------------------------------------------
const W = 1080, H = 1920, FG_Y = 340, FG_H = 1240;
const GEO = {
  E: { cw: 940, ch: 1080, cy: 0 },
  D: { cw: 750, ch: 856, cy: 0 },
};

// ---- Script et découpage -----------------------------------------------------
const BLOCKS = require('./blocks.js');

// ---- Minutage des mots ---------------------------------------------------------
const clean = (w) => w.toLowerCase().replace(/[¡!¿?.,;:…"]/g, '').replace(/\.\.\./g, '');
let words = [];
if (WORDS) {
  const real = JSON.parse(fs.readFileSync(WORDS, 'utf8'));
  let i = 0;
  BLOCKS.forEach((b, bi) => b.text.split(/\s+/).forEach((w) => {
    const r = real[i++];
    if (!r) throw new Error('words.json trop court');
    words.push({ w: clean(w), start: r.start, end: r.end, block: bi });
  }));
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
for (let i = 0; i < words.length; i++) {
  if (i > 0 && words[i].start < words[i - 1].start + 0.1) words[i].start = words[i - 1].start + 0.1;
  if (words[i].end < words[i].start + 0.1) words[i].end = words[i].start + 0.1;
}
BLOCKS.forEach((b, bi) => {
  const ws = words.filter((w) => w.block === bi);
  b.words = ws;
  b.start = bi === 0 ? 0 : ws[0].start - 0.08;
});
BLOCKS.forEach((b, bi) => {
  const lastEnd = b.words[b.words.length - 1].end;
  b.adur = bi < BLOCKS.length - 1 ? BLOCKS[bi + 1].start - b.start : lastEnd - b.start + 0.3;
  b.dur = b.adur + (b.tail || 0);
});

// ---- Durées des segments ---------------------------------------------------------
const FPS = 30;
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
  if (flexSeg.k === 'clip' && flexSeg.flex === 'trim') { flexSeg.b = flexSeg.a + flexSeg.dur * flexSeg.speed; }
  else if (flexSeg.k === 'clip') { flexSeg.speed = (flexSeg.b - flexSeg.a) / flexSeg.dur; }
  let t = 0;
  b.segs.forEach((s) => { s.t0 = t; t += s.dur; });
  b.qdur = t;
});
let acc = 0;
BLOCKS.forEach((b) => { b.vstart = acc; acc += b.qdur; });
const TOTAL = acc;

if (process.env.PLAN) {
  BLOCKS.forEach((b, bi) => console.log(bi, b.vstart.toFixed(2), b.qdur.toFixed(2), b.segs.map((s) => `${s.k}:${s.a ?? s.t}-${s.b ?? ''} sp=${s.speed ? s.speed.toFixed(2) : '-'} d=${s.dur.toFixed(2)}`).join(' | ')));
  console.log('TOTAL', TOTAL.toFixed(2));
  process.exit(0);
}

// ---- Rendu des segments -----------------------------------------------------------
const ff = (args) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...args], { stdio: 'inherit' });
// Zones floutées (coordonnées source 1920x1080) : bandeau de score TNT (plan en direct 0–4.67 s)
const BLUR = { E: [[478, 900, 1000, 125]] }; // bandeau de score (plans en direct uniquement)
function blurChain(regs) {
  const n = regs.length;
  if (!n) return '';
  let f = `split=${n + 1}[m0]${regs.map((_, i) => `[r${i}]`).join('')};`;
  regs.forEach(([x, y, w, h], i) => {
    f += `[r${i}]crop=${w}:${h}:${x}:${y},gblur=sigma=24:steps=3[b${i}];[m${i}][b${i}]overlay=${x}:${y}[m${i + 1}];`;
  });
  return f + `[m${n}]`;
}
function chain(s, durOut) {
  const g = GEO[s.g];
  const DELOGO = (s.blur ? blurChain(BLUR[s.g]) : '') + 'null';
  const cx0 = s.cx, cx1 = s.cx1 ?? s.cx;
  const X = cx0 === cx1 ? `${cx0}` : `'${cx0}+(${cx1 - cx0})*min(t/${durOut.toFixed(4)}\\,1)'`;
  const bgW = Math.round(g.ch * 9 / 16 / 2) * 2;
  const BX = cx0 === cx1 ? `${Math.round(cx0 + g.cw / 2 - bgW / 2)}` : `'${cx0 + g.cw / 2 - bgW / 2}+(${cx1 - cx0})*min(t/${durOut.toFixed(4)}\\,1)'`;
  const interp = s.interp && s.speed < 0.75 ? `,minterpolate=fps=${FPS}:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1` : '';
  return `${DELOGO},split=2[a][b];` +
    `[a]crop=${g.cw}:${g.ch}:${X}:${g.cy}${interp},scale=${W}:${FG_H}:flags=lanczos,fps=${FPS}[fg];` +
    `[b]crop=${bgW}:${g.ch}:${BX}:${g.cy},scale=${W}:${H},gblur=sigma=42,eq=brightness=-0.07:saturation=1.15,fps=${FPS}[bg];` +
    `[bg][fg]overlay=0:${FG_Y}:shortest=1,format=yuv420p,setsar=1[v]`;
}
const segFiles = [];
let n = 0;
BLOCKS.forEach((b) => b.segs.forEach((s) => {
  const out = `${TMP}/seg_${String(n++).padStart(2, '0')}.mp4`;
  segFiles.push(out);
  s.file = out;
  if (process.env.REUSE && fs.existsSync(out)) return;
  if (s.k === 'freeze') {
    const png = `${TMP}/fz_${s.t}.png`;
    if (!fs.existsSync(png)) ff(['-ss', `${s.t}`, '-i', SRC, '-frames:v', '1', png]);
    ff(['-loop', '1', '-framerate', `${FPS}`, '-t', s.dur.toFixed(4), '-i', png,
      '-filter_complex', `[0:v]${chain(s, s.dur)}`, '-map', '[v]', '-frames:v', `${Math.round(s.dur * FPS)}`,
      '-c:v', 'libx264', '-crf', '16', '-preset', 'medium', '-r', `${FPS}`, out]);
  } else {
    const sp = s.speed;
    ff(['-ss', `${s.a}`, '-t', `${(s.b - s.a + 0.1).toFixed(4)}`, '-i', SRC,
      '-filter_complex', `[0:v]setpts=(PTS-STARTPTS)/${sp.toFixed(5)},${chain(s, s.dur)}`, '-map', '[v]', '-frames:v', `${Math.round(s.dur * FPS)}`,
      '-c:v', 'libx264', '-crf', '16', '-preset', 'medium', '-r', `${FPS}`, '-an', out]);
  }
  console.log('segment', path.basename(out), s.k, s.dur.toFixed(2) + 's');
}));
fs.writeFileSync(`${TMP}/concat.txt`, segFiles.map((f) => `file '${f}'`).join('\n'));
ff(['-f', 'concat', '-safe', '0', '-i', `${TMP}/concat.txt`, '-c', 'copy', `${TMP}/base.mp4`]);

// ---- Sous-titres + stickers (ASS) -----------------------------------------------------
const ts = (t) => { t = Math.max(0, t); const h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60, s = t % 60; return `${h}:${String(m).padStart(2, '0')}:${s.toFixed(2).padStart(5, '0')}`; };
const RED = '&H2C26E3&', RED2 = '&H1A14D7&';
const ev = [];
const add = (t0, t1, txt, layer = 1, style = 'Shp') => (t1 - t0 >= 0.04) && ev.push(`Dialogue: ${layer},${ts(t0)},${ts(t1)},${style},,0,0,0,,${txt}`);
const pop = '\\fscx0\\fscy0\\t(0,110,\\fscx118\\fscy118)\\t(110,190,\\fscx100\\fscy100)';
function polyEv(pts, tags) {
  const mx = Math.min(...pts.map((p) => p[0])), my = Math.min(...pts.map((p) => p[1]));
  const rel = pts.map((p) => `${(p[0] - mx).toFixed(1)} ${(p[1] - my).toFixed(1)}`);
  return `{\\an7\\pos(${mx.toFixed(1)},${my.toFixed(1)})${tags}\\p1}m ${rel[0]} l ${rel.slice(1).join(' ')}{\\p0}`;
}
const r1 = (v) => Math.round(v * 10) / 10;
function blockTime(b, at) {
  if (at.word !== undefined) return b.vstart + (b.words[at.word].start - b.start);
  return b.vstart + b.segs[at.seg].t0 + (at.off || 0);
}
BLOCKS.forEach((b) => {
  (b.stickers || []).forEach((st) => {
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
      const usable = L - HEAD - 6;
      const nd = Math.floor((usable + GAP) / (DL + GAP));
      for (let i = 0; i < nd; i++) {
        const m = at(i * (DL + GAP) + DL / 2);
        const tt = t0 + drawDur * (i / nd);
        const u = [Math.cos(m.d), Math.sin(m.d)], nn = [-u[1], u[0]], a = DL / 2 - TH / 2, rb = TH / 2;
        const caps = [];
        for (const [sgn, a0] of [[1, -90], [-1, 90]]) {
          const c = [m.p[0] + sgn * u[0] * a, m.p[1] + sgn * u[1] * a];
          for (let k = 0; k <= 6; k++) { const th = (a0 + k * 30) * Math.PI / 180; caps.push([c[0] + rb * (Math.cos(th) * u[0] + Math.sin(th) * nn[0]), c[1] + rb * (Math.cos(th) * u[1] + Math.sin(th) * nn[1])]); }
        }
        add(tt, t1, polyEv(caps, '\\bord0\\shad1\\4a&HA0&\\1c&HFFFFFF&\\blur0.6'));
      }
      const e = at(L - 1), dir = e.d;
      const u = [Math.cos(dir), Math.sin(dir)], nn = [-u[1], u[0]];
      const base = [x2 - u[0] * HEAD, y2 - u[1] * HEAD], hw = HEAD * 0.42;
      add(t0 + drawDur, t1, polyEv([[x2, y2], [base[0] + nn[0] * hw, base[1] + nn[1] * hw], [base[0] - nn[0] * hw, base[1] - nn[1] * hw]], '\\bord0\\shad1\\4a&HA0&\\1c&HFFFFFF&'));
    }
  });
});
// sous-titres mot à mot
BLOCKS.forEach((b) => b.words.forEach((w, i) => {
  const t0 = b.vstart + (w.start - b.start);
  const nxt = b.words[i + 1];
  let t1 = nxt ? b.vstart + (nxt.start - b.start) : b.vstart + (w.end - b.start) + 0.12;
  t1 = Math.min(t1, b.vstart + (w.end - b.start) + 0.35);
  add(t0, t1, w.w, 2, 'Cap');
}));
const ass = `[Script Info]
ScriptType: v4.00+
PlayResX: ${W}
PlayResY: ${H}
WrapStyle: 2
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Cap,${FONT},56,&H00FFFFFF,&H00FFFFFF,&H00000000,&H90000000,0,0,0,0,100,100,0,0,1,0,3,5,0,0,0,1
Style: Shp,${FONT},20,&H00FFFFFF,&H00FFFFFF,&H00000000,&H00000000,0,0,0,0,100,100,0,0,1,0,0,7,0,0,0,1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
${ev.map((e) => e.replace(',Cap,,0,0,0,,', ',Cap,,0,0,0,,{\\an5\\pos(540,1527)}')).join('\n')}
`;
fs.writeFileSync(`${TMP}/overlay.ass`, ass);

// ---- Rendu final -----------------------------------------------------------------------
const OUT = `${DIR}/${VOICE ? 'hyland_clippers_final.mp4' : 'hyland_clippers_brouillon_sans_voix.mp4'}`;
const vf = `subtitles=filename=tmp/overlay.ass:fontsdir=fonts`;
if (VOICE) {
  const list = [];
  BLOCKS.forEach((b, bi) => {
    const piece = `${TMP}/a_${String(bi).padStart(2, '0')}.wav`;
    const len = Math.min(b.adur, b.qdur);
    ff(['-ss', b.start.toFixed(3), '-t', len.toFixed(3), '-i', VOICE, '-af', 'apad', '-t', b.qdur.toFixed(4), '-ar', '48000', '-ac', '2', piece]);
    list.push(`file '${piece}'`);
  });
  fs.writeFileSync(`${TMP}/alist.txt`, list.join(String.fromCharCode(10)));
  ff(['-f', 'concat', '-safe', '0', '-i', `${TMP}/alist.txt`, '-af', 'loudnorm=I=-14:TP=-1.5', '-ar', '48000', `${TMP}/voice_track.wav`]);
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', 'tmp/base.mp4', '-i', 'tmp/voice_track.wav', '-vf', vf, '-map', '0:v', '-map', '1:a',
    '-c:v', 'libx264', '-crf', '17', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', OUT], { cwd: DIR, stdio: 'inherit' });
} else {
  execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', 'tmp/base.mp4', '-vf', vf, '-c:v', 'libx264', '-crf', '17', '-preset', 'slow', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', OUT], { cwd: DIR, stdio: 'inherit' });
}
fs.writeFileSync(`${TMP}/timeline.json`, JSON.stringify(BLOCKS.map((b) => ({ text: b.text, vstart: b.vstart, dur: b.qdur, segs: b.segs.map((s) => ({ k: s.k, a: s.a, b: s.b, t: s.t, speed: s.speed, t0: s.t0, dur: s.dur })) })), null, 1));
console.log('OK', OUT, 'durée', TOTAL.toFixed(2) + 's');
