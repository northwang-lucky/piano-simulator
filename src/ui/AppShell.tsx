import { useEffect } from "react";
import { PianoApp } from "./PianoApp.tsx";
import { DesktopTitleBar } from "./components/DesktopTitleBar.tsx";
import { DESKTOP_TITLE_BAR_HEIGHT, detectDesktopPlatform, shouldSimulateWindowsCaption } from "./model/desktop-title-bar.ts";

const TITLE_BAR_CSS_VAR = "--desktop-title-bar-h";
const SIMULATED_WIN_PLATFORM = "win32";

/**
 * 应用外层壳入口：
 * - 普通浏览器：原样渲染 PianoApp（topInset 为 0）；
 * - Electron 桌面：加 32px 木纹标题窄条并补偿舞台高度；
 * - 本地 Windows 预览（URL 显式带 winPreview=1）：按 Windows 避让与三钮样式渲染，便于在 Mac 上直接对比外观。
 */
export function AppShell() {
  const simWin = typeof window !== "undefined" && shouldSimulateWindowsCaption(window.location.search);
  const platform = simWin ? SIMULATED_WIN_PLATFORM : detectDesktopPlatform();
  const topInset = platform === undefined ? 0 : DESKTOP_TITLE_BAR_HEIGHT;

  useEffect(() => {
    document.documentElement.style.setProperty(TITLE_BAR_CSS_VAR, `${topInset}px`);
    return () => {
      document.documentElement.style.setProperty(TITLE_BAR_CSS_VAR, "0px");
    };
  }, [topInset]);

  return (
    <>
      {platform !== undefined && <DesktopTitleBar platform={platform} simulatedWindowsButtons={simWin} />}
      <PianoApp topInset={topInset} />
    </>
  );
}
