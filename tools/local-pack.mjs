// 生成一份指向本机服务器的 mod pack，方便在游戏里直接试用（不动发布用的 pack）
import fs from 'node:fs';
const base = process.env.LOCAL_BASE ?? 'http://127.0.0.1:8098';
const src = JSON.parse(fs.readFileSync('dist/castle-digger-zh-cn.modpack.json', 'utf8'));
const items = src.items.map(u => base + '/' + u.split('/').pop());
const pack = {
  ...src,
  items,
  name: src.name + '（本地测试）',
  description: '本地测试版：指向 ' + base + '。仅供自己验证，发布请用 castle-digger-zh-cn.modpack.json。'
};
fs.writeFileSync('dist/castle-digger-zh-cn.modpack.local.json', JSON.stringify(pack, null, 1));
console.log('wrote dist/castle-digger-zh-cn.modpack.local.json with ' + items.length + ' items -> ' + base);
