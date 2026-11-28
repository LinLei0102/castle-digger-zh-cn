# 安装与托管说明

## 一、玩家安装（一步）

作者已把中文包登记进游戏的语言列表（`scripts/ui-element-options.js` 的 `REMOTE_LANGUAGE_PACKS`），
玩家不需要碰 Mods 面板：

1. 打开 <https://castle-digger.com/play.html>，进入或新建存档。
2. 齿轮（选项）→ **Language / 语言** → 选 **简体中文**（未装时只显示名字，无百分比）。
3. 游戏自动把本仓库的 mod pack 加进 `ModUrls`、保存并重载；
   再看语言下拉变成 **简体中文 (100%)**，Mods 面板里也多出那条 `.../castle-digger-zh-cn.modpack.json`。

切回英文：同处选 English。卸载：Mods 面板删掉那条 → 刷新 → 语言选 English。存档数据不受影响（mod 只改文本）。

**手动安装**（换 fork、自托管、或作者未内置的版本）：齿轮 → Mods → 粘贴
`https://raw.githubusercontent.com/LinLei0102/castle-digger-zh-cn/main/dist/castle-digger-zh-cn.modpack.json` → Add → 刷新 → Language → 简体中文。

**只想界面中文**：只加 `castle-digger-zh-cn-ui.json` 一条。

## 二、链接稳定性（部署方必读）

内置入口写死指向本仓库 raw 地址，因此：

- 不要改仓库名、不要删 `main`、不要移动 `dist/`。一旦返回 404，所有玩家的中文会静默失效（只在 Mods 面板报错）。
- 迁移仓库时：保留旧仓库为空壳并在 README 指向新址，或请作者更新 `REMOTE_LANGUAGE_PACKS.modpackUrl`。
- raw.githubusercontent.com 有数分钟 CDN 缓存，推送后等一会儿再验证。

## 三、自己托管

游戏用 `fetch` 拉 mod 文件，要求：直接返回 JSON 本体、`Access-Control-Allow-Origin` 放行、
`Content-Type: application/json`（GitHub raw 三条全满足；Dropbox / 网盘类不满足）。

```bash
git init && git add -A && git commit -m "Castle Digger 简体中文汉化"
git branch -M main
git remote add origin https://github.com/<账号>/castle-digger-zh-cn.git
git push -u origin main

# 让 pack 指向你的 raw 目录，再推一次
RAW_BASE="https://raw.githubusercontent.com/<账号>/castle-digger-zh-cn/main/dist" \
  node tools/build-mod.mjs
git add dist && git commit -m "point mod pack at raw URLs" && git push
```

## 四、本地自测（不需要 GitHub）

```bash
node tools/serve.mjs     # 8099: 游戏快照（带 CORS）  8098: dist（带 CORS）

# A) 引擎级 E2E：用游戏自己的 loadModData + i18n 跑一遍
#    打开 http://127.0.0.1:8099/_zh-test.html
#    应显示 12 of 12 mod(s) loaded、coverage 1188/1188 (100%)

# B) 真实页面：把 http://127.0.0.1:8098/castle-digger-zh-cn.modpack.local.json 填进 Mods
RAW_BASE="http://127.0.0.1:8098" node tools/build-mod.mjs
```

`_upstream/` 是本地分析快照（不入库）。注意 `tools/mirror.sh` 每次都强制重下，
否则上一版或被本地改过的文件会一直留着（`state-defaults` 曾被本地改成默认 `zh`，导致误判「作者已内置」）。

## 五、跟版

```bash
bash tools/mirror.sh               # 重抓 manifest + game-data（含清理旧指纹文件）
node tools/extract-units.mjs       # 重新抽取，总条数变化即新增/删除
node tools/check-drift.mjs         # 英文改过但译文没跟的条目（改完 --update）
node tools/chunk.mjs               # 新 key 落到新 chunk
#   只翻新 chunk，每个用 tools/check-chunk.mjs 自检
node tools/build-mod.mjs           # missing 必须为 0
node tools/verify-merge.mjs        # problemCount 必须为 0
node tools/report.mjs              # 刷新 docs/COVERAGE.md
```
