# 验收报告：Castle Digger 简体中文汉化 MOD

## 0. 上游基线（本汉化对齐的版本）

| 项 | 值 |
|---|---|
| 站点 | <https://castle-digger.com/play.html> |
| `manifest.json` timestamp | `1795823634` |
| `atlasVersion` | `24ad97e1dde5` |
| 脚本/样式文件 | 198 个（全部镜像到本地用于分析） |
| 游戏数据 JSON | 39 个（`https://castle-digger.com/game-data/`） |
| MOD 规范 | <https://github.com/simeonpfeiffer/castle-digger-example-mods> |

## 1. 实现路线

作者的本地化机制是数据驱动的，所以汉化**不改游戏代码**：

1. `_game-data.js` 里有一个 `LOCALES` 集合，形状为 `{ items: { <localeId>: { name, direction, strings, data } } }`；
2. `i18n.js` 的 `applyLocaleFromState()` 会把 `LOCALES` 中所有语言注册进 `locales` Map，按 `state.Language` 选中一个，并把该语言的 `data` 叠加到活的数据集合上（`applyLocaleData`）；
3. 切换语言时游戏直接 `location.reload()`（`ui-element-options.js:163`），因此数据叠加永远是「干净重放」，切回英文不会残留中文。

于是汉化 = 一个 `LOCALES` 类型的多文件 mod pack：
- `items.zh.strings` → 界面文案（走 `t()`）
- `items.zh.data.<集合>` → 建筑/资源/角色/冒险等内容的文本字段叠加

`collect()` 对 `LOCALES` 类型不做 HTML 转义；`applyLocaleData()` 在叠加时用 `escapeGameData()` 只放行 `b/br/em/li/p/s/span/u/ul`。构建产物已扫描：**数据叠加里没有出现任何白名单外的标签**（`disallowed tags: []`）。

## 2. 覆盖量

| 项 | 数值 |
|---|---|
| 翻译单元（唯一键） | **6600** |
| 原文合计 | **650,627 字符** |
| 已译 | **6600 / 6600 = 100%** |
| 界面文案键（`t()` 用） | **1149 / 1149 = 100%** |
| 发布文件 | 12 个 JSON（1 个 pack + 11 个内容文件） |

分文件明细见 [COVERAGE.md](COVERAGE.md)。

## 3. 自动化校验

| # | 检查 | 方法 | 结果 |
|---|---|---|---|
| 1 | 键完整性 | `node tools/build-mod.mjs` 输出 `missing` | **0** |
| 2 | 占位符 / 标签多重集 | `node tools/check-chunk.mjs <id>` × 105 个 chunk | **105/105 PASS** |
| 3 | 残留英文 | 同上（剔除白名单专名、占位符、标签） | 0 处 |
| 4 | 数据叠加路径有效性 + 数组长度 | `node tools/verify-merge.mjs`（复刻官方 `collect()` / `applyLocaleData()`） | **problems: 0**，数组长度变化 0 处 |
| 5 | 数字语义 | 逐条比对数字多重集 | 11 处差异，均为「以中文数词表达」（`2x`→翻倍、`50%`→五五开、`9-inch`→九英寸），无信息丢失 |
| 6 | 英文回归 | 装载中文后读 `LOCALES.en.strings['help.title']` | 仍是 `Royal Handbook`（英文基准未被污染） |

## 4. 引擎级端到端验证（真实加载器）

不是模拟：在无头 Edge 里导入**游戏自己的** `_game-data.js` 与 `i18n.js`，调用游戏自己的 `loadModData()` 拉取 pack，再调 `applyLocaleData()`。

环境：`node tools/serve.mjs`（8099 = 游戏快照，8098 = dist，均带 `Access-Control-Allow-Origin: *`），页面 `_upstream/_zh-test.html`。

```
modules ok; LOCALES before: en,de
pack status: [{"t":"ModPack","n":12,"ok":true,"m":"Mod pack "Castle Digger 简体中文" by 汉化社区: 12 of 12 mod(s) loaded."}]
LOCALES after: en,de,zh
zh strings from loader: 1149
setLocale -> zh
coverage 1149/1149 (100%) missing 0
building: 铸币厂 | 铸造崭新的钱币。速度100%时，你的臣民每天产出1&nbsp;德纳尔。…
person: 卡里西玛 / 草药师 / 博学的草药师，从毒土里采出疗伤的药草。
adventure: 一碰就嗡嗡作响的水晶
visitor: 爱德华 / trade0: 听一堂建筑课
buff: 疲惫（无床位） | innovation: +1 额外矿石
overworld: 歪杆上挂着一面破旗，标记着如今名副其实的王国中心。
enrichment: 相邻房间
t(tooltip): 进度：5/10 秒
t(plural): 领取 3 份奖励
placeholders zh: {"plural":"我们","singular":"我"} gendered: {"male":"他的","female":"她的"}
locked? en still intact: Royal Handbook
```

要点：**12 个文件全部被官方加载器接受**、语言注册成功、`t()` 与复数规则（`Intl.PluralRules('zh')` → `other`）都取到中文、数据集合叠加成功、英文未受影响。

## 5. 已知限制（已在 README 记录）

1. `REPORT_STYLES` 的 `replacements` / `closing` 是「英文词 → 英文词」的替换规则，中文正文匹配不到，故国王腔 / 疯子腔等**措辞改写**不触发；`cryptic` 追加句、心情插入、`archon` 标点追加句已汉化并生效。
2. 角色名多为双关，统一音译；风味文本改用中文等效梗而非直译。
3. 名册搜索的运算符与字段名（`AND/OR/NOT`、`build/forage/work` 等）是解析器硬编码的，界面示例中已注明保留英文。
4. 图片内的文字不在 JSON 中，无法用 mod 覆盖。
5. **约 25 处文案硬编码在 `scripts/*.js`**（作者没搬进 JSON），数据 mod 覆盖不到；最常见的是拖拽提示条的 `Adventure party / Build / Forage / Work`。清单与行号见 [HARDCODED.md](HARDCODED.md)，临时方案是 `extras/castle-digger-zh-extras.user.js`（已用无头浏览器对合成 DOM 验证：标题与技能名替换正确、"替换 X。"句式正确、作用域外的同名文本保持英文）。

## 6. 复现

```bash
bash tools/mirror.sh                 # 抓上游快照
node tools/extract-units.mjs         # 6600 units
node tools/chunk.mjs                 # 105 chunks
for f in _work/zh/*.json; do node tools/check-chunk.mjs $(basename $f .json); done
node tools/build-mod.mjs             # -> dist/，missing 必须为 0
node tools/verify-merge.mjs          # problemCount 必须为 0
node tools/report.mjs                # -> docs/COVERAGE.md
node tools/serve.mjs                 # 浏览器打开 127.0.0.1:8099/_zh-test.html
```
