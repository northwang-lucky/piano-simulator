// 录音保存与管理：保存命名、记录列表、空列表、重命名、删除确认、容量不足、持久化风险和记录不可用。
// 记录只保存音符与踏板事件，回放按事件实时合成，导出按事件离线渲染，这里只画界面。
// 回放的播放、暂停、续播、停止和进度拖动只在主舞台曲谱屏进行；列表只提供「回放」入口。

// 命名规则：后缀固定 16 个字符，前缀最多 24 个字符，总长不超过 40 个字符。
const NAME_MAX = 40;
const NAME_SUFFIX_LEN = 16;
const NAME_PREFIX_MAX = NAME_MAX - NAME_SUFFIX_LEN;
const NAME_FALLBACK = "未命名曲谱";
const NAME_FREE = "自由演奏";

// 默认名称：已加载曲谱用 <曲谱名>_YYYYMMDD_HHmmss，纯自由演奏用 自由演奏_YYYYMMDD_HHmmss。
// 曲谱名拼上后缀超过 40 个字符时，只留前 24 个字符并去掉末尾空白，后缀保持完整。
function defaultRecordName(kind, title, stamp) {
  let prefix = kind === "free" ? NAME_FREE : (title || "").trim();
  if (!prefix) prefix = NAME_FALLBACK;
  if (prefix.length > NAME_PREFIX_MAX) prefix = prefix.slice(0, NAME_PREFIX_MAX);
  prefix = prefix.replace(/\s+$/, "");
  if (!prefix) prefix = NAME_FALLBACK;
  return prefix + "_" + stamp;
}

// 超过 24 个字符的曲谱名，用来在列表里展示截断后的默认名。
const LONG_SCORE_TITLE = "巴赫平均律第一卷前奏曲与赋格练习曲集第一册慢板主题";

// 默认名样本，导出给语义检查用独立实现复算。
const DEFAULT_NAME_SAMPLES = [
  { kind: "score", title: "小步舞曲", stamp: "20261229_223512" },
  { kind: "free", title: "", stamp: "20261229_223512" },
  { kind: "score", title: "", stamp: "20261229_223512" },
  { kind: "score", title: LONG_SCORE_TITLE, stamp: "20261227_183000" }
].map(function (s) {
  return { kind: s.kind, title: s.title, stamp: s.stamp, name: defaultRecordName(s.kind, s.title, s.stamp) };
});

// 保存弹窗当前这次演奏的上下文。
const SAVE_CONTEXT = { kind: "score", title: "小步舞曲", stamp: "20261229_231208" };
const SAVE_DEFAULT_NAME = defaultRecordName(SAVE_CONTEXT.kind, SAVE_CONTEXT.title, SAVE_CONTEXT.stamp);

// 本机容量：条数与事件数据大小都按估算值展示。
// 文案统一写成 N/50 与 X/50，同一个画板里只出现一组数字，警告和正文不会互相矛盾。
const LIBRARY_USAGE = { count: 12, maxCount: 50, usedMb: "3.2", maxMb: "50" };
const LIBRARY_USAGE_FULL = { count: 50, maxCount: 50, usedMb: "50", maxMb: "50" };
const LIBRARY_USAGE_EMPTY = { count: 0, maxCount: 50, usedMb: "0", maxMb: "50" };

function usageText(u) {
  return "已保存 " + u.count + "/" + u.maxCount + " 条；事件与元数据已用 " + u.usedMb + "/" + u.maxMb + " MB（估算值）。";
}
const LIBRARY_PANEL = { w: 760 };
const LIBRARY_PAGE = { page: 1, pages: 3 };

// 记录样本。state 只决定这一行的状态文字和可用操作，行内不再有播放控件。
const RECORD_SAMPLES = [
  { id: "rec1", name: "小步舞曲_20261229_223512", duration: "00:56", savedAt: "2026-12-29 22:35", state: "idle" },
  { id: "rec2", name: "卡农_20261228_201530", duration: "01:12", savedAt: "2026-12-28 20:15", state: "idle" },
  { id: "rec3", name: defaultRecordName("score", LONG_SCORE_TITLE, "20261227_183000"), duration: "02:04", savedAt: "2026-12-27 18:30", state: "idle" },
  { id: "rec4", name: "自由演奏_20261226_214501", duration: "00:38", savedAt: "2026-12-26 21:45", state: "idle" }
];

