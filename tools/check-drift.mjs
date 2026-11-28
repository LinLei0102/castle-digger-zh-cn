// 检查「英文原文改了但译文没跟上」的条目（上游改措辞/数值时最容易漏）
import fs from 'node:fs';

const SNAP = '_work/units-snapshot.json';
const units = JSON.parse(fs.readFileSync('_work/units.json', 'utf8'));
const zh = {};
for (const f of fs.readdirSync('_work/zh')) if (f.endsWith('.json')) Object.assign(zh, JSON.parse(fs.readFileSync('_work/zh/' + f, 'utf8')));

if (!fs.existsSync(SNAP)) {
  fs.writeFileSync(SNAP, JSON.stringify(units.map(u => ({ id: u.id, e: u.e }))));
  console.log('已建立基线 units-snapshot.json（' + units.length + ' 条），下次更新即可对比。');
  process.exit(0);
}

const prev = new Map(JSON.parse(fs.readFileSync(SNAP, 'utf8')).map(u => [u.id, u.e]));
const stale = [];
for (const u of units) {
  if (!(u.id in zh)) continue;               // 缺译由 build-mod 报
  if (prev.has(u.id) && prev.get(u.id) !== u.e) stale.push({ id: u.id, old: prev.get(u.id), now: u.e, zh: zh[u.id] });
}
if (stale.length === 0) {
  console.log('PASS 没有英文原文漂移（' + units.length + ' 条）');
} else {
  console.log('STALE 有 ' + stale.length + ' 条原文变化，需要核对译文：');
  for (const s of stale) {
    console.log('--- ' + s.id);
    console.log('  旧: ' + s.old);
    console.log('  新: ' + s.now);
    console.log('  译: ' + s.zh);
  }
}
if (process.argv.includes('--update')) {
  fs.writeFileSync(SNAP, JSON.stringify(units.map(u => ({ id: u.id, e: u.e }))));
  console.log('已更新基线快照。');
}
