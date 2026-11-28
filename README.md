# Castle Digger 简体中文汉化（MOD 形式）

把浏览器放置游戏 [Castle Digger](https://castle-digger.com/) 汉化成简体中文。仓库：<https://github.com/LinLei0102/castle-digger-zh-cn>**不修改游戏本体**：整套中文以官方 MOD 机制加载（一个 `LOCALES` 类型的数据 mod + 一个 mod pack），随时可以关掉、可以跟版、不会碰你的存档结构。

作者（Simeon Guthier，玩家常叫他 Tarte）在更新里把所有硬编码文本搬进了 JSON，并加了 `LOCALES` 集合与语言选择器 —— 这就是本汉化能纯以 MOD 实现的原因。参考实现：<https://github.com/simeonpfeiffer/castle-digger-example-mods>。

## 装上去（玩家视角，1 分钟）

1. 打开 <https://castle-digger.com/play.html>，进入自己的存档。
2. 右上角齿轮（选项）→ **Mods**（模组）。
3. 在输入框里粘贴 mod pack 的网址（**装这一条就够**）：
   ```
   https://raw.githubusercontent.com/LinLei0102/castle-digger-zh-cn/main/dist/castle-digger-zh-cn.modpack.json
   ```
4. 点 **Add**，然后刷新页面。
5. 再次打开 选项 → **Language**（语言），下拉里会出现 **简体中文 (100%)**，选它 —— 页面会自动重载并保存。

想切回英文：同一处下拉选 English，页面重载后即恢复原文（英文是基准语言，永远完整）。

> 只想要界面文字、不要内容翻译？只装 `castle-digger-zh-cn-ui.json` 这一个网址即可（界面/提示/帮助 100% 中文，建造、角色、冒险等仍为英文）。

## 这套 mod 翻了什么

| 文件 | 内容 |
|---|---|
| `dist/castle-digger-zh-cn-ui.json` | 1149 条界面文案：选项、名册、角色档案、帮助手册（御用手册全文）、提示气泡、消息框、冒险报告抬头/落款 |
| `dist/castle-digger-zh-cn-content.json` | 建筑、资源、增益/减益、特质、创新、地表建筑、提示富集（tooltip enrichment）的名称与说明 |
| `dist/castle-digger-zh-cn-persons.json` | 全部角色与访客：姓名、职业、风味文本、交易项 |
| `dist/castle-digger-zh-cn-adv-*.json` | 8 个冒险数据文件的名称、预览、成功/一般/失败叙述、发现角色、奖励标签 |
| `dist/castle-digger-zh-cn-flavor.json` | 随机城堡名、技能评价短语、新手问候、僵尸拟声、报告心情插入、圣物库/墓穴氛围文本、语法占位符（`[we]`→我们/我 等） |
| `dist/castle-digger-zh-cn.modpack.json` | mod pack：上面 11 个文件的清单，一条 URL 装全部 |

规模：**6600 条译文 / 65 万字符原文，100% 覆盖**（界面文案 1149 条全中）。验收过程与证据见 [docs/VERIFICATION.md](docs/VERIFICATION.md)，分文件明细见 [docs/COVERAGE.md](docs/COVERAGE.md)。

## 自己托管（必要步骤：MOD 必须能被跨域读取）

游戏的 mod 加载器只接受 **直接返回 JSON、带 CORS 头** 的地址，所以网盘类链接不行。

**GitHub（推荐）**

```bash
git init
git add -A
git commit -m "Castle Digger 简体中文汉化"
git branch -M main
git remote add origin https://github.com/<你的账号>/castle-digger-zh-cn.git
git push -u origin main
```

然后让 mod pack 指向 raw 地址：

```bash
RAW_BASE="https://raw.githubusercontent.com/<你的账号>/castle-digger-zh-cn/main/dist" \
  node tools/build-mod.mjs
```

推送后再刷新一次，把 `dist/castle-digger-zh-cn.modpack.json` 的 raw 链接贴进游戏的 Mods 列表即可。

**本地测试（不起 GitHub 也能验证）**

```bash
node tools/serve.mjs          # 8099 = 镜像的游戏，8098 = dist（带 CORS）
# 打开 http://127.0.0.1:8099/_zh-test.html  ← 用游戏自己的 i18n 模块跑一遍覆盖率和数据合并
```

## 目录

```
_upstream/          castle-digger.com 的脚本与 game-data 快照（分析用，不入库）
_work/              抽取出的翻译单元、分块、逐块中文产物
tools/              mirror / extract / chunk / check-chunk / build-mod / verify-merge / serve
docs/               GLOSSARY.md（术语表）、PROTOCOL.md（翻译协议）、COVERAGE.md、HARDCODED.md（硬编码漏网清单）、VERIFICATION.md
extras/             补硬编码文案的用户脚本（mod 通道没有 JS）
dist/               发布产物（MOD 文件 + mod pack）
```

## 跟版（上游更新后怎么补）

```bash
bash tools/mirror.sh              # 重新抓 manifest + game-data
node tools/extract-units.mjs      # 重新抽取（会输出总条数，和上次对比就知道差多少）
node tools/chunk.mjs              # 重新分块；新 key 会落在新 chunk 里
# 只翻新增 chunk，然后：
node tools/build-mod.mjs && node tools/verify-merge.mjs
```

`verify-merge.mjs` 会模拟官方的 `collect()` 与 `applyLocaleData()` 语义：新 key 对不上源数据、数组长度被改动、覆盖路径不存在，都会直接报错，所以跟版时不会悄悄翻错位置。

## 已知限制

- **报告文体的「风格化替换」不生效**：`REPORT_STYLES` 里的 `replacements`/`closing` 是英文词组对英文词组的替换规则（例如把「castle」换成「my magnificent castle」）。中文正文里匹配不到英文原词，因此国王腔、疯子腔、亡灵腔的**措辞改写**不会触发（`cryptic` 追加句、心情插入、性格开头/落款仍在，已汉化）。
- **角色名音译**：人物名多是双关（Phteven、Mist-Bound 之类），统一按音译处理，风味文本里的梗改成中文等效梗而非直译。
- **逻辑字符串没动**：`build/forage/work`、`AND/OR/NOT` 是名册搜索解析器认的关键字，仍保留英文（角色搜索示例里已注明）。同理 `{name}` `[we]` 之类占位符原样保留。
- **mod 只能覆盖文本**：图片里的文字（如部分建筑图）不在 JSON 里，无法翻译。
- **还剩几处硬编码**：2026-11-28 的上游更新已经把拖拽提示条那一整组（`Adventure party / Build / Forage / Work / Start digging / Build speed / Speed / Amount / Replaces …`）改成 `tooltip.enrichment.*` 与 `ui.adventure.skillName.*` 键，本汉化已跟进这 20 条。**仍未进 JSON** 的是：一天里的时段名（`Dawn / Dusk / Midnight …` 共 16 条，导致时间提示显示成「第3天，Dawn」）、访客大厅按钮的 `Talk to X`、城堡命名窗的 `Select a name for your castle`、生产建筑的 `Storage occupied by different recipe`，以及 mod 面板的几条报错。清单、行号与「怎么催上游」见 [docs/HARDCODED.md](docs/HARDCODED.md)。
  - 临时补法：装 `extras/castle-digger-zh-extras.user.js`（Tampermonkey/Violentmonkey，只在 castle-digger.com 生效），MutationObserver 在重绘后立刻改字，作用域限定在提示条与 mod 面板。
  - 根治办法：继续请作者把这些搬进 `locales-en-*.json`；他一合并，我这边补 key 就完事。

## 许可与致谢

- 游戏与全部原始素材版权归 **Simeon Guthier (Tarte)** 所有；本仓库只包含文本译文与工具脚本，**不含任何游戏美术、音频或原始数据文件**（`_upstream/` 只是本地分析快照，已在 `.gitignore` 中排除）。
- 汉化参考了作者公开的 MOD 规范与示例：<https://github.com/simeonpfeiffer/castle-digger-example-mods>。
- 有 bug 或漏翻，欢迎提 issue；想直接找作者反馈游戏本身的问题，请去官方 Discord。