// 事件数据或元数据损坏的记录：只允许删除。
const UNAVAILABLE_ROW = { id: "recX", name: "欢乐颂_20261220_101500", duration: "00:47", savedAt: "2026-12-20 10:15", state: "unavailable" };

// 行内按钮统一规格：同一种小按钮样式，间距 8px，行右侧留 16px 内边距。
const ROW_H = 92;
const ROW_BTN_H = 28;
const ROW_BTN_GAP = 8;
const ROW_PAD_RIGHT = 16;
const ROW_ACTIONS = [
  { control: "playback", label: "回放", w: 56 },
  { control: "export", label: "导出", w: 56 },
  { control: "rename", label: "重命名", w: 56 },
  { control: "delete", label: "删除", w: 44 }
];

// 导出下拉菜单：每条记录只有一个「导出」按钮，点开后在这里选格式。
// 两个选项各带一句适用场景说明，文字按 PRD 原文。
const EXPORT_OPTIONS = [
  { id: "wav", name: "WAV", desc: "无损 PCM，适合后期编辑、混音和归档，文件较大" },
  { id: "mp3", name: "MP3", desc: "压缩格式，适合分享、传输和日常回放，文件较小" }
];
const EXPORT_MENU = { w: 360, optionH: 56, pad: 8, gap: 4 };
const EXPORT_MENU_H = EXPORT_MENU.pad * 2 + EXPORT_OPTIONS.length * EXPORT_MENU.optionH;

// 导出按钮在行内的 x 坐标，菜单右边缘对齐按钮右边缘。
function exportButtonX() {
  const totalW = ROW_ACTIONS.reduce(function (sum, a) { return sum + a.w; }, 0) + ROW_BTN_GAP * (ROW_ACTIONS.length - 1);
  let x = ROW_W - ROW_PAD_RIGHT - totalW;
  for (const action of ROW_ACTIONS) {
    if (action.control === "export") return x;
    x += action.w + ROW_BTN_GAP;
  }
  return x;
}

// 导出下拉菜单：木质浮层加黄铜细边，两个格式选项各占一行。
function exportMenu(panel, o) {
  const root = box(panel, {
    name: "ExportMenu/" + o.rowId, x: o.x, y: o.y, w: EXPORT_MENU.w, h: EXPORT_MENU_H, radius: 6,
    fill: gradV([stop(0, "#3A2616"), stop(1, "#22150B")]),
    effects: [shadow("DROP_SHADOW", "#000000", 0.8, 0, 6, 14), shadow("INNER_SHADOW", "#000000", 0.4, 0, 1, 3)]
  });
  strokeRect(root, { name: "ExportMenuEdge", x: 0, y: 0, w: EXPORT_MENU.w, h: EXPORT_MENU_H, radius: 6, stroke: solid("#B88E3A", 0.9), strokeWeight: 1 });
  EXPORT_OPTIONS.forEach(function (opt, i) {
    const y = EXPORT_MENU.pad + i * EXPORT_MENU.optionH;
    const item = panelRow(root, { name: "ExportOption/" + opt.id, x: EXPORT_MENU.pad, y: y, w: EXPORT_MENU.w - EXPORT_MENU.pad * 2, h: EXPORT_MENU.optionH - 6 });
    text(item, opt.name, { x: 14, y: 8, size: 13, font: FONT.cjkMedium, fill: solid(THEME_A.silk), name: "ExportOptionName/" + opt.id });
    text(item, opt.desc, { x: 14, y: 28, size: 12, font: FONT.cjk, fill: solid(THEME_A.silk), name: "ExportOptionDesc/" + opt.id });
  });
  return root;
}
const ROW_W = 696;
const ROW_STEP = ROW_H + 8;

// 模拟器不空闲时的统一原因提示。三种原因各一句，句式一致。
const BUSY_NOTICE = {
  busyRecording: "模拟器不空闲：正在现场录制，停止录制后才能回放。",
  busyScore: "模拟器不空闲：曲谱仍在播放或暂停未归零，停止并归零后才能回放。",
  busyPlayback: "模拟器不空闲：录音回放尚未停止，在主舞台停止回放后才能换一条。"
};

// 列表画板的背景主界面状态：不空闲时背景如实反映正在发生的事。
const LIBRARY_BG = {
  list: "free",
  unavailable: "free",
  empty: "free",
  busyRecording: "record",
  busyScore: "pause",
  busyPlayback: "playbackPlaying"
};

function withState(rec, state) {
  return Object.assign({}, rec, { state: state });
}

