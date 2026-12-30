// r5 布局：按窗口尺寸计算。琴键宽度随窗口宽度变化并保持真实比例，曲谱区吸收剩余高度，
// 控制横梁和底部状态区高度固定，保证不被裁切，页面不出现滚动。

const BAR_H = 76;
const STATUS_H = 60;
const WHITE_RATIO = 6.4;
const BLACK_W_RATIO = 0.6;
const BLACK_H_RATIO = 0.62;
const WHITE_COUNT = 52;

// 返回一个窗口尺寸下的全部布局数值。
function layoutFor(w, h) {
  const pad = Math.max(16, Math.round(w * 0.02));
  const whiteW = Math.max(12, Math.floor((w - pad * 2) / WHITE_COUNT));
  const keysW = whiteW * WHITE_COUNT;
  const side = Math.round((w - keysW) / 2);
  const whiteH = Math.round(whiteW * WHITE_RATIO);
  const blackW = Math.max(8, Math.round(whiteW * BLACK_W_RATIO));
  const blackH = Math.round(whiteH * BLACK_H_RATIO);
  const keysH = whiteH + 40;
  const deskY = 16;
  const screenY = deskY + 20;
  const screenH = Math.max(160, h - keysH - 320);
  const deskH = screenH + 40;
  const bar1Y = deskY + deskH + 8;
  const bar2Y = bar1Y + BAR_H + 8;
  const keysY = bar2Y + BAR_H + 8;
  const statusY = keysY + keysH + 12;
  return {
    w: w, h: h, pad: pad, side: side, keysW: keysW,
    whiteW: whiteW, whiteH: whiteH, blackW: blackW, blackH: blackH, keysH: keysH,
    deskY: deskY, deskH: deskH, screenY: screenY, screenH: screenH,
    bar1Y: bar1Y, bar2Y: bar2Y, barH: BAR_H,
    keysY: keysY, statusY: statusY, statusH: STATUS_H
  };
}

// 屏幕内的曲谱内容：参考线、命中线、下落音符、丝印信息。音符位置按屏幕高度比例分布。
function screenContent(screen, o) {
  const theme = o.theme;
  const h = o.screenH;
  // 回放时屏幕改成播放器：不画曲谱音符和命中线，只显示录音名称、状态和进度。
  if (o.playback) {
    drawPlaybackScreen(screen, o);
    return;
  }
  for (let i = 1; i < 4; i++) {
    rect(screen, { name: "Grid", x: 0, y: Math.round(h / 4 * i), w: o.keysW, h: 1, fill: solid("#FFFFFF", 0.05) });
  }
  for (const key of o.keys) {
    if (key.black) continue;
    if (key.name.charAt(0) !== "C" || key.name.indexOf("#") >= 0) continue;
    rect(screen, { name: "Guide/" + key.name, x: key.x, y: 0, w: 1, h: h, fill: solid("#FFFFFF", 0.07) });
  }
  const bottom = h - 8;
  const hitColor = o.hitLineColor || theme.target;
  rect(screen, { name: "HitLine", x: 0, y: bottom, w: o.keysW, h: 2, fill: solid(hitColor, 0.9) });

  // 提示条几何：固定在屏幕上部，避开左上信息行和右上模式行。
  // 下落音符区从提示条下方开始，提示条和音符不会互相压盖。
  const cardLines = o.card ? (o.card.lines || []) : [];
  const cardW = o.card ? Math.min(520, o.keysW - 80) : 0;
  const cardH = o.card ? 46 + cardLines.length * 20 : 0;
  const cardX = Math.round((o.keysW - cardW) / 2);
  const cardY = 64;
  const fieldTop = o.card ? cardY + cardH + 12 : 0;
  const fieldH = Math.max(40, bottom - fieldTop);

  for (const note of o.notes) {
    const key = o.byMidi[note.midi];
    const w = key.black ? o.blackW : o.whiteW - 5;
    const x = key.black ? key.x : key.x + 2;
    // ratio 0 落在命中线上，ratio 1 落在音符区顶端，音符始终完整留在音符区里。
    const y = bottom - Math.round((fieldH - note.h) * note.ratio) - note.h;
    if (y < fieldTop - 1) continue;
    // auto 是自动黑键接管的目标黑键，用系统自动发声的青色，和用户要按的目标音区分开。
    const color = note.state === "target" ? theme.target
      : note.state === "hit" ? theme.correct
        : note.state === "miss" ? theme.wrong
          : note.state === "auto" ? theme.auto
            : theme.noteUp;
    const opacity = note.state === "upcoming" ? 0.6 : 0.95;
    rect(screen, {
      name: "Note/" + key.name, x: x, y: y, w: w, h: note.h, radius: 3,
      fill: gradV([stop(0, color, opacity), stop(1, color, opacity * 0.82)]),
      effects: note.state === "target" || note.state === "auto" ? [shadow("DROP_SHADOW", color, 0.6, 0, 0, 8)] : undefined
    });
  }
  // 屏幕提示条：玻璃底加黄铜细边，刻在屏幕上，不用实心卡片。
  if (o.card) drawHintBar(screen, o, { x: cardX, y: cardY, w: cardW, h: cardH });
  if (o.infoLine) silk(screen, o.infoLine, { x: 18, y: 14, size: 13, font: FONT.cjkMedium, color: theme.silk });
  if (o.targetLine) silk(screen, o.targetLine, { x: 18, y: 36, size: 13, font: FONT.cjkMedium, color: theme.target });
  if (o.modeLine) silk(screen, o.modeLine, { x: o.keysW - 130, y: 14, width: 112, align: "RIGHT", size: 13, font: FONT.cjkMedium, color: theme.modeInk });
}

