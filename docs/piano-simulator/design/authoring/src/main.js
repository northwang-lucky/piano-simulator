// 方向一：写实木质钢琴。深胡桃木琴身、象牙白键、乌木黑键与黄铜控件。
// 主界面按窗口尺寸自适应：琴键宽度随窗口宽度变化，曲谱区吸收剩余高度，控制区和状态区高度固定。
// 双手使用独立音区：左手默认 C3–B3，右手默认 C4–B4，两只手各有自己的八度控制键。

const THEME_A = {
  whiteTones: ["#E2D9C6", "#F7F2E7", "#EDE5D5"],
  whiteLip: "#D2C7B0",
  blackTones: ["#3B332C", "#1C1815", "#13100E"],
  keyGap: "#140B06",
  labelOnWhite: "#5A5045",
  noteInk: "#3A332B",
  labelOnBlack: "#B8AFA2",
  labelOnTint: "#F2ECE0",
  target: "#F5A623",
  correct: "#46C98A",
  wrong: "#E5484D",
  auto: "#4FB3D9",
  handLeft: "#F5A623",
  handRight: "#4FB3D9",
  metalLight: "#E7C97F",
  metalMid: "#B88E3A",
  metalDark: "#6E521C",
  cap: ["#2B1D12", "#1A100A"],
  capActive: ["#4A341C", "#2C1E10"],
  knob: ["#3A2616", "#1E130B"],
  ringOff: "#6B563A",
  ledOn: "#FFB347",
  screenTop: "#14110E",
  screenBottom: "#090807",
  noteUp: "#D8B872",
  silk: "#F0D9A0",
  modeInk: "#F5A623",
  plateTones: ["#F0D692", "#D2A955", "#A97F33"],
  plateInk: "#180D03",
  silkMuted: "#9C8B76"
};

// 主界面当前展示的键位方案。方案已定为双手独立音区，切换只需改这里。
const SHOWN_PLAN_ID = "双手独立音区";

// 延音三模式：关闭、持续延音、曲谱延音。默认关闭。
const SUSTAIN_MODES = [
  { id: "off", label: "关闭" },
  { id: "hold", label: "持续延音" },
  { id: "score", label: "曲谱延音" }
];

// 音区指示牌宽度。两只手各一块，右对齐到控制横梁二末端，排在按键映射之后。
const RANGE_CHIP_W = 132;

// 等待模式的目标和弦与后续音符。目标都落在右手默认音区 C4–B4 内。
const WAIT_NOTES = [
  { midi: 60, ratio: 0.02, h: 12, state: "hit" },
  { midi: 64, ratio: 0, h: 40, state: "target" },
  { midi: 67, ratio: 0, h: 40, state: "target" },
  { midi: 57, ratio: 0.3, h: 40, state: "upcoming" },
  { midi: 62, ratio: 0.55, h: 40, state: "upcoming" },
  { midi: 55, ratio: 0.78, h: 30, state: "upcoming" }
];

const WRONG_NOTES = [
  { midi: 60, ratio: 0, h: 40, state: "target" },
  { midi: 64, ratio: 0, h: 40, state: "target" },
  { midi: 67, ratio: 0, h: 40, state: "target" },
  { midi: 62, ratio: 0.02, h: 12, state: "miss" },
  { midi: 57, ratio: 0.3, h: 40, state: "upcoming" },
  { midi: 55, ratio: 0.55, h: 40, state: "upcoming" }
];

// 主界面状态的公共默认值。每个状态只写与默认值不同的字段。
// leftOffset 与 rightOffset 的单位是半音，只改运行时有效映射，不改曲谱音高和自定义映射。
function mainState(o) {
  return Object.assign({
    mode: "free",
    scoreLoaded: true,
    plateTitle: undefined,
    plateSubtitle: undefined,
    progress: undefined,
    timeText: undefined,
    keyStates: {},
    notes: DEMO_NOTES,
    infoLine: "小步舞曲 · 第 3 小节 · 96 BPM",
    targetLine: null,
    modeLine: "自由跟弹",
    hint: "",
    hintShort: "",
    recording: false,
    recordTimer: null,
    recordDisabled: false,
    playbackLock: false,
    scoreDisabled: false,
    transport: { playPrimary: false, playDisabled: false, pauseDisabled: false, restartDisabled: false, playLabel: "继续" },
    card: null,
    hitLineColor: null,
    playback: null,
    countdown: null,
    countdownNote: null,
    leftOffset: 0,
    rightOffset: 0,
    leftAuto: false,
    rightAuto: false,
    assist: { transpose: false, sustain: "off", black: false, outOfScope: false },
    sustain: { mode: "off", active: false },
    manualPedal: false,
    sustainHeld: false,
    pedal: null
  }, o);
}

