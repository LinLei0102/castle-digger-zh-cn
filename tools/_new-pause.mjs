import fs from 'node:fs';
const units = JSON.parse(fs.readFileSync('_work/units.json', 'utf8'));
const fresh = units.filter(u => u.id.startsWith('L|ui.pause.'));
fs.writeFileSync('_work/chunks/ui012.json', JSON.stringify({ id: 'ui012', cat: 'ui', units: fresh.map(u => ({ k: u.id, e: u.e })) }, null, 1));
const zh = {
  'L|ui.pause.heading': '已暂停',
  'L|ui.pause.hint': '点击下方的暂停按钮即可继续'
};
fs.writeFileSync('_work/zh/ui012.json', JSON.stringify(zh, null, 1));
console.log('ui012 units', fresh.length, 'keys', Object.keys(zh).length, fresh.map(u => u.e).join(' | '));
