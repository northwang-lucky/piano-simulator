import {
  Hand,
  KEYS_PER_HAND,
  MIDI_MAX,
  MIDI_MIN,
  RESERVED_CODES,
  SEMITONES_PER_OCTAVE,
} from "../constants.ts";
import { isValidKeyboardCode } from "./keyboard-codes.ts";

// 有效映射由「保存的基础映射 + 手动音区偏移 + 运行时自动对齐偏移」叠加而成。
// 自定义映射使用绝对音高，与默认 12 键窗口分离，不受自动升降调改写。

export interface HandMapping {
  /** 半音槽位 0..11 对应的物理按键码，null 表示该槽位未绑定按键 */
  readonly codes: readonly (string | null)[];
  /** 槽位 0 在基础映射中的钢琴音高 */
  readonly basePitch: number;
}

export interface CustomBinding {
  /** 自定义绑定的物理按键码 */
  readonly code: string;
  /** 绝对钢琴音高，MIDI 21–108 */
  readonly pitch: number;
  /** 该按键归属于哪只手 */
  readonly hand: Hand;
}

export interface SavedMapping {
  readonly left: HandMapping;
  readonly right: HandMapping;
  readonly manualOctaveOffset: Readonly<Record<Hand, number>>;
  readonly customBindings: readonly CustomBinding[];
}

export interface RuntimeAlignment {
  readonly left: number;
  readonly right: number;
}

export interface HandWindow {
  readonly hand: Hand;
  readonly windowStart: number;
  readonly windowEnd: number;
  readonly codes: readonly (string | null)[];
  readonly manualOffset: number;
  readonly autoAlignOffset: number;
}

export enum MappingConflictReason {
  ReservedCode = "reservedCode",
  InvalidCode = "invalidCode",
  PitchOutOfRange = "pitchOutOfRange",
}

export interface CustomBindingParams {
  readonly mapping: SavedMapping;
  readonly hand: Hand;
  readonly code: string;
  readonly pitch: number;
}

/** 返回 [错误原因, 新映射]；错误时不返回新映射。 */
export type CustomBindingResult = [err: MappingConflictReason | null, mapping: SavedMapping];

const LEFT_DEFAULT_CODES: readonly string[] = [
  "KeyZ", "KeyS", "KeyX", "KeyD", "KeyC", "KeyV",
  "KeyG", "KeyB", "KeyH", "KeyN", "KeyJ", "KeyM",
];

const RIGHT_DEFAULT_CODES: readonly string[] = [
  "KeyY", "Digit7", "KeyU", "Digit8", "KeyI", "KeyO",
  "Digit0", "KeyP", "Minus", "BracketLeft", "Equal", "BracketRight",
];

export const DEFAULT_MAPPING_CODES: Readonly<Record<Hand, readonly string[]>> = {
  [Hand.Left]: LEFT_DEFAULT_CODES,
  [Hand.Right]: RIGHT_DEFAULT_CODES,
};

export const DEFAULT_BASE_PITCH: Readonly<Record<Hand, number>> = {
  [Hand.Left]: 48,
  [Hand.Right]: 60,
};

export const MANUAL_OFFSET_RANGE: Readonly<Record<Hand, { readonly min: number; readonly max: number }>> = {
  [Hand.Left]: { min: -27, max: 49 },
  [Hand.Right]: { min: -39, max: 37 },
};

export function createDefaultSavedMapping(): SavedMapping {
  return {
    left: { codes: [...LEFT_DEFAULT_CODES], basePitch: DEFAULT_BASE_PITCH[Hand.Left] },
    right: { codes: [...RIGHT_DEFAULT_CODES], basePitch: DEFAULT_BASE_PITCH[Hand.Right] },
    manualOctaveOffset: { [Hand.Left]: 0, [Hand.Right]: 0 },
    customBindings: [],
  };
}

export function restoreDefaultMapping(): SavedMapping {
  return createDefaultSavedMapping();
}

export function findCustomBinding(mapping: SavedMapping, code: string): CustomBinding | null {
  return mapping.customBindings.find((binding) => binding.code === code) ?? null;
}

function clampTotalOffset(hand: Hand, basePitch: number, offset: number): number {
  const min = MIDI_MIN - basePitch;
  const max = MIDI_MAX - (KEYS_PER_HAND - 1) - basePitch;
  return Math.min(max, Math.max(min, offset));
}

