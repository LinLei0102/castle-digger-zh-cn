import fs from 'node:fs';
import path from 'node:path';

const DIR = '_upstream/scripts';
const files = fs.readdirSync(DIR).filter(f => f.endsWith('.js'));

// ---------- 1. tokenize: collect every string literal with its line + context ----------
function tokenize(src) {
  const out = [];
  let i = 0, line = 1;
  const n = src.length;
  while (i < n) {
    const c = src[i];
    if (c === '\n') { line++; i++; continue; }
    if (c === '/' && src[i + 1] === '/') { while (i < n && src[i] !== '\n') i++; continue; }
    if (c === '/' && src[i + 1] === '*') { i += 2; while (i < n && !(src[i] === '*' && src[i + 1] === '/')) { if (src[i] === '\n') line++; i++; } i += 2; continue; }
    if (c === "'" || c === '"' || c === '`') {
      const quote = c;
      const startLine = line;
      let value = '';
      i++;
      while (i < n) {
        const ch = src[i];
        if (ch === '\\') { value += src[i + 1] ?? ''; i += 2; continue; }
        if (ch === quote) { i++; break; }
        if (ch === '\n') { line++; if (quote !== '`') break; }
        if (quote === '`' && ch === '$' && src[i + 1] === '{') {
          let depth = 1, j = i + 2;
          while (j < n && depth > 0) { if (src[j] === '{') depth++; else if (src[j] === '}') depth--; j++; }
          value += src.slice(i, j);
          i = j;
          continue;
        }
        value += ch;
        i++;
      }
      const lineText = src.split('\n')[startLine - 1] ?? '';
      out.push({ value, line: startLine, context: lineText.trim().slice(0, 200) });
      continue;
    }
    i++;
  }
  return out;
}

// ---------- 2. all English strings the game can already translate ----------
const known = new Set();
const knownKeys = new Set();
const GD = '_upstream/game-data';
const walkValues = (node) => {
  if (typeof node === 'string') { known.add(node); return; }
  if (Array.isArray(node)) { node.forEach(walkValues); return; }
  if (node && typeof node === 'object') Object.values(node).forEach(walkValues);
};
for (const f of fs.readdirSync(GD).filter(f => f.endsWith('.json'))) {
  const d = JSON.parse(fs.readFileSync(path.join(GD, f), 'utf8'));
  walkValues(d.items);
  if (d.type === 'LOCALES') for (const loc of Object.values(d.items)) for (const k of Object.keys(loc.strings ?? {})) knownKeys.add(k);
}

// ---------- 3. classify ----------
const TECH = /^(https?:|[.#][\w-]|var\(|--|[a-z-]+\s*:|[\w-]+\.[\w-]+$)/;
const CODEISH = /(^[a-z0-9_-]+$)|(^[A-Za-z]+(?:[A-Z][a-z]+)+$)|(^\d)|(\.(js|css|json|svg|webp|png|gif|woff2)$)|(^[A-Z_]+$)|(%[sd])|(^\s*$)/;
const DEVLOG = /^(Converted|Moved|Removed|Replaced|Reset|Rebuilt|Unlocked|Added|Recovered|Left unknown|Mapped trait|Game data|Invalid |Unsupported|Unknown |Missing |Cannot parse|Expected |Received )/;
const isProse = s => /[A-Za-z]{2,}/.test(s) && (/\s/.test(s.trim()) || s.trim().length <= 24);

const DOM_MARK = /(innerHTML|innerText|textContent|placeholder|aria-label|ariaLabel|alt\s*=|title\s*=|insertAdjacentHTML|document\.title|\.label|tooltipText|toast|setTitle)/;

const results = new Map();

for (const f of files) {
  const src = fs.readFileSync(path.join(DIR, f), 'utf8');
  const logical = f.replace(/\.[0-9a-f]{12}\.js$/, '').replace(/\.js$/, '');
  for (const tok of tokenize(src)) {
    const raw = tok.value;
    if (!raw) continue;
    // strip html tags/entities to test the text payload
    const text = raw.replace(/<[^>]*>/g, ' ').replace(/&[a-z]+;/g, ' ').replace(/\$\{[^}]*\}/g, ' ');
    const trimmed = text.trim();
    if (!trimmed) continue;
    if (!isProse(trimmed)) continue;
    if (CODEISH.test(trimmed)) continue;
    if (TECH.test(trimmed)) continue;
    if (/^[a-z]+(-[a-z]+)+$/.test(trimmed)) continue;
    if (known.has(raw) || known.has(trimmed)) continue;    // 已进 JSON，可翻译
    if (knownKeys.has(trimmed)) continue;                   // 这是 t() 的键，本身可翻译
    if (/=|\bclass\b/.test(trimmed) && !/\s[a-z]{3,}\s/.test(trimmed)) continue;  // 纯属性碎片
    if (!trimmed.replace(/[^A-Za-z ]/g, '').trim()) continue;
    // 只留有“面向玩家”迹象的
    const tier = DOM_MARK.test(tok.context) || /<[a-z][^>]*>/i.test(raw) ? 'HIGH'
      : /^(Adventure|Claim|Select|Talk|Current|Missing|Full|No |Invalid|Storage|Message|Save|Array)/.test(trimmed) ? 'MEDIUM'
      : 'LOW';
    const key = logical + ':' + tok.line;
    if (!results.has(key)) results.set(key, { file: logical, line: tok.line, text: trimmed.slice(0, 90), tier, context: tok.context.slice(0, 90) });
  }
}

const rows = [...results.values()];
const byTier = t => rows.filter(r => r.tier === t);
const show = (t) => {
  const arr = byTier(t);
  console.log('\n===== ' + t + ' (' + arr.length + ') =====');
  for (const r of arr) console.log(r.file + ':' + r.line + '\t' + r.text) ;
};
console.log('total candidates: ' + rows.length);
show('HIGH');
show('MEDIUM');
console.log('\n(LOW 数量: ' + byTier('LOW').length + '，多为日志/内部错误，未列出)');
fs.writeFileSync('_work/audit-hardcoded.json', JSON.stringify(rows, null, 1));
