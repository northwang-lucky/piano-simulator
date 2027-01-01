// 入口：构建 r17 完整设计稿的全部画板，删除种子页，返回画板 id。

const page = figma.createPage();
page.name = "方向一 写实木质";

// 主界面四种窗口尺寸，保持自由跟弹状态。
const MAIN_WINDOWS = [
  { name: "A-01-1440x900 主界面", w: 1440, h: 900 },
  { name: "A-01-1280x720 主界面", w: 1280, h: 720 },
  { name: "A-01-1024x720 主界面", w: 1024, h: 720 },
  { name: "A-01-1920x1080 主界面", w: 1920, h: 1080 }
];

// 演奏状态变体，只出 1440×900。
const PLAY_STATES = [
  { name: "A-02-等待模式", state: "wait" },
  { name: "A-03-按错反馈", state: "wrong" },
  { name: "A-04-录制中", state: "record" },
  { name: "A-05-暂停", state: "pause" },
  { name: "A-12-空状态", state: "empty" },
  { name: "A-15-窗口失去焦点", state: "blur" },
  { name: "A-18-回放中", state: "playbackPlaying" },
  { name: "A-19-回放已暂停", state: "playbackPaused" },
  { name: "A-20-回放拖动定位", state: "playbackSeeking" },
  { name: "A-39-延音模式持续延音", state: "sustainHold" },
  { name: "A-40-延音模式曲谱延音", state: "sustainScore" },
  { name: "A-41-曲谱延音停顿释放", state: "sustainScoreGap" },
  { name: "A-42-手动踏板叠加曲谱延音", state: "sustainScoreManual" },
  { name: "A-43-松开空格后曲谱延音继续", state: "sustainScoreResume" },
  { name: "A-44-左手音区独立调整", state: "leftHandShift" },
  { name: "A-45-右手音区独立调整", state: "rightHandShift" },
  { name: "A-46-跨域和弦双手承接", state: "crossRangeChord" },
  { name: "A-47-自动升降调已开启", state: "autoTransposeOn" },
  { name: "A-48-自动升降调未加载曲谱不执行", state: "autoTransposeNoScore" },
  { name: "A-49-自动黑键混合和弦", state: "autoBlackMixed" },
  { name: "A-50-自动黑键纯黑键目标", state: "autoBlackOnly" },
  { name: "A-51-自动黑键非目标黑键手动", state: "autoBlackManual" },
  { name: "A-52-自动黑键同一目标不重复", state: "autoBlackNoRepeat" },
  { name: "A-53-自动黑键未加载曲谱不执行", state: "autoBlackNoScore" },
  { name: "A-57-音区重叠", state: "handOverlap" },
  { name: "A-59-载入完成待播放", state: "loaded" },
  { name: "A-60-播放倒计时", state: "countdownPlay" },
  { name: "A-61-继续倒计时", state: "countdownResume" },
  { name: "A-62-重新开始倒计时", state: "countdownRestart" },
  { name: "A-63-自动演奏中", state: "autoPlay" },
  { name: "A-64-区间练习中", state: "rangePractice" },
  { name: "A-65-区间练习回到起点", state: "rangeLoop" }
];

// 复杂面板，额外提供 1024×720 预览。
const PANELS = [
  { name: "A-06-自定义映射", build: buildMappingPanel, small: true },
  { name: "A-07-按键捕获与冲突", build: buildCapturePanel, small: true },
  { name: "A-08-曲谱导入", build: buildImportPanel, small: true },
  { name: "A-09-轨道与声部选择", build: buildTrackPanel, small: true },
  { name: "A-54-单轨分割点设置", build: buildSplitPanel, small: true },
  { name: "A-10-录制完成与命名", build: buildRecordDonePanel, small: true, variant: "save" },
  { name: "A-11-空白录音", build: buildEmptyRecordPanel, small: false },
  { name: "A-13-曲谱解析失败", build: buildParseFailPanel, small: false },
  { name: "A-22-录音记录列表", build: buildLibraryPanel, small: true, variant: "list" },
  { name: "A-23-录音列表为空", build: buildLibraryPanel, small: true, variant: "empty" },
  { name: "A-24-重命名录音", build: buildRenamePanel, small: true, variant: "rename" },
  { name: "A-25-删除录音确认", build: buildDeletePanel, small: true, variant: "delete" },
  { name: "A-26-保存被阻止", build: buildRecordDonePanel, small: true, variant: "capacity" },
  { name: "A-27-持久化风险提示", build: buildRecordDonePanel, small: true, variant: "persist" },
  { name: "A-28-录音不可用", build: buildLibraryPanel, small: true, variant: "unavailable" },
  { name: "A-29-列表录制中不可回放", build: buildLibraryPanel, small: true, variant: "busyRecording" },
  { name: "A-30-列表曲谱未归零不可回放", build: buildLibraryPanel, small: true, variant: "busyScore" },
  { name: "A-31-列表回放未停止不可回放", build: buildLibraryPanel, small: true, variant: "busyPlayback" },
  { name: "A-32-移除曲谱确认", build: buildRemoveScorePanel, small: true, variant: "removeScore" },
  { name: "A-33-导出下拉展开", build: buildLibraryPanel, small: true, variant: "exportOpen" },
  { name: "A-34-导出下拉向上展开", build: buildLibraryPanel, small: true, variant: "exportUp" },
  { name: "A-55-辅助模式配置", build: buildAssistPanel, small: true, variant: "default" },
  { name: "A-56-辅助模式全部开启", build: buildAssistPanel, small: false, variant: "allOn" },
  { name: "A-58-辅助模式延音下拉展开", build: buildAssistPanel, small: false, variant: "sustainOpen" },
  { name: "A-66-区间练习设置", build: buildRangePanel, small: true, variant: "default" },
  { name: "A-67-区间练习范围非法", build: buildRangePanel, small: false, variant: "invalid" }
];

