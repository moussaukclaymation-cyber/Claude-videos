// node mkwords.js -> words.json (adapté : transcription Fish -> mots du script)
const fs = require('fs');
const segs = fs.readFileSync('stt_raw.txt', 'utf8').trim().split('|').map((s) => { const [t, a, b] = s.trim().split(' '); return { text: t, start: +a, end: +b }; });
const SPLIT = { '50': ['fifty'], '1': ['one'], '0': ['nil'], '2': ['two'], 'Lenormand': ['le', 'normand'] };
const out = [];
for (let i = 0; i < segs.length; i++) {
  const s = segs[i];
  if (s.text === 'left' && segs[i + 1] && segs[i + 1].text === 'footed') { out.push({ w: 'left-footed', start: s.start, end: segs[i + 1].end }); i++; continue; }
  if (SPLIT[s.text]) {
    let st = s.start, en = Math.max(s.end, s.start + 0.12 * SPLIT[s.text].length);
    const parts = SPLIT[s.text], d = (en - st) / parts.length;
    parts.forEach((p, k) => out.push({ w: p, start: st + k * d, end: st + (k + 1) * d }));
    continue;
  }
  out.push({ w: s.text, start: s.start, end: s.end });
}
fs.writeFileSync('words.json', JSON.stringify(out));
const norm = (w) => w.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9'-]/g, '');
const script = fs.readFileSync('script.txt', 'utf8').split(/\s+/).filter(Boolean);
console.log(out.length, 'mots / script', script.length);
let diff = 0; script.forEach((w, i) => { if (!out[i] || norm(w) !== norm(out[i].w)) { diff++; console.log('DIFF', i, w, out[i] && out[i].w); } });
console.log('différences:', diff);
