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
