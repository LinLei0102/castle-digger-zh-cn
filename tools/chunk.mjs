import fs from 'node:fs';
const units = JSON.parse(fs.readFileSync('_work/units.json', 'utf8'));
const LIMIT_CHARS = 6500;
const LIMIT_UNITS = 260;

const cats = { ui: [], short: [], adv: [] };
for (const u of units) {
  const c = u.file.startsWith('locales-') ? 'ui'
    : u.file.startsWith('adventures-') ? 'adv' : 'short';
  cats[c].push(u);
}

fs.rmSync('_work/chunks', { recursive: true, force: true });
fs.mkdirSync('_work/chunks', { recursive: true });
fs.mkdirSync('_work/zh', { recursive: true });
const index = [];
let n = 0;
for (const [cat, arr] of Object.entries(cats)) {
  let cur = [], chars = 0;
  const flush = () => {
    if (!cur.length) return;
    n++;
    const id = cat + String(n).padStart(3, '0');
    fs.writeFileSync('_work/chunks/' + id + '.json', JSON.stringify({ id, cat, units: cur.map(u => ({ k: u.id, e: u.e })) }, null, 1));
    index.push({ id, cat, units: cur.length, chars });
    cur = []; chars = 0;
  };
  for (const u of arr) {
    if (cur.length && (chars + u.e.length > LIMIT_CHARS || cur.length >= LIMIT_UNITS)) flush();
    cur.push(u); chars += u.e.length;
  }
  flush();
}
fs.writeFileSync('_work/chunk-index.json', JSON.stringify(index, null, 1));
for (const row of index) console.log(row.id + '\t' + row.cat + '\t' + row.units + '\t' + row.chars);
console.log('TOTAL chunks', index.length, 'units', index.reduce((s, r) => s + r.units, 0));