// 列表面板的背景主界面状态取列表变体自己的设定；辅助模式全部开启用对应的底图；其余面板用自由跟弹。
function panelState(variant) {
  if (variant === "allOn") return "assistAllOn";
  return (variant && LIBRARY_BG[variant]) || "free";
}

const FRAME_STATES = [];
// 画板先全部建好，再交给画布布局统一摆位，这样分区和引导线能一次算出来。
const FRAMES = {};

// 每个画板记录窗口布局数值，外框对齐检查据此核对左右边界。
function layoutInfo(w, h) {
  const L = layoutFor(w, h);
  return { side: L.side, keysW: L.keysW };
}

for (const item of MAIN_WINDOWS) {
  FRAMES[item.name] = buildMain(page, item.name, item.w, item.h, "free");
  FRAME_STATES.push({ name: item.name, state: "free", kind: "main", variant: null, layout: layoutInfo(item.w, item.h) });
}

for (const item of PLAY_STATES) {
  FRAMES[item.name] = buildMain(page, item.name, 1440, 900, item.state);
  FRAME_STATES.push({ name: item.name, state: item.state, kind: "main", variant: null, layout: layoutInfo(1440, 900) });
}

for (const item of PANELS) {
  FRAMES[item.name] = item.build(page, item.name, 1440, 900, item.variant);
  FRAME_STATES.push({ name: item.name, state: panelState(item.variant), kind: "panel", variant: item.variant || null, layout: layoutInfo(1440, 900) });
  if (item.small) {
    FRAMES[item.name + "-1024"] = item.build(page, item.name + "-1024", 1024, 720, item.variant);
    FRAME_STATES.push({ name: item.name + "-1024", state: panelState(item.variant), kind: "panel", variant: item.variant || null, layout: layoutInfo(1024, 720) });
  }
}

FRAMES["A-14-浏览器音频能力不足"] = buildAudioBlocked(page, "A-14-浏览器音频能力不足", 1440, 900);
FRAMES["A-16-窗口过小提示"] = buildWindowHint(page, "A-16-窗口过小提示", 800, 600);
FRAMES["A-17-默认键位"] = buildMappingBoard(page, "A-17-默认键位", MAPPING_PLANS[0]);

// 画布组织：按分区摆位，并画出分区标题、小组标题、画面标注、条件节点和引导线。
const CANVAS_RESULT = buildCanvas(page, FRAMES);

// 底栏音量三态对比画板不参与分区流程，放在画布下方独立区域。
const volumeCompare = buildVolumeStatesFrame(page, "A-70-底栏音量三态对比");
const canvasBottom = CANVAS_RESULT.parts.reduce(function (m, p) { return Math.max(m, p.bottom); }, 0);
volumeCompare.x = 0;
volumeCompare.y = canvasBottom + 600;

// 音量控件细节画板同样不进分区流程，放在三态对比画板下方。
const volumeDetail = buildVolumeDetailFrame(page, "A-71-音量控件细节");
volumeDetail.x = 0;
volumeDetail.y = volumeCompare.y + volumeCompare.height + 400;

