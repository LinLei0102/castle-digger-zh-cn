import fs from 'node:fs';
import path from 'node:path';

const OUT = 'dist';
const RAW_BASE = process.env.RAW_BASE ?? 'https://raw.githubusercontent.com/USER/castle-digger-zh-cn/main/dist';

const units = JSON.parse(fs.readFileSync('_work/units.json', 'utf8'));
const zh = {};
for (const f of fs.readdirSync('_work/zh')) {
  if (!f.endsWith('.json')) continue;
  Object.assign(zh, JSON.parse(fs.readFileSync(path.join('_work/zh', f), 'utf8')));
}

const SKIP_COLLECTIONS = new Set(['SKILL_NAMES']);

const missing = units.filter(u => !(u.id in zh)).map(u => u.id);
const strings = {};
const data = {};       // collection -> id -> nested object
const arrays = {};     // collection -> arrayIdx -> value (top-level arrays)
const fileGroups = {}; // logical group -> data tree

function groupOf(file, collection) {
  if (collection === 'LOCALES') return 'ui';
  if (collection === 'PrefabAdventures') return 'adv-' + file.replace(/^adventures-/, '').replace(/\.json$/, '');
  if (['PrefabPersons', 'Visitors'].includes(collection)) return 'persons';
  if (['RANDOM_CASTLE_NAMES', 'FORAGING_SKILL_LABELS', 'BUILDING_SKILL_LABELS', 'WORKING_SKILL_LABELS', 'TUTORIAL_GREETINGS', 'ZOMBIE_NAME_PARTS'].includes(collection)) return 'flavor';
  return 'content';
}

function setDeep(obj, pathParts, value) {
  let cur = obj;
  for (let i = 0; i < pathParts.length - 1; i++) {
    const k = pathParts[i];
    if (typeof cur[k] !== 'object' || cur[k] === null) cur[k] = {};
    cur = cur[k];
  }
  cur[pathParts[pathParts.length - 1]] = value;
}

for (const u of units) {
  const v = zh[u.id];
  if (typeof v !== 'string') continue;
  const parts = u.id.split('|');
  if (parts[0] === 'L') { strings[parts[1]] = v; continue; }
  const [collection, file, itemId, field] = parts;
  if (!field) { console.log('skip malformed unit ' + u.id); continue; }
  if (SKIP_COLLECTIONS.has(collection)) continue;
  const g = groupOf(file, collection);
  fileGroups[g] = fileGroups[g] ?? { strings: {}, data: {} };
  const root = fileGroups[g].data;
  root[collection] = root[collection] ?? {};
  // top-level array collections: id is the array index, field is "item"
  const isTopArray = ['RANDOM_CASTLE_NAMES', 'FORAGING_SKILL_LABELS', 'BUILDING_SKILL_LABELS', 'WORKING_SKILL_LABELS', 'TUTORIAL_GREETINGS', 'ZOMBIE_NAME_PARTS'].includes(collection);
  if (isTopArray) {
    const isStringArray = ['RANDOM_CASTLE_NAMES', 'FORAGING_SKILL_LABELS', 'BUILDING_SKILL_LABELS', 'WORKING_SKILL_LABELS'].includes(collection);
    if (isStringArray) { root[collection][itemId] = v; continue; }
    root[collection][itemId] = root[collection][itemId] ?? {};
    const container = root[collection];
    if (collection === 'ZOMBIE_NAME_PARTS') {
      // field like "item.3" -> sounds[3]; itemId is the array name
      const m = field.match(/^item\.(\d+)$/);
      if (m) { container[itemId] = container[itemId] ?? {}; container[itemId][m[1]] = v; }
    } else if (collection === 'TUTORIAL_GREETINGS') {
      const [sub, idx] = field.split('.');
      container[itemId] = container[itemId] ?? {};
      container[itemId][sub] = v;
    } else {
      const m = field.match(/^item\.(\d+)$/);
      if (m) { container[itemId] = container[itemId] ?? {}; container[itemId][m[1]] = v; }
    }
    continue;
  }
  root[collection][itemId] = root[collection][itemId] ?? {};
  setDeep(root[collection][itemId], field.split('.'), v);
}

