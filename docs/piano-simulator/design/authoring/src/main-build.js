// 主界面构建：按窗口尺寸和状态名画出完整主界面。状态数据在 main.js，这里只负责画。
// 底部状态栏最终口径：只保留手动踏板和延音保持两项，其余辅助功能不在底部显示。
// 回放期间这两项跟录音事件里的踏板和延音状态，手动踏板的提示文字改成「录音」。
function statusBarItems(S) {
  const replay = S.playbackLock === true;
  const recorded = S.pedal || {};
  const manualPedal = replay ? recorded.manualPedal === true : S.manualPedal === true;
  const sustainHeld = replay ? recorded.sustainHeld === true : S.sustainHeld === true;
  return [
    { key: "pedal", label: "手动踏板 " + (manualPedal ? "已踩下" : "未踩下"), hint: replay ? "录音" : "空格", on: manualPedal },
    { key: "sustainHeld", label: sustainHeld ? "延音保持中" : "延音未保持", hint: null, on: sustainHeld }
  ];
}

function buildMain(page, name, w, h, stateName) {
  const S = MAIN_STATES[stateName || "free"];
  const SHOWN_PLAN = MAPPING_PLANS.find((p) => p.id === SHOWN_PLAN_ID);
  const M = layoutFor(w, h);
  const table = buildKeys(M.whiteW, M.blackW);
  const holder = box(page, { name: name, x: 0, y: 0, w: w, h: h, clip: true, fill: solid("#2A1608") });
  woodPanel(holder, { name: "BodyWood", x: 0, y: 0, w: w, h: h, tones: ["#5E3719", "#4B2A11", "#2E1709"], lines: Math.round(h / 3), bands: 6, seed: 3, effects: [] });
  rect(holder, { name: "Vignette", x: 0, y: 0, w: w, h: h, fill: gradR([stop(0.55, "#000000", 0), stop(1, "#000000", 0.5)]) });

  // 谱架木框与玻璃屏。屏幕与键盘同宽，高度吸收窗口剩余空间。
  woodPanel(holder, { name: "DeskFrame", x: M.side, y: M.deskY, w: M.keysW, h: M.deskH, tones: ["#8A5528", "#74441E", "#553015"], lines: Math.round(M.deskH / 2.5), bands: 5, seed: 21, radius: 8, effects: [shadow("DROP_SHADOW", "#000000", 0.7, 0, 8, 16), shadow("INNER_SHADOW", "#000000", 0.5, 0, 2, 6)] });
  rect(holder, { name: "BrassTrimTop", x: M.side, y: M.deskY + 10, w: M.keysW, h: 2, fill: gradH([stop(0, "#6E521C"), stop(0.5, "#F3DC9A"), stop(1, "#6E521C")]) });
  rect(holder, { name: "BrassTrimBottom", x: M.side, y: M.deskY + M.deskH - 12, w: M.keysW, h: 2, fill: gradH([stop(0, "#6E521C"), stop(0.5, "#F3DC9A"), stop(1, "#6E521C")]) });
  const screen = glassScreen(holder, { name: "ScoreScreen", x: M.side, y: M.screenY, w: M.keysW, h: M.screenH, top: THEME_A.screenTop, bottom: THEME_A.screenBottom, radius: 4 });
  // 屏幕四周加一圈内收的黄铜细边，保住镶框感，同时不越出外框边界。
  strokeRect(holder, { name: "ScreenBrassEdge", x: M.side + 1, y: M.screenY + 1, w: M.keysW - 2, h: M.screenH - 2, radius: 4, stroke: solid("#B88E3A", 0.55), strokeWeight: 1 });
  screenContent(screen, {
    theme: THEME_A, notes: S.notes, keys: table.keys, byMidi: table.byMidi,
    keysW: M.keysW, whiteW: M.whiteW, blackW: M.blackW, screenH: M.screenH,
    infoLine: S.infoLine, targetLine: S.targetLine, modeLine: S.modeLine,
    card: S.card, hitLineColor: S.hitLineColor, playback: S.playback || null
  });
  // 开始前的 3 秒倒计时：屏幕压暗，正中央只显示大号数字 3、2、1，不带「即将开始」文字。
  // 倒计时期间曲谱时钟不推进、不做目标推进判定、不触发自动演奏发声；取消后不会误启动。
  if (S.countdown) {
    const midX = Math.round(M.keysW / 2);
    const midY = Math.round(M.screenH / 2);
    rect(screen, { name: "CountdownScrim", x: 0, y: 0, w: M.keysW, h: M.screenH, fill: solid("#000000", 0.58) });
    ellipse(screen, { name: "CountdownGlow", x: midX - 110, y: midY - 110, w: 220, h: 220, fill: gradR([stop(0, "#FFB347", 0.45), stop(1, "#FFB347", 0)]) });
    ellipse(screen, {
      name: "CountdownPlate", x: midX - 74, y: midY - 74, w: 148, h: 148,
      fill: gradR([stop(0, "#FFF3C4"), stop(0.6, "#D8B25A"), stop(1, "#7C5B1F")]),
      effects: [shadow("DROP_SHADOW", "#000000", 0.75, 0, 6, 14), shadow("INNER_SHADOW", "#000000", 0.35, 0, 2, 6)]
    });
    ring(screen, { name: "CountdownRing", x: midX - 82, y: midY - 82, w: 164, h: 164, stroke: solid("#F3DC9A", 0.9), strokeWeight: 2 });
    text(screen, String(S.countdown), { x: midX - 74, middleY: midY, width: 148, align: "CENTER", size: 88, font: FONT.cjkBold, fill: solid(THEME_A.plateInk), name: "CountdownNumber" });
  }

  const barX = M.side;
  const barW = M.keysW;
  const innerX = barX + 12;
  // 回放期间曲谱与现场演奏控件全部锁定；录音记录入口和回放屏控件保持可用。
  const locked = S.playbackLock === true;
  const scoreLoaded = S.scoreLoaded !== false;
  // 移除曲谱：未加载曲谱、现场录制和录音回放时都不可用。
  const removeDisabled = !scoreLoaded || S.recording === true || locked;
  // 没有曲谱时不存在曲谱跟弹模式，两个模式按钮置灰且不亮状态环。
  const modeDisabled = locked || !scoreLoaded;
  // 辅助功能只调整内部状态和运行时有效映射，不模拟电脑按键，也不改写自定义映射。
  const assist = S.assist || { transpose: false, sustain: "off", black: false };
  const assistAny = assist.transpose === true || assist.sustain !== "off" || assist.black === true;
  const leftOffset = clampOffset(LEFT_BASE, S.leftOffset);
  const rightOffset = clampOffset(RIGHT_BASE, S.rightOffset);
  const leftRange = handRangeText(LEFT_BASE, leftOffset);
  const rightRange = handRangeText(RIGHT_BASE, rightOffset);
  // 两只手的有效音区有交集时只提示，不自动纠正。目标仍按轨道分配或分割点决定由哪只手演奏。
  const overlap = LEFT_BASE + 11 + leftOffset >= RIGHT_BASE + rightOffset && RIGHT_BASE + 11 + rightOffset >= LEFT_BASE + leftOffset;

  // 控制横梁一：曲名、更换曲谱、传输、进度。四个按钮都是动作按钮，只有居中图标。
  woodPanel(holder, { name: "ControlBar1", x: barX, y: M.bar1Y, w: barW, h: BAR_H, tones: ["#94602E", "#7A4A22", "#5A3416"], lines: 40, bands: 2, seed: 33, radius: 6, effects: [shadow("DROP_SHADOW", "#000000", 0.6, 0, 6, 10), shadow("INNER_SHADOW", "#000000", 0.4, 0, 2, 5)] });
  // 铭牌让出 72px 给「移除曲谱」，按钮区总宽不变，进度条和时间的位置都不动。
  const PLATE_W = 178;
  nameplate(holder, { x: innerX, y: M.bar1Y + 10, w: PLATE_W, h: 56, title: S.plateTitle || "小步舞曲", subtitle: S.plateSubtitle || "内置示例 · MIDI · 2 轨", theme: THEME_A });
  const btnX = innerX + PLATE_W + 12;
  labeledButton(holder, { x: btnX, y: M.bar1Y + 8, label: "更换曲谱", icon: "score", theme: THEME_A, disabled: S.scoreDisabled });
  labeledButton(holder, { x: btnX + 72, y: M.bar1Y + 8, label: "移除曲谱", icon: "eject", theme: THEME_A, disabled: removeDisabled });
  // 停止态写「播放」，暂停态和播放中写「继续」。文案由状态给出，画面不写死。
  labeledButton(holder, { x: btnX + 144, y: M.bar1Y + 8, label: S.transport.playLabel || "继续", icon: "play", theme: THEME_A, primary: S.transport.playPrimary, disabled: S.transport.playDisabled });
  labeledButton(holder, { x: btnX + 216, y: M.bar1Y + 8, label: "暂停", icon: "pause", theme: THEME_A, disabled: S.transport.pauseDisabled });
  labeledButton(holder, { x: btnX + 288, y: M.bar1Y + 8, label: "重新开始", icon: "restart", theme: THEME_A, disabled: S.transport.restartDisabled });
  const timeX = barX + barW - 12 - 101;
  const railX = btnX + 360 + 24;
  const railW = timeX - 16 - railX;
  // 没有曲谱时不画进度和滑珠，时间归零。
  const progress = S.progress === undefined ? 0.32 : S.progress;
  const progressLocked = S.playbackLock === true;
  rect(holder, { name: progressLocked ? "ProgressRail-locked" : "ProgressRail", x: railX, y: M.bar1Y + 34, w: railW, h: 8, fill: gradV([stop(0, "#1A0E06"), stop(1, "#2E1A0C")]), radius: 4, effects: [shadow("INNER_SHADOW", "#000000", 0.9, 0, 2, 4)] });
  if (progress !== null) {
    const fillW = Math.round(railW * progress);
    rect(holder, {
      name: progressLocked ? "ProgressFill-locked" : "ProgressFill", x: railX, y: M.bar1Y + 34, w: fillW, h: 8,
      fill: progressLocked ? solid("#4A3A22") : gradV([stop(0, "#F3DC9A"), stop(1, "#B88E3A")]), radius: 4
    });
    ellipse(holder, {
      name: progressLocked ? "ProgressBead-locked" : "ProgressBead", x: railX + fillW - 12, y: M.bar1Y + 26, w: 24, h: 24,
      fill: progressLocked ? solid("#4A3A22") : gradR([stop(0, "#FFF3C4"), stop(0.6, "#D8B25A"), stop(1, "#7C5B1F")]),
      effects: progressLocked ? undefined : [shadow("DROP_SHADOW", "#000000", 0.7, 0, 3, 5)]
    });
  }
  silk(holder, S.timeText || "00:18 / 00:56", { x: timeX, y: M.bar1Y + 30, size: 13, font: FONT.mono, color: THEME_A.silk });
  // 回放期间曲谱进度保留但置灰，并在导轨下方写明已锁定，避免和录音回放进度混淆。
  if (progressLocked) {
    silk(holder, "曲谱控制已锁定", { x: railX, y: M.bar1Y + 52, size: 12, font: FONT.cjk, color: THEME_A.silk, name: "ProgressLocked" });
  }

  // 控制横梁二：自动演奏、自由跟弹、等待模式、区间练习，一条竖向分割线，录制、录音记录、辅助功能、按键映射。
  // 模式区与录制用分割线隔开；状态控件用居中环形背光；音区指示牌只显示内部状态，不承担调整操作。
  woodPanel(holder, { name: "ControlBar2", x: barX, y: M.bar2Y, w: barW, h: BAR_H, tones: ["#8A5528", "#72431E", "#54301A"], lines: 40, bands: 2, seed: 41, radius: 6, effects: [shadow("DROP_SHADOW", "#000000", 0.6, 0, 6, 10), shadow("INNER_SHADOW", "#000000", 0.4, 0, 2, 5)] });
  let cx = innerX;
  // 自动演奏：系统按曲谱原音高自动发声，用户可以同时按键加花。
  labeledButton(holder, { x: cx, y: M.bar2Y + 8, label: "自动演奏", icon: "autoPlay", state: true, on: S.mode === "auto", ledColor: THEME_A.ledOn, theme: THEME_A, disabled: modeDisabled });
  cx += 72;
  labeledButton(holder, { x: cx, y: M.bar2Y + 8, label: "自由跟弹", icon: "note", state: true, on: S.mode === "free", ledColor: THEME_A.ledOn, theme: THEME_A, disabled: modeDisabled });
  cx += 72;
  labeledButton(holder, { x: cx, y: M.bar2Y + 8, label: "等待模式", icon: "clock", state: true, on: S.mode === "wait", ledColor: THEME_A.ledOn, theme: THEME_A, disabled: modeDisabled });
  cx += 72;
  // 区间练习：点击打开起始与结束小节设置，确认后进入区间练习。
  labeledButton(holder, { x: cx, y: M.bar2Y + 8, label: "区间练习", icon: "rangeLoop", state: true, on: S.mode === "range", ledColor: THEME_A.ledOn, theme: THEME_A, disabled: modeDisabled });
  cx += 72;
  // 竖向分割线：把模式区和录制隔开。占位 40，左右各 19 加 2 像素线宽。
  rect(holder, { name: "Bar2Divider", x: cx + 19, y: M.bar2Y + 16, w: 2, h: 44, fill: gradV([stop(0, "#6E521C"), stop(0.5, "#F3DC9A"), stop(1, "#6E521C")]) });
  cx += 40;
  // 录制按钮固定 72 宽：计时写进标签，12 号字实测约 57 像素，放得下，不随计时加宽。
  labeledButton(holder, { x: cx, y: M.bar2Y + 8, w: 72, label: S.recordTimer ? "录制 " + S.recordTimer : "录制", icon: "record", state: true, on: S.recording, ledColor: "#FF4D4D", theme: THEME_A, disabled: S.recordDisabled === true });
  cx += 72;
  // 录音记录入口：打开保存、回放与导出管理面板。
  labeledButton(holder, { x: cx, y: M.bar2Y + 8, label: "录音记录", icon: "list", theme: THEME_A });
  cx += 72;
  // 辅助功能入口：统一管理自动升降调、延音模式、自动黑键和超范围自动代弹。
  labeledButton(holder, { x: cx, y: M.bar2Y + 8, label: "辅助功能", icon: "assist", state: true, on: assistAny, ledColor: THEME_A.ledOn, theme: THEME_A, disabled: locked });
  cx += 72;
  labeledButton(holder, { x: cx, y: M.bar2Y + 8, label: "按键映射", icon: "keyboard", theme: THEME_A, disabled: locked });
  cx += 72;
  // 音区指示牌统一右对齐到横梁末端，排在按键映射之后，不挤占其他控制按钮。
  const chipRightX = barX + barW - 12 - RANGE_CHIP_W;
  const chipLeftX = chipRightX - 8 - RANGE_CHIP_W;
  rangeChip(holder, { x: chipLeftX, y: M.bar2Y + 8, w: RANGE_CHIP_W, hand: "左手", range: leftRange, auto: S.leftAuto, overlap: overlap, color: THEME_A.handLeft, theme: THEME_A, disabled: locked });
  rangeChip(holder, { x: chipRightX, y: M.bar2Y + 8, w: RANGE_CHIP_W, hand: "右手", range: rightRange, auto: S.rightAuto, overlap: overlap, color: THEME_A.handRight, theme: THEME_A, disabled: locked });
  // 右侧提示放在按键映射和音区牌之间。按可用宽度先选完整文案，再选短文案，都放不下就不画，避免截断或越界。
  const hintX = cx + 24;
  const hintW = chipLeftX - 16 - hintX;
  const hintFull = S.hint || "";
  const hintShort = S.hintShort || S.hint || "";
  let hintText = "";
  if (hintFull && textWidth(hintFull, 13) <= hintW) hintText = hintFull;
  else if (hintShort && textWidth(hintShort, 13) <= hintW) hintText = hintShort;
  if (hintText) {
    silk(holder, hintText, { x: hintX, y: M.bar2Y + 30, size: 13, font: FONT.cjkMedium, color: THEME_A.silk, name: "BarHint" });
  }

  const keyMap = planKeyToMidi(SHOWN_PLAN, leftOffset, rightOffset);

  // 键盘：88 键始终完整显示，宽度随窗口宽度变化，宽高保持真实比例。
  rect(holder, { name: "KeybedShade", x: M.side, y: M.keysY - 4, w: M.keysW, h: M.keysH + 8, fill: solid("#0A0503"), radius: 0, effects: [shadow("INNER_SHADOW", "#000000", 0.9, 0, 6, 10)] });
  keyboard(holder, {
    x: M.side, y: M.keysY, w: M.keysW, h: M.keysH,
    whiteW: M.whiteW, whiteH: M.whiteH, blackW: M.blackW, blackH: M.blackH,
    keys: table.keys, theme: THEME_A, mapping: keyMap.table, keyOrder: keyMap.order, states: S.keyStates
  });
  // 键盘下方两条音区线：左手琥珀色，右手青色，各自覆盖当前有效音区。
  const leftLow = table.byMidi[LEFT_BASE + leftOffset];
  const leftHigh = table.byMidi[LEFT_BASE + 11 + leftOffset];
  const rightLow = table.byMidi[RIGHT_BASE + rightOffset];
  const rightHigh = table.byMidi[RIGHT_BASE + 11 + rightOffset];
  const lineY = M.keysY + M.whiteH + 8;
  // 重叠时右手线往下错开 5 像素，两条线都能看到，不会互相盖住。
  const rightLineY = overlap ? lineY + 5 : lineY;
  rect(holder, { name: "RangeLineLeft", x: M.side + leftLow.x, y: lineY, w: leftHigh.x + leftHigh.w - leftLow.x, h: 3, fill: gradH([stop(0, "#6E521C"), stop(0.5, THEME_A.handLeft), stop(1, "#6E521C")]) });
  rect(holder, { name: "RangeLineRight", x: M.side + rightLow.x, y: rightLineY, w: rightHigh.x + rightHigh.w - rightLow.x, h: 3, fill: gradH([stop(0, "#6E521C"), stop(0.5, THEME_A.handRight), stop(1, "#6E521C")]) });
  // 左右手说明固定在键盘两端，不跟着音区线移动，窄窗口下两段文字不会相撞。
  const rangeY = M.keysY + M.whiteH + 18;
  const overlapText = overlap ? " · 与右手重叠" : "";
  silk(holder, "左手 " + leftRange + " · Q 降八度 E 升八度 · " + (S.leftAuto ? "自动对齐" : "手动") + overlapText, { x: M.side, y: rangeY, size: 12, font: FONT.cjk, color: THEME_A.silk, name: "RangeTextLeft" });
  silk(holder, "右手 " + rightRange + " · , 降八度 . 升八度 · " + (S.rightAuto ? "自动对齐" : "手动"), { x: M.side + M.keysW - 320, y: rangeY, width: 320, align: "RIGHT", size: 12, font: FONT.cjk, color: THEME_A.silk, name: "RangeTextRight" });

  // 底部状态栏：外框沿用原木横梁，内容由共用的 assistStatusBar 画，主界面和所有面板一致。
  // 两项靠左紧挨排布，固定间距在 assistStatusBar 里，右侧空间自然留白。
  woodPanel(holder, { name: "AssistStatusBar", x: barX, y: M.statusY, w: barW, h: STATUS_H, tones: ["#6A3E1B", "#573115", "#3A1F0C"], lines: 26, bands: 1, seed: 55, radius: 8, effects: [shadow("INNER_SHADOW", "#000000", 0.6, 0, 3, 8)] });
  assistStatusBar(holder, {
    theme: THEME_A, x: barX + 28, y: M.statusY + 24,
    bar: { x: barX, y: M.statusY, w: barW, h: STATUS_H },
    items: statusBarItems(S),
    volumePercent: S.volumePercent === undefined ? VOLUME_DEFAULT_PERCENT : S.volumePercent
  });
  return holder;
}

