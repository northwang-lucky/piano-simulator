// 写实琴键与实体控件。键位表按当前窗口的白键宽度生成，琴键和屏幕音符共用同一套 x 坐标。

const NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];
const IS_BLACK = [false, true, false, true, false, false, true, false, true, false, true, false];
// 按白键宽度生成 88 键的键位表。返回键位数组、按 midi 索引和实际白键数。
function buildKeys(whiteW, blackW) {
  const keys = [];
  let whiteIndex = 0;
  for (let midi = 21; midi <= 108; midi++) {
    const pitch = midi % 12;
    const octave = Math.floor(midi / 12) - 1;
    const black = IS_BLACK[pitch];
    const entry = { midi: midi, name: NOTE_NAMES[pitch] + octave, black: black, x: 0, w: black ? blackW : whiteW };
    if (black) {
      entry.x = Math.round(whiteIndex * whiteW - blackW / 2);
    } else {
      entry.x = whiteIndex * whiteW;
      whiteIndex += 1;
    }
    keys.push(entry);
  }
  const byMidi = {};
  for (const k of keys) byMidi[k.midi] = k;
  return { keys: keys, byMidi: byMidi, whiteCount: whiteIndex };
}

// 反查某个 midi 对应的电脑键位。映射由调用方按当前方案传入，不设内置默认值，避免主界面与键位方案各写一套。
function labelFor(midi, mapping, order) {
  const keys = order || Object.keys(mapping);
  for (const key of keys) {
    if (mapping[key] === midi) return key;
  }
  return null;
}

// 琴键着色。auto 是系统按曲谱时间自动发声的键，autoDown 是自动发声的同时用户也按下了这个键。
function stateTint(state, theme) {
  if (state === "target") return theme.target;
  if (state === "correct") return theme.correct;
  if (state === "wrong") return theme.wrong;
  if (state === "auto" || state === "autoDown") return theme.auto;
  return null;
}

// 琴键是否处于下沉状态。自动发声的键由系统按住，用户同时按下时同样表现下沉。
function isKeyDown(state) {
  return state === "down" || state === "autoDown";
}

// 白键：象牙色，带前端唇边、键缝暗线、顶部内阴影与投影。按下时前端缩短，表现下沉。
function whiteKey(parent, o) {
  const theme = o.theme;
  const down = isKeyDown(o.state);
  const depth = down ? (o.depth || 9) : 0;
  const h = o.h - depth;
  const key = box(parent, {
    name: "Key/" + (o.name || "White"), x: o.x, y: o.y, w: o.w, h: h, clip: true,
    fill: gradV([stop(0, theme.whiteTones[0]), stop(0.12, theme.whiteTones[1]), stop(0.8, theme.whiteTones[1]), stop(1, theme.whiteTones[2])]),
    radii: [1, 1, 5, 5],
    effects: [
      shadow("INNER_SHADOW", "#000000", down ? 0.5 : 0.32, 0, 3, 5),
      shadow("DROP_SHADOW", "#000000", down ? 0.35 : 0.55, 0, down ? 2 : 5, down ? 3 : 6)
    ]
  });
  rect(key, { name: "Lip", x: 0, y: h - 15, w: o.w, h: 15, fill: gradV([stop(0, theme.whiteLip, 0.0), stop(0.25, theme.whiteLip, 0.55), stop(1, theme.whiteLip, 0.9)]) });
  rect(key, { name: "LipEdge", x: 0, y: h - 16, w: o.w, h: 1, fill: solid("#000000", 0.22) });
  rect(key, { name: "SideShade", x: o.w - 2, y: 0, w: 2, h: h, fill: gradH([stop(0, "#000000", 0), stop(1, "#000000", 0.25)]) });
  const tint = stateTint(o.state, theme);
  if (tint) {
    rect(key, { name: "Tint", x: 0, y: 0, w: o.w, h: h, fill: gradV([stop(0, tint, 0.30), stop(0.55, tint, 0.16), stop(1, tint, 0.30)]) });
    rect(key, { name: "Glow", x: 0, y: 0, w: o.w, h: h, fill: solid(tint, 0.08), effects: [shadow("INNER_SHADOW", tint, 0.95, 0, 0, 12)] });
    rect(key, { name: "LightBar", x: 3, y: h - 7, w: o.w - 6, h: 4, fill: solid(tint), radius: 2, effects: [shadow("DROP_SHADOW", tint, 0.8, 0, 0, 6)] });
  }
  if (o.label) {
    text(key, o.label, { x: 0, y: h - 34, width: o.w, align: "CENTER", size: 12, font: FONT.monoMedium, fill: solid(tint ? "#2A2118" : theme.labelOnWhite) });
  }
  // C 音名印在键的前端唇边上，位于键位标签下方 17px；唇边比键面略暗，音名用更深的墨色保证对比度。
  // 位置跟着键的实际高度走，键按下下沉时音名不会被键面裁掉。小窗口下琴键变矮，两行文字仍不会相撞。
  if (o.note) {
    text(key, o.note, { x: 0, y: h - 18, width: o.w, align: "CENTER", size: 12, font: FONT.mono, fill: solid(theme.noteInk) });
  }
  return key;
}