// 每种列表变体展示哪些行。回放未停止时第一条记录标为回放中。
function libraryRows(variant) {
  if (variant === "unavailable") {
    return [RECORD_SAMPLES[0], UNAVAILABLE_ROW, RECORD_SAMPLES[2], RECORD_SAMPLES[3]];
  }
  if (variant === "busyPlayback") {
    return [withState(RECORD_SAMPLES[0], "playing"), RECORD_SAMPLES[1], RECORD_SAMPLES[2], RECORD_SAMPLES[3]];
  }
  return RECORD_SAMPLES.slice();
}

// 列表面板高度按内容计算，底部不留大块空白。
const LIBRARY_HEAD = 100;
const NOTICE_H = 40;
const PAGE_H = 28;

function libraryPanelHeight(rowCount, hasNotice) {
  const rowsTop = LIBRARY_HEAD + (hasNotice ? NOTICE_H + 8 : 0);
  const rowsBottom = rowsTop + rowCount * ROW_STEP - 8;
  const pageY = rowsBottom + 12;
  return pageY + PAGE_H + 24 + 64;
}

// 导给语义检查的变体数据：行、提示、背景状态、回放与去录制的禁用态。
const LIBRARY_VARIANTS = {};
["list", "unavailable", "busyRecording", "busyScore", "busyPlayback", "exportOpen", "exportUp"].forEach(function (variant) {
  LIBRARY_VARIANTS[variant] = {
    rows: libraryRows(variant),
    notice: BUSY_NOTICE[variant] || null,
    background: LIBRARY_BG[variant] || "free",
    playbackDisabled: !!BUSY_NOTICE[variant],
    recordDisabled: variant === "busyRecording" || variant === "busyPlayback"
  };
});

// 不空闲提示条：木质凹槽加黄铜细边，一句说明原因。
function busyNotice(panel, o) {
  const theme = o.theme;
  const holder = box(panel, {
    name: "BusyNotice", x: o.x, y: o.y, w: o.w, h: NOTICE_H, radius: 6,
    fill: gradV([stop(0, "#2E2015"), stop(1, "#1E140C")]),
    effects: [shadow("INNER_SHADOW", "#000000", 0.6, 0, 1, 4)]
  });
  strokeRect(holder, { name: "BusyNoticeEdge", x: 0, y: 0, w: o.w, h: NOTICE_H, radius: 6, stroke: solid("#B88E3A", 0.9), strokeWeight: 2 });
  icon(holder, "lock", { x: 14, y: 13, color: theme.silk });
  silk(holder, o.text, { x: 38, y: 12, size: 12, font: FONT.cjk, color: theme.silk, name: "BusyNoticeText" });
  return holder;
}

// 一条记录的行：名称、时长与保存时间、必要状态文字和五个小按钮。
// 行内不画播放、暂停、停止圆钮，也不画进度条和时间；回放只在主舞台进行。
function recordRow(panel, o) {
  const theme = o.theme;
  const rec = o.rec;
  const broken = rec.state === "unavailable";
  const playing = rec.state === "playing";
  const row = panelRow(panel, {
    name: rec.id + "-" + rec.state, x: o.x, y: o.y, w: o.w, h: ROW_H,
    highlight: playing, edge: playing ? "#B88E3A" : null
  });
  // 正在回放的行压在琥珀高亮上，文字改用更亮的丝印色，保证对比度达到 4.5:1。
  const ink = playing ? theme.labelOnTint : theme.silk;
  text(row, rec.name, { x: 14, y: 12, size: 13, font: FONT.cjkMedium, fill: solid(ink), name: "RecName/" + rec.id });
  text(row, "时长 " + rec.duration + " · 保存于 " + rec.savedAt, { x: 14, y: 36, size: 12, font: FONT.cjk, fill: solid(ink), name: "RecMeta/" + rec.id });
  if (broken) {
    text(row, "记录不可用", { x: o.w - 14 - 90, y: 36, width: 90, align: "RIGHT", size: 12, font: FONT.cjkBold, fill: solid("#FF9A9A"), name: "RecState/" + rec.id });
  } else if (playing) {
    text(row, "回放中", { x: o.w - 14 - 90, y: 36, width: 90, align: "RIGHT", size: 12, font: FONT.cjkMedium, fill: solid(theme.labelOnTint), name: "RecState/" + rec.id });
  }

  // 五个小按钮从右往左排：先算总宽再定起点，保证不越出行右边界。
  const totalW = ROW_ACTIONS.reduce(function (sum, a) { return sum + a.w; }, 0) + ROW_BTN_GAP * (ROW_ACTIONS.length - 1);
  let x = o.w - ROW_PAD_RIGHT - totalW;
  const y = ROW_H - 8 - ROW_BTN_H;
  ROW_ACTIONS.forEach(function (action) {
    let disabled = false;
    if (action.control === "delete") {
      disabled = false;
    } else if (broken) {
      disabled = true;
    } else if (action.control === "playback") {
      disabled = o.playbackDisabled === true;
    }
    miniButton(row, { name: rec.id + "/" + action.control, label: action.label, x: x, y: y, w: action.w, h: ROW_BTN_H, theme: theme, disabled: disabled });
    x += action.w + ROW_BTN_GAP;
  });
  return row;
}

