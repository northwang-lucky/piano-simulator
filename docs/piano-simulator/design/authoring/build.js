// r2 材质工具箱：渐变、木纹、拉丝金属、玻璃、琴键、踏板与实体控件。
// 全部使用 OpenPencil 原生节点绘制，不使用外部图片素材。

// 画板默认尺寸。琴键尺寸改由 layoutFor 按窗口宽度计算，不再用全局常量。
const W = 1440;
const H = 900;

const FONT = {
  cjk: { family: "Noto Sans SC", style: "Regular" },
  cjkMedium: { family: "Noto Sans SC", style: "Medium" },
  cjkBold: { family: "Noto Sans SC", style: "Bold" },
  latin: { family: "Inter", style: "Regular" },
  latinMedium: { family: "Inter", style: "Medium" },
  latinSemi: { family: "Inter", style: "Semi Bold" },
  mono: { family: "JetBrains Mono", style: "Regular" },
  monoMedium: { family: "JetBrains Mono", style: "Medium" }
};
await Promise.all(Object.values(FONT).map((f) => figma.loadFontAsync(f)));

function hexRgb(hex) {
  const v = hex.replace("#", "");
  return { r: parseInt(v.slice(0, 2), 16) / 255, g: parseInt(v.slice(2, 4), 16) / 255, b: parseInt(v.slice(4, 6), 16) / 255 };
}
function solid(hex, a) {
  const c = hexRgb(hex);
  return { type: "SOLID", color: c, opacity: a === undefined ? 1 : a };
}
function stop(pos, hex, a) {
  const c = hexRgb(hex);
  return { position: pos, color: { r: c.r, g: c.g, b: c.b, a: a === undefined ? 1 : a } };
}
// 垂直渐变（上到下）与水平渐变（左到右）。
function gradV(stops) {
  return { type: "GRADIENT_LINEAR", gradientTransform: [[0, 1, 0], [1, 0, 0]], gradientStops: stops };
}
function gradH(stops) {
  return { type: "GRADIENT_LINEAR", gradientTransform: [[1, 0, 0], [0, 1, 0]], gradientStops: stops };
}
function gradR(stops) {
  return { type: "GRADIENT_RADIAL", gradientTransform: [[0.5, 0, 0.5], [0, 0.5, 0.5]], gradientStops: stops };
}
function shadow(type, hex, a, dx, dy, radius) {
  const c = hexRgb(hex);
  return { type: type, color: { r: c.r, g: c.g, b: c.b, a: a }, offset: { x: dx, y: dy }, radius: radius, visible: true, blendMode: "NORMAL" };
}
function blur(radius) {
  return { type: "LAYER_BLUR", radius: radius, visible: true };
}

// 确定性伪随机，保证每次构建的纹理一致。
function makeRng(seedValue) {
  let s = seedValue;
  return function () {
    s = (s * 1103515245 + 12345) % 2147483648;
    return s / 2147483648;
  };
}

// 估算单行文字宽度：中日韩字符按字号计，拉丁字母数字按 0.55 倍，空格按 0.3 倍。
// 只用于布局判断，宁可高估，避免文字越界或被截断。
function textWidth(str, size) {
  let w = 0;
  for (const ch of str) {
    const code = ch.charCodeAt(0);
    if (code === 32) w += size * 0.3;
    else if (code > 0x2E80) w += size;
    else w += size * 0.55;
  }
  return Math.ceil(w);
}

function box(parent, o) {
  const node = figma.createFrame();
  node.name = o.name || "Box";
  node.resize(o.w, o.h);
  node.fills = o.fill ? (Array.isArray(o.fill) ? o.fill : [o.fill]) : [];
  node.clipsContent = o.clip === true;
  if (o.radius !== undefined) node.cornerRadius = o.radius;
  if (o.radii) {
    node.topLeftRadius = o.radii[0];
    node.topRightRadius = o.radii[1];
    node.bottomRightRadius = o.radii[2];
    node.bottomLeftRadius = o.radii[3];
  }
  if (o.effects) node.effects = o.effects;
  if (o.opacity !== undefined) node.opacity = o.opacity;
  parent.appendChild(node);
  if (o.x !== undefined) node.x = o.x;
  if (o.y !== undefined) node.y = o.y;
  return node;
}

function rect(parent, o) {
  const node = figma.createRectangle();
  node.name = o.name || "Rect";
  node.resize(o.w, o.h);
  node.fills = o.fill ? (Array.isArray(o.fill) ? o.fill : [o.fill]) : [];
  if (o.radius !== undefined) node.cornerRadius = o.radius;
  if (o.radii) {
    node.topLeftRadius = o.radii[0];
    node.topRightRadius = o.radii[1];
    node.bottomRightRadius = o.radii[2];
    node.bottomLeftRadius = o.radii[3];
  }
  if (o.effects) node.effects = o.effects;
  if (o.opacity !== undefined) node.opacity = o.opacity;
  parent.appendChild(node);
  if (o.x !== undefined) node.x = o.x;
  if (o.y !== undefined) node.y = o.y;
  return node;
}

function ellipse(parent, o) {
  const node = figma.createEllipse();
  node.name = o.name || "Ellipse";
  node.resize(o.w, o.h);
  node.fills = o.fill ? (Array.isArray(o.fill) ? o.fill : [o.fill]) : [];
  if (o.effects) node.effects = o.effects;
  if (o.opacity !== undefined) node.opacity = o.opacity;
  parent.appendChild(node);
  if (o.x !== undefined) node.x = o.x;
  if (o.y !== undefined) node.y = o.y;
  return node;
}

function text(parent, str, o) {
  const node = figma.createText();
  node.name = o.name || str.slice(0, 20);
  node.fontName = o.font || FONT.cjk;
  node.fontSize = o.size || 14;
  node.characters = str;
  node.fills = o.fill ? (Array.isArray(o.fill) ? o.fill : [o.fill]) : [solid("#FFFFFF")];
  if (o.lineHeight) node.lineHeight = { unit: "PIXELS", value: o.lineHeight };
  if (o.letterSpacing) node.letterSpacing = { unit: "PIXELS", value: o.letterSpacing };
  if (o.align) node.textAlignHorizontal = o.align;
  parent.appendChild(node);
  if (o.width) {
    node.textAutoResize = "HEIGHT";
    node.resize(o.width, node.height);
  }
  if (o.x !== undefined) node.x = o.x;
  if (o.y !== undefined) node.y = o.y;
  if (o.middleY !== undefined) node.y = Math.round(o.middleY - node.height / 2);
  if (o.opacity !== undefined) node.opacity = o.opacity;
  return node;
}

// 木纹面板：底色渐变 + 细密纹理线 + 少量粗纹 + 顶部高光 + 底部暗带 + 内阴影。
function woodPanel(parent, o) {
  const tones = o.tones || ["#7B4A22", "#6A3E1B", "#4C2A11"];
  const panel = box(parent, {
    name: o.name || "Wood", x: o.x, y: o.y, w: o.w, h: o.h, clip: true,
    fill: gradV([stop(0, tones[0]), stop(0.55, tones[1]), stop(1, tones[2])]),
    radius: o.radius, radii: o.radii,
    effects: o.effects || [shadow("INNER_SHADOW", "#000000", 0.45, 0, 2, 8)]
  });
  const rng = makeRng(o.seed || 11);
  const lines = o.lines || Math.round(o.h / 2.2);
  for (let i = 0; i < lines; i++) {
    const y = Math.round(rng() * o.h);
    const thick = Math.round(1 + rng() * 2.4);
    rect(panel, {
      name: "Grain", x: 0, y: y, w: o.w, h: thick,
      fill: solid(rng() > 0.45 ? "#241106" : "#C48A52", 0.04 + rng() * 0.08)
    });
  }
  const bands = o.bands || 3;
  for (let i = 0; i < bands; i++) {
    rect(panel, {
      name: "GrainBand", x: 0, y: Math.round(rng() * o.h), w: o.w, h: Math.round(6 + rng() * 10),
      fill: solid("#1E0E05", 0.12 + rng() * 0.08)
    });
  }
  rect(panel, { name: "TopSheen", x: 0, y: 0, w: o.w, h: Math.min(18, o.h * 0.12), fill: gradV([stop(0, "#FFFFFF", 0.16), stop(1, "#FFFFFF", 0)]) });
  rect(panel, { name: "BottomShade", x: 0, y: o.h - Math.min(22, o.h * 0.14), w: o.w, h: Math.min(22, o.h * 0.14), fill: gradV([stop(0, "#000000", 0), stop(1, "#000000", 0.28)]) });
  return panel;
}

// 拉丝金属：底色渐变 + 密集水平细线 + 斜向高光。
function brushedMetal(parent, o) {
  const tones = o.tones || ["#D9DDE3", "#9EA5AE", "#5F666F"];
  const panel = box(parent, {
    name: o.name || "BrushedMetal", x: o.x, y: o.y, w: o.w, h: o.h, clip: true,
    fill: gradV([stop(0, tones[0]), stop(0.5, tones[1]), stop(1, tones[2])]),
    radius: o.radius, radii: o.radii, effects: o.effects
  });
  const step = o.step || 3;
  for (let y = 1; y < o.h; y += step) {
    rect(panel, { name: "Brush", x: 0, y: y, w: o.w, h: 1, fill: solid(y % 2 === 0 ? "#FFFFFF" : "#000000", 0.05) });
  }
  if (o.sheen !== false) {
    const sheen = rect(panel, {
      name: "Sheen", x: Math.round(-o.w * 0.04), y: Math.round(-o.h * 0.3), w: Math.round(o.w * 0.26), h: Math.round(o.h * 1.6),
      fill: solid("#FFFFFF", 0.05)
    });
    sheen.rotation = -18;
  }
  return panel;
}

// 玻璃屏：深色渐变 + 斜向反光 + 内阴影边框。
function glassScreen(parent, o) {
  const screen = box(parent, {
    name: o.name || "Screen", x: o.x, y: o.y, w: o.w, h: o.h, clip: true,
    fill: gradV([stop(0, o.top || "#10151C"), stop(1, o.bottom || "#06080B")]),
    radius: o.radius === undefined ? 6 : o.radius,
    effects: [
      shadow("INNER_SHADOW", "#000000", 0.85, 0, 2, 10),
      shadow("INNER_SHADOW", "#FFFFFF", 0.05, 0, -1, 2)
    ]
  });
  const glare = rect(screen, {
    name: "Glare", x: Math.round(o.w * 0.04), y: Math.round(-o.h * 0.35), w: Math.round(o.w * 0.2), h: Math.round(o.h * 1.7),
    fill: solid("#FFFFFF", 0.04)
  });
  glare.rotation = -20;
  return screen;
}

// 指示灯：暗灯或亮灯，亮灯带径向光晕。
function led(parent, o) {
  const on = o.on;
  const glow = ellipse(parent, {
    name: "LedGlow", x: o.x - o.size * 0.9, y: o.y - o.size * 0.9, w: o.size * 2.8, h: o.size * 2.8,
    fill: gradR([stop(0, o.color, on ? 0.55 : 0), stop(1, o.color, 0)])
  });
  const dot = ellipse(parent, {
    name: "Led", x: o.x, y: o.y, w: o.size, h: o.size,
    fill: on ? gradR([stop(0, "#FFFFFF", 0.95), stop(0.45, o.color, 1), stop(1, o.color, 0.75)]) : gradV([stop(0, "#3A3F47"), stop(1, "#1E2227")]),
    effects: [shadow("INNER_SHADOW", "#000000", 0.6, 0, 1, 2)]
  });
  return dot;
}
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
// 图标与状态环：全部用矩形、椭圆和直线矢量绘制，不依赖字体符号，保证各平台渲染一致。

// 直线矢量图形。path 只用 M、L、Z 指令，坐标以节点左上角为原点。
function vector(parent, o) {
  const node = figma.createVector();
  node.name = o.name || "Vector";
  node.vectorPaths = [{ windingRule: "NONE", data: o.path }];
  node.fills = o.fill ? [o.fill] : [];
  parent.appendChild(node);
  node.x = o.x;
  node.y = o.y;
  return node;
}

// 音量范围与默认值。百分比是整数，滑杆按 0–150 换算滑珠位置。
const VOLUME_MIN_PERCENT = 0;
const VOLUME_MAX_PERCENT = 150;
const VOLUME_DEFAULT_PERCENT = 100;

// 喇叭图标几何（20×20 容器），画板矢量与阶段二 Icon.tsx 用同一套标准。
// 出声口 x3..6，喇叭锥 (6,7)→(11.5,4.2)→(11.5,15.8)→(6,13)，整体高约 11.6、宽约 8.5。
// 声波圆心 (10.5,10)，半径 4.2 与 7.0，上下张开 ±40°，线宽 1.8，圆角线帽。
// 静音叉是两条独立斜线 (14.5,7.6)→(19,12.1) 与 (19,7.6)→(14.5,12.1)，线宽 1.9，圆角线帽。
const VOLUME_ICON_SIZE = 20;
const VOLUME_ICON_INK = "#F0D9A0";
const VOLUME_WAVE_CENTER = { x: 10.5, y: 10 };
const VOLUME_WAVE_RADII = [4.2, 7.0];
const VOLUME_WAVE_HALF_ANGLE = 40;
const VOLUME_WAVE_STROKE = 1.8;
const VOLUME_MUTE_STROKE = 1.9;
const VOLUME_BODY_STROKE = 0.8;

// 保留两位小数，避免路径里出现长小数。
function round2(v) {
  return Math.round(v * 100) / 100;
}

// 圆弧上的点：按圆心、半径和角度在正圆弧上取点，线宽和圆角线帽由调用方给。
function arcPoints(cx, cy, r, halfAngleDeg, segments) {
  const pts = [];
  for (let i = 0; i <= segments; i++) {
    const angle = ((-halfAngleDeg + (2 * halfAngleDeg * i) / segments) * Math.PI) / 180;
    pts.push([cx + r * Math.cos(angle), cy + r * Math.sin(angle)]);
  }
  return pts;
}

// 描边路径：坐标按父容器内的绝对位置给出，线帽和转角都取圆角。
// 宿主会把路径归一化到自身外框但不移动节点，所以这里先自己归一化，再把节点摆到外框左上角。
function strokePath(parent, o) {
  let minX = Infinity;
  let minY = Infinity;
  for (const p of o.points) {
    minX = Math.min(minX, p[0]);
    minY = Math.min(minY, p[1]);
  }
  let data = "";
  for (let i = 0; i < o.points.length; i++) {
    data += (i === 0 ? "M " : " L ") + round2(o.points[i][0] - minX) + " " + round2(o.points[i][1] - minY);
  }
  if (o.closed === true) data += " Z";
  const node = figma.createVector();
  node.name = o.name || "StrokePath";
  node.vectorPaths = [{ windingRule: "NONE", data: data }];
  node.fills = o.fill ? [o.fill] : [];
  node.strokes = [o.stroke];
  node.strokeWeight = o.strokeWeight;
  try { node.strokeCap = "ROUND"; } catch (e) { /* 宿主不支持时保持默认线帽 */ }
  try { node.strokeJoin = "ROUND"; } catch (e) { /* 宿主不支持时保持默认转角 */ }
  parent.appendChild(node);
  node.x = o.x + minX;
  node.y = o.y + minY;
  return node;
}

// 喇叭身轮廓：出声口连到喇叭锥，路径整体内缩半个线宽，外轮廓落在参考坐标上。
const VOLUME_BODY_POINTS = [[3.4, 7.65], [6, 7.4], [11.1, 4.6], [11.1, 15.4], [6, 12.6], [3.4, 12.35]];
const VOLUME_MUTE_A_POINTS = [[14.5, 7.6], [19, 12.1]];
const VOLUME_MUTE_B_POINTS = [[19, 7.6], [14.5, 12.1]];

// 喇叭图标：20×20 容器。正常态是实心圆润喇叭身加两道分离圆弧声波，静音态是同一个喇叭身加干净大叉。
function volumeIcon(parent, o) {
  const root = box(parent, { name: o.muted ? "Icon/volumeMute" : "Icon/volume", x: o.x, y: o.y, w: VOLUME_ICON_SIZE, h: VOLUME_ICON_SIZE });
  const ink = solid(VOLUME_ICON_INK);
  // 喇叭身：实心填充加同色圆角描边，转角圆润不尖。
  strokePath(root, {
    name: "Icon/volumeBody", x: 0, y: 0, points: VOLUME_BODY_POINTS, closed: true,
    fill: ink, stroke: ink, strokeWeight: VOLUME_BODY_STROKE
  });
  if (o.muted) {
    strokePath(root, { name: "Icon/volumeMuteA", x: 0, y: 0, points: VOLUME_MUTE_A_POINTS, stroke: ink, strokeWeight: VOLUME_MUTE_STROKE });
    strokePath(root, { name: "Icon/volumeMuteB", x: 0, y: 0, points: VOLUME_MUTE_B_POINTS, stroke: ink, strokeWeight: VOLUME_MUTE_STROKE });
    return root;
  }
  for (let i = 0; i < VOLUME_WAVE_RADII.length; i++) {
    strokePath(root, {
      name: "Icon/volumeWave" + (i + 1), x: 0, y: 0,
      points: arcPoints(VOLUME_WAVE_CENTER.x, VOLUME_WAVE_CENTER.y, VOLUME_WAVE_RADII[i], VOLUME_WAVE_HALF_ANGLE, 16),
      stroke: ink, strokeWeight: VOLUME_WAVE_STROKE
    });
  }
  return root;
}

// 描边圆环，用于状态背光和时钟图标。
function ring(parent, o) {
  const node = figma.createEllipse();
  node.name = o.name || "Ring";
  node.resize(o.w, o.h);
  node.fills = [];
  node.strokes = [o.stroke];
  node.strokeWeight = o.strokeWeight || 2;
  if (o.effects) node.effects = o.effects;
  parent.appendChild(node);
  node.x = o.x;
  node.y = o.y;
  return node;
}

// 描边矩形，用于拨杆状态背光和键盘图标外框。
function strokeRect(parent, o) {
  const node = rect(parent, { name: o.name, x: o.x, y: o.y, w: o.w, h: o.h, fill: [], radius: o.radius });
  node.strokes = [o.stroke];
  node.strokeWeight = o.strokeWeight || 2;
  if (o.effects) node.effects = o.effects;
  return node;
}

// 图标统一画在 14x14 的容器里。容器名以 Icon/ 开头，对比度审计据此识别图标部件。
const ICON_SIZE = 14;

