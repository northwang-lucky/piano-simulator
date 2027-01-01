// Electron 桌面端集中常量：协议、窗口与 MIME 类型统一在此定义，禁止在逻辑代码里散落魔法值。

const APP_SCHEME = "app";
const APP_HOST = "bundle";
const APP_ENTRY_URL = `${APP_SCHEME}://${APP_HOST}/index.html`;
const INDEX_FILE_NAME = "index.html";

// 特权协议声明必须在 app ready 之前注册，保证 fetch、Web Worker 与模块脚本在 app:// 下可用。
const APP_SCHEME_PRIVILEGES = Object.freeze({
  standard: true,
  secure: true,
  supportFetchAPI: true,
  stream: true,
  corsEnabled: true,
});

const DEFAULT_WINDOW_WIDTH = 1440;
const DEFAULT_WINDOW_HEIGHT = 900;
const MIN_WINDOW_WIDTH = 1024;
const MIN_WINDOW_HEIGHT = 720;
const WINDOW_TITLE = "钢琴模拟器";
const WINDOW_BACKGROUND_COLOR = "#22150B";

// 桌面隐藏原生标题栏后由页面顶部 32px 木纹窄条承接；主进程与渲染层高度常量保持一致。
const DESKTOP_TITLE_BAR_HEIGHT = 32;
const MAC_TRAFFIC_LIGHT_X = 12;
const MAC_TRAFFIC_LIGHT_Y = 10;
const TITLE_BAR_OVERLAY_COLOR = "#2A1A0E";
const TITLE_BAR_OVERLAY_SYMBOL_COLOR = "#F0D9A0";

// 开发模式下由 scripts/electron-dev.mjs 注入 Vite 开发服务器地址。
const DEV_SERVER_URL_ENV = "PIANO_ELECTRON_DEV_URL";
const DOWNLOAD_DIR_ENV = "PIANO_ELECTRON_DOWNLOAD_DIR";
const WIN_PREVIEW_ENV = "PIANO_WIN_PREVIEW";
const WIN_PREVIEW_ENABLED_VALUE = "1";

const DEFAULT_CONTENT_TYPE = "application/octet-stream";
const MIME_TYPES = Object.freeze({
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".wasm": "application/wasm",
  ".ogg": "audio/ogg",
  ".mp3": "audio/mpeg",
  ".wav": "audio/wav",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
});

module.exports = {
  APP_SCHEME,
  APP_HOST,
  APP_ENTRY_URL,
  APP_SCHEME_PRIVILEGES,
  INDEX_FILE_NAME,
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
  DEFAULT_CONTENT_TYPE,
  MIME_TYPES,
};
