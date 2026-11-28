# 硬编码漏网清单（数据 mod 覆盖不到的文案）

游戏走后数据本地化：界面字符串在 `game-data/locales-en-*.json`，内容字符串在各 `game-data/*.json`。
但仍有少量文案直接写在 `scripts/*.js` 里，`LOCALES` mod 无法覆盖 —— 这些就是本汉化**唯一**翻不到的部分。

定位方式：`node tools/scan-hardcoded.mjs`（扫描脚本里的英文 UI 字面量）。

## 玩家真正会看到的（优先级高）

| 文案 | 位置 | 场景 |
|---|---|---|
| `Adventure party` | `scripts/cursor-enrichment-providers.js:348` | 把角色拖到冒险上时的提示条标题 |
| `Build` / `Forage` / `Work` | 同文件 `:13-17`（`SKILLS` 数组） | 同一条提示条里的技能名 |
| `Replaces {name}.` / `the current adventurer` | 同文件 `:358` | 提示条里「替换某某」那一行 |
| `Start digging` / `Build speed` | 同文件 `:148`、`:279` | 拖到岩石/建筑上的提示条 |
| `Speed` / `Amount` | 同文件 `:331`、`:337` | 建筑提示条数值行 |
| `Select a name for your castle` | `scripts/ui-element-castle-namer.js:89` | 城堡命名窗标题 |
| `Current Time` | `scripts/ui-element-undocked-tooltip.js:76` | 独立浮窗标题 |
| `Missing required building` / `Full storage` / `No worker` | `scripts/tooltips.js:334/336/338` | 生产建筑提示 |
| `Storage occupied by different recipe` | `scripts/building-special-production.js:52` | 生产建筑提示 |
| `Talk to` | `scripts/building-special-visitors-hall.js:24` | 访客大厅提示 |
| `Invalid time` | `scripts/time-display.js:92` | 时间显示异常 |

## mod 面板 / 加载器报错（`scripts/_game-data.js`）

玩家在「设置 → Mods」里加错链接时会看到：

- `This is not a valid URL. Mods must be loaded via http:// or https://.`（:325）
- `Please enter the URL of a mod file (JSON or CSS).`（:322）
- `This URL is already in the list.`（:329）
- `The mod list is limited to {n} kB. Remove a mod before adding another one.`（:338-339）
- `The request timed out after {n} seconds.`（:366）
- `The file does not contain valid JSON.`（:376）
- `A mod pack may not list other packs.`（:505）
- `The type "{t}" is not used by the game.`（:535）

## 不适用的

`state-convert-to-newest.js`、`_error-report.js`、`message-system.js` 里那些
「Converted …」「Removed …」是**存档迁移日志**（写进 console / 迁移记录），普通玩家看不到，不译也不影响。

## 怎么补

1. **推荐：等作者搬进 JSON。** 这符合他自己那条更新说明（"Turned all remaining hard-coded strings into JSON"），他漏了这几处。给他提 issue 时，把上面「玩家真正会看到的」表格贴过去即可，附上 `cursor-enrichment-providers.js:348` 这样的行号。
2. **临时方案：用户脚本。** 内置的 mod 通道只有 JSON（数据）和 CSS（样式），没有 JS，所以只能用浏览器扩展补一层：
   `extras/castle-digger-zh-extras.user.js`（Tampermonkey / Violentmonkey 安装，只在 `castle-digger.com` 生效）。
   它用 `MutationObserver` 在拖拽提示条重绘后立刻改字，作用域限定在 `.cursor-enrichment`、mod 面板和消息区，不会碰游戏正文。
3. **作者合并后**：把这几条文案补进 `dist/castle-digger-zh-cn-ui.json` 对应 key，就能删掉用户脚本。
