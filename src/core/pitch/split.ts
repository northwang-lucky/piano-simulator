import { MAX_SPLIT_MIDI, MIN_SPLIT_MIDI } from "../constants.ts";
import { isBlackKey } from "./pitch.ts";

// 分割点按 C2 到 C6 的白键步进，共 29 个位置，黑键不进入范围。

function createSplitWhiteKeys(): readonly number[] {
  const keys: number[] = [];
  for (let midi = MIN_SPLIT_MIDI; midi <= MAX_SPLIT_MIDI; midi += 1) {
    if (!isBlackKey(midi)) {
      keys.push(midi);
    }
  }
  return keys;
}

export const SPLIT_WHITE_KEYS: readonly number[] = createSplitWhiteKeys();

export function isSplitWhiteKey(midi: number): boolean {
  return SPLIT_WHITE_KEYS.includes(midi);
}

export function stepSplitPoint(current: number, direction: -1 | 1): number {
  const index = SPLIT_WHITE_KEYS.indexOf(current);
  if (index < 0) {
    throw new RangeError(`分割点不是 C2–C6 范围内的白键：${current}`);
  }
  const next = SPLIT_WHITE_KEYS[index + direction];
  return next ?? current;
}
