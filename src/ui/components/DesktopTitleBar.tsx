import { DESKTOP_TITLE_BAR_HEIGHT, getDesktopTitleBarPadding } from "../model/desktop-title-bar.ts";

export interface DesktopTitleBarProps {
  readonly platform: string;
}

// 深胡桃木纹桌面标题窄条：原生窗口按钮分别嵌在左右两端，整条区域可拖拽移窗。
export function DesktopTitleBar({ platform }: DesktopTitleBarProps) {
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
    </header>
  );
}
