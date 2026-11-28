import fs from 'node:fs';
import path from 'node:path';

const DIR = '_upstream/scripts';
const files = fs.readdirSync(DIR).filter(f => f.endsWith('.js'));
const SKIP = /(class(name)?=|classList|querySelector|getElementById|addEventListener|setAttribute|dataset|import |from '|require\(|url\(|images\/|styles\/|scripts\/|http|application\/|text\/|utf-8|pointer|click|keydown|visibilitychange|resize|transitionend|animationend|localStorage|console\.|CSS|style\.)/;
const found = new Map();

for (const f of files) {
  const src = fs.readFileSync(path.join(DIR, f), 'utf8');
  const lines = src.split('\n');
  lines.forEach((line, i) => {
    // single or double quoted literals
    const re = /'([^'\n]{3,90})'|"([^"\n]{3,90})"/g;
    let m;
    while ((m = re.exec(line))) {
      const s = (m[1] ?? m[2]).trim();
      if (!/^[A-Z][A-Za-z0-9 ,.'’!?:;()\/-]{3,80}$/.test(s)) continue;   // starts uppercase, prose-ish
      if (!/[a-z]{3,}/.test(s)) continue;
      if (!/\s/.test(s) && s.split(' ').length < 2) continue;             // needs a space (phrase)
      if (SKIP.test(line)) continue;
      const key = s;
      if (!found.has(key)) found.set(key, []);
      found.get(key).push(f.replace(/\.js$/, '') + ':' + (i + 1));
    }
  });
}
const rows = [...found.entries()].sort((a, b) => b[1].length - a[1].length);
console.log('candidates: ' + rows.length);
for (const [k, v] of rows) console.log(v[0] + '\t' + k);
