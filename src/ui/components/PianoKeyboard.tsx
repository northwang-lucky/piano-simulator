import { memo } from "react";
import type { CSSProperties, RefObject } from "react";
import { midiToNoteName, pitchClass } from "../../core/index.ts";
import type { WindowLayout } from "../model/layout.ts";
import type { KeyVisualState } from "../model/types.ts";
import { buildKeyTable } from "../model/layout.ts";

export interface PianoKeyboardProps {
  readonly layout: WindowLayout;
  readonly labelsByPitch: ReadonlyMap<number, string>;
  readonly statesByPitch: ReadonlyMap<number, KeyVisualState>;
  readonly leftWindowStart: number;
  readonly rightWindowStart: number;
  readonly leftAuto: boolean;
  readonly rightAuto: boolean;
  readonly overlap: boolean;
  readonly leftRangeText: string;
  readonly rightRangeText: string;
  readonly keybedRef?: RefObject<HTMLDivElement | null>;
  readonly compensatedPitches?: ReadonlySet<number>;
}

function keyTintColor(state: KeyVisualState | undefined): string | null {
  switch (state) {
    case "target":
      return "var(--state-target)";
    case "correct":
      return "var(--state-correct)";
    case "wrong":
      return "var(--state-wrong)";
    case "auto":
      return "var(--state-auto)";
    default:
      return null;
  }
}

/** 完整 88 键 DOM 键盘：白键底层、黑键顶层，data-pitch 供 PointerInputController 读取。 */
export const PianoKeyboard = memo(function PianoKeyboard(props: PianoKeyboardProps) {
  const {
    layout, labelsByPitch, statesByPitch, leftWindowStart, rightWindowStart,
    leftAuto, rightAuto, overlap, leftRangeText, rightRangeText, keybedRef, compensatedPitches,
  } = props;
  const table = buildKeyTable(layout.whiteW, layout.blackW);
  const leftLow = table.byMidi.get(leftWindowStart);
  const leftHigh = table.byMidi.get(leftWindowStart + 11);
  const rightLow = table.byMidi.get(rightWindowStart);
  const rightHigh = table.byMidi.get(rightWindowStart + 11);
  const lineY = layout.whiteH + 8;
  const textY = layout.whiteH + 20;
  const overlapSuffix = overlap ? " · 与右手重叠" : "";

  const renderKey = (midi: number, black: boolean, x: number, w: number) => {
    const state = statesByPitch.get(midi);
    const down = state === "down";
    const tint = keyTintColor(state);
    const label = labelsByPitch.get(midi);
    const depth = down ? (black ? 7 : 9) : 0;
    const height = (black ? layout.blackH : layout.whiteH) - 1 - depth;
    const isC = pitchClass(midi) === 0;
    const className = `piano-key ${black ? "piano-key-black" : "piano-key-white"} ${down ? "is-down" : ""} ${tint !== null ? "has-tint" : ""}`;
    return (
      <div
        key={midi}
        role="button"
        tabIndex={-1}
        aria-label={`${midiToNoteName(midi)}${label ? ` 键位 ${label}` : ""}`}
        className={className}
        data-pitch={midi}
        data-note-name={midiToNoteName(midi)}
        data-key-state={state ?? "idle"}
        data-compensated={compensatedPitches?.has(midi) ? "true" : undefined}
        title={compensatedPitches?.has(midi) && label ? `另一只手补位提示：按 ${label} 发 ${midiToNoteName(midi)} 原音高` : midiToNoteName(midi)}
        style={{
          position: "absolute",
          left: x,
          top: 0,
          width: black ? w : w - 1,
          height: Math.max(20, height),
          ...(tint !== null ? { "--key-tint": tint } as CSSProperties : {}),
        }}
      >
        <span className="key-top-light" />
        <span className="key-front-lip" />
        <span className="key-side-shade" />
        {tint !== null && <span className="key-tint-layer" />}
        {label && (
          <span className={`key-code-label ${tint !== null ? "on-tint" : ""}`}>
            {label}
          </span>
        )}
        {!black && isC && (
          <span className="key-note-name">{midiToNoteName(midi)}</span>
        )}
        {tint !== null && <span className="key-light-bar" />}
      </div>
    );
  };

  return (
    <div
      className="keyboard-region"
      data-region="keyboard"
      style={{
        position: "absolute",
        left: layout.side,
        top: layout.keysY,
        width: layout.keysW,
        height: layout.keysH,
      }}
    >
      <div
        className="keyboard-keybed"
        ref={keybedRef}
        style={{ position: "absolute", left: 0, top: 0, width: layout.keysW, height: layout.keysH }}
      >
        <div className="white-keys-layer" style={{ height: layout.whiteH }}>
          {table.keys.filter((key) => !key.black).map((key) => renderKey(key.midi, false, key.x, key.w))}
        </div>
        <div className="black-keys-layer" style={{ height: layout.blackH }}>
          {table.keys.filter((key) => key.black).map((key) => renderKey(key.midi, true, key.x, key.w))}
        </div>
      </div>

      {leftLow !== undefined && leftHigh !== undefined && (
        <div
          className="range-line range-line-left"
          style={{ position: "absolute", left: leftLow.x, top: lineY, width: leftHigh.x + leftHigh.w - leftLow.x, height: 3 }}
        />
      )}
      {rightLow !== undefined && rightHigh !== undefined && (
        <div
          className="range-line range-line-right"
          style={{
            position: "absolute",
            left: rightLow.x,
            top: lineY + (overlap ? 5 : 0),
            width: rightHigh.x + rightHigh.w - rightLow.x,
            height: 3,
          }}
        />
      )}
      <div
        className="range-caption silk-text"
        style={{ position: "absolute", left: 0, top: textY, fontSize: 12 }}
        data-range-caption="left"
      >
        {`左手 ${leftRangeText} · Q 降八度 E 升八度 · ${leftAuto ? "自动对齐" : "手动"}${overlapSuffix}`}
      </div>
      <div
        className="range-caption silk-text"
        style={{ position: "absolute", right: 0, top: textY, width: 340, textAlign: "right", fontSize: 12 }}
        data-range-caption="right"
      >
        {`右手 ${rightRangeText} · , 降八度 . 升八度 · ${rightAuto ? "自动对齐" : "手动"}`}
      </div>
    </div>
  );
});
