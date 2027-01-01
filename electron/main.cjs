// Electron 主进程入口：通过 app:// 特权协议加载本地 dist，隔离 Node 并关闭后台节流以保证钢琴计时稳定。
// 窗口创建参数与运行时统一复用 ./lib/window-runtime.cjs，与 CI 原生按钮实测保持完全一致。
const path = require("node:path");
const { app, BrowserWindow, Menu, protocol, session } = require("electron");
const { APP_SCHEME, APP_SCHEME_PRIVILEGES, DOWNLOAD_DIR_ENV } = require("./constants.cjs");
const {
  registerDesktopRuntime,
  setupApplicationMenu,
  createDesktopWindow,
} = require("./lib/window-runtime.cjs");

const DIST_DIR = path.resolve(__dirname, "..", "dist");
const PRELOAD_PATH = path.join(__dirname, "preload.cjs");

// 必须在 app ready 前声明协议特权，否则 fetch 音频采样与加载 module worker 会失败。
protocol.registerSchemesAsPrivileged([{ scheme: APP_SCHEME, privileges: APP_SCHEME_PRIVILEGES }]);

function bootstrap() {
  void app.whenReady().then(() => {
    registerDesktopRuntime({
      protocol,
      session,
      app,
      distDir: DIST_DIR,
      downloadDirOverride: process.env[DOWNLOAD_DIR_ENV],
    });
    setupApplicationMenu(Menu, process.platform);

    createDesktopWindow({ BrowserWindow, preloadPath: PRELOAD_PATH, distDir: DIST_DIR });
    app.on("activate", () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createDesktopWindow({ BrowserWindow, preloadPath: PRELOAD_PATH, distDir: DIST_DIR });
      }
    });
  });

  app.on("window-all-closed", () => {
    app.quit();
  });
}

const hasSingleInstanceLock = app.requestSingleInstanceLock();
if (!hasSingleInstanceLock) {
  app.quit();
} else {
  app.on("second-instance", () => {
    const [existing] = BrowserWindow.getAllWindows();
    if (existing) {
      if (existing.isMinimized()) existing.restore();
      existing.focus();
    }
  });
  bootstrap();
}
