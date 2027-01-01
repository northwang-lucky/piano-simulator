// Windows 原生窗口与 titleBarOverlay 三钮实测入口（仅允许在 win32 运行，防止误点本机鼠标）。
// 以 `npx electron scripts/windows-native-check.cjs` 方式作为 Electron 主进程运行，复用生产 createDesktopWindow。
// 所有 PowerShell 调用均为异步非阻塞，避免 Electron 主线程被 execFileSync 卡住导致跨线程窗口消息互等死锁。
const path = require("node:path");
const fs = require("node:fs");
const { execFile } = require("node:child_process");
const { app, BrowserWindow, Menu, protocol, screen, session } = require("electron");
const { APP_SCHEME, APP_SCHEME_PRIVILEGES } = require("../electron/constants.cjs");
const { registerDesktopRuntime, setupApplicationMenu, createDesktopWindow } = require("../electron/lib/window-runtime.cjs");

const DIST_DIR = path.resolve(__dirname, "..", "dist");
const PRELOAD_PATH = path.resolve(__dirname, "..", "electron", "preload.cjs");
const PS_SCRIPT = path.resolve(__dirname, "windows-native-automation.ps1");
const OUT_DIR = process.env.WIN_NATIVE_OUT_DIR || path.resolve("win-native-out");
const PS_BIN = "powershell.exe";

// Windows 原生 titleBarOverlay 三钮几何参数（100% DPI）：高度 32px，单钮宽 46px，共三钮。
const CAPTION_HEIGHT_DIP = 32;
const CAPTION_BUTTON_WIDTH_DIP = 46;
const WINDOW_POS_X = 80;
const WINDOW_POS_Y = 60;
const STATE_POLL_INTERVAL_MS = 150;
const STATE_TIMEOUT_MS = 6000;
const PS_CALL_TIMEOUT_MS = 12000;
const HARD_DEADLINE_MS = 105000;

fs.mkdirSync(OUT_DIR, { recursive: true });
protocol.registerSchemesAsPrivileged([{ scheme: APP_SCHEME, privileges: APP_SCHEME_PRIVILEGES }]);
// 阻止「最后一个窗口关闭自动退出」抢先杀掉进程：点原生关闭按钮后我们要先把断言写进报告再显式退出。
app.on("window-all-closed", (event) => { event.preventDefault(); });

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function runPs(args, timeoutMs = PS_CALL_TIMEOUT_MS) {
  return new Promise((resolve, reject) => {
    execFile(PS_BIN, ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File", PS_SCRIPT, ...args], { encoding: "utf8", timeout: timeoutMs, maxBuffer: 4 * 1024 * 1024 }, (error, stdout, stderr) => {
      if (error) { error.stderr = stderr; reject(error); return; }
      resolve(stdout.trim());
    });
  });
}

const report = { platform: process.platform, scaleFactor: 1, steps: [], screenshots: [], warnings: [], passed: false };

function saveReport() {
  fs.writeFileSync(path.join(OUT_DIR, "windows-native-report.json"), JSON.stringify(report, null, 2));
}

async function safeFocus(pid) {
  try {
    await runPs(["-Action", "focus", "-ProcessId", String(pid)], 6000);
  } catch (error) {
    report.warnings.push(`focus warning: ${String(error.message || error)}`);
  }
  await sleep(300);
}

function getVisibleRect(pid) {
  return runPs(["-Action", "bounds", "-ProcessId", String(pid)]).then((s) => JSON.parse(s));
}

async function captureWindow(pid, fileName) {
  const outPath = path.join(OUT_DIR, fileName);
  const outJson = await runPs(["-Action", "capture", "-ProcessId", String(pid), "-OutFile", outPath]);
  report.screenshots.push(outPath);
  return JSON.parse(outJson);
}

async function clickAt(x, y) {
  await runPs(["-Action", "click", "-X", String(Math.round(x)), "-Y", String(Math.round(y))]);
}

async function waitUntil(predicate, timeoutMs = STATE_TIMEOUT_MS) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (predicate()) return true;
    await sleep(STATE_POLL_INTERVAL_MS);
  }
  return predicate();
}

async function computeButtonPoint(pid, scaleFactor, which) {
  const rect = await getVisibleRect(pid);
  const indicesFromRight = { close: 0, maximize: 1, minimize: 2 };
  const idx = indicesFromRight[which];
  const buttonCenterFromRight = (CAPTION_BUTTON_WIDTH_DIP * (idx + 0.5)) * scaleFactor;
  const centerY = rect.top + (CAPTION_HEIGHT_DIP / 2) * scaleFactor;
  return { x: Math.round(rect.right - buttonCenterFromRight), y: Math.round(centerY), rect, button: which };
}

function writeSummaryMarkdown(r) {
  const lines = ["# Windows native titleBarOverlay check", "", `Platform: ${r.platform}, DPI scale: ${r.scaleFactor}`, "", `Overall passed: **${r.passed}**`, "", "| Step | Passed | Detail |", "| --- | --- | --- |"];
  for (const s of r.steps) {
    const info = s.detail ? JSON.stringify(s.detail) : (s.point ? JSON.stringify(s.point) : (s.shotInfo ? JSON.stringify(s.shotInfo) : ""));
    lines.push(`| ${s.name} | ${s.passed ?? ""} | ${info} |`);
  }
  if (r.warnings.length > 0) {
    lines.push("", "## Warnings", ...r.warnings.map((w) => `- ${w}`));
  }
  lines.push("");
  for (const f of r.screenshots) lines.push(`- Screenshot: ${path.basename(f)}`);
  const text = lines.join("\n") + "\n";
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, text);
  fs.writeFileSync(path.join(OUT_DIR, "summary.md"), text);
}