// 黑键：乌木色，带顶部高光、前端斜面与更强的投影。
function blackKey(parent, o) {
  const theme = o.theme;
  const down = isKeyDown(o.state);
  const depth = down ? (o.depth || 7) : 0;
  const h = o.h - depth;
  const key = box(parent, {
    name: "Key/" + (o.name || "Black"), x: o.x, y: o.y, w: o.w, h: h, clip: true,
    fill: gradV([stop(0, theme.blackTones[0]), stop(0.1, theme.blackTones[1]), stop(0.86, theme.blackTones[1]), stop(1, theme.blackTones[2])]),
    radii: [2, 2, 4, 4],
    effects: [shadow("DROP_SHADOW", "#000000", down ? 0.45 : 0.7, 0, down ? 3 : 6, down ? 4 : 7)]
  });
  rect(key, { name: "TopLight", x: 3, y: 3, w: o.w - 6, h: 5, fill: gradV([stop(0, "#FFFFFF", 0.22), stop(1, "#FFFFFF", 0)]) });
  rect(key, { name: "FrontBevel", x: 0, y: h - 20, w: o.w, h: 20, fill: gradV([stop(0, "#000000", 0), stop(1, "#FFFFFF", 0.14)]) });
  rect(key, { name: "SideShade", x: o.w - 3, y: 0, w: 3, h: h, fill: gradH([stop(0, "#000000", 0), stop(1, "#000000", 0.35)]) });
  const tint = stateTint(o.state, theme);
  if (tint) {
    rect(key, { name: "Tint", x: 0, y: 0, w: o.w, h: h, fill: gradV([stop(0, tint, 0.62), stop(0.5, tint, 0.42), stop(1, tint, 0.62)]) });
    rect(key, { name: "Glow", x: 0, y: 0, w: o.w, h: h, fill: solid(tint, 0.06), effects: [shadow("INNER_SHADOW", tint, 0.95, 0, 0, 10)] });
    rect(key, { name: "LightBar", x: 2, y: h - 6, w: o.w - 4, h: 3, fill: solid(tint), radius: 2, effects: [shadow("DROP_SHADOW", tint, 0.8, 0, 0, 5)] });
  }
  if (o.label) {
    // 着色后键面亮度居中，深浅字色都达不到对比度要求，所以垫一块深色标签底再压亮色字。
    if (tint) {
      rect(key, { name: "LabelScrim", x: 1, y: h - 32, w: o.w - 2, h: 22, fill: solid("#000000", 0.55), radius: 3 });
    }
    text(key, o.label, { x: 0, y: h - 26, width: o.w, align: "CENTER", size: 12, font: FONT.monoMedium, fill: solid(tint ? theme.labelOnTint : theme.labelOnBlack) });
  }
  return key;
}

// 完整 88 键键盘。键位表由调用方传入，琴键宽度随窗口宽度变化。
function keyboard(parent, o) {
  const theme = o.theme;
  const states = o.states || {};
  const root = box(parent, {
    name: "Keyboard", x: o.x, y: o.y, w: o.w, h: o.h, clip: true,
    fill: solid(theme.keyGap)
  });
  const whiteLayer = box(root, { name: "WhiteKeys", x: 0, y: 0, w: o.w, h: o.whiteH });
  const blackLayer = box(root, { name: "BlackKeys", x: 0, y: 0, w: o.w, h: o.blackH });
  for (const key of o.keys) {
    if (key.black) continue;
    const state = states[key.midi];
    const isC = key.name.charAt(0) === "C" && key.name.indexOf("#") < 0;
    whiteKey(whiteLayer, {
      x: key.x, y: 0, w: o.whiteW - 1, h: o.whiteH - 1, state: state, theme: theme,
      name: key.name, label: o.labels === false ? null : labelFor(key.midi, o.mapping, o.keyOrder),
      note: isC ? key.name : null
    });
  }
  for (const key of o.keys) {
    if (!key.black) continue;
    blackKey(blackLayer, {
      x: key.x, y: 0, w: o.blackW, h: o.blackH, state: states[key.midi], theme: theme,
      name: key.name, label: o.labels === false ? null : labelFor(key.midi, o.mapping, o.keyOrder)
    });
  }
  return root;
}

