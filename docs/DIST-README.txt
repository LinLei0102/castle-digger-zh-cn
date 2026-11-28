Castle Digger 简体中文汉化 —— 发布文件

最简安装（作者已内置入口）：
  游戏 → 齿轮 → Language → 选「简体中文」→ 页面自动重载，游戏会自己把下面的 modpack 加进 Mods。

手动安装：
  齿轮 → Mods → 粘贴 https://raw.githubusercontent.com/LinLei0102/castle-digger-zh-cn/main/dist/castle-digger-zh-cn.modpack.json → Add → 刷新。

文件清单：
castle-digger-zh-cn.modpack.json   ← 装这个（含下面全部文件，也是作者内置入口指向的文件）
castle-digger-zh-cn-ui.json        界面/提示/帮助/制作人员（1188 条）
castle-digger-zh-cn-content.json   建筑、资源、增益、特质、创新、地表建筑
castle-digger-zh-cn-persons.json   角色与访客
castle-digger-zh-cn-adv-*.json     8 个冒险数据文件（内容量主要在这里）
castle-digger-zh-cn-flavor.json    城堡名、技能评语、问候、时段名、报告氛围文本、语法占位符

卸载：Mods 面板删掉那条 → 刷新 → Language 选回 English。
所有文件都是纯 JSON（游戏 LOCALES 类型 mod），不含任何游戏美术或原始数据。
构建方式：tools/build-mod.mjs；覆盖率：docs/COVERAGE.md。