const CREATED = [];
for (const p of figma.root.children) {
  for (const child of p.children) {
    if (child.type === "FRAME" && child.name.indexOf("A-") === 0) {
      CREATED.push({ name: child.name, id: child.id });
    }
  }
}
for (const child of figma.root.children.slice()) {
  if (child.name === "seed") child.remove();
}
// 状态快照和画板对应关系交给后续核对，画面与状态数据互相印证。
const STATE_SNAPSHOT = {};
Object.keys(MAIN_STATES).forEach((name) => {
  const s = MAIN_STATES[name];
  const leftOffset = clampOffset(LEFT_BASE, s.leftOffset);
  const rightOffset = clampOffset(RIGHT_BASE, s.rightOffset);
  STATE_SNAPSHOT[name] = {
    mode: s.mode,
    recording: s.recording,
    recordDisabled: s.recordDisabled === true,
    playbackLock: s.playbackLock === true,
    keyStates: s.keyStates,
    statusItems: statusBarItems(s),
    scoreDisabled: s.scoreDisabled,
    scoreLoaded: s.scoreLoaded !== false,
    removeDisabled: s.scoreLoaded === false || s.recording === true || s.playbackLock === true,
    modeDisabled: s.playbackLock === true || s.scoreLoaded === false,
    leftOffset: leftOffset,
    rightOffset: rightOffset,
    leftRange: handRangeText(LEFT_BASE, leftOffset),
    rightRange: handRangeText(RIGHT_BASE, rightOffset),
    leftAuto: s.leftAuto === true,
    rightAuto: s.rightAuto === true,
    assist: s.assist,
    sustain: s.sustain,
    manualPedal: s.manualPedal === true,
    sustainHeld: s.sustainHeld === true,
    hint: s.hint,
    hintShort: s.hintShort || s.hint,
    playDisabled: s.transport.playDisabled,
    pauseDisabled: s.transport.pauseDisabled,
    restartDisabled: s.transport.restartDisabled,
    playback: s.playback ? {
      name: s.playback.name, state: s.playback.state, current: s.playback.current, total: s.playback.total,
      currentSec: s.playback.currentSec, totalSec: s.playback.totalSec,
      toggleIcon: s.playback.toggleIcon, toggleLabel: s.playback.toggleLabel, stateLabel: s.playback.stateLabel
    } : null
  };
});
const SHOWN_PLAN = MAPPING_PLANS.find((p) => p.id === SHOWN_PLAN_ID);
return JSON.stringify({
  frames: CREATED,
  flow: CANVAS_RESULT,
  mainStates: STATE_SNAPSHOT,
  frameStates: FRAME_STATES,
  plan: { id: SHOWN_PLAN.id, left: SHOWN_PLAN.left, right: SHOWN_PLAN.right, leftBase: LEFT_BASE, rightBase: RIGHT_BASE },
  controlKeys: CONTROL_KEYS,
  handRanges: { left: handRangeText(LEFT_BASE, 0), right: handRangeText(RIGHT_BASE, 0) },
  handOffsets: {
    left: { min: clampOffset(LEFT_BASE, -999), max: clampOffset(LEFT_BASE, 999) },
    right: { min: clampOffset(RIGHT_BASE, -999), max: clampOffset(RIGHT_BASE, 999) }
  },
  assistPanel: ASSIST_PANEL,
  assistRows: ASSIST_ROWS,
  overlap: {
    example: {
      left: handRangeText(LEFT_BASE, 12),
      right: handRangeText(RIGHT_BASE, 0),
      overlap: handRangeText(RIGHT_BASE, 0)
    },
    rule: "音区重叠时保留用户设置，不自动纠正；目标仍按轨道分配或分割点决定由哪只手演奏，并按分配结果只触发一次",
    frames: ["A-57-音区重叠"]
  },
  splitPanel: SPLIT_PANEL,
  splitDefault: SPLIT_DEFAULT,
  splitStep: { unit: "白键", buttons: ["向左移动一个白键", "向右移动一个白键"], range: "C2–C6" },
  assignOptions: ASSIGN_OPTIONS,
  removeScore: {
    title: REMOVE_SCORE.title, scoreName: REMOVE_SCORE.scoreName,
    confirmLabel: REMOVE_SCORE.confirmLabel, panel: REMOVE_SCORE_PANEL
  },
  naming: { max: NAME_MAX, suffixLen: NAME_SUFFIX_LEN, prefixMax: NAME_PREFIX_MAX, fallback: NAME_FALLBACK, free: NAME_FREE, samples: DEFAULT_NAME_SAMPLES },
  save: { context: SAVE_CONTEXT, defaultName: SAVE_DEFAULT_NAME },
  exportMenu: {
    options: EXPORT_OPTIONS, w: EXPORT_MENU.w, h: EXPORT_MENU_H,
    pad: EXPORT_MENU.pad, gap: EXPORT_MENU.gap, optionH: EXPORT_MENU.optionH
  },
  sustainModes: SUSTAIN_MODES,
  library: {
    rows: RECORD_SAMPLES, unavailableRow: UNAVAILABLE_ROW,
    variants: LIBRARY_VARIANTS,
    rowActions: ROW_ACTIONS,
    rowSpec: { w: ROW_W, h: ROW_H, btnH: ROW_BTN_H, gap: ROW_BTN_GAP, padRight: ROW_PAD_RIGHT },
    usage: LIBRARY_USAGE, usageFull: LIBRARY_USAGE_FULL, usageEmpty: LIBRARY_USAGE_EMPTY,
    capacityText: usageText(LIBRARY_USAGE), capacityTextFull: usageText(LIBRARY_USAGE_FULL), capacityTextEmpty: usageText(LIBRARY_USAGE_EMPTY),
    page: LIBRARY_PAGE
  }
});
