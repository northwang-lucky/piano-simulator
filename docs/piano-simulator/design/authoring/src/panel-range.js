// 区间练习设置弹窗：选择起始小节和结束小节，只练习并判定区间内的目标组。
// 区间限制在曲谱实际小节范围内，超出范围的选项不出现；起始大于结束时结束小节自动收敛为起始小节，收敛后只给说明提示，不做报错。
// 弹完区间最后一组后自动回到起始小节的目标起点，轮与轮之间不触发 3 秒倒计时。

const RANGE_PANEL = { w: 560, h: 420 };

// 曲谱小节候选。示例曲谱共 12 小节，3/4 拍；超出实际小节范围的选项不出现。
const RANGE_BAR_TOTAL = 12;
const RANGE_BAR_OPTIONS = [];
for (let i = 1; i <= RANGE_BAR_TOTAL; i++) {
  RANGE_BAR_OPTIONS.push({ id: String(i), label: "第 " + i + " 小节" });
}

// 默认区间是第 1 到第 4 小节。收敛示例是起始第 8 小节、结束第 4 小节，结束小节收敛为第 8 小节，两个下拉框都显示收敛后的合法值。
const RANGE_DEFAULT = { start: "1", end: "4" };
const RANGE_INVALID = { start: "8", end: "4" };

// variant 为 "invalid" 时演示范围自动收敛；否则是默认区间。
function buildRangePanel(page, name, w, h, variant) {
  const clamped = variant === "invalid";
  const picked = clamped ? RANGE_INVALID : RANGE_DEFAULT;
  const start = picked.start;
  const end = clamped ? picked.start : picked.end;
  const holder = buildMain(page, name, w, h, "free");
  const m = modalPanel(holder, {
    theme: THEME_A, frameW: w, frameH: h, w: RANGE_PANEL.w, h: RANGE_PANEL.h,
    title: "区间练习",
    subtitle: "只练习并判定所选小节区间内的目标组；弹完最后一组自动回到起始小节。"
  });
  const panel = m.panel;
  const rowW = RANGE_PANEL.w - 64;
  const rows = [
    { id: "start", title: "起始小节", desc: "区间第一组所在的小节", value: start },
    { id: "end", title: "结束小节", desc: "弹完这一小节的最后一组后回到起始小节", value: end }
  ];
  rows.forEach(function (row, i) {
    const y = m.contentY + i * 76;
    // 收敛后两个下拉框都是合法值，行上不加任何错误描边。
    const rowNode = panelRow(panel, {
      name: row.id, x: 32, y: y, w: rowW, h: 64
    });
    text(rowNode, row.title, { x: 16, y: 12, size: 14, font: FONT.cjkMedium, fill: solid(THEME_A.silk), name: "RangeTitle/" + row.id });
    text(rowNode, row.desc, { x: 16, y: 38, size: 12, font: FONT.cjk, fill: solid(THEME_A.silk), name: "RangeDesc/" + row.id });
    selectBox(rowNode, {
      name: row.id, x: rowW - 16 - 168, y: 14, w: 168, h: 36,
      options: RANGE_BAR_OPTIONS, value: row.value, theme: THEME_A
    });
  });
  // 循环提示与范围说明固定在两行下面，发生自动收敛时再补一行琥珀色说明提示。
  const noteY = m.contentY + 160;
  silk(panel, "循环：弹完第 " + end + " 小节最后一组后自动回到第 " + start + " 小节，轮与轮之间不倒计时。", {
    x: 32, y: noteY, size: 12, font: FONT.cjk, color: THEME_A.silk, name: "RangeLoopNote"
  });
  silk(panel, "曲谱：小步舞曲 · 3/4 拍 · 共 " + RANGE_BAR_TOTAL + " 小节；超出范围的选项不可选。", {
    x: 32, y: noteY + 24, size: 12, font: FONT.cjk, color: THEME_A.silk, name: "RangeScopeNote"
  });
  if (clamped) {
    // 复用既有琥珀色，不新增色值；N 取画板上结束小节下拉框实际显示的收敛值。
    silk(panel, "已自动调整结束小节为第 " + end + " 小节", {
      x: 32, y: noteY + 48, size: 12, font: FONT.cjkMedium, color: THEME_A.modeInk, name: "RangeClampNote"
    });
  }
  panelFooter(panel, { theme: THEME_A, w: RANGE_PANEL.w, h: RANGE_PANEL.h, secondary: ["取消"], primary: "开始练习" });
  return holder;
}
