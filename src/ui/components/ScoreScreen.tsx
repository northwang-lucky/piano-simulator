import { useEffect, useRef } from "react";
import type { RefObject } from "react";
import type { KeyTable, WindowLayout } from "../model/layout.ts";
import { buildKeyTable, HINT_CARD_Y } from "../model/layout.ts";
import type { ScreenHintCard } from "../model/types.ts";
import { MiniButton } from "./PanelControls.tsx";
import { ReplayStagePlayer } from "./ReplayStagePlayer.tsx";
import type { ReplayScreenView } from "./ReplayStagePlayer.tsx";

export type CanvasNoteKind = "target" | "hit" | "miss" | "auto" | "upcoming";

export interface FallingNoteItem {
  readonly id: number;
  readonly pitch: number;
  readonly start: number;
  readonly end: number;
  readonly kind: CanvasNoteKind;
}

/** 每帧传给 Canvas 绘制器的只读快照：Canvas 按 60fps 读 ref，不触发 React 重渲染。 */
export interface ScreenCanvasFrame {
  readonly notes: readonly FallingNoteItem[];
  readonly position: number;
  readonly visibleSeconds: number;
  readonly hitLineColor: string;
  readonly showNotes: boolean;
  readonly hintBottomY: number;
}

export interface ScoreScreenProps {
  readonly layout: WindowLayout;
  readonly infoLine: string | null;
  readonly targetLine: string | null;
  readonly modeLine: string | null;
  readonly hintCard: ScreenHintCard | null;
  readonly frameRef: RefObject<ScreenCanvasFrame>;
  readonly splitLabel?: string;
  readonly onOpenSplit?: () => void;
  readonly splitDisabled?: boolean;
  readonly statusNote?: string | null;
  readonly playback?: ReplayScreenView | null;
  /** 启动倒计时数字（3、2、1）；为 null、undefined 或小于等于 0 时不显示叠层。 */
  readonly countdownDigit?: number | null;
  /** 倒计时圆盘下方提示文案，默认「即将开始」。 */
  readonly countdownHint?: string | null;
  /** 区间练习轮数提示（如「区间练习 · 第 2 轮」），显示在右上角模式行下方。 */
  readonly roundLine?: string | null;
}

const NOTE_COLORS: Record<CanvasNoteKind, { color: string; alpha: number }> = {
  target: { color: "#F5A623", alpha: 0.95 },
  hit: { color: "#46C98A", alpha: 0.95 },
  miss: { color: "#E5484D", alpha: 0.95 },
  auto: { color: "#4FB3D9", alpha: 0.95 },
  upcoming: { color: "#D8B872", alpha: 0.6 },
};

