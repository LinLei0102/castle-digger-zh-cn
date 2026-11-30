# 硬编码漏网清单（数据 mod 覆盖不到的文案）

游戏走后数据本地化：界面字符串在 `game-data/locales-en-*.json`，内容字符串在各 `game-data/*.json`。
偶尔仍有少量文案直接写在 `scripts/*.js` 里，`LOCALES` mod 覆盖不到。定位方式：`node tools/audit-hardcoded.mjs`
（全量 tokenizer 抽字面量 → 反查 game-data 的英文值/键 → 按是否写进 DOM 分级）。

## 时间线：提过的都修了

| 上游版本 | 本次更新补进 JSON 的 | 本汉化 |
|---|---|---|
| 2026-11-28 ①（`1795858859`） | 拖拽提示条整组：`tooltip.enrichment.*` 20 条（`Adventure party` / `Build` / `Forage` / `Work` / `Replaces …` 等）、`ui.adventure.skillName.*` | 已补，提交 `4a4396e` |
| 2026-11-28 ②（`1795859142`） | `ui.person.skills` / `ui.person.traits` / `ui.person.affectedBy` 真正接进代码；新增 `ui.pause.heading` / `ui.pause.hint` | 已补，提交 `507f1d0` |
| 2026-11-28 ③（`1795862568`） | 一天时段名 16 条 `tooltip.currentTime.phase.*`、mod 面板 18 条 `ui.options.mods.error/status.*`、`game.building.visitors.talkTo`、`ui.castle.defaultName` | 已补，提交 `4c79580` |
| 2026-11-28 ④（`1795864550`） | 制作人员「翻译」小节 `ui.credits.translations.*` | 已补，提交 `2994e7b` |
| 2026-11-30 ⑤（`1796051005`） | 学校身份角标 `ui.person.schoolRole.*`、挖到底提示 `ui.grid.rockBottom`、`ui.message.accept`、青蛙传令官 4 条 `ui.herald.*` + 4 条 `message.heraldUnlock.*`；**CSS 文本全部改走 `attr()`**；覆盖率文案加细分占位符 | 已补（含 CSS mod 退役），见 git log |

也就是说，玩家可见的正文/提示/报错现在**全部走 JSON**，数据 mod 能 100% 覆盖（界面键 1200 条全中）。

## CSS 里写死的文案（上游已改成 attr()，本汉化的 CSS mod 已退役）

有一层文案既不在 JSON、也不在 JS，而是写在样式表的 `content:` 里 —— 角色悬停卡的五条小标题
（`Before the burn:` / `Skills:` / `Traits:` / `Wages:` / `Affected by:`）。
作者对德语的处理方式是再写一组 `html[lang="de"]` 规则，**这就是「德语看着正常、中文不正常」的真正原因**。

我们曾用 CSS mod（`html[lang="zh"]` 覆盖）补过这一段；**2026-11-30 的上游更新把 CSS 文本全部改成属性驱动**：

```css
/* styles/tooltips.css、persons.css、grid-building.css、styles.css */
content: attr(data-label);
content: attr(data-school-role);
content: attr(data-rock-bottom-message);
```

属性值由 JS 用 `t()` 填，例如 `person-system.js` 的 `data-label="${t('ui.person.skills')}:"`、
`building-special-school.js` 的 `dataset.schoolRole = t('ui.person.schoolRole.master')`。
所以 `dist/castle-digger-zh-cn.css` 已移除 —— 留着反而会盖住 `attr()` 的结果。

## 现在仍然硬编码的（都不影响阅读）

| 文案 | 位置 | 说明 |
|---|---|---|
| 12 个默认君主名：Reginald / Nyasha / Erik / Elena / Baldric / Alex / Riven / Osric / Richard / Ingrid / Kofi / Morgana | `scripts/ui-element-options-customization.js:93-99` | 选立绘时预填进姓名框，属人名，留着不算错 |
| `Castle Digger` | `scripts/dynamic-document-title.js:1` | 浏览器标题里的品牌名，保留 |
| `Buy Me A Coffee`（ASCII 拼字） | `scripts/ui-element-credits.js:26` | 制作人员名单里的美术字，图片按钮另有译名 |
| `Shift` / `Escape` / `Tab` / `Enter` / `Ctrl` / `Control` | `scripts/input-hints.js`、`scripts/build-tools.js` | 快捷键提示里的键名，本就该显示英文 |
| `Current Time` | `scripts/ui-element-undocked-tooltip.js:76` | 只是与 `tooltipTitle` 做**比较**的分支判断，不显示 |
| `Converted …` / `Removed …` / `Moved …` | `scripts/state-convert-to-newest.js` | 存档迁移日志（console / 迁移记录），玩家看不到 |

## 暂时不译：传令官的两份数据

2026-11-30 的上游新增了 `flavor-herald-message-of-the-day.json`（`HERALD_DAILY_MESSAGES`，1066 条）
和 `flavor-herald-message-events.json`（`HERALD_EVENT_MESSAGES`，52 条）。作者明确说**先别管** ——
传令官还不可解锁，文本仍在改。等他说完成，跑一次 `extract-units.mjs` 就能按新类型补进来
（需要先在 `tools/extract-units.mjs` 的 `switch` 里给这两个 type 加字段规则）。

## 不适用的

`state-convert-to-newest.js`、`_error-report.js`、`message-system.js` 里那些「Converted …」「Removed …」
是存档迁移日志（写进 console / 迁移记录），玩家看不到，不译也不影响。

## 用户脚本现在还需要吗

不需要了。`extras/castle-digger-zh-extras.user.js` 当初补的四类（提示条、时段名、`Talk to X`、mod 面板报错）**上游全部改成 JSON 键**，
脚本里的词条已命中不到。留着不生效、也不出错，可以卸掉；真要保留，只为「万一上游又回退」的保险。

## 上游提 issue 时可以直接抄

> The remaining hard-coded UI strings I could find are:
> - `ui-element-options-customization.js:93` — the 12 ruler default names
> - `ui-element-credits.js:26` — the ASCII "Buy Me A Coffee"
> - key names in `input-hints.js` (Shift/Escape/Tab/Enter/Ctrl) — arguably fine as-is
>
> Everything else a player can see now goes through `t()`. Thanks for moving the enrichment tooltip,
> the time-of-day phases and the mod panel messages into JSON.
