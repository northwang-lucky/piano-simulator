import {
  createDefaultSavedMapping,
  isValidKeyboardCode,
  MANUAL_OFFSET_RANGE,
  MIDI_MAX,
  MIDI_MIN,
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
