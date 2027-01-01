import { DESKTOP_TITLE_BAR_HEIGHT, getDesktopTitleBarPadding } from "../model/desktop-title-bar.ts";

export interface DesktopTitleBarProps {
  readonly platform: string;
  /** 本地 Windows 预览模式专用：在右端绘制 Windows 11 风格三钮；真实 Windows 下不启用（走原生 titleBarOverlay）。 */
  readonly simulatedWindowsButtons?: boolean;
}

const SIMULATED_WIN_BUTTON_PX = 46;
const SIMULATED_WIN_BUTTON_HEIGHT_PX = DESKTOP_TITLE_BAR_HEIGHT;

/** 预览专用的 Windows 11 三钮高保真样式（最小化、最大化、关闭），仅本地预览开关开启时渲染。 */
function SimulatedWindowsButtons() {
  return (
    <div className="desktop-caption-preview" aria-label="Windows 按钮预览">
      <button type="button" className="desktop-caption-btn" style={{ width: SIMULATED_WIN_BUTTON_PX, height: SIMULATED_WIN_BUTTON_HEIGHT_PX }} title="最小化（预览样式）" aria-label="最小化（预览）">
        <svg width={14} height={14} viewBox="0 0 16 16" aria-hidden="true"><path d="M4 8h8" stroke="currentColor" strokeWidth={1} strokeLinecap="round" /></svg>
      </button>
      <button type="button" className="desktop-caption-btn" style={{ width: SIMULATED_WIN_BUTTON_PX, height: SIMULATED_WIN_BUTTON_HEIGHT_PX }} title="最大化（预览样式）" aria-label="最大化（预览）">
        <svg width={14} height={14} viewBox="0 0 16 16" aria-hidden="true"><rect x="4.3" y="4.3" width="7.4" height="7.4" fill="none" stroke="currentColor" strokeWidth={1} /></svg>
      </button>
      <button type="button" className="desktop-caption-btn is-close" style={{ width: SIMULATED_WIN_BUTTON_PX, height: SIMULATED_WIN_BUTTON_HEIGHT_PX }} title="关闭预览窗口" aria-label="关闭预览窗口" onClick={() => window.close()}>
        <svg width={14} height={14} viewBox="0 0 16 16" aria-hidden="true"><path d="M4.8 4.8l6.4 6.4M11.2 4.8l-6.4 6.4" stroke="currentColor" strokeWidth={1} strokeLinecap="round" /></svg>
      </button>
    </div>
  );
}

// 深胡桃木纹桌面标题窄条：原生窗口按钮分别嵌在左右两端，整条区域可拖拽移窗。
export function DesktopTitleBar({ platform, simulatedWindowsButtons = false }: DesktopTitleBarProps) {
  const padding = getDesktopTitleBarPadding(platform);
  return (
    <header
      className={`desktop-title-bar ${platform === "darwin" ? "is-mac" : "is-win"}`}
      style={{
        height: DESKTOP_TITLE_BAR_HEIGHT,
        paddingLeft: padding.left,
        paddingRight: padding.right,
      }}
      aria-label="桌面窗口标题栏"
    >
      <svg className="desktop-title-bar-icon" width={20} height={16} viewBox="0 0 20 16" aria-hidden="true">
        <rect x="0.6" y="1" width="18.8" height="14" rx="2.4" fill="#F2E2C4" stroke="#C98B2B" strokeWidth="1.2" />
        <path d="M6.8 7.5V14.6M13.2 7.5V14.6" stroke="#B88A3A" strokeWidth="0.9" />
        <rect x="4.9" y="1.2" width="3.1" height="8" rx="0.8" fill="#2A1A0E" />
        <rect x="11.3" y="1.2" width="3.1" height="8" rx="0.8" fill="#2A1A0E" />
      </svg>
      <span className="silk-text desktop-title-bar-label">钢琴模拟器</span>
      {simulatedWindowsButtons && <SimulatedWindowsButtons />}
    </header>
  );
}
