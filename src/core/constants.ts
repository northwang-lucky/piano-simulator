// 核心模型共享的枚举与边界常量，不依赖浏览器或音频 API。

export const MIDI_MIN = 21;
export const MIDI_MAX = 108;
export const PITCH_COUNT = 88;
export const SEMITONES_PER_OCTAVE = 12;
export const KEYS_PER_HAND = 12;

export const DEFAULT_SPLIT_MIDI = 60; // C4
export const MIN_SPLIT_MIDI = 36; // C2
export const MAX_SPLIT_MIDI = 84; // C6

export const DEFAULT_TEMPO_BPM = 120;
export const RELEASE_TAIL_SECONDS = 1.5;
export const SAMPLE_DURATION_SECONDS = 3;
export const CROSSFADE_SECONDS = 0.03;
export const SCHEDULER_INTERVAL_MS = 50;
export const LOOKAHEAD_SECONDS = 0.2;
export const MAX_VOICES = 96;

export const MAX_RECORD_COUNT = 50;
export const MAX_TOTAL_BYTES = 50 * 1024 * 1024;
export const RECORD_FORMAT_VERSION = 1;
export const MAX_RECORD_NAME_LENGTH = 40;
export const MAX_RECORD_PREFIX_LENGTH = 24;
export const TIME_SUFFIX_LENGTH = 16;

// 力度体系常量：自动演奏下限、键盘三档、鼠标落点区间与曲谱时间窗容差。
export const AUTO_PERFORMANCE_MIN_VELOCITY = 80;
export const KEY_SOFT_VELOCITY = 60;
export const KEY_BASE_VELOCITY = 80;
export const KEY_ACCENT_VELOCITY = 115;
export const POINTER_MIN_VELOCITY = 50;
export const POINTER_MAX_VELOCITY = 115;
export const SCORE_VELOCITY_TIME_EPSILON = 1e-4;

export const SHIFT_LEFT_CODE = "ShiftLeft";
export const SHIFT_RIGHT_CODE = "ShiftRight";

// 曲谱延音方案 B：换踏板提前松开、最长连续保持拍数与拍点容差。
export const PEDAL_LIFT_GAP_SEC = 0.15;
export const PEDAL_MAX_HOLD_BEATS = 2;
export const PEDAL_LIFT_GAP_BEAT_RATIO = 0.5;
export const PEDAL_BEAT_EPSILON = 1e-4;

// 整体音量：0–200% 线性倍数与平滑时间常数。
export const MASTER_VOLUME_MIN_PERCENT = 0;
export const MASTER_VOLUME_MAX_PERCENT = 200;
export const MASTER_VOLUME_DEFAULT_PERCENT = 100;
export const MASTER_VOLUME_DEFAULT_GAIN = 1;
export const MASTER_VOLUME_SMOOTH_TIME_CONSTANT_SEC = 0.02;

export const BLACK_KEY_PITCH_CLASSES: ReadonlySet<number> = new Set([1, 3, 6, 8, 10]);
export const NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"] as const;

export enum Hand {
  Left = "left",
  Right = "right",
}

export enum HandAssignment {
  Left = "left",
  Right = "right",
  Auto = "auto",
}

export enum EventType {
  PedalDown = "pedalDown",
  NoteOn = "noteOn",
  NoteOff = "noteOff",
  PedalUp = "pedalUp",
}

// 同一时刻的事件固定顺序：踏板按下、音符开、音符关、踏板释放。
export const EVENT_TYPE_ORDER: readonly EventType[] = [
  EventType.PedalDown,
  EventType.NoteOn,
  EventType.NoteOff,
  EventType.PedalUp,
];

export enum SustainMode {
  Off = "off",
  Sustained = "sustained",
  Score = "score",
}

export enum ReservedCode {
  KeyQ = "KeyQ",
  KeyE = "KeyE",
  Comma = "Comma",
  Period = "Period",
  Space = "Space",
}

export const RESERVED_CODES: ReadonlySet<string> = new Set(Object.values(ReservedCode));
