import fs from 'node:fs';
import path from 'node:path';
const dir = '_upstream/game-data';
const files = fs.readdirSync(dir).filter(f => f.endsWith('.json'));
const SKIP_KEY = /^(id|type|imageName|icon|color|bgColor|colorBG|sound|soundName|url|href|src|css|class|style|key|condition|reportStyle|profession_|iconName|font|animation|value|amount|ratio|effect|target|requirement|requirements|special|specialAbilities|statBuilder|statForager|statWorker|hunger|wage|allowRandomUnlock|rarity|weight|seed|prerequisite|dependencies|tag|tags|group|category_)$/i;
const TEXTISH = /name|desc|flavor|text|title|label|message|hint|tooltip|story|line|quote|note|summary|greeting|intro|outro|namepart|suffix|prefix|poi|adventure|condition_?text/i;
const out = [];
function walk(node, p, file, acc) {
  if (typeof node === 'string') { acc.push({ file, path: p, s: node }); return; }
  if (Array.isArray(node)) { node.forEach((v,i)=>walk(v, p+'['+i+']', file, acc)); return; }
  if (node && typeof node === 'object') { for (const [k,v] of Object.entries(node)) walk(v, p ? p+'.'+k : k, file, acc); }
}
const report = [];
for (const f of files) {
  const data = JSON.parse(fs.readFileSync(path.join(dir,f),'utf8'));
  const acc = [];
  walk(data.items ?? data, '', f, acc);
  const display = acc.filter(a => {
    const last = a.path.split('.').pop().replace(/\[\d+\]/g,'');
    if (SKIP_KEY.test(last)) return false;
    const t = a.s;
    if (!t.trim()) return false;
    if (/^(https?:|#|rgb|#[0-9a-f]{3,8}$)/i.test(t)) return false;
    if (!/[A-Za-z]/.test(t)) return false;
    if (/^[a-z0-9-]+$/.test(t) && t.length < 30) return false;
    return true;
  });
  const chars = display.reduce((n,d)=>n+d.s.length,0);
  report.push({ file: f, type: data.type, strings: display.length, chars });
  out.push({ file: f, type: data.type, items: display });
}
report.sort((a,b)=>b.chars-a.chars);
console.log(report.map(r=>[r.file, r.type, r.strings, r.chars].join('\t')).join('\n'));
const totalS = report.reduce((n,r)=>n+r.strings,0), totalC = report.reduce((n,r)=>n+r.chars,0);
console.log('TOTAL strings', totalS, 'chars', totalC);
fs.mkdirSync('_work', {recursive:true});
fs.writeFileSync('_work/extract.json', JSON.stringify(out));
