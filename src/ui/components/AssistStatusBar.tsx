import { memo } from "react";
import type { ReactNode } from "react";
import { estimateTextWidth, LED_ITEM_GAP, STATUS_HEIGHT } from "../model/layout.ts";

const VOLUME_SLOT_RIGHT = 24;
const VOLUME_SLOT_HEIGHT = 32;
const VOLUME_SLOT_Z_INDEX = 2;

export interface AssistStatusItem {
  readonly key: string;
  readonly label: string;
  readonly hint?: string;
  readonly on: boolean;
}

export interface AssistStatusBarProps {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly items: readonly AssistStatusItem[];
  /** 右端整体音量插槽：由 PianoApp 组装，左灯行不参与其宽度分配。 */
  readonly volumeControl?: ReactNode;
}

/** 估算自然总宽：包含各项内容宽度与项间 LED_ITEM_GAP，保证是否保留 hint 的判断与 flex gap 一致。 */
function totalNaturalWidth(items: readonly AssistStatusItem[], withHint: boolean, fontSize: number): number {
  const itemsW = items.reduce((sum, item) => {
    const labelW = estimateTextWidth(item.label, fontSize);
    const hintW = withHint && item.hint !== undefined ? estimateTextWidth(item.hint, fontSize - 1) : 0;
    return sum + 22 + labelW + (hintW > 0 ? 12 + hintW : 0);
  }, 0);
  return itemsW + Math.max(0, items.length - 1) * LED_ITEM_GAP;
}

/** 底部状态区：60px 木横梁内左对齐（flex-start）按 LED_ITEM_GAP 紧挨排布当前两项，右侧留白。 */
export const AssistStatusBar = memo(function AssistStatusBar({ x, y, width, items, volumeControl }: AssistStatusBarProps) {
  const span = width - 56;
  const fontSize = totalNaturalWidth(items, false, 13) > span ? 12 : 13;
  const withHint = totalNaturalWidth(items, true, fontSize) <= span;

  return (
    <div
      className="assist-status-bar wood-panel-pedal"
      style={{ position: "absolute", left: x, top: y, width, height: STATUS_HEIGHT }}
      data-status-bar="assist"
    >
      <div
        className="assist-status-row"
        style={{
          position: "absolute",
          left: 28,
          width: span,
          top: 21,
          display: "flex",
          alignItems: "center",
          justifyContent: "flex-start",
          gap: LED_ITEM_GAP,
        }}
      >
        {items.map((item) => (
          <div
            key={item.key}
            className="status-led-item"
            style={{ position: "relative", flex: "none" }}
            data-led-key={item.key}
            data-led-on={String(item.on)}
          >
            <span className={`led-dot ${item.on ? "is-on" : ""}`} />
            <span className="status-led-label silk-text" style={{ marginLeft: 10, fontSize }}>{item.label}</span>
            {withHint && item.hint !== undefined && (
              <span className="status-led-hint silk-text" style={{ marginLeft: 12, fontSize: fontSize - 1 }}>{item.hint}</span>
            )}
          </div>
        ))}
      </div>
      {volumeControl !== undefined && volumeControl !== null && (
        <div
          className="status-volume-slot"
          style={{
            position: "absolute",
            right: VOLUME_SLOT_RIGHT,
            top: (STATUS_HEIGHT - VOLUME_SLOT_HEIGHT) / 2,
            zIndex: VOLUME_SLOT_Z_INDEX,
          }}
          data-volume-slot="true"
        >
          {volumeControl}
        </div>
      )}
    </div>
  );
});