// 屏幕提示条：玻璃底加黄铜细边。曲谱跟弹和录音回放共用这一套。
function drawHintBar(screen, o, geom) {
  const theme = o.theme;
  const lines = o.card.lines || [];
  const tone = o.card.tone === "warn" || o.card.tone === "record"
    ? { edge: "#E5484D", title: "#FF9A9A" }
    : { edge: "#B88E3A", title: theme.silk };
  const card = box(screen, {
    name: "HintBar", x: geom.x, y: geom.y, w: geom.w, h: geom.h, radius: 6,
    fill: gradV([stop(0, "#14110E", 0.92), stop(1, "#090807", 0.92)]),
    effects: [shadow("INNER_SHADOW", "#000000", 0.8, 0, 2, 8)]
  });
  strokeRect(card, { name: "HintBarEdge", x: 0, y: 0, w: geom.w, h: geom.h, radius: 6, stroke: solid(tone.edge, 0.9), strokeWeight: 1 });
  silk(card, o.card.title, { x: 0, y: 12, width: geom.w, align: "CENTER", size: 14, font: FONT.cjkBold, color: tone.title });
  lines.forEach((line, i) => {
    silk(card, line, { x: 0, y: 36 + i * 20, width: geom.w, align: "CENTER", size: 12, font: FONT.cjk, color: theme.silk });
  });
  return card;
}

// 回放播放器：录音名称、回放状态、可拖动的进度条和播放控件。不画曲谱音符和命中线。
function drawPlaybackScreen(screen, o) {
  const theme = o.theme;
  const pb = o.playback;
  const lines = o.card ? (o.card.lines || []) : [];
  const cardW = Math.min(520, o.keysW - 80);
  const cardH = o.card ? 46 + lines.length * 20 : 0;
  const cardX = Math.round((o.keysW - cardW) / 2);
  const cardY = 64;
  silk(screen, pb.name, { x: 18, y: 14, size: 13, font: FONT.cjkMedium, color: theme.silk, name: "PlaybackName" });
  silk(screen, "录音回放", { x: o.keysW - 130, y: 14, width: 112, align: "RIGHT", size: 13, font: FONT.cjkMedium, color: theme.modeInk, name: "PlaybackMode" });
  if (o.card) drawHintBar(screen, o, { x: cardX, y: cardY, w: cardW, h: cardH });

  // 控件块放在提示条下方。屏幕高度不够时先收紧间距，再缩小按钮尺寸，
  // 保证按钮下方的标签和进度条下方的状态文字都留在屏幕内。
  const LABEL_H = 17;
  const BOTTOM_GAP = 6;
  const blockBottom = function (gap, btn) { return cardY + cardH + gap + btn + 6 + LABEL_H + BOTTOM_GAP; };
  let gap = 30;
  let size = 44;
  if (blockBottom(gap, size) > o.screenH) {
    gap = 8;
    size = Math.max(28, Math.min(44, o.screenH - BOTTOM_GAP - LABEL_H - 6 - (cardY + cardH) - gap));
  }
  const top = cardY + cardH + gap;
  const blockW = Math.min(760, o.keysW - 120);
  const blockX = Math.round((o.keysW - blockW) / 2);
  roundButton(screen, { x: blockX, y: top, size: size, label: "PlaybackToggle-" + pb.toggleIcon, icon: pb.toggleIcon, theme: theme, primary: pb.state === "playing" });
  roundButton(screen, { x: blockX + size + 12, y: top, size: size, label: "PlaybackStop", icon: "stop", theme: theme });
  silk(screen, pb.toggleLabel, { x: blockX - 8, y: top + size + 6, width: size + 16, align: "CENTER", size: 12, font: FONT.cjkMedium, color: theme.silk, name: "PlaybackToggleLabel" });
  silk(screen, "停止", { x: blockX + size + 4, y: top + size + 6, width: size + 16, align: "CENTER", size: 12, font: FONT.cjkMedium, color: theme.silk, name: "PlaybackStopLabel" });

  const railX = blockX + size * 2 + 40;
  const railW = blockW - (size * 2 + 40) - 150;
  // 进度条和按钮同一行居中，按钮尺寸变化时跟着走。
  const railY = top + Math.round(size / 2) - 4;
  const ratio = pb.totalSec ? pb.currentSec / pb.totalSec : 0;
  recordProgress(screen, { id: "main", x: railX, y: railY, w: railW, ratio: ratio, glow: pb.state === "seeking" });
  silk(screen, pb.current + " / " + pb.total, { x: railX + railW + 16, y: railY - 6, width: 134, size: 13, font: FONT.mono, color: theme.silk, name: "PlaybackTime" });
  silk(screen, pb.stateLabel, { x: railX, y: railY + 22, size: 12, font: FONT.cjk, color: theme.silk, name: "PlaybackState" });
  silk(screen, "回放按事件实时合成，不显示曲谱跟弹。", { x: 0, y: o.screenH - 30, width: o.keysW, align: "CENTER", size: 12, font: FONT.cjk, color: theme.silkMuted, name: "PlaybackNote" });
}

