// 录制完成与命名面板、空白录音提示面板。
// 录制完成后直接在弹窗里命名并保存，不再当场导出；导出统一在录音记录列表里通过下拉入口发起。

const RECORD_STATS = [
  { label: "时长", value: "00:56" },
  { label: "音符", value: "1042" },
  { label: "轨道", value: "2" }
];

// 面板宽度固定，高度按变体内容计算。三种变体共用统计、命名输入和说明，只在顶部多一段提示。
const RECORD_PANEL_W = 660;
const RECORD_ALERT_H = 58;
const RECORD_STAT_H = 72;
const RECORD_INPUT_H = 48;

// 命名输入框和说明：命名规则、字数统计、容量估算和丢失提示都内嵌在录制完成弹窗里。
function recordNamingBlock(panel, o) {
  const y = o.y;
  const inputW = RECORD_PANEL_W - 64;
  const input = panelRow(panel, { name: "SaveName", x: 32, y: y, w: inputW, h: RECORD_INPUT_H, edge: "#B88E3A" });
  text(input, SAVE_DEFAULT_NAME, { x: 14, middleY: 24, size: 13, font: FONT.cjkMedium, fill: solid(THEME_A.silk), name: "SaveNameText" });
  text(input, SAVE_DEFAULT_NAME.length + " / " + NAME_MAX, { x: inputW - 14 - 80, middleY: 24, width: 80, align: "RIGHT", size: 12, font: FONT.mono, fill: solid(THEME_A.silkMuted), name: "SaveNameCount" });
  let next = y + 60;
  silk(panel, "名称最长 " + NAME_MAX + " 个字符，去掉首尾空白后不能为空。", { x: 32, y: next, size: 12, font: FONT.cjk, color: THEME_A.silk });
  next += 24;
  silk(panel, usageText(o.usage), { x: 32, y: next, size: 12, font: FONT.cjk, color: THEME_A.silk, name: "CapacityText" });
  next += 24;
  silk(panel, "清除站点数据或使用隐私浏览可能导致记录丢失。", { x: 32, y: next, size: 12, font: FONT.cjk, color: THEME_A.silk });
  next += 24;
  if (o.blocked) {
    silk(panel, "达到上限后不会自动删除旧记录。", { x: 32, y: next, size: 12, font: FONT.cjk, color: THEME_A.silk });
    next += 24;
  }
  return next;
}

// 录制完成与命名：统计、命名输入、说明和两个动作。variant 为 save、capacity 或 persist。
function buildRecordDonePanel(page, name, w, h, variant) {
  const kind = variant || "save";
  const blocked = kind === "capacity";
  const persist = kind === "persist";
  const holder = buildMain(page, name, w, h, "free");
  const contentH = RECORD_STAT_H + 16 + RECORD_INPUT_H + 12 + 72 + (blocked ? 24 : 0);
  const panelH = 100 + (blocked || persist ? RECORD_ALERT_H + 12 : 0) + contentH + 80;
  const m = modalPanel(holder, {
    theme: THEME_A, frameW: w, frameH: h, w: RECORD_PANEL_W, h: panelH,
    title: "录制完成",
    subtitle: "记录保存在本机，刷新或重新打开后仍在。导出在录音记录里进行。"
  });
  const panel = m.panel;
  let y = m.contentY;
  if (blocked || persist) {
    const alert = box(panel, {
      name: "SaveAlert", x: 32, y: y, w: RECORD_PANEL_W - 64, h: RECORD_ALERT_H, radius: 6,
      fill: gradV([stop(0, blocked ? "#3A1512" : "#2E2015"), stop(1, blocked ? "#26100E" : "#1E140C")]),
      effects: [shadow("INNER_SHADOW", "#000000", 0.6, 0, 1, 4)]
    });
    strokeRect(alert, { name: "SaveAlertEdge", x: 0, y: 0, w: RECORD_PANEL_W - 64, h: RECORD_ALERT_H, radius: 6, stroke: solid(blocked ? "#E5484D" : "#B88E3A", 0.9), strokeWeight: 2 });
    icon(alert, "warn", { x: 16, y: 22, color: blocked ? "#FF9A9A" : THEME_A.silk });
    silk(alert, blocked ? "已达到 " + LIBRARY_USAGE.maxCount + " 条上限" : "浏览器未允许持久保留站点数据", { x: 42, y: 10, size: 13, font: FONT.cjkBold, color: blocked ? "#FF9A9A" : THEME_A.silk });
    silk(alert, blocked ? "先到录音记录里导出或删除旧记录，再保存这次演奏。" : "存储空间紧张时记录可能被清理，建议及时导出。", { x: 42, y: 32, size: 12, font: FONT.cjk, color: THEME_A.silk });
    y += RECORD_ALERT_H + 12;
  }
  RECORD_STATS.forEach((stat, i) => {
    const x = 32 + i * 203;
    const cell = panelRow(panel, { name: stat.label, x: x, y: y, w: 190, h: RECORD_STAT_H });
    text(cell, stat.label, { x: 0, y: 12, width: 190, align: "CENTER", size: 12, font: FONT.cjk, fill: solid(THEME_A.silk), name: "StatLabel/" + stat.label });
    text(cell, stat.value, { x: 0, y: 34, width: 190, align: "CENTER", size: 20, font: FONT.monoMedium, fill: solid(THEME_A.silk), name: "StatValue/" + stat.label });
  });
  y += RECORD_STAT_H + 16;
  recordNamingBlock(panel, { y: y, usage: blocked ? LIBRARY_USAGE_FULL : LIBRARY_USAGE, blocked: blocked });
  panelFooter(panel, {
    theme: THEME_A, w: RECORD_PANEL_W, h: panelH,
    secondary: blocked ? ["丢弃", "管理记录"] : ["丢弃"],
    primary: "保存记录",
    primaryDisabled: blocked
  });
  return holder;
}

// 空白录音提示：没有检测到任何按键时给出两个选择。首版不再当场导出，所以第二个动作是放弃这次录音。
function buildEmptyRecordPanel(page, name, w, h) {
  const holder = buildMain(page, name, w, h, "free");
  const m = modalPanel(holder, {
    theme: THEME_A, frameW: w, frameH: h, w: 560, h: 340,
    title: "没有录到演奏", subtitle: "这次录制里没有检测到任何按键。"
  });
  const panel = m.panel;
  const alert = box(panel, {
    name: "EmptyRecordNote", x: 32, y: m.contentY, w: 496, h: 74, radius: 6,
    fill: gradV([stop(0, "#2B1D12"), stop(1, "#1E140C")]),
    effects: [shadow("INNER_SHADOW", "#000000", 0.6, 0, 1, 4)]
  });
  icon(alert, "warn", { x: 16, y: 30, color: THEME_A.silk });
  silk(alert, "本次没有录到音符，没有可保存的录音", { x: 42, y: 16, size: 13, font: FONT.cjkBold, color: THEME_A.silk });
  silk(alert, "可以继续录制，或者放弃这次录音。", { x: 42, y: 40, size: 12, font: FONT.cjk, color: THEME_A.silk });
  panelFooter(panel, { theme: THEME_A, w: 560, h: 340, secondary: ["放弃录音"], primary: "继续录制" });
  return holder;
}
