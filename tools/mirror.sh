#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p _upstream/scripts _upstream/styles _upstream/game-data
curl -sS -o _upstream/manifest.json https://castle-digger.com/manifest.json
python - <<'PY'
import json, os
m = json.load(open('_upstream/manifest.json'))
with open('_upstream/urls.txt','w') as f:
    for k, v in m['files'].items():
        f.write("https://castle-digger.com/%s\n" % v)
PY
cat _upstream/urls.txt | while read -r url; do
  rel="${url#https://castle-digger.com/}"
  mkdir -p "_upstream/$(dirname "$rel")"
  # 每次都重下：按文件存在与否跳过会让上一版/本地改过的文件永远留着
  curl -sS --retry 2 -o "_upstream/$rel.tmp" "$url" && mv "_upstream/$rel.tmp" "_upstream/$rel" &
  while [ "$(jobs -r | wc -l)" -ge 16 ]; do wait -n || true; done
done
wait
curl -sS -o _upstream/game-data/index.html https://castle-digger.com/game-data/
grep -oE 'href="[^"]+\.json"' _upstream/game-data/index.html | sed 's/href="//;s/"//' | while read -r f; do
  curl -sS --retry 2 -o "_upstream/game-data/$f" "https://castle-digger.com/game-data/$f" &
  while [ "$(jobs -r | wc -l)" -ge 12 ]; do wait -n || true; done
done
wait
# 删掉上一版残留的指纹文件，否则脚本目录里会同时存在新旧两个 hash
python - <<'PY'
import json, os
m = json.load(open('_upstream/manifest.json'))
keep = set(m['files'].values())
removed = 0
for d in ('_upstream/scripts', '_upstream/styles'):
    for f in os.listdir(d):
        rel = d.replace('_upstream/', '') + '/' + f
        if rel not in keep:
            os.remove(os.path.join(d, f))
            removed += 1
print('removed stale files: %d' % removed)
PY

echo "=== files ==="
find _upstream -type f | wc -l
