import fs from 'node:fs';
const units = JSON.parse(fs.readFileSync('_work/units.json', 'utf8'));
const zh = {};
for (const f of fs.readdirSync('_work/zh')) Object.assign(zh, JSON.parse(fs.readFileSync('_work/zh/' + f, 'utf8')));
const allow = /^(Discord|Nexus|Tarte|JSON|CSS|D20|CTRL|AND|OR|NOT|build|forage|work|food|wage|denar|skillcount|traitcount|buffcount|hunger|Castle|Digger|Denar|Albus|Florin)$/;
const hits = [];
for (const u of units) {
  const z = zh[u.id];
  if (typeof z !== 'string') continue;
  const stripped = z.replace(/&[a-z]+;|\{[^}]*\}|\[[^\]]*\]|<[^>]*>|https?:\/\/\S+/g, ' ');
  const words = (stripped.match(/[A-Za-z][A-Za-z'’-]*/g) ?? []).filter(w => !allow.test(w));
  const long = words.filter(w => w.length >= 4);
  if (long.length >= 2 || (long.length === 1 && long[0].length >= 6)) hits.push({ id: u.id, words: long.slice(0, 4).join(','), z: z.slice(0, 60) });
}
console.log('suspicious latin runs:', hits.length);
for (const h of hits.slice(0, 20)) console.log(h.id + ' | ' + h.words + ' | ' + h.z);