function drawFallingFrame(
  canvas: HTMLCanvasElement,
  layout: WindowLayout,
  table: KeyTable,
  frame: ScreenCanvasFrame,
  playbackMode: boolean,
): void {
  const ctx = canvas.getContext("2d");
  if (ctx === null) {
    return;
  }
  const dpr = window.devicePixelRatio || 1;
  const targetW = Math.round(layout.keysW * dpr);
  const targetH = Math.round(layout.screenH * dpr);
  if (canvas.width !== targetW || canvas.height !== targetH) {
    canvas.width = targetW;
    canvas.height = targetH;
  }
  ctx.save();
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, layout.keysW, layout.screenH);
  if (playbackMode) {
    ctx.restore();
    return;
  }

  // 背景参考网格线与 C 音竖向参考线（对齐 layout.js screenContent）。
  ctx.fillStyle = "rgba(255, 255, 255, 0.05)";
  for (let i = 1; i < 4; i += 1) {
    ctx.fillRect(0, Math.round((layout.screenH / 4) * i), layout.keysW, 1);
  }
  ctx.fillStyle = "rgba(255, 255, 255, 0.07)";
  for (const key of table.keys) {
    if (!key.black && key.name.startsWith("C") && !key.name.includes("#")) {
      ctx.fillRect(key.x, 0, 1, layout.screenH);
    }
  }

  const bottom = layout.screenH - 8;
  if (frame.showNotes) {
    // 音符绘制区域裁剪在提示条下方，保证任何时刻都不与提示条和左上信息行压盖。
    const fieldTop = Math.max(0, frame.hintBottomY + 12);
    const fieldH = Math.max(40, bottom - fieldTop);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, fieldTop, layout.keysW, bottom - fieldTop);
    ctx.clip();

    for (const note of frame.notes) {
      const key = table.byMidi.get(note.pitch);
      if (key === undefined) {
        continue;
      }
      const yBottom = bottom - ((note.start - frame.position) / frame.visibleSeconds) * fieldH;
      const durPx = ((note.end - note.start) / frame.visibleSeconds) * fieldH;
      const h = Math.min(fieldH, Math.max(10, durPx - 2.5));
      const yTop = yBottom - h;
      if (yBottom <= fieldTop || yTop >= bottom) {
        continue;
      }
      const drawTop = Math.max(fieldTop, yTop);
      const drawH = Math.min(yBottom, bottom) - drawTop;
      if (drawH <= 0.5) {
        continue;
      }
      const w = key.black ? layout.blackW : layout.whiteW - 5;
      const x = key.black ? key.x : key.x + 2;
      const style = NOTE_COLORS[note.kind];
      const gradient = ctx.createLinearGradient(0, drawTop, 0, drawTop + drawH);
      gradient.addColorStop(0, style.color);
      gradient.addColorStop(1, style.color);
      ctx.globalAlpha = style.alpha * (note.kind === "upcoming" ? 1 : 0.88);
      if (note.kind === "target" || note.kind === "auto") {
        ctx.shadowColor = style.color;
        ctx.shadowBlur = 8;
      } else {
        ctx.shadowBlur = 0;
      }
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.roundRect(x, drawTop, w, drawH, 3);
      ctx.fill();
    }
    ctx.restore();
    ctx.globalAlpha = 1;
    ctx.shadowBlur = 0;
  }

  ctx.fillStyle = frame.hitLineColor;
  ctx.globalAlpha = 0.9;
  ctx.fillRect(0, bottom, layout.keysW, 2);
  ctx.globalAlpha = 1;
  ctx.restore();
}

const COUNTDOWN_DEFAULT_NOTE = "即将开始";
const COUNTDOWN_GLOW_SIZE = 220;
const COUNTDOWN_PLATE_SIZE = 148;
const COUNTDOWN_RING_SIZE = 164;
const COUNTDOWN_NOTE_OFFSET_Y = 82;

