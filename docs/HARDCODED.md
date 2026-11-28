# 硬编码漏网清单（数据 mod 覆盖不到的文案）

游戏走后数据本地化：界面字符串在 `game-data/locales-en-*.json`，内容字符串在各 `game-data/*.json`。
偶尔仍有少量文案直接写在 `scripts/*.js` 里，`LOCALES` mod 覆盖不到。定位方式：`node tools/scan-hardcoded.mjs`。

## 状态：拖拽提示条已被上游修好（2026-11-28 那次更新）

上一版里最扎眼的 `Adventure party / Build / Forage / Work / Start digging / Build speed / Speed / Amount / Replaces …`
都是写死在 `scripts/cursor-enrichment-providers.js` 里的。作者在新版把它们换成了 `t()` 键
（`tooltip.enrichment.*`、`ui.adventure.skillName.*`），并修掉了 `${wage}` 这个模板字符串 bug。
本汉化已补齐这 20 条：

| 键 | 原文 | 译文 |
|---|---|---|
| `tooltip.enrichment.startDigging` | Start digging | 开始挖掘 |
| `tooltip.enrichment.digTime` | Dig time | 挖掘时间 |
| `tooltip.enrichment.cannotAssignHere` | Cannot assign here | 不能指派到这里 |
| `tooltip.enrichment.cost` | Cost | 花费 |
| `tooltip.enrichment.free` | free | 免费 |
| `tooltip.enrichment.size` | Size | 尺寸 |
| `tooltip.enrichment.buildTime` | Build time | 建造时间 |
| `tooltip.enrichment.invalidLocation` | Invalid location | 位置无效 |
| `tooltip.enrichment.hoverFreeTile` | Hover a free tile to construct this. | 把图纸悬停在空格子上即可建造。 |
| `tooltip.enrichment.replacesWorker` | Replaces {name}. | 替换 {name}。 |
| `tooltip.enrichment.replacesAdventurer` | Replaces {name}. | 替换 {name}。 |
| `tooltip.enrichment.currentWorker` | the current worker | 当前工人 |
| `tooltip.enrichment.currentAdventurer` | the current adventurer | 当前冒险者 |
| `tooltip.enrichment.buildSpeed` | Build speed | 建造速度 |
| `tooltip.enrichment.speed` | Speed | 速度 |
| `tooltip.enrichment.amount` | Amount | 数量 |
| `tooltip.enrichment.skillWithName` | {skill} skill | {skill}技能 |
| `tooltip.enrichment.teacher` | Teacher: {name} ({skill}) | 师傅：{name}（{skill}） |
| `tooltip.enrichment.unknown` | unknown | 未知 |
| `tooltip.enrichment.adventureParty` | Adventure party | 冒险队 |

顺手跟进的上游文案改动（数值/标记变了，译文同步）：

| 键 | 变化 |
|---|---|
| `ui.options.autoPause.idleNeed.tooltip` | 「资源不足」判定由 5 天改为 2-3 天 |
| `ui.credits.testers.body` | `ultimate` 加了 `<span class="ultimate-word">` 高亮，译文补上同款标签 |
| `game.resource.accounting.payday` | `${wage}` 改为真占位符 `{wage}`，译文同步 |

## 仍未覆盖（截至同一次更新）

| 文案 | 位置 | 场景 |
|---|---|---|
| `Select a name for your castle` | `scripts/ui-element-castle-namer.js:89` | 城堡命名窗标题 |
| `Current Time` | `scripts/ui-element-undocked-tooltip.js:76` | 独立浮窗标题 |
| `Missing required building` / `Full storage` / `No worker` | `scripts/tooltips.js:334/336/338` | 生产建筑提示 |
| `Storage occupied by different recipe` | `scripts/building-special-production.js:52` | 生产建筑提示 |
| `Talk to` | `scripts/building-special-visitors-hall.js:24` | 访客大厅提示 |
| `Invalid time` | `scripts/time-display.js:92` | 时间显示异常 |

### 深度审计新发现：一天里的时段名（16 条）

`scripts/time-display.js` 的 `getDaytime()` 返回的是**硬编码英文**，而它被喂进 `tooltip.currentTime.heading`
（我们的译文是「第{day}天，{time}」），所以时间提示会长成 **「第3天，Dawn」**。这条提示玩家一直能碰到，
是漏得最明显的一处。16 个值：

| 原文 | 译文 | 原文 | 译文 |
|---|---|---|---|
| `Midnight` | 午夜 |
| `Predawn` | 天将明 |
| `Dawn` | 黎明 |
| `Aurora` | 曙光 |
| `Sunup` | 日出 |
| `Morning` | 上午 |
| `Midday` | 正午 |
| `Afternoon` | 下午 |
| `Sunset` | 日落 |
| `Eventide` | 薄暮 |
| `Twilight` | 暮色 |
| `Gloaming` | 昏暮 |
| `Dusk` | 黄昏 |
| `Nightfall` | 入夜 |
| `Night` | 夜晚 |
| `Invalid time` | 时间无效 |

另有两类不太重要的：

- **12 个默认君主名**（Reginald / Nyasha / Erik / Elena / Baldric / Alex / Riven / Osric / Richard / Ingrid / Kofi / Morgana，
  `ui-element-options-customization.js:93-99`）：选立绘时会预填进姓名框。属人名，留着英文不算错，只是不算汉化。
- **按键名**（Shift / Escape / Tab / Enter / Ctrl / Control）：快捷键提示里本来就该显示英文键名，不译。

mod 面板 / 加载器报错（`scripts/_game-data.js`，玩家在「设置 → Mods」里加错链接时会看到）：
`This is not a valid URL…`、`Please enter the URL of a mod file…`、`This URL is already in the list.`、
`The mod list is limited to …`、`The request timed out after …`、`The file does not contain valid JSON.`、
`A mod pack may not list other packs.`、`The type "…" is not used by the game.`

## 不适用的

`state-convert-to-newest.js`、`_error-report.js`、`message-system.js` 里那些「Converted …」「Removed …」
是存档迁移日志（写进 console / 迁移记录），玩家看不到，不译也不影响。

## 怎么补

1. **推荐：继续让上游搬进 JSON。** 打包进 issue 时贴上面「仍未覆盖」那张表（带行号）。
2. **临时方案：用户脚本 `extras/castle-digger-zh-extras.user.js`**（Tampermonkey）。mod 通道只有 JSON 与 CSS，没有 JS，
   这些字面量只能用浏览器扩展补。脚本里的提示条词条现在已是「保险丝」——上游修好了就不再命中，留着不影响。
