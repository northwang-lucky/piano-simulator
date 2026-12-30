// 自定义映射面板与按键捕获面板。
// 24 个音符键按音高排列，左手 C3–B3、右手 C4–B4，保留控制键单独成组，冲突项标红并给出两个解决方向。

const LEFT_NOTE_ORDER = ["C3", "C#3", "D3", "D#3", "E3", "F3", "F#3", "G3", "G#3", "A3", "A#3", "B3"];
const RIGHT_NOTE_ORDER = ["C4", "C#4", "D4", "D#4", "E4", "F4", "F#4", "G4", "G#4", "A4", "A#4", "B4"];

// 音名 → 电脑键，反查当前绑定。
function noteKeyTable(plan) {
  const table = {};
  for (const hand of [plan.left, plan.right]) {
    for (const key of Object.keys(hand)) table[hand[key]] = key;
  }
  return table;
}

// 画一组 12 个音符键，6 列 2 行。conflict 是标红的音名，capturing 是正在捕获的音名。
function mappingGroup(panel, o) {
  const theme = o.theme;
  const table = o.table;
  silk(panel, o.title, { x: 32, y: o.y, size: 13, font: FONT.cjkMedium, color: theme.silk });
  o.notes.forEach((note, i) => {
    const col = i % 6;
    const row = Math.floor(i / 6);
    const x = 32 + col * 120;
    const y = o.y + 24 + row * 56;
    const rowName = note + (o.conflict === note ? "-conflict" : o.capturing === note ? "-capturing" : "");
    const rowNode = panelRow(panel, {
      name: rowName, x: x, y: y, w: 112, h: 52,
      highlight: o.capturing === note,
      edge: o.conflict === note ? "#E5484D" : null
    });
    text(rowNode, note, { x: 10, middleY: 26, size: 13, font: FONT.mono, fill: solid(theme.silk), name: "MapNote/" + note });
    const key = table[note] || "?";
    keyCap(rowNode, { x: 62, y: 11, w: 40, h: 30, label: key });
  });
}

// 画保留控制键一组。五个控制键排成 3 列 2 行，每行三项位。
function controlGroup(panel, o) {
  const theme = o.theme;
  silk(panel, "保留控制键", { x: 32, y: o.y, size: 13, font: FONT.cjkMedium, color: theme.silk });
  CONTROL_KEYS.forEach((info, i) => {
    const x = 32 + (i % 3) * 242;
    const y = o.y + 24 + Math.floor(i / 3) * 60;
    const rowNode = panelRow(panel, { name: info.glyph, x: x, y: y, w: 232, h: 52 });
    keyCap(rowNode, { x: 10, y: 11, w: 56, h: 30, label: info.glyph, tone: "brass" });
    text(rowNode, info.label, { x: 76, y: 10, size: 13, font: FONT.cjkMedium, fill: solid(theme.silk), name: "ControlLabel/" + info.glyph });
    text(rowNode, info.hint, { x: 76, y: 30, size: 12, font: FONT.cjk, fill: solid(theme.silk), name: "ControlHint/" + info.glyph });
  });
}

// 自定义映射面板：24 个音符键与 5 个保留控制键，可逐键改绑。
function buildMappingPanel(page, name, w, h) {
  const plan = MAPPING_PLANS[0];
  const table = noteKeyTable(plan);
  const holder = buildMain(page, name, w, h, "free");
  const m = modalPanel(holder, {
    theme: THEME_A, frameW: w, frameH: h, w: 780, h: 620,
    title: "自定义映射", subtitle: "逐键改绑，保存在本机，刷新后保留。空格、Q、E、逗号和句号是保留控制键，音符键不能占用。"
  });
  mappingGroup(m.panel, { theme: THEME_A, title: "左手 " + handRangeText(LEFT_BASE, 0), y: m.contentY, notes: LEFT_NOTE_ORDER, table: table });
  mappingGroup(m.panel, { theme: THEME_A, title: "右手 " + handRangeText(RIGHT_BASE, 0), y: m.contentY + 144, notes: RIGHT_NOTE_ORDER, table: table });
  controlGroup(m.panel, { theme: THEME_A, y: m.contentY + 288 });
  panelFooter(m.panel, { theme: THEME_A, w: 780, h: 620, secondary: ["恢复默认"], primary: "完成" });
  return holder;
}

// 按键捕获面板：正在等待新键输入，冲突项标红并给出两个解决方向。
function buildCapturePanel(page, name, w, h) {
  const plan = MAPPING_PLANS[0];
  const table = noteKeyTable(plan);
  const holder = buildMain(page, name, w, h, "free");
  const m = modalPanel(holder, {
    theme: THEME_A, frameW: w, frameH: h, w: 780, h: 690,
    title: "按键捕获", subtitle: "正在为 F#4 等待新键，按下要绑定的键。"
  });
  // 冲突提示条：说明冲突原因和两个可执行方向。
  const alert = box(m.panel, {
    name: "ConflictAlert", x: 32, y: m.contentY, w: 716, h: 58, radius: 6,
    fill: gradV([stop(0, "#3A1512"), stop(1, "#26100E")]),
    effects: [shadow("INNER_SHADOW", "#000000", 0.6, 0, 1, 4)]
  });
  strokeRect(alert, { name: "ConflictEdge", x: 0, y: 0, w: 716, h: 58, radius: 6, stroke: solid("#E5484D", 0.9), strokeWeight: 2 });
  icon(alert, "warn", { x: 16, y: 22, color: "#FF9A9A" });
  silk(alert, "键 I 已被 E4 占用", { x: 42, y: 10, size: 13, font: FONT.cjkBold, color: "#FF9A9A" });
  silk(alert, "先释放 E4 的绑定，再绑定 F#4。", { x: 42, y: 32, size: 12, font: FONT.cjk, color: THEME_A.silk });

  mappingGroup(m.panel, { theme: THEME_A, title: "左手 " + handRangeText(LEFT_BASE, 0), y: m.contentY + 74, notes: LEFT_NOTE_ORDER, table: table });
  mappingGroup(m.panel, { theme: THEME_A, title: "右手 " + handRangeText(RIGHT_BASE, 0), y: m.contentY + 218, notes: RIGHT_NOTE_ORDER, table: table, conflict: "E4", capturing: "F#4" });
  controlGroup(m.panel, { theme: THEME_A, y: m.contentY + 362 });
  panelFooter(m.panel, { theme: THEME_A, w: 780, h: 690, secondary: ["取消"], primary: "完成" });
  return holder;
}
