import {
  createDefaultSavedMapping,
  isValidKeyboardCode,
  MANUAL_OFFSET_RANGE,
  MIDI_MAX,
  MIDI_MIN,
  SustainMode,
  type CustomBinding,
  type HandMapping,
  type SavedMapping,
} from "../core/index.ts";
import { Hand } from "../core/index.ts";

// 自定义映射与手动音区偏移持久化到 localStorage，刷新后保留。

export interface MappingPreferencesStorage {
  readonly getItem: (key: string) => string | null;
  readonly setItem: (key: string, value: string) => void;
  readonly removeItem: (key: string) => void;
}

export const MAPPING_STORAGE_KEY = "piano-simulator.mapping.v1";
export const ASSIST_STORAGE_KEY = "piano-simulator.assist.v1";

/** 辅助功能开关持久化结构，不依赖 UI 类型，UI 设置类型与此对齐。 */
export interface AssistPreferences {
  readonly transpose: boolean;
  readonly sustainMode: SustainMode;
  readonly autoBlack: boolean;
  readonly autoReplace: boolean;
  readonly autoKeyVelocity: boolean;
}

export const DEFAULT_ASSIST_PREFERENCES: AssistPreferences = {
  transpose: false,
  sustainMode: SustainMode.Off,
  autoBlack: false,
  autoReplace: false,
  autoKeyVelocity: false,
};

function defaultStorage(): MappingPreferencesStorage | null {
  if (typeof localStorage === "undefined") {
    return null;
  }
  return localStorage;
}

function isHandMapping(value: unknown): value is HandMapping {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const candidate = value as Record<string, unknown>;
  return (
    typeof candidate.basePitch === "number" &&
    Array.isArray(candidate.codes) &&
    candidate.codes.length === 12 &&
    candidate.codes.every((code) => code === null || typeof code === "string")
  );
}

function isSavedMapping(value: unknown): value is SavedMapping {
  if (typeof value !== "object" || value === null) {
    return false;
  }
  const candidate = value as Record<string, unknown>;
  const offsets = candidate.manualOctaveOffset as Record<string, unknown> | undefined;
  const custom = candidate.customBindings;
  if (!isHandMapping(candidate.left) || !isHandMapping(candidate.right) || offsets === undefined) {
    return false;
  }
  if (
    typeof offsets[Hand.Left] !== "number" ||
    typeof offsets[Hand.Right] !== "number" ||
    offsets[Hand.Left] < MANUAL_OFFSET_RANGE[Hand.Left].min ||
    offsets[Hand.Left] > MANUAL_OFFSET_RANGE[Hand.Left].max ||
    offsets[Hand.Right] < MANUAL_OFFSET_RANGE[Hand.Right].min ||
    offsets[Hand.Right] > MANUAL_OFFSET_RANGE[Hand.Right].max
  ) {
    return false;
  }
  if (!Array.isArray(custom)) {
    return false;
  }
  return custom.every((entry) => {
    if (typeof entry !== "object" || entry === null) {
      return false;
    }
    const binding = entry as Partial<CustomBinding>;
    return (
      typeof binding.code === "string" &&
      isValidKeyboardCode(binding.code) &&
      (binding.hand === Hand.Left || binding.hand === Hand.Right) &&
      typeof binding.pitch === "number" &&
      Number.isInteger(binding.pitch) &&
      binding.pitch >= MIDI_MIN &&
      binding.pitch <= MIDI_MAX
    );
  });
}

export function loadMappingPreferences(storage?: MappingPreferencesStorage | null): SavedMapping {
  const target = storage === undefined ? defaultStorage() : storage;
  if (target === null) {
    return createDefaultSavedMapping();
  }
  try {
    const raw = target.getItem(MAPPING_STORAGE_KEY);
    if (raw === null) {
      return createDefaultSavedMapping();
    }
    const parsed: unknown = JSON.parse(raw);
    return isSavedMapping(parsed) ? parsed : createDefaultSavedMapping();
  } catch {
    return createDefaultSavedMapping();
  }
}

export function saveMappingPreferences(
  mapping: SavedMapping,
  storage?: MappingPreferencesStorage | null,
): void {
  const target = storage === undefined ? defaultStorage() : storage;
  if (target === null) {
    return;
  }
  target.setItem(MAPPING_STORAGE_KEY, JSON.stringify(mapping));
}

export function clearMappingPreferences(storage?: MappingPreferencesStorage | null): void {
  const target = storage === undefined ? defaultStorage() : storage;
  if (target === null) {
    return;
  }
  target.removeItem(MAPPING_STORAGE_KEY);
}

const VALID_SUSTAIN_MODES: ReadonlySet<string> = new Set(Object.values(SustainMode));

function parseBooleanPreference(value: unknown): boolean {
  return typeof value === "boolean" ? value : DEFAULT_ASSIST_PREFERENCES.transpose;
}

function parseAssistPreferences(raw: unknown): AssistPreferences {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    return DEFAULT_ASSIST_PREFERENCES;
  }
  const candidate = raw as Record<string, unknown>;
  const mode = candidate.sustainMode;
  return {
    transpose: parseBooleanPreference(candidate.transpose),
    sustainMode: typeof mode === "string" && VALID_SUSTAIN_MODES.has(mode)
      ? mode as SustainMode
      : DEFAULT_ASSIST_PREFERENCES.sustainMode,
    autoBlack: parseBooleanPreference(candidate.autoBlack),
    autoReplace: parseBooleanPreference(candidate.autoReplace),
    autoKeyVelocity: parseBooleanPreference(candidate.autoKeyVelocity),
  };
}

/** 逐字段校验辅助设置，缺失或非法只回退该字段；无存储或坏 JSON 返回默认全关。 */
export function loadAssistPreferences(storage?: MappingPreferencesStorage | null): AssistPreferences {
  const target = storage === undefined ? defaultStorage() : storage;
  if (target === null) {
    return DEFAULT_ASSIST_PREFERENCES;
  }
  try {
    const raw = target.getItem(ASSIST_STORAGE_KEY);
    if (raw === null) {
      return DEFAULT_ASSIST_PREFERENCES;
    }
    return parseAssistPreferences(JSON.parse(raw));
  } catch {
    return DEFAULT_ASSIST_PREFERENCES;
  }
}

/** 保存辅助设置；写入失败只警告不阻塞演奏与界面。 */
export function saveAssistPreferences(
  preferences: AssistPreferences,
  storage?: MappingPreferencesStorage | null,
): void {
  const target = storage === undefined ? defaultStorage() : storage;
  if (target === null) {
    return;
  }
  try {
    target.setItem(ASSIST_STORAGE_KEY, JSON.stringify(preferences));
  } catch (error) {
    console.warn("辅助功能设置保存失败，已忽略本次写入：", error);
  }
}
