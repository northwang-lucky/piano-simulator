#!/bin/bash
# r20 复核脚本（增量）：只运行 OpenPencil 自带的 info、lint，并按命令行点名导出受影响的画板或分区。
# 用法：
#   bash verify.sh                 只跑 info、lint 和构建摘要，不导出任何图。
#   bash verify.sh A-57 P5         另外导出 A-57 画板预览和 P5 分区总览。
# 参数以 A- 开头算画板，以 P 开头算分区。不点名就不导出，任何情况下都不做全量导出。
# 分区总览需要用 eval 把画板克隆进临时画框，这一步只服务总览导出，不写回设计稿。
# 不执行自定义对比度、键位、语义、越界或画布组织检查；这些内容由人工目视核对。
set -u
cd "$(dirname "$0")/.."

log="checks.log"

frame_args=""
part_args=""
for arg in "$@"; do
  case "$arg" in
    A-*) frame_args="$frame_args $arg" ;;
    P*) part_args="$part_args $arg" ;;
    *) echo "无法识别的参数：$arg（画板以 A- 开头，分区以 P 开头）" >&2; exit 2 ;;
  esac
done

# 运行锁：同一时间只允许一个复核进程，避免两个进程互相覆盖临时文件。
lock="authoring/.verify.lock"
if ! mkdir "$lock" 2>/dev/null; then
  echo "另一个复核进程正在运行：$lock" >&2
  exit 1
fi
# 每次运行用独立临时目录，临时文件不落到已交付目录里。
tmp="$(mktemp -d /tmp/piano-simulator-verify.XXXXXX)"
trap 'rmdir "$lock" 2>/dev/null; rm -rf "$tmp"' EXIT

# 日志追加写入，保留此前所有记录。
echo "# ---- r20 复核 $(date '+%Y-%m-%d %H:%M:%S') 画板：${frame_args:- 无} 分区：${part_args:- 无} ----" >> "$log"

run() {
  echo "$ $1" >> "$log"
  eval "$1" > "$tmp/out" 2>&1
  code=$?
  echo "exit=$code" >> "$log"
  cat "$tmp/out" >> "$log"
  return $code
}

run "openpencil --version"
run "openpencil info ui.fig --json"
run "openpencil lint ui.fig --preset recommended --json > lint-report.json"

# 读取 lint 报告，把规则命中情况写进日志。这一步只读报告，不做判定。
echo "# lint 报告摘要（读取 lint-report.json）" >> "$log"
python3 - <<'PY' >> "$log" 2>&1
import collections
import json

d = json.load(open("lint-report.json"))
print("error=%s warning=%s info=%s" % (d["errorCount"], d["warningCount"], d["infoCount"]))
print(dict(collections.Counter(m["ruleId"] for m in d["messages"])))
PY

# 记录构建结果摘要：画板数、引导线布通情况。数据来自构建时生成的 node-ids.json，不是检查命令。
echo "# 构建结果摘要（读取 authoring/node-ids.json）" >> "$log"
python3 - <<'PY' >> "$log" 2>&1
import json

d = json.load(open("authoring/node-ids.json"))
flow = d["flow"]
print("画板 %d 个，分区 %d 个，小组 %d 个" % (len(d["frames"]), len(flow["parts"]), len(flow["rows"])))
print("引导线布通 %d 条，未布通 %d 条" % (len(flow["arrows"]), len(flow["failed"])))
for item in flow["failed"]:
    print("未布通：" + item)
PY

# 只导出点名的画板预览。
if [ -n "$frame_args" ]; then
  run "bash authoring/export-previews.sh$frame_args"
fi

# 只导出点名的分区总览。
if [ -n "$part_args" ]; then
  run "bash authoring/export-overview.sh$part_args"
fi

echo "checks done" >> "$log"
