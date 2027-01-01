import { useEffect, useRef, useState } from "react";
import { resolveStageInnerHeight } from "../model/desktop-title-bar.ts";

export interface WindowSize {
  readonly width: number;
  readonly height: number;
}

/** 读取窗口可视尺寸并扣除顶部预留偏移（浏览器默认 topInset=0；桌面壳扣除 32px 木纹标题条）。 */
export function useWindowSize(topInset = 0): WindowSize {
  const computeSize = (): WindowSize => ({
    width: typeof window === "undefined" ? 1440 : window.innerWidth,
    height: typeof window === "undefined" ? 900 : resolveStageInnerHeight(window.innerHeight, topInset),
  });
  const [size, setSize] = useState<WindowSize>(computeSize);
  const latestRef = useRef(size);

  useEffect(() => {
    const syncSize = (): void => {
      const next = {
        width: window.innerWidth,
        height: resolveStageInnerHeight(window.innerHeight, topInset),
      };
      const prev = latestRef.current;
      if (next.width !== prev.width || next.height !== prev.height) {
        latestRef.current = next;
        setSize(next);
      }
    };
    window.addEventListener("resize", syncSize);
    window.visualViewport?.addEventListener("resize", syncSize);
    // ResizeObserver 在根元素尺寸变化时立即回调，不依赖 window.resize 或可能被节流的定时器。
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(syncSize) : null;
    observer?.observe(document.documentElement);
    syncSize();
    return () => {
      window.removeEventListener("resize", syncSize);
      window.visualViewport?.removeEventListener("resize", syncSize);
      observer?.disconnect();
    };
  }, [topInset]);

  return size;
}
