import fs from 'node:fs';
const dir='_upstream/game-data';
const files=fs.readdirSync(dir).filter(f=>f.endsWith('.json'));
function shape(v, depth=0){
  if (Array.isArray(v)) {
    if (v.length===0) return '[]';
    const inner = shape(v[0], depth+1);
    return '[' + inner + ' x' + v.length + ']';
  }
  if (v===null) return 'null';
  if (typeof v==='object') {
    if (depth>2) return '{...}';
    return '{' + Object.entries(v).slice(0,40).map(([k,x])=>k+':'+shape(x,depth+1)).join(', ') + '}';
  }
  if (typeof v==='string') return 'str(' + Math.min(v.length,40) + ')';
  return typeof v;
}
for (const f of files){
  const d = JSON.parse(fs.readFileSync(dir+'/'+f,'utf8'));
  const items = d.items;
  const firstKey = Array.isArray(items) ? 'ARRAY' : Object.keys(items)[0];
  const sample = Array.isArray(items) ? items[0] : items[firstKey];
  console.log('### ' + f + ' | type=' + d.type + ' | count=' + (Array.isArray(items)?items.length:Object.keys(items).length));
  console.log('   id=' + firstKey);
  console.log('   ' + shape(sample));
  console.log('');
}
