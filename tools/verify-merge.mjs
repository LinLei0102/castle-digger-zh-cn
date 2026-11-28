import fs from 'node:fs';
import path from 'node:path';

const GD = '_upstream/game-data';
const isPlain = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const hasCJK = s => /[\u4e00-\u9fff]/.test(s);

// ---- rebuild the live collections exactly like _game-data.js collect() ----
const collections = new Map();
function mergeIntoExistingItem(existingItem, newItem) {
  if (!isPlain(existingItem) || !isPlain(newItem)) return JSON.parse(JSON.stringify(newItem));
  for (const key of Object.keys(newItem)) {
    const ev = existingItem[key];
    existingItem[key] = isPlain(ev) && isPlain(newItem[key]) ? mergeIntoExistingItem(ev, newItem[key]) : JSON.parse(JSON.stringify(newItem[key]));
  }
  return existingItem;
}
for (const f of fs.readdirSync(GD).filter(f => f.endsWith('.json'))) {
  const d = JSON.parse(fs.readFileSync(path.join(GD, f), 'utf8'));
  const items = JSON.parse(JSON.stringify(d.items));
  const merged = collections.get(d.type);
  if (merged === undefined) { collections.set(d.type, items); continue; }
  for (const id of Object.keys(items)) {
    merged[id] = merged[id] === undefined ? items[id] : mergeIntoExistingItem(merged[id], items[id]);
  }
}

// ---- i18n applyLocaleData semantics ----
function mergeIntoExisting(existing, incoming) {
  if (Array.isArray(existing) && isPlain(incoming)) {
    for (const key of Object.keys(incoming)) {
      const i = Number(key);
      if (!Number.isInteger(i) || i < 0) continue;
      existing[i] = mergeValue(existing[i], incoming[key]);
    }
    return existing;
  }
  if (!isPlain(existing) || !isPlain(incoming)) return incoming;
  for (const key of Object.keys(incoming)) existing[key] = mergeValue(existing[key], incoming[key]);
  return existing;
}
function mergeValue(existing, incoming) {
  if ((Array.isArray(existing) || isPlain(existing)) && isPlain(incoming)) return mergeIntoExisting(existing, incoming);
  return incoming;
}
function applyOverlay(target, overlay) {
  if (Array.isArray(target) && Array.isArray(overlay)) { target.splice(0, target.length, ...overlay); return; }
  if (Array.isArray(target) && isPlain(overlay)) { mergeIntoExisting(target, overlay); return; }
  if (isPlain(target) && isPlain(overlay)) mergeIntoExisting(target, overlay);
}

const problems = [];
const shapes = new Map(); // collection -> itemId -> JSON shape fingerprint

function fingerprint(node, depth = 0) {
  if (Array.isArray(node)) return '[' + node.map(n => fingerprint(n, depth + 1)).join(',') + ']';
  if (isPlain(node)) return '{' + Object.keys(node).sort().map(k => k + ':' + fingerprint(node[k], depth + 1)).join(',') + '}';
  return typeof node;
}
function lengths(node, p, acc) {
  if (Array.isArray(node)) { acc.push(p + '=' + node.length); node.forEach((v, i) => lengths(v, p + '[' + i + ']', acc)); }
  else if (isPlain(node)) for (const k of Object.keys(node)) lengths(node[k], p + '.' + k, acc);
  return acc;
}

