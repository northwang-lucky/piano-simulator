export interface RangeChipProps {
  readonly handLabel: string;
  readonly rangeText: string;
  readonly auto: boolean;
  readonly overlap: boolean;
  readonly color: string;
  readonly disabled?: boolean;
}

/** 横梁二右端的 132×60 音区指示牌：只显示内部状态，不承担点击操作（对齐 controls.js rangeChip）。 */
export function RangeChip(props: RangeChipProps) {
  const { handLabel, rangeText, auto, overlap, color, disabled = false } = props;
  return (
    <div
      className={`range-chip ${disabled ? "is-disabled" : ""}`}
      style={{ borderColor: disabled ? "var(--state-ring-off)" : color }}
      data-hand-chip={handLabel}
      data-auto={String(auto)}
      data-overlap={String(overlap)}
    >
      <div className="range-chip-top">
        <span className="silk-text">{handLabel}</span>
        <span className="range-chip-mode" style={auto && !disabled ? { color } : undefined}>
          {auto ? "自动对齐" : "手动"}
        </span>
      </div>
      <div className="range-chip-bottom">
        <span className="range-chip-range">{rangeText}</span>
        {overlap && <span className="range-chip-overlap">重叠</span>}
      </div>
    </div>
  );
}
