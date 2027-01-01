import { useEffect } from "react";
import { PianoApp } from "./PianoApp.tsx";
import { DesktopTitleBar } from "./components/DesktopTitleBar.tsx";
import { DESKTOP_TITLE_BAR_HEIGHT, detectDesktopPlatform } from "./model/desktop-title-bar.ts";

const TITLE_BAR_CSS_VAR = "--desktop-title-bar-h";

/**
 * 应用外层壳入口：浏览器环境原样渲染 PianoApp（topInset 为 0）；
 * Electron 桌面环境在舞台上方加一条 32px 木纹标题窄条，并把弹窗遮罩起点同步下移 32px。
 */
export function AppShell() {
  const platform = detectDesktopPlatform();
  const topInset = platform === undefined ? 0 : DESKTOP_TITLE_BAR_HEIGHT;

  useEffect(() => {
    document.documentElement.style.setProperty(TITLE_BAR_CSS_VAR, `${topInset}px`);
    return () => {
      document.documentElement.style.setProperty(TITLE_BAR_CSS_VAR, "0px");
    };
  }, [topInset]);

  return (
    <>
      {platform !== undefined && <DesktopTitleBar platform={platform} />}
      <PianoApp topInset={topInset} />
    </>
  );
}