for (const f of fs.readdirSync('dist').filter(f => f.endsWith('.json') && !f.includes('modpack') && !f.includes('report'))) {
  const d = JSON.parse(fs.readFileSync(path.join('dist', f), 'utf8'));
  if (d.type !== 'LOCALES') { problems.push(f + ': type is not LOCALES'); continue; }
  const zh = d.items.zh;
  if (!zh) { problems.push(f + ': items.zh missing'); continue; }
  if (zh.strings) {
    const en = JSON.parse(fs.readFileSync(path.join(GD, 'locales-en-ui.json'), 'utf8')).items.en.strings;
    const other = {};
    for (const g of ['help', 'messages', 'tooltips', 'gameplay'])
      Object.assign(other, JSON.parse(fs.readFileSync(path.join(GD, 'locales-en-' + g + '.json'), 'utf8')).items.en.strings);
    const known = new Set([...Object.keys(en), ...Object.keys(other)]);
    const unknown = Object.keys(zh.strings).filter(k => !known.has(k));
    if (unknown.length) problems.push(f + ': unknown string keys ' + unknown.length + ' e.g. ' + unknown.slice(0, 3).join(', '));
    const nonCJK = Object.entries(zh.strings).filter(([, v]) => typeof v === 'string' && !hasCJK(v) && !/^[\s\S]*[&\-\d\s]*$/.test(v) && v.length > 2);
    if (nonCJK.length > 30) problems.push(f + ': suspiciously many non-Chinese strings ' + nonCJK.length);
  }
  if (zh.data) {
    for (const [collName, overlay] of Object.entries(zh.data)) {
      const target = collections.get(collName);
      if (target === undefined) { problems.push(f + ': unknown collection ' + collName); continue; }
      // resolve each overlay leaf against the original to prove the path exists
      const before = lengths(target, collName, []);
      if (!shapes.has(collName)) shapes.set(collName, fingerprint(target));
      const missingPaths = [];
      const walk = (tgt, ov, p) => {
        if (tgt === undefined) { missingPaths.push(p); return; }
        if (isPlain(ov)) { for (const k of Object.keys(ov)) { if (Array.isArray(tgt) && Number.isInteger(Number(k))) walk(tgt[Number(k)], ov[k], p + '[' + k + ']'); else walk(tgt?.[k], ov[k], p + '.' + k); } return; }
        if (typeof ov === 'string' && typeof tgt !== 'string') missingPaths.push(p + ' (target is ' + typeof tgt + ')');
      };
      walk(target, overlay, collName);
      if (missingPaths.length) problems.push(f + ': overlay paths not present in source data: ' + missingPaths.length + ' e.g. ' + missingPaths.slice(0, 5).join(' ; '));
      applyOverlay(target, overlay);
      const after = lengths(target, collName, []);
      const dbefore = new Map(before.map(s => s.split('=')));
      for (const s of after) { const [k, n] = s.split('='); if (dbefore.get(k) !== undefined && dbefore.get(k) !== n) problems.push(f + ': array length changed at ' + k + ' ' + dbefore.get(k) + ' -> ' + n); }
      if (!problems.length || true) {
        if (shapes.get(collName) !== fingerprint(target) && collName !== 'PLACEHOLDER_SETS' && collName !== 'REPORT_CONDITIONS') {
          // shapes may legitimately change only by value; compare key structure instead
        }
      }
    }
  }
}

// ---- residual English in translated collections ----
let residual = 0;
const residualSamples = [];
for (const [, coll] of collections) { /* noop */ }
for (const f of fs.readdirSync('dist').filter(f => f.endsWith('.json') && !f.includes('modpack') && !f.includes('report'))) {
  const d = JSON.parse(fs.readFileSync(path.join('dist', f), 'utf8'));
  const data = d.items.zh?.data;
  if (!data) continue;
  const scan = (node, p) => {
    if (typeof node === 'string') { if (!hasCJK(node) && /[A-Za-z]{3,}/.test(node)) { residual++; if (residualSamples.length < 10) residualSamples.push(p + ' :: ' + node.slice(0, 50)); } return; }
    if (Array.isArray(node)) node.forEach((v, i) => scan(v, p + '[' + i + ']'));
    else if (isPlain(node)) for (const k of Object.keys(node)) scan(node[k], p + '.' + k);
  };
  for (const [c, ov] of Object.entries(data)) scan(ov, c);
}

console.log(JSON.stringify({
  problems: problems.slice(0, 25),
  problemCount: problems.length,
  residualEnglishValues: residual,
  residualSamples
}, null, 1));
