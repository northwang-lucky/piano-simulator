const OVERVIEW_NAMES = {"overview-P1.png": "overview-main-window.png", "overview-P2.png": "overview-audio-unsupported.png", "overview-P3.png": "overview-score-follow-live.png", "overview-P4.png": "overview-recording-playback-stage.png", "overview-P5.png": "overview-key-mapping.png", "overview-P6.png": "overview-score-import-track-selection.png", "overview-P7.png": "overview-remove-score-confirm.png", "overview-P8-1.png": "overview-recording-completion-blank.png", "overview-P8-2.png": "overview-recording-save-limit-risk.png", "overview-P9-1.png": "overview-recording-library-list-rename-delete.png", "overview-P9-2.png": "overview-recording-library-empty-unavailable-busy-score.png", "overview-P9-3.png": "overview-recording-library-playback-busy-export.png", "overview-P10.png": "overview-dual-hand-auto-pitch.png", "overview-P11.png": "overview-sustain-modes.png", "overview-P12.png": "overview-auto-black-keys.png", "overview-P13.png": "overview-auxiliary-config.png"};

// 分区总览：在临时副本里把每个分区的画板和标注克隆进一个画框，供整分区导出。
// 整页导出受 64MP 上限限制，所以按分区导出；分区过大时按小组拆成两张。
// 临时副本不写回设计稿，交付的设计稿里没有这些总览画框。

const page = figma.root.children[0];
const LIMIT = 60000000;
const PAD = 60;
const GUTTER_X = -1160;

const children = page.children.slice();
const frames = children.filter(function (c) { return c.type === "FRAME"; });
const others = children.filter(function (c) { return c.type !== "FRAME"; });

function boxOf(node) {
  const b = node.absoluteBoundingBox;
  if (b && typeof b.x === "number" && typeof b.width === "number") {
    return { x: b.x, y: b.y, w: b.width, h: b.height };
  }
  return { x: node.x || 0, y: node.y || 0, w: node.width || 0, h: node.height || 0 };
}

const partBoxes = others.filter(function (c) { return c.name.indexOf("PartBox/") === 0; });
const out = { parts: [] };

for (const pb of partBoxes) {
  const partId = pb.name.slice(8);
  const pbox = boxOf(pb);
  // 这个分区的小组标题按 y 排序，用来决定拆分位置。
  const titles = others.filter(function (c) {
    // 小组编号是「分区号 + R + 序号」，必须带上 R，否则 P1 会把 P10、P11 的小组标题也算进来。
    return c.name.indexOf("GroupTitle/" + partId + "R") === 0;
  }).sort(function (a, b) { return a.y - b.y; });
  // 每张总览最多放两个小组，保证单张不超过导出上限。
  const chunks = [];
  for (let i = 0; i < titles.length; i += 2) {
    const y0 = i === 0 ? pbox.y - PAD : Math.round((titles[i - 1].y + titles[i].y) / 2);
    const y1 = i + 2 < titles.length ? Math.round((titles[i + 1].y + titles[i + 2].y) / 2) : pbox.y + pbox.h + PAD;
    chunks.push({ y0: y0, y1: y1 });
  }
  chunks.forEach(function (chunk, index) {
    const x0 = GUTTER_X;
    const w = Math.round(pbox.x + pbox.w + PAD - x0);
    const h = Math.round(chunk.y1 - chunk.y0);
    const holder = figma.createFrame();
    const suffix = chunks.length > 1 ? "-" + (index + 1) : "";
    holder.name = "Overview/" + partId + suffix;
    holder.resize(w, h);
    holder.fills = [{ type: "SOLID", color: { r: 0.96, g: 0.96, b: 0.96 }, opacity: 1 }];
    holder.clipsContent = true;
    page.appendChild(holder);
    holder.x = -60000;
    holder.y = -60000;
    let count = 0;
    for (const node of frames.concat(others)) {
      const b = boxOf(node);
      if (b.y + b.h <= chunk.y0 || b.y >= chunk.y1) continue;
      const c = node.clone();
      holder.appendChild(c);
      c.x = Math.round(b.x - x0);
      c.y = Math.round(b.y - chunk.y0);
      count += 1;
    }
    out.parts.push({
      id: partId, index: index + 1, holderId: holder.id, w: w, h: h, nodes: count,
      pixels: w * h, overLimit: w * h > LIMIT,
      file: OVERVIEW_NAMES["overview-" + partId + suffix + ".png"] || ("overview-" + partId + suffix + ".png")
    });
  });
}
return JSON.stringify(out);
