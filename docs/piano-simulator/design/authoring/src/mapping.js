// 默认键位画板：双手独立音区方案，标明 24 个音符键、左右手独立音区、黑键位置和 5 个保留控制键。
// 左手覆盖 C3–B3，右手覆盖 C4–B4，两只手各有自己的八度控制键，互不影响。

// 电脑键盘四行示意。offset 是该行第一个键相对数字行第一个键的左边缘错位，单位为键距。
// 采用标准 ANSI 错位：Q 行 1.5、A 行 1.75、Z 行 2.25。这样数字行的黑键正好落在 Q 行两个白键之间。
const KEYBOARD_ROWS = [
  { keys: ["`", "1", "2", "3", "4", "5", "6", "7", "8", "9", "0", "-", "="], offset: 0 },
  { keys: ["Q", "W", "E", "R", "T", "Y", "U", "I", "O", "P", "[", "]", "\\"], offset: 1.5 },
  { keys: ["A", "S", "D", "F", "G", "H", "J", "K", "L", ";", "'"], offset: 1.75 },
  { keys: ["Z", "X", "C", "V", "B", "N", "M", ",", ".", "/"], offset: 2.25 }
];
const BOARD_X = 72;
const BOARD_Y = 150;
const KEY_PITCH = 78;
const KEY_SIZE = 72;

// 左手默认音区 C3–B3：Z 行白键，A 行黑键。
const LEFT_HAND = { Z: "C3", S: "C#3", X: "D3", D: "D#3", C: "E3", V: "F3", G: "F#3", B: "G3", H: "G#3", N: "A3", J: "A#3", M: "B3" };

// 双手独立音区方案。旧候选保留在 r6 历史稿里，不进入最终实现基线。
const MAPPING_PLANS = [
  {
    id: "双手独立音区",
    title: "默认键位 双手独立音区方案",
    subtitle: "左手在键盘左下：Z 行白键、A 行黑键，默认 C3–B3。右手在键盘右上：Q 行右段白键、数字行右段黑键，默认 C4–B4。",
    left: LEFT_HAND,
    right: { Y: "C4", "7": "C#4", U: "D4", "8": "D#4", I: "E4", O: "F4", "0": "F#4", P: "G4", "-": "G#4", "[": "A4", "=": "A#4", "]": "B4" },
    compare: [
      { label: "手指跨度", text: "左手白键 Z 到 M 连续 7 键，约 114 毫米；右手白键 Y 到右方括号连续 7 键，约 114 毫米。两手各跨一个八度。" },
      { label: "双手是否重叠", text: "两手区域上下相邻。左手在 Z 行与 A 行，右手在数字行与 Q 行，水平方向有交叠，但不在同一行。" },
      { label: "学习成本", text: "中等。右手起始键 Y 不在行首，需要记住位置；黑键落在数字行右段。" },
      { label: "键位冲突", text: "低。Q、E、逗号、句号和空格是保留控制键，不参与音符映射；右手用到左右方括号、减号和等号。" }
    ]
  }
];

// 保留控制键。恢复默认映射时一并恢复，冲突检查会阻止音符键占用它们。
// 左手八度用 Q 和 E，右手八度用逗号和句号，空格只用于手动踏板。
const CONTROL_KEYS = [
  { key: " ", glyph: "空格", label: "手动踏板", hint: "按住踩下，松开释放" },
  { key: "Q", glyph: "Q", label: "左手降八度", hint: "每按一次降一个八度" },
  { key: "E", glyph: "E", label: "左手升八度", hint: "每按一次升一个八度" },
  { key: ",", glyph: ",", label: "右手降八度", hint: "每按一次降一个八度" },
  { key: ".", glyph: ".", label: "右手升八度", hint: "每按一次升一个八度" }
];

const CONTROL_KEY_SET = CONTROL_KEYS.map((c) => c.key);

// 音名转 midi 编号。主界面琴键按 midi 定位，键位表按音名书写，两者靠这里换算。
const NOTE_INDEX = { C: 0, "C#": 1, D: 2, "D#": 3, E: 4, F: 5, "F#": 6, G: 7, "G#": 8, A: 9, "A#": 10, B: 11 };

function noteToMidi(name) {
  return 12 * (Number(name.slice(-1)) + 1) + NOTE_INDEX[name.slice(0, -1)];
}

// 两只手默认音区的最低音 midi 编号。左手 C3 是 48，右手 C4 是 60。
const LEFT_BASE = noteToMidi("C3");
const RIGHT_BASE = noteToMidi("C4");

// midi 编号转音名。
function midiName(midi) {
  return NOTE_NAMES[midi % 12] + (Math.floor(midi / 12) - 1);
}