// 圆形实体按钮：金属外圈 + 内凹按面 + 居中图标。
// 动作按钮只有图标；状态按钮在按面内加一圈居中环形背光，表达开与关。
function roundButton(parent, o) {
  const theme = o.theme;
  const size = o.size || 44;
  const on = o.state && o.on;
  const disabled = o.disabled === true;
  const primary = o.primary === true;
  const root = box(parent, { name: "Button/" + o.label, x: o.x, y: o.y, w: size, h: size });
  // 禁用态：外圈换成暗铜，按面下沉，图标颜色不变以保证对比度。
  // 主操作态：外圈保持黄铜高光并加一圈暖色光晕。
  ellipse(root, {
    name: disabled ? "RimDisabled" : "Rim", x: 0, y: 0, w: size, h: size,
    fill: disabled
      ? gradV([stop(0, "#4A3A22"), stop(0.5, "#33261A"), stop(1, "#221910")])
      : gradV([stop(0, theme.metalLight), stop(0.5, theme.metalMid), stop(1, theme.metalDark)]),
    effects: primary
      ? [shadow("DROP_SHADOW", "#000000", 0.6, 0, 3, 5), shadow("DROP_SHADOW", theme.ledOn, 0.75, 0, 0, 6)]
      : [shadow("DROP_SHADOW", "#000000", 0.6, 0, 3, 5)]
  });
  ellipse(root, {
    name: "Cap", x: 4, y: 4, w: size - 8, h: size - 8,
    fill: disabled
      ? gradV([stop(0, "#1A120B"), stop(1, "#120C07")])
      : on ? gradV([stop(0, theme.capActive[0]), stop(1, theme.capActive[1])]) : gradV([stop(0, theme.cap[0]), stop(1, theme.cap[1])]),
    effects: [shadow("INNER_SHADOW", "#000000", disabled ? 0.8 : 0.55, 0, 2, 4)]
  });
  if (o.state) {
    const glow = o.ledColor || theme.ledOn;
    // 禁用态不亮背光，否则锁定时看起来仍可操作。开关状态照旧写进节点名，检查按名字读。
    const lit = on && !disabled;
    ring(root, {
      name: on ? "StateRingOn" : "StateRingOff", x: 8, y: 8, w: size - 16, h: size - 16,
      stroke: solid(lit ? glow : theme.ringOff), strokeWeight: 2,
      effects: lit ? [shadow("DROP_SHADOW", glow, 0.85, 0, 0, 5)] : undefined
    });
  }
  icon(root, o.icon, { x: Math.round((size - ICON_SIZE) / 2), y: Math.round((size - ICON_SIZE) / 2), color: theme.silk });
  return root;
}

// 旋钮：刻度环 + 旋钮本体 + 指示线。
function knob(parent, o) {
  const theme = o.theme;
  const size = o.size || 52;
  const disabled = o.disabled === true;
  // 禁用态写进节点名，检查直接读名字，不靠颜色判断。
  const root = box(parent, { name: "Knob/" + (o.label || "") + (disabled ? "-disabled" : ""), x: o.x, y: o.y, w: size, h: size });
  ellipse(root, {
    name: disabled ? "DialDisabled" : "Dial", x: 0, y: 0, w: size, h: size,
    fill: disabled ? gradV([stop(0, "#4A3A22"), stop(1, "#221910")]) : gradV([stop(0, theme.metalMid), stop(1, theme.metalDark)]),
    effects: [shadow("DROP_SHADOW", "#000000", 0.6, 0, 3, 6)]
  });
  ellipse(root, {
    name: "Body", x: 5, y: 5, w: size - 10, h: size - 10,
    fill: disabled ? gradV([stop(0, "#1A120B"), stop(1, "#120C07")]) : gradV([stop(0, theme.knob[0]), stop(1, theme.knob[1])]),
    effects: [shadow("INNER_SHADOW", "#000000", 0.5, 0, -2, 4), shadow("DROP_SHADOW", "#000000", 0.5, 0, 2, 4)]
  });
  // 引擎绕容器的本地原点旋转，所以把原点放在旋钮中心，指针才绕中心转。
  // 指针用相对中心的本地坐标，旋转角为 0 时位置和原来完全一致。
  const half = Math.round(size / 2);
  const pivot = box(root, { name: "MarkerPivot", x: half, y: half, w: size, h: size });
  rect(pivot, { name: "Marker", x: Math.round(size / 2 - 1.5) - half, y: 7 - half, w: 3, h: 10, fill: solid(disabled ? theme.ringOff : theme.ledOn), radius: 2 });
  pivot.rotation = Math.round(((o.value === undefined ? 0.5 : o.value) - 0.5) * 270);
  return root;
}

