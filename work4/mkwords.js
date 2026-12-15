// node mkwords.js stt.json -> words.json  (stt.json = {"segments":[{text,start,end},...]} renvoyé par speech_to_text)
const fs = require('fs');
const segs = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')).segments;
// À ADAPTER à chaque vidéo : nombres écrits en chiffres par la transcription -> mots du script
const SPLIT = { '51': ['cincuenta', 'y', 'uno'], '3': ['tres', 'a'], '0': ['cero'], '4': ['cuatro', 'a'] };
// Mots ajoutés par la transcription à supprimer : [mot, mot précédent, mot suivant]
const DROP = [];
const out = [];
for (let i = 0; i < segs.length; i++) {
  const s = segs[i];
  if (SPLIT[s.text]) {
    const st = s.start, en = s.end;
    const parts = SPLIT[s.text], d = (en - st) / parts.length;
    parts.forEach((p, k) => out.push({ w: p, start: st + k * d, end: st + (k + 1) * d }));
    continue;
  }
  const low = (x) => (x || '').toLowerCase();
  if (DROP.some(([w, p, n]) => low(s.text) === w && low(segs[i - 1]?.text) === p && low(segs[i + 1]?.text) === n)) { out[out.length - 1].end = s.end; continue; }
  out.push({ w: s.text, start: s.start, end: s.end });
}
fs.writeFileSync('words.json', JSON.stringify(out));
console.log(out.length, 'mots');