// 回放期间底部状态区显示录音事件里的踏板状态，辅助功能在回放期间不重新计算。
const PLAYBACK_PEDAL = [
  { label: "录音 手动踏板 已踩下", hint: "来自录音事件", on: true },
  { label: "录音 自动升降调 关闭", hint: "回放不重算", on: false },
  { label: "录音 延音模式 关闭", hint: "来自录音事件", on: false },
  { label: "录音 自动黑键 关闭", hint: "回放不重算", on: false },
  { label: "录音 超范围自动代弹", hint: "回放不重算", on: false },
  { label: "录音 延音保持中", on: true }
];

const PLAYBACK_LOCK_LINES = ["键盘和鼠标演奏已停用，曲谱与演奏控件已锁定", "停止回放后恢复"];

// 主界面各演奏状态。keyStates 是琴键状态，card 是屏幕提示条，transport 控制传输按钮。
const MAIN_STATES = {
  free: mainState({
    keyStates: { 69: "target", 67: "down" },
    targetLine: "目标 A4",
    hint: "自由跟弹：按提示演奏，曲谱不会等待",
    hintShort: "自由跟弹中"
  }),
  wait: mainState({
    mode: "wait",
    keyStates: { 60: "correct", 64: "target", 67: "target" },
    notes: WAIT_NOTES,
    targetLine: "目标 E4 G4",
    modeLine: "等待模式",
    hint: "等待模式：按对全部目标音，曲谱才前进",
    hintShort: "等待目标音",
    card: { title: "等待模式", lines: ["已按对 C4，还差 E4、G4", "按对全部目标音后曲谱才前进"], tone: "info" }
  }),
  wrong: mainState({
    mode: "wait",
    keyStates: { 60: "target", 64: "target", 67: "target", 62: "wrong" },
    notes: WRONG_NOTES,
    targetLine: "目标 C4 E4 G4",
    modeLine: "等待模式",
    hint: "等待模式：按错时曲谱不前进，请重按目标音",
    hintShort: "按错不前进",
    card: { title: "按错了 D4", lines: ["曲谱不会前进", "请按 C4、E4、G4"], tone: "warn" },
    hitLineColor: "#E5484D"
  }),
  record: mainState({
    keyStates: { 69: "target", 67: "down" },
    targetLine: "目标 A4",
    hint: "录制中：曲谱已锁定，录制期间不能更换或移除",
    hintShort: "录制中 · 曲谱锁定",
    recording: true,
    recordTimer: "00:12",
    scoreDisabled: true,
    card: { title: "录制中 00:12", lines: ["曲谱已锁定，录制期间不能更换或移除", "停止录制后命名并保存，导出在录音记录里"], tone: "record" }
  }),
  pause: mainState({
    keyStates: {},
    targetLine: "已暂停",
    hint: "已暂停：点「继续」恢复演奏",
    hintShort: "已暂停 · 点继续",
    transport: { playPrimary: true, playDisabled: false, pauseDisabled: true, restartDisabled: false },
    card: { title: "已暂停", lines: ["点「继续」恢复演奏", "重新开始会回到曲谱开头"], tone: "pause" }
  }),
  empty: mainState({
    mode: null,
    scoreLoaded: false,
    plateTitle: "未加载曲谱",
    plateSubtitle: "键盘仍可自由演奏",
    progress: null,
    timeText: "00:00 / 00:00",
    notes: [],
    infoLine: null,
    targetLine: null,
    modeLine: null,
    hint: "还没有曲谱：点「更换曲谱」导入文件或选内置示例",
    hintShort: "未加载曲谱",
    transport: { playPrimary: false, playDisabled: true, pauseDisabled: true, restartDisabled: true, playLabel: "播放" },
    card: {
      title: "还没有曲谱",
      lines: [
        "点「更换曲谱」导入 MIDI 或 MusicXML",
        "或者从内置示例里选一首开始",
        "没有曲谱时，跟弹模式和播放、暂停、重新开始不可用",
        "键盘演奏、左右手音区、录制和录音记录仍然可用"
      ],
      tone: "info"
    }
  }),
  playbackPlaying: mainState({
    playback: {
      name: "小步舞曲_20261229_223512", state: "playing", current: "00:12", total: "00:56",
      currentSec: 12, totalSec: 56, toggleIcon: "pause", toggleLabel: "暂停", stateLabel: "回放中"
    },
    keyStates: { 60: "down", 64: "down", 55: "down" },
    notes: [],
    infoLine: null, targetLine: null, modeLine: null,
    hint: "回放中：曲谱与演奏控件已锁定，停止回放后恢复",
    hintShort: "回放中 · 控件锁定",
    recordDisabled: true,
    playbackLock: true,
    scoreDisabled: true,
    transport: { playPrimary: false, playDisabled: true, pauseDisabled: true, restartDisabled: true },
    card: { title: "回放中", lines: ["录音：小步舞曲_20261229_223512"].concat(PLAYBACK_LOCK_LINES), tone: "info" },
    pedal: PLAYBACK_PEDAL
  }),
  playbackPaused: mainState({
    playback: {
      name: "小步舞曲_20261229_223512", state: "paused", current: "00:12", total: "00:56",
      currentSec: 12, totalSec: 56, toggleIcon: "play", toggleLabel: "续播", stateLabel: "已暂停"
    },
    keyStates: { 60: "down", 64: "down", 55: "down" },
    notes: [],
    infoLine: null, targetLine: null, modeLine: null,
    hint: "已暂停：曲谱与演奏控件已锁定，点「续播」继续",
    hintShort: "回放已暂停",
    recordDisabled: true,
    playbackLock: true,
    scoreDisabled: true,
    transport: { playPrimary: false, playDisabled: true, pauseDisabled: true, restartDisabled: true },
    card: {
      title: "已暂停",
      lines: ["录音：小步舞曲_20261229_223512", "停在 00:12，点「续播」继续，琴键和踏板保持当前状态"].concat(PLAYBACK_LOCK_LINES),
      tone: "info"
    },
    pedal: PLAYBACK_PEDAL
  }),
  playbackSeeking: mainState({
    playback: {
      name: "小步舞曲_20261229_223512", state: "seeking", current: "00:31", total: "00:56",
      currentSec: 31, totalSec: 56, toggleIcon: "pause", toggleLabel: "暂停", stateLabel: "定位中"
    },
    // 拖动中还没有应用目标位置的声音和画面，琴键与踏板保持拖动前的状态。
    keyStates: { 60: "down", 64: "down", 55: "down" },
    notes: [],
    infoLine: null, targetLine: null, modeLine: null,
    hint: "定位中：松开后重建 00:31 的音符与踏板状态",
    hintShort: "回放定位中",
    recordDisabled: true,
    playbackLock: true,
    scoreDisabled: true,
    transport: { playPrimary: false, playDisabled: true, pauseDisabled: true, restartDisabled: true },
    card: {
      title: "定位中",
      lines: ["录音：小步舞曲_20261229_223512", "松开后重建目标位置的音符与踏板状态"].concat(PLAYBACK_LOCK_LINES),
      tone: "info"
    },
    pedal: PLAYBACK_PEDAL
  }),
  blur: mainState({
    keyStates: {},
    targetLine: "已释放按键",
    hint: "窗口失去焦点：已释放全部按键和手动踏板",
    hintShort: "已释放按键",
    card: { title: "窗口失去焦点", lines: ["已释放全部按键和手动踏板", "回到窗口后继续演奏"], tone: "info" }
  }),

  // 延音：持续延音模式，开启后一直保持。
  sustainHold: mainState({
    keyStates: { 69: "target", 67: "down" },
    targetLine: "目标 A4",
    hint: "持续延音：开启后一直保持延音，直到切回关闭",
    hintShort: "延音 持续延音",
    assist: { transpose: false, sustain: "hold", black: false },
    sustain: { mode: "hold", active: true },
    sustainHeld: true,
    card: { title: "延音模式 持续延音", lines: ["开启后持续保持延音，直到切回关闭", "手动踏板与持续延音任一开启，延音都生效", "手动操作不会关闭延音模式"], tone: "info" }
  }),
  // 延音：曲谱延音模式，目标音符开始时踩下。
  sustainScore: mainState({
    keyStates: { 69: "target", 67: "down" },
    targetLine: "目标 A4",
    hint: "曲谱延音：目标音符开始时踩下，连续音符之间保持",
    hintShort: "延音 曲谱延音",
    assist: { transpose: false, sustain: "score", black: false },
    sustain: { mode: "score", active: true },
    sustainHeld: true,
    card: { title: "延音模式 曲谱延音", lines: ["目标音符开始时踩下，连续音符之间保持延音", "只按当前轨道或声部的音符时间判断，不分析和声", "手动操作不会关闭延音模式"], tone: "info" }
  }),
  // 延音：曲谱延音遇到达到一拍的停顿，延音释放。
  sustainScoreGap: mainState({
    keyStates: { 69: "target" },
    notes: [
      { midi: 69, ratio: 0, h: 40, state: "target" },
      { midi: 64, ratio: 0.62, h: 40, state: "upcoming" },
      { midi: 55, ratio: 0.86, h: 30, state: "upcoming" }
    ],
    infoLine: "小步舞曲 · 第 4 小节 · 96 BPM",
    targetLine: "目标 A4",
    hint: "曲谱延音：停顿达到一拍，延音已释放",
    hintShort: "延音 曲谱 · 已释放",
    assist: { transpose: false, sustain: "score", black: false },
    sustain: { mode: "score", active: false },
    card: { title: "曲谱延音 已释放", lines: ["曲谱出现达到一拍的间隔，延音已释放", "后续音符重新开始时再踩下", "等待模式里的实际等待时长不计入停顿"], tone: "info" }
  }),
  // 延音：曲谱延音模式下按住空格，手动踏板与曲谱延音叠加，延音模式不退出。
  sustainScoreManual: mainState({
    keyStates: { 69: "target", 67: "down" },
    targetLine: "目标 A4",
    hint: "按住空格：手动踏板与曲谱延音叠加，延音模式保持开启",
    hintShort: "手动叠加 曲谱延音",
    assist: { transpose: false, sustain: "score", black: false },
    sustain: { mode: "score", active: true },
    manualPedal: true,
    sustainHeld: true,
    card: { title: "手动踏板 叠加曲谱延音", lines: ["按住空格踩下手动踏板，曲谱延音仍然有效", "手动或自动任一有效，延音都保持开启", "手动空格不会关闭曲谱延音"], tone: "info" }
  }),
  // 延音：松开空格只释放手动踏板，曲谱延音继续按原规则执行。
  sustainScoreResume: mainState({
    keyStates: { 69: "target", 67: "down" },
    targetLine: "目标 A4",
    hint: "松开空格：只释放手动踏板，曲谱延音继续按原规则执行",
    hintShort: "松开空格 延音继续",
    assist: { transpose: false, sustain: "score", black: false },
    sustain: { mode: "score", active: true },
    sustainHeld: true,
    card: { title: "松开空格 曲谱延音继续", lines: ["松开空格只释放手动踏板", "曲谱延音继续按音符时间和停顿执行", "不需要重新开启延音模式"], tone: "info" }
  }),

  // 双手音区：按 Q 降低左手八度，右手音区不变。
  leftHandShift: mainState({
    keyStates: { 45: "down", 69: "target" },
    targetLine: "目标 A4",
    leftOffset: -12,
    hint: "按 Q 降低左手八度：左手 C2–B2，右手保持 C4–B4",
    hintShort: "左手 C2–B2",
    card: { title: "左手音区 C2–B2", lines: ["按 Q 降八度，只调整左手的运行时有效映射", "右手音区保持 C4–B4，不受影响", "手动调整不会关闭辅助开关"], tone: "info" }
  }),
  // 双手音区：按句号升高右手八度，左手音区不变。
  rightHandShift: mainState({
    keyStates: { 81: "target", 45: "down" },
    notes: [
      { midi: 81, ratio: 0, h: 40, state: "target" },
      { midi: 45, ratio: 0.02, h: 12, state: "hit" },
      { midi: 79, ratio: 0.2, h: 40, state: "upcoming" },
      { midi: 45, ratio: 0.38, h: 40, state: "upcoming" },
      { midi: 76, ratio: 0.56, h: 40, state: "upcoming" },
      { midi: 52, ratio: 0.72, h: 40, state: "upcoming" },
      { midi: 83, ratio: 0.86, h: 30, state: "upcoming" }
    ],
    infoLine: "小步舞曲 · 第 7 小节 · 96 BPM",
    targetLine: "目标 A5",
    leftOffset: -12,
    rightOffset: 12,
    hint: "按句号升高右手八度：右手 C5–B5，左手保持 C2–B2",
    hintShort: "右手 C5–B5",
    card: { title: "右手音区 C5–B5", lines: ["按句号升八度，只调整右手的运行时有效映射", "左手音区保持 C2–B2，不受影响", "两只手的调整互不影响"], tone: "info" }
  }),
  // 跨域和弦：C3 给左手，C6 给右手，不要求两只手共用同一音区。
  crossRangeChord: mainState({
    mode: "wait",
    keyStates: { 48: "target", 84: "target" },
    notes: [
      { midi: 48, ratio: 0, h: 40, state: "target" },
      { midi: 84, ratio: 0, h: 40, state: "target" },
      { midi: 52, ratio: 0.3, h: 40, state: "upcoming" },
      { midi: 79, ratio: 0.55, h: 40, state: "upcoming" },
      { midi: 55, ratio: 0.78, h: 30, state: "upcoming" }
    ],
    infoLine: "小步舞曲 · 第 12 小节 · 96 BPM",
    targetLine: "目标 C3 C6",
    modeLine: "等待模式",
    hint: "跨域和弦：C3 由左手承接，C6 由右手承接",
    hintShort: "跨域和弦 双手承接",
    leftAuto: true,
    rightAuto: true,
    rightOffset: 24,
    assist: { transpose: true, sustain: "off", black: false },
    card: { title: "跨域和弦 双手承接", lines: ["目标 C3 与 C6 由左右手分别承接", "左手保持 C3–B3，右手对齐到 C6–B6", "和弦按每个音的实际音高分手"], tone: "info" }
  }),

  // 音区重叠：左手升八度后与右手完全重叠，系统保留用户设置，不自动纠正。
  // 目标仍按轨道分配或分割点决定由哪只手演奏，按分配结果只触发一次。
  handOverlap: mainState({
    mode: "wait",
    keyStates: { 64: "target", 67: "target" },
    notes: [
      { midi: 64, ratio: 0, h: 40, state: "target" },
      { midi: 67, ratio: 0, h: 40, state: "target" },
      { midi: 60, ratio: 0.3, h: 40, state: "upcoming" },
      { midi: 72, ratio: 0.55, h: 40, state: "upcoming" },
      { midi: 57, ratio: 0.78, h: 30, state: "upcoming" }
    ],
    infoLine: "小步舞曲 · 第 9 小节 · 96 BPM",
    targetLine: "目标 E4 G4 · 由右手演奏",
    modeLine: "等待模式",
    leftOffset: 12,
    hint: "左右手音区重叠 C4–B4：保留当前设置，不自动纠正",
    hintShort: "音区重叠 C4–B4",
    card: {
      title: "左右手音区重叠 C4–B4",
      lines: ["保留当前设置，系统不自动纠正", "目标仍按轨道分配或分割点决定由哪只手演奏", "按分配结果只触发一次，不会重复发声"],
      tone: "info"
    }
  }),

  // 自动升降调：已开启，按曲谱目标音高调整运行时有效映射。
  autoTransposeOn: mainState({
    keyStates: { 72: "target", 48: "down" },
    notes: [
      { midi: 72, ratio: 0, h: 40, state: "target" },
      { midi: 48, ratio: 0.02, h: 12, state: "hit" },
      { midi: 74, ratio: 0.2, h: 40, state: "upcoming" },
      { midi: 50, ratio: 0.38, h: 40, state: "upcoming" },
      { midi: 76, ratio: 0.56, h: 40, state: "upcoming" },
      { midi: 55, ratio: 0.72, h: 40, state: "upcoming" },
      { midi: 79, ratio: 0.86, h: 30, state: "upcoming" }
    ],
    infoLine: "小步舞曲 · 第 7 小节 · 96 BPM",
    targetLine: "目标 C3 C5",
    hint: "自动升降调开启：按目标音高调整左右手有效映射",
    hintShort: "自动升降调 开启",
    leftAuto: true,
    rightAuto: true,
    rightOffset: 12,
    assist: { transpose: true, sustain: "off", black: false },
    card: { title: "自动升降调 已开启", lines: ["按曲谱目标音高调整运行时有效映射", "左手保持 C3–B3，右手对齐到 C5–B5", "不改写曲谱音高，也不改写自定义映射"], tone: "info" }
  }),
  // 自动升降调：未加载曲谱时不执行。
  autoTransposeNoScore: mainState({
    mode: null,
    scoreLoaded: false,
    plateTitle: "未加载曲谱",
    plateSubtitle: "键盘仍可自由演奏",
    progress: null,
    timeText: "00:00 / 00:00",
    notes: [],
    infoLine: null,
    targetLine: null,
    modeLine: null,
    hint: "未加载曲谱：自动升降调不执行，音区保持默认",
    hintShort: "自动升降调 未执行",
    transport: { playPrimary: false, playDisabled: true, pauseDisabled: true, restartDisabled: true },
    assist: { transpose: true, sustain: "off", black: false },
    card: { title: "自动升降调 未执行", lines: ["未加载曲谱，自动升降调不执行调整", "左右手音区保持 C3–B3 与 C4–B4", "加载曲谱后按目标音高重新计算"], tone: "info" }
  }),

  // 自动黑键：目标含黑键和白键，只等待剩余白键。
  autoBlackMixed: mainState({
    mode: "wait",
    keyStates: { 61: "auto", 64: "target", 67: "target" },
    notes: [
      { midi: 61, ratio: 0, h: 40, state: "auto" },
      { midi: 64, ratio: 0, h: 40, state: "target" },
      { midi: 67, ratio: 0, h: 40, state: "target" },
      { midi: 57, ratio: 0.3, h: 40, state: "upcoming" },
      { midi: 62, ratio: 0.55, h: 40, state: "upcoming" },
      { midi: 55, ratio: 0.78, h: 30, state: "upcoming" }
    ],
    targetLine: "目标 E4 G4 · C#4 由系统完成",
    modeLine: "等待模式",
    hint: "自动黑键：混合和弦只等待剩余白键",
    hintShort: "自动黑键 混合和弦",
    assist: { transpose: false, sustain: "off", black: true },
    card: { title: "自动黑键 混合和弦", lines: ["目标 C#4 由系统按曲谱时间自动发声", "只需按对 E4、G4 两个白键", "混合和弦只检查剩余白键"], tone: "info" }
  }),
  // 自动黑键：目标全部为黑键，系统完成后自动推进。
  autoBlackOnly: mainState({
    mode: "wait",
    keyStates: { 66: "auto", 68: "auto" },
    notes: [
      { midi: 66, ratio: 0, h: 40, state: "auto" },
      { midi: 68, ratio: 0, h: 40, state: "auto" },
      { midi: 64, ratio: 0.3, h: 40, state: "upcoming" },
      { midi: 57, ratio: 0.55, h: 40, state: "upcoming" },
      { midi: 62, ratio: 0.78, h: 30, state: "upcoming" }
    ],
    targetLine: "目标 F#4 G#4 · 全部由系统完成",
    modeLine: "等待模式",
    hint: "自动黑键：目标全部为黑键，系统完成后自动推进",
    hintShort: "自动黑键 纯黑键",
    assist: { transpose: false, sustain: "off", black: true },
    card: { title: "自动黑键 纯黑键目标", lines: ["目标全部为黑键，由系统按曲谱时间完成", "系统完成后曲谱自动推进", "用户不需要按任何琴键"], tone: "info" }
  }),
  // 自动黑键：非目标黑键仍可手动弹奏，按错规则不变。
  autoBlackManual: mainState({
    mode: "wait",
    keyStates: { 64: "target", 67: "target", 63: "wrong" },
    notes: [
      { midi: 64, ratio: 0, h: 40, state: "target" },
      { midi: 67, ratio: 0, h: 40, state: "target" },
      { midi: 63, ratio: 0.02, h: 12, state: "miss" },
      { midi: 57, ratio: 0.3, h: 40, state: "upcoming" },
      { midi: 62, ratio: 0.55, h: 40, state: "upcoming" }
    ],
    targetLine: "目标 E4 G4",
    modeLine: "等待模式",
    hint: "自动黑键：非目标黑键仍可手动弹奏，按错规则不变",
    hintShort: "非目标黑键 手动",
    assist: { transpose: false, sustain: "off", black: true },
    card: { title: "按错了 D#4", lines: ["非目标黑键仍可手动弹奏并正常发声", "等待模式按错规则不变，曲谱不前进", "自动黑键只接管曲谱目标中的黑键"], tone: "warn" },
    hitLineColor: "#E5484D"
  }),
  // 自动黑键：同一目标黑键只产生一次发声事件。
  autoBlackNoRepeat: mainState({
    mode: "wait",
    keyStates: { 66: "autoDown" },
    notes: [
      { midi: 66, ratio: 0, h: 40, state: "auto" },
      { midi: 66, ratio: 0.02, h: 12, state: "hit" },
      { midi: 64, ratio: 0.3, h: 40, state: "upcoming" },
      { midi: 57, ratio: 0.55, h: 40, state: "upcoming" },
      { midi: 62, ratio: 0.78, h: 30, state: "upcoming" }
    ],
    targetLine: "目标 F#4 · 已由系统完成",
    modeLine: "等待模式",
    hint: "自动黑键：同一目标黑键只产生一次发声事件",
    hintShort: "同一目标 不重复",
    assist: { transpose: false, sustain: "off", black: true },
    card: { title: "同一目标黑键 不重复触发", lines: ["系统已按曲谱时间完成 F#4", "用户再按 F#4 不产生第二次发声事件", "录制事件里只保留一次发声"], tone: "info" }
  }),
  // 自动黑键：未加载曲谱时不执行，所有琴键保持手动演奏。
  autoBlackNoScore: mainState({
    mode: null,
    scoreLoaded: false,
    plateTitle: "未加载曲谱",
    plateSubtitle: "键盘仍可自由演奏",
    progress: null,
    timeText: "00:00 / 00:00",
    keyStates: { 61: "down" },
    notes: [],
    infoLine: null,
    targetLine: null,
    modeLine: null,
    hint: "未加载曲谱：自动黑键不执行，所有琴键保持手动演奏",
    hintShort: "自动黑键 未执行",
    transport: { playPrimary: false, playDisabled: true, pauseDisabled: true, restartDisabled: true },
    assist: { transpose: false, sustain: "off", black: true },
    card: { title: "自动黑键 未执行", lines: ["未加载曲谱，自动黑键不执行", "所有琴键保持正常手动演奏", "加载曲谱后目标黑键才由系统接管"], tone: "info" }
  }),

  // 载入完成待播放：曲谱已载入但停在停止态，进度 0，当前目标是第 1 组，载入后不自动播放。
  loaded: mainState({
    keyStates: { 60: "target", 64: "target", 67: "target" },
    notes: [
      { midi: 60, ratio: 0, h: 40, state: "target" },
      { midi: 64, ratio: 0, h: 40, state: "target" },
      { midi: 67, ratio: 0, h: 40, state: "target" },
      { midi: 57, ratio: 0.3, h: 40, state: "upcoming" },
      { midi: 62, ratio: 0.55, h: 40, state: "upcoming" },
      { midi: 55, ratio: 0.78, h: 30, state: "upcoming" }
    ],
    infoLine: "小步舞曲 · 第 1 小节 · 96 BPM",
    targetLine: "目标 C4 E4 G4 · 第 1 组",
    modeLine: "自由跟弹",
    progress: 0,
    timeText: "00:00 / 00:56",
    hint: "曲谱已载入：点「播放」开始，载入完成后不会自动播放",
    hintShort: "已载入 · 点播放",
    transport: { playPrimary: true, playDisabled: false, pauseDisabled: true, restartDisabled: false, playLabel: "播放" },
    card: { title: "曲谱已载入", lines: ["进度 00:00，当前目标是第 1 组", "点「播放」开始，载入完成后不会自动播放"], tone: "info" }
  }),

  // 播放倒计时：从停止态点「播放」，屏幕中央先倒数 3、2、1。倒计时期间曲谱不推进。
  countdownPlay: mainState({
    countdown: 3,
    keyStates: { 60: "target", 64: "target", 67: "target" },
    notes: [
      { midi: 60, ratio: 0, h: 40, state: "target" },
      { midi: 64, ratio: 0, h: 40, state: "target" },
      { midi: 67, ratio: 0, h: 40, state: "target" },
      { midi: 57, ratio: 0.3, h: 40, state: "upcoming" },
      { midi: 62, ratio: 0.55, h: 40, state: "upcoming" },
      { midi: 55, ratio: 0.78, h: 30, state: "upcoming" }
    ],
    infoLine: "小步舞曲 · 第 1 小节 · 96 BPM",
    targetLine: "目标 C4 E4 G4 · 第 1 组",
    modeLine: "自由跟弹",
    progress: 0,
    timeText: "00:00 / 00:56",
    hint: "倒计时 3 秒：曲谱不推进，也不做目标判定",
    hintShort: "倒计时 3",
    transport: { playPrimary: false, playDisabled: true, pauseDisabled: false, restartDisabled: true, playLabel: "播放" }
  }),

  // 继续倒计时：从暂停态点「继续」，先倒数再从原进度恢复。
  countdownResume: mainState({
    countdown: 2,
    keyStates: {},
    notes: [
      { midi: 69, ratio: 0, h: 40, state: "target" },
      { midi: 64, ratio: 0.62, h: 40, state: "upcoming" },
      { midi: 55, ratio: 0.86, h: 30, state: "upcoming" }
    ],
    infoLine: "小步舞曲 · 第 3 小节 · 96 BPM",
    targetLine: "已暂停 · 00:18",
    modeLine: "自由跟弹",
    progress: 0.32,
    timeText: "00:18 / 00:56",
    hint: "倒计时 3 秒：结束后从原进度继续",
    hintShort: "倒计时 2",
    transport: { playPrimary: false, playDisabled: true, pauseDisabled: false, restartDisabled: true, playLabel: "继续" }
  }),

  // 重新开始倒计时：播放中点「重新开始」，回到开头并先倒数。
  countdownRestart: mainState({
    mode: "auto",
    countdown: 1,
    keyStates: { 60: "auto", 64: "auto", 67: "auto" },
    notes: [
      { midi: 60, ratio: 0, h: 40, state: "auto" },
      { midi: 64, ratio: 0, h: 40, state: "auto" },
      { midi: 67, ratio: 0, h: 40, state: "auto" },
      { midi: 72, ratio: 0.02, h: 12, state: "hit" },
      { midi: 57, ratio: 0.3, h: 40, state: "auto" },
      { midi: 62, ratio: 0.55, h: 40, state: "auto" },
      { midi: 55, ratio: 0.78, h: 30, state: "auto" }
    ],
    infoLine: "小步舞曲 · 第 1 小节 · 96 BPM",
    targetLine: "目标 C4 E4 G4 · 由系统自动演奏",
    modeLine: "自动演奏",
    progress: 0,
    timeText: "00:00 / 00:56",
    hint: "倒计时 3 秒：结束后从曲谱开头重新开始",
    hintShort: "倒计时 1",
    transport: { playPrimary: false, playDisabled: true, pauseDisabled: false, restartDisabled: true, playLabel: "继续" }
  }),

  // 自动演奏：系统按曲谱原音高和曲谱时间自动发声并高亮琴键，用户可以同时按键加花。
  autoPlay: mainState({
    mode: "auto",
    keyStates: { 60: "auto", 64: "auto", 67: "auto", 72: "down" },
    notes: [
      { midi: 60, ratio: 0, h: 40, state: "auto" },
      { midi: 64, ratio: 0, h: 40, state: "auto" },
      { midi: 67, ratio: 0, h: 40, state: "auto" },
      { midi: 72, ratio: 0.02, h: 12, state: "hit" },
      { midi: 57, ratio: 0.3, h: 40, state: "auto" },
      { midi: 62, ratio: 0.55, h: 40, state: "auto" },
      { midi: 55, ratio: 0.78, h: 30, state: "auto" }
    ],
    infoLine: "小步舞曲 · 第 3 小节 · 96 BPM",
    targetLine: "目标 C4 E4 G4 · 由系统自动演奏",
    modeLine: "自动演奏",
    hint: "自动演奏：系统按曲谱原音高自动发声，你可以随时加花",
    hintShort: "自动演奏中",
    card: {
      title: "自动演奏",
      lines: ["系统按曲谱原音高和曲谱时间自动发声并高亮琴键", "音高不受左右手 12 键范围限制", "你可以同时按键加花，不影响曲谱进度和自动调度"],
      tone: "info"
    }
  }),

  // 区间练习：以等待模式为基础，只判定所选小节区间内的目标组。
  rangePractice: mainState({
    mode: "range",
    keyStates: { 60: "correct", 64: "target", 67: "target" },
    notes: WAIT_NOTES,
    infoLine: "小步舞曲 · 第 1 小节 · 96 BPM",
    targetLine: "目标 E4 G4 · 区间第 1–4 小节",
    modeLine: "区间练习",
    progress: 0.05,
    timeText: "00:03 / 00:56",
    hint: "区间练习：只判定第 1–4 小节的目标组，弹完回到第 1 小节",
    hintShort: "区间练习 1–4 小节",
    card: {
      title: "区间练习 第 1–4 小节",
      lines: ["只有弹对当前目标组全部用户目标音才推进", "按错正常发声，但不前进", "弹完区间最后一组自动回到起始小节，轮与轮之间不倒计时"],
      tone: "info"
    }
  }),

  // 区间练习回到起点：上一轮弹完区间最后一组，自动回到起始小节的目标起点。
  rangeLoop: mainState({
    mode: "range",
    keyStates: { 60: "target", 64: "target", 67: "target" },
    notes: [
      { midi: 60, ratio: 0, h: 40, state: "target" },
      { midi: 64, ratio: 0, h: 40, state: "target" },
      { midi: 67, ratio: 0, h: 40, state: "target" },
      { midi: 57, ratio: 0.3, h: 40, state: "upcoming" },
      { midi: 62, ratio: 0.55, h: 40, state: "upcoming" },
      { midi: 55, ratio: 0.78, h: 30, state: "upcoming" }
    ],
    infoLine: "小步舞曲 · 第 1 小节 · 96 BPM · 第 2 轮",
    targetLine: "目标 C4 E4 G4 · 回到区间起点",
    modeLine: "区间练习",
    progress: 0.05,
    timeText: "00:03 / 00:56",
    hint: "区间练习：已回到第 1 小节，继续等待下一轮弹奏",
    hintShort: "回到区间起点",
    card: {
      title: "已回到第 1 小节 · 第 2 轮",
      lines: ["上一轮弹完区间最后一组", "自动回到起始小节的目标起点，继续等待弹奏", "循环不触发 3 秒倒计时"],
      tone: "info"
    }
  }),

  // 辅助功能弹窗「全部开启」画板的背景主界面，只用于面板底图，不单独出画板。
  assistAllOn: mainState({
    keyStates: { 69: "target", 67: "down" },
    targetLine: "目标 A4",
    hint: "辅助功能已全部开启：自动升降调、持续延音、自动黑键、超范围自动代弹",
    hintShort: "辅助功能 全部开启",
    leftAuto: true,
    rightAuto: true,
    assist: { transpose: true, sustain: "hold", black: true, outOfScope: true },
    sustain: { mode: "hold", active: true },
    sustainHeld: true
  })
};
