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
      <svg className="desktop-title-bar-note" width={14} height={14} viewBox="0 0 16 16" aria-hidden="true">
        <circle cx="6" cy="12" r="2.8" fill="#E8A834" />
        <path d="M8.2 12V2.6h1.8v7.1" fill="#E8A834" />
        <path d="M8.2 2.6h4.6v2.2H8.2z" fill="#E8A834" />
      </svg>
      <span className="silk-text desktop-title-bar-label">钢琴模拟器</span>
    </header>
  );
}
