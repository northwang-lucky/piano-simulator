// 曲谱导入面板、轨道声部选择面板与单轨分割点面板。

const BUILTIN_SCORES = [
  { title: "小步舞曲", meta: "MIDI · 2 轨 · 96 BPM" },
  { title: "卡农", meta: "MusicXML · 3 声部 · 60 BPM" },
  { title: "欢乐颂", meta: "MIDI · 2 轨 · 108 BPM" }
];

// assign 是这条轨道的演奏分配：左手、右手或自动分配。不含钢琴音高的轨道不分配。
const SCORE_TRACKS = [
  { name: "右手旋律", notes: "428 音符", range: "C4–C6", picked: true, disabled: false, assign: "right" },
  { name: "左手伴奏", notes: "612 音符", range: "C2–C5", picked: true, disabled: false, assign: "left" },
  { name: "弦乐铺底", notes: "1204 音符", range: "C3–G5", picked: false, disabled: false, assign: "auto" },
  { name: "打击乐", notes: "96 音符", range: "不含钢琴音高", picked: false, disabled: true, assign: null }
];

const ASSIGN_OPTIONS = [
  { id: "left", label: "左手" },
  { id: "right", label: "右手" },
  { id: "auto", label: "自动" }
];

// 曲谱导入：拖拽区、格式说明、内置示例和错误提示。
function buildImportPanel(page, name, w, h) {
  const holder = buildMain(page, name, w, h, "free");
  const m = modalPanel(holder, {
    theme: THEME_A, frameW: w, frameH: h, w: 760, h: 560,
    title: "导入曲谱", subtitle: "支持 MIDI 与 MusicXML，统一转成下落音符，不显示五线谱。"
  });
  const panel = m.panel;
  // 拖拽区：木质凹槽加黄铜描边。
  const drop = box(panel, {
    name: "DropZone", x: 32, y: m.contentY, w: 716, h: 150, radius: 8,
    fill: gradV([stop(0, "#2B1D12"), stop(1, "#1E140C")]),
    effects: [shadow("INNER_SHADOW", "#000000", 0.7, 0, 2, 6)]
  });
  strokeRect(drop, { name: "DropZoneEdge", x: 0, y: 0, w: 716, h: 150, radius: 8, stroke: solid("#B88E3A", 0.9), strokeWeight: 2 });
  icon(drop, "import", { x: 351, y: 34, color: THEME_A.silk });
  silk(drop, "把 MIDI 或 MusicXML 文件拖到这里", { x: 0, y: 62, width: 716, align: "CENTER", size: 14, font: FONT.cjkMedium, color: THEME_A.silk });
  silk(drop, "或者点「选择文件」从本机挑一个", { x: 0, y: 88, width: 716, align: "CENTER", size: 12, font: FONT.cjk, color: THEME_A.silk });
  panelButton(drop, { x: 298, y: 108, w: 120, h: 32, label: "选择文件", theme: THEME_A });

  silk(panel, "格式说明", { x: 32, y: m.contentY + 166, size: 13, font: FONT.cjkMedium, color: THEME_A.silk });
  silk(panel, "两种格式都会先解析成音符与轨道，再转成下落音符。解析失败时会提示原因，可以重新选择文件。", { x: 32, y: m.contentY + 190, size: 12, font: FONT.cjk, color: THEME_A.silk });

  silk(panel, "内置示例", { x: 32, y: m.contentY + 226, size: 13, font: FONT.cjkMedium, color: THEME_A.silk });
  BUILTIN_SCORES.forEach((item, i) => {
    const x = 32 + i * 242;
    const row = panelRow(panel, { name: item.title, x: x, y: m.contentY + 250, w: 232, h: 52 });
    text(row, item.title, { x: 12, y: 9, size: 13, font: FONT.cjkMedium, fill: solid(THEME_A.silk), name: "ScoreTitle/" + item.title });
    text(row, item.meta, { x: 12, y: 30, size: 12, font: FONT.cjk, fill: solid(THEME_A.silk), name: "ScoreMeta/" + item.title });
  });

  silk(panel, "导入后会先进入轨道与声部选择，再开始演奏。", { x: 32, y: m.contentY + 322, size: 12, font: FONT.cjk, color: THEME_A.silk });
  panelFooter(panel, { theme: THEME_A, w: 760, h: 560, secondary: ["取消"], primary: "导入" });
  return holder;
}

// 轨道与声部选择：MIDI 轨道与 MusicXML 声部统一选择，不含钢琴音高的轨道置灰。
// 每条选中的轨道指定左手、右手或自动分配；单轨曲谱不在这里分配，改走单轨分割点。
function buildTrackPanel(page, name, w, h) {
  const holder = buildMain(page, name, w, h, "free");
  const m = modalPanel(holder, {
    theme: THEME_A, frameW: w, frameH: h, w: 860, h: 560,
    title: "选择轨道与声部", subtitle: "MIDI 轨道和 MusicXML 声部在这里统一选择，不含钢琴音高的轨道不能选。每条选中的轨道指定左手、右手或自动分配。"
  });
  const panel = m.panel;
  const ROW_W = 796;
  SCORE_TRACKS.forEach((track, i) => {
    const y = m.contentY + i * 60;
    const row = panelRow(panel, {
      name: track.name, x: 32, y: y, w: ROW_W, h: 52,
      highlight: track.picked,
      edge: track.picked ? "#B88E3A" : null
    });
    // 勾选标记：已选画对勾，未选画空心环，禁用画暗环。
    if (track.picked) {
      icon(row, "check", { x: 14, y: 19, color: THEME_A.silk });
    } else {
      ring(row, { name: "PickRing", x: 14, y: 19, w: 14, h: 14, stroke: solid(track.disabled ? "#5A4A36" : THEME_A.silk), strokeWeight: 2 });
    }
    // 禁用行用弱化丝印，已选行压在琥珀高亮上用更亮的字色，保证都能读清。
    const ink = track.disabled ? THEME_A.silkMuted : track.picked ? THEME_A.labelOnTint : THEME_A.silk;
    text(row, track.name, { x: 40, middleY: 26, size: 13, font: FONT.cjkMedium, fill: solid(ink), name: "TrackName/" + track.name });
    text(row, track.notes, { x: 104, middleY: 26, size: 12, font: FONT.mono, fill: solid(ink), name: "TrackNotes/" + track.name });
    text(row, track.range, { x: 176, middleY: 26, size: 12, font: FONT.mono, fill: solid(ink), name: "TrackRange/" + track.name });
    text(row, "分配", { x: 266, middleY: 26, size: 12, font: FONT.cjk, fill: solid(ink), name: "AssignLabel/" + track.name });
    // 三个分配按钮互斥，选中项换成黄铜底。不含钢琴音高的轨道三个按钮都禁用。
    ASSIGN_OPTIONS.forEach((opt, j) => {
      miniButton(row, {
        name: track.name + "/" + opt.id, label: opt.label, x: 300 + j * 58, y: 13, w: 52, h: 26,
        picked: track.assign === opt.id, disabled: track.disabled, theme: THEME_A
      });
    });
    text(row, track.disabled ? "不可选" : track.picked ? "已选" : "可选择", { x: ROW_W - 14 - 90, middleY: 26, width: 90, align: "RIGHT", size: 12, font: FONT.cjk, fill: solid(ink), name: "TrackState/" + track.name });
  });

  silk(panel, "至少选一条含钢琴音高的轨道才能开始演奏。", { x: 32, y: m.contentY + 250, size: 12, font: FONT.cjk, color: THEME_A.silk });
  silk(panel, "已选 2 条，共 1040 音符，音域 C2–C6。", { x: 32, y: m.contentY + 274, size: 12, font: FONT.cjk, color: THEME_A.silk });
  silk(panel, "自动分配按音符实际音高分手；单轨曲谱不走这里，改在单轨分割点里设置。", { x: 32, y: m.contentY + 298, size: 12, font: FONT.cjk, color: THEME_A.silk });
  panelFooter(panel, { theme: THEME_A, w: 860, h: 560, secondary: ["取消"], primary: "开始演奏" });
  return holder;
}