function icon(parent, name, o) {
  const root = box(parent, { name: "Icon/" + name, x: o.x, y: o.y, w: ICON_SIZE, h: ICON_SIZE });
  const ink = solid(o.color);
  if (name === "score") {
    rect(root, { name: "Icon/scoreBar", x: 0, y: 0, w: 2, h: 14, fill: ink });
    rect(root, { name: "Icon/scoreLine1", x: 4, y: 1, w: 10, h: 2, fill: ink });
    rect(root, { name: "Icon/scoreLine2", x: 4, y: 6, w: 10, h: 2, fill: ink });
    rect(root, { name: "Icon/scoreLine3", x: 4, y: 11, w: 10, h: 2, fill: ink });
  } else if (name === "play") {
    vector(root, { name: "Icon/playTri", x: 1, y: 0, path: "M 0 0 L 12 7 L 0 14 Z", fill: ink });
  } else if (name === "pause") {
    rect(root, { name: "Icon/pauseLeft", x: 2, y: 1, w: 4, h: 12, fill: ink });
    rect(root, { name: "Icon/pauseRight", x: 8, y: 1, w: 4, h: 12, fill: ink });
  } else if (name === "restart") {
    // 回到开头：左侧竖条加朝左的三角形，尖端朝左才是回到开头。
    rect(root, { name: "Icon/restartBar", x: 1, y: 1, w: 2, h: 12, fill: ink });
    vector(root, { name: "Icon/restartTri", x: 4, y: 1, path: "M 9 0 L 9 12 L 0 6 Z", fill: ink });
  } else if (name === "keyboard") {
    strokeRect(root, { name: "Icon/keyFrame", x: 1, y: 2, w: 12, h: 10, stroke: ink, strokeWeight: 2 });
    rect(root, { name: "Icon/keySpace", x: 4, y: 7, w: 6, h: 2, fill: ink });
  } else if (name === "note") {
    ellipse(root, { name: "Icon/noteHead", x: 0, y: 8, w: 6, h: 5, fill: ink });
    rect(root, { name: "Icon/noteStem", x: 5, y: 0, w: 2, h: 10, fill: ink });
    rect(root, { name: "Icon/noteFlag", x: 5, y: 0, w: 6, h: 2, fill: ink });
  } else if (name === "clock") {
    ring(root, { name: "Icon/clockRing", x: 1, y: 1, w: 12, h: 12, stroke: ink, strokeWeight: 2 });
    rect(root, { name: "Icon/clockHandV", x: 6, y: 4, w: 2, h: 4, fill: ink });
    rect(root, { name: "Icon/clockHandH", x: 6, y: 6, w: 4, h: 2, fill: ink });
  } else if (name === "record") {
    ellipse(root, { name: "Icon/recordDot", x: 1, y: 1, w: 12, h: 12, fill: ink });
  } else if (name === "import") {
    // 导入：向下箭头加底座
    vector(root, { name: "Icon/importArrow", x: 0, y: 0, path: "M 6 0 L 8 0 L 8 6 L 11 6 L 7 10 L 3 6 L 6 6 Z", fill: ink });
    rect(root, { name: "Icon/importBase", x: 1, y: 12, w: 12, h: 2, fill: ink });
  } else if (name === "export") {
    // 导出：向上箭头加底座
    vector(root, { name: "Icon/exportArrow", x: 0, y: 0, path: "M 6 10 L 8 10 L 8 4 L 11 4 L 7 0 L 3 4 L 6 4 Z", fill: ink });
    rect(root, { name: "Icon/exportBase", x: 1, y: 12, w: 12, h: 2, fill: ink });
  } else if (name === "track") {
    // 轨道：三条横线
    rect(root, { name: "Icon/trackLine1", x: 1, y: 1, w: 12, h: 2, fill: ink });
    rect(root, { name: "Icon/trackLine2", x: 1, y: 6, w: 12, h: 2, fill: ink });
    rect(root, { name: "Icon/trackLine3", x: 1, y: 11, w: 12, h: 2, fill: ink });
  } else if (name === "close") {
    // 关闭：两条交叉斜线
    const a = rect(root, { name: "Icon/closeA", x: 6, y: -1, w: 2, h: 16, fill: ink });
    a.rotation = 45;
    const b = rect(root, { name: "Icon/closeB", x: 6, y: -1, w: 2, h: 16, fill: ink });
    b.rotation = -45;
  } else if (name === "check") {
    // 确认：对勾
    vector(root, { name: "Icon/checkMark", x: 0, y: 0, path: "M 0 7 L 2 5 L 5 9 L 12 1 L 14 3 L 5 13 Z", fill: ink });
  } else if (name === "warn") {
    // 警告：三角加感叹号
    vector(root, { name: "Icon/warnTri", x: 0, y: 0, path: "M 7 0 L 14 13 L 0 13 Z", fill: ink });
    rect(root, { name: "Icon/warnBar", x: 6, y: 5, w: 2, h: 4, fill: solid(THEME_A.plateInk) });
    rect(root, { name: "Icon/warnDot", x: 6, y: 10, w: 2, h: 2, fill: solid(THEME_A.plateInk) });
  } else if (name === "trash") {
    // 丢弃：桶身加桶盖
    rect(root, { name: "Icon/trashLid", x: 1, y: 2, w: 12, h: 2, fill: ink });
    rect(root, { name: "Icon/trashKnob", x: 5, y: 0, w: 4, h: 2, fill: ink });
    rect(root, { name: "Icon/trashBody", x: 3, y: 5, w: 8, h: 9, fill: ink });
  } else if (name === "lock") {
    // 锁定：锁身加锁梁
    rect(root, { name: "Icon/lockBody", x: 2, y: 6, w: 10, h: 8, fill: ink });
    strokeRect(root, { name: "Icon/lockShackle", x: 4, y: 1, w: 6, h: 6, stroke: ink, strokeWeight: 2, radius: 3 });
  } else if (name === "stop") {
    // 停止：实心方块
    rect(root, { name: "Icon/stopSquare", x: 3, y: 3, w: 8, h: 8, fill: ink });
  } else if (name === "list") {
    // 录音记录：三个圆点加三行横线
    rect(root, { name: "Icon/listDot1", x: 1, y: 2, w: 2, h: 2, fill: ink });
    rect(root, { name: "Icon/listLine1", x: 5, y: 2, w: 8, h: 2, fill: ink });
    rect(root, { name: "Icon/listDot2", x: 1, y: 6, w: 2, h: 2, fill: ink });
    rect(root, { name: "Icon/listLine2", x: 5, y: 6, w: 8, h: 2, fill: ink });
    rect(root, { name: "Icon/listDot3", x: 1, y: 10, w: 2, h: 2, fill: ink });
    rect(root, { name: "Icon/listLine3", x: 5, y: 10, w: 8, h: 2, fill: ink });
  } else if (name === "assist") {
    // 辅助模式：两条滑杆，滑块位置不同，表示一组可调的辅助开关。
    rect(root, { name: "Icon/assistRail1", x: 0, y: 4, w: 14, h: 2, fill: ink });
    rect(root, { name: "Icon/assistKnob1", x: 3, y: 1, w: 4, h: 8, fill: ink });
    rect(root, { name: "Icon/assistRail2", x: 0, y: 10, w: 14, h: 2, fill: ink });
    rect(root, { name: "Icon/assistKnob2", x: 8, y: 7, w: 4, h: 8, fill: ink });
  } else if (name === "eject") {
    // 移除曲谱：向上的三角形加底座，和导入导出同一套图形语言。
    vector(root, { name: "Icon/ejectTri", x: 0, y: 0, path: "M 7 0 L 14 8 L 0 8 Z", fill: ink });
    rect(root, { name: "Icon/ejectBase", x: 1, y: 11, w: 12, h: 2, fill: ink });
  } else if (name === "autoPlay") {
    // 自动演奏：音符加播放三角，表示系统按曲谱自动发声。
    ellipse(root, { name: "Icon/autoPlayHead", x: 0, y: 8, w: 5, h: 4, fill: ink });
    rect(root, { name: "Icon/autoPlayStem", x: 4, y: 1, w: 2, h: 9, fill: ink });
    vector(root, { name: "Icon/autoPlayTri", x: 8, y: 2, path: "M 0 0 L 6 4.5 L 0 9 Z", fill: ink });
  } else if (name === "rangeLoop") {
    // 区间练习：两条竖线是小节区间边界，中间朝左的三角表示弹完回到起点。
    rect(root, { name: "Icon/rangeLeft", x: 1, y: 1, w: 2, h: 12, fill: ink });
    rect(root, { name: "Icon/rangeRight", x: 11, y: 1, w: 2, h: 12, fill: ink });
    vector(root, { name: "Icon/rangeBack", x: 4, y: 3, path: "M 6 0 L 0 4 L 6 8 Z", fill: ink });
  }
  return root;
}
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
    leftOffset: 0,
    rightOffset: 0,
    leftAuto: false,
    rightAuto: false,
    assist: { transpose: false, sustain: "off", black: false, outOfScope: false, autoKeyVelocity: false },
    sustain: { mode: "off", active: false },
    manualPedal: false,
    sustainHeld: false,
    pedal: null
  }, o);
}

// 回放期间底部状态栏的两项跟录音事件里的踏板和延音状态。
const PLAYBACK_STATUS = { manualPedal: true, sustainHeld: true };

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
    hintShort: "等待目标音"
    // 等待模式演奏中不生成屏内提示卡：只保留左上信息行、目标行和第二排提示。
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
    pedal: PLAYBACK_STATUS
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
    pedal: PLAYBACK_STATUS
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
    pedal: PLAYBACK_STATUS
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
    hintShort: "自动演奏中"
    // 自动演奏不生成屏内提示卡：只保留左上信息行、目标行和第二排提示，下落音符不被遮挡。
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
    hintShort: "区间练习 1–4 小节"
    // 区间练习演奏中不生成屏内提示卡：区间范围写在目标行，轮数与回到起点写在信息行。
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
    hintShort: "回到区间起点"
    // 循环回起点同样不出卡片：信息行写第 2 轮，目标行写回到区间起点。
  }),

  // 辅助功能弹窗「全部开启」画板的背景主界面，只用于面板底图，不单独出画板。
  assistAllOn: mainState({
    keyStates: { 69: "target", 67: "down" },
    targetLine: "目标 A4",
    hint: "辅助功能已全部开启：自动升降调、持续延音、自动黑键、超范围自动代弹、自动按键力度",
    hintShort: "辅助功能 五项全部开启",
    leftAuto: true,
    rightAuto: true,
    assist: { transpose: true, sustain: "hold", black: true, outOfScope: true, autoKeyVelocity: true },
    sustain: { mode: "hold", active: true },
    sustainHeld: true
  })
};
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
// 模态面板通用组件：压暗层、木质面板、黄铜边框、面板按钮与列表行。
// 面板画在主界面之上，尺寸固定，1024×720 与 1440×900 下都能完整放下。

// 面板按钮：主操作用黄铜拉丝加深刻字，次操作用深木色加亮色丝印。
// 危险操作用深红木底加警示色描边和亮红丝印，不做黄铜高亮，避免诱导误点。
function panelButton(parent, o) {
  const theme = o.theme;
  const disabled = o.disabled === true;
  const danger = o.danger === true && !disabled;
  const primary = o.primary === true && !danger;
  const h = o.h || 40;
  const root = box(parent, {
    name: "PanelButton/" + o.label + (disabled ? "-disabled" : "") + (danger ? "-danger" : ""), x: o.x, y: o.y, w: o.w, h: h, radius: 6,
    fill: disabled
      ? gradV([stop(0, "#2E2015"), stop(1, "#1B130C")])
      : danger
        ? gradV([stop(0, "#3A1A14"), stop(1, "#22100C")])
        : primary
          ? gradV([stop(0, "#E7C97F"), stop(0.5, "#B88E3A"), stop(1, "#8A6A28")])
          : gradV([stop(0, "#3A2616"), stop(1, "#22150B")]),
    effects: [shadow("DROP_SHADOW", "#000000", 0.5, 0, 2, 4), shadow("INNER_SHADOW", "#000000", 0.35, 0, 1, 3)]
  });
  if (danger) {
    strokeRect(root, { name: "PanelButtonDangerEdge", x: 0, y: 0, w: o.w, h: h, radius: 6, stroke: solid("#E5484D", 0.9), strokeWeight: 2 });
  }
  text(root, o.label, {
    x: 0, middleY: Math.round(h / 2), width: o.w, align: "CENTER",
    size: 13, font: FONT.cjkMedium,
    fill: solid(disabled ? theme.silkMuted : danger ? "#FF9A9A" : primary ? theme.plateInk : theme.silk),
    name: "PanelButtonLabel/" + o.label
  });
  return root;
}

// 面板列表行：木质凹槽条。highlight 用于当前项，edge 用于冲突项描边。
function panelRow(parent, o) {
  const h = o.h || 40;
  const root = box(parent, {
    name: "PanelRow/" + (o.name || ""), x: o.x, y: o.y, w: o.w, h: h, radius: 5,
    fill: o.highlight
      ? gradV([stop(0, "#F5A623", 0.24), stop(1, "#F5A623", 0.10)])
      : gradV([stop(0, "#2B1D12"), stop(1, "#1E140C")]),
    effects: [shadow("INNER_SHADOW", "#000000", 0.6, 0, 1, 3)]
  });
  if (o.edge) {
    strokeRect(root, { name: "PanelRowEdge", x: 0, y: 0, w: o.w, h: h, radius: 5, stroke: solid(o.edge, 0.9), strokeWeight: 2 });
  }
  return root;
}

// 小键帽：面板里展示当前绑定的电脑键。
function keyCap(parent, o) {
  const w = o.w || 40;
  const h = o.h || 30;
  const cap = box(parent, {
    name: "KeyCap/" + o.label, x: o.x, y: o.y, w: w, h: h, radius: 5,
    fill: o.tone === "brass"
      ? gradV([stop(0, "#E7C97F"), stop(0.5, "#B88E3A"), stop(1, "#6E521C")])
      : gradV([stop(0, "#E2D9C6"), stop(0.5, "#F7F2E7"), stop(1, "#EDE5D5")]),
    effects: [shadow("DROP_SHADOW", "#000000", 0.5, 0, 2, 3)]
  });
  text(cap, o.label, {
    x: 0, middleY: Math.round(h / 2), width: w, align: "CENTER",
    size: 13, font: FONT.monoMedium,
    fill: solid(o.tone === "brass" ? THEME_A.plateInk : THEME_A.labelOnWhite),
    name: "KeyCapLabel/" + o.label
  });
  return cap;
}

// 模态面板：压暗层 + 木质面板 + 黄铜边框 + 标题与分隔线。
// 返回面板容器和内容区起点，内容区坐标相对面板左上角。
function modalPanel(parent, o) {
  const theme = o.theme;
  rect(parent, { name: "Scrim", x: 0, y: 0, w: o.frameW, h: o.frameH, fill: solid("#000000", o.scrim === undefined ? 0.62 : o.scrim) });
  const x = Math.round((o.frameW - o.w) / 2);
  const y = Math.round((o.frameH - o.h) / 2);
  const panel = woodPanel(parent, {
    name: "ModalPanel", x: x, y: y, w: o.w, h: o.h,
    tones: ["#7A4A22", "#63391A", "#45260F"], lines: Math.round(o.h / 2.5), bands: 5, seed: 61, radius: 10,
    effects: [shadow("DROP_SHADOW", "#000000", 0.8, 0, 12, 28), shadow("INNER_SHADOW", "#000000", 0.5, 0, 2, 8)]
  });
  strokeRect(panel, { name: "ModalBrassEdge", x: 0, y: 0, w: o.w, h: o.h, radius: 10, stroke: solid("#B88E3A", 0.9), strokeWeight: 2 });
  silk(panel, o.title, { x: 32, y: 24, size: 20, font: FONT.cjkBold, color: theme.silk });
  if (o.subtitle) silk(panel, o.subtitle, { x: 32, y: 56, size: 12, font: FONT.cjk, color: theme.silk });
  const dividerY = o.subtitle ? 82 : 58;
  rect(panel, { name: "ModalDivider", x: 32, y: dividerY, w: o.w - 64, h: 2, fill: gradH([stop(0, "#6E521C"), stop(0.5, "#F3DC9A"), stop(1, "#6E521C")]) });
  return { panel: panel, x: x, y: y, contentY: dividerY + 18, contentW: o.w - 64 };
}

// 面板底部按钮栏：次操作在左，主操作在右。
function panelFooter(panel, o) {
  const y = o.h - 64;
  let x = 32;
  (o.secondary || []).forEach((label) => {
    const disabled = (o.secondaryDisabled || []).indexOf(label) >= 0;
    panelButton(panel, { x: x, y: y, w: o.secondaryW || 120, label: label, theme: o.theme, disabled: disabled });
    x += (o.secondaryW || 120) + 12;
  });
  const primaryW = o.primaryW || 132;
  // 危险操作放在右侧同一位置，但换成警示样式，不做默认高亮。
  panelButton(panel, {
    x: o.w - 32 - primaryW, y: y, w: primaryW, label: o.primary, theme: o.theme,
    primary: o.primaryDanger !== true, danger: o.primaryDanger === true, disabled: o.primaryDisabled === true
  });
}

// 列表行里的小按钮：次级动作，禁用态写进节点名，检查直接读名字。
// 启用态底色比列表行的凹槽亮一档，加一圈黄铜细边；禁用态底色压暗，改用暗铜细边。
// 两种状态都画同样尺寸的外框，按钮在深色行和琥珀高亮行上看起来一样，
// 不会出现一行带底框、另一行只剩裸文字的情况。
// picked 用于一组互斥选项里的当前选中项，选中时换成黄铜底加深刻字，禁用态不显示选中。
function miniButton(parent, o) {
  const theme = o.theme;
  const h = o.h || 28;
  const disabled = o.disabled === true;
  const picked = o.picked === true && !disabled;
  const root = box(parent, {
    name: "MiniButton/" + o.name + (disabled ? "-disabled" : "") + (picked ? "-picked" : ""), x: o.x, y: o.y, w: o.w, h: h, radius: 5,
    fill: disabled
      ? gradV([stop(0, "#2A1E14"), stop(1, "#1B130C")])
      : picked
        ? gradV([stop(0, "#E7C97F"), stop(0.5, "#B88E3A"), stop(1, "#8A6A28")])
        : gradV([stop(0, "#4A3423"), stop(1, "#2C1E12")]),
    effects: [shadow("INNER_SHADOW", "#000000", 0.35, 0, 1, 3)]
  });
  strokeRect(root, {
    name: disabled ? "MiniButtonEdgeDisabled" : picked ? "MiniButtonEdgePicked" : "MiniButtonEdge", x: 0, y: 0, w: o.w, h: h, radius: 5,
    stroke: solid(disabled ? theme.ringOff : picked ? "#F3DC9A" : "#B88E3A", disabled ? 0.6 : picked ? 0.9 : 0.45), strokeWeight: 1
  });
  text(root, o.label, {
    x: 0, middleY: Math.round(h / 2), width: o.w, align: "CENTER",
    size: 12, font: FONT.cjkMedium,
    fill: solid(disabled ? theme.silkMuted : picked ? theme.plateInk : theme.silk),
    name: "MiniLabel/" + o.name
  });
  return root;
}

// 回放进度条：导轨、已播放填充和可拖动的滑珠。dim 用于不可用记录，glow 用于拖动定位。
function recordProgress(parent, o) {
  const ratio = o.ratio || 0;
  const fillW = Math.round(o.w * ratio);
  rect(parent, {
    name: "RecRail/" + o.id, x: o.x, y: o.y, w: o.w, h: 8, radius: 4,
    fill: gradV([stop(0, "#1A0E06"), stop(1, "#2E1A0C")]),
    effects: [shadow("INNER_SHADOW", "#000000", 0.9, 0, 2, 4)]
  });
  if (fillW > 0) {
    rect(parent, { name: "RecFill/" + o.id, x: o.x, y: o.y, w: fillW, h: 8, radius: 4, fill: gradV([stop(0, "#F3DC9A"), stop(1, "#B88E3A")]) });
  }
  ellipse(parent, {
    name: "RecBead/" + o.id, x: o.x + Math.round(o.w * ratio) - 10, y: o.y - 6, w: 20, h: 20,
    fill: o.dim ? solid("#4A3A22") : gradR([stop(0, "#FFF3C4"), stop(0.6, "#D8B25A"), stop(1, "#7C5B1F")]),
    effects: o.dim ? undefined : [shadow("DROP_SHADOW", "#000000", 0.7, 0, 3, 5)].concat(o.glow ? [shadow("DROP_SHADOW", "#FFB347", 0.8, 0, 0, 8)] : [])
  });
}
// 辅助功能配置弹窗：统一管理自动升降调、延音模式、自动黑键、超范围自动代弹和自动按键力度。
// 五个配置项各用一个独立 select：每个 select 只控制对应功能，不影响其他辅助功能的组合开启。
// 所有辅助功能默认关闭；Q、E、逗号、句号和空格只产生当次手动控制效果，不改变这里的选中项。
// 自动按键力度开启后，手弹力度按谱面三级取音，并覆盖 Shift 轻弹与鼠标落点；底部状态栏仍只显示手动踏板和延音保持两项。

const ASSIST_PANEL = { w: 620, h: 696 };

// 开关型配置项的两个选项。延音模式用自己的三档。
const ASSIST_ON_OFF = [
  { id: "off", label: "关闭" },
  { id: "on", label: "开启" }
];

const ASSIST_ROWS = [
  { id: "transpose", title: "自动升降调", desc: "按曲谱目标音高调整左右手有效映射，实际发声与曲谱一致", options: ASSIST_ON_OFF },
  { id: "sustain", title: "延音模式", desc: "三档可选；手动空格可以叠加", options: SUSTAIN_MODES },
  { id: "black", title: "自动黑键", desc: "曲谱目标中的黑键由系统自动发声，用户只负责白键", options: ASSIST_ON_OFF },
  { id: "outOfScope", title: "超范围自动代弹", desc: "关闭时另一只手补位与满载兜底；开启后直接自动代弹。", options: ASSIST_ON_OFF },
  { id: "autoKeyVelocity", title: "自动按键力度", desc: "开启后手弹力度按谱面三级取音，覆盖 Shift 与鼠标落点", options: ASSIST_ON_OFF }
];

// 五项全部开启时各自的选中值。
const ASSIST_ALL_ON = { transpose: "on", sustain: "hold", black: "on", outOfScope: "on", autoKeyVelocity: "on" };

// select 尺寸。五行统一宽度，展开的菜单与 select 等宽。
const ASSIST_SELECT_W = 168;
const ASSIST_SELECT_H = 36;

