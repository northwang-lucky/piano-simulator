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
