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

// 底部音量组几何：整体靠右 24 像素，垂直居中于 60 像素木梁。
// 喇叭按钮触控区 32×32，滑杆轨道 152×8，滑珠 16，百分比固定宽度 46 容纳 150%。
const VOLUME_RIGHT_INSET = 24;
const VOLUME_SLOT_H = 32;
const VOLUME_BUTTON = 32;
const VOLUME_GAP_BUTTON_RAIL = 10;
const VOLUME_RAIL_W = 152;
const VOLUME_RAIL_H = 8;
const VOLUME_BEAD = 16;
const VOLUME_GAP_RAIL_TEXT = 12;
const VOLUME_TEXT_W = 46;
const VOLUME_SLOT_W = VOLUME_BUTTON + VOLUME_GAP_BUTTON_RAIL + VOLUME_RAIL_W + VOLUME_GAP_RAIL_TEXT + VOLUME_TEXT_W;

// 底部音量组：喇叭按钮、滑杆、百分比，从左到右排在一个外框里。
// 外框在灯行之后绘制并单独成组，视觉上压在灯行之上，按钮和滑杆都能点。
function statusVolumeSlot(parent, o) {
  const theme = o.theme;
  const percent = o.percent;
  const muted = percent === 0;
  const slotX = o.bar.x + o.bar.w - VOLUME_RIGHT_INSET - VOLUME_SLOT_W;
  const slotY = Math.round(o.bar.y + (o.bar.h - VOLUME_SLOT_H) / 2);
  const slot = box(parent, { name: "StatusVolumeSlot", x: slotX, y: slotY, w: VOLUME_SLOT_W, h: VOLUME_SLOT_H });
  // 喇叭按钮：32×32 触控区，图标居中，静音换叉形图标。
  const button = box(slot, {
    name: "VolumeButton", x: 0, y: 0, w: VOLUME_BUTTON, h: VOLUME_BUTTON, radius: 6,
    fill: solid("#000000", 0.24), effects: [shadow("INNER_SHADOW", "#000000", 0.5, 0, 1, 3)]
  });
  strokeRect(button, { name: "VolumeButtonEdge", x: 0, y: 0, w: VOLUME_BUTTON, h: VOLUME_BUTTON, radius: 6, stroke: solid("#B88E3A", 0.35), strokeWeight: 1 });
  volumeIcon(button, {
    x: Math.round((VOLUME_BUTTON - VOLUME_ICON_SIZE) / 2), y: Math.round((VOLUME_BUTTON - VOLUME_ICON_SIZE) / 2), muted: muted
  });
  // 滑杆三层结构：底层深棕内凹轨道、左侧已滑过亮金填充、滑珠。
  // 填充从轨道最左端到滑珠中心，满轨高，渐变与进度条填充一致；滑珠压在填充右缘上。
  const railX = VOLUME_BUTTON + VOLUME_GAP_BUTTON_RAIL;
  const railY = Math.round((VOLUME_SLOT_H - VOLUME_RAIL_H) / 2);
  const ratio = Math.max(0, Math.min(1, percent / VOLUME_MAX_PERCENT));
  const beadX = railX + Math.round((VOLUME_RAIL_W - VOLUME_BEAD) * ratio);
  rect(slot, {
    name: "VolumeRail", x: railX, y: railY, w: VOLUME_RAIL_W, h: VOLUME_RAIL_H, radius: 4,
    fill: gradV([stop(0, "#2B1D12"), stop(1, "#1E140C")]),
    effects: [shadow("INNER_SHADOW", "#000000", 0.9, 0, 2, 4)]
  });
  const fillW = percent === 0 ? 0 : beadX + VOLUME_BEAD / 2 - railX;
  if (fillW > 0) {
    rect(slot, {
      name: "VolumeFill", x: railX, y: railY, w: fillW, h: VOLUME_RAIL_H, radius: 4,
      fill: gradV([stop(0, "#F3DC9A"), stop(1, "#B88E3A")])
    });
  }
  ellipse(slot, {
    name: "VolumeBead", x: beadX,
    y: Math.round((VOLUME_SLOT_H - VOLUME_BEAD) / 2), w: VOLUME_BEAD, h: VOLUME_BEAD,
    fill: gradR([stop(0, "#FFF3C4"), stop(0.6, "#D8B25A"), stop(1, "#7C5B1F")]),
    effects: [shadow("DROP_SHADOW", "#000000", 0.7, 0, 2, 4)]
  });
  // 百分比：固定宽度左对齐，位数变化时左缘不抖。
  silk(slot, percent + "%", {
    x: railX + VOLUME_RAIL_W + VOLUME_GAP_RAIL_TEXT, middleY: VOLUME_SLOT_H / 2,
    width: VOLUME_TEXT_W, align: "LEFT", size: 13, font: FONT.mono, color: theme.silk, name: "VolumePercent"
  });
  return slot;
}

// 底部状态栏最终口径：只保留手动踏板和延音保持两项，两项靠左紧挨排布。
// 第 1 项结束（提示文字右端）到第 2 项灯左端固定留 LED_ITEM_GAP，右侧空间自然留白。
// 灯、字号和颜色全部沿用原样式；两项都带得下提示文字，不做砍提示的降级。
// 音量组画在灯行之后，位置由 bar 外框决定，左侧两盏灯的排布不受影响。
function assistStatusBar(parent, o) {
  const theme = o.theme;
  const LED_OFFSET = 22;
  const HINT_GAP = 14;
  const LED_ITEM_GAP = 32;
  // 画一项并返回它的右端，第 2 项从第 1 项右端加固定间距开始。
  const draw = function (item, x) {
    const labelNode = silk(parent, item.label, { x: 0, y: o.y - 3, size: 13, font: FONT.cjkMedium, color: theme.silk, name: "StatusLabel/" + item.key });
    const hintNode = item.hint ? silk(parent, item.hint, { x: 0, y: o.y - 2, size: 12, font: FONT.cjk, color: theme.silk, name: "StatusHint/" + item.key }) : null;
    led(parent, { x: x, y: o.y, size: 12, color: theme.ledOn, on: item.on });
    labelNode.x = x + LED_OFFSET;
    if (hintNode) hintNode.x = Math.round(labelNode.x + labelNode.width + HINT_GAP);
    const right = hintNode ? hintNode.x + hintNode.width : labelNode.x + labelNode.width;
    return Math.round(right);
  };
  const firstRight = draw(o.items[0], o.x);
  draw(o.items[1], firstRight + LED_ITEM_GAP);
  if (o.bar) {
    statusVolumeSlot(parent, {
      theme: theme, bar: o.bar,
      percent: o.volumePercent === undefined ? VOLUME_DEFAULT_PERCENT : o.volumePercent
    });
  }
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