// 行高 76、行距 88 沿用旧版，面板高度按新增的一行自然扩展。
// 说明区从第五行下方开始，行距 22，保证 1024×720 下面板和「完成」按钮都完整可见。
const ASSIST_ROW_H = 76;
const ASSIST_ROW_PITCH = 88;
const ASSIST_NOTE_Y = 440;
const ASSIST_NOTE_PITCH = 22;

// 面板底部说明。三级取音占两行，其余规则各占一行。
const ASSIST_NOTES = [
  "五个配置项各用一个独立 select，互不影响组合开启；手动操作不改变选中项。",
  "自动按键力度开启后覆盖 Shift 轻弹与鼠标落点，手弹按三级取音：",
  "当前目标组同音 → 当前时间窗同音（重叠取最近开始）→ 80 兜底。",
  "辅助功能只调整运行时有效映射，不改写曲谱音高、实际录制音高和已保存的自定义映射。"
];

// variant 为 "allOn" 时五项全部开启；"sustainOpen" 时延音模式的 select 展开；否则五项全部关闭。
function buildAssistPanel(page, name, w, h, variant) {
  const allOn = variant === "allOn";
  const openSustain = variant === "sustainOpen";
  const holder = buildMain(page, name, w, h, allOn ? "assistAllOn" : "free");
  const m = modalPanel(holder, {
    theme: THEME_A, frameW: w, frameH: h, w: ASSIST_PANEL.w, h: ASSIST_PANEL.h,
    title: "辅助功能",
    subtitle: "统一管理自动升降调、延音模式、自动黑键、超范围自动代弹和自动按键力度；默认全部关闭。"
  });
  const panel = m.panel;
  const rowW = ASSIST_PANEL.w - 64;
  ASSIST_ROWS.forEach(function (row, i) {
    const y = m.contentY + i * ASSIST_ROW_PITCH;
    const rowNode = panelRow(panel, { name: row.id, x: 32, y: y, w: rowW, h: ASSIST_ROW_H });
    text(rowNode, row.title, { x: 16, y: 14, size: 14, font: FONT.cjkMedium, fill: solid(THEME_A.silk), name: "AssistTitle/" + row.id });
    text(rowNode, row.desc, { x: 16, y: 40, size: 12, font: FONT.cjk, fill: solid(THEME_A.silk), name: "AssistDesc/" + row.id });
    selectBox(rowNode, {
      name: row.id, x: rowW - 16 - ASSIST_SELECT_W, y: 20, w: ASSIST_SELECT_W, h: ASSIST_SELECT_H,
      options: row.options, value: allOn ? ASSIST_ALL_ON[row.id] : row.options[0].id,
      open: openSustain && row.id === "sustain", theme: THEME_A
    });
  });
  // 展开的下拉菜单最后画，保证浮在所有行之上。菜单在延音行下方展开，不超出弹窗。
  if (openSustain) {
    const row = ASSIST_ROWS[1];
    selectMenu(panel, {
      name: row.id, x: 32 + rowW - 16 - ASSIST_SELECT_W, y: m.contentY + ASSIST_ROW_PITCH + 20 + ASSIST_SELECT_H + 4,
      w: ASSIST_SELECT_W, itemH: 32, options: row.options, value: row.options[0].id, theme: THEME_A
    });
  }
  ASSIST_NOTES.forEach(function (note, i) {
    silk(panel, note, { x: 32, y: m.contentY + ASSIST_NOTE_Y + i * ASSIST_NOTE_PITCH, size: 12, font: FONT.cjk, color: THEME_A.silk });
  });
  panelFooter(panel, { theme: THEME_A, w: ASSIST_PANEL.w, h: ASSIST_PANEL.h, secondary: [], primary: "完成" });
  return holder;
}
// 区间练习设置弹窗：选择起始小节和结束小节，只练习并判定区间内的目标组。
// 区间限制在曲谱实际小节范围内，超出范围的选项不出现；起始大于结束时结束小节自动收敛为起始小节，收敛后只给说明提示，不做报错。
// 弹完区间最后一组后自动回到起始小节的目标起点，轮与轮之间不触发 3 秒倒计时。

const RANGE_PANEL = { w: 560, h: 420 };

// 曲谱小节候选。示例曲谱共 12 小节，3/4 拍；超出实际小节范围的选项不出现。
const RANGE_BAR_TOTAL = 12;
const RANGE_BAR_OPTIONS = [];
for (let i = 1; i <= RANGE_BAR_TOTAL; i++) {
  RANGE_BAR_OPTIONS.push({ id: String(i), label: "第 " + i + " 小节" });
}

// 默认区间是第 1 到第 4 小节。收敛示例是起始第 8 小节、结束第 4 小节，结束小节收敛为第 8 小节，两个下拉框都显示收敛后的合法值。
const RANGE_DEFAULT = { start: "1", end: "4" };
const RANGE_INVALID = { start: "8", end: "4" };

// variant 为 "invalid" 时演示范围自动收敛；否则是默认区间。
function buildRangePanel(page, name, w, h, variant) {
  const clamped = variant === "invalid";
  const picked = clamped ? RANGE_INVALID : RANGE_DEFAULT;
  const start = picked.start;
  const end = clamped ? picked.start : picked.end;
  const holder = buildMain(page, name, w, h, "free");
  const m = modalPanel(holder, {
    theme: THEME_A, frameW: w, frameH: h, w: RANGE_PANEL.w, h: RANGE_PANEL.h,
    title: "区间练习",
    subtitle: "只练习并判定所选小节区间内的目标组；弹完最后一组自动回到起始小节。"
  });
  const panel = m.panel;
  const rowW = RANGE_PANEL.w - 64;
  const rows = [
    { id: "start", title: "起始小节", desc: "区间第一组所在的小节", value: start },
    { id: "end", title: "结束小节", desc: "弹完这一小节的最后一组后回到起始小节", value: end }
  ];
  rows.forEach(function (row, i) {
    const y = m.contentY + i * 76;
    // 收敛后两个下拉框都是合法值，行上不加任何错误描边。
    const rowNode = panelRow(panel, {
      name: row.id, x: 32, y: y, w: rowW, h: 64
    });
    text(rowNode, row.title, { x: 16, y: 12, size: 14, font: FONT.cjkMedium, fill: solid(THEME_A.silk), name: "RangeTitle/" + row.id });
    text(rowNode, row.desc, { x: 16, y: 38, size: 12, font: FONT.cjk, fill: solid(THEME_A.silk), name: "RangeDesc/" + row.id });
    selectBox(rowNode, {
      name: row.id, x: rowW - 16 - 168, y: 14, w: 168, h: 36,
      options: RANGE_BAR_OPTIONS, value: row.value, theme: THEME_A
    });
  });
  // 循环提示与范围说明固定在两行下面，发生自动收敛时再补一行琥珀色说明提示。
  const noteY = m.contentY + 160;
  silk(panel, "循环：弹完第 " + end + " 小节最后一组后自动回到第 " + start + " 小节，轮与轮之间不倒计时。", {
    x: 32, y: noteY, size: 12, font: FONT.cjk, color: THEME_A.silk, name: "RangeLoopNote"
  });
  silk(panel, "曲谱：小步舞曲 · 3/4 拍 · 共 " + RANGE_BAR_TOTAL + " 小节；超出范围的选项不可选。", {
    x: 32, y: noteY + 24, size: 12, font: FONT.cjk, color: THEME_A.silk, name: "RangeScopeNote"
  });
  if (clamped) {
    // 复用既有琥珀色，不新增色值；N 取画板上结束小节下拉框实际显示的收敛值。
    silk(panel, "已自动调整结束小节为第 " + end + " 小节", {
      x: 32, y: noteY + 48, size: 12, font: FONT.cjkMedium, color: THEME_A.modeInk, name: "RangeClampNote"
    });
  }
  panelFooter(panel, { theme: THEME_A, w: RANGE_PANEL.w, h: RANGE_PANEL.h, secondary: ["取消"], primary: "开始练习" });
  return holder;
}
// 自定义映射面板与按键捕获面板。
// 24 个音符键按音高排列，左手 C3–B3、右手 C4–B4，保留控制键单独成组，冲突项标红并给出两个解决方向。

const LEFT_NOTE_ORDER = ["C3", "C#3", "D3", "D#3", "E3", "F3", "F#3", "G3", "G#3", "A3", "A#3", "B3"];
const RIGHT_NOTE_ORDER = ["C4", "C#4", "D4", "D#4", "E4", "F4", "F#4", "G4", "G#4", "A4", "A#4", "B4"];

// 音名 → 电脑键，反查当前绑定。
function noteKeyTable(plan) {
  const table = {};
  for (const hand of [plan.left, plan.right]) {
    for (const key of Object.keys(hand)) table[hand[key]] = key;
  }
  return table;
}

// 画一组 12 个音符键，6 列 2 行。conflict 是标红的音名，capturing 是正在捕获的音名。
function mappingGroup(panel, o) {
  const theme = o.theme;
  const table = o.table;
  silk(panel, o.title, { x: 32, y: o.y, size: 13, font: FONT.cjkMedium, color: theme.silk });
  o.notes.forEach((note, i) => {
    const col = i % 6;
    const row = Math.floor(i / 6);
    const x = 32 + col * 120;
    const y = o.y + 24 + row * 56;
    const rowName = note + (o.conflict === note ? "-conflict" : o.capturing === note ? "-capturing" : "");
    const rowNode = panelRow(panel, {
      name: rowName, x: x, y: y, w: 112, h: 52,
      highlight: o.capturing === note,
      edge: o.conflict === note ? "#E5484D" : null
    });
    text(rowNode, note, { x: 10, middleY: 26, size: 13, font: FONT.mono, fill: solid(theme.silk), name: "MapNote/" + note });
    const key = table[note] || "?";
    keyCap(rowNode, { x: 62, y: 11, w: 40, h: 30, label: key });
  });
}

// 画保留控制键一组。五个控制键排成 3 列 2 行，每行三项位。
function controlGroup(panel, o) {
  const theme = o.theme;
  silk(panel, "保留控制键", { x: 32, y: o.y, size: 13, font: FONT.cjkMedium, color: theme.silk });
  CONTROL_KEYS.forEach((info, i) => {
    const x = 32 + (i % 3) * 242;
    const y = o.y + 24 + Math.floor(i / 3) * 60;
    const rowNode = panelRow(panel, { name: info.glyph, x: x, y: y, w: 232, h: 52 });
    keyCap(rowNode, { x: 10, y: 11, w: 56, h: 30, label: info.glyph, tone: "brass" });
    text(rowNode, info.label, { x: 76, y: 10, size: 13, font: FONT.cjkMedium, fill: solid(theme.silk), name: "ControlLabel/" + info.glyph });
    text(rowNode, info.hint, { x: 76, y: 30, size: 12, font: FONT.cjk, fill: solid(theme.silk), name: "ControlHint/" + info.glyph });
  });
}

// 自定义映射面板：24 个音符键与 5 个保留控制键，可逐键改绑。
function buildMappingPanel(page, name, w, h) {
  const plan = MAPPING_PLANS[0];
  const table = noteKeyTable(plan);
  const holder = buildMain(page, name, w, h, "free");
  const m = modalPanel(holder, {
    theme: THEME_A, frameW: w, frameH: h, w: 780, h: 620,
    title: "自定义映射", subtitle: "逐键改绑，保存在本机，刷新后保留。空格、Q、E、逗号和句号是保留控制键，音符键不能占用。"
  });
  mappingGroup(m.panel, { theme: THEME_A, title: "左手 " + handRangeText(LEFT_BASE, 0), y: m.contentY, notes: LEFT_NOTE_ORDER, table: table });
  mappingGroup(m.panel, { theme: THEME_A, title: "右手 " + handRangeText(RIGHT_BASE, 0), y: m.contentY + 144, notes: RIGHT_NOTE_ORDER, table: table });
  controlGroup(m.panel, { theme: THEME_A, y: m.contentY + 288 });
  panelFooter(m.panel, { theme: THEME_A, w: 780, h: 620, secondary: ["恢复默认"], primary: "完成" });
  return holder;
}

// 按键捕获面板：正在等待新键输入，冲突项标红并给出两个解决方向。
function buildCapturePanel(page, name, w, h) {
  const plan = MAPPING_PLANS[0];
  const table = noteKeyTable(plan);
  const holder = buildMain(page, name, w, h, "free");
  const m = modalPanel(holder, {
    theme: THEME_A, frameW: w, frameH: h, w: 780, h: 690,
    title: "按键捕获", subtitle: "正在为 F#4 等待新键，按下要绑定的键。"
  });
  // 冲突提示条：说明冲突原因和两个可执行方向。
  const alert = box(m.panel, {
    name: "ConflictAlert", x: 32, y: m.contentY, w: 716, h: 58, radius: 6,
    fill: gradV([stop(0, "#3A1512"), stop(1, "#26100E")]),
    effects: [shadow("INNER_SHADOW", "#000000", 0.6, 0, 1, 4)]
  });
  strokeRect(alert, { name: "ConflictEdge", x: 0, y: 0, w: 716, h: 58, radius: 6, stroke: solid("#E5484D", 0.9), strokeWeight: 2 });
  icon(alert, "warn", { x: 16, y: 22, color: "#FF9A9A" });
  silk(alert, "键 I 已被 E4 占用", { x: 42, y: 10, size: 13, font: FONT.cjkBold, color: "#FF9A9A" });
  silk(alert, "先释放 E4 的绑定，再绑定 F#4。", { x: 42, y: 32, size: 12, font: FONT.cjk, color: THEME_A.silk });

  mappingGroup(m.panel, { theme: THEME_A, title: "左手 " + handRangeText(LEFT_BASE, 0), y: m.contentY + 74, notes: LEFT_NOTE_ORDER, table: table });
  mappingGroup(m.panel, { theme: THEME_A, title: "右手 " + handRangeText(RIGHT_BASE, 0), y: m.contentY + 218, notes: RIGHT_NOTE_ORDER, table: table, conflict: "E4", capturing: "F#4" });
  controlGroup(m.panel, { theme: THEME_A, y: m.contentY + 362 });
  panelFooter(m.panel, { theme: THEME_A, w: 780, h: 690, secondary: ["取消"], primary: "完成" });
  return holder;
}
// 曲谱导入面板、轨道声部选择面板与单轨分割点面板。

const BUILTIN_SCORES = [
  { title: "小步舞曲", meta: "MIDI · 2 轨 · 96 BPM" },
  { title: "卡农", meta: "MusicXML · 3 声部 · 60 BPM" },
  { title: "欢乐颂", meta: "MIDI · 2 轨 · 108 BPM" }
];

// assign 是这条轨道的演奏分配：左手、右手或自动分配。不含钢琴音高的轨道不分配。
const SCORE_TRACKS = [
  { name: "右手旋律", notes: "428 音符", range: "C4–C6", picked: true, disabled: false, assign: "right" },
  { name: "左手伴奏", notes: "612 音符", range: "C2–C5", picked: true, disabled: false, assign: "left" },
  { name: "弦乐铺底", notes: "1204 音符", range: "C3–G5", picked: false, disabled: false, assign: "auto" },
  { name: "打击乐", notes: "96 音符", range: "不含钢琴音高", picked: false, disabled: true, assign: null }
];

const ASSIGN_OPTIONS = [
  { id: "left", label: "左手" },
  { id: "right", label: "右手" },
  { id: "auto", label: "自动" }
];

// 曲谱导入：拖拽区、格式说明、内置示例和错误提示。
function buildImportPanel(page, name, w, h) {
  const holder = buildMain(page, name, w, h, "free");
  const m = modalPanel(holder, {
    theme: THEME_A, frameW: w, frameH: h, w: 760, h: 560,
    title: "导入曲谱", subtitle: "支持 MIDI 与 MusicXML，统一转成下落音符，不显示五线谱。"
  });
  const panel = m.panel;
  // 拖拽区：木质凹槽加黄铜描边。
  const drop = box(panel, {
    name: "DropZone", x: 32, y: m.contentY, w: 716, h: 150, radius: 8,
    fill: gradV([stop(0, "#2B1D12"), stop(1, "#1E140C")]),
    effects: [shadow("INNER_SHADOW", "#000000", 0.7, 0, 2, 6)]
  });
  strokeRect(drop, { name: "DropZoneEdge", x: 0, y: 0, w: 716, h: 150, radius: 8, stroke: solid("#B88E3A", 0.9), strokeWeight: 2 });
  icon(drop, "import", { x: 351, y: 34, color: THEME_A.silk });
  silk(drop, "把 MIDI 或 MusicXML 文件拖到这里", { x: 0, y: 62, width: 716, align: "CENTER", size: 14, font: FONT.cjkMedium, color: THEME_A.silk });
  silk(drop, "或者点「选择文件」从本机挑一个", { x: 0, y: 88, width: 716, align: "CENTER", size: 12, font: FONT.cjk, color: THEME_A.silk });
  panelButton(drop, { x: 298, y: 108, w: 120, h: 32, label: "选择文件", theme: THEME_A });

  silk(panel, "格式说明", { x: 32, y: m.contentY + 166, size: 13, font: FONT.cjkMedium, color: THEME_A.silk });
  silk(panel, "两种格式都会先解析成音符与轨道，再转成下落音符。解析失败时会提示原因，可以重新选择文件。", { x: 32, y: m.contentY + 190, size: 12, font: FONT.cjk, color: THEME_A.silk });

  silk(panel, "内置示例", { x: 32, y: m.contentY + 226, size: 13, font: FONT.cjkMedium, color: THEME_A.silk });
  BUILTIN_SCORES.forEach((item, i) => {
    const x = 32 + i * 242;
    const row = panelRow(panel, { name: item.title, x: x, y: m.contentY + 250, w: 232, h: 52 });
    text(row, item.title, { x: 12, y: 9, size: 13, font: FONT.cjkMedium, fill: solid(THEME_A.silk), name: "ScoreTitle/" + item.title });
    text(row, item.meta, { x: 12, y: 30, size: 12, font: FONT.cjk, fill: solid(THEME_A.silk), name: "ScoreMeta/" + item.title });
  });

  silk(panel, "导入后会先进入轨道与声部选择，再开始演奏。", { x: 32, y: m.contentY + 322, size: 12, font: FONT.cjk, color: THEME_A.silk });
  panelFooter(panel, { theme: THEME_A, w: 760, h: 560, secondary: ["取消"], primary: "导入" });
  return holder;
}

// 轨道与声部选择：MIDI 轨道与 MusicXML 声部统一选择，不含钢琴音高的轨道置灰。
// 每条选中的轨道指定左手、右手或自动分配；单轨曲谱不在这里分配，改走单轨分割点。
function buildTrackPanel(page, name, w, h) {
  const holder = buildMain(page, name, w, h, "free");
  const m = modalPanel(holder, {
    theme: THEME_A, frameW: w, frameH: h, w: 860, h: 560,
    title: "选择轨道与声部", subtitle: "MIDI 轨道和 MusicXML 声部在这里统一选择，不含钢琴音高的轨道不能选。每条选中的轨道指定左手、右手或自动分配。"
  });
  const panel = m.panel;
  const ROW_W = 796;
  SCORE_TRACKS.forEach((track, i) => {
    const y = m.contentY + i * 60;
    const row = panelRow(panel, {
      name: track.name, x: 32, y: y, w: ROW_W, h: 52,
      highlight: track.picked,
      edge: track.picked ? "#B88E3A" : null
    });
    // 勾选标记：已选画对勾，未选画空心环，禁用画暗环。
    if (track.picked) {
      icon(row, "check", { x: 14, y: 19, color: THEME_A.silk });
    } else {
      ring(row, { name: "PickRing", x: 14, y: 19, w: 14, h: 14, stroke: solid(track.disabled ? "#5A4A36" : THEME_A.silk), strokeWeight: 2 });
    }
    // 禁用行用弱化丝印，已选行压在琥珀高亮上用更亮的字色，保证都能读清。
    const ink = track.disabled ? THEME_A.silkMuted : track.picked ? THEME_A.labelOnTint : THEME_A.silk;
    text(row, track.name, { x: 40, middleY: 26, size: 13, font: FONT.cjkMedium, fill: solid(ink), name: "TrackName/" + track.name });
    text(row, track.notes, { x: 104, middleY: 26, size: 12, font: FONT.mono, fill: solid(ink), name: "TrackNotes/" + track.name });
    text(row, track.range, { x: 176, middleY: 26, size: 12, font: FONT.mono, fill: solid(ink), name: "TrackRange/" + track.name });
    text(row, "分配", { x: 266, middleY: 26, size: 12, font: FONT.cjk, fill: solid(ink), name: "AssignLabel/" + track.name });
    // 三个分配按钮互斥，选中项换成黄铜底。不含钢琴音高的轨道三个按钮都禁用。
    ASSIGN_OPTIONS.forEach((opt, j) => {
      miniButton(row, {
        name: track.name + "/" + opt.id, label: opt.label, x: 300 + j * 58, y: 13, w: 52, h: 26,
        picked: track.assign === opt.id, disabled: track.disabled, theme: THEME_A
      });
    });
    text(row, track.disabled ? "不可选" : track.picked ? "已选" : "可选择", { x: ROW_W - 14 - 90, middleY: 26, width: 90, align: "RIGHT", size: 12, font: FONT.cjk, fill: solid(ink), name: "TrackState/" + track.name });
  });

  silk(panel, "至少选一条含钢琴音高的轨道才能开始演奏。", { x: 32, y: m.contentY + 250, size: 12, font: FONT.cjk, color: THEME_A.silk });
  silk(panel, "已选 2 条，共 1040 音符，音域 C2–C6。", { x: 32, y: m.contentY + 274, size: 12, font: FONT.cjk, color: THEME_A.silk });
  silk(panel, "自动分配按音符实际音高分手；单轨曲谱不走这里，改在单轨分割点里设置。", { x: 32, y: m.contentY + 298, size: 12, font: FONT.cjk, color: THEME_A.silk });
  panelFooter(panel, { theme: THEME_A, w: 860, h: 560, secondary: ["取消"], primary: "开始演奏" });
  return holder;
}

