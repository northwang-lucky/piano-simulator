// 辅助功能配置弹窗：统一管理自动升降调、延音模式、自动黑键和超范围自动代弹。
// 四个配置项各用一个独立 select：每个 select 只控制对应功能，不影响其他辅助功能的组合开启。
// 所有辅助功能默认关闭；Q、E、逗号、句号和空格只产生当次手动控制效果，不改变这里的选中项。

const ASSIST_PANEL = { w: 620, h: 636 };

// 开关型配置项的两个选项。延音模式用自己的三档。
const ASSIST_ON_OFF = [
  { id: "off", label: "关闭" },
  { id: "on", label: "开启" }
];

const ASSIST_ROWS = [
  { id: "transpose", title: "自动升降调", desc: "按曲谱目标音高调整左右手有效映射，实际发声与曲谱一致", options: ASSIST_ON_OFF },
  { id: "sustain", title: "延音模式", desc: "三档可选；手动空格可以叠加", options: SUSTAIN_MODES },
  { id: "black", title: "自动黑键", desc: "曲谱目标中的黑键由系统自动发声，用户只负责白键", options: ASSIST_ON_OFF },
  { id: "outOfScope", title: "超范围自动代弹", desc: "关闭时另一只手补位与满载兜底；开启后直接自动代弹。", options: ASSIST_ON_OFF }
];

// 四项全部开启时各自的选中值。
const ASSIST_ALL_ON = { transpose: "on", sustain: "hold", black: "on", outOfScope: "on" };

// select 尺寸。四行统一宽度，展开的菜单与 select 等宽。
const ASSIST_SELECT_W = 168;
const ASSIST_SELECT_H = 36;

// variant 为 "allOn" 时四项全部开启；"sustainOpen" 时延音模式的 select 展开；否则四项全部关闭。
function buildAssistPanel(page, name, w, h, variant) {
  const allOn = variant === "allOn";
  const openSustain = variant === "sustainOpen";
  const holder = buildMain(page, name, w, h, allOn ? "assistAllOn" : "free");
  const m = modalPanel(holder, {
    theme: THEME_A, frameW: w, frameH: h, w: ASSIST_PANEL.w, h: ASSIST_PANEL.h,
    title: "辅助功能",
    subtitle: "统一管理自动升降调、延音模式、自动黑键和超范围自动代弹；默认全部关闭，手动操作不会改变选中项。"
  });
  const panel = m.panel;
  const rowW = ASSIST_PANEL.w - 64;
  ASSIST_ROWS.forEach(function (row, i) {
    const y = m.contentY + i * 88;
    const rowNode = panelRow(panel, { name: row.id, x: 32, y: y, w: rowW, h: 76 });
    text(rowNode, row.title, { x: 16, y: 14, size: 14, font: FONT.cjkMedium, fill: solid(THEME_A.silk), name: "AssistTitle/" + row.id });
    text(rowNode, row.desc, { x: 16, y: 40, size: 12, font: FONT.cjk, fill: solid(THEME_A.silk), name: "AssistDesc/" + row.id });
    selectBox(rowNode, {
      name: row.id, x: rowW - 16 - ASSIST_SELECT_W, y: 20, w: ASSIST_SELECT_W, h: ASSIST_SELECT_H,
      options: row.options, value: allOn ? ASSIST_ALL_ON[row.id] : row.options[0].id,
      open: openSustain && row.id === "sustain", theme: THEME_A
    });
  });
  // 展开的下拉菜单最后画，保证浮在所有行之上。菜单在延音行下方展开，不超出弹窗。
  if (openSustain) {
    const row = ASSIST_ROWS[1];
    selectMenu(panel, {
      name: row.id, x: 32 + rowW - 16 - ASSIST_SELECT_W, y: m.contentY + 88 + 20 + ASSIST_SELECT_H + 4,
      w: ASSIST_SELECT_W, itemH: 32, options: row.options, value: row.options[0].id, theme: THEME_A
    });
  }
  silk(panel, "四个配置项各用一个独立 select，每个只控制对应功能，不影响其他辅助功能的组合开启。", { x: 32, y: m.contentY + 352, size: 12, font: FONT.cjk, color: THEME_A.silk });
  silk(panel, "超范围自动代弹关闭时，超出的目标音改由另一只手的空闲键补位；另一只手也满载时由系统自动发声。", { x: 32, y: m.contentY + 376, size: 12, font: FONT.cjk, color: THEME_A.silk });
  silk(panel, "辅助功能只调整运行时有效映射，不改写曲谱音高、实际录制音高和已保存的自定义映射。", { x: 32, y: m.contentY + 400, size: 12, font: FONT.cjk, color: THEME_A.silk });
  silk(panel, "Q、E、逗号、句号和空格只产生当次手动控制效果，不改变这里的选中项。", { x: 32, y: m.contentY + 424, size: 12, font: FONT.cjk, color: THEME_A.silk });
  panelFooter(panel, { theme: THEME_A, w: ASSIST_PANEL.w, h: ASSIST_PANEL.h, secondary: [], primary: "完成" });
  return holder;
}