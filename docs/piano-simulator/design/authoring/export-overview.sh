#!/bin/bash
# r20 分区总览（增量）：把分区的画板和标注克隆进临时画框，只导出命令行上点名的分区。
# 用法：bash export-overview.sh P5 P6 P10
# 不点名就什么都不导。整页导出受 64MP 上限限制，所以按分区导出。临时副本不写回设计稿。
set -u
cd "$(dirname "$0")/.."
if [ "$#" -eq 0 ]; then
  echo "未指定分区，本脚本不执行全量导出。" >&2
  exit 2
fi
mkdir -p overview
cp ui.fig /tmp/piano-simulator-overview-src.fig
openpencil eval /tmp/piano-simulator-overview-src.fig --stdin < authoring/overview-build.js -o /tmp/piano-simulator-overview.fig --json > authoring/overview-ids.raw.json
code=$?
echo "overview eval exit=$code"
if [ $code -ne 0 ]; then exit $code; fi
python3 - "$@" <<'PY' > /tmp/piano-simulator-overview.tsv
import json
import sys

wanted = sys.argv[1:]
raw = json.load(open("authoring/overview-ids.raw.json"))
data = json.loads(raw) if isinstance(raw, str) else raw
json.dump(data, open("authoring/overview-ids.json", "w"), ensure_ascii=False, indent=1)
for item in data["parts"]:
    name = item["file"].replace("overview-", "").replace(".png", "")
    if any(name == w or name.startswith(w + "-") for w in wanted):
        print(item["holderId"], item["file"], item["w"], item["h"], item["nodes"], item["overLimit"])
PY
if [ ! -s /tmp/piano-simulator-overview.tsv ]; then
  echo "没有分区命中给定的名字。" >&2
  exit 3
fi
while read -r holder file w h nodes over; do
  openpencil export /tmp/piano-simulator-overview.fig --node "$holder" -f png -s 1 -o "overview/$file" > /tmp/piano-simulator-overview.log 2>&1
  echo "overview $file $w x $h nodes=$nodes overLimit=$over exit=$?"
done < /tmp/piano-simulator-overview.tsv