export function getEffectiveWindow(
  mapping: SavedMapping,
  hand: Hand,
  autoAlignOffset = 0,
): HandWindow {
  const handMapping = mapping[hand];
  const manualOffset = Math.min(
    MANUAL_OFFSET_RANGE[hand].max,
    Math.max(MANUAL_OFFSET_RANGE[hand].min, mapping.manualOctaveOffset[hand]),
  );
  const totalOffset = clampTotalOffset(hand, handMapping.basePitch, manualOffset + autoAlignOffset);
  const windowStart = handMapping.basePitch + totalOffset;
  return {
    hand,
    windowStart,
    windowEnd: windowStart + KEYS_PER_HAND - 1,
    codes: handMapping.codes,
    manualOffset,
    autoAlignOffset: totalOffset - manualOffset,
  };
}

export function manualOctaveStep(
  mapping: SavedMapping,
  hand: Hand,
  direction: -1 | 1,
): SavedMapping {
  const current = mapping.manualOctaveOffset[hand];
  const next = Math.min(
    MANUAL_OFFSET_RANGE[hand].max,
    Math.max(MANUAL_OFFSET_RANGE[hand].min, current + direction * SEMITONES_PER_OCTAVE),
  );
  return {
    ...mapping,
    manualOctaveOffset: { ...mapping.manualOctaveOffset, [hand]: next },
  };
}

/** 按手的目标音高计算运行时对齐偏移，让当前手的 12 键窗口覆盖目标所在八度。 */
export function computeAutoAlignOffset(
  targetPitches: readonly number[],
  hand: Hand,
  mapping: SavedMapping,
): number {
  if (targetPitches.length === 0) {
    return 0;
  }
  const primary = Math.min(...targetPitches);
  const desiredWindowStart = Math.floor(primary / SEMITONES_PER_OCTAVE) * SEMITONES_PER_OCTAVE;
  const basePitch = mapping[hand].basePitch;
  const autoOffset = desiredWindowStart - (basePitch + mapping.manualOctaveOffset[hand]);
  return clampTotalOffset(hand, basePitch, mapping.manualOctaveOffset[hand] + autoOffset)
    - mapping.manualOctaveOffset[hand];
}

export function resolveCodeToPitch(
  mapping: SavedMapping,
  hand: Hand,
  code: string,
  autoAlignOffset = 0,
): number | null {
  const custom = findCustomBinding(mapping, code);
  if (custom !== null) {
    return custom.hand === hand ? custom.pitch : null;
  }
  const window = getEffectiveWindow(mapping, hand, autoAlignOffset);
  const slot = window.codes.indexOf(code);
  if (slot < 0) {
    return null;
  }
  return window.windowStart + slot;
}

export function resolvePitchToCode(
  mapping: SavedMapping,
  hand: Hand,
  pitch: number,
  autoAlignOffset = 0,
): string | null {
  const custom = mapping.customBindings.find(
    (binding) => binding.hand === hand && binding.pitch === pitch,
  );
  if (custom !== undefined) {
    return custom.code;
  }
  const window = getEffectiveWindow(mapping, hand, autoAlignOffset);
  const slot = pitch - window.windowStart;
  if (slot < 0 || slot >= KEYS_PER_HAND) {
    return null;
  }
  return window.codes[slot] ?? null;
}

/** 重叠音区时按固定顺序解析：先查自定义映射，再按左手优先解析窗口键。 */
export function resolveCodeToHandPitch(
  mapping: SavedMapping,
  code: string,
  alignment: RuntimeAlignment = { left: 0, right: 0 },
): { hand: Hand; pitch: number } | null {
  const custom = findCustomBinding(mapping, code);
  if (custom !== null) {
    return { hand: custom.hand, pitch: custom.pitch };
  }
  for (const hand of [Hand.Left, Hand.Right]) {
    const pitch = resolveCodeToPitch(mapping, hand, code, alignment[hand]);
    if (pitch !== null) {
      return { hand, pitch };
    }
  }
  return null;
}

export function bindCustomCode(params: CustomBindingParams): CustomBindingResult {
  const { mapping, hand, code, pitch } = params;
  if (RESERVED_CODES.has(code)) {
    return [MappingConflictReason.ReservedCode, mapping];
  }
  if (!isValidKeyboardCode(code)) {
    return [MappingConflictReason.InvalidCode, mapping];
  }
  if (!Number.isInteger(pitch) || pitch < MIDI_MIN || pitch > MIDI_MAX) {
    return [MappingConflictReason.PitchOutOfRange, mapping];
  }
  const clear = (codes: readonly (string | null)[]): (string | null)[] =>
    codes.map((item) => (item === code ? null : item));
  return [null, {
    ...mapping,
    left: { ...mapping.left, codes: clear(mapping.left.codes) },
    right: { ...mapping.right, codes: clear(mapping.right.codes) },
    customBindings: [
      ...mapping.customBindings.filter((binding) => binding.code !== code),
      { code, pitch, hand },
    ],
  }];
}