// 音量控件细节画板：只画喇叭按钮、滑杆和百分比，三态各一行，导出时放大看声波弧和填充色块。
function buildVolumeDetailFrame(page, name) {
  const w = 300;
  const barH = 60;
  const labelH = 26;
  const pad = 16;
  const h = pad + 3 * (labelH + barH) + pad;
  const holder = box(page, { name: name, x: 0, y: 0, w: w, h: h, clip: true, fill: solid("#2A1608") });
  woodPanel(holder, { name: "BodyWood", x: 0, y: 0, w: w, h: h, tones: ["#5E3719", "#4B2A11", "#2E1709"], lines: Math.round(h / 3), bands: 6, seed: 3, radius: 0, effects: [] });
  const rows = [100, 0, 150];
  rows.forEach(function (percent, i) {
    const top = pad + i * (labelH + barH);
    const barY = top + labelH;
    silk(holder, percent + "% 状态", { x: 16, y: top, size: 13, font: FONT.cjkMedium, color: THEME_A.silk, name: "VolumeDetailTitle/" + percent });
    woodPanel(holder, { name: "AssistStatusBar/" + percent, x: 0, y: barY, w: w, h: barH, tones: ["#6A3E1B", "#573115", "#3A1F0C"], lines: 26, bands: 1, seed: 55, radius: 0, effects: [shadow("INNER_SHADOW", "#000000", 0.6, 0, 3, 8)] });
    statusVolumeSlot(holder, { theme: THEME_A, bar: { x: 0, y: barY, w: w, h: barH }, percent: percent });
  });
  return holder;
}

