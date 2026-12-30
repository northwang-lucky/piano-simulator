import { useEffect, useRef, useState } from "react";

export interface WindowSize {
  readonly width: number;
  readonly height: number;
}

export function useWindowSize(): WindowSize {
  const [size, setSize] = useState<WindowSize>(() => ({
    width: typeof window === "undefined" ? 1440 : window.innerWidth,
    height: typeof window === "undefined" ? 900 : window.innerHeight,
  }));
  const latestRef = useRef(size);

  useEffect(() => {
    const syncSize = (): void => {
      const next = { width: window.innerWidth, height: window.innerHeight };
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
  }, []);

  return size;
}
