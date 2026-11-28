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
  if [ ! -s "_upstream/$rel" ]; then
    curl -sS --retry 2 -o "_upstream/$rel" "$url" &
  fi
  while [ "$(jobs -r | wc -l)" -ge 16 ]; do wait -n || true; done
done
wait
curl -sS -o _upstream/game-data/index.html https://castle-digger.com/game-data/
grep -oE 'href="[^"]+\.json"' _upstream/game-data/index.html | sed 's/href="//;s/"//' | while read -r f; do
  curl -sS --retry 2 -o "_upstream/game-data/$f" "https://castle-digger.com/game-data/$f" &
  while [ "$(jobs -r | wc -l)" -ge 12 ]; do wait -n || true; done
done
wait
echo "=== files ==="
find _upstream -type f | wc -l
