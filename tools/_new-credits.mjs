import fs from 'node:fs';
const units = JSON.parse(fs.readFileSync('_work/units.json', 'utf8'));
const fresh = units.filter(u => u.id.startsWith('L|ui.credits.translations.'));
fs.writeFileSync('_work/chunks/ui014.json', JSON.stringify({ id: 'ui014', cat: 'ui', units: fresh.map(u => ({ k: u.id, e: u.e })) }, null, 1));
fs.writeFileSync('_work/zh/ui014.json', JSON.stringify({
  'L|ui.credits.translations.title': '翻译',
  'L|ui.credits.translations.body': '感谢以下为翻译提供帮助的人：'
}, null, 1));
console.log('ui014', fresh.length);

// 原文追加了一句 "Baseline translations also heavily rely on AI."
const ai = '城堡挖掘者的内容非常多。其中一部分是 AI 生成的图像，再由我尽己所能手绘和修整。基线翻译也大量依赖 AI。';
let n = 0;
for (const f of fs.readdirSync('_work/zh')) {
  const p = '_work/zh/' + f;
  const doc = JSON.parse(fs.readFileSync(p, 'utf8'));
  if ('L|ui.credits.ai.body' in doc) { doc['L|ui.credits.ai.body'] = ai; fs.writeFileSync(p, JSON.stringify(doc, null, 1)); n++; }
}
console.log('patched ai.body in', n, 'file');