// 一只手在给定半音偏移下的有效音区文字，例如「C3–B3」。
function handRangeText(base, offset) {
  const o = offset || 0;
  return midiName(base + o) + "–" + midiName(base + 11 + o);
}

// 一只手偏移的可用范围。超出 88 键的偏移不执行，保持当前区间。
function clampOffset(base, offset) {
  const lo = 21 - base;
  const hi = 108 - (base + 11);
  return Math.max(lo, Math.min(hi, offset || 0));
}

// 把方案的键位表转成「键 → midi」，供主界面琴键标注使用。
// leftOffset 与 rightOffset 的单位是半音。手动八度和自动升降调都只改这两个运行时偏移，
// 不改方案本身，也不改写用户保存的自定义映射。
function planKeyToMidi(plan, leftOffset, rightOffset) {
  const lo = leftOffset || 0;
  const ro = rightOffset || 0;
  const table = {};
  const order = [];
  for (const key of Object.keys(plan.left)) {
    table[key] = noteToMidi(plan.left[key]) + lo;
    order.push(key);
  }
  for (const key of Object.keys(plan.right)) {
    table[key] = noteToMidi(plan.right[key]) + ro;
    order.push(key);
  }
  // order 固定为「先左手键后右手键」。两只手音区重叠时同一音高会有两个键，
  // 琴键标签按这个顺序取第一个，避免数字键在对象遍历里抢到前面导致标签忽左忽右。
  return { table: table, order: order };
}

// 键位在示意图上的位置。
function keyRect(key) {
  for (let r = 0; r < KEYBOARD_ROWS.length; r++) {
    const idx = KEYBOARD_ROWS[r].keys.indexOf(key);
    if (idx >= 0) {
      return { x: BOARD_X + Math.round(KEYBOARD_ROWS[r].offset * KEY_PITCH) + idx * KEY_PITCH, y: BOARD_Y + r * KEY_PITCH };
    }
  }
  return null;
}

// 一只手所有键位的包围盒，用来画区域底板。
function regionRect(mapping) {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const key of Object.keys(mapping)) {
    const r = keyRect(key);
    minX = Math.min(minX, r.x);
    minY = Math.min(minY, r.y);
    maxX = Math.max(maxX, r.x + KEY_SIZE);
    maxY = Math.max(maxY, r.y + KEY_SIZE);
  }
  return { x: minX - 8, y: minY - 8, w: maxX - minX + 16, h: maxY - minY + 16 };
}

