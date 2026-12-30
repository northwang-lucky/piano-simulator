// 丝印文字、铭牌与带标签的实体控件。

// 丝印文字：亮色加刻字投影，保证在木纹和金属高光上可读。
function silk(parent, str, o) {
  const node = text(parent, str, {
    x: o.x, y: o.y, width: o.width, align: o.align, middleY: o.middleY,
    size: o.size || 12, font: o.font || FONT.cjkMedium,
    fill: solid(o.color, o.opacity === undefined ? 0.95 : o.opacity),
    letterSpacing: o.letterSpacing, name: o.name || "Silk/" + str.slice(0, 12)
  });
  node.effects = [shadow("DROP_SHADOW", "#000000", 0.65, 0, 1, 2)];
  return node;
}

// 铭牌：金属牌 + 铆钉 + 刻字，用于显示当前曲名。
function nameplate(parent, o) {
  const theme = o.theme;
  const plate = brushedMetal(parent, {
    name: "Nameplate", x: o.x, y: o.y, w: o.w, h: o.h,
    tones: theme.plateTones, radius: 6, step: 2, sheen: false,
    effects: [shadow("DROP_SHADOW", "#000000", 0.6, 0, 3, 6), shadow("INNER_SHADOW", "#000000", 0.35, 0, 1, 3)]
  });
  ellipse(plate, { name: "Rivet", x: 8, y: Math.round(o.h / 2 - 3), w: 6, h: 6, fill: gradR([stop(0, theme.metalLight), stop(1, theme.metalDark)]), effects: [shadow("DROP_SHADOW", "#000000", 0.6, 0, 1, 2)] });
  ellipse(plate, { name: "Rivet", x: o.w - 14, y: Math.round(o.h / 2 - 3), w: 6, h: 6, fill: gradR([stop(0, theme.metalLight), stop(1, theme.metalDark)]), effects: [shadow("DROP_SHADOW", "#000000", 0.6, 0, 1, 2)] });
  // 铭牌用深色刻字，不加黑色投影：深字压在亮金属上，投影只会让边缘发脏。
  text(plate, o.title, { x: 22, y: Math.round(o.h * 0.18), size: 16, font: FONT.cjkBold, fill: solid(theme.plateInk), name: "Plate/" + o.title });
  text(plate, o.subtitle, { x: 22, y: Math.round(o.h * 0.58), size: 12, font: FONT.cjk, fill: solid(theme.plateInk), name: "Plate/" + o.subtitle });
  return plate;
}

// 带丝印标签的圆形按钮。动作按钮只放居中图标，状态按钮另加居中环形背光。
function labeledButton(parent, o) {
  const theme = o.theme;
  const size = o.size || 44;
  const root = box(parent, { name: "Labeled/" + o.label, x: o.x, y: o.y, w: o.w || (size + 28), h: o.h || (size + 22) });
  roundButton(root, {
    x: Math.round((root.width - size) / 2), y: 0, size: size, label: o.label, icon: o.icon,
    state: o.state, on: o.on, ledColor: o.ledColor, theme: theme,
    disabled: o.disabled, primary: o.primary
  });
  silk(root, o.label, { x: 0, y: size + 4, width: root.width, align: "CENTER", size: 12, font: FONT.cjkMedium, color: theme.silk });
  return root;
}

// 带丝印标签的旋钮。
function labeledKnob(parent, o) {
  const theme = o.theme;
  const size = o.size || 48;
  const root = box(parent, { name: "LabeledKnob/" + o.label, x: o.x, y: o.y, w: o.w || (size + 28), h: o.h || (size + 22) });
  knob(root, { x: Math.round((root.width - size) / 2), y: 0, size: size, label: o.label, value: o.value, theme: theme, disabled: o.disabled === true });
  silk(root, o.label, { x: 0, y: size + 4, width: root.width, align: "CENTER", size: 12, font: FONT.cjkMedium, color: theme.silk });
  return root;
}

// 带丝印标签的拨杆。杆的位置本身表达开关，开启时凹槽外沿亮起背光。
function labeledLever(parent, o) {
  const theme = o.theme;
  const w = o.w || 84;
  const root = box(parent, { name: "LabeledLever/" + o.label, x: o.x, y: o.y, w: w + 16, h: o.h || 66 });
  lever(root, { x: 8, y: 10, w: w, h: 28, on: o.on, label: o.label, ledColor: o.ledColor, theme: theme, disabled: o.disabled === true });
  silk(root, o.text || o.label, { x: 0, y: 44, width: w + 16, align: "CENTER", size: 12, font: FONT.cjkMedium, color: theme.silk, name: "LeverLabel/" + o.label });
  return root;
}

