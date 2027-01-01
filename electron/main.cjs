// Electron 主进程入口：通过 app:// 特权协议加载本地 dist，隔离 Node 并关闭后台节流以保证钢琴计时稳定。
const path = require("node:path");
const fs = require("node:fs/promises");
const { app, BrowserWindow, Menu, protocol, session } = require("electron");
const {
  APP_SCHEME,
  APP_ENTRY_URL,
  APP_SCHEME_PRIVILEGES,
  DEFAULT_WINDOW_WIDTH,
  DEFAULT_WINDOW_HEIGHT,
  MIN_WINDOW_WIDTH,
  MIN_WINDOW_HEIGHT,
  WINDOW_TITLE,
  WINDOW_BACKGROUND_COLOR,
  DESKTOP_TITLE_BAR_HEIGHT,
  MAC_TRAFFIC_LIGHT_X,
  MAC_TRAFFIC_LIGHT_Y,
  TITLE_BAR_OVERLAY_COLOR,
  TITLE_BAR_OVERLAY_SYMBOL_COLOR,
  DEV_SERVER_URL_ENV,
  DOWNLOAD_DIR_ENV,
  WIN_PREVIEW_ENV,
  WIN_PREVIEW_ENABLED_VALUE,
} = require("./constants.cjs");
const { getContentType, resolveExistingAssetFile } = require("./lib/dist-protocol.cjs");
const { buildUniqueSavePath } = require("./lib/downloads.cjs");

const DIST_DIR = path.resolve(__dirname, "..", "dist");
const HTTP_OK = 200;
const HTTP_NOT_FOUND = 404;
const HTTP_BAD_REQUEST = 400;
const MAC_PLATFORM = "darwin";
const WIN_PLATFORM = "win32";
const PRELOAD_PATH = path.join(__dirname, "preload.cjs");

// 必须在 app ready 前声明协议特权，否则 fetch 音频采样与加载 module worker 会失败。
protocol.registerSchemesAsPrivileged([{ scheme: APP_SCHEME, privileges: APP_SCHEME_PRIVILEGES }]);

/** 将 dist 内文件封装为 Web Response，并设置音频/WASM 所需的 MIME 与 CORS 头。 */
async function handleAppProtocolRequest(request) {
  const targetFile = resolveExistingAssetFile(DIST_DIR, request.url);
  if (targetFile === null) {
    const status = request.url.startsWith(`${APP_SCHEME}://`) ? HTTP_NOT_FOUND : HTTP_BAD_REQUEST;
    return new Response("Not Found", { status, headers: { "Content-Type": "text/plain; charset=utf-8" } });
  }
  try {
    const bytes = await fs.readFile(targetFile);
    return new Response(bytes, {
      status: HTTP_OK,
      headers: {
        "Content-Type": getContentType(targetFile),
        "Access-Control-Allow-Origin": "*",
        "Cache-Control": "no-cache",
      },
    });
  } catch {
    return new Response("Not Found", { status: HTTP_NOT_FOUND });
  }
}

/** macOS 保留精简原生菜单以支持 Cmd 快捷键；Windows 去掉系统菜单栏保持舞台完整。 */
function setupApplicationMenu() {
  if (process.platform !== MAC_PLATFORM) {
    Menu.setApplicationMenu(null);
    return;
  }
  const template = [
    { role: "appMenu" },
    { role: "editMenu" },
    { role: "windowMenu" },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

/** 创建钢琴主窗口。桌面端允许用户手势前不限制音频上下文行为保持浏览器一致，由首次点击恢复音频。 */
function createMainWindow() {
  // 隐藏系统标题栏，改由页面顶部木纹窄条承接；useContentSize 让宽高直接对应渲染视口，
  // 高度额外加标题条 32px，保证扣除窄条后舞台仍拿到 900 / 720 的完整设计尺寸。
  const mainWindow = new BrowserWindow({
    title: WINDOW_TITLE,
    width: DEFAULT_WINDOW_WIDTH,
    height: DEFAULT_WINDOW_HEIGHT + DESKTOP_TITLE_BAR_HEIGHT,
    minWidth: MIN_WINDOW_WIDTH,
    minHeight: MIN_WINDOW_HEIGHT + DESKTOP_TITLE_BAR_HEIGHT,
    useContentSize: true,
    titleBarStyle: "hidden",
    trafficLightPosition: { x: MAC_TRAFFIC_LIGHT_X, y: MAC_TRAFFIC_LIGHT_Y },
    ...(process.platform === WIN_PLATFORM
      ? {
          titleBarOverlay: {
            color: TITLE_BAR_OVERLAY_COLOR,
            symbolColor: TITLE_BAR_OVERLAY_SYMBOL_COLOR,
            height: DESKTOP_TITLE_BAR_HEIGHT,
          },
        }
      : {}),
    backgroundColor: WINDOW_BACKGROUND_COLOR,
    autoHideMenuBar: process.platform !== MAC_PLATFORM,
    webPreferences: {
      preload: PRELOAD_PATH,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false,
    },
  });

  // 模拟器不需要新开窗口，统一拦截 window.open。
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: "deny" }));

  // 本地 Windows 外观预览开关：在 Mac 上隐藏原生红绿灯，改由页面绘制 Windows 预览三钮；正式包不带此环境变量。
  const winPreview = process.env[WIN_PREVIEW_ENV] === WIN_PREVIEW_ENABLED_VALUE;
  if (winPreview && process.platform === MAC_PLATFORM && typeof mainWindow.setWindowButtonVisibility === "function") {
    mainWindow.setWindowButtonVisibility(false);
  }

  const devUrl = process.env[DEV_SERVER_URL_ENV];
  if (typeof devUrl === "string" && devUrl.length > 0) {
    void mainWindow.loadURL(winPreview ? `${devUrl}?winPreview=1` : devUrl);
  } else {
    void mainWindow.loadURL(winPreview ? `${APP_ENTRY_URL}?winPreview=1` : APP_ENTRY_URL);
  }
  return mainWindow;
}

/** 导出下载直接落入系统下载目录（同名自动加序号），不弹阻塞式原生保存框；测试可通过环境变量改目录。 */
function setupDownloadHandler() {
  session.defaultSession.on("will-download", (_event, item) => {
    const targetDir = process.env[DOWNLOAD_DIR_ENV] || app.getPath("downloads");
    try {
      const savePath = buildUniqueSavePath(targetDir, item.getFilename());
      item.setSavePath(savePath);
    } catch {
      item.cancel();
    }
  });
}

function bootstrap() {
  void app.whenReady().then(() => {
    protocol.handle(APP_SCHEME, handleAppProtocolRequest);
    setupDownloadHandler();
    setupApplicationMenu();

    createMainWindow();
    app.on("activate", () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createMainWindow();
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
