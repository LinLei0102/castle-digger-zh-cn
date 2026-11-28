# 安装与托管说明

## 一、玩家安装（最短路径）

1. 打开 <https://castle-digger.com/play.html>，载入存档。
2. 右上角齿轮 → **Mods**。
3. 粘贴 mod pack 的 raw 链接（形如
   `https://raw.githubusercontent.com/<账号>/<仓库>/main/dist/castle-digger-zh-cn.modpack.json`），
   点 **Add** → 刷新页面。
4. 齿轮 → **Language** → 选 **简体中文 (100%)**。页面会自动重载并保存该选择。

**验证是否装好**：Mods 面板会显示 `Mod pack "Castle Digger 简体中文" … 12 of 12 mod(s) loaded.`；
语言下拉里会出现带覆盖率的「简体中文」。

**只想看界面中文**：只加 `castle-digger-zh-cn-ui.json` 一条。**想全中文**：加上 modpack 一条即可（它含全部 12 个文件）。

**卸载**：Mods 面板里删掉那一条 → 刷新 → Language 选回 English。存档数据不受影响（mod 只改文本，不写入存档结构）。

## 二、自己托管

游戏用 `fetch` 拉 mod 文件，因此服务器必须：

- 直接返回 JSON 本体（不能是网盘预览页、下载页）
- 响应头带 `Access-Control-Allow-Origin: *`（或至少允许 `https://castle-digger.com`）
- `Content-Type: application/json`

GitHub raw 满足全部条件；Dropbox / Google Drive / 微信文件传输 之类不满足。

```bash
# 1) 建立仓库并推送
git init && git add -A && git commit -m "Castle Digger 简体中文汉化"
git branch -M main
git remote add origin https://github.com/<账号>/castle-digger-zh-cn.git
git push -u origin main

# 2) 让 mod pack 指向你的 raw 目录，再推送一次
RAW_BASE="https://raw.githubusercontent.com/<账号>/castle-digger-zh-cn/main/dist" \
  node tools/build-mod.mjs
git add dist && git commit -m "point mod pack at raw URLs" && git push
```

推送完成后把 `dist/castle-digger-zh-cn.modpack.json` 的 raw 链接填进游戏即可。

## 三、本地自测（不需要 GitHub）

```bash
node tools/serve.mjs     # 8099: 游戏快照  8098: dist（带 CORS 头）

# 方式 A：引擎级 E2E —— 用游戏自己的 loadModData + i18n 跑一遍
#   打开 http://127.0.0.1:8099/_zh-test.html
#   应显示：12 of 12 mod(s) loaded、coverage 1129/1129 (100%)、若干中文样例

# 方式 B：把 mod 装进真实页面
RAW_BASE="http://127.0.0.1:8098" node tools/build-mod.mjs
#   再按「玩家安装」把 http://127.0.0.1:8098/castle-digger-zh-cn.modpack.json 填进 Mods
```

`_upstream/` 里那份 `state-defaults` 在自测时被临时改为默认 `Language: 'zh'` 且预置了本地 mod 地址，
仅用于本地截图验证，`_upstream/` 整体不入库。

## 四、跟版

上游更新后：

```bash
bash tools/mirror.sh               # 重抓 manifest + game-data
node tools/extract-units.mjs       # 重新抽取，看总条数变化
node tools/chunk.mjs               # 重新分块，新 key 落到新 chunk
# 只翻新 chunk（每个 chunk 用 tools/check-chunk.mjs 自检）
node tools/build-mod.mjs && node tools/verify-merge.mjs && node tools/report.mjs
```

`verify-merge.mjs` 会模拟官方 `collect()` 与 `applyLocaleData()`：覆盖路径在源数据里不存在、
数组长度被改动、集合名写错，都会直接报错。`build-mod.mjs` 的输出还会打一行
`{"units":…,"translated":…,"missing":…}`，missing 应为 0。
