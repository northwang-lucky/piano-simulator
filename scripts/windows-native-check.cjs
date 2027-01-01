// Windows 原生窗口与 titleBarOverlay 三钮实测入口（仅允许在 win32 运行，防止误点本机鼠标）。
// 以 `npx electron scripts/windows-native-check.cjs` 方式作为 Electron 主进程运行，直接复用生产 createDesktopWindow。
const path = require("node:path");
const fs = require("node:fs");
const { execFileSync } = require("node:child_process");
const { app, BrowserWindow, Menu, protocol, screen, session } = require("electron");
const { APP_SCHEME, APP_SCHEME_PRIVILEGES } = require("../electron/constants.cjs");
const { registerDesktopRuntime, setupApplicationMenu, createDesktopWindow } = require("../electron/lib/window-runtime.cjs");

const DIST_DIR = path.resolve(__dirname, "..", "dist");
const PRELOAD_PATH = path.resolve(__dirname, "..", "electron", "preload.cjs");
const PS_SCRIPT = path.resolve(__dirname, "windows-native-automation.ps1");
const OUT_DIR = process.env.WIN_NATIVE_OUT_DIR || path.resolve("win-native-out");
const PS_BIN = "powershell.exe";

// 原生三钮尺寸常量：Windows titleBarOverlay 在 100% DPI 下高约 32px，每钮宽约 46px。
const CAPTION_HEIGHT_DIP = 32;
const CAPTION_BUTTON_WIDTH_DIP = 46;
const BUTTON_CENTER_OFFSET_FROM_EDGE_DIP = CAPTION_BUTTON_WIDTH_DIP / 2;
const WINDOW_POS_X = 80;
const WINDOW_POS_Y = 60;
const STATE_POLL_INTERVAL_MS = 150;
const STATE_TIMEOUT_MS = 6000;
const HARD_DEADLINE_MS = 110000;

fs.mkdirSync(OUT_DIR, { recursive: true });
protocol.registerSchemesAsPrivileged([{ scheme: APP_SCHEME, privileges: APP_SCHEME_PRIVILEGES }]);

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function runPs(args) {
  return execFileSync(PS_BIN, ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", PS_SCRIPT, ...args], { encoding: "utf8", timeout: 30000 }).trim();
}

function getVisibleRect(pid) {
  return JSON.parse(runPs(["-Action", "bounds", "-ProcessId", String(pid)]));
}

function captureWindow(pid, fileName) {
  const outPath = path.join(OUT_DIR, fileName);
  runPs(["-Action", "capture", "-ProcessId", String(pid), "-OutFile", outPath]);
  return outPath;
}

function focusWindow(pid) {
  runPs(["-Action", "focus", "-ProcessId", String(pid)]);
}

function clickAt(x, y) {
  runPs(["-Action", "click", "-X", String(Math.round(x)), "-Y", String(Math.round(y))]);
}

async function waitUntil(predicate, timeoutMs = STATE_TIMEOUT_MS) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (predicate()) return true;
    await sleep(STATE_POLL_INTERVAL_MS);
  }
  return predicate();
}

/** 计算指定原生按钮中心的物理屏幕坐标：重新取实时可见外框，适配最大化后右边缘变化。 */
function computeButtonPoint(pid, scaleFactor, which) {
  const rect = getVisibleRect(pid);
  const indicesFromRight = { close: 0, maximize: 1, minimize: 2 };
  const idx = indicesFromRight[which];
  const buttonCenterFromRight = (CAPTION_BUTTON_WIDTH_DIP * (idx + 0.5)) * scaleFactor;
  const centerY = rect.top + (CAPTION_HEIGHT_DIP / 2) * scaleFactor;
  return { x: Math.round(rect.right - buttonCenterFromRight), y: Math.round(centerY), rect, button: which };
}

function writeSummaryMarkdown(report) {
  const lines = ["# Windows native titleBarOverlay check", "", `Platform: ${report.platform}, DPI scale: ${report.scaleFactor}`, "", `Overall passed: **${report.passed}**`, "", "| Step | Passed | Click point / state |", "| --- | --- | --- |"];
  for (const s of report.steps) {
    lines.push(`| ${s.name} | ${s.passed} | ${JSON.stringify(s.detail || s.point || {})} |`);
  }
  lines.push("");
  for (const f of report.screenshots) lines.push(`- Screenshot: ${path.basename(f)}`);
  const text = lines.join("\n") + "\n";
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, text);
  fs.writeFileSync(path.join(OUT_DIR, "summary.md"), text);
}