// 底栏音量三态对比画板：同一条底栏构建函数画三条横梁，音量分别是 100%、0%、150%。
// 三条横梁的灯行排布完全一样，只改音量，用来核对图标、滑珠位置和百分比固定宽度。
function buildVolumeStatesFrame(page, name) {
  const w = 1440;
  const headH = 56;
  const rowGap = 56;
  const h = headH + 3 * (STATUS_H + rowGap) + 24;
  const holder = box(page, { name: name, x: 0, y: 0, w: w, h: h, clip: true, fill: solid("#2A1608") });
  woodPanel(holder, { name: "BodyWood", x: 0, y: 0, w: w, h: h, tones: ["#5E3719", "#4B2A11", "#2E1709"], lines: Math.round(h / 3), bands: 6, seed: 3, radius: 0, effects: [] });
  const rows = [
    { title: "100% 正常：喇叭带两道声波，滑珠在三分之二处", percent: 100 },
    { title: "0% 静音：喇叭换成叉，滑珠停在最左，轨道略暗", percent: 0 },
    { title: "150% 最大：滑珠到最右，百分比仍占同一个固定宽度", percent: 150 }
  ];
  const barX = 44;
  const barW = w - 88;
  rows.forEach(function (row, i) {
    const top = headH + i * (STATUS_H + rowGap);
    silk(holder, row.title, { x: barX, y: top - 28, size: 14, font: FONT.cjkMedium, color: THEME_A.silk, name: "VolumeStateTitle/" + row.percent });
    woodPanel(holder, { name: "AssistStatusBar/" + row.percent, x: barX, y: top, w: barW, h: STATUS_H, tones: ["#6A3E1B", "#573115", "#3A1F0C"], lines: 26, bands: 1, seed: 55, radius: 8, effects: [shadow("INNER_SHADOW", "#000000", 0.6, 0, 3, 8)] });
    assistStatusBar(holder, {
      theme: THEME_A, x: barX + 28, y: top + 24,
      bar: { x: barX, y: top, w: barW, h: STATUS_H },
      items: statusBarItems(MAIN_STATES.free), volumePercent: row.percent
    });
  });
  return holder;
}