// 单轨分割点：低于分割点的音符给左手，分割点及以上的给右手。分割点允许调整。
const SPLIT_PANEL = { w: 760, h: 420 };
const SPLIT_DEFAULT = "C4";

// 白键条上从 C2 到 C6 的白键名，用来画分割点示意。
function splitWhiteNames() {
  const names = [];
  for (let oct = 2; oct <= 5; oct++) {
    for (const n of ["C", "D", "E", "F", "G", "A", "B"]) names.push(n + oct);
  }
  names.push("C6");
  return names;
}

function buildSplitPanel(page, name, w, h) {
  const holder = buildMain(page, name, w, h, "free");
  const m = modalPanel(holder, {
    theme: THEME_A, frameW: w, frameH: h, w: SPLIT_PANEL.w, h: SPLIT_PANEL.h,
    title: "单轨分割点", subtitle: "单轨曲谱按分割点把音符分给左右手。低于分割点的音符给左手，分割点及以上的给右手。"
  });
  const panel = m.panel;
  const stripW = SPLIT_PANEL.w - 64;
  const names = splitWhiteNames();
  const keyW = Math.floor(stripW / names.length);
  const stripY = m.contentY + 20;
  const strip = box(panel, { name: "SplitStrip", x: 32, y: stripY, w: stripW, h: 70, radius: 6, fill: solid(THEME_A.keyGap) });
  names.forEach((nm, i) => {
    rect(strip, {
      name: "SplitKey/" + nm, x: i * keyW, y: 0, w: keyW - 1, h: 69,
      fill: gradV([stop(0, "#E2D9C6"), stop(0.8, "#F7F2E7"), stop(1, "#EDE5D5")]), radii: [1, 1, 4, 4]
    });
    // 只在每个 C 上印音名，其余白键留空，避免 24px 宽的键面挤字。
    if (nm.charAt(0) === "C") {
      text(strip, nm, { x: i * keyW, y: 48, width: keyW - 1, align: "CENTER", size: 12, font: FONT.mono, fill: solid(THEME_A.noteInk), name: "SplitNote/" + nm });
    }
  });
  // 分割点标记：竖线加黄铜滑块，默认落在 C4。
  const markerX = 32 + names.indexOf(SPLIT_DEFAULT) * keyW;
  rect(panel, { name: "SplitMarker", x: markerX - 1, y: stripY - 6, w: 3, h: 82, fill: solid(THEME_A.ledOn) });
  rect(panel, {
    name: "SplitHandle", x: markerX - 12, y: stripY - 18, w: 24, h: 14, radius: 4,
    fill: gradV([stop(0, "#E7C97F"), stop(1, "#8A6A28")]), effects: [shadow("DROP_SHADOW", "#000000", 0.6, 0, 2, 4)]
  });

  silk(panel, "当前分割点 C4 · 左手 C2–B3 · 右手 C4–C6", { x: 32, y: stripY + 86, size: 13, font: FONT.cjkMedium, color: THEME_A.silk, name: "SplitValue" });
  panelButton(panel, { x: 32, y: stripY + 116, w: 150, h: 36, label: "向左移动一个白键", theme: THEME_A });
  panelButton(panel, { x: 194, y: stripY + 116, w: 150, h: 36, label: "向右移动一个白键", theme: THEME_A });
  silk(panel, "每次移动一个白键，范围 C2–C6。", { x: 360, y: stripY + 124, size: 12, font: FONT.cjk, color: THEME_A.silk });
  silk(panel, "和弦按每个音的实际音高分手：C3 给左手，C6 给右手。", { x: 32, y: stripY + 168, size: 12, font: FONT.cjk, color: THEME_A.silk });
  silk(panel, "分割点只影响这条曲谱的分手结果，不改写曲谱音高。", { x: 32, y: stripY + 192, size: 12, font: FONT.cjk, color: THEME_A.silk });
  panelFooter(panel, { theme: THEME_A, w: SPLIT_PANEL.w, h: SPLIT_PANEL.h, secondary: ["取消"], primary: "确认分割点" });
  return holder;
}
// 录制完成与命名面板、空白录音提示面板。
// 录制完成后直接在弹窗里命名并保存，不再当场导出；导出统一在录音记录列表里通过下拉入口发起。

const RECORD_STATS = [
  { label: "时长", value: "00:56" },
  { label: "音符", value: "1042" },
  { label: "轨道", value: "2" }
];

// 面板宽度固定，高度按变体内容计算。三种变体共用统计、命名输入和说明，只在顶部多一段提示。
const RECORD_PANEL_W = 660;
const RECORD_ALERT_H = 58;
const RECORD_STAT_H = 72;
const RECORD_INPUT_H = 48;

// 命名输入框和说明：命名规则、字数统计、容量估算和丢失提示都内嵌在录制完成弹窗里。
function recordNamingBlock(panel, o) {
  const y = o.y;
  const inputW = RECORD_PANEL_W - 64;
  const input = panelRow(panel, { name: "SaveName", x: 32, y: y, w: inputW, h: RECORD_INPUT_H, edge: "#B88E3A" });
  text(input, SAVE_DEFAULT_NAME, { x: 14, middleY: 24, size: 13, font: FONT.cjkMedium, fill: solid(THEME_A.silk), name: "SaveNameText" });
  text(input, SAVE_DEFAULT_NAME.length + " / " + NAME_MAX, { x: inputW - 14 - 80, middleY: 24, width: 80, align: "RIGHT", size: 12, font: FONT.mono, fill: solid(THEME_A.silkMuted), name: "SaveNameCount" });
  let next = y + 60;
  silk(panel, "名称最长 " + NAME_MAX + " 个字符，去掉首尾空白后不能为空。", { x: 32, y: next, size: 12, font: FONT.cjk, color: THEME_A.silk });
  next += 24;
  silk(panel, usageText(o.usage), { x: 32, y: next, size: 12, font: FONT.cjk, color: THEME_A.silk, name: "CapacityText" });
  next += 24;
  silk(panel, "清除站点数据或使用隐私浏览可能导致记录丢失。", { x: 32, y: next, size: 12, font: FONT.cjk, color: THEME_A.silk });
  next += 24;
  if (o.blocked) {
    silk(panel, "达到上限后不会自动删除旧记录。", { x: 32, y: next, size: 12, font: FONT.cjk, color: THEME_A.silk });
    next += 24;
  }
  return next;
}

// 录制完成与命名：统计、命名输入、说明和两个动作。variant 为 save、capacity 或 persist。
function buildRecordDonePanel(page, name, w, h, variant) {
  const kind = variant || "save";
  const blocked = kind === "capacity";
  const persist = kind === "persist";
  const holder = buildMain(page, name, w, h, "free");
  const contentH = RECORD_STAT_H + 16 + RECORD_INPUT_H + 12 + 72 + (blocked ? 24 : 0);
  const panelH = 100 + (blocked || persist ? RECORD_ALERT_H + 12 : 0) + contentH + 80;
  const m = modalPanel(holder, {
    theme: THEME_A, frameW: w, frameH: h, w: RECORD_PANEL_W, h: panelH,
    title: "录制完成",
    subtitle: "记录保存在本机，刷新或重新打开后仍在。导出在录音记录里进行。"
  });
  const panel = m.panel;
  let y = m.contentY;
  if (blocked || persist) {
    const alert = box(panel, {
      name: "SaveAlert", x: 32, y: y, w: RECORD_PANEL_W - 64, h: RECORD_ALERT_H, radius: 6,
      fill: gradV([stop(0, blocked ? "#3A1512" : "#2E2015"), stop(1, blocked ? "#26100E" : "#1E140C")]),
      effects: [shadow("INNER_SHADOW", "#000000", 0.6, 0, 1, 4)]
    });
    strokeRect(alert, { name: "SaveAlertEdge", x: 0, y: 0, w: RECORD_PANEL_W - 64, h: RECORD_ALERT_H, radius: 6, stroke: solid(blocked ? "#E5484D" : "#B88E3A", 0.9), strokeWeight: 2 });
    icon(alert, "warn", { x: 16, y: 22, color: blocked ? "#FF9A9A" : THEME_A.silk });
    silk(alert, blocked ? "已达到 " + LIBRARY_USAGE.maxCount + " 条上限" : "浏览器未允许持久保留站点数据", { x: 42, y: 10, size: 13, font: FONT.cjkBold, color: blocked ? "#FF9A9A" : THEME_A.silk });
    silk(alert, blocked ? "先到录音记录里导出或删除旧记录，再保存这次演奏。" : "存储空间紧张时记录可能被清理，建议及时导出。", { x: 42, y: 32, size: 12, font: FONT.cjk, color: THEME_A.silk });
    y += RECORD_ALERT_H + 12;
  }
  RECORD_STATS.forEach((stat, i) => {
    const x = 32 + i * 203;
    const cell = panelRow(panel, { name: stat.label, x: x, y: y, w: 190, h: RECORD_STAT_H });
    text(cell, stat.label, { x: 0, y: 12, width: 190, align: "CENTER", size: 12, font: FONT.cjk, fill: solid(THEME_A.silk), name: "StatLabel/" + stat.label });
    text(cell, stat.value, { x: 0, y: 34, width: 190, align: "CENTER", size: 20, font: FONT.monoMedium, fill: solid(THEME_A.silk), name: "StatValue/" + stat.label });
  });
  y += RECORD_STAT_H + 16;
  recordNamingBlock(panel, { y: y, usage: blocked ? LIBRARY_USAGE_FULL : LIBRARY_USAGE, blocked: blocked });
  panelFooter(panel, {
    theme: THEME_A, w: RECORD_PANEL_W, h: panelH,
    secondary: blocked ? ["丢弃", "管理记录"] : ["丢弃"],
    primary: "保存记录",
    primaryDisabled: blocked
  });
  return holder;
}

// 空白录音提示：没有检测到任何按键时给出两个选择。首版不再当场导出，所以第二个动作是放弃这次录音。
function buildEmptyRecordPanel(page, name, w, h) {
  const holder = buildMain(page, name, w, h, "free");
  const m = modalPanel(holder, {
    theme: THEME_A, frameW: w, frameH: h, w: 560, h: 340,
    title: "没有录到演奏", subtitle: "这次录制里没有检测到任何按键。"
  });
  const panel = m.panel;
  const alert = box(panel, {
    name: "EmptyRecordNote", x: 32, y: m.contentY, w: 496, h: 74, radius: 6,
    fill: gradV([stop(0, "#2B1D12"), stop(1, "#1E140C")]),
    effects: [shadow("INNER_SHADOW", "#000000", 0.6, 0, 1, 4)]
  });
  icon(alert, "warn", { x: 16, y: 30, color: THEME_A.silk });
  silk(alert, "本次没有录到音符，没有可保存的录音", { x: 42, y: 16, size: 13, font: FONT.cjkBold, color: THEME_A.silk });
  silk(alert, "可以继续录制，或者放弃这次录音。", { x: 42, y: 40, size: 12, font: FONT.cjk, color: THEME_A.silk });
  panelFooter(panel, { theme: THEME_A, w: 560, h: 340, secondary: ["放弃录音"], primary: "继续录制" });
  return holder;
}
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
// 录音保存与管理：保存命名、记录列表、空列表、重命名、删除确认、容量不足、持久化风险和记录不可用。
// 记录只保存音符与踏板事件，回放按事件实时合成，导出按事件离线渲染，这里只画界面。
// 回放的播放、暂停、续播、停止和进度拖动只在主舞台曲谱屏进行；列表只提供「回放」入口。

// 命名规则：后缀固定 16 个字符，前缀最多 24 个字符，总长不超过 40 个字符。
const NAME_MAX = 40;
const NAME_SUFFIX_LEN = 16;
const NAME_PREFIX_MAX = NAME_MAX - NAME_SUFFIX_LEN;
const NAME_FALLBACK = "未命名曲谱";
const NAME_FREE = "自由演奏";

// 默认名称：已加载曲谱用 <曲谱名>_YYYYMMDD_HHmmss，纯自由演奏用 自由演奏_YYYYMMDD_HHmmss。
// 曲谱名拼上后缀超过 40 个字符时，只留前 24 个字符并去掉末尾空白，后缀保持完整。
function defaultRecordName(kind, title, stamp) {
  let prefix = kind === "free" ? NAME_FREE : (title || "").trim();
  if (!prefix) prefix = NAME_FALLBACK;
  if (prefix.length > NAME_PREFIX_MAX) prefix = prefix.slice(0, NAME_PREFIX_MAX);
  prefix = prefix.replace(/\s+$/, "");
  if (!prefix) prefix = NAME_FALLBACK;
  return prefix + "_" + stamp;
}

// 超过 24 个字符的曲谱名，用来在列表里展示截断后的默认名。
const LONG_SCORE_TITLE = "巴赫平均律第一卷前奏曲与赋格练习曲集第一册慢板主题";

// 默认名样本，导出给语义检查用独立实现复算。
const DEFAULT_NAME_SAMPLES = [
  { kind: "score", title: "小步舞曲", stamp: "20261229_223512" },
  { kind: "free", title: "", stamp: "20261229_223512" },
  { kind: "score", title: "", stamp: "20261229_223512" },
  { kind: "score", title: LONG_SCORE_TITLE, stamp: "20261227_183000" }
].map(function (s) {
  return { kind: s.kind, title: s.title, stamp: s.stamp, name: defaultRecordName(s.kind, s.title, s.stamp) };
});

// 保存弹窗当前这次演奏的上下文。
const SAVE_CONTEXT = { kind: "score", title: "小步舞曲", stamp: "20261229_231208" };
const SAVE_DEFAULT_NAME = defaultRecordName(SAVE_CONTEXT.kind, SAVE_CONTEXT.title, SAVE_CONTEXT.stamp);

// 本机容量：条数与事件数据大小都按估算值展示。
// 文案统一写成 N/50 与 X/50，同一个画板里只出现一组数字，警告和正文不会互相矛盾。
const LIBRARY_USAGE = { count: 12, maxCount: 50, usedMb: "3.2", maxMb: "50" };
const LIBRARY_USAGE_FULL = { count: 50, maxCount: 50, usedMb: "50", maxMb: "50" };
const LIBRARY_USAGE_EMPTY = { count: 0, maxCount: 50, usedMb: "0", maxMb: "50" };

function usageText(u) {
  return "已保存 " + u.count + "/" + u.maxCount + " 条；事件与元数据已用 " + u.usedMb + "/" + u.maxMb + " MB（估算值）。";
}
const LIBRARY_PANEL = { w: 760 };
const LIBRARY_PAGE = { page: 1, pages: 3 };

// 记录样本。state 只决定这一行的状态文字和可用操作，行内不再有播放控件。
const RECORD_SAMPLES = [
  { id: "rec1", name: "小步舞曲_20261229_223512", duration: "00:56", savedAt: "2026-12-29 22:35", state: "idle" },
  { id: "rec2", name: "卡农_20261228_201530", duration: "01:12", savedAt: "2026-12-28 20:15", state: "idle" },
  { id: "rec3", name: defaultRecordName("score", LONG_SCORE_TITLE, "20261227_183000"), duration: "02:04", savedAt: "2026-12-27 18:30", state: "idle" },
  { id: "rec4", name: "自由演奏_20261226_214501", duration: "00:38", savedAt: "2026-12-26 21:45", state: "idle" }
];

// 事件数据或元数据损坏的记录：只允许删除。
const UNAVAILABLE_ROW = { id: "recX", name: "欢乐颂_20261220_101500", duration: "00:47", savedAt: "2026-12-20 10:15", state: "unavailable" };

// 行内按钮统一规格：同一种小按钮样式，间距 8px，行右侧留 16px 内边距。
const ROW_H = 92;
const ROW_BTN_H = 28;
const ROW_BTN_GAP = 8;
const ROW_PAD_RIGHT = 16;
const ROW_ACTIONS = [
  { control: "playback", label: "回放", w: 56 },
  { control: "export", label: "导出", w: 56 },
  { control: "rename", label: "重命名", w: 56 },
  { control: "delete", label: "删除", w: 44 }
];

// 导出下拉菜单：每条记录只有一个「导出」按钮，点开后在这里选格式。
// 两个选项各带一句适用场景说明，文字按 PRD 原文。
const EXPORT_OPTIONS = [
  { id: "wav", name: "WAV", desc: "无损 PCM，适合后期编辑、混音和归档，文件较大" },
  { id: "mp3", name: "MP3", desc: "压缩格式，适合分享、传输和日常回放，文件较小" }
];
const EXPORT_MENU = { w: 360, optionH: 56, pad: 8, gap: 4 };
const EXPORT_MENU_H = EXPORT_MENU.pad * 2 + EXPORT_OPTIONS.length * EXPORT_MENU.optionH;

// 导出按钮在行内的 x 坐标，菜单右边缘对齐按钮右边缘。
function exportButtonX() {
  const totalW = ROW_ACTIONS.reduce(function (sum, a) { return sum + a.w; }, 0) + ROW_BTN_GAP * (ROW_ACTIONS.length - 1);
  let x = ROW_W - ROW_PAD_RIGHT - totalW;
  for (const action of ROW_ACTIONS) {
    if (action.control === "export") return x;
    x += action.w + ROW_BTN_GAP;
  }
  return x;
}

// 导出下拉菜单：木质浮层加黄铜细边，两个格式选项各占一行。
function exportMenu(panel, o) {
  const root = box(panel, {
    name: "ExportMenu/" + o.rowId, x: o.x, y: o.y, w: EXPORT_MENU.w, h: EXPORT_MENU_H, radius: 6,
    fill: gradV([stop(0, "#3A2616"), stop(1, "#22150B")]),
    effects: [shadow("DROP_SHADOW", "#000000", 0.8, 0, 6, 14), shadow("INNER_SHADOW", "#000000", 0.4, 0, 1, 3)]
  });
  strokeRect(root, { name: "ExportMenuEdge", x: 0, y: 0, w: EXPORT_MENU.w, h: EXPORT_MENU_H, radius: 6, stroke: solid("#B88E3A", 0.9), strokeWeight: 1 });
  EXPORT_OPTIONS.forEach(function (opt, i) {
    const y = EXPORT_MENU.pad + i * EXPORT_MENU.optionH;
    const item = panelRow(root, { name: "ExportOption/" + opt.id, x: EXPORT_MENU.pad, y: y, w: EXPORT_MENU.w - EXPORT_MENU.pad * 2, h: EXPORT_MENU.optionH - 6 });
    text(item, opt.name, { x: 14, y: 8, size: 13, font: FONT.cjkMedium, fill: solid(THEME_A.silk), name: "ExportOptionName/" + opt.id });
    text(item, opt.desc, { x: 14, y: 28, size: 12, font: FONT.cjk, fill: solid(THEME_A.silk), name: "ExportOptionDesc/" + opt.id });
  });
  return root;
}
const ROW_W = 696;
const ROW_STEP = ROW_H + 8;

// 模拟器不空闲时的统一原因提示。三种原因各一句，句式一致。
const BUSY_NOTICE = {
  busyRecording: "模拟器不空闲：正在现场录制，停止录制后才能回放。",
  busyScore: "模拟器不空闲：曲谱仍在播放或暂停未归零，停止并归零后才能回放。",
  busyPlayback: "模拟器不空闲：录音回放尚未停止，在主舞台停止回放后才能换一条。"
};

