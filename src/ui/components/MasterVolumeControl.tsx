import { useRef } from "react";
import type { KeyboardEvent as ReactKeyboardEvent, PointerEvent as ReactPointerEvent } from "react";
import { MASTER_VOLUME_MAX_PERCENT, MASTER_VOLUME_MIN_PERCENT, normalizeMasterVolumePercent } from "../../core/index.ts";
import { Icon } from "./Icon.tsx";

const VOLUME_FRAME_W = 252;
const VOLUME_FRAME_H = 32;
const VOLUME_BUTTON_SIZE = 32;
const VOLUME_ICON_SIZE = 20;
const VOLUME_BUTTON_RAIL_GAP = 10;
const VOLUME_RAIL_W = 152;
const VOLUME_RAIL_H = 8;
const VOLUME_BEAD_SIZE = 16;
const VOLUME_RAIL_TEXT_GAP = 12;
const VOLUME_PERCENT_W = 46;
const VOLUME_KEY_STEP = 1;

const VOLUME_RAIL_LEFT = VOLUME_BUTTON_SIZE + VOLUME_BUTTON_RAIL_GAP;
const VOLUME_RAIL_TOP = (VOLUME_FRAME_H - VOLUME_RAIL_H) / 2;
const VOLUME_BEAD_TOP = (VOLUME_FRAME_H - VOLUME_BEAD_SIZE) / 2;
const VOLUME_PERCENT_LEFT = VOLUME_RAIL_LEFT + VOLUME_RAIL_W + VOLUME_RAIL_TEXT_GAP;

export interface MasterVolumeControlProps {
  readonly percent: number;
  readonly onSetPercent: (percent: number) => void;
  readonly onToggleMute: () => void;
}

/**
 * 整体音量控件（R-V1：外框 252×32，喇叭按钮 32×32 + 间距 10 + 滑轨 152×8 + 间距 12 + 百分比宽 46）。
 * 轨道、填充与滑珠直接复用 .progress-rail / .progress-fill / .progress-bead 渐变与 token。
 */
