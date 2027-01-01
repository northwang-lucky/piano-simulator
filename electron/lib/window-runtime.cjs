// Electron 桌面窗口与协议共用运行时：正式入口与 CI 原生按钮实测脚本共用同一套窗口创建参数，保证测的就是生产配置。
const path = require("node:path");
const fs = require("node:fs/promises");
const {
  APP_SCHEME,
  APP_ENTRY_URL,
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
  WIN_PREVIEW_ENV,
  WIN_PREVIEW_ENABLED_VALUE,
} = require("../constants.cjs");
const { getContentType, resolveExistingAssetFile } = require("./dist-protocol.cjs");
const { buildUniqueSavePath } = require("./downloads.cjs");

const HTTP_OK = 200;
const HTTP_NOT_FOUND = 404;
const MAC_PLATFORM = "darwin";
const WIN_PLATFORM = "win32";

/** 创建生产同款 BrowserWindow 实例并加载渲染页面（可在 CI 传入替代配置如跳过加载自定义地址）。 */
function buildWindowOptions({ preloadPath, platform }) {
  return {
    title: WINDOW_TITLE,
    width: DEFAULT_WINDOW_WIDTH,
    height: DEFAULT_WINDOW_HEIGHT + DESKTOP_TITLE_BAR_HEIGHT,
    minWidth: MIN_WINDOW_WIDTH,
    minHeight: MIN_WINDOW_HEIGHT + DESKTOP_TITLE_BAR_HEIGHT,
    useContentSize: true,
    titleBarStyle: "hidden",
    trafficLightPosition: { x: MAC_TRAFFIC_LIGHT_X, y: MAC_TRAFFIC_LIGHT_Y },
    ...(platform === WIN_PLATFORM
      ? {
          titleBarOverlay: {
            color: TITLE_BAR_OVERLAY_COLOR,
            symbolColor: TITLE_BAR_OVERLAY_SYMBOL_COLOR,
            height: DESKTOP_TITLE_BAR_HEIGHT,
          },
        }
      : {}),
    backgroundColor: WINDOW_BACKGROUND_COLOR,
    autoHideMenuBar: platform !== MAC_PLATFORM,
    webPreferences: {
      preload: preloadPath,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      backgroundThrottling: false,
    },
  };
}

/** 将 dist 内文件封装为 Web Response（Content-Type 与 CORS 齐全）。 */
async function handleAppProtocolRequest(request, distDir) {
  const targetFile = resolveExistingAssetFile(distDir, request.url);
  if (targetFile === null) {
    return new Response("Not Found", { status: HTTP_NOT_FOUND, headers: { "Content-Type": "text/plain; charset=utf-8" } });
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

/** 注册生产 app:// 协议处理器与导出下载落盘规则（须在 app ready 后调用一次）。 */
function registerDesktopRuntime({ protocol, session, app, distDir, downloadDirOverride }) {
  protocol.handle(APP_SCHEME, (request) => handleAppProtocolRequest(request, distDir));
  session.defaultSession.on("will-download", (_event, item) => {
    const targetDir = typeof downloadDirOverride === "string" && downloadDirOverride.length > 0
      ? downloadDirOverride
      : app.getPath("downloads");
    try {
      const savePath = buildUniqueSavePath(targetDir, item.getFilename());
      item.setSavePath(savePath);
    } catch {
      item.cancel();
    }
  });
}

/** 配置应用菜单：macOS 精简原生菜单，Windows 隐藏菜单栏。 */
function setupApplicationMenu(Menu, platform) {
  if (platform !== MAC_PLATFORM) {
    Menu.setApplicationMenu(null);
    return;
  }
  const template = [{ role: "appMenu" }, { role: "editMenu" }, { role: "windowMenu" }];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

/** 创建生产同款主窗口并加载 app://bundle 或开发地址；winPreview 仅本地预览显式开启时生效。 */
function createDesktopWindow({ BrowserWindow, preloadPath, distDir, platform = process.platform, env = process.env }) {
  const mainWindow = new BrowserWindow(buildWindowOptions({ preloadPath, platform }));
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: "deny" }));

  const winPreview = env[WIN_PREVIEW_ENV] === WIN_PREVIEW_ENABLED_VALUE;
  if (winPreview && platform === MAC_PLATFORM && typeof mainWindow.setWindowButtonVisibility === "function") {
    mainWindow.setWindowButtonVisibility(false);
  }

  const devUrl = env[DEV_SERVER_URL_ENV];
  if (typeof devUrl === "string" && devUrl.length > 0) {
    void mainWindow.loadURL(winPreview ? `${devUrl}?winPreview=1` : devUrl);
  } else {
    void mainWindow.loadURL(winPreview ? `${APP_ENTRY_URL}?winPreview=1` : APP_ENTRY_URL);
  }
  return mainWindow;
}

module.exports = {
  buildWindowOptions,
  handleAppProtocolRequest,
  registerDesktopRuntime,
  setupApplicationMenu,
  createDesktopWindow,
};