// 列表画板的背景主界面状态：不空闲时背景如实反映正在发生的事。
const LIBRARY_BG = {
  list: "free",
  unavailable: "free",
  empty: "free",
  busyRecording: "record",
  busyScore: "pause",
  busyPlayback: "playbackPlaying"
};

function withState(rec, state) {
  return Object.assign({}, rec, { state: state });
}

// 每种列表变体展示哪些行。回放未停止时第一条记录标为回放中。
function libraryRows(variant) {
  if (variant === "unavailable") {
    return [RECORD_SAMPLES[0], UNAVAILABLE_ROW, RECORD_SAMPLES[2], RECORD_SAMPLES[3]];
  }
  if (variant === "busyPlayback") {
    return [withState(RECORD_SAMPLES[0], "playing"), RECORD_SAMPLES[1], RECORD_SAMPLES[2], RECORD_SAMPLES[3]];
  }
  return RECORD_SAMPLES.slice();
}

// 列表面板高度按内容计算，底部不留大块空白。
const LIBRARY_HEAD = 100;
const NOTICE_H = 40;
const PAGE_H = 28;

function libraryPanelHeight(rowCount, hasNotice) {
  const rowsTop = LIBRARY_HEAD + (hasNotice ? NOTICE_H + 8 : 0);
  const rowsBottom = rowsTop + rowCount * ROW_STEP - 8;
  const pageY = rowsBottom + 12;
  return pageY + PAGE_H + 24 + 64;
}

// 导给语义检查的变体数据：行、提示、背景状态、回放与去录制的禁用态。
const LIBRARY_VARIANTS = {};
["list", "unavailable", "busyRecording", "busyScore", "busyPlayback", "exportOpen", "exportUp"].forEach(function (variant) {
  LIBRARY_VARIANTS[variant] = {
    rows: libraryRows(variant),
    notice: BUSY_NOTICE[variant] || null,
    background: LIBRARY_BG[variant] || "free",
    playbackDisabled: !!BUSY_NOTICE[variant],
    recordDisabled: variant === "busyRecording" || variant === "busyPlayback"
  };
});

// 不空闲提示条：木质凹槽加黄铜细边，一句说明原因。
function busyNotice(panel, o) {
  const theme = o.theme;
  const holder = box(panel, {
    name: "BusyNotice", x: o.x, y: o.y, w: o.w, h: NOTICE_H, radius: 6,
    fill: gradV([stop(0, "#2E2015"), stop(1, "#1E140C")]),
    effects: [shadow("INNER_SHADOW", "#000000", 0.6, 0, 1, 4)]
  });
  strokeRect(holder, { name: "BusyNoticeEdge", x: 0, y: 0, w: o.w, h: NOTICE_H, radius: 6, stroke: solid("#B88E3A", 0.9), strokeWeight: 2 });
  icon(holder, "lock", { x: 14, y: 13, color: theme.silk });
  silk(holder, o.text, { x: 38, y: 12, size: 12, font: FONT.cjk, color: theme.silk, name: "BusyNoticeText" });
  return holder;
}

// 一条记录的行：名称、时长与保存时间、必要状态文字和五个小按钮。
// 行内不画播放、暂停、停止圆钮，也不画进度条和时间；回放只在主舞台进行。
function recordRow(panel, o) {
  const theme = o.theme;
  const rec = o.rec;
  const broken = rec.state === "unavailable";
  const playing = rec.state === "playing";
  const row = panelRow(panel, {
    name: rec.id + "-" + rec.state, x: o.x, y: o.y, w: o.w, h: ROW_H,
    highlight: playing, edge: playing ? "#B88E3A" : null
  });
  // 正在回放的行压在琥珀高亮上，文字改用更亮的丝印色，保证对比度达到 4.5:1。
  const ink = playing ? theme.labelOnTint : theme.silk;
  text(row, rec.name, { x: 14, y: 12, size: 13, font: FONT.cjkMedium, fill: solid(ink), name: "RecName/" + rec.id });
  text(row, "时长 " + rec.duration + " · 保存于 " + rec.savedAt, { x: 14, y: 36, size: 12, font: FONT.cjk, fill: solid(ink), name: "RecMeta/" + rec.id });
  if (broken) {
    text(row, "记录不可用", { x: o.w - 14 - 90, y: 36, width: 90, align: "RIGHT", size: 12, font: FONT.cjkBold, fill: solid("#FF9A9A"), name: "RecState/" + rec.id });
  } else if (playing) {
    text(row, "回放中", { x: o.w - 14 - 90, y: 36, width: 90, align: "RIGHT", size: 12, font: FONT.cjkMedium, fill: solid(theme.labelOnTint), name: "RecState/" + rec.id });
  }

  // 五个小按钮从右往左排：先算总宽再定起点，保证不越出行右边界。
  const totalW = ROW_ACTIONS.reduce(function (sum, a) { return sum + a.w; }, 0) + ROW_BTN_GAP * (ROW_ACTIONS.length - 1);
  let x = o.w - ROW_PAD_RIGHT - totalW;
  const y = ROW_H - 8 - ROW_BTN_H;
  ROW_ACTIONS.forEach(function (action) {
    let disabled = false;
    if (action.control === "delete") {
      disabled = false;
    } else if (broken) {
      disabled = true;
    } else if (action.control === "playback") {
      disabled = o.playbackDisabled === true;
    }
    miniButton(row, { name: rec.id + "/" + action.control, label: action.label, x: x, y: y, w: action.w, h: ROW_BTN_H, theme: theme, disabled: disabled });
    x += action.w + ROW_BTN_GAP;
  });
  return row;
}

// 记录列表：按保存时间从新到旧，每页 4 条，用翻页代替滚动条。
// variant 决定行内容、不空闲提示和背景主界面状态。
function buildLibraryPanel(page, name, w, h, variant) {
  const holder = buildMain(page, name, w, h, LIBRARY_BG[variant] || "free");
  const empty = variant === "empty";
  const rows = empty ? [] : libraryRows(variant);
  const notice = BUSY_NOTICE[variant] || null;
  const panelH = empty ? 400 : libraryPanelHeight(rows.length, !!notice);
  const m = modalPanel(holder, {
    theme: THEME_A, frameW: w, frameH: h, w: LIBRARY_PANEL.w, h: panelH,
    title: "录音记录",
    subtitle: empty
      ? "记录保存在本机，刷新后仍在。还没有保存过录音。"
      : "记录保存在本机，刷新后仍在。" + usageText(LIBRARY_USAGE)
  });
  const panel = m.panel;
  if (empty) {
    const zone = box(panel, {
      name: "EmptyZone", x: 32, y: m.contentY, w: ROW_W, h: 150, radius: 8,
      fill: gradV([stop(0, "#2B1D12"), stop(1, "#1E140C")]),
      effects: [shadow("INNER_SHADOW", "#000000", 0.7, 0, 2, 6)]
    });
    strokeRect(zone, { name: "EmptyZoneEdge", x: 0, y: 0, w: ROW_W, h: 150, radius: 8, stroke: solid("#B88E3A", 0.6), strokeWeight: 1 });
    icon(zone, "list", { x: 341, y: 30, color: THEME_A.silk });
    silk(zone, "暂无录音", { x: 0, y: 58, width: ROW_W, align: "CENTER", size: 16, font: FONT.cjkBold, color: THEME_A.silk });
    silk(zone, "录制结束后在这里保存，就能随时回放和导出。", { x: 0, y: 88, width: ROW_W, align: "CENTER", size: 12, font: FONT.cjk, color: THEME_A.silk });
    silk(zone, usageText(LIBRARY_USAGE_EMPTY), { x: 0, y: 114, width: ROW_W, align: "CENTER", size: 12, font: FONT.cjk, color: THEME_A.silk, name: "CapacityText" });
    panelFooter(panel, { theme: THEME_A, w: LIBRARY_PANEL.w, h: panelH, secondary: ["关闭"], primary: "去录制" });
    return holder;
  }
  let y = m.contentY;
  if (notice) {
    busyNotice(panel, { theme: THEME_A, x: 32, y: y, w: ROW_W, text: notice });
    y += NOTICE_H + 8;
  }
  rows.forEach(function (rec, i) {
    recordRow(panel, { theme: THEME_A, rec: rec, x: 32, y: y + i * ROW_STEP, w: ROW_W, playbackDisabled: !!notice });
  });
  // 导出下拉展开态：exportOpen 向下展开，exportUp 向上展开。菜单画在所有行之后，压在行之上。
  const openIndex = variant === "exportOpen" ? 1 : variant === "exportUp" ? rows.length - 1 : -1;
  if (openIndex >= 0) {
    const btnX = 32 + exportButtonX();
    const btnY = y + openIndex * ROW_STEP + ROW_H - 8 - ROW_BTN_H;
    const menuX = btnX + ROW_ACTIONS[1].w - EXPORT_MENU.w;
    const menuY = variant === "exportUp" ? btnY - EXPORT_MENU.gap - EXPORT_MENU_H : btnY + ROW_BTN_H + EXPORT_MENU.gap;
    exportMenu(panel, { rowId: rows[openIndex].id, x: menuX, y: menuY });
  }
  // 翻页：首页的「上一页」不可用。
  const pageY = y + rows.length * ROW_STEP - 8 + 12;
  miniButton(panel, { name: "page/prev", label: "上一页", x: 32, y: pageY, w: 88, h: PAGE_H, theme: THEME_A, disabled: LIBRARY_PAGE.page <= 1 });
  text(panel, "第 " + LIBRARY_PAGE.page + " / " + LIBRARY_PAGE.pages + " 页", { x: 0, middleY: pageY + 14, width: LIBRARY_PANEL.w, align: "CENTER", size: 12, font: FONT.cjk, fill: solid(THEME_A.silk), name: "LibraryPage" });
  miniButton(panel, { name: "page/next", label: "下一页", x: LIBRARY_PANEL.w - 32 - 88, y: pageY, w: 88, h: PAGE_H, theme: THEME_A });
  // 现场录制中或录音回放未停止时不能开始新录制，「去录制」禁用。
  panelFooter(panel, {
    theme: THEME_A, w: LIBRARY_PANEL.w, h: panelH,
    secondary: ["关闭"], primary: "去录制",
    primaryDisabled: variant === "busyRecording" || variant === "busyPlayback"
  });
  return holder;
}

// 重命名：在记录列表之上再开一个小弹窗，列表留在后面。
function buildRenamePanel(page, name, w, h) {
  const holder = buildLibraryPanel(page, name, w, h, "list");
  const m = modalPanel(holder, {
    theme: THEME_A, frameW: w, frameH: h, w: 520, h: 300, scrim: 0.45,
    title: "重命名录音",
    subtitle: "名称最长 " + NAME_MAX + " 个字符，去掉首尾空白后不能为空。"
  });
  const panel = m.panel;
  const input = panelRow(panel, { name: "RenameName", x: 32, y: m.contentY, w: 456, h: 48, edge: "#B88E3A" });
  text(input, RECORD_SAMPLES[0].name, { x: 14, middleY: 24, size: 13, font: FONT.cjkMedium, fill: solid(THEME_A.silk), name: "RenameNameText" });
  text(input, RECORD_SAMPLES[0].name.length + " / " + NAME_MAX, { x: 456 - 14 - 80, middleY: 24, width: 80, align: "RIGHT", size: 12, font: FONT.mono, fill: solid(THEME_A.silkMuted), name: "RenameNameCount" });
  silk(panel, "重命名不改变事件数据、时长和原始保存时间。", { x: 32, y: m.contentY + 60, size: 12, font: FONT.cjk, color: THEME_A.silk });
  panelFooter(panel, { theme: THEME_A, w: 520, h: 300, secondary: ["取消"], primary: "保存" });
  return holder;
}

// 删除确认：写明记录名称和不可恢复，正在回放的记录先停止回放。
// 背景列表用回放未停止的变体，和「这条记录正在回放」这句话对得上。
function buildDeletePanel(page, name, w, h) {
  const holder = buildLibraryPanel(page, name, w, h, "busyPlayback");
  const m = modalPanel(holder, {
    theme: THEME_A, frameW: w, frameH: h, w: 520, h: 300, scrim: 0.45,
    title: "删除录音",
    subtitle: "删除只移除本机记录，不影响已经导出的文件。"
  });
  const panel = m.panel;
  const alert = box(panel, {
    name: "DeleteAlert", x: 32, y: m.contentY, w: 456, h: 58, radius: 6,
    fill: gradV([stop(0, "#3A1512"), stop(1, "#26100E")]),
    effects: [shadow("INNER_SHADOW", "#000000", 0.6, 0, 1, 4)]
  });
  strokeRect(alert, { name: "DeleteAlertEdge", x: 0, y: 0, w: 456, h: 58, radius: 6, stroke: solid("#E5484D", 0.9), strokeWeight: 2 });
  icon(alert, "warn", { x: 16, y: 22, color: "#FF9A9A" });
  silk(alert, RECORD_SAMPLES[0].name, { x: 42, y: 10, size: 13, font: FONT.cjkBold, color: "#FF9A9A", name: "DeleteName" });
  silk(alert, "删除后无法恢复，首版不提供回收站。", { x: 42, y: 32, size: 12, font: FONT.cjk, color: THEME_A.silk });
  silk(panel, "这条记录正在回放，删除前会先停止回放。", { x: 32, y: m.contentY + 70, size: 12, font: FONT.cjk, color: THEME_A.silk });
  panelFooter(panel, { theme: THEME_A, w: 520, h: 300, secondary: ["取消"], primary: "删除" });
  return holder;
}
// 移除曲谱二次确认。点击「移除曲谱」后先弹这个确认框，确认后才真正移除。
// 弹窗打开期间曲谱保持打开前的播放状态：播放中继续播放，暂停中保持暂停。
// 取消只关闭弹窗，不停止、清空或归零曲谱；确认后才停止并清空，再释放现场琴键、手动踏板和延音。

// 当前曲谱名称取自主界面铭牌，和背景画板里显示的曲名一致。
const REMOVE_SCORE = {
  title: "移除当前曲谱",
  scoreName: "小步舞曲",
  confirmLabel: "确认移除"
};

// 危险操作按钮不占默认高亮，尺寸和位置与其它面板的主操作一致。
const REMOVE_SCORE_PANEL = { w: 520, h: 340 };

function buildRemoveScorePanel(page, name, w, h) {
  // 背景用自由跟弹：曲谱仍在演奏、进度还在走，说明确认前什么都不清。
  const holder = buildMain(page, name, w, h, "free");
  const m = modalPanel(holder, {
    theme: THEME_A, frameW: w, frameH: h, w: REMOVE_SCORE_PANEL.w, h: REMOVE_SCORE_PANEL.h,
    title: REMOVE_SCORE.title,
    subtitle: "确认后才会移除，取消不会改动当前曲谱和进度。"
  });
  const panel = m.panel;
  const alertW = REMOVE_SCORE_PANEL.w - 64;
  const alert = box(panel, {
    name: "RemoveScoreAlert", x: 32, y: m.contentY, w: alertW, h: 58, radius: 6,
    fill: gradV([stop(0, "#3A1512"), stop(1, "#26100E")]),
    effects: [shadow("INNER_SHADOW", "#000000", 0.6, 0, 1, 4)]
  });
  strokeRect(alert, { name: "RemoveScoreAlertEdge", x: 0, y: 0, w: alertW, h: 58, radius: 6, stroke: solid("#E5484D", 0.9), strokeWeight: 2 });
  icon(alert, "warn", { x: 16, y: 22, color: "#FF9A9A" });
  silk(alert, "确认移除当前曲谱《" + REMOVE_SCORE.scoreName + "》？", { x: 42, y: 10, size: 13, font: FONT.cjkBold, color: "#FF9A9A", name: "RemoveScoreName" });
  silk(alert, "移除后无法恢复，当前进度不会保留。", { x: 42, y: 32, size: 12, font: FONT.cjk, color: THEME_A.silk });

  // 后果与不受影响的范围逐行写清，避免用户误以为会连带删录音或清映射。
  let y = m.contentY + 70;
  silk(panel, "移除后将停止曲谱，清空已加载曲谱、已选轨道和播放进度。", { x: 32, y: y, size: 12, font: FONT.cjk, color: THEME_A.silk, name: "RemoveScoreEffect" });
  y += 22;
  silk(panel, "回到未加载曲谱的纯自由弹奏状态，进度不保留。", { x: 32, y: y, size: 12, font: FONT.cjk, color: THEME_A.silk, name: "RemoveScoreResult" });
  y += 22;
  silk(panel, "已保存的录音记录和自定义按键映射不受影响。", { x: 32, y: y, size: 12, font: FONT.cjkBold, color: THEME_A.silk, name: "RemoveScoreKeep" });
  y += 22;
  silk(panel, "弹窗打开期间曲谱保持当前播放状态，取消不会停止、清空或归零。", { x: 32, y: y, size: 12, font: FONT.cjk, color: THEME_A.silk, name: "RemoveScoreHold" });

  panelFooter(panel, {
    theme: THEME_A, w: REMOVE_SCORE_PANEL.w, h: REMOVE_SCORE_PANEL.h,
    secondary: ["取消"], primary: REMOVE_SCORE.confirmLabel, primaryDanger: true
  });
  return holder;
}
// 画布组织层：分区标题、小组标题、画面标注、引导线、箭头和条件节点。
// 全部建在页面根层级，只用 TEXT、RECTANGLE 和 VECTOR，不建 FRAME。
// 画板审计只遍历页面里的 FRAME，新增标注不会污染节点清单、对比度、语义和越界检查。

// 标注配色。画布底色是浅灰，标注用深色保证可读。
const FLOW = {
  partTitle: "#2A1608",
  partSub: "#5A4630",
  groupTitle: "#3F2A14",
  note: "#5A4630",
  line: "#A16207",
  label: "#3F2A14",
  condFill: "#FFF8E7",
  condEdge: "#A16207",
  condText: "#3F2A14",
  partEdge: "#C7BBA6"
};

const FLOW_LINE = 2;         // 引导线线宽
const FLOW_ARROW = 14;       // 箭头三角形边长
const FLOW_LABEL_SIZE = 12;  // 动作标注字号，等于设计内最小字号
const FLOW_LABEL_LINE = 18;  // 动作标注行高

// 量出文字的自然宽度，用来换算固定框里的行数。量不到时按字数估算。
function flowMeasure(page, str, size, font) {
  const node = figma.createText();
  node.fontName = font || FONT.cjk;
  node.fontSize = size;
  node.characters = str;
  page.appendChild(node);
  node.textAutoResize = "WIDTH_AND_HEIGHT";
  const w = node.width;
  node.remove();
  return w > 0 ? w : str.length * size;
}

// 固定宽度的标注文字。先量自然宽度，再按框宽换算行数并固定高度，保证换行后高度正确。
function flowText(page, o) {
  const size = o.size || FLOW_LABEL_SIZE;
  const line = o.line || Math.round(size * 1.5);
  const font = o.font || FONT.cjk;
  const natural = flowMeasure(page, o.text, size, font);
  const lines = Math.max(1, Math.ceil(natural / o.w));
  const node = figma.createText();
  node.name = o.name;
  node.fontName = font;
  node.fontSize = size;
  node.lineHeight = { unit: "PIXELS", value: line };
  node.characters = o.text;
  node.fills = [solid(o.color || FLOW.label)];
  if (o.align) node.textAlignHorizontal = o.align;
  page.appendChild(node);
  node.textAutoResize = "NONE";
  node.resize(o.w, lines * line);
  node.x = Math.round(o.x);
  node.y = Math.round(o.y);
  return { node: node, x: node.x, y: node.y, w: o.w, h: lines * line, lines: lines, size: size };
}

// 折线引导线：每一段画成细长矩形。正交路径不依赖矢量包围盒，横平竖直都能稳定渲染。
function flowPolyline(page, o) {
  const t = o.weight || FLOW_LINE;
  const nodes = [];
  for (let i = 0; i < o.points.length - 1; i++) {
    const a = o.points[i];
    const b = o.points[i + 1];
    const w = Math.abs(b[0] - a[0]);
    const h = Math.abs(b[1] - a[1]);
    const node = figma.createRectangle();
    node.name = o.name + "/" + i;
    node.resize(w === 0 ? t : w + t, h === 0 ? t : h + t);
    node.fills = [solid(o.color || FLOW.line)];
    page.appendChild(node);
    node.x = Math.min(a[0], b[0]) - t / 2;
    node.y = Math.min(a[1], b[1]) - t / 2;
    nodes.push(node);
  }
  return nodes;
}

