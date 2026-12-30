#!/bin/bash
# 增量预览导出：只导出命令行点名的画板，不点名就不导出。
set -u
cd "$(dirname "$0")/.."
if [ "$#" -eq 0 ]; then
  echo "未指定画板，本脚本不执行全量导出。" >&2
  exit 2
fi
mkdir -p previews
python3 - "$@" <<'PY' > /tmp/piano-simulator-frames.tsv
import json
import sys
wanted = sys.argv[1:]
data = json.load(open("authoring/node-ids.json"))
for frame in data["frames"]:
    short = frame["name"].split(" ")[0]
    if any(short == w or short.startswith(w + "-") for w in wanted):
        output = short.split("-", 1)[1] if "-" in short else short
        if short.startswith("A-01-"):
            output = "主界面-" + output
        print(frame["id"], output)
PY
if [ ! -s /tmp/piano-simulator-frames.tsv ]; then
  echo "没有画板命中给定的名字。" >&2
  exit 3
fi
while read -r id name; do
  out="previews/${name}.png"
  openpencil export ui.fig --node "$id" -f png -s 1 -o "$out" > /tmp/piano-simulator-export.log 2>&1
  echo "export ${name} exit=$? -> ${out}"
done < /tmp/piano-simulator-frames.tsv
