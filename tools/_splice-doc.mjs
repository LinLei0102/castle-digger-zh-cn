import fs from 'node:fs';
const md = fs.readFileSync('docs/HARDCODED.md', 'utf8');
const block = fs.readFileSync('docs/_css-section.tmp.md', 'utf8');
const start = md.indexOf('## CSS 里写死的文案');
const end = md.indexOf('## 现在仍然硬编码的');
if (start < 0 || end < 0 || end < start) { console.log('markers not found', start, end); process.exit(1); }
const out = md.slice(0, start) + block + md.slice(end);
fs.writeFileSync('docs/HARDCODED.md', out);
console.log('spliced; contains 已退役:', out.includes('已退役'));
