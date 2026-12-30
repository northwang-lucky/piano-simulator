import { Hand, isBlackKey, midiToNoteName } from "../../core/index.ts";

// 物理键码短标签与双手音区显示文本，与键面标签、指示牌共用同一口径。

const SPECIAL_LABELS: Readonly<Record<string, string>> = {
  Minus: "-",
  Equal: "=",
  BracketLeft: "[",
  BracketRight: "]",
  Backslash: "\\",
  Semicolon: ";",
  Quote: "'",
  Backquote: "`",
  Comma: ",",
  Period: ".",
  Slash: "/",
};

export function codeToShortLabel(code: string | null | undefined): string {
  if (code === null || code === undefined || code.length === 0) {
    return "";
  }
  if (code.startsWith("Key") && code.length === 4) {
    return code.slice(3).toUpperCase();
  }
  if (code.startsWith("Digit")) {
    return code.slice(5);
  }
  if (code.startsWith("Numpad") && code.length === 7) {
    return code.slice(6);
  }
  return SPECIAL_LABELS[code] ?? code;
}

export function formatHandRange(startPitch: number): string {
  return `${midiToNoteName(startPitch)}–${midiToNoteName(startPitch + 11)}`;
}

export function handWindowRangeText(windowStart: number): string {
  return formatHandRange(windowStart);
}

export function doWindowsOverlap(leftStart: number, rightStart: number): boolean {
  return leftStart + 11 >= rightStart && rightStart + 11 >= leftStart;
}

export function keyIsBlack(midi: number): boolean {
  return isBlackKey(midi);
}

export function otherHandLabel(hand: Hand): string {
  return hand === Hand.Left ? "右手" : "左手";
}