export function MasterVolumeControl({ percent, onSetPercent, onToggleMute }: MasterVolumeControlProps) {
  const railRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);
  // 方向键连发累积基准：同一帧多次 keydown 时同步累加，避免读到旧 props 丢掉步进；props 提交后对齐回 props。
  const lastPropPercentRef = useRef(percent);
  const keyStepPercentRef = useRef(percent);
  if (lastPropPercentRef.current !== percent) {
    lastPropPercentRef.current = percent;
    keyStepPercentRef.current = percent;
  }

  const muted = percent === MASTER_VOLUME_MIN_PERCENT;
  // 填充与滑珠比例按 0–200 上限：0% 无填充，100% 在正中（滑珠中心与填充右缘同为半轨处），200% 满轨。
  const ratio = Math.min(1, Math.max(0, percent / MASTER_VOLUME_MAX_PERCENT));
  const fillW = percent === MASTER_VOLUME_MIN_PERCENT ? 0 : Math.round(VOLUME_RAIL_W * ratio);
  const beadLeft = Math.round((VOLUME_RAIL_W - VOLUME_BEAD_SIZE) * ratio);

  const updatePercentFromClientX = (clientX: number): void => {
    const rail = railRef.current;
    if (rail === null) {
      return;
    }
    const rect = rail.getBoundingClientRect();
    if (!(rect.width > 0)) {
      return;
    }
    const nextRatio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    onSetPercent(nextRatio * MASTER_VOLUME_MAX_PERCENT);
  };

  const handleSliderKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>): void => {
    if (event.key === "ArrowLeft" || event.key === "ArrowDown") {
      event.preventDefault();
      event.stopPropagation();
      const next = normalizeMasterVolumePercent(keyStepPercentRef.current - VOLUME_KEY_STEP);
      keyStepPercentRef.current = next;
      onSetPercent(next);
      return;
    }
    if (event.key === "ArrowRight" || event.key === "ArrowUp") {
      event.preventDefault();
      event.stopPropagation();
      const next = normalizeMasterVolumePercent(keyStepPercentRef.current + VOLUME_KEY_STEP);
      keyStepPercentRef.current = next;
      onSetPercent(next);
    }
    // 其余按键（字母、数字、空格、Q/E、逗号句号）全部放行给全局演奏与踏板控制。
  };

  const handleSliderPointerDown = (event: ReactPointerEvent<HTMLDivElement>): void => {
    event.currentTarget.focus({ preventScroll: true });
    draggingRef.current = true;
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // 合成指针事件无活动指针时忽略捕获失败，移动与抬起仍走元素事件。
    }
    updatePercentFromClientX(event.clientX);
  };

  const handleSliderPointerMove = (event: ReactPointerEvent<HTMLDivElement>): void => {
    if (!draggingRef.current) {
      return;
    }
    updatePercentFromClientX(event.clientX);
  };

  const handleSliderPointerEnd = (event: ReactPointerEvent<HTMLDivElement>): void => {
    if (!draggingRef.current) {
      return;
    }
    draggingRef.current = false;
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      // 捕获已释放时忽略。
    }
  };

  // 只阻止 Space/Enter 触发按钮原生 click，不 stopPropagation，让全局手动踏板照常收到 Space。
  const handleButtonKey = (event: ReactKeyboardEvent<HTMLButtonElement>): void => {
    if (event.key === " " || event.key === "Enter") {
      event.preventDefault();
    }
  };

  const handleButtonPointerUp = (event: ReactPointerEvent<HTMLButtonElement>): void => {
    event.currentTarget.blur();
  };

  return (
    <div
      className="master-volume-control"
      style={{ position: "relative", width: VOLUME_FRAME_W, height: VOLUME_FRAME_H }}
      data-master-volume-control={percent}
    >
      <button
        type="button"
        className="master-volume-button"
        style={{ position: "absolute", left: 0, top: 0, width: VOLUME_BUTTON_SIZE, height: VOLUME_BUTTON_SIZE }}
        tabIndex={-1}
        aria-label={muted ? "取消静音" : "静音"}
        title={muted ? "取消静音" : "静音"}
        data-master-volume-button={muted ? "muted" : "active"}
        onClick={onToggleMute}
        onKeyDown={handleButtonKey}
        onKeyUp={handleButtonKey}
        onPointerUp={handleButtonPointerUp}
      >
        <Icon name={muted ? "volumeMute" : "volume"} size={VOLUME_ICON_SIZE} color="var(--ink-silk)" />
      </button>

      <div
        className="master-volume-slider"
        role="slider"
        tabIndex={0}
        aria-label="整体音量"
        aria-valuemin={MASTER_VOLUME_MIN_PERCENT}
        aria-valuemax={MASTER_VOLUME_MAX_PERCENT}
        aria-valuenow={percent}
        style={{
          position: "absolute",
          left: VOLUME_RAIL_LEFT,
          top: 0,
          width: VOLUME_RAIL_W,
          height: VOLUME_FRAME_H,
          touchAction: "none",
          outline: "none",
          cursor: "pointer",
        }}
        onKeyDown={handleSliderKeyDown}
        onPointerDown={handleSliderPointerDown}
        onPointerMove={handleSliderPointerMove}
        onPointerUp={handleSliderPointerEnd}
        onPointerCancel={handleSliderPointerEnd}
      >
        <div
          ref={railRef}
          className="progress-rail master-volume-rail"
          style={{ position: "absolute", left: 0, top: VOLUME_RAIL_TOP, width: VOLUME_RAIL_W, height: VOLUME_RAIL_H }}
        >
          {fillW > 0 && <div className="progress-fill" style={{ width: fillW }} />}
        </div>
        <div
          className="progress-bead master-volume-bead"
          style={{
            position: "absolute",
            left: beadLeft,
            top: VOLUME_BEAD_TOP,
            width: VOLUME_BEAD_SIZE,
            height: VOLUME_BEAD_SIZE,
            zIndex: 2,
            pointerEvents: "none",
          }}
        />
      </div>

      <div
        className="silk-text mono-text master-volume-percent"
        data-master-volume-text={percent}
        style={{
          position: "absolute",
          left: VOLUME_PERCENT_LEFT,
          top: 0,
          width: VOLUME_PERCENT_W,
          height: VOLUME_FRAME_H,
          display: "flex",
          alignItems: "center",
          justifyContent: "flex-start",
          fontSize: 13,
          lineHeight: "20px",
          whiteSpace: "nowrap",
          textAlign: "left",
          pointerEvents: "none",
        }}
      >
        {percent + "%"}
      </div>
    </div>
  );
}
