// 曲谱解析失败面板与浏览器音频能力不足整页阻断画面。

// 曲谱解析失败：给出原因和两个恢复动作。
function buildParseFailPanel(page, name, w, h) {
  const holder = buildMain(page, name, w, h, "free");
  const m = modalPanel(holder, {
    theme: THEME_A, frameW: w, frameH: h, w: 760, h: 400,
    title: "曲谱解析失败", subtitle: "文件没有解析成功，演奏界面没有换成新曲谱。"
  });
  const panel = m.panel;
  const alert = box(panel, {
    name: "ParseFailAlert", x: 32, y: m.contentY, w: 696, h: 92, radius: 6,
    fill: gradV([stop(0, "#3A1512"), stop(1, "#26100E")]),
    effects: [shadow("INNER_SHADOW", "#000000", 0.6, 0, 1, 4)]
  });
  strokeRect(alert, { name: "ParseFailEdge", x: 0, y: 0, w: 696, h: 92, radius: 6, stroke: solid("#E5484D", 0.9), strokeWeight: 2 });
  icon(alert, "warn", { x: 16, y: 20, color: "#FF9A9A" });
  silk(alert, "canon.musicxml", { x: 42, y: 14, size: 13, font: FONT.monoMedium, color: "#FF9A9A" });
  silk(alert, "第 3 小节缺少拍号，无法确定每个音符的时值。", { x: 42, y: 38, size: 12, font: FONT.cjk, color: THEME_A.silk });
  silk(alert, "文件本身可以打开，问题出在乐谱内容。", { x: 42, y: 60, size: 12, font: FONT.cjk, color: THEME_A.silk });

  silk(panel, "可以换一个文件重新导入，或者先用内置示例开始演奏。", { x: 32, y: m.contentY + 110, size: 12, font: FONT.cjk, color: THEME_A.silk });
  silk(panel, "原来的曲谱保持不变，键盘仍然可以自由演奏。", { x: 32, y: m.contentY + 134, size: 12, font: FONT.cjk, color: THEME_A.silk });
  panelFooter(panel, { theme: THEME_A, w: 760, h: 400, secondary: ["重新选择文件"], secondaryW: 148, primary: "用内置示例", primaryW: 148 });
  return holder;
}

// 浏览器音频能力不足：整页阻断，不加载键盘，不生成音频文件。
function buildAudioBlocked(page, name, w, h) {
  const holder = box(page, { name: name, x: 0, y: 0, w: w, h: h, clip: true, fill: solid("#2A1608") });
  woodPanel(holder, { name: "BodyWood", x: 0, y: 0, w: w, h: h, tones: ["#5E3719", "#4B2A11", "#2E1709"], lines: Math.round(h / 3), bands: 6, seed: 3, effects: [] });
  rect(holder, { name: "Vignette", x: 0, y: 0, w: w, h: h, fill: gradR([stop(0.55, "#000000", 0), stop(1, "#000000", 0.5)]) });
  const m = modalPanel(holder, {
    theme: THEME_A, frameW: w, frameH: h, w: 620, h: 380,
    title: "浏览器音频能力不足", subtitle: "当前浏览器无法生成音频，模拟器不能正常工作。"
  });
  const panel = m.panel;
  const alert = box(panel, {
    name: "AudioAlert", x: 32, y: m.contentY, w: 556, h: 74, radius: 6,
    fill: gradV([stop(0, "#3A1512"), stop(1, "#26100E")]),
    effects: [shadow("INNER_SHADOW", "#000000", 0.6, 0, 1, 4)]
  });
  strokeRect(alert, { name: "AudioAlertEdge", x: 0, y: 0, w: 556, h: 74, radius: 6, stroke: solid("#E5484D", 0.9), strokeWeight: 2 });
  icon(alert, "warn", { x: 16, y: 30, color: "#FF9A9A" });
  silk(alert, "没有检测到可用的音频输出", { x: 42, y: 16, size: 13, font: FONT.cjkBold, color: "#FF9A9A" });
  silk(alert, "浏览器可能不支持 Web Audio，或者音频输出被禁用。", { x: 42, y: 40, size: 12, font: FONT.cjk, color: THEME_A.silk });

  silk(panel, "建议换用新版 Chrome 或 Edge，并确认系统音量没有静音。", { x: 32, y: m.contentY + 92, size: 12, font: FONT.cjk, color: THEME_A.silk });
  silk(panel, "键盘没有加载，录制和导出也不可用。", { x: 32, y: m.contentY + 116, size: 12, font: FONT.cjk, color: THEME_A.silk });
  panelFooter(panel, { theme: THEME_A, w: 620, h: 380, secondary: ["查看帮助"], primary: "重新检测" });
  return holder;
}