// 单轨分割点：低于分割点的音符给左手，分割点及以上的给右手。分割点允许调整。
const SPLIT_PANEL = { w: 760, h: 420 };
const SPLIT_DEFAULT = "C4";

// 白键条上从 C2 到 C6 的白键名，用来画分割点示意。
function splitWhiteNames() {
  const names = [];
  for (let oct = 2; oct <= 5; oct++) {
    for (const n of ["C", "D", "E", "F", "G", "A", "B"]) names.push(n + oct);
  }
  names.push("C6");
  return names;
}

function buildSplitPanel(page, name, w, h) {
  const holder = buildMain(page, name, w, h, "free");
  const m = modalPanel(holder, {
    theme: THEME_A, frameW: w, frameH: h, w: SPLIT_PANEL.w, h: SPLIT_PANEL.h,
    title: "单轨分割点", subtitle: "单轨曲谱按分割点把音符分给左右手。低于分割点的音符给左手，分割点及以上的给右手。"
  });
  const panel = m.panel;
  const stripW = SPLIT_PANEL.w - 64;
  const names = splitWhiteNames();
  const keyW = Math.floor(stripW / names.length);
  const stripY = m.contentY + 20;
  const strip = box(panel, { name: "SplitStrip", x: 32, y: stripY, w: stripW, h: 70, radius: 6, fill: solid(THEME_A.keyGap) });
  names.forEach((nm, i) => {
    rect(strip, {
      name: "SplitKey/" + nm, x: i * keyW, y: 0, w: keyW - 1, h: 69,
      fill: gradV([stop(0, "#E2D9C6"), stop(0.8, "#F7F2E7"), stop(1, "#EDE5D5")]), radii: [1, 1, 4, 4]
    });
    // 只在每个 C 上印音名，其余白键留空，避免 24px 宽的键面挤字。
    if (nm.charAt(0) === "C") {
      text(strip, nm, { x: i * keyW, y: 48, width: keyW - 1, align: "CENTER", size: 12, font: FONT.mono, fill: solid(THEME_A.noteInk), name: "SplitNote/" + nm });
    }
  });
  // 分割点标记：竖线加黄铜滑块，默认落在 C4。
  const markerX = 32 + names.indexOf(SPLIT_DEFAULT) * keyW;
  rect(panel, { name: "SplitMarker", x: markerX - 1, y: stripY - 6, w: 3, h: 82, fill: solid(THEME_A.ledOn) });
  rect(panel, {
    name: "SplitHandle", x: markerX - 12, y: stripY - 18, w: 24, h: 14, radius: 4,
    fill: gradV([stop(0, "#E7C97F"), stop(1, "#8A6A28")]), effects: [shadow("DROP_SHADOW", "#000000", 0.6, 0, 2, 4)]
  });

  silk(panel, "当前分割点 C4 · 左手 C2–B3 · 右手 C4–C6", { x: 32, y: stripY + 86, size: 13, font: FONT.cjkMedium, color: THEME_A.silk, name: "SplitValue" });
  panelButton(panel, { x: 32, y: stripY + 116, w: 150, h: 36, label: "向左移动一个白键", theme: THEME_A });
  panelButton(panel, { x: 194, y: stripY + 116, w: 150, h: 36, label: "向右移动一个白键", theme: THEME_A });
  silk(panel, "每次移动一个白键，范围 C2–C6。", { x: 360, y: stripY + 124, size: 12, font: FONT.cjk, color: THEME_A.silk });
  silk(panel, "和弦按每个音的实际音高分手：C3 给左手，C6 给右手。", { x: 32, y: stripY + 168, size: 12, font: FONT.cjk, color: THEME_A.silk });
  silk(panel, "分割点只影响这条曲谱的分手结果，不改写曲谱音高。", { x: 32, y: stripY + 192, size: 12, font: FONT.cjk, color: THEME_A.silk });
  panelFooter(panel, { theme: THEME_A, w: SPLIT_PANEL.w, h: SPLIT_PANEL.h, secondary: ["取消"], primary: "确认分割点" });
  return holder;
}
