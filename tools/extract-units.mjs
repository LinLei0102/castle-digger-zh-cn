import fs from 'node:fs';
import path from 'node:path';

const GD = '_upstream/game-data';
const OUT = '_work';
fs.mkdirSync(OUT + '/chunks', { recursive: true });
fs.mkdirSync(OUT + '/zh', { recursive: true });

const units = [];
const add = (u) => units.push(u);

const has = (v) => typeof v === 'string' && v.trim() !== '' && /[A-Za-z]/.test(v) && !/^(https?:|#|rgb)/i.test(v);
const push = (collection, file, itemId, field, value) => {
  if (!has(value)) return;
  add({ id: collection + '|' + file + '|' + itemId + '|' + field, e: value, file, collection });
};

// --- locale strings ---
for (const f of fs.readdirSync(GD).filter(f => /^locales-en-.*\.json$/.test(f)).sort()) {
  const d = JSON.parse(fs.readFileSync(path.join(GD, f), 'utf8'));
  for (const [k, v] of Object.entries(d.items.en.strings))
    if (typeof v === 'string' && v !== '')
      add({ id: 'L|' + k, e: v, file: f, collection: 'LOCALES', field: k });
}

const read = f => JSON.parse(fs.readFileSync(path.join(GD, f), 'utf8'));
const list = (id, coll, file, arr, field) => (arr ?? []).forEach((v, i) => push(coll, file, id, field + '.' + i, v));

for (const f of fs.readdirSync(GD).filter(f => f.endsWith('.json') && !f.startsWith('locales-'))) {
  const d = read(f);
  const t = d.type, items = d.items;
  if (t === 'ZOMBIE_NAME_PARTS') {
    for (const [k, arr] of Object.entries(items)) list(k, t, f, arr, 'item');
    continue;
  }
  for (const [id, it] of (Array.isArray(items) ? items.map((v, i) => [String(i), v]) : Object.entries(items))) {
    switch (t) {
      case 'PrefabBuildings': case 'Resources': case 'Buffs': case 'Traits': case 'TooltipEnrichments':
        push(t, f, id, 'name', it.name); push(t, f, id, 'description', it.description);
        if (t === 'TooltipEnrichments') list(id, t, f, it.aliases, 'aliases');
        break;
      case 'PrefabPersons':
        push(t, f, id, 'name', it.name); push(t, f, id, 'profession', it.profession); push(t, f, id, 'flavorText', it.flavorText);
        break;
      case 'Visitors':
        push(t, f, id, 'name', it.name); push(t, f, id, 'profession', it.profession);
        push(t, f, id, 'introFirst', it.introFirst); list(id, t, f, it.introRepeat, 'introRepeat');
        (it.trade ?? []).forEach((tr, i) => { push(t, f, id, 'trade.' + i + '.label', tr.label); push(t, f, id, 'trade.' + i + '.description', tr.description); });
        break;
      case 'Innovations':
        push(t, f, id, 'name', it.name); push(t, f, id, 'effectDescription', it.effectDescription);
        list(id, t, f, it.category, 'category');
        (it.recipes ?? []).forEach((r, i) => push(t, f, id, 'recipes.' + i + '.requirementVerbal', r.requirementVerbal));
        break;
      case 'PrefabOverworldStructures':
        push(t, f, id, 'description', it.description); push(t, f, id, 'maxedTooltip', it.maxedTooltip);
        list(id, t, f, it.stageNames, 'stageNames'); list(id, t, f, it.stageDescription, 'stageDescription'); list(id, t, f, it.stageActions, 'stageActions');
        break;
      case 'PrefabAdventures':
        push(t, f, id, 'preview', it.preview);
        list(id, t, f, it.names, 'names');
        for (const key of ['good', 'regular', 'bad', 'found_person', 'found_person_multiple']) list(id, t, f, it[key], key);
        (it.possibleRewardsBase ?? []).forEach((r, i) => push(t, f, id, 'possibleRewardsBase.' + i + '.content', r.content));
        if (it.disallowedAdventureOptions) for (const [k, v] of Object.entries(it.disallowedAdventureOptions)) push(t, f, id, 'disallowedAdventureOptions.' + k, v);
        break;
      case 'TUTORIAL_GREETINGS':
        push(t, f, id, 'title', it.title); push(t, f, id, 'text', it.text);
        break;
      case 'RANDOM_CASTLE_NAMES': case 'FORAGING_SKILL_LABELS': case 'BUILDING_SKILL_LABELS': case 'WORKING_SKILL_LABELS':
        push(t, f, id, 'item', it);
        break;
      case 'ZOMBIE_NAME_PARTS':
        if (Array.isArray(it)) list(id, t, f, it, 'item');
        break;
      case 'SKILL_NAMES':
        for (const [k, v] of Object.entries(it)) push(t, f, id, k, v);
        break;
      default: break;
    }
  }
}

fs.writeFileSync(OUT + '/units.json', JSON.stringify(units));
const byFile = {};
for (const u of units) { byFile[u.file] = byFile[u.file] || { n: 0, c: 0 }; byFile[u.file].n++; byFile[u.file].c += u.e.length; }
console.log('units', units.length, 'chars', units.reduce((n, u) => n + u.e.length, 0));
console.log(Object.entries(byFile).map(([k, v]) => k + '\t' + v.n + '\t' + v.c).join('\n'));
