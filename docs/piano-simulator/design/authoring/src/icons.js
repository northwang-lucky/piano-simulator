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
