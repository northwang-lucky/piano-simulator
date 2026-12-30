import { memo } from "react";
import { estimateTextWidth } from "../model/layout.ts";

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
}

interface MeasuredItem {
  readonly item: AssistStatusItem;
  readonly width: number;
  readonly labelW: number;
  readonly hintW: number;
}

function measure(items: readonly AssistStatusItem[], withHint: boolean): MeasuredItem[] {
  return items.map((item) => {
    const labelW = estimateTextWidth(item.label, 13);
    const hintW = withHint && item.hint !== undefined ? estimateTextWidth(item.hint, 12) : 0;
    const width = 22 + labelW + (hintW > 0 ? 14 + hintW : 0);
    return { item, width, labelW, hintW };
  });
}

/** 底部辅助状态区：一行六个独立指示灯，按 span 精确计算组间距，窄窗口自动省略提示文字（对齐 assistStatusBar）。 */
export const AssistStatusBar = memo(function AssistStatusBar({ x, y, width, items }: AssistStatusBarProps) {
  const span = width - 56;
  const count = items.length;
  let measured = measure(items, true);
  let groupW = Math.max(0, ...measured.map((entry) => entry.width));
  let gap = count > 1 ? Math.round((span - count * groupW) / (count - 1)) : 0;
  if (gap < 24) {
    measured = measure(items, false);
    groupW = Math.max(0, ...measured.map((entry) => entry.width));
    gap = count > 1 ? Math.round((span - count * groupW) / (count - 1)) : 0;
  }
  const step = groupW + Math.max(8, gap);

  return (
    <div
      className="assist-status-bar wood-panel-pedal"
      style={{ position: "absolute", left: x, top: y, width, height: 60 }}
      data-status-bar="assist"
    >
      {measured.map((entry, index) => (
        <div
          key={entry.item.key}
          className="status-led-item"
          style={{ position: "absolute", left: 28 + index * step, top: 21 }}
          data-led-key={entry.item.key}
          data-led-on={String(entry.item.on)}
        >
          <span className={`led-dot ${entry.item.on ? "is-on" : ""}`} />
          <span className="status-led-label silk-text" style={{ marginLeft: 10 }}>{entry.item.label}</span>
          {entry.item.hint !== undefined && entry.hintW > 0 && (
            <span className="status-led-hint silk-text" style={{ marginLeft: 14 }}>{entry.item.hint}</span>
          )}
        </div>
      ))}
    </div>
  );
});
