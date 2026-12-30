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