// 记录列表：按保存时间从新到旧，每页 4 条，用翻页代替滚动条。
// variant 决定行内容、不空闲提示和背景主界面状态。
function buildLibraryPanel(page, name, w, h, variant) {
  const holder = buildMain(page, name, w, h, LIBRARY_BG[variant] || "free");
  const empty = variant === "empty";
  const rows = empty ? [] : libraryRows(variant);
  const notice = BUSY_NOTICE[variant] || null;
  const panelH = empty ? 400 : libraryPanelHeight(rows.length, !!notice);
  const m = modalPanel(holder, {
    theme: THEME_A, frameW: w, frameH: h, w: LIBRARY_PANEL.w, h: panelH,
    title: "录音记录",
    subtitle: empty
      ? "记录保存在本机，刷新后仍在。还没有保存过录音。"
      : "记录保存在本机，刷新后仍在。" + usageText(LIBRARY_USAGE)
  });
  const panel = m.panel;
  if (empty) {
    const zone = box(panel, {
      name: "EmptyZone", x: 32, y: m.contentY, w: ROW_W, h: 150, radius: 8,
      fill: gradV([stop(0, "#2B1D12"), stop(1, "#1E140C")]),
      effects: [shadow("INNER_SHADOW", "#000000", 0.7, 0, 2, 6)]
    });
    strokeRect(zone, { name: "EmptyZoneEdge", x: 0, y: 0, w: ROW_W, h: 150, radius: 8, stroke: solid("#B88E3A", 0.6), strokeWeight: 1 });
    icon(zone, "list", { x: 341, y: 30, color: THEME_A.silk });
    silk(zone, "暂无录音", { x: 0, y: 58, width: ROW_W, align: "CENTER", size: 16, font: FONT.cjkBold, color: THEME_A.silk });
    silk(zone, "录制结束后在这里保存，就能随时回放和导出。", { x: 0, y: 88, width: ROW_W, align: "CENTER", size: 12, font: FONT.cjk, color: THEME_A.silk });
    silk(zone, usageText(LIBRARY_USAGE_EMPTY), { x: 0, y: 114, width: ROW_W, align: "CENTER", size: 12, font: FONT.cjk, color: THEME_A.silk, name: "CapacityText" });
    panelFooter(panel, { theme: THEME_A, w: LIBRARY_PANEL.w, h: panelH, secondary: ["关闭"], primary: "去录制" });
    return holder;
  }
  let y = m.contentY;
  if (notice) {
    busyNotice(panel, { theme: THEME_A, x: 32, y: y, w: ROW_W, text: notice });
    y += NOTICE_H + 8;
  }
  rows.forEach(function (rec, i) {
    recordRow(panel, { theme: THEME_A, rec: rec, x: 32, y: y + i * ROW_STEP, w: ROW_W, playbackDisabled: !!notice });
  });
  // 导出下拉展开态：exportOpen 向下展开，exportUp 向上展开。菜单画在所有行之后，压在行之上。
  const openIndex = variant === "exportOpen" ? 1 : variant === "exportUp" ? rows.length - 1 : -1;
  if (openIndex >= 0) {
    const btnX = 32 + exportButtonX();
    const btnY = y + openIndex * ROW_STEP + ROW_H - 8 - ROW_BTN_H;
    const menuX = btnX + ROW_ACTIONS[1].w - EXPORT_MENU.w;
    const menuY = variant === "exportUp" ? btnY - EXPORT_MENU.gap - EXPORT_MENU_H : btnY + ROW_BTN_H + EXPORT_MENU.gap;
    exportMenu(panel, { rowId: rows[openIndex].id, x: menuX, y: menuY });
  }
  // 翻页：首页的「上一页」不可用。
  const pageY = y + rows.length * ROW_STEP - 8 + 12;
  miniButton(panel, { name: "page/prev", label: "上一页", x: 32, y: pageY, w: 88, h: PAGE_H, theme: THEME_A, disabled: LIBRARY_PAGE.page <= 1 });
  text(panel, "第 " + LIBRARY_PAGE.page + " / " + LIBRARY_PAGE.pages + " 页", { x: 0, middleY: pageY + 14, width: LIBRARY_PANEL.w, align: "CENTER", size: 12, font: FONT.cjk, fill: solid(THEME_A.silk), name: "LibraryPage" });
  miniButton(panel, { name: "page/next", label: "下一页", x: LIBRARY_PANEL.w - 32 - 88, y: pageY, w: 88, h: PAGE_H, theme: THEME_A });
  // 现场录制中或录音回放未停止时不能开始新录制，「去录制」禁用。
  panelFooter(panel, {
    theme: THEME_A, w: LIBRARY_PANEL.w, h: panelH,
    secondary: ["关闭"], primary: "去录制",
    primaryDisabled: variant === "busyRecording" || variant === "busyPlayback"
  });
  return holder;
}

