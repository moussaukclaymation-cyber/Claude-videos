// node mkwords.js stt.json -> words.json   (stt.json = {"segments":[{text,start,end},...]} renvoyé par speech_to_text)
const fs = require('fs');
const segs = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')).segments;
// À ADAPTER à chaque vidéo : nombres écrits en chiffres par la transcription -> mots du script
const SPLIT = { '25': ['veinticinco'], '0': ['cero'], '22': ['veintidós'], '6': ['seis'], '1': ['uno'], '1-0': ['uno', 'a', 'cero'], '1:0': ['uno', 'a', 'cero'] };
// Mots ajoutés par la transcription à supprimer : [mot, mot précédent, mot suivant]
const DROP = [];
const out = [];
const norm = (x) => (x || '').trim().replace(/[.,;:!?¡¿…"«»]/g, '');
for (let i = 0; i < segs.length; i++) {
  const s = segs[i]; const k = norm(s.text);
  if (SPLIT[k]) {
    const parts = SPLIT[k], d = (s.end - s.start) / parts.length;
    parts.forEach((p, j) => out.push({ w: p, start: s.start + j * d, end: s.start + (j + 1) * d }));
    continue;
  }
  const low = (x) => norm(x).toLowerCase();
  if (DROP.some(([w, p, n]) => low(s.text) === w && low(segs[i - 1]?.text) === p && low(segs[i + 1]?.text) === n)) { out[out.length - 1].end = s.end; continue; }
  out.push({ w: s.text.trim(), start: s.start, end: s.end });
}
fs.writeFileSync('words.json', JSON.stringify(out));
console.log(out.length, 'mots');
