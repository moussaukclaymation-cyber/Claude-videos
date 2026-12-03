// node mkwords.js -> words.json (transcription Fish -> mots du script, 1 pour 1)
const fs = require('fs');
const segs = fs.readFileSync('stt_raw.txt', 'utf8').trim().split('|').map((s) => { const [t, a, b] = s.trim().split(' '); return { w: t, start: +a, end: +b }; });
fs.writeFileSync('words.json', JSON.stringify(segs));
const norm = (w) => w.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9']/g, '');
const ALIAS = { '60': 'sixty', '2': 'two', '1': 'one', rafinha: 'raphinha', "rafinha's": "raphinha's", adiyemmi: 'adeyemi' };
const script = fs.readFileSync('script.txt', 'utf8').split(/\s+/).filter(Boolean);
console.log(segs.length, 'mots / script', script.length);
let diff = 0; script.forEach((w, i) => { const r = segs[i] ? norm(segs[i].w) : ''; if (norm(w) !== (ALIAS[r] || r)) { diff++; console.log('DIFF', i, w, segs[i] && segs[i].w); } });
console.log('différences:', diff);