// 拨杆开关：凹槽 + 杆身。开启时凹槽外沿亮起背光。
function lever(parent, o) {
  const theme = o.theme;
  const disabled = o.disabled === true;
  // 禁用态写进节点名，检查直接读名字。
  const root = box(parent, { name: "Lever/" + (o.label || "") + (disabled ? "-disabled" : ""), x: o.x, y: o.y, w: o.w || 76, h: o.h || 28 });
  rect(root, {
    name: "Slot", x: 0, y: 4, w: o.w || 76, h: (o.h || 28) - 8,
    fill: gradV([stop(0, "#0B0C0E"), stop(1, "#1B1D21")]), radius: 12,
    effects: [shadow("INNER_SHADOW", "#000000", 0.9, 0, 2, 5)]
  });
  // 禁用态不亮凹槽背光，锁定时不能看起来仍可拨动。
  if (o.on && !disabled) {
    const glow = o.ledColor || theme.ledOn;
    strokeRect(root, {
      // 描边按居中计算，线宽 2 的渲染外框会向四周各扩 1px；
      // 内缩 1px 让背光外沿正好落在凹槽边缘，不超出拨杆容器。
      name: "StateGlow", x: 1, y: 5, w: (o.w || 76) - 2, h: (o.h || 28) - 10, radius: 12,
      stroke: solid(glow), strokeWeight: 2,
      effects: [shadow("DROP_SHADOW", glow, 0.85, 0, 0, 5)]
    });
  }
  rect(root, {
    name: "Handle", x: o.on ? (o.w || 76) - 34 : 4, y: 2, w: 30, h: (o.h || 28) - 4,
    fill: disabled ? gradV([stop(0, "#4A3A22"), stop(1, "#221910")]) : gradV([stop(0, theme.metalLight), stop(1, theme.metalDark)]), radius: 10,
    effects: [shadow("DROP_SHADOW", "#000000", 0.6, 0, 2, 4)]
  });
  return root;
}

// 三档模式拨杆：凹槽 + 手柄 + 当前档位标记。手柄停在当前档位，凹槽外沿亮起背光。
// 当前档位写进 ModeMark 子节点名，检查直接读名字，不靠颜色判断。
function modeLever(parent, o) {
  const theme = o.theme;
  const disabled = o.disabled === true;
  const w = o.w || 120;
  const h = o.h || 28;
  const count = o.modes.length;
  const root = box(parent, { name: "Lever/" + (o.label || "") + (disabled ? "-disabled" : ""), x: o.x, y: o.y, w: w, h: h });
  rect(root, {
    name: "Slot", x: 0, y: 4, w: w, h: h - 8,
    fill: gradV([stop(0, "#0B0C0E"), stop(1, "#1B1D21")]), radius: 12,
    effects: [shadow("INNER_SHADOW", "#000000", 0.9, 0, 2, 5)]
  });
  // 手柄宽度固定，三个档位等距分布，两端各留 4px。
  const handleW = 30;
  const step = (w - handleW - 8) / (count - 1);
  const handleX = 4 + Math.round(step * o.index);
  if (!disabled) {
    strokeRect(root, {
      // 描边按居中计算，线宽 2 的渲染外框会向四周各扩 1px；
      // 内缩 1px 让背光外沿正好落在凹槽边缘，不超出拨杆容器。
      name: "StateGlow", x: 1, y: 5, w: w - 2, h: h - 10, radius: 12,
      stroke: solid(theme.ledOn), strokeWeight: 2,
      effects: [shadow("DROP_SHADOW", theme.ledOn, 0.85, 0, 0, 5)]
    });
  }
  rect(root, {
    name: "Handle", x: handleX, y: 2, w: handleW, h: h - 4,
    fill: disabled ? gradV([stop(0, "#4A3A22"), stop(1, "#221910")]) : gradV([stop(0, theme.metalLight), stop(1, theme.metalDark)]), radius: 10,
    effects: [shadow("DROP_SHADOW", "#000000", 0.6, 0, 2, 4)]
  });
  // 档位标记贴在手柄下沿，写明当前选中的模式。
  rect(root, {
    name: "ModeMark/" + o.modes[o.index].id, x: handleX + 12, y: h - 6, w: 6, h: 2,
    fill: solid(disabled ? theme.ringOff : theme.ledOn)
  });
  return root;
}
