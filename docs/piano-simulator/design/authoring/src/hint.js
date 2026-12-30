// 窗口过小提示：低于建议最小演奏窗口时不显示演奏界面，只给一句提示，页面不出现滚动条。

function buildWindowHint(page, name, w, h) {
  const holder = box(page, { name: name, x: 0, y: 0, w: w, h: h, clip: true, fill: solid("#2A1608") });
  woodPanel(holder, { name: "HintWood", x: 0, y: 0, w: w, h: h, tones: ["#55311A", "#432512", "#2A1609"], lines: Math.round(h / 3), bands: 4, seed: 8, effects: [] });
  rect(holder, { name: "Vignette", x: 0, y: 0, w: w, h: h, fill: gradR([stop(0.5, "#000000", 0), stop(1, "#000000", 0.55)]) });
  const cardW = Math.min(560, w - 80);
  const cardH = 220;
  const cardX = Math.round((w - cardW) / 2);
  const cardY = Math.round((h - cardH) / 2);
  woodPanel(holder, { name: "HintCard", x: cardX, y: cardY, w: cardW, h: cardH, tones: ["#8A5528", "#74441E", "#553015"], lines: 60, bands: 2, seed: 21, radius: 10, effects: [shadow("DROP_SHADOW", "#000000", 0.7, 0, 8, 16), shadow("INNER_SHADOW", "#000000", 0.5, 0, 2, 6)] });
  silk(holder, "窗口太小，放不下 88 键", { x: cardX, y: cardY + 40, width: cardW, align: "CENTER", size: 24, font: FONT.cjkBold, color: THEME_A.silk });
  silk(holder, "请把桌面浏览器窗口扩大到 1024×720 或更大", { x: cardX, y: cardY + 92, width: cardW, align: "CENTER", size: 14, font: FONT.cjk, color: THEME_A.silk });
  silk(holder, "当前窗口 " + w + "×" + h + "，页面不会出现滚动条", { x: cardX, y: cardY + 132, width: cardW, align: "CENTER", size: 13, font: FONT.cjk, color: THEME_A.silk });
  silk(holder, "建议最小演奏窗口 1024×720", { x: cardX, y: cardY + 166, width: cardW, align: "CENTER", size: 12, font: FONT.cjk, color: THEME_A.silk });
  return holder;
}
