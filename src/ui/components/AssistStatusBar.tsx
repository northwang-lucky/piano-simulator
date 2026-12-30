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

function totalNaturalWidth(items: readonly AssistStatusItem[], withHint: boolean, fontSize: number): number {
  return items.reduce((sum, item) => {
    const labelW = estimateTextWidth(item.label, fontSize);
    const hintW = withHint && item.hint !== undefined ? estimateTextWidth(item.hint, fontSize - 1) : 0;
    return sum + 22 + labelW + (hintW > 0 ? 12 + hintW : 0);
  }, 0);
}

/** 底部辅助状态区：一行六组独立指示灯，space-between 排布保证首尾不越界；窄窗口先省略提示文字再微调字号。 */
export const AssistStatusBar = memo(function AssistStatusBar({ x, y, width, items }: AssistStatusBarProps) {
  const span = width - 56;
  const count = items.length;
  const fontSize = totalNaturalWidth(items, false, 13) + (count - 1) * 16 > span ? 12 : 13;
  const withHint = totalNaturalWidth(items, true, fontSize) + (count - 1) * 24 <= span;

  return (
    <div
      className="assist-status-bar wood-panel-pedal"
      style={{ position: "absolute", left: x, top: y, width, height: 60 }}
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
          justifyContent: "space-between",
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
    </div>
  );
});
