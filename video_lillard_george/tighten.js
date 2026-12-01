// Supprime les blancs de la voix off : chaque silence est ramené à KEEP secondes, puis tempo léger.
// node tighten.js voice.wav words.json 0.94 -> voice_tight.wav + words_tight.json
const fs = require('fs');
const { execFileSync, spawnSync } = require('child_process');
const [, , IN, WORDS, TEMPO = '1'] = process.argv;
const tempo = parseFloat(TEMPO), KEEP = 0.05;
const r = spawnSync('ffmpeg', ['-i', IN, '-af', 'silencedetect=noise=-38dB:d=0.09', '-f', 'null', '-'], { encoding: 'utf8' });
const st = [...r.stderr.matchAll(/silence_start: ([0-9.]+)/g)].map((m) => +m[1]);
const en = [...r.stderr.matchAll(/silence_end: ([0-9.]+)/g)].map((m) => +m[1]);
const sil = st.map((s, i) => [s, en[i]]).filter(([s, e]) => e !== undefined && s > 0.05);
const cuts = sil.map(([s, e]) => [s + KEEP / 2, e - KEEP / 2]).filter(([a, b]) => b > a);
const removedBefore = (t) => cuts.reduce((acc, [a, b]) => acc + (t >= b ? b - a : t > a ? t - a : 0), 0);
const map = (t) => (t - removedBefore(t)) / tempo;
const keepExpr = 'not(' + cuts.map(([a, b]) => `between(t,${a.toFixed(4)},${b.toFixed(4)})`).join('+') + ')';
execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', IN, '-af', `aselect='${keepExpr}',asetpts=N/SR/TB,atempo=${tempo}`, '-ar', '48000', 'voice_tight.wav'], { stdio: 'inherit' });
const words = JSON.parse(fs.readFileSync(WORDS, 'utf8')).map((w) => ({ w: w.w, start: map(w.start), end: map(w.end) }));
fs.writeFileSync('words_tight.json', JSON.stringify(words));
const d = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', 'voice_tight.wav'], { encoding: 'utf8' }).stdout.trim();
console.log(cuts.length, 'blancs coupés, retirés', cuts.reduce((a, [x, y]) => a + y - x, 0).toFixed(2) + 's, nouvelle durée', d + 's');
