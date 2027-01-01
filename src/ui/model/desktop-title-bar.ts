// 桌面版 32px 木纹标题条的纯常量与纯计算逻辑：集中数值，便于单测覆盖安全间距与舞台高度换算。

// 与 electron/constants.cjs 中的 DESKTOP_TITLE_BAR_HEIGHT 保持一致（两层分属渲染层与主进程）。
export const DESKTOP_TITLE_BAR_HEIGHT = 32;

// macOS 原生红绿灯从 x=12 起排布，三灯总宽约 54px；预留 96px 左内边距，让第三颗灯到图标留出约 30px 舒展间距。
const MAC_TRAFFIC_LIGHT_CLEARANCE_PX = 96;
const MAC_TITLE_BAR_RIGHT_PAD_PX = 16;
// Windows titleBarOverlay 原生三钮宽约 138px；右侧预留 148px 避让，左侧常规 16px。
const WIN_TITLE_BAR_LEFT_PAD_PX = 16;
const WIN_CAPTION_BUTTONS_CLEARANCE_PX = 148;

const DARWIN_PLATFORM = "darwin";
const WIN32_PLATFORM = "win32";
const ELECTRON_UA_MARKER = "Electron/";
const WIN_PREVIEW_QUERY_KEY = "winPreview";
const WIN_PREVIEW_QUERY_VALUE = "1";

export interface TitleBarPadding {
  readonly left: number;
  readonly right: number;
}

declare global {
  interface Window {
    readonly pianoDesktop?: { readonly platform: string };
  }
}

/** 计算桌面壳内舞台实际可用高度：从页面内高扣除顶部窄条高度，不小于 0。 */
export function resolveStageInnerHeight(viewportInnerHeight: number, topInset: number): number {
  const safeInset = Math.max(0, topInset);
  return Math.max(0, viewportInnerHeight - safeInset);
}

/** 按桌面平台返回标题条左右避让内边距，保证按钮不压原生窗口控制按钮。 */
export function getDesktopTitleBarPadding(platform: string): TitleBarPadding {
  if (platform === DARWIN_PLATFORM) {
    return { left: MAC_TRAFFIC_LIGHT_CLEARANCE_PX, right: MAC_TITLE_BAR_RIGHT_PAD_PX };
  }
  return { left: WIN_TITLE_BAR_LEFT_PAD_PX, right: WIN_CAPTION_BUTTONS_CLEARANCE_PX };
}

/** 判断 URL 是否显式开启本地 Windows 顶栏预览（仅本地预览启动器注入，正式包不带该参数）。 */
export function shouldSimulateWindowsCaption(search: string): boolean {
  return new URLSearchParams(search).get(WIN_PREVIEW_QUERY_KEY) === WIN_PREVIEW_QUERY_VALUE;
}

/** 读取桌面壳平台：优先读 sandbox preload 注入的安全桥，未注入时回退 UA 识别。 */
export function detectDesktopPlatform(): string | undefined {
  if (typeof window === "undefined") return undefined;
  const fromBridge = window.pianoDesktop?.platform;
  if (typeof fromBridge === "string" && fromBridge.length > 0) return fromBridge;
  if (navigator.userAgent.includes(ELECTRON_UA_MARKER)) {
    return navigator.platform.toLowerCase().includes("mac") ? DARWIN_PLATFORM : "win32";
  }
  return undefined;
}
