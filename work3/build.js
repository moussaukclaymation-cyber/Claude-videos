// build.js – Montage « analyse de but » format @kalaboch11
// Usage: node build.js                                -> brouillon (minutage estimé, sans voix)
//        node build.js voice_tight.wav words_tight.json -> vidéo finale
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

// =============================== CONFIG ===============================
const SRC = __dirname.replace(/\\/g, '/') + '/clip.mp4';   // clip source 16:9
const OUT_NAME = 'vinicius_osasuna';                        // nom de sortie
const LOGO = __dirname.replace(/\\/g, '/') + '/logo.png';   // '' si pas de logo
const WM_W = 240, WM_ALPHA = 0.35;                          // filigrane : largeur px, opacité
const XF = 'smoothleft';                                        // transition entre angles de caméra
const GEO = {                                               // fenêtres de recadrage par type de source
  E: { cw: 940, ch: 1080, cy: 0 },                          // image propre 1920x1080
};
const BLUR = {                                              // zones à flouter [x, y, w, h] en coordonnées source
  E: [[25, 30, 310, 150], [1555, 25, 320, 105], [1560, 990, 310, 60]], // tableau de score, RAMS PREMIUM, hashtag
};
// Suivi caméra : [temps source, x du centre d'intérêt]
const TRACKS = {
  D: [[46.6, 960], [52.5, 960]],                                                       // ralenti vue drone
  L: [[0, 850], [1.5, 650], [2.5, 850], [3.5, 850], [4.5, 800], [5.5, 950], [6.5, 950], [7.6, 950],
      [8.3, 1000], [8.7, 1150], [9.2, 1350], [9.6, 1450], [10.4, 1500]],                // direct, plan large
  C: [[55.9, 1000], [56.6, 950], [57.15, 850], [57.55, 910], [57.85, 1150], [58.1, 1450], [58.45, 1450],
      [58.8, 1050], [59.2, 950], [60.0, 900], [61.5, 880]],                              // ralenti rasant continu
  A: [[63.3, 760], [64.0, 760]],                                                      // ralenti de dos (Mbappé)
  F: [[65.0, 950], [65.6, 1080], [66.0, 1250], [66.6, 1450], [67.3, 1550]],             // ralenti côté opposé
};
const BLOCKS = [
  { text: 'Este gol de Vinícius debería ser considerado uno de los mejores disparos de la temporada.',
    segs: [{ k: 'clip', a: 46.6, b: 51.0, trk: 'D', g: 'E' }] },
  { text: 'Minuto setenta y siete. El Madrid ya gana tres a cero contra Osasuna, pero no se conforma, y sigue atacando con el balón en el centro del campo.',
    segs: [{ k: 'clip', a: 0.0, b: 4.0, trk: 'L', g: 'E', interp: true, xf: 0.4 }] },
  { text: 'La jugada avanza hacia la frontal del área, pero Osasuna está muy bien cerrado, con un montón de jugadores por delante del balón, y casi no hay espacio para pasar.',
    segs: [{ k: 'clip', a: 4.0, b: 7.6, trk: 'L', g: 'E', interp: true }] },
  { text: 'Y ahí aparece Vinícius. Conduce el balón con dos defensores de Osasuna delante, y todo el mundo espera el regate de siempre.',
    segs: [{ k: 'clip', a: 56.0, b: 57.15, speed: 0.5, trk: 'C', g: 'E', interp: true, xf: 0.4 }, { k: 'freeze', t: 57.15, trk: 'C', g: 'E' }],
    stickers: [{ type: 'tri', at: { seg: 1, off: 0.05 }, x: 554, tip: 597, w: 50, h: 42 },
               { type: 'circle', at: { word: 8 }, x: 115, y: 667, r: 85 },
               { type: 'circle', at: { word: 8 }, x: 373, y: 530, r: 85 }] },
  { text: 'Pero esta vez no hay regate. Sin pensarlo dos veces, arma la pierna, y dispara desde fuera del área, con todo.',
    segs: [{ k: 'clip', a: 57.15, b: 57.55, speed: 0.3, trk: 'C', g: 'E', interp: true }, { k: 'freeze', t: 57.55, trk: 'C', g: 'E' },
           { k: 'clip', a: 57.55, b: 57.85, speed: 0.3, trk: 'C', g: 'E', interp: true }],
    stickers: [{ type: 'tri', at: { seg: 1, off: 0.05 }, x: 480, tip: 606, w: 50, h: 42, until: { seg: 1 } }] },
  { text: 'Fijaos en el balón: sale como un misil desde su bota, y pasa rozando a Mbappé y a un defensor que se lanza al suelo para taparlo.',
    segs: [{ k: 'clip', a: 57.85, b: 58.55, speed: 0.3, trk: 'C', g: 'E', interp: true },
           { k: 'clip', a: 63.45, b: 63.95, speed: 0.35, trk: 'A', g: 'E', interp: true, xf: 0.4 }, { k: 'freeze', t: 63.95, trk: 'A', g: 'E' }],
    stickers: [{ type: 'tri', at: { word: 15 }, x: 580, tip: 399, w: 50, h: 42 },
               { type: 'circle', at: { word: 19 }, x: 98, y: 641, r: 80 }] },
  { text: 'Y el portero se estira todo lo que puede, pero el balón pasa por encima de su mano, y entra pegado al larguero...',
    segs: [{ k: 'clip', a: 58.6, b: 60.45, trk: 'C', g: 'E', interp: true, xf: 0.4 }] },
  { text: '¡Golazo de Vinícius!',
    segs: [{ k: 'clip', a: 60.5, b: 62, speed: 1, flex: 'trim', trk: 'C', g: 'E' }] },
  { text: 'Recepción, decisión y un disparo imposible para cualquier portero del mundo. ¡Qué golazo de Vinícius para poner el cuatro a cero!', tail: 0.4,
    segs: [{ k: 'clip', a: 5.0, b: 9.6, trk: 'L', g: 'E', xf: 0.4 }, { k: 'clip', a: 65.0, b: 67.2, speed: 0.8, trk: 'F', g: 'E', xf: 0.4 }] },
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
if (process.env.DRY) {
  BLOCKS.forEach((b, i) => {
    console.log(i, 'v', b.vstart.toFixed(2), 'dur', b.qdur.toFixed(2), b.segs.map((s) => `${s.k}@${(b.vstart + s.t0).toFixed(2)}+${s.dur.toFixed(2)}${s.speed ? ' x' + s.speed.toFixed(2) : ''}`).join(' | '));
    b.words.forEach((w, j) => { if ((b.stickers || []).some((st) => st.at.word === j)) console.log('   word', j, w.w, (b.vstart + w.start - b.start).toFixed(2)); });
  });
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
// ---- Caméra qui suit l'action : fenêtre glissante interpolée (points [temps source, x du centre d'intérêt]) ----
const clampCx = (g, f) => Math.max(0, Math.min(1920 - g.cw, Math.round(f - g.cw / 2)));
function trackAt(pts, ts) {
  if (ts <= pts[0][0]) return pts[0][1];
  for (let i = 1; i < pts.length; i++) if (ts <= pts[i][0]) {
    const [t0, x0] = pts[i - 1], [t1, x1] = pts[i], u = (ts - t0) / (t1 - t0);
    return x0 + (x1 - x0) * (u * u * (3 - 2 * u)); // easing doux entre deux points
  }
  return pts[pts.length - 1][1];
}
function cxExpr(s, g, durOut, off) {
  if (!s.trk) {
    const cx0 = s.cx, cx1 = s.cx1 ?? s.cx;
    return cx0 === cx1 ? `${Math.round(cx0 + off)}` : `'${cx0 + off}+(${cx1 - cx0})*min(t/${durOut.toFixed(4)}\\,1)'`;
  }
  const pts = TRACKS[s.trk];
  if (s.k === 'freeze') return `${clampCx(g, trackAt(pts, s.t)) + off}`;
  // échantillonnage toutes les 0,1 s de temps de sortie, puis interpolation linéaire dans ffmpeg
  const N = Math.max(1, Math.ceil(durOut / 0.1)), keys = [];
  for (let i = 0; i <= N; i++) { const to = (durOut * i) / N; keys.push([to, clampCx(g, trackAt(pts, s.a + to * s.speed)) + off]); }
  // somme à plat de morceaux linéaires (pas d'imbrication : ffmpeg limite la profondeur des if)
  const parts = [];
  for (let i = 0; i < keys.length - 1; i++) {
    const [t0, x0] = keys[i], [t1, x1] = keys[i + 1];
    const win = i === 0 ? `lt(t\\,${t1.toFixed(3)})` : `gte(t\\,${t0.toFixed(3)})*lt(t\\,${t1.toFixed(3)})`;
    parts.push(`${win}*(${x0}+(${x1 - x0})*(t-${t0.toFixed(3)})/${(t1 - t0).toFixed(3)})`);
  }
  parts.push(`gte(t\\,${keys[keys.length - 1][0].toFixed(3)})*${keys[keys.length - 1][1]}`);
  return `'${parts.join('+')}'`;
}
function chain(s, durOut) {
  const g = GEO[s.g];
  const pre = blurChain(BLUR[s.g]) + 'null';
  const bgW = Math.round(g.ch * 9 / 16 / 2) * 2;
  const X = cxExpr(s, g, durOut, 0);
  const BX = cxExpr(s, g, durOut, g.cw / 2 - bgW / 2);
  const interp = !process.env.FAST && s.interp && s.speed < 0.75 ? `,minterpolate=fps=${FPS}:mi_mode=mci:mc_mode=aobmc:me_mode=bidir:vsbmc=1` : '';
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
    ff(['-loop', '1', '-framerate', `${FPS}`, '-t', s.dur.toFixed(4), '-i', png, '-filter_complex', `[0:v]${chain(s, s.dur)}`,
      '-map', '[v]', '-frames:v', `${Math.round(s.dur * FPS)}`, '-c:v', 'libx264', '-crf', '16', '-preset', 'medium', '-r', `${FPS}`, out]);
  } else {
    const x = s.xf || 0, r = { ...s, a: s.a - x * s.speed }, rd = s.dur + x; // pré-roll pour le fondu d'entrée
    ff(['-ss', `${r.a}`, '-t', `${(s.b - r.a + 0.1).toFixed(4)}`, '-i', SRC,
      '-filter_complex', `[0:v]setpts=(PTS-STARTPTS)/${s.speed.toFixed(5)},${chain(r, rd)}`, '-map', '[v]',
      '-frames:v', `${Math.round(rd * FPS)}`, '-c:v', 'libx264', '-crf', '16', '-preset', 'medium', '-r', `${FPS}`, '-an', out]);
  }
  console.log('segment', path.basename(out), s.k, s.dur.toFixed(2) + 's');
}));
// assemblage : coupe franche dans un même plan, fondu-zoom (XF) à chaque changement d'angle
{
  const segs = []; BLOCKS.forEach((b) => b.segs.forEach((s) => segs.push(s)));
  const nrm = `fps=${FPS},settb=1/${FPS},setpts=PTS-STARTPTS`;
  let f = segs.map((_, i) => `[${i}:v]${nrm}[s${i}];`).join(''), cur = '[s0]', len = segs[0].dur;
  segs.forEach((s, i) => {
    if (i === 0) return;
    const o = `[c${i}]`;
    if (s.xf) { f += `${cur}[s${i}]xfade=transition=${XF}:duration=${s.xf}:offset=${(len - s.xf).toFixed(4)},${nrm}${o};`; len += s.dur; }
    else { f += `${cur}[s${i}]concat=n=2:v=1:a=0,${nrm}${o};`; len += s.dur; }
    cur = o;
  });
  f += `${cur}null[v]`;
  ff([...segFiles.flatMap((p) => ['-i', p]), '-filter_complex', f, '-map', '[v]', '-c:v', 'libx264', '-crf', '16', '-preset', 'medium', '-r', `${FPS}`, `${TMP}/base.mp4`]);
}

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
BLOCKS.forEach((b, bi) => b.words.forEach((w, i) => {
  const t0 = b.vstart + (w.start - b.start), nxt = b.words[i + 1], nb = BLOCKS[bi + 1];
  let t1 = nxt ? b.vstart + (nxt.start - b.start) : b.vstart + (w.end - b.start) + 0.12;
  if (!nxt && nb) t1 = Math.min(t1, nb.vstart + (nb.words[0].start - nb.start));
  t1 = Math.min(t1, b.vstart + (w.end - b.start) + 0.35);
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
  BLOCKS.forEach((b, bi) => { // piste voix construite à part (évite le blocage ffmpeg)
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
  // filigrane : transparent, va-et-vient gauche-droite (11 s) et haut-bas (7,3 s), jamais hors cadre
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
