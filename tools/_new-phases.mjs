import fs from 'node:fs';
const units = JSON.parse(fs.readFileSync('_work/units.json', 'utf8'));
const fresh = units.filter(u => u.id.startsWith('L|tooltip.currentTime.phase.') || u.id.startsWith('L|ui.options.mods.error.') || u.id.startsWith('L|ui.options.mods.status.') || u.id === 'L|ui.castle.defaultName' || u.id === 'L|game.building.visitors.talkTo');
fs.writeFileSync('_work/chunks/ui013.json', JSON.stringify({ id: 'ui013', cat: 'ui', units: fresh.map(u => ({ k: u.id, e: u.e })) }, null, 1));

const zh = {
  'L|ui.castle.defaultName': '为你的城堡取个名字',
  'L|ui.options.mods.error.notObject': '游戏数据不是一个对象。',
  'L|ui.options.mods.error.missingWrapper': '游戏数据{type}缺少 { type, items } 这层外壳。',
  'L|ui.options.mods.error.emptyUrl': '请输入模组文件的链接（JSON 或 CSS）。',
  'L|ui.options.mods.error.invalidUrl': '这不是有效的链接。模组必须通过 http:// 或 https:// 载入。',
  'L|ui.options.mods.error.duplicateUrl': '这个链接已经在列表里了。',
  'L|ui.options.mods.error.listTooLarge': '模组列表上限为 {kilobytes} kB。请先删掉一个模组再添加。',
  'L|ui.options.mods.error.timeout': '请求超时，超过 {seconds} 秒。',
  'L|ui.options.mods.error.cors': '无法读取这个文件。对方服务器多半不允许跨域请求（需要发送 "Access-Control-Allow-Origin" 响应头），也可能压根连不上。',
  'L|ui.options.mods.error.invalidJson': '这个文件不是合法的 JSON。',
  'L|ui.options.mods.error.http': '服务器返回 HTTP {status}。',
  'L|ui.options.mods.error.packNested': '模组包不能嵌套模组包。',
  'L|ui.options.mods.error.packItems': '模组包的 "items" 字段不是一串模组链接。',
  'L|ui.options.mods.error.unknownType': '类型「{type}」游戏里用不到。',
  'L|ui.options.mods.error.stylesheet': '样式表无法载入。对方服务器可能连不上，也可能不允许跨域请求。',
  'L|ui.options.mods.status.stylesheetLoaded': '样式表已载入。',
  'L|ui.options.mods.status.pack': '模组包{label}：{total} 个模组已载入 {loaded} 个。',
  'L|ui.options.mods.status.loaded': '已载入 {count} 项，类型「{type}」。',
  'L|tooltip.currentTime.phase.midnight': '午夜',
  'L|tooltip.currentTime.phase.predawn': '天将明',
  'L|tooltip.currentTime.phase.dawn': '黎明',
  'L|tooltip.currentTime.phase.aurora': '曙光',
  'L|tooltip.currentTime.phase.sunup': '日出',
  'L|tooltip.currentTime.phase.morning': '上午',
  'L|tooltip.currentTime.phase.midday': '正午',
  'L|tooltip.currentTime.phase.afternoon': '下午',
  'L|tooltip.currentTime.phase.sunset': '日落',
  'L|tooltip.currentTime.phase.eventide': '薄暮',
  'L|tooltip.currentTime.phase.twilight': '暮色',
  'L|tooltip.currentTime.phase.gloaming': '昏暮',
  'L|tooltip.currentTime.phase.dusk': '黄昏',
  'L|tooltip.currentTime.phase.nightfall': '入夜',
  'L|tooltip.currentTime.phase.night': '夜晚',
  'L|tooltip.currentTime.phase.invalid': '未知',
  'L|game.building.visitors.talkTo': '与{name}交谈'
};
fs.writeFileSync('_work/zh/ui013.json', JSON.stringify(zh, null, 1));
console.log('units', fresh.length, 'translated', Object.keys(zh).length, 'match', fresh.length === Object.keys(zh).length);
