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
