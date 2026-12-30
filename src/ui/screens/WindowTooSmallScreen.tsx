import type { WindowSize } from "../hooks/use-window-size.ts";

/** A-16：低于 1024×720 时不显示演奏界面，只给扩大窗口提示，页面不出现滚动条。 */
export function WindowTooSmallScreen({ width, height }: WindowSize) {
  return (
    <div className="window-hint-screen wood-board-bg" data-screen="window-too-small">
      <div className="window-hint-card wood-panel-desk">
        <div className="window-hint-title">窗口太小，放不下 88 键</div>
        <div className="window-hint-sub">请把桌面浏览器窗口扩大到 1024×720 或更大</div>
        <div className="window-hint-current">当前窗口 {width}×{height}，页面不会出现滚动条</div>
        <div className="window-hint-min">建议最小演奏窗口 1024×720</div>
      </div>
    </div>
  );
}
