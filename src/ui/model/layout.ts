import { isBlackKey, midiToNoteName, MIDI_MAX, MIDI_MIN } from "../../core/index.ts";

// 与 design/authoring/src/layout.js 完全一致的窗口自适应公式，保证 1024–1920 下不滚动不裁切。
export const BAR_HEIGHT = 76;
export const STATUS_HEIGHT = 60;
export const MIN_WINDOW_WIDTH = 1024;
export const MIN_WINDOW_HEIGHT = 720;
export const RANGE_CHIP_WIDTH = 132;
export const WHITE_KEY_COUNT = 52;
export const HINT_CARD_Y = 64;
/** 底部两项状态灯之间的固定水平间距：左对齐排列，右侧剩余空间自然留白。 */
export const LED_ITEM_GAP = 32;

// 第二排槽位常量（与 r21 设计 12.1 及 main-build.js 一致，均相对横梁左边缘）。
export const BAR2_BUTTON_WIDTH = 72;
export const BAR2_BUTTON_HEIGHT = 66;
export const BAR2_BUTTON_TOP = 8;
export const BAR2_MODE_SLOT_X = [12, 84, 156, 228] as const;
export const BAR2_DIVIDER_X = 319;
export const BAR2_DIVIDER_TOP = 16;
export const BAR2_DIVIDER_WIDTH = 2;
export const BAR2_DIVIDER_HEIGHT = 44;
export const BAR2_TOOL_SLOT_X = [340, 412, 484, 556] as const;
export const BAR2_TOOLS_END_X = 628;
export const BAR2_CHIP_RIGHT_MARGIN = 12;
export const BAR2_CHIP_GAP = 8;
export const BAR2_HINT_TOP = 30;
export const BAR2_HINT_LEFT_GAP = 24;
export const BAR2_HINT_RIGHT_GAP = 16;
export const BAR2_HINT_FONT_SIZE = 13;

export interface WindowLayout {
  readonly w: number;
  readonly h: number;
  readonly pad: number;
  readonly side: number;
  readonly keysW: number;
  readonly whiteW: number;
  readonly whiteH: number;
  readonly blackW: number;
  readonly blackH: number;
  readonly keysH: number;
  readonly deskY: number;
  readonly deskH: number;
  readonly screenY: number;
  readonly screenH: number;
  readonly bar1Y: number;
  readonly bar2Y: number;
  readonly barH: number;
  readonly keysY: number;
  readonly statusY: number;
  readonly statusH: number;
}

export interface KeyGeometry {
  readonly midi: number;
  readonly name: string;
  readonly black: boolean;
  readonly x: number;
  readonly w: number;
}

export interface KeyTable {
  readonly keys: readonly KeyGeometry[];
  readonly byMidi: ReadonlyMap<number, KeyGeometry>;
}

export function computeWindowLayout(w: number, h: number): WindowLayout {
  const pad = Math.max(16, Math.round(w * 0.02));
  const whiteW = Math.max(12, Math.floor((w - pad * 2) / WHITE_KEY_COUNT));
  const keysW = whiteW * WHITE_KEY_COUNT;
  const side = Math.round((w - keysW) / 2);
  const whiteH = Math.round(whiteW * 6.4);
  const blackW = Math.max(8, Math.round(whiteW * 0.6));
  const blackH = Math.round(whiteH * 0.62);
  const keysH = whiteH + 40;
  const deskY = 16;
  const screenY = deskY + 20;
  const screenH = Math.max(160, h - keysH - 320);
  const deskH = screenH + 40;
  const bar1Y = deskY + deskH + 8;
  const bar2Y = bar1Y + BAR_HEIGHT + 8;
  const keysY = bar2Y + BAR_HEIGHT + 8;
  const statusY = keysY + keysH + 12;
  return {
    w, h, pad, side, keysW, whiteW, whiteH, blackW, blackH, keysH,
    deskY, deskH, screenY, screenH, bar1Y, bar2Y, barH: BAR_HEIGHT,
    keysY, statusY, statusH: STATUS_HEIGHT,
  };
}

export function buildKeyTable(whiteW: number, blackW: number): KeyTable {
  const keys: KeyGeometry[] = [];
  let whiteIndex = 0;
  for (let midi = MIDI_MIN; midi <= MIDI_MAX; midi += 1) {
    const black = isBlackKey(midi);
    const x = black ? Math.round(whiteIndex * whiteW - blackW / 2) : whiteIndex * whiteW;
    keys.push({ midi, name: midiToNoteName(midi), black, x, w: black ? blackW : whiteW });
    if (!black) {
      whiteIndex += 1;
    }
  }
  return { keys, byMidi: new Map(keys.map((key) => [key.midi, key])) };
}

/** 与 kit.js 一致的单行宽度估算：中文按字号、拉丁按 0.55、空格按 0.3，宁可略高估避免越界。 */
export function estimateTextWidth(text: string, size: number): number {
  let width = 0;
  for (const ch of text) {
    const code = ch.charCodeAt(0);
    if (code === 32) {
      width += size * 0.3;
    } else if (code > 0x2e80) {
      width += size;
    } else {
      width += size * 0.55;
    }
  }
  return Math.ceil(width);
}

export interface Bar2RangeChipPosition {
  readonly leftX: number;
  readonly rightX: number;
}

export interface Bar2HintView {
  readonly x: number;
  readonly width: number;
  readonly text: string;
}

/** 第二排右侧两张音区牌的相对横坐标，右对齐于横梁末端。 */
export function getBar2RangeChipPosition(barW: number): Bar2RangeChipPosition {
  const rightX = barW - BAR2_CHIP_RIGHT_MARGIN - RANGE_CHIP_WIDTH;
  return { leftX: rightX - BAR2_CHIP_GAP - RANGE_CHIP_WIDTH, rightX };
}

/** 第二排中间提示：优先完整文案，其次短文案，剩余宽度都放不下时不画。 */
export function resolveBar2Hint(barW: number, hintFull: string, hintShort: string): Bar2HintView {
  const { leftX: chipLeftX } = getBar2RangeChipPosition(barW);
  const x = BAR2_TOOLS_END_X + BAR2_HINT_LEFT_GAP;
  const width = Math.max(0, chipLeftX - BAR2_HINT_RIGHT_GAP - x);
  if (width <= 0) {
    return { x, width: 0, text: "" };
  }
  const text = estimateTextWidth(hintFull, BAR2_HINT_FONT_SIZE) <= width
    ? hintFull
    : estimateTextWidth(hintShort, BAR2_HINT_FONT_SIZE) <= width
      ? hintShort
      : "";
  return { x, width, text };
}

export function formatTimeSeconds(seconds: number): string {
  const total = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  return `${String(minutes).padStart(2, "0")}:${String(rest).padStart(2, "0")}`;
}