function buildMappingBoard(page, name, plan) {
  const holder = box(page, { name: name, x: 0, y: 0, w: W, h: H, clip: true, fill: solid("#2A1608") });
  woodPanel(holder, { name: "BoardWood", x: 0, y: 0, w: W, h: H, tones: ["#55311A", "#432512", "#2A1609"], lines: 260, bands: 5, seed: 8, effects: [] });
  silk(holder, plan.title, { x: 72, y: 48, size: 24, font: FONT.cjkBold, color: THEME_A.silk });
  silk(holder, plan.subtitle, { x: 72, y: 88, size: 14, font: FONT.cjk, color: THEME_A.silk });

  // 左右手区域底板：左手琥珀色，右手青色，键帽盖在底板之上。
  const leftRect = regionRect(plan.left);
  const rightRect = regionRect(plan.right);
  rect(holder, { name: "RegionLeft", x: leftRect.x, y: leftRect.y, w: leftRect.w, h: leftRect.h, radius: 10, fill: solid(THEME_A.handLeft, 0.16) });
  strokeRect(holder, { name: "RegionLeftEdge", x: leftRect.x, y: leftRect.y, w: leftRect.w, h: leftRect.h, radius: 10, stroke: solid(THEME_A.handLeft, 0.7), strokeWeight: 2 });
  rect(holder, { name: "RegionRight", x: rightRect.x, y: rightRect.y, w: rightRect.w, h: rightRect.h, radius: 10, fill: solid(THEME_A.handRight, 0.16) });
  strokeRect(holder, { name: "RegionRightEdge", x: rightRect.x, y: rightRect.y, w: rightRect.w, h: rightRect.h, radius: 10, stroke: solid(THEME_A.handRight, 0.7), strokeWeight: 2 });
  // 左手区标签放在区域下方，避开上一行键帽；右手区上方没有键帽，标签放在上方。
  silk(holder, "左手 " + handRangeText(LEFT_BASE, 0), { x: leftRect.x, y: leftRect.y + leftRect.h + 8, size: 13, font: FONT.cjkMedium, color: THEME_A.silk });
  silk(holder, "右手 " + handRangeText(RIGHT_BASE, 0), { x: rightRect.x, y: rightRect.y - 24, size: 13, font: FONT.cjkMedium, color: THEME_A.silk });

  // 键帽：白键位置用象牙色，黑键位置用乌木色，控制键用黄铜色，未使用的键用暗木色。
  for (let r = 0; r < KEYBOARD_ROWS.length; r++) {
    const row = KEYBOARD_ROWS[r];
    for (let i = 0; i < row.keys.length; i++) {
      const key = row.keys[i];
      const note = plan.left[key] || plan.right[key];
      const control = CONTROL_KEY_SET.indexOf(key) >= 0;
      const pos = keyRect(key);
      const isBlack = note && note.indexOf("#") >= 0;
      const fill = note
        ? isBlack
          ? gradV([stop(0, "#3B332C"), stop(0.5, "#1C1815"), stop(1, "#13100E")])
          : gradV([stop(0, "#E2D9C6"), stop(0.5, "#F7F2E7"), stop(1, "#EDE5D5")])
        : control
          ? gradV([stop(0, "#E7C97F"), stop(0.5, "#B88E3A"), stop(1, "#6E521C")])
          : gradV([stop(0, "#4A3423"), stop(1, "#2C1E12")]);
      const ink = note && !isBlack ? THEME_A.labelOnWhite : control ? THEME_A.plateInk : THEME_A.labelOnBlack;
      const cap = box(holder, {
        name: "Cap/" + key, x: pos.x, y: pos.y, w: KEY_SIZE, h: KEY_SIZE, radius: 8, fill: fill,
        effects: [shadow("DROP_SHADOW", "#000000", 0.5, 0, 3, 5)]
      });
      text(cap, key, { x: 0, y: 14, width: KEY_SIZE, align: "CENTER", size: 14, font: FONT.monoMedium, fill: solid(ink), name: "CapKey/" + key });
      if (note) {
        text(cap, note, { x: 0, y: 40, width: KEY_SIZE, align: "CENTER", size: 12, font: FONT.mono, fill: solid(ink), name: "CapNote/" + key });
      } else if (control) {
        const info = CONTROL_KEYS[CONTROL_KEY_SET.indexOf(key)];
        text(cap, info.label, { x: 0, y: 40, width: KEY_SIZE, align: "CENTER", size: 12, font: FONT.cjkMedium, fill: solid(ink), name: "CapNote/" + key });
      }
    }
  }

  // 四项说明
  silk(holder, "键位说明", { x: 72, y: 500, size: 14, font: FONT.cjkMedium, color: THEME_A.silk });
  plan.compare.forEach((row, i) => {
    const y = 532 + i * 40;
    silk(holder, row.label, { x: 72, y: y, size: 13, font: FONT.cjkMedium, color: THEME_A.silk });
    silk(holder, row.text, { x: 200, y: y, size: 12, font: FONT.cjk, color: THEME_A.silk, width: 1168 });
  });

  // 自定义映射与恢复默认
  silk(holder, "自定义映射", { x: 72, y: 716, size: 14, font: FONT.cjkMedium, color: THEME_A.silk });
  silk(holder, "在主界面点「按键映射」逐键改绑，随时可以恢复默认。", { x: 72, y: 746, size: 12, font: FONT.cjk, color: THEME_A.silk });
  labeledButton(holder, { x: 72, y: 776, label: "恢复默认", icon: "restart", theme: THEME_A });

  // 保留控制键：恢复默认时一并恢复，冲突检查会阻止音符键占用它们。
  // 五项排成两行，每行三项位，避免在窄间距下压到右侧边界。
  silk(holder, "保留控制键", { x: 640, y: 716, size: 14, font: FONT.cjkMedium, color: THEME_A.silk });
  CONTROL_KEYS.forEach((info, i) => {
    const x = 640 + (i % 3) * 240;
    const y = 746 + Math.floor(i / 3) * 60;
    const cap = box(holder, {
      name: "ControlCap/" + info.glyph, x: x, y: y, w: 72, h: 52, radius: 8,
      fill: gradV([stop(0, "#E7C97F"), stop(0.5, "#B88E3A"), stop(1, "#6E521C")]),
      effects: [shadow("DROP_SHADOW", "#000000", 0.5, 0, 3, 5)]
    });
    text(cap, info.glyph, { x: 0, y: 16, width: 72, align: "CENTER", size: 14, font: FONT.monoMedium, fill: solid(THEME_A.plateInk), name: "ControlGlyph/" + info.glyph });
    silk(holder, info.label, { x: x + 84, y: y + 2, size: 13, font: FONT.cjkMedium, color: THEME_A.silk });
    silk(holder, info.hint, { x: x + 84, y: y + 26, size: 12, font: FONT.cjk, color: THEME_A.silk });
  });
  return holder;
}
