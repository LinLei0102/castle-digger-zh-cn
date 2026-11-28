import fs from 'node:fs';
const units = JSON.parse(fs.readFileSync('_work/units.json', 'utf8'));
const zh = {};
for (const f of fs.readdirSync('_work/zh')) Object.assign(zh, JSON.parse(fs.readFileSync('_work/zh/' + f, 'utf8')));
const ids = [
  'PrefabAdventures|adventures-quest-fourth-wall.json|fourth-wall-rania|bad.1',
  'PrefabAdventures|adventures-quest-general.json|fiery-pits-superlative-tomb|good.0',
  'PrefabAdventures|adventures-quest-fourth-wall.json|fourth-wall-soso|possibleRewardsBase.1.content'
];
for (const id of ids) {
  const u = units.find(x => x.id === id);
  console.log('ID ' + id);
  console.log('EN ' + (u ? u.e : 'NOT FOUND'));
  console.log('ZH ' + (zh[id] ?? 'NOT FOUND'));
  console.log('');
}