// 箭头三角形。tip 是箭头尖端，dir 是箭头朝向。
function flowHead(page, o) {
  const s = o.size || FLOW_ARROW;
  const path = o.dir === "right" ? "M 0 0 L " + s + " " + s / 2 + " L 0 " + s + " Z"
    : o.dir === "left" ? "M " + s + " 0 L 0 " + s / 2 + " L " + s + " " + s + " Z"
    : o.dir === "down" ? "M 0 0 L " + s + " 0 L " + s / 2 + " " + s + " Z"
    : "M 0 " + s + " L " + s + " " + s + " L " + s / 2 + " 0 Z";
  const node = figma.createVector();
  node.name = o.name;
  node.vectorPaths = [{ windingRule: "NONE", data: path }];
  node.fills = [solid(o.color || FLOW.line)];
  page.appendChild(node);
  node.x = o.tip[0] - (o.dir === "right" ? s : o.dir === "left" ? 0 : s / 2);
  node.y = o.tip[1] - (o.dir === "down" ? s : o.dir === "up" ? 0 : s / 2);
  return node;
}

// 条件节点：浅底加黄铜描边，标题一行，说明若干行。分支处用它区分每条路径。
function flowCondition(page, o) {
  rect(page, { name: o.name + "/Fill", x: o.x, y: o.y, w: o.w, h: o.h, radius: 8, fill: solid(FLOW.condFill) });
  strokeRect(page, { name: o.name + "/Edge", x: o.x, y: o.y, w: o.w, h: o.h, radius: 8, stroke: solid(FLOW.condEdge), strokeWeight: 2 });
  flowText(page, { name: o.name + "/Title", text: o.title, x: o.x, y: o.y + 14, w: o.w, align: "CENTER", size: 14, font: FONT.cjkBold, color: FLOW.condText, line: 20 });
  (o.lines || []).forEach(function (line, i) {
    flowText(page, { name: o.name + "/Line" + i, text: line, x: o.x, y: o.y + 44 + i * 20, w: o.w, align: "CENTER", size: 12, color: FLOW.condText, line: 18 });
  });
}

// 分区边框：把一个分区的画面、标题和标注框在一起，让分区在画布上一眼可辨。
function flowPartBox(page, o) {
  return strokeRect(page, { name: o.name, x: o.x, y: o.y, w: o.w, h: o.h, radius: 12, stroke: solid(FLOW.partEdge), strokeWeight: 2 });
}
// 画布组织方案：分区、小组、画面标注和引导线的内容。
// 这里只描述已经确认的交互规则，不新增产品决定；画面本身不改。

// 画布几何。分区从上到下排列，分区内小组从上到下排列，小组内画面从左到右排列。
const GEO = {
  gutter: 700,      // 左侧回流通道宽度，跨分区和长距离引导线在这里上下走
  partPad: 56,      // 分区边框到内容的距离
  partGap: 780,     // 分区之间的间距
  rowGap: 600,      // 同一分区内小组之间的间距
  frameGap: 260,    // 同一小组内画面之间的间距
  partHead: 170,    // 分区标题区高度
  rowHead: 520,     // 小组标题加行内走线区高度
  noteGap: 18,      // 画面底边到标注的间距
  noteH: 110,       // 画面下方标注区高度
  rowLevels: [60, 88, 116, 144, 172, 200, 228, 256, 284, 312, 340, 368, 396, 424, 452, 480],  // 行内走线区里可用的水平层，相对小组顶边
  gapLevels: [150, 200, 250, 300, 350, 400, 450],  // 小组之间走线区里可用的水平层，相对上一小组底边
  laneStart: -1420, // 左侧通道里第一条竖线的 x
  laneStep: 30,     // 左侧通道里竖线之间的间距
  laneCount: 44     // 左侧通道里可用的竖线数量，最右一条在 x=-130，全部落在内容区左侧
};

// 条件节点的内容。id 在引导线里引用。
const CONDITIONS = {
  C1: { w: 520, h: 130, title: "条件：窗口小于 1024×720", lines: ["不显示演奏界面", "页面不出现滚动条"] },
  C2: { w: 560, h: 130, title: "条件：浏览器音频能力不足", lines: ["不支持 Web Audio", "或音频输出被禁用"] },
  C3: { w: 520, h: 130, title: "条件：已加载曲谱", lines: ["现场录制中不可用", "录音回放期间不可用"] },
  C4: { w: 520, h: 130, title: "条件：本次没有录到音符", lines: ["未演奏任何音符", "停止录制时保留自然余音"] },
  C5: { w: 520, h: 130, title: "条件：达到保存上限", lines: ["最多 50 条记录", "事件与元数据合计 50 MB"] },
  C6: { w: 520, h: 150, title: "条件：模拟器不空闲", lines: ["正在现场录制", "曲谱未停止归零", "录音回放尚未停止"] },
  C7: { w: 560, h: 150, title: "条件：自动升降调目标音高", lines: ["左右手分别计算，互不影响", "按目标音高对齐有效映射", "不改写曲谱音高和自定义映射", "未加载曲谱时不执行"] },
  C8: { w: 560, h: 150, title: "条件：延音模式", lines: ["关闭时不自动延音", "持续延音一直保持", "曲谱延音按音符时间和停顿判断", "手动空格叠加，不关闭延音模式"] },
  C9: { w: 560, h: 150, title: "条件：自动黑键目标", lines: ["只接管曲谱目标中的黑键", "混合和弦只等待剩余白键", "纯黑键目标由系统完成后推进", "未加载曲谱时不执行"] },
  C10: { w: 560, h: 170, title: "条件：辅助功能", lines: ["所有辅助功能默认关闭", "五个配置项各用一个独立 select", "手动操作不改变选中项", "只调整运行时有效映射", "超范围时另一只手补位，不暂停跟弹", "底部只显示手动踏板和延音保持两项"] },
  C11: { w: 560, h: 170, title: "条件：开始前 3 秒倒计时", lines: ["播放、继续、重新开始都先倒数", "倒计时期间曲谱不推进、不自动发声", "暂停、停止、切换模式或移除曲谱会取消", "取消后不会误启动", "区间循环不倒计时"] },
  C12: { w: 560, h: 170, title: "条件：区间练习范围", lines: ["起始小节不大于结束小节", "限制在曲谱实际小节范围内", "越界自动收敛并提示", "弹完最后一组回到起始小节", "练习中视为非空闲，回放入口禁用"] }
};

// 分区、小组与画面。frame 是画板名，note 是画面下方的标注，cond 是条件节点 id。
const CANVAS_PARTS = [
  {
    id: "P1",
    title: "Part 1 主界面与窗口策略",
    sub: "四种窗口尺寸共用同一套布局规则：琴键宽度随窗口宽度重算，曲谱区吸收剩余高度，页面不出现滚动。",
    rows: [
      {
        id: "P1R1",
        title: "小组 1-1 四种窗口尺寸",
        items: [
          { frame: "A-01-1440x900 主界面", note: "静态状态：1440×900 基准窗口，自由跟弹中。" },
          { frame: "A-01-1280x720 主界面", note: "静态状态：窗口变窄到 1280×720。" },
          { frame: "A-01-1024x720 主界面", note: "静态状态：最小演奏窗口 1024×720。" },
          { frame: "A-01-1920x1080 主界面", note: "静态状态：窗口放大到 1920×1080。" }
        ]
      },
      {
        id: "P1R2",
        title: "小组 1-2 低于最小演奏窗口的分支",
        items: [
          { cond: "C1" },
          { frame: "A-16-窗口过小提示", note: "分支状态：窗口 800×600，只显示扩大窗口提示，不出现滚动条。" }
        ]
      }
    ]
  },
  {
    id: "P2",
    title: "Part 2 浏览器音频能力不足",
    sub: "浏览器音频能力不足时整页阻断，不加载键盘，也不生成损坏的音频文件。",
    rows: [
      {
        id: "P2R1",
        title: "小组 2-1 音频能力前置检查",
        items: [
          { cond: "C2" },
          { frame: "A-14-浏览器音频能力不足", note: "分支状态：整页阻断，键盘没有加载，录制和导出不可用。" }
        ]
      }
    ]
  },
  {
    id: "P3",
    title: "Part 3 曲谱跟弹与现场演奏",
    sub: "未加载曲谱时，键盘和鼠标弹奏、左右手音区调整、录制、按键映射、录音记录和空格手动踏板都可用。",
    rows: [
      {
        id: "P3R1",
        title: "小组 3-1 曲谱会话",
        items: [
          { frame: "A-12-空状态", note: "入口状态：未加载曲谱，曲谱相关控件禁用。" },
          { frame: "A-02-等待模式", note: "静态状态：等待模式，等用户完成当前目标音符。" },
          { frame: "A-05-暂停", note: "静态状态：曲谱暂停，停在当前进度。" }
        ]
      },
      {
        id: "P3R2",
        title: "小组 3-2 等待模式分支与现场演奏",
        items: [
          { frame: "A-04-录制中", note: "分支状态：现场录制中，更换与移除曲谱入口锁定。" },
          { frame: "A-03-按错反馈", note: "分支状态：按错音符，正常发声但不推进曲谱。" },
          { frame: "A-15-窗口失去焦点", note: "分支状态：窗口失去焦点，释放发声按键与手动踏板。" }
        ]
      }
    ]
  },
  {
    id: "P4",
    title: "Part 4 录音回放主舞台",
    sub: "播放、暂停、续播、停止和进度拖动只在主舞台曲谱屏进行；列表只提供回放入口。",
    rows: [
      {
        id: "P4R1",
        title: "小组 4-1 主舞台回放状态",
        items: [
          { frame: "A-18-回放中", note: "入口状态：在列表点击回放后，主舞台从头开始播放。" },
          { frame: "A-19-回放已暂停", note: "静态状态：回放暂停，停在当前进度，仍属非空闲。" },
          { frame: "A-20-回放拖动定位", note: "静态状态：拖动进度条定位，重建目标位置的声音状态。" }
        ]
      }
    ]
  },
  {
    id: "P5",
    title: "Part 5 按键映射设置",
    sub: "默认采用双手独立音区方案，左手 C3–B3，右手 C4–B4；左手 Q 降八度、E 升八度，右手逗号降八度、句号升八度，空格只用于手动踏板。",
    rows: [
      {
        id: "P5R1",
        title: "小组 5-1 键位方案与自定义映射",
        items: [
          { frame: "A-17-默认键位", note: "静态状态：双手独立音区键位表，24 个音符键加 5 个保留控制键。" },
          { frame: "A-06-自定义映射", note: "入口：主界面点击按键映射打开。" },
          { frame: "A-06-自定义映射-1024", note: "同一面板在 1024×720 最小窗口下的版本。" },
          { frame: "A-07-按键捕获与冲突", note: "分支状态：捕获新按键并检查冲突。" },
          { frame: "A-07-按键捕获与冲突-1024", note: "同一面板在 1024×720 最小窗口下的版本。" }
        ]
      }
    ]
  },
  {
    id: "P6",
    title: "Part 6 曲谱导入与轨道选择",
    sub: "支持导入本地 MIDI 和 MusicXML，也提供内置示例曲谱；多轨或多声部为每条轨道指定左手、右手或自动分配，单轨曲谱按白键步进设置分割点。",
    rows: [
      {
        id: "P6R1",
        title: "小组 6-1 曲谱导入、轨道选择与解析失败",
        items: [
          { frame: "A-08-曲谱导入", note: "入口：主界面点击导入曲谱。" },
          { frame: "A-08-曲谱导入-1024", note: "同一面板在 1024×720 最小窗口下的版本。" },
          { frame: "A-09-轨道与声部选择", note: "分支状态：多轨 MIDI 或多声部 MusicXML 需要选择演奏部分，并为每条轨道指定左手、右手或自动分配。" },
          { frame: "A-09-轨道与声部选择-1024", note: "同一面板在 1024×720 最小窗口下的版本。" },
          { frame: "A-13-曲谱解析失败", note: "分支状态：解析失败，不进入跟弹，原曲谱保持不变。" }
        ]
      },
      {
        id: "P6R2",
        title: "小组 6-2 单轨分割点",
        items: [
          { frame: "A-54-单轨分割点设置", note: "分支状态：单轨曲谱按分割点分手，默认 C4，每次移动一个白键，范围 C2–C6。" },
          { frame: "A-54-单轨分割点设置-1024", note: "同一面板在 1024×720 最小窗口下的版本。" }
        ]
      }
    ]
  },
  {
    id: "P7",
    title: "Part 7 移除曲谱二次确认",
    sub: "点击移除曲谱必须先打开二次确认弹窗；确认前不清除曲谱、已选轨道或进度。",
    rows: [
      {
        id: "P7R1",
        title: "小组 7-1 移除曲谱二次确认",
        items: [
          { cond: "C3" },
          { frame: "A-32-移除曲谱确认", note: "入口：主界面点击移除曲谱。弹窗期间保持打开前的播放状态。" },
          { frame: "A-32-移除曲谱确认-1024", note: "同一面板在 1024×720 最小窗口下的版本。" }
        ]
      }
    ]
  },
  {
    id: "P8",
    title: "Part 8 录制完成与命名保存",
    sub: "停止录制后直接在弹窗里命名并保存，不再当场导出；导出统一在录音记录列表里进行。",
    rows: [
      {
        id: "P8R1",
        title: "小组 8-1 录制完成与空白录制",
        items: [
          { frame: "A-10-录制完成与命名", note: "入口：停止录制后打开。统计、命名输入和说明都在同一个弹窗里。" },
          { frame: "A-10-录制完成与命名-1024", note: "同一面板在 1024×720 最小窗口下的版本。" },
          { cond: "C4" },
          { frame: "A-11-空白录音", note: "分支状态：提示尚未录到演奏，由用户决定继续录制或放弃录音。" }
        ]
      },
      {
        id: "P8R2",
        title: "小组 8-2 保存上限阻止",
        items: [
          { cond: "C5" },
          { frame: "A-26-保存被阻止", note: "分支状态：阻止新记录保存，不自动覆盖或删除旧记录。" },
          { frame: "A-26-保存被阻止-1024", note: "同一面板在 1024×720 最小窗口下的版本。" }
        ]
      },
      {
        id: "P8R3",
        title: "小组 8-3 持久化风险提示",
        items: [
          { frame: "A-27-持久化风险提示", note: "分支状态：持久保留请求被拒绝，仍允许保存并提示清理风险。" },
          { frame: "A-27-持久化风险提示-1024", note: "同一面板在 1024×720 最小窗口下的版本。" }
        ]
      }
    ]
  },
  {
    id: "P9",
    title: "Part 9 录音记录列表与导出",
    sub: "列表只用于挑选录音和管理记录；每条记录一个导出按钮，通过下拉选择 WAV 或 MP3。",
    rows: [
      {
        id: "P9R1",
        title: "小组 9-1 列表、重命名与删除",
        items: [
          { frame: "A-22-录音记录列表", note: "入口：主界面点击录音记录打开，按保存时间从新到旧排列。" },
          { frame: "A-22-录音记录列表-1024", note: "同一面板在 1024×720 最小窗口下的版本。" },
          { frame: "A-24-重命名录音", note: "分支状态：只改名称，不改事件数据、时长和原始保存时间。" },
          { frame: "A-24-重命名录音-1024", note: "同一面板在 1024×720 最小窗口下的版本。" },
          { frame: "A-25-删除录音确认", note: "分支状态：显示记录名称和不可恢复提示，只删除本机记录。" },
          { frame: "A-25-删除录音确认-1024", note: "同一面板在 1024×720 最小窗口下的版本。" }
        ]
      },
      {
        id: "P9R2",
        title: "小组 9-2 空列表与不可用记录",
        items: [
          { frame: "A-23-录音列表为空", note: "分支状态：暂无录音，展示录制并保存的入口说明。" },
          { frame: "A-23-录音列表为空-1024", note: "同一面板在 1024×720 最小窗口下的版本。" },
          { frame: "A-28-录音不可用", note: "分支状态：记录损坏或版本无法读取，只保留删除可用。" },
          { frame: "A-28-录音不可用-1024", note: "同一面板在 1024×720 最小窗口下的版本。" }
        ]
      },
      {
        id: "P9R3",
        title: "小组 9-3 模拟器不空闲时的列表（录制中与曲谱未归零）",
        items: [
          { cond: "C6" },
          { frame: "A-29-列表录制中不可回放", note: "分支状态：正在现场录制，所有回放入口禁用。" },
          { frame: "A-29-列表录制中不可回放-1024", note: "同一面板在 1024×720 最小窗口下的版本。" },
          { frame: "A-30-列表曲谱未归零不可回放", note: "分支状态：曲谱仍在播放或暂停未归零，所有回放入口禁用。" },
          { frame: "A-30-列表曲谱未归零不可回放-1024", note: "同一面板在 1024×720 最小窗口下的版本。" }
        ]
      },
      {
        id: "P9R4",
        title: "小组 9-4 模拟器不空闲时的列表（回放未停止）",
        items: [
          { frame: "A-31-列表回放未停止不可回放", note: "分支状态：录音回放尚未停止，所有回放入口禁用。" },
          { frame: "A-31-列表回放未停止不可回放-1024", note: "同一面板在 1024×720 最小窗口下的版本。" }
        ]
      },
      {
        id: "P9R5",
        title: "小组 9-5 导出下拉展开",
        items: [
          { frame: "A-33-导出下拉展开", note: "入口：点击某行导出，菜单向下展开，列出 WAV 和 MP3 及适用场景。" },
          { frame: "A-33-导出下拉展开-1024", note: "同一面板在 1024×720 最小窗口下的版本。" },
          { frame: "A-34-导出下拉向上展开", note: "分支状态：底部记录按空间向上展开，菜单不超出面板或窗口。" },
          { frame: "A-34-导出下拉向上展开-1024", note: "同一面板在 1024×720 最小窗口下的版本。" }
        ]
      }
    ]
  },
  {
    id: "P10",
    title: "Part 10 双手音区与自动升降调",
    sub: "左右手使用独立音区，各自调整互不影响，音区重叠时保留用户设置；自动升降调按曲谱目标音高调整运行时有效映射，不改写曲谱或自定义映射。",
    rows: [
      {
        id: "P10R1",
        title: "小组 10-1 双手独立音区、跨域和弦与音区重叠",
        items: [
          { frame: "A-44-左手音区独立调整", note: "静态状态：按 Q 降低左手八度，右手音区保持不变。" },
          { frame: "A-45-右手音区独立调整", note: "静态状态：按句号升高右手八度，左手音区保持不变。" },
          { frame: "A-46-跨域和弦双手承接", note: "分支状态：C3 给左手、C6 给右手，和弦按每个音的实际音高分手。" },
          { frame: "A-57-音区重叠", note: "分支状态：左手升八度后与右手音区重叠，保留用户设置，不自动纠正。" }
        ]
      },
      {
        id: "P10R2",
        title: "小组 10-2 自动升降调",
        items: [
          { cond: "C7" },
          { frame: "A-47-自动升降调已开启", note: "静态状态：按曲谱目标音高调整左右手有效映射，实际发声与曲谱一致。" },
          { frame: "A-48-自动升降调未加载曲谱不执行", note: "分支状态：未加载曲谱时不执行，音区保持默认。" }
        ]
      }
    ]
  },
  {
    id: "P11",
    title: "Part 11 延音模式与手动踏板",
    sub: "延音提供关闭、持续延音、曲谱延音三种模式；手动空格与任一延音模式叠加，松开后延音模式继续按原规则执行。",
    rows: [
      {
        id: "P11R1",
        title: "小组 11-1 延音模式状态",
        items: [
          { cond: "C8" },
          { frame: "A-39-延音模式持续延音", note: "静态状态：持续延音开启后一直保持延音。" },
          { frame: "A-40-延音模式曲谱延音", note: "静态状态：曲谱延音在目标音符开始时踩下。" },
          { frame: "A-41-曲谱延音停顿释放", note: "分支状态：曲谱停顿达到一拍，延音释放。" }
        ]
      },
      {
        id: "P11R2",
        title: "小组 11-2 手动踏板与延音模式叠加",
        items: [
          { frame: "A-42-手动踏板叠加曲谱延音", note: "分支状态：按住空格踩下手动踏板，曲谱延音仍然有效。" },
          { frame: "A-43-松开空格后曲谱延音继续", note: "分支状态：松开空格只释放手动踏板，曲谱延音继续按原规则执行。" }
        ]
      }
    ]
  },
  {
    id: "P12",
    title: "Part 12 自动黑键",
    sub: "开启后曲谱目标中的黑键由系统按曲谱时间自动发声、保持和释放；非目标黑键仍可手动弹奏。",
    rows: [
      {
        id: "P12R1",
        title: "小组 12-1 自动黑键状态",
        items: [
          { cond: "C9" },
          { frame: "A-49-自动黑键混合和弦", note: "静态状态：目标含黑键和白键，只等待剩余白键。" },
          { frame: "A-50-自动黑键纯黑键目标", note: "分支状态：目标全部为黑键，系统完成后自动推进。" },
          { frame: "A-51-自动黑键非目标黑键手动", note: "分支状态：按下非目标黑键正常发声，按错规则不变。" },
          { frame: "A-52-自动黑键同一目标不重复", note: "分支状态：同一目标黑键只产生一次发声事件。" },
          { frame: "A-53-自动黑键未加载曲谱不执行", note: "分支状态：未加载曲谱时不执行，所有琴键保持手动演奏。" }
        ]
      }
    ]
  },
  {
    id: "P13",
    title: "Part 13 辅助功能配置",
    sub: "辅助功能入口在录音记录右侧，统一管理自动升降调、延音模式、自动黑键、超范围自动代弹和自动按键力度；五个配置项各用一个独立 select，所有辅助功能默认关闭，底部状态栏只显示手动踏板和延音保持两项。",
    rows: [
      {
        id: "P13R1",
        title: "小组 13-1 辅助功能弹窗",
        items: [
          { cond: "C10" },
          { frame: "A-55-辅助模式配置", note: "入口：主界面点击辅助功能打开，默认五项全部关闭。" },
          { frame: "A-55-辅助模式配置-1024", note: "同一面板在 1024×720 最小窗口下的版本。" },
          { frame: "A-56-辅助模式全部开启", note: "静态状态：五项全部开启；底部状态栏仍只显示手动踏板和延音保持两项。" },
          { frame: "A-58-辅助模式延音下拉展开", note: "延音模式 select 展开：三个选项完整展示，菜单不超出弹窗。" }
        ]
      }
    ]
  },
  {
    id: "P14",
    title: "Part 14 自动演奏、区间练习与开始倒计时",
    sub: "载入完成停在停止态，点播放、继续或重新开始都先倒数 3 秒；自动演奏按曲谱原音高自动发声；区间练习只判定所选小节区间并循环回到起点。",
    rows: [
      {
        id: "P14R1",
        title: "小组 14-1 载入待播放与播放倒计时",
        items: [
          { frame: "A-59-载入完成待播放", note: "入口状态：曲谱载入完成但停在停止态，进度 0，目标第 1 组，按钮写「播放」。" },
          { frame: "A-60-播放倒计时", note: "过渡状态：点「播放」后屏幕中央倒数 3、2、1，期间曲谱不推进。" }
        ]
      },
      {
        id: "P14R2",
        title: "小组 14-2 继续与重新开始倒计时",
        items: [
          { cond: "C11" },
          { frame: "A-61-继续倒计时", note: "过渡状态：暂停后点「继续」，倒数结束后从原进度恢复。" },
          { frame: "A-62-重新开始倒计时", note: "过渡状态：播放中点「重新开始」，回到开头并倒数。" }
        ]
      },
      {
        id: "P14R3",
        title: "小组 14-3 自动演奏",
        items: [
          { frame: "A-63-自动演奏中", note: "静态状态：系统按曲谱原音高自动发声并高亮琴键，用户可同时加花。" }
        ]
      },
      {
        id: "P14R4",
        title: "小组 14-4 区间练习",
        items: [
          { cond: "C12" },
          { frame: "A-66-区间练习设置", note: "入口：点区间练习打开，选起始小节和结束小节。" },
          { frame: "A-66-区间练习设置-1024", note: "同一面板在 1024×720 最小窗口下的版本。" },
          { frame: "A-67-区间练习范围非法", note: "分支状态：起始大于结束时结束小节自动收敛并提示。" },
          { frame: "A-64-区间练习中", note: "静态状态：只判定区间内的目标组，弹对全部用户目标音才推进。" },
          { frame: "A-65-区间练习回到起点", note: "分支状态：弹完区间最后一组回到起始小节，不倒计时。" }
        ]
      }
    ]
  }
];