// 音区指示牌：显示一只手的当前有效音区和映射来源。自动对齐时标签写「自动对齐」，手动时写「手动」。
// 指示牌只显示内部状态，不承担调整操作；音区调整由 Q、E、逗号、句号和自动升降调完成。
function rangeChip(parent, o) {
  const theme = o.theme;
  const h = o.h || 60;
  const root = box(parent, {
    name: "RangeChip/" + o.hand + (o.auto ? "-auto" : "-manual") + (o.overlap ? "-overlap" : "") + (o.disabled ? "-disabled" : ""),
    x: o.x, y: o.y, w: o.w, h: h, radius: 6,
    fill: gradV([stop(0, "#2B1D12"), stop(1, "#1A100A")]),
    effects: [shadow("INNER_SHADOW", "#000000", 0.6, 0, 2, 4)]
  });
  strokeRect(root, {
    name: "RangeChipEdge", x: 0, y: 0, w: o.w, h: h, radius: 6,
    stroke: solid(o.disabled ? theme.ringOff : o.color, o.disabled ? 0.6 : 0.85), strokeWeight: 2
  });
  silk(root, o.hand, { x: 10, y: 8, size: 12, font: FONT.cjkMedium, color: theme.silk, name: "RangeHand/" + o.hand });
  silk(root, o.auto ? "自动对齐" : "手动", {
    x: o.w - 10 - 56, y: 8, width: 56, align: "RIGHT", size: 12, font: FONT.cjk,
    color: o.auto ? o.color : theme.silk, name: "RangeMode/" + o.hand
  });
  text(root, o.range, { x: 10, y: 30, size: 15, font: FONT.monoMedium, fill: solid(theme.silk), name: "RangeText/" + o.hand });
  // 两只手音区有交集时在牌上标「重叠」。只提示状态，不做纠正，也不承担调整操作。
  if (o.overlap) {
    silk(root, "重叠", { x: o.w - 10 - 32, y: 32, width: 32, align: "RIGHT", size: 12, font: FONT.cjkMedium, color: theme.silk, name: "RangeOverlap/" + o.hand });
  }
  return root;
}

// 带丝印标签的三档模式拨杆。标签写当前选中的模式名，手柄位置表达档位。
function labeledModeLever(parent, o) {
  const theme = o.theme;
  const w = o.w || 120;
  const root = box(parent, { name: "LabeledModeLever/" + o.label, x: o.x, y: o.y, w: w + 16, h: o.h || 66 });
  modeLever(root, { x: 8, y: 10, w: w, h: 28, index: o.index, modes: o.modes, label: o.label, theme: theme, disabled: o.disabled === true });
  silk(root, o.text, { x: 0, y: 44, width: w + 16, align: "CENTER", size: 12, font: FONT.cjkMedium, color: theme.silk, name: "ModeLeverLabel/" + o.label });
  return root;
}

// 下拉选择框：黄铜边框 + 木质凹槽 + 当前值 + 右侧箭头。展开时边框加亮，箭头朝上。
// 当前值和展开态都写进节点名，检查直接读名字，不靠颜色判断。
function selectBox(parent, o) {
  const theme = o.theme;
  const w = o.w;
  const h = o.h;
  const current = o.options.filter(function (opt) { return opt.id === o.value; })[0] || o.options[0];
  const root = box(parent, {
    name: "Select/" + o.name + (o.open ? "-open" : ""),
    x: o.x, y: o.y, w: w, h: h, radius: 6,
    fill: gradV([stop(0, "#3A2616"), stop(1, "#22150B")]),
    effects: [shadow("INNER_SHADOW", "#000000", 0.5, 0, 1, 3)]
  });
  strokeRect(root, {
    name: "SelectEdge", x: 0, y: 0, w: w, h: h, radius: 6,
    stroke: solid(o.open ? "#F3DC9A" : "#B88E3A", o.open ? 0.95 : 0.6), strokeWeight: 1
  });
  text(root, current.label, {
    x: 14, middleY: Math.round(h / 2), size: 13, font: FONT.cjkMedium,
    fill: solid(theme.silk), name: "SelectValue/" + o.name
  });
  // 箭头宽 10 高 7，收起时朝下，展开时朝上。
  vector(root, {
    name: "SelectArrow", x: w - 26, y: Math.round(h / 2 - 3),
    path: o.open ? "M 0 7 L 5 0 L 10 7 Z" : "M 0 0 L 10 0 L 5 7 Z",
    fill: solid(theme.silk)
  });
  return root;
}

// 下拉菜单浮层：深木底 + 黄铜边 + 选项行。选中项用琥珀底加中等字重，并带一颗黄铜标记。
// 菜单由调用方最后绘制，保证浮在所有行之上。
function selectMenu(parent, o) {
  const theme = o.theme;
  const itemH = o.itemH || 32;
  const pad = 4;
  const w = o.w;
  const h = itemH * o.options.length + pad * 2;
  const root = box(parent, {
    name: "SelectMenu/" + o.name, x: o.x, y: o.y, w: w, h: h, radius: 6,
    fill: gradV([stop(0, "#2B1D12"), stop(1, "#1A100A")]),
    effects: [shadow("DROP_SHADOW", "#000000", 0.75, 0, 6, 14)]
  });
  strokeRect(root, {
    name: "SelectMenuEdge", x: 0, y: 0, w: w, h: h, radius: 6,
    stroke: solid("#F3DC9A", 0.9), strokeWeight: 1
  });
  o.options.forEach(function (opt, i) {
    const y = pad + i * itemH;
    const picked = opt.id === o.value;
    if (picked) {
      rect(root, {
        name: "SelectOptionPicked/" + opt.id, x: 4, y: y, w: w - 8, h: itemH, radius: 4,
        fill: gradV([stop(0, "#F5A623", 0.28), stop(1, "#F5A623", 0.12)])
      });
    }
    ellipse(root, {
      name: "SelectOptionMark/" + opt.id, x: 14, y: y + Math.round((itemH - 8) / 2), w: 8, h: 8,
      fill: picked ? gradR([stop(0, "#FFF3C4"), stop(0.6, "#D8B25A"), stop(1, "#7C5B1F")]) : solid("#4A3A22")
    });
    text(root, opt.label, {
      x: 30, middleY: Math.round(y + itemH / 2), size: 13,
      font: picked ? FONT.cjkMedium : FONT.cjk,
      fill: solid(theme.silk), name: "SelectOption/" + opt.id
    });
  });
  return root;
}
