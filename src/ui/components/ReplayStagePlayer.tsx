import { useEffect, useRef, useState } from "react";
import type { KeyboardEvent as ReactKeyboardEvent, PointerEvent as ReactPointerEvent } from "react";
import { formatTimeSeconds } from "../model/layout.ts";
import { Icon } from "./Icon.tsx";

export interface ReplayScreenView {
  readonly name: string;
  readonly statusLabel: string;
  readonly toggleLabel: string;
  readonly playing: boolean;
  readonly positionSeconds: number;
  readonly durationSeconds: number;
  readonly onTogglePlay: () => void;
  readonly onStop: () => void;
  readonly onSeekPreview?: (seconds: number) => void;
  readonly onSeekCommit: (seconds: number) => void;
}

export interface ReplayStagePlayerProps {
  readonly view: ReplayScreenView;
  readonly keysW: number;
  readonly screenH: number;
  readonly hintCardLineCount: number;
}

const LABEL_HEIGHT = 17;
const BOTTOM_GAP = 6;

function blockBottom(cardY: number, cardH: number, gap: number, size: number): number {
  return cardY + cardH + gap + size + 6 + LABEL_HEIGHT + BOTTOM_GAP;
}

/** 主舞台回放播放器控件（对齐 layout.js drawPlaybackScreen）：播放/暂停/续播、停止、可拖进度条、时间与状态。 */
export function ReplayStagePlayer(props: ReplayStagePlayerProps) {
  const { view, keysW, screenH, hintCardLineCount } = props;
  const cardY = 64;
  const cardH = hintCardLineCount > 0 ? 46 + hintCardLineCount * 20 : 0;
  const showBottomNote = screenH >= 320;
  const bottomReserve = showBottomNote ? 30 : 8;
  let gap = 30;
  let size = 44;
  if (blockBottom(cardY, cardH, gap, size) + (showBottomNote ? 0 : 20) > screenH) {
    gap = 8;
    size = Math.max(24, Math.min(44, screenH - bottomReserve - LABEL_HEIGHT - 6 - (cardY + cardH) - gap));
  }
  const top = cardY + cardH + gap;
  const blockW = Math.min(760, keysW - 120);
  const blockX = Math.round((keysW - blockW) / 2);
  const railX = blockX + size * 2 + 40;
  const railW = Math.max(60, blockW - (size * 2 + 40) - 150);
  const railY = top + Math.round(size / 2) - 4;

  const [dragPos, setDragPos] = useState<number | null>(null);
  const dragPosRef = useRef<number | null>(null);
  const railRef = useRef<HTMLDivElement | null>(null);
  const viewRef = useRef(view);
  viewRef.current = view;

  const positionFromClientX = (clientX: number): number => {
    const el = railRef.current;
    if (el === null || viewRef.current.durationSeconds <= 0) {
      return 0;
    }
    const rect = el.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / Math.max(1, rect.width)));
    return ratio * viewRef.current.durationSeconds;
  };

  useEffect(() => {
    if (dragPos === null) {
      return;
    }
    const handleMove = (event: PointerEvent): void => {
      const next = positionFromClientX(event.clientX);
      dragPosRef.current = next;
      setDragPos(next);
      viewRef.current.onSeekPreview?.(next);
    };
    const handleUp = (): void => {
      const commitPos = dragPosRef.current;
      setDragPos(null);
      dragPosRef.current = null;
      if (commitPos !== null) {
        viewRef.current.onSeekCommit(commitPos);
      }
    };
    window.addEventListener("pointermove", handleMove);
    window.addEventListener("pointerup", handleUp);
    window.addEventListener("pointercancel", handleUp);
    return () => {
      window.removeEventListener("pointermove", handleMove);
      window.removeEventListener("pointerup", handleUp);
      window.removeEventListener("pointercancel", handleUp);
    };
  }, [dragPos !== null]);

  const handleRailDown = (event: ReactPointerEvent<HTMLDivElement>): void => {
    if (event.button !== 0) {
      return;
    }
    event.preventDefault();
    const startPos = positionFromClientX(event.clientX);
    dragPosRef.current = startPos;
    setDragPos(startPos);
    viewRef.current.onSeekPreview?.(startPos);
  };

  const handleRailKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>): void => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") {
      return;
    }
    event.preventDefault();
    const delta = event.key === "ArrowRight" ? 5 : -5;
    const next = Math.min(view.durationSeconds, Math.max(0, view.positionSeconds + delta));
    view.onSeekCommit(next);
  };

  const displayPos = dragPos ?? view.positionSeconds;
  const ratio = view.durationSeconds > 0 ? Math.min(1, Math.max(0, displayPos / view.durationSeconds)) : 0;
  const fillW = Math.round(railW * ratio);
  const statusLabel = dragPos !== null ? "定位中" : view.statusLabel;
  const seeking = dragPos !== null;

  return (
    <div className="replay-stage-layer" data-replay-player={statusLabel}>
      <div
        className="replay-round-wrap"
        style={{ position: "absolute", left: blockX - 8, top, width: size + 16 }}
      >
        <button
          type="button"
          className={`replay-circle-btn ${view.playing && !seeking ? "is-primary" : ""}`}
          style={{ width: size, height: size, marginLeft: 8 }}
          onClick={view.onTogglePlay}
          aria-label={view.toggleLabel}
          title={view.toggleLabel}
          data-replay-action="toggle"
        >
          <span className="replay-circle-cap">
            <Icon name={view.playing ? "pause" : "play"} size={Math.max(11, Math.round(size * 0.34))} color="var(--ink-silk)" />
          </span>
        </button>
        <div className="silk-text replay-btn-caption" style={{ width: size + 16, marginLeft: 0 }}>{view.toggleLabel}</div>
      </div>

      <div
        className="replay-round-wrap"
        style={{ position: "absolute", left: blockX + size + 12 - 8, top, width: size + 16 }}
      >
        <button
          type="button"
          className="replay-circle-btn"
          style={{ width: size, height: size, marginLeft: 8 }}
          onClick={view.onStop}
          aria-label="停止回放"
          title="停止回放"
          data-replay-action="stop"
        >
          <span className="replay-circle-cap">
            <Icon name="stop" size={Math.max(10, Math.round(size * 0.3))} color="var(--ink-silk)" />
          </span>
        </button>
        <div className="silk-text replay-btn-caption" style={{ width: size + 16 }}>停止</div>
      </div>

      <div
        ref={railRef}
        className="replay-progress-rail"
        role="slider"
        tabIndex={0}
        aria-label="回放进度"
        aria-valuemin={0}
        aria-valuemax={Math.round(view.durationSeconds)}
        aria-valuenow={Math.round(displayPos)}
        data-replay-rail="true"
        style={{ position: "absolute", left: railX, top: railY, width: railW, height: 8 }}
        onPointerDown={handleRailDown}
        onKeyDown={handleRailKeyDown}
      >
        {fillW > 0 && <div className="progress-fill" style={{ width: fillW }} />}
        <div
          className={`replay-progress-bead ${seeking ? "is-seeking" : ""}`}
          style={{ position: "absolute", left: fillW - 10, top: -6, width: 20, height: 20 }}
        />
      </div>

      <div
        className="silk-text mono-text replay-time-text"
        style={{ position: "absolute", left: railX + railW + 16, top: railY - 6, width: 134 }}
        data-replay-time="true"
      >
        {`${formatTimeSeconds(displayPos)} / ${formatTimeSeconds(view.durationSeconds)}`}
      </div>
      <div
        className="silk-text replay-state-text"
        style={{ position: "absolute", left: railX, top: railY + 22 }}
        data-replay-state-label="true"
      >
        {statusLabel}
      </div>
      {showBottomNote && (
        <div
          className="replay-bottom-note"
          style={{ position: "absolute", left: 0, top: screenH - 30, width: keysW, textAlign: "center" }}
        >
          回放按事件实时合成，不显示曲谱跟弹。
        </div>
      )}
    </div>
  );
}