// 引导线。from 和 to 可以是画板名或条件节点 id；text 写触发动作与结果。
const CANVAS_ARROWS = [
  { id: "F01", from: "A-01-1440x900 主界面", to: "A-01-1280x720 主界面", text: "窗口变窄 → 琴键宽度按窗口重算" },
  { id: "F02", from: "A-01-1280x720 主界面", to: "A-01-1024x720 主界面", text: "继续变窄 → 到达最小演奏窗口" },
  { id: "F03", from: "A-01-1024x720 主界面", to: "A-01-1920x1080 主界面", text: "窗口放大 → 曲谱区吸收多余高度" },
  { id: "F04", from: "A-01-1024x720 主界面", to: "C1", text: "窗口继续缩小 → 进入条件判断" },
  { id: "F05", from: "C1", to: "A-16-窗口过小提示", text: "满足条件 → 只显示扩大窗口提示" },
  { id: "F06", from: "A-16-窗口过小提示", to: "A-01-1024x720 主界面", text: "窗口扩大到 1024×720 或更大 → 恢复演奏界面" },

  { id: "F07", from: "C2", to: "A-14-浏览器音频能力不足", text: "满足条件 → 整页阻断并给出提示" },
  { id: "F08", from: "A-14-浏览器音频能力不足", to: "A-01-1440x900 主界面", text: "点击重新检测并通过 → 进入主界面" },

  { id: "F09", from: "A-12-空状态", to: "A-02-等待模式", text: "导入曲谱并选择等待模式 → 开始跟弹" },
  { id: "F10", from: "A-02-等待模式", to: "A-05-暂停", text: "点击暂停 → 曲谱停在当前进度" },
  { id: "F11", from: "A-05-暂停", to: "A-02-等待模式", text: "点击继续 → 从原进度继续" },
  { id: "F12", from: "A-12-空状态", to: "A-04-录制中", text: "点击录制 → 开始现场录制" },
  { id: "F13", from: "A-02-等待模式", to: "A-03-按错反馈", text: "按错音符 → 发声但不推进曲谱" },
  { id: "F14", from: "A-03-按错反馈", to: "A-02-等待模式", text: "按下全部目标音符 → 曲谱继续推进" },
  { id: "F15", from: "A-02-等待模式", to: "A-15-窗口失去焦点", text: "窗口失去焦点 → 释放发声按键与手动踏板" },

  { id: "F16", from: "A-18-回放中", to: "A-19-回放已暂停", text: "点击暂停 → 停在当前进度" },
  { id: "F17", from: "A-19-回放已暂停", to: "A-18-回放中", text: "点击续播 → 从同一位置继续" },
  { id: "F18", from: "A-19-回放已暂停", to: "A-20-回放拖动定位", text: "拖动进度条 → 先停止目标位置之前的发声" },
  { id: "F19", from: "A-20-回放拖动定位", to: "A-18-回放中", text: "定位完成 → 原本在播放则继续播放" },
  { id: "F20", from: "A-18-回放中", to: "A-01-1440x900 主界面", text: "点击停止或自然播完 → 退出回放态，恢复现场演奏与录制" },
  { id: "F21", from: "A-18-回放中", to: "A-22-录音记录列表", text: "换另一条录音 → 必须先在主舞台停止回放" },

  { id: "F22", from: "A-17-默认键位", to: "A-06-自定义映射", text: "点击按键映射 → 打开自定义映射面板" },
  { id: "F23", from: "A-06-自定义映射", to: "A-06-自定义映射-1024", text: "窗口缩到 1024×720 → 同一面板的最小窗口版本" },
  { id: "F24", from: "A-06-自定义映射", to: "A-07-按键捕获与冲突", text: "点击某个琴键的改绑 → 进入按键捕获并检查冲突" },
  { id: "F25", from: "A-07-按键捕获与冲突", to: "A-06-自定义映射", text: "冲突解决并保存 → 回到自定义映射面板" },
  { id: "F26", from: "A-07-按键捕获与冲突", to: "A-07-按键捕获与冲突-1024", text: "窗口缩到 1024×720 → 同一面板的最小窗口版本" },
  { id: "F27", from: "A-06-自定义映射", to: "A-17-默认键位", text: "点击恢复默认 → 回到双手独立音区默认键位" },
  { id: "F28", from: "A-01-1440x900 主界面", to: "A-06-自定义映射", text: "主界面点击按键映射 → 打开自定义映射面板" },

  { id: "F29", from: "A-08-曲谱导入", to: "A-08-曲谱导入-1024", text: "窗口缩到 1024×720 → 同一面板的最小窗口版本" },
  { id: "F30", from: "A-08-曲谱导入", to: "A-09-轨道与声部选择", text: "文件含多轨或多声部 → 打开轨道与声部选择" },
  { id: "F31", from: "A-09-轨道与声部选择", to: "A-08-曲谱导入", text: "确认选择 → 回到导入面板并载入曲谱" },
  { id: "F32", from: "A-09-轨道与声部选择", to: "A-09-轨道与声部选择-1024", text: "窗口缩到 1024×720 → 同一面板的最小窗口版本" },
  { id: "F33", from: "A-08-曲谱导入", to: "A-13-曲谱解析失败", text: "文件为空、损坏或格式不支持 → 显示解析失败" },
  { id: "F34", from: "A-13-曲谱解析失败", to: "A-08-曲谱导入", text: "点击重新选择文件 → 回到导入面板" },
  { id: "F35", from: "A-09-轨道与声部选择", to: "A-02-等待模式", text: "确认选择并开始 → 主界面进入跟弹" },

  { id: "F36", from: "C3", to: "A-32-移除曲谱确认", text: "点击移除曲谱 → 打开二次确认弹窗" },
  { id: "F37", from: "A-32-移除曲谱确认", to: "A-32-移除曲谱确认-1024", text: "窗口缩到 1024×720 → 同一面板的最小窗口版本" },
  { id: "F38", from: "A-32-移除曲谱确认", to: "A-12-空状态", text: "点击确认移除 → 清空曲谱、轨道和进度，回到空状态" },
  { id: "F39", from: "A-32-移除曲谱确认", to: "A-01-1440x900 主界面", text: "点击取消 → 只关闭弹窗，曲谱、轨道和进度不变" },

  { id: "F40", from: "A-10-录制完成与命名", to: "A-10-录制完成与命名-1024", text: "窗口缩到 1024×720 → 同一面板的最小窗口版本" },
  { id: "F41", from: "A-10-录制完成与命名", to: "C4", text: "停止录制时没有录到音符 → 进入条件判断" },
  { id: "F42", from: "C4", to: "A-11-空白录音", text: "满足条件 → 提示尚未录到演奏" },
  { id: "F45", from: "A-10-录制完成与命名", to: "C5", text: "保存前估算空间 → 进入上限判断" },
  { id: "F46", from: "C5", to: "A-26-保存被阻止", text: "达到条数或容量上限 → 阻止保存并说明原因" },
  { id: "F47", from: "A-26-保存被阻止", to: "A-26-保存被阻止-1024", text: "窗口缩到 1024×720 → 同一面板的最小窗口版本" },
  { id: "F48", from: "A-10-录制完成与命名", to: "A-27-持久化风险提示", text: "持久保留请求被拒绝 → 仍允许保存并提示风险" },
  { id: "F49", from: "A-27-持久化风险提示", to: "A-27-持久化风险提示-1024", text: "窗口缩到 1024×720 → 同一面板的最小窗口版本" },
  { id: "F50", from: "A-11-空白录音", to: "A-04-录制中", text: "点击继续录制 → 回到现场录制" },
  { id: "F51", from: "A-10-录制完成与命名", to: "A-22-录音记录列表", text: "点击保存记录 → 记录出现在录音列表" },
  { id: "F52", from: "A-04-录制中", to: "A-10-录制完成与命名", text: "停止录制 → 打开录制完成面板" },

  { id: "F53", from: "A-22-录音记录列表", to: "A-22-录音记录列表-1024", text: "窗口缩到 1024×720 → 同一面板的最小窗口版本" },
  { id: "F54", from: "A-22-录音记录列表", to: "A-24-重命名录音", text: "点击某行重命名 → 打开重命名弹窗" },
  { id: "F55", from: "A-24-重命名录音", to: "A-22-录音记录列表", text: "保存名称 → 回到列表，事件数据与保存时间不变" },
  { id: "F56", from: "A-22-录音记录列表", to: "A-25-删除录音确认", text: "点击某行删除 → 打开删除确认" },
  { id: "F57", from: "A-25-删除录音确认", to: "A-22-录音记录列表", text: "确认删除 → 记录从本机移除" },
  { id: "F58", from: "A-24-重命名录音", to: "A-24-重命名录音-1024", text: "窗口缩到 1024×720 → 同一面板的最小窗口版本" },
  { id: "F59", from: "A-25-删除录音确认", to: "A-25-删除录音确认-1024", text: "窗口缩到 1024×720 → 同一面板的最小窗口版本" },
  { id: "F60", from: "A-23-录音列表为空", to: "A-23-录音列表为空-1024", text: "窗口缩到 1024×720 → 同一面板的最小窗口版本" },
  { id: "F61", from: "A-28-录音不可用", to: "A-28-录音不可用-1024", text: "窗口缩到 1024×720 → 同一面板的最小窗口版本" },
  { id: "F62", from: "A-29-列表录制中不可回放", to: "A-29-列表录制中不可回放-1024", text: "窗口缩到 1024×720 → 同一面板的最小窗口版本" },
  { id: "F63", from: "A-30-列表曲谱未归零不可回放", to: "A-30-列表曲谱未归零不可回放-1024", text: "窗口缩到 1024×720 → 同一面板的最小窗口版本" },
  { id: "F64", from: "A-31-列表回放未停止不可回放", to: "A-31-列表回放未停止不可回放-1024", text: "窗口缩到 1024×720 → 同一面板的最小窗口版本" },
  { id: "F65", from: "A-22-录音记录列表", to: "A-18-回放中", text: "点击回放 → 关闭列表，主舞台从头开始播放" },
  { id: "F66", from: "A-22-录音记录列表", to: "A-23-录音列表为空", text: "删除最后一条记录 → 列表为空" },
  { id: "F67", from: "A-22-录音记录列表", to: "A-28-录音不可用", text: "事件数据或元数据损坏 → 该行标为不可用" },
  { id: "F68", from: "A-22-录音记录列表", to: "C6", text: "模拟器不空闲 → 列表显示统一原因提示" },
  { id: "F69", from: "C6", to: "A-29-列表录制中不可回放", text: "正在现场录制 → 所有回放入口禁用" },
  { id: "F70", from: "C6", to: "A-30-列表曲谱未归零不可回放", text: "曲谱未停止归零 → 所有回放入口禁用" },
  { id: "F71", from: "C6", to: "A-31-列表回放未停止不可回放", text: "录音回放尚未停止 → 所有回放入口禁用" },

  { id: "F72", from: "A-22-录音记录列表", to: "A-33-导出下拉展开", text: "点击某行导出 → 展开下拉菜单" },
  { id: "F73", from: "A-33-导出下拉展开", to: "A-33-导出下拉展开-1024", text: "窗口缩到 1024×720 → 同一面板的最小窗口版本" },
  { id: "F74", from: "A-33-导出下拉展开", to: "A-22-录音记录列表", text: "选择 WAV 或 MP3 → 发起对应导出并收起菜单" },
  { id: "F75", from: "A-22-录音记录列表", to: "A-34-导出下拉向上展开", text: "底部记录空间不足 → 菜单向上展开" },
  { id: "F76", from: "A-34-导出下拉向上展开", to: "A-34-导出下拉向上展开-1024", text: "窗口缩到 1024×720 → 同一面板的最小窗口版本" },

  { id: "F77", from: "A-01-1440x900 主界面", to: "A-44-左手音区独立调整", text: "按 Q 或 E → 只调整左手音区" },
  { id: "F78", from: "A-44-左手音区独立调整", to: "A-45-右手音区独立调整", text: "左手调整后 → 右手音区保持不变" },
  { id: "F79", from: "A-45-右手音区独立调整", to: "A-46-跨域和弦双手承接", text: "跨域和弦 → 双手按实际音高分别承接" },
  { id: "F80", from: "A-01-1440x900 主界面", to: "C7", text: "开启自动升降调 → 按目标音高计算" },
  { id: "F81", from: "C7", to: "A-47-自动升降调已开启", text: "目标音高可对齐 → 调整有效映射" },
  { id: "F82", from: "C7", to: "A-48-自动升降调未加载曲谱不执行", text: "未加载曲谱 → 不执行调整" },
  { id: "F83", from: "A-47-自动升降调已开启", to: "A-44-左手音区独立调整", text: "手动按 Q 或 E → 只做当次调整，不关闭自动升降调" },

  { id: "F84", from: "A-01-1440x900 主界面", to: "C8", text: "在辅助功能里选择延音模式 → 按模式生效" },
  { id: "F85", from: "C8", to: "A-39-延音模式持续延音", text: "持续延音 → 开启后一直保持延音" },
  { id: "F86", from: "C8", to: "A-40-延音模式曲谱延音", text: "曲谱延音 → 目标音符开始时踩下" },
  { id: "F87", from: "A-40-延音模式曲谱延音", to: "A-41-曲谱延音停顿释放", text: "曲谱停顿达到一拍 → 延音释放" },
  { id: "F88", from: "A-41-曲谱延音停顿释放", to: "A-40-延音模式曲谱延音", text: "后续音符重新开始 → 再踩下" },
  { id: "F89", from: "A-40-延音模式曲谱延音", to: "A-42-手动踏板叠加曲谱延音", text: "按住空格 → 手动踏板与曲谱延音叠加" },
  { id: "F90", from: "A-42-手动踏板叠加曲谱延音", to: "A-43-松开空格后曲谱延音继续", text: "松开空格 → 曲谱延音继续按原规则执行" },
  { id: "F91", from: "A-43-松开空格后曲谱延音继续", to: "C8", text: "重新选择延音模式 → 回到模式选择" },

  { id: "F92", from: "A-01-1440x900 主界面", to: "C9", text: "开启自动黑键 → 按曲谱时间接管目标黑键" },
  { id: "F93", from: "C9", to: "A-49-自动黑键混合和弦", text: "目标含黑键和白键 → 只等待白键" },
  { id: "F94", from: "C9", to: "A-50-自动黑键纯黑键目标", text: "目标全部为黑键 → 系统完成后自动推进" },
  { id: "F95", from: "C9", to: "A-51-自动黑键非目标黑键手动", text: "按下非目标黑键 → 正常发声，按错规则不变" },
  { id: "F96", from: "C9", to: "A-53-自动黑键未加载曲谱不执行", text: "未加载曲谱 → 不执行，琴键保持手动" },
  { id: "F97", from: "A-50-自动黑键纯黑键目标", to: "A-52-自动黑键同一目标不重复", text: "同一目标黑键 → 只产生一次发声事件" },

  { id: "F98", from: "A-01-1440x900 主界面", to: "C10", text: "点击辅助功能 → 打开统一配置弹窗" },
  { id: "F99", from: "C10", to: "A-55-辅助模式配置", text: "默认状态 → 四个辅助功能全部关闭" },
  { id: "F100", from: "A-55-辅助模式配置", to: "A-55-辅助模式配置-1024", text: "窗口缩到 1024×720 → 同一面板的最小窗口版本" },
  { id: "F101", from: "A-55-辅助模式配置", to: "A-56-辅助模式全部开启", text: "逐项开启 → 下方指示灯同步点亮" },
  { id: "F102", from: "A-56-辅助模式全部开启", to: "A-49-自动黑键混合和弦", text: "开启自动黑键 → 目标黑键由系统接管" },

  { id: "F103", from: "A-09-轨道与声部选择", to: "A-54-单轨分割点设置", text: "单轨曲谱 → 按分割点分配左右手" },
  { id: "F104", from: "A-54-单轨分割点设置", to: "A-54-单轨分割点设置-1024", text: "窗口缩到 1024×720 → 同一面板的最小窗口版本" },
  { id: "F105", from: "A-54-单轨分割点设置", to: "A-02-等待模式", text: "确认分割点 → 主界面按分手结果跟弹" },
  { id: "F106", from: "A-46-跨域和弦双手承接", to: "A-57-音区重叠", text: "继续调整音区 → 两手音区重叠，保留设置不纠正" },

  { id: "F107", from: "A-55-辅助模式配置", to: "A-58-辅助模式延音下拉展开", text: "展开延音模式 select → 三个选项完整展示" },

  { id: "F108", from: "A-09-轨道与声部选择", to: "A-59-载入完成待播放", text: "确认轨道与声部 → 载入完成，停在停止态，不自动播放" },
  { id: "F109", from: "A-54-单轨分割点设置", to: "A-59-载入完成待播放", text: "确认分割点 → 载入完成，停在停止态，不自动播放" },
  { id: "F110", from: "A-59-载入完成待播放", to: "A-60-播放倒计时", text: "点击播放 → 屏幕中央先倒数 3、2、1" },
  { id: "F111", from: "A-60-播放倒计时", to: "A-01-1440x900 主界面", text: "倒计时结束 → 曲谱开始推进，进入跟弹" },
  { id: "F112", from: "A-05-暂停", to: "A-61-继续倒计时", text: "点击继续 → 先倒数 3、2、1 再从原进度恢复" },
  { id: "F113", from: "A-63-自动演奏中", to: "A-62-重新开始倒计时", text: "点击重新开始 → 回到开头并倒数 3、2、1" },
  { id: "F114", from: "A-61-继续倒计时", to: "A-02-等待模式", text: "倒计时结束 → 从原进度继续跟弹" },
  { id: "F115", from: "A-62-重新开始倒计时", to: "A-63-自动演奏中", text: "倒计时结束 → 从曲谱开头重新开始" },
  { id: "F116", from: "A-01-1440x900 主界面", to: "A-63-自动演奏中", text: "点击自动演奏 → 系统按曲谱原音高自动发声" },
  { id: "F117", from: "A-02-等待模式", to: "A-66-区间练习设置", text: "点击区间练习 → 打开起始与结束小节设置" },
  { id: "F118", from: "A-66-区间练习设置", to: "A-66-区间练习设置-1024", text: "窗口缩到 1024×720 → 同一面板的最小窗口版本" },
  { id: "F119", from: "A-66-区间练习设置", to: "A-67-区间练习范围非法", text: "起始小节大于结束小节 → 结束小节自动收敛并提示" },
  { id: "F120", from: "A-66-区间练习设置", to: "A-64-区间练习中", text: "确认区间 → 只判定区间内的目标组" },
  { id: "F121", from: "A-67-区间练习范围非法", to: "A-64-区间练习中", text: "收敛后确认 → 进入区间练习" },
  { id: "F122", from: "A-64-区间练习中", to: "A-65-区间练习回到起点", text: "弹完区间最后一组 → 回到起始小节，不倒计时" },
  { id: "F123", from: "A-64-区间练习中", to: "A-22-录音记录列表", text: "区间练习进行中 → 模拟器非空闲，回放入口禁用" }
];
// 画布布局与引导线布线：按方案摆好画板，再画分区标题、小组标题、画面标注、条件节点和引导线。
// 布线带碰撞检查：线段不穿过任何画板、条件节点和已放好的文字；同一分区内的引导线互不重叠，
// 跨分区引导线允许互相交叉，但不允许并线。标注不压画面、不压别的标注。
// 放不下时换一层、换一个位置或换一个锚点，全部候选都放不下才记为失败。