// 底部辅助状态区：一行六组，指示器亮灭加简短文字。不放踏板实体，也不承担开关操作。
// 各组等宽、间距一致，先量文字宽度再定位置；窄窗口下间距不足 24px 时去掉提示文字，只留标签。
function assistStatusBar(parent, o) {
  const theme = o.theme;
  const count = o.items.length;
  const build = function (withHint) {
    return o.items.map(function (item) {
      const labelNode = silk(parent, item.label, { x: 0, y: o.y - 3, size: 13, font: FONT.cjkMedium, color: theme.silk });
      const hintNode = withHint && item.hint ? silk(parent, item.hint, { x: 0, y: o.y - 2, size: 12, font: FONT.cjk, color: theme.silk }) : null;
      return { item: item, labelNode: labelNode, hintNode: hintNode, width: 22 + labelNode.width + (hintNode ? 14 + hintNode.width : 0) };
    });
  };
  const drop = function (measured) {
    measured.forEach(function (m) { m.labelNode.remove(); if (m.hintNode) m.hintNode.remove(); });
  };
  let measured = build(true);
  let groupW = Math.max.apply(null, measured.map(function (m) { return m.width; }));
  let gap = count > 1 ? Math.round((o.span - count * groupW) / (count - 1)) : 0;
  if (gap < 24) {
    drop(measured);
    measured = build(false);
    groupW = Math.max.apply(null, measured.map(function (m) { return m.width; }));
    gap = count > 1 ? Math.round((o.span - count * groupW) / (count - 1)) : 0;
  }
  measured.forEach(function (m, i) {
    const x = o.x + i * (groupW + gap);
    led(parent, { x: x, y: o.y, size: 12, color: theme.ledOn, on: m.item.on });
    m.labelNode.x = x + 22;
    if (m.hintNode) m.hintNode.x = Math.round(m.labelNode.x + m.labelNode.width + 14);
  });
}

// 演示用下落音符：位置用屏幕高度的比例表示，窗口变高时曲谱区自然铺开。
// 音符落在左手 C3–B3 与右手 C4–B4 两个默认音区内，不需要先调音区就能弹。
const DEMO_NOTES = [
  { midi: 69, ratio: 0, h: 40, state: "target" },
  { midi: 67, ratio: 0.02, h: 12, state: "hit" },
  { midi: 71, ratio: 0.2, h: 40, state: "upcoming" },
  { midi: 55, ratio: 0.38, h: 40, state: "upcoming" },
  { midi: 52, ratio: 0.56, h: 40, state: "upcoming" },
  { midi: 64, ratio: 0.72, h: 40, state: "upcoming" },
  { midi: 57, ratio: 0.86, h: 30, state: "upcoming" }
];
