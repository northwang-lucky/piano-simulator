#!/bin/bash
# 构建：按原顺序拼接语义命名的片段并生成 docs/piano-simulator/design/ui.fig
set -u
cd "$(dirname "$0")"
cat "src/kit.js" "src/controls.js" "src/icons.js" "src/keys.js" "src/layout.js" "src/main.js" "src/main-build.js" "src/mapping.js" "src/hint.js" "src/panel.js" "src/panel-assist.js" "src/panel-range.js" "src/panel-mapping.js" "src/panel-score.js" "src/panel-record.js" "src/state.js" "src/panel-library.js" "src/panel-remove.js" "src/flow.js" "src/canvas-plan.js" "src/canvas-layout.js" "src/entry.js" > build.js
openpencil eval seed.fig --stdin < build.js -o ../ui.fig --json > node-ids.raw.json
code=$?
echo "eval exit=$code"
python3 - <<'PY'
import json
raw = json.load(open("node-ids.raw.json"))
data = json.loads(raw) if isinstance(raw, str) else raw
json.dump(data, open("node-ids.json", "w"), ensure_ascii=False, indent=1)
print("frames:", len(data.get("frames", [])))
PY