function buildCanvas(page, framesByName) {
  const placed = {};        // 画板名或条件节点 id -> 外框
  const rows = {};          // 小组 id -> 小组信息
  const partRowsById = {};  // 分区 id -> 小组 id 顺序
  const parts = [];
  const solids = [];        // 画板和条件节点，布线时要避让
  const textRects = [];     // 已放好的文字外框
  const segments = [];      // 已放好的引导线线段

  // 量出文字自然宽度。文字框按自然宽度收紧，碰撞判断才和看得见的文字一致。
  function fitWidth(text, size, font, maxW) {
    const natural = flowMeasure(page, text, size, font);
    return Math.max(40, Math.min(Math.round(natural) + 8, maxW));
  }

  // 记录一个文字节点的外框，供后续布线和审计使用。fit 为真时按自然宽度收紧文字框。
  function addText(o) {
    const info = flowText(page, o.fit ? Object.assign({}, o, { w: fitWidth(o.text, o.size || FLOW_LABEL_SIZE, o.font, o.maxW) }) : o);
    textRects.push({ x: info.x, y: info.y, w: info.w, h: info.h, name: o.name, text: o.text, size: info.size });
    return info;
  }

  // 第一步：摆画板和条件节点，算出每个小组和每个分区的范围。
  let partY = 0;
  for (const part of CANVAS_PARTS) {
    const partTop = partY;
    let rowY = partTop + GEO.partHead;
    const partRows = [];
    for (const row of part.rows) {
      const rowTop = rowY;
      const framesY = rowTop + GEO.rowHead;
      let x = 0;
      let maxH = 0;
      const items = [];
      for (const item of row.items) {
        if (item.frame) {
          const node = framesByName[item.frame];
          if (!node) throw new Error("画布方案引用了不存在的画板：" + item.frame);
          node.x = x;
          node.y = framesY;
          const box = { name: item.frame, kind: "frame", x: x, y: framesY, w: node.width, h: node.height, rowId: row.id, note: item.note };
          placed[item.frame] = box;
          items.push(box);
          solids.push(box);
          maxH = Math.max(maxH, node.height);
          x += node.width + GEO.frameGap;
        } else {
          const spec = CONDITIONS[item.cond];
          if (!spec) throw new Error("画布方案引用了不存在的条件节点：" + item.cond);
          flowCondition(page, { name: "Condition/" + item.cond, x: x, y: framesY, w: spec.w, h: spec.h, title: spec.title, lines: spec.lines });
          const box = { name: item.cond, kind: "cond", x: x, y: framesY, w: spec.w, h: spec.h, rowId: row.id, title: spec.title, lines: spec.lines };
          placed[item.cond] = box;
          items.push(box);
          solids.push(box);
          maxH = Math.max(maxH, spec.h);
          x += spec.w + GEO.frameGap;
        }
      }
      const info = { id: row.id, partId: part.id, title: row.title, top: rowTop, framesY: framesY, bottom: framesY + maxH + GEO.noteH, maxH: maxH, items: items, width: x - GEO.frameGap };
      rows[row.id] = info;
      partRows.push(info);
      rowY = info.bottom + GEO.rowGap;
    }
    const partBottom = rowY - GEO.rowGap;
    const partWidth = Math.max.apply(null, partRows.map(function (r) { return r.width; }));
    parts.push({ id: part.id, title: part.title, sub: part.sub, top: partTop, bottom: partBottom, width: partWidth, rows: partRows });
    partRowsById[part.id] = partRows.map(function (r) { return r.id; });
    partY = partBottom + GEO.partGap;
  }

  // 第二步：画分区边框、分区标题、小组标题和画面标注。
  for (const part of parts) {
    flowPartBox(page, { name: "PartBox/" + part.id, x: -GEO.partPad, y: part.top - 32, w: part.width + GEO.partPad * 2, h: part.bottom - part.top + 64 });
    addText({ name: "PartTitle/" + part.id, text: part.title, x: 0, y: part.top, fit: true, maxW: 1200, size: 32, font: FONT.cjkBold, color: FLOW.partTitle, line: 48 });
    addText({ name: "PartSub/" + part.id, text: part.sub, x: 0, y: part.top + 60, fit: true, maxW: 1400, size: 14, color: FLOW.partSub, line: 21 });
    for (const row of part.rows) {
      addText({ name: "GroupTitle/" + row.id, text: row.title, x: 0, y: row.top, fit: true, maxW: 900, size: 16, font: FONT.cjkBold, color: FLOW.groupTitle, line: 24 });
      for (const item of row.items) {
        if (item.kind !== "frame") continue;
        // 标注按自然宽度收紧，给从画面底边进出的引导线留出位置。
        addText({ name: "FrameNote/" + item.name, text: item.note, x: item.x, y: item.y + item.h + GEO.noteGap, fit: true, maxW: Math.min(Math.round(item.w * 0.55), 620), color: FLOW.note });
      }
    }
  }

  // 轴对齐线段与矩形的相交判断。grow 为正时放大矩形，为负时收缩矩形。
  function segHitsRect(s, r, grow) {
    const x1 = Math.min(s.x1, s.x2);
    const x2 = Math.max(s.x1, s.x2);
    const y1 = Math.min(s.y1, s.y2);
    const y2 = Math.max(s.y1, s.y2);
    return x2 > r.x - grow && x1 < r.x + r.w + grow && y2 > r.y - grow && y1 < r.y + r.h + grow;
  }

  // 两条线段是否并线：同一条水平线或竖线上并且范围重叠。并线会让两条引导线看起来合成一条，
// 所以一律拒绝。两条引导线互相交叉是允许的，规则只要求不穿过无关画面。
  function segsCollinear(a, b, pad) {
    const aH = a.y1 === a.y2;
    const bH = b.y1 === b.y2;
    if (aH !== bH) return false;
    if (aH) {
      return Math.abs(a.y1 - b.y1) <= pad &&
        Math.min(Math.max(a.x1, a.x2), Math.max(b.x1, b.x2)) + pad >= Math.max(Math.min(a.x1, a.x2), Math.min(b.x1, b.x2)) - pad;
    }
    return Math.abs(a.x1 - b.x1) <= pad &&
      Math.min(Math.max(a.y1, a.y2), Math.max(b.y1, b.y2)) + pad >= Math.max(Math.min(a.y1, a.y2), Math.min(b.y1, b.y2)) - pad;
  }

  // 走线位置候选。靠外的位置先试，这样同一条走线区里先放的线贴边，后放的线有地方让开。
  function fracOrders(a, b, wide) {
    const aLeft = a.x < b.x;
    // 跨分区引导线要和其他引导线共用同一条画面边，锚点给得更密，边的上下两端都能找到空位。
    const outer = wide
      ? [0.97, 0.91, 0.85, 0.79, 0.73, 0.67, 0.61, 0.55, 0.49, 0.43, 0.37, 0.31, 0.25, 0.19, 0.13, 0.07]
      : [0.95, 0.85, 0.7, 0.55, 0.4, 0.25, 0.15, 0.05];
    const inner = outer.slice().reverse();
    return { src: aLeft ? outer : inner, tgt: aLeft ? inner : outer };
  }

  function toSegments(points, gutter) {
    const out = [];
    for (let i = 0; i < points.length - 1; i++) {
      out.push({ x1: points[i][0], y1: points[i][1], x2: points[i + 1][0], y2: points[i + 1][1], gutter: !!gutter });
    }
    return out;
  }

  // 判断引导线类型：同一小组相邻走直线，同一小组不相邻走行内走线区，
  // 同一分区相邻小组走小组之间的走线区，其余走左侧回流通道。
  function arrowKind(a, b, ra, rb) {
    if (ra.id === rb.id) {
      const ia = ra.items.indexOf(a);
      const ib = rb.items.indexOf(b);
      return Math.abs(ia - ib) === 1 ? "row" : "corridor";
    }
    if (ra.partId === rb.partId) {
      const order = partRowsById[ra.partId];
      const ia = order.indexOf(ra.id);
      const ib = order.indexOf(rb.id);
      if (Math.abs(ia - ib) === 1) return ib > ia ? "down" : "up";
    }
    return "gutter";
  }

  function routeCandidates(kind, a, b, ra, rb) {
    const out = [];
    if (kind === "row") {
      // 高度取两个画面共同覆盖的那一段，保证线段两端都落在画面边上。
      const yLo = Math.max(a.y, b.y) + 12;
      const yHi = Math.min(a.y + a.h, b.y + b.h) - 12;
      const leftToRight = a.x < b.x;
      [0.5, 0.42, 0.58, 0.34, 0.66, 0.26, 0.74].forEach(function (f) {
        const y = Math.round(yLo + (yHi - yLo) * f);
        out.push({ points: leftToRight ? [[a.x + a.w, y], [b.x, y]] : [[a.x, y], [b.x + b.w, y]], skip: -1 });
      });
      return out;
    }
    const ord = fracOrders(a, b, kind === "gutter");
    if (kind === "corridor") {
      for (let lv = 0; lv < GEO.rowLevels.length; lv++) {
        const y = ra.top + GEO.rowLevels[lv];
        ord.src.forEach(function (sf) {
          ord.tgt.forEach(function (tf) {
            const sx = Math.round(a.x + a.w * sf);
            const tx = Math.round(b.x + b.w * tf);
            out.push({ points: [[sx, a.y], [sx, y], [tx, y], [tx, b.y]], skip: -1 });
          });
        });
      }
      return out;
    }
    if (kind === "down") {
      const gapTop = ra.bottom;
      for (let lv = 0; lv < GEO.gapLevels.length; lv++) {
        const y = gapTop + GEO.gapLevels[lv];
        ord.src.forEach(function (sf) {
          ord.tgt.forEach(function (tf) {
            const sx = Math.round(a.x + a.w * sf);
            const tx = Math.round(b.x + b.w * tf);
            out.push({ points: [[sx, a.y + a.h], [sx, y], [tx, y], [tx, b.y]], skip: -1 });
          });
        });
      }
      return out;
    }
    if (kind === "up") {
      const gapTop = rb.bottom;
      for (let lv = 0; lv < GEO.gapLevels.length; lv++) {
        const y = gapTop + GEO.gapLevels[lv];
        ord.src.forEach(function (sf) {
          ord.tgt.forEach(function (tf) {
            const sx = Math.round(a.x + a.w * sf);
            const tx = Math.round(b.x + b.w * tf);
            out.push({ points: [[sx, a.y], [sx, y], [tx, y], [tx, b.y + b.h]], skip: -1 });
          });
        });
      }
      return out;
    }
    // 左侧回流通道：第 2 段是通道里的竖线，标注不锚在这条线上，避免挡住别的通道线。
    for (let lane = 0; lane < GEO.laneCount; lane++) {
      const lx = GEO.laneStart + lane * GEO.laneStep;
      for (let la = 0; la < GEO.rowLevels.length; la++) {
        for (let lb = 0; lb < GEO.rowLevels.length; lb++) {
          const ya = ra.top + GEO.rowLevels[la];
          const yb = rb.top + GEO.rowLevels[lb];
          if (ya === yb) continue;
          ord.src.forEach(function (sf) {
            ord.tgt.forEach(function (tf) {
              const sx = Math.round(a.x + a.w * sf);
              const tx = Math.round(b.x + b.w * tf);
              out.push({ points: [[sx, a.y], [sx, ya], [lx, ya], [lx, yb], [tx, yb], [tx, b.y]], skip: 2 });
            });
          });
        }
      }
    }
    return out;
  }

  // 标注锚点：每条线段取三个位置，两侧各一个候选。线段太短的不用。
  function labelCandidates(points, text, skip, noCorridor) {
    const out = [];
    // 左侧回流通道只走线不放标注：通道里的竖线要贯穿整个分区，标注落在通道里会挡住后面的线。
    const push = function (c) {
      if (noCorridor && c.x < 0) return;
      out.push(c);
    };
    const natural = flowMeasure(page, text, FLOW_LABEL_SIZE, FONT.cjk);
    for (let i = 0; i < points.length - 1; i++) {
      if (i === skip) continue;
      const p = points[i];
      const q = points[i + 1];
      const len = Math.abs(q[0] - p[0]) + Math.abs(q[1] - p[1]);
      if (len < 60) continue;
      const horizontal = p[1] === q[1];
      const maxW = horizontal ? Math.max(120, Math.min(420, len - 24)) : 320;
      const w = Math.max(40, Math.min(Math.round(natural) + 8, maxW));
      const h = Math.max(1, Math.ceil(natural / w)) * FLOW_LABEL_LINE;
      [0.5, 0.3, 0.7].forEach(function (f) {
        const cx = Math.round(p[0] + (q[0] - p[0]) * f);
        const cy = Math.round(p[1] + (q[1] - p[1]) * f);
        if (horizontal) {
          push({ x: cx - Math.round(w / 2), y: p[1] - 12 - h, w: w, h: h, len: len, align: "CENTER" });
          push({ x: cx - Math.round(w / 2), y: p[1] + 12, w: w, h: h, len: len, align: "CENTER" });
        } else {
          push({ x: p[0] + 12, y: cy - Math.round(h / 2), w: w, h: h, len: len, align: "LEFT" });
          push({ x: p[0] - 12 - w, y: cy - Math.round(h / 2), w: w, h: h, len: len, align: "LEFT" });
        }
      });
    }
    // 优先用长的线段，长的线段旁边空间大。
    out.sort(function (m, n) { return n.len - m.len; });
    return out;
  }

  function labelFits(c, ownSegs) {
    for (const b of solids) {
      if (c.x < b.x + b.w && b.x < c.x + c.w && c.y < b.y + b.h && b.y < c.y + c.h) return false;
    }
    for (const t of textRects) {
      if (c.x < t.x + t.w + 8 && t.x < c.x + c.w + 8 && c.y < t.y + t.h + 6 && t.y < c.y + c.h + 6) return false;
    }
    for (const s of segments.concat(ownSegs)) {
      if (segHitsRect(s, c, 6)) return false;
    }
    return true;
  }

  // 第三步：布线并画出引导线、箭头和动作标注。
  const arrows = [];
  const failed = [];
  // 布线失败原因统计：每条候选路线记下被哪一类碰撞拒绝，方便定位布不通的引导线。
  const reasons = {};
  const samples = {};
  const failedDetail = {};
  const noteReason = function (id, why, cand) {
    if (!reasons[id]) { reasons[id] = {}; samples[id] = []; }
    const key = why || "unknown";
    reasons[id][key] = (reasons[id][key] || 0) + 1;
    if (samples[id].length < 4) samples[id].push({ why: key, points: cand.points });
  };
  for (const arrow of CANVAS_ARROWS) {
    const a = placed[arrow.from];
    const b = placed[arrow.to];
    if (!a || !b) throw new Error("引导线 " + arrow.id + " 引用了不存在的节点：" + arrow.from + " → " + arrow.to);
    const ra = rows[a.rowId];
    const rb = rows[b.rowId];
    const kind = arrowKind(a, b, ra, rb);
    const isGutter = kind === "gutter";
    const cands = routeCandidates(kind, a, b, ra, rb);
    let done = null;
    let routeOk = 0;
    let labelFail = 0;
    for (const cand of cands) {
      const pts = cand.points;
      const own = toSegments(pts, isGutter);
      let ok = true;
      let why = null;
      for (let si = 0; si < own.length; si++) {
        const s = own[si];
        for (const box of solids) {
          if (segHitsRect(s, box, -2)) { ok = false; why = "画面 " + box.name + " 挡住第 " + si + " 段"; break; }
        }
        if (!ok) break;
        for (const t of textRects) {
          if (segHitsRect(s, t, 4)) { ok = false; why = "文字 " + t.name + " 挡住第 " + si + " 段"; break; }
        }
        if (!ok) break;
        for (const other of segments) {
          if (segsCollinear(s, other, 6)) { ok = false; why = "与已有线段并线，第 " + si + " 段"; break; }
        }
        if (!ok) break;
      }
      if (!ok) { noteReason(arrow.id, why, cand); continue; }
      routeOk += 1;
      let labelRect = null;
      for (const c of labelCandidates(pts, arrow.text, cand.skip, isGutter)) {
        if (labelFits(c, own)) { labelRect = c; break; }
      }
      if (!labelRect) { labelFail += 1; continue; }
      done = { points: pts, segs: own, label: labelRect };
      break;
    }
    if (!done) {
      failed.push(arrow.id + "（" + arrow.from + " → " + arrow.to + "，类型 " + kind + "，可行路线 " + routeOk + "，标注放不下 " + labelFail + "）");
      failedDetail[arrow.id] = { reasons: reasons[arrow.id] || {}, samples: samples[arrow.id] || [] };
      continue;
    }
    const pts = done.points;
    const last = pts[pts.length - 1];
    const prev = pts[pts.length - 2];
    const dir = last[0] > prev[0] ? "right" : last[0] < prev[0] ? "left" : last[1] > prev[1] ? "down" : "up";
    flowPolyline(page, { name: "FlowLine/" + arrow.id, points: pts });
    flowHead(page, { name: "FlowHead/" + arrow.id, tip: last, dir: dir });
    addText({ name: "FlowLabel/" + arrow.id, text: arrow.text, x: done.label.x, y: done.label.y, w: done.label.w, align: done.label.align, color: FLOW.label });
    for (const s of done.segs) segments.push(s);
    arrows.push({
      id: arrow.id, from: arrow.from, to: arrow.to, kind: kind, text: arrow.text,
      points: pts, label: { x: done.label.x, y: done.label.y, w: done.label.w, h: done.label.h }
    });
  }

  return {
    geo: GEO,
    parts: parts.map(function (p) {
      return { id: p.id, title: p.title, sub: p.sub, top: p.top, bottom: p.bottom, width: p.width, rows: p.rows.map(function (r) { return r.id; }) };
    }),
    rows: Object.keys(rows).map(function (id) {
      const r = rows[id];
      return { id: r.id, partId: r.partId, title: r.title, top: r.top, framesY: r.framesY, bottom: r.bottom, width: r.width, items: r.items.map(function (i) { return { name: i.name, kind: i.kind, x: i.x, y: i.y, w: i.w, h: i.h }; }) };
    }),
    arrows: arrows,
    failed: failed,
    failedDetail: failedDetail
  };
}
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
