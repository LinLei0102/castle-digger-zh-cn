import fs from 'node:fs';
const fixes = {
  'PrefabPersons|person-male.json|male-39|profession': '使节',
  'PrefabPersons|person-male.json|male-39|flavorText': '一位嗓门洪亮的使节，用震耳的声子和仪式宣读王室诏令。如今他还在向早就不再听的人宣告末日的来临。'
};
let n = 0;
for (const f of fs.readdirSync('_work/zh')) {
  const p = '_work/zh/' + f;
  const doc = JSON.parse(fs.readFileSync(p, 'utf8'));
  let touched = false;
  for (const k of Object.keys(fixes)) if (k in doc) { doc[k] = fixes[k]; touched = true; n++; }
  if (touched) fs.writeFileSync(p, JSON.stringify(doc, null, 1));
}
console.log('patched', n);