// 重命名：在记录列表之上再开一个小弹窗，列表留在后面。
function buildRenamePanel(page, name, w, h) {
  const holder = buildLibraryPanel(page, name, w, h, "list");
  const m = modalPanel(holder, {
    theme: THEME_A, frameW: w, frameH: h, w: 520, h: 300, scrim: 0.45,
    title: "重命名录音",
    subtitle: "名称最长 " + NAME_MAX + " 个字符，去掉首尾空白后不能为空。"
  });
  const panel = m.panel;
  const input = panelRow(panel, { name: "RenameName", x: 32, y: m.contentY, w: 456, h: 48, edge: "#B88E3A" });
  text(input, RECORD_SAMPLES[0].name, { x: 14, middleY: 24, size: 13, font: FONT.cjkMedium, fill: solid(THEME_A.silk), name: "RenameNameText" });
  text(input, RECORD_SAMPLES[0].name.length + " / " + NAME_MAX, { x: 456 - 14 - 80, middleY: 24, width: 80, align: "RIGHT", size: 12, font: FONT.mono, fill: solid(THEME_A.silkMuted), name: "RenameNameCount" });
  silk(panel, "重命名不改变事件数据、时长和原始保存时间。", { x: 32, y: m.contentY + 60, size: 12, font: FONT.cjk, color: THEME_A.silk });
  panelFooter(panel, { theme: THEME_A, w: 520, h: 300, secondary: ["取消"], primary: "保存" });
  return holder;
}

// 删除确认：写明记录名称和不可恢复，正在回放的记录先停止回放。
// 背景列表用回放未停止的变体，和「这条记录正在回放」这句话对得上。
function buildDeletePanel(page, name, w, h) {
  const holder = buildLibraryPanel(page, name, w, h, "busyPlayback");
  const m = modalPanel(holder, {
    theme: THEME_A, frameW: w, frameH: h, w: 520, h: 300, scrim: 0.45,
    title: "删除录音",
    subtitle: "删除只移除本机记录，不影响已经导出的文件。"
  });
  const panel = m.panel;
  const alert = box(panel, {
    name: "DeleteAlert", x: 32, y: m.contentY, w: 456, h: 58, radius: 6,
    fill: gradV([stop(0, "#3A1512"), stop(1, "#26100E")]),
    effects: [shadow("INNER_SHADOW", "#000000", 0.6, 0, 1, 4)]
  });
  strokeRect(alert, { name: "DeleteAlertEdge", x: 0, y: 0, w: 456, h: 58, radius: 6, stroke: solid("#E5484D", 0.9), strokeWeight: 2 });
  icon(alert, "warn", { x: 16, y: 22, color: "#FF9A9A" });
  silk(alert, RECORD_SAMPLES[0].name, { x: 42, y: 10, size: 13, font: FONT.cjkBold, color: "#FF9A9A", name: "DeleteName" });
  silk(alert, "删除后无法恢复，首版不提供回收站。", { x: 42, y: 32, size: 12, font: FONT.cjk, color: THEME_A.silk });
  silk(panel, "这条记录正在回放，删除前会先停止回放。", { x: 32, y: m.contentY + 70, size: 12, font: FONT.cjk, color: THEME_A.silk });
  panelFooter(panel, { theme: THEME_A, w: 520, h: 300, secondary: ["取消"], primary: "删除" });
  return holder;
}
