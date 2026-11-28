import fs from 'node:fs';
const id = process.argv[2];
const src = JSON.parse(fs.readFileSync('_work/chunks/' + id + '.json', 'utf8'));
let out;
try { out = JSON.parse(fs.readFileSync('_work/zh/' + id + '.json', 'utf8')); }
catch (e) { console.log('FAIL 输出文件不可解析: ' + e.message); process.exit(1); }

const problems = [];
const missing = src.units.filter(u => !(u.k in out)).map(u => u.k);
const extra = Object.keys(out).filter(k => !src.units.some(u => u.k === k));
if (missing.length) problems.push('缺键 ' + missing.length + ': ' + missing.slice(0, 5).join(', '));
if (extra.length) problems.push('多键 ' + extra.length + ': ' + extra.slice(0, 5).join(', '));

const tokenRe = /\{[a-zA-Z_]+\}|\[[A-Za-z' ]+\]|<\/?[a-zA-Z][^<>]*>|&nbsp;|\\n|%[sd]/g;
const count = (s) => { const m = new Map(); for (const t of s.match(tokenRe) ?? []) m.set(t, (m.get(t) || 0) + 1); return m; };
let tokenIssues = 0, englishIssues = 0, empty = 0;
const englishSamples = [], tokenSamples = [];
for (const u of src.units) {
  const z = out[u.k];
  if (typeof z !== 'string') continue;
  if (!z.trim()) { empty++; continue; }
  const a = count(u.e), b = count(z);
  for (const [t, c] of a) {
    if ((b.get(t) || 0) !== c) {
      // [s]/[are]/[were] may legitimately be dropped
      if (!/^\[(s|are|were|we're|ourselves|he|He|him|his|His|himself|son|us|we|We|our|Our)\]$/.test(t) || (b.get(t) || 0) > c) { tokenIssues++; if (tokenSamples.length < 8) tokenSamples.push(u.k + ' | ' + t + ' 期望' + c + ' 实际' + (b.get(t) || 0)); }
    }
  }
  for (const [t, c] of b) if (!a.has(t)) { tokenIssues++; if (tokenSamples.length < 8) tokenSamples.push(u.k + ' | 多出 ' + t); }
  const WHITELIST = /^(Discord|Nexus|Mod|Mods|Castle|Digger|Denar|Albus|Florin|Tarte|JSON|CSS|D20|CTRL|AND|OR|NOT|build|forage|work|food|wage|denar|skillcount|traitcount|buffcount|hunger|http|https|Access|Control|Allow|Origin|items)$/i;
  const latin = (z.replace(/&[a-z]+;|\{[^}]*\}|\[[^\]]*\]|<[^>]*>/g, '').match(/[A-Za-z]{3,}/g) ?? []).filter(w => !WHITELIST.test(w));
  if (latin && latin.length > 0) { englishIssues++; if (englishSamples.length < 8) englishSamples.push(u.k + ' | ' + latin.slice(0, 4).join(',') + ' | ' + z.slice(0, 40)); }
}
if (empty) problems.push('空译文 ' + empty);
if (tokenIssues) problems.push('占位符不一致 ' + tokenIssues + ' 例: ' + tokenSamples.join(' ;; '));
if (englishIssues) problems.push('残留英文 ' + englishIssues + ' 例: ' + englishSamples.join(' ;; '));
if (problems.length) { console.log('FAIL ' + id); problems.forEach(p => console.log('  - ' + p)); process.exit(1); }
console.log('PASS ' + id + ' (' + src.units.length + ' 条)');