export function ScoreScreen(props: ScoreScreenProps) {
  const {
    layout, infoLine, targetLine, modeLine, hintCard, frameRef, splitLabel, onOpenSplit,
    splitDisabled, statusNote, playback, countdownDigit, countdownHint, roundLine,
  } = props;
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const tableRef = useRef<KeyTable>(buildKeyTable(layout.whiteW, layout.blackW));
  tableRef.current = buildKeyTable(layout.whiteW, layout.blackW);
  const playbackRef = useRef<ReplayScreenView | null | undefined>(playback);
  playbackRef.current = playback;

  useEffect(() => {
    let raf = 0;
    const tick = (): void => {
      const canvas = canvasRef.current;
      if (canvas !== null) {
        drawFallingFrame(canvas, layout, tableRef.current, frameRef.current, playbackRef.current != null);
      }
      raf = window.requestAnimationFrame(tick);
    };
    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, [layout, frameRef]);

  const cardW = hintCard !== null ? Math.min(520, layout.keysW - 80) : 0;
  const cardH = hintCard !== null ? 46 + hintCard.lines.length * 20 : 0;
  const cardX = Math.round((layout.keysW - cardW) / 2);
  const warn = hintCard?.tone === "warn" || hintCard?.tone === "record";
  // 倒计时叠层只在曲谱画面显示（录音回放不启用），并完整裁切在 .score-screen 内。
  const showCountdown = playback == null && countdownDigit !== null && countdownDigit !== undefined && countdownDigit > 0;
  const midX = Math.round(layout.keysW / 2);
  const midY = Math.round(layout.screenH / 2);
  const countdownNoteText = countdownHint !== undefined && countdownHint !== null && countdownHint !== ""
    ? countdownHint
    : COUNTDOWN_DEFAULT_NOTE;

  return (
    <div
      className="desk-frame wood-panel-desk"
      style={{
        position: "absolute",
        left: layout.side,
        top: layout.deskY,
        width: layout.keysW,
        height: layout.deskH,
      }}
    >
      <div className="brass-trim brass-trim-top" />
      <div className="brass-trim brass-trim-bottom" />
      <div
        className="score-screen"
        style={{
          position: "absolute",
          left: 0,
          top: layout.screenY - layout.deskY,
          width: layout.keysW,
          height: layout.screenH,
        }}
      >
        <canvas
          ref={canvasRef}
          className="score-canvas"
          style={{ width: layout.keysW, height: layout.screenH }}
          aria-label="下落音符区"
        />
        {playback != null ? (
          <>
            <div className="screen-info-line silk-text" style={{ left: 18, top: 14 }} data-playback-name="true">{playback.name}</div>
            <div className="screen-mode-line" style={{ right: 18, top: 14 }}>录音回放</div>
          </>
        ) : (
          <>
            {infoLine !== null && (
              <div className="screen-info-line silk-text" style={{ left: 18, top: 14 }}>{infoLine}</div>
            )}
            {targetLine !== null && (
              <div className="screen-target-line" style={{ left: 18, top: 36 }}>{targetLine}</div>
            )}
          </>
        )}
        {playback == null && splitLabel !== undefined && onOpenSplit !== undefined && (
          <div className="screen-split-entry" style={{ position: "absolute", right: 116, top: 9 }}>
            <MiniButton label={splitLabel} width={92} height={24} onClick={onOpenSplit} disabled={splitDisabled} title="调整有效分割点（白键步进 C2–C6）" />
          </div>
        )}
        {playback == null && modeLine !== null && (
          <div className="screen-mode-line" style={{ right: 18, top: 14 }}>{modeLine}</div>
        )}
        {roundLine !== undefined && roundLine !== null && roundLine !== "" && (
          <div className="screen-round-line" style={{ position: "absolute", right: 18, top: 36 }} data-round-line={roundLine}>
            {roundLine}
          </div>
        )}
        {statusNote !== undefined && statusNote !== null && (
          <div
            className="screen-status-note"
            style={{ position: "absolute", right: 18, top: roundLine !== undefined && roundLine !== null && roundLine !== "" ? 56 : 36 }}
          >
            {statusNote}
          </div>
        )}
        {/* 倒计时期间隐藏提示卡，避免卡片标题与说明透过压暗层和中央倒计时叠字（对齐 A-60 设计稿） */}
        {hintCard !== null && !showCountdown && (
          <div
            className={`screen-hint-card ${warn ? "is-warn" : ""}`}
            style={{ left: cardX, top: HINT_CARD_Y, width: cardW, height: cardH }}
            data-hint-card={hintCard.title}
          >
            <div className={`screen-hint-title ${warn ? "is-warn" : ""}`}>{hintCard.title}</div>
            {hintCard.lines.map((line, index) => (
              <div className="screen-hint-line" key={`${index}-${line.slice(0, 10)}`} style={{ top: 36 + index * 20 }}>
                {line}
              </div>
            ))}
          </div>
        )}
        {playback != null && (
          <ReplayStagePlayer
            view={playback}
            keysW={layout.keysW}
            screenH={layout.screenH}
            hintCardLineCount={hintCard?.lines.length ?? 0}
          />
        )}
        {showCountdown && (
          <div
            className="score-countdown-layer"
            role="status"
            aria-live="polite"
            aria-label={`倒计时 ${countdownDigit}`}
            data-countdown-digit={countdownDigit}
          >
            <div className="countdown-scrim" />
            <div
              className="countdown-glow"
              style={{ left: midX - COUNTDOWN_GLOW_SIZE / 2, top: midY - COUNTDOWN_GLOW_SIZE / 2 }}
            />
            <div
              className="countdown-plate"
              style={{ left: midX - COUNTDOWN_PLATE_SIZE / 2, top: midY - COUNTDOWN_PLATE_SIZE / 2 }}
            />
            <div
              className="countdown-ring"
              style={{ left: midX - COUNTDOWN_RING_SIZE / 2, top: midY - COUNTDOWN_RING_SIZE / 2 }}
            />
            <div
              className="countdown-number"
              style={{ left: midX - COUNTDOWN_PLATE_SIZE / 2, top: midY - 60 }}
            >
              {countdownDigit}
            </div>
            <div
              className="countdown-note silk-text"
              style={{ left: midX - 120, top: midY + COUNTDOWN_NOTE_OFFSET_Y }}
            >
              {countdownNoteText}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
