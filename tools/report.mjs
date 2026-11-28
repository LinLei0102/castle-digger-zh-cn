import fs from 'node:fs';

const units = JSON.parse(fs.readFileSync('_work/units.json', 'utf8'));
const zh = {};
for (const f of fs.readdirSync('_work/zh')) if (f.endsWith('.json')) Object.assign(zh, JSON.parse(fs.readFileSync('_work/zh/' + f, 'utf8')));

const per = new Map();
for (const u of units) {
  const key = u.file;
  const row = per.get(key) ?? { file: key, total: 0, done: 0, chars: 0 };
  row.total++;
  if (u.id in zh) { row.done++; row.chars += u.e.length; }
  per.set(key, row);
}
const rows = [...per.values()].sort((a, b) => b.chars - a.chars);
const total = units.length;
const done = units.filter(u => u.id in zh).length;
const md = [];
md.push('# 翻译覆盖率报告\n');
md.push('生成时间：' + new Date().toISOString() + '\n');
md.push('总计：**' + done + ' / ' + total + '** 条译文（' + Math.round(done / total * 100) + '%），原文合计 ' + units.reduce((n, u) => n + u.e.length, 0) + ' 字符。\n');
md.push('| 文件 | 条目 | 已译 | 覆盖率 | 原文字符 |');
md.push('|---|---:|---:|---:|---:|');
for (const r of rows) md.push('| ' + r.file + ' | ' + r.total + ' | ' + r.done + ' | ' + Math.round(r.done / r.total * 100) + '% | ' + r.chars + ' |');
fs.writeFileSync('docs/COVERAGE.md', md.join('\n') + '\n');
console.log(md.slice(0, 8).join('\n'));