async function main() {
  if (process.platform !== "win32") {
    throw new Error("Refusing to run native caption click test outside win32: " + process.platform);
  }
  await app.whenReady();
  registerDesktopRuntime({
    protocol,
    session,
    app,
    distDir: DIST_DIR,
    downloadDirOverride: process.env.APP_DOWNLOAD_DIR_OVERRIDE,
  });
  setupApplicationMenu(Menu, process.platform);

  const report = { platform: process.platform, scaleFactor: screen.getPrimaryDisplay().scaleFactor, steps: [], screenshots: [] };
  let watchdog = setTimeout(() => { try { fs.writeFileSync(path.join(OUT_DIR, "windows-native-report.json"), JSON.stringify({ ...report, passed: false, error: "hard deadline" }, null, 2)); writeSummaryMarkdown({ ...report, passed: false }); } catch {} app.exit(2); }, HARD_DEADLINE_MS);

  const win = createDesktopWindow({ BrowserWindow, preloadPath: PRELOAD_PATH, distDir: DIST_DIR });
  const pid = process.pid;

  // 1. 等页面与 60 个钢琴采样加载完成
  await waitUntil(() => !win.webContents.isLoading(), 20000);
  let samplesReady = false;
  for (let i = 0; i < 150; i += 1) {
    try {
      const v = await win.webContents.executeJavaScript("document.querySelector('.piano-stage')?.getAttribute('data-samples-ready')");
      if (v === "true") { samplesReady = true; break; }
    } catch {}
    await sleep(300);
  }
  report.samplesReady = samplesReady;
  report.steps.push({ name: "samples-ready", passed: samplesReady, detail: { samplesReady } });
  if (!samplesReady) throw new Error("Renderer samples did not finish loading on Windows");

  // 摆放到固定位置便于截图观察
  win.setPosition(WINDOW_POS_X, WINDOW_POS_Y);
  focusWindow(pid);
  await sleep(800);
  report.screenshots.push(captureWindow(pid, "01-normal.png"));

  // 2. 点原生最大化按钮
  focusWindow(pid);
  const maxPt = computeButtonPoint(pid, report.scaleFactor, "maximize");
  report.steps.push({ name: "click-maximize-point", point: maxPt });
  clickAt(maxPt.x, maxPt.y);
  const maxOk = await waitUntil(() => win.isMaximized(), STATE_TIMEOUT_MS);
  report.steps.push({ name: "native-maximize", passed: maxOk, detail: { isMaximized: win.isMaximized(), bounds: win.getBounds() } });
  await sleep(500);
  report.screenshots.push(captureWindow(pid, "02-maximized.png"));

  // 3. 再点同一个原生按钮还原窗口
  focusWindow(pid);
  const restorePt = computeButtonPoint(pid, report.scaleFactor, "maximize");
  clickAt(restorePt.x, restorePt.y);
  const restoreOk = await waitUntil(() => !win.isMaximized(), STATE_TIMEOUT_MS);
  report.steps.push({ name: "native-restore", passed: restoreOk, detail: { isMaximized: win.isMaximized(), bounds: win.getBounds(), point: { x: restorePt.x, y: restorePt.y } } });
  await sleep(500);
  report.screenshots.push(captureWindow(pid, "03-restored.png"));

  // 4. 点原生最小化按钮并验证窗口最小化
  focusWindow(pid);
  const minPt = computeButtonPoint(pid, report.scaleFactor, "minimize");
  clickAt(minPt.x, minPt.y);
  const minOk = await waitUntil(() => win.isMinimized(), STATE_TIMEOUT_MS);
  report.steps.push({ name: "native-minimize", passed: minOk, detail: { isMinimized: win.isMinimized(), point: { x: minPt.x, y: minPt.y } } });
  // 程序恢复窗口以继续测关闭按钮（最小化本身已验证）
  if (win.isMinimized()) { win.restore(); }
  await sleep(600);
  focusWindow(pid);
  await sleep(300);
  report.screenshots.push(captureWindow(pid, "04-before-close.png"));

  // 5. 点原生关闭按钮并验证窗口关闭事件触发
  const closePt = computeButtonPoint(pid, report.scaleFactor, "close");
  const closedPromise = new Promise((resolve) => {
    const t = setTimeout(() => resolve(false), STATE_TIMEOUT_MS);
    win.once("closed", () => { clearTimeout(t); resolve(true); });
  });
  clickAt(closePt.x, closePt.y);
  const closeOk = await closedPromise;
  report.steps.push({ name: "native-close", passed: closeOk, detail: { closedEventFired: closeOk, point: { x: closePt.x, y: closePt.y } } });

  report.passed = Boolean(samplesReady && maxOk && restoreOk && minOk && closeOk);
  clearTimeout(watchdog);
  fs.writeFileSync(path.join(OUT_DIR, "windows-native-report.json"), JSON.stringify(report, null, 2));
  writeSummaryMarkdown(report);
  console.log("WINDOWS_NATIVE_PASSED=" + report.passed);
  app.exit(report.passed ? 0 : 1);
}

main().catch((error) => {
  try {
    fs.writeFileSync(path.join(OUT_DIR, "windows-native-report.json"), JSON.stringify({ passed: false, error: String(error && error.stack || error) }, null, 2));
  } catch {}
  console.error("WINDOWS_NATIVE_ERROR", error);
  app.exit(1);
});
