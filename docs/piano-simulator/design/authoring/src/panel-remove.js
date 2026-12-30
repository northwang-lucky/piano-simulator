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