// hand-written overlays (grammar placeholders, report conditions, skill names)
fileGroups['flavor'] = fileGroups['flavor'] ?? { strings: {}, data: {} };
fileGroups['flavor'].data.SKILL_NAMES = { skillBuilder: '建造技能', skillForager: '采集技能', skillWorker: '工作技能' };
fileGroups['flavor'].data.PLACEHOLDER_SETS = {
  plural: {
    '[us]': { plural: '我们', singular: '我' },
    '[we]': { plural: '我们', singular: '我' },
    '[we all]': { plural: '我们大家', singular: '我' },
    '[our]': { plural: '我们的', singular: '我的' },
    '[our group]': { plural: '我们这群人', singular: '我' },
    '[ours]': { plural: '我们的', singular: '我的' },
    '[ourselves]': { plural: '我们自己', singular: '我自己' },
    '[are]': { plural: '是', singular: '是' },
    '[were]': { plural: '当时是', singular: '当时是' },
    '[s]': { plural: '', singular: '' },
    "[we're]": { plural: '我们', singular: '我' }
  },
  gendered: {
    '[he]': { male: '他', female: '她' },
    '[him]': { male: '他', female: '她' },
    '[his]': { male: '他的', female: '她的' },
    '[himself]': { male: '他自己', female: '她自己' },
    '[son]': { male: '儿子', female: '女儿' }
  }
};
fileGroups['flavor'].data.REPORT_CONDITIONS = {
  mood: {
    0: { options: { 0: { text: '……<u>又累又营养不良</u>。', after: '。' } } },
    1: { options: { 0: { text: '……我的肚子一直在叫，因为<u>这次任务我连饭都没吃就走了</u>。', after: '。' }, 1: { text: '……我饿得不行，因为城堡里根本没有东西可吃。', after: '。' } } },
    2: { options: { 0: { text: '……整个过程我都像在挨饿，因为<u>我已经好几天没吃过东西了</u>。', after: '。' } } },
    3: { options: { 0: { text: '……我提过我这一路有多累吗？', after: '。' } } },
    4: { options: { 0: { text: '……我还在留意工钱，因为<u>上次发薪实在让人失望</u>。', after: '。' } } }
  },
  castlePlaceholders: [
    { token: '[the castle]', withName: '{castle}', withoutName: '城堡' },
    { token: '[new castle]', withName: '新的{castle}', withoutName: '新的城堡' },
    { token: '[home]', withName: '{castle}这个家', withoutName: '家' }
  ]
};

fileGroups['flavor'].data.REPORT_STYLES = {
  zombie: { cryptic: {
    0: { text: '我……记得……死之前……城堡……循环…… ' },
    1: { text: '我……记得……死之前……大焚毁……开端……' },
    2: { text: '我……记得……死之前……一千年……又一次…… ' },
    3: { text: '记得……记不起来…… ' },
    4: { text: '记得……记……不…… ' }
  } },
  archon: { punctuation: {
    0: ['。', '。然而，还有更多话未说出口……', 0.15],
    1: ['！', '……这不过是宇宙织锦中的一根线。', 0.15],
    2: ['？', '？这个问题本身就暴露了你的局限。', 0.15]
  }, cryptic: {
    0: { text: '有些真相我可以告诉你，但你这凡人的心智会在它们的分量下碎裂。' },
    1: { text: '我见过这个轮回。它结束的方式，和此前每一次都一样。' },
    2: { text: '你想知道的东西，只会让你的绝望来得更快。' },
    3: { text: '命运的织锦有着你无法感知的纹样，而我看得一清二楚。' },
    4: { text: '群星之间的虚空低语着秘密。只有我能听见。' },
    5: { text: '你们凡人的挣扎，让那些在现实夹缝的阴影中旁观的存在觉得有趣。' },
    6: { text: '即便是国王与女王，也不过是跨越万古的棋局里的棋子。' },
    7: { text: '我数过你生命的丝线。数目正在减少。' },
    8: { text: '古老者们骚动起来。天轮每转一圈，它们的苏醒就更近一步。' },
    9: { text: '对超越死亡者而言，时间只是幻觉。你的结局，我早已见过。' }
  } }
};

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

const written = [];
function emit(name, payload) {
  const file = path.join(OUT, name);
  fs.writeFileSync(file, JSON.stringify(payload, null, 1));
  written.push({ name, bytes: fs.statSync(file).size });
}

const uiStrings = { type: 'LOCALES', items: { zh: { name: '简体中文', direction: 'ltr', strings } } };
emit('castle-digger-zh-cn-ui.json', uiStrings);

// CSS 里写死的文案（作者用 html[lang="de"] 的同一套做法），作为 CSS mod 一起发
fs.copyFileSync('src/castle-digger-zh-cn.css', path.join(OUT, 'castle-digger-zh-cn.css'));

const order = Object.keys(fileGroups).sort();
const files = ['castle-digger-zh-cn-ui.json', 'castle-digger-zh-cn.css'];
for (const g of order) {
  const fg = fileGroups[g];
  const payload = { type: 'LOCALES', items: { zh: { data: fg.data } } };
  const name = g === 'ui' ? 'castle-digger-zh-cn-ui-extra.json' : 'castle-digger-zh-cn-' + g + '.json';
  emit(name, payload);
  files.push(name);
}

const pack = {
  type: 'ModPack',
  items: files.map(f => RAW_BASE + '/' + f),
  name: 'Castle Digger 简体中文',
  author: '汉化社区',
  description: '简体中文语言包：界面、提示、建筑、角色、冒险与风味文本。安装后在 设置 → 语言 中切换为「简体中文」。'
};
emit('castle-digger-zh-cn.modpack.json', pack);

if (fs.existsSync('docs/DIST-README.txt')) fs.copyFileSync('docs/DIST-README.txt', path.join(OUT, 'README-安装.txt'));

const report = {
  units: units.length,
  translated: units.length - missing.length,
  missing: missing.length,
  missingSample: missing.slice(0, 20),
  stringKeys: Object.keys(strings).length,
  files: written
};
fs.writeFileSync(path.join(OUT, 'build-report.json'), JSON.stringify(report, null, 1));
console.log(JSON.stringify({ units: report.units, translated: report.translated, missing: report.missing, stringKeys: report.stringKeys }));
for (const w of written) console.log(w.name + '\t' + w.bytes);
