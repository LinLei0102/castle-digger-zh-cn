import fs from 'node:fs';
const NEW = {
  'L|ui.herald.title': '青蛙传令官哈拉尔德',
  'L|ui.herald.tooltip': '哈拉尔德，你的传令官',
  'L|ui.herald.noNews': '哈拉尔德清了清嗓子。暂时还没有消息。',
  'L|ui.herald.firstMessage': '听着，听着！传令官回来了！*呱*',
  'L|ui.person.schoolRole.student': '学生',
  'L|ui.person.schoolRole.master': '师傅',
  'L|ui.person.schoolRole.fullyTrained': '已出师',
  'L|ui.grid.rockBottom': '你已经挖到底了——至少目前是这样。',
  'L|ui.message.accept': '接受',
  'L|message.heraldUnlock.alt': '青蛙传令官哈拉尔德站在一个对话气泡前',
  'L|message.heraldUnlock.body': '<p>哦！陛下！我终于找到您了！没错，是我，哈拉尔德——您的传令官。<em>您还记得我。不记得？</em>唔。</p><br/><p>真的，一点印象都没有？我忠心耿耿地侍奉了您十二年。十二年！<em>*呱！*</em>我宣布过您的胜利，也大多替您把败仗说得体面些，还曾经为一整场根本没办成的婚礼做过传令。</p><br/><p>我为什么现在长得像只青蛙？这跟眼下的正事毫无关系，殿下。真的。<em>*呱！*</em>请别再盯着看了。</p><br/><p>总之，我回来了。错过了什么就点我一下，我会呱……我是说，我会再说一遍。</p>',
  'L|message.heraldUnlock.close': '你看起来棒极了，哈拉尔德',
  'L|message.heraldUnlock.heading': '呱，呱！'
};

const units = JSON.parse(fs.readFileSync('_work/units.json', 'utf8'));
const fresh = units.filter(u => u.id in NEW);
fs.writeFileSync('_work/chunks/ui015.json', JSON.stringify({ id: 'ui015', cat: 'ui', units: fresh.map(u => ({ k: u.id, e: u.e })) }, null, 1));
fs.writeFileSync('_work/zh/ui015.json', JSON.stringify(NEW, null, 1));
console.log('ui015 units', fresh.length, 'translated', Object.keys(NEW).length);

const coverage = '覆盖率：{translated}/{total}（界面文案 {uiTranslated}/{uiTotal}，游戏文本 {dataTranslated}/{dataTotal}）';
let patched = 0, pruned = 0;
for (const f of fs.readdirSync('_work/zh')) {
  const p = '_work/zh/' + f;
  const doc = JSON.parse(fs.readFileSync(p, 'utf8'));
  let dirty = false;
  if ('L|ui.options.languageCoverage' in doc) { doc['L|ui.options.languageCoverage'] = coverage; dirty = true; patched++; }
  if ('L|ui.message.acceptHotkey' in doc) { delete doc['L|ui.message.acceptHotkey']; dirty = true; pruned++; }
  if (dirty) fs.writeFileSync(p, JSON.stringify(doc, null, 1));
}
console.log('coverage patched', patched, '| removed obsolete key in', pruned);
