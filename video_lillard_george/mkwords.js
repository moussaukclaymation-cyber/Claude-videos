// node mkwords.js stt.json -> words.json : aligne la transcription horodatée sur les mots du script (blocks.js)
const fs = require('fs');
const segs = JSON.parse(fs.readFileSync(process.argv[2], 'utf8')).segments;
const B = require('./blocks.js');
const NUM = { '7': 'seven', '3': 'three', '1': 'one', '13': 'thirteen', '0': 'zero', '31': 'threetoone' };
const norm = (w) => { const x = w.toLowerCase().replace(/[^a-z0-9]/g, '').replace(/'/g, ''); return NUM[x] || x; };
const script = B.flatMap((b) => b.text.split(/\s+/));
const out = []; let j = 0;
for (const w of script) {
  const target = norm(w); let acc = '', st = null, en = null;
  while (j < segs.length && acc.length < target.length) { const s = segs[j++]; if (st === null) st = s.start; en = s.end; acc += norm(s.text); }
  if (acc !== target) throw new Error(`désalignement: script "${w}" / voix "${acc}" (seg ${j})`);
  out.push({ w, start: st, end: en });
}
if (j !== segs.length) throw new Error('segments restants: ' + (segs.length - j));
fs.writeFileSync('words.json', JSON.stringify(out));
console.log(out.length, 'mots alignés sur', script.length, '(aucune différence)');
