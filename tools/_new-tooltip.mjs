import fs from 'node:fs';

const units = JSON.parse(fs.readFileSync('_work/units.json', 'utf8'));
const fresh = units.filter(u => u.id.startsWith('L|tooltip.enrichment.'));
fs.writeFileSync('_work/chunks/ui011.json', JSON.stringify({ id: 'ui011', cat: 'ui', units: fresh.map(u => ({ k: u.id, e: u.e })) }, null, 1));

const zh = {
  'L|tooltip.enrichment.startDigging': '开始挖掘',
  'L|tooltip.enrichment.digTime': '挖掘时间',
  'L|tooltip.enrichment.cannotAssignHere': '不能指派到这里',
  'L|tooltip.enrichment.cost': '花费',
  'L|tooltip.enrichment.free': '免费',
  'L|tooltip.enrichment.size': '尺寸',
  'L|tooltip.enrichment.buildTime': '建造时间',
  'L|tooltip.enrichment.invalidLocation': '位置无效',
  'L|tooltip.enrichment.hoverFreeTile': '把图纸悬停在空格子上即可建造。',
  'L|tooltip.enrichment.replacesWorker': '替换 {name}。',
  'L|tooltip.enrichment.replacesAdventurer': '替换 {name}。',
  'L|tooltip.enrichment.currentWorker': '当前工人',
  'L|tooltip.enrichment.currentAdventurer': '当前冒险者',
  'L|tooltip.enrichment.buildSpeed': '建造速度',
  'L|tooltip.enrichment.speed': '速度',
  'L|tooltip.enrichment.amount': '数量',
  'L|tooltip.enrichment.skillWithName': '{skill}技能',
  'L|tooltip.enrichment.teacher': '师傅：{name}（{skill}）',
  'L|tooltip.enrichment.unknown': '未知',
  'L|tooltip.enrichment.adventureParty': '冒险队'
};
fs.writeFileSync('_work/zh/ui011.json', JSON.stringify(zh, null, 1));
console.log('ui011 units', fresh.length, 'translated', Object.keys(zh).length, 'match', fresh.length === Object.keys(zh).length);

// 上游有 3 条英文改了值，同步跟进
const patches = {
  'L|ui.credits.testers.body': '特别感谢那些帮助塑造了本作的尽职内测玩家和硬核玩家。你们自己心里有数，而且你们已经被做成游戏素材永载史册了，这可是<span class="ultimate-word">终极</span>荣誉！',
  'L|ui.options.autoPause.idleNeed.tooltip': '闲置指玩家长达 60 秒没有任何操作。资源不足指存量不够撑 2-3 天。',
  'L|game.resource.accounting.payday': "<div class='accounting'><span class=\"heading\">上次发薪：</span><span class='accounting-item negative'>{total} 德纳尔工钱</span><span class='accounting-item positive'>-{rent} 抵扣房租</span><span class='accounting-item total'>={wage} 德纳尔需支付</span><span class='note'>{note}</span></div>"
};
for (const f of fs.readdirSync('_work/zh')) {
  const p = '_work/zh/' + f;
  const doc = JSON.parse(fs.readFileSync(p, 'utf8'));
  let touched = false;
  for (const k of Object.keys(patches)) if (k in doc) { doc[k] = patches[k]; touched = true; console.log('patched ' + k + ' in ' + f); }
  if (touched) fs.writeFileSync(p, JSON.stringify(doc, null, 1));
}