function persistReport(r) {
  saveReport();
  writeSummaryMarkdown(r);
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

  report.scaleFactor = screen.getPrimaryDisplay().scaleFactor;
  report.screenSize = screen.getPrimaryDisplay().size;
  let watchdog = setTimeout(() => { report.error = "hard deadline"; persistReport(report); app.exit(2); }, HARD_DEADLINE_MS);

  const win = createDesktopWindow({ BrowserWindow, preloadPath: PRELOAD_PATH, distDir: DIST_DIR });
  const pid = process.pid;

  await waitUntil(() => !win.webContents.isLoading(), 20000);
  let samplesReady = false;
  for (let i = 0; i < 120; i += 1) {
    try {
      const v = await win.webContents.executeJavaScript("document.querySelector('.piano-stage')?.getAttribute('data-samples-ready')");
      if (v === "true") { samplesReady = true; break; }
    } catch {}
    await sleep(300);
  }
  report.samplesReady = samplesReady;
  report.steps.push({ name: "samples-ready", passed: samplesReady, detail: { samplesReady } });
  persistReport(report);
  if (!samplesReady) throw new Error("Renderer samples did not finish loading on Windows");

  // 摆放到屏幕可见范围内并确保非最大化
  if (win.isMaximized()) { win.unmaximize(); }
  win.setContentBounds({ x: WINDOW_POS_X, y: WINDOW_POS_Y, width: 1440, height: 900 + 32 });
  await sleep(600);
  await safeFocus(pid);
  const shot1 = await captureWindow(pid, "01-normal.png");
  report.steps.push({ name: "screenshot-normal", passed: true, shotInfo: shot1 });
  persistReport(report);

  // 点原生最大化按钮
  await safeFocus(pid);
  const maxPt = await computeButtonPoint(pid, report.scaleFactor, "maximize");
  await clickAt(maxPt.x, maxPt.y);
  const maxOk = await waitUntil(() => win.isMaximized(), STATE_TIMEOUT_MS);
  report.steps.push({ name: "native-maximize", passed: maxOk, point: { x: maxPt.x, y: maxPt.y, rect: maxPt.rect }, detail: { isMaximized: win.isMaximized(), contentBounds: win.getContentBounds() } });
  persistReport(report);
  await sleep(500);
  const shot2 = await captureWindow(pid, "02-maximized.png");
  report.steps.push({ name: "screenshot-maximized", passed: true, shotInfo: shot2 });
  persistReport(report);

  // 再点同一个原生按钮还原
  await safeFocus(pid);
  const restorePt = await computeButtonPoint(pid, report.scaleFactor, "maximize");
  await clickAt(restorePt.x, restorePt.y);
  const restoreOk = await waitUntil(() => !win.isMaximized(), STATE_TIMEOUT_MS);
  report.steps.push({ name: "native-restore", passed: restoreOk, point: { x: restorePt.x, y: restorePt.y, rect: restorePt.rect }, detail: { isMaximized: win.isMaximized(), contentBounds: win.getContentBounds() } });
  persistReport(report);
  await sleep(500);
  const shot3 = await captureWindow(pid, "03-restored.png");
  report.steps.push({ name: "screenshot-restored", passed: true, shotInfo: shot3 });
  persistReport(report);

  // 点原生最小化按钮并验证最小化
  await safeFocus(pid);
  const minPt = await computeButtonPoint(pid, report.scaleFactor, "minimize");
  await clickAt(minPt.x, minPt.y);
  const minOk = await waitUntil(() => win.isMinimized(), STATE_TIMEOUT_MS);
  report.steps.push({ name: "native-minimize", passed: minOk, point: { x: minPt.x, y: minPt.y, rect: minPt.rect }, detail: { isMinimized: win.isMinimized() } });
  persistReport(report);
  if (win.isMinimized()) { win.restore(); }
  await sleep(700);
  await safeFocus(pid);
  const shot4 = await captureWindow(pid, "04-before-close.png");
  report.steps.push({ name: "screenshot-after-min-restore", passed: true, shotInfo: shot4 });
  persistReport(report);

  // 点原生关闭按钮并验证关闭事件
  const closePt = await computeButtonPoint(pid, report.scaleFactor, "close");
  const closedPromise = new Promise((resolve) => {
    const t = setTimeout(() => resolve(false), STATE_TIMEOUT_MS);
    win.once("closed", () => { clearTimeout(t); resolve(true); });
  });
  await clickAt(closePt.x, closePt.y);
  const closeOk = await closedPromise;
  report.steps.push({ name: "native-close", passed: closeOk, point: { x: closePt.x, y: closePt.y, rect: closePt.rect }, detail: { closedEventFired: closeOk, remainingWindows: BrowserWindow.getAllWindows().length } });

  report.passed = Boolean(samplesReady && maxOk && restoreOk && minOk && closeOk);
  clearTimeout(watchdog);
  persistReport(report);
  console.log("WINDOWS_NATIVE_PASSED=" + report.passed);
  app.exit(report.passed ? 0 : 1);
}

main().catch((error) => {
  report.passed = false;
  report.error = String((error && error.stack) || error);
  try { persistReport(report); } catch {}
  console.error("WINDOWS_NATIVE_ERROR", error);
  app.exit(1);
});
