import {
  BLACK_KEY_PITCH_CLASSES,
  MIDI_MAX,
  MIDI_MIN,
  NOTE_NAMES,
  SEMITONES_PER_OCTAVE,
} from "../constants.ts";

// 音高换算与音级判断，统一使用 MIDI 编号（中央 C 为 60）。

export function clampPitch(midi: number): number {
  return Math.min(MIDI_MAX, Math.max(MIDI_MIN, Math.round(midi)));
}

export function pitchClass(midi: number): number {
  return ((midi % SEMITONES_PER_OCTAVE) + SEMITONES_PER_OCTAVE) % SEMITONES_PER_OCTAVE;
}

export function octaveOf(midi: number): number {
  return Math.floor(midi / SEMITONES_PER_OCTAVE) - 1;
}

export function isBlackKey(midi: number): boolean {
  return BLACK_KEY_PITCH_CLASSES.has(pitchClass(midi));
}

export function midiToNoteName(midi: number): string {
  const name = NOTE_NAMES[pitchClass(midi)];
  return `${name}${octaveOf(midi)}`;
}

const NOTE_NAME_TO_PITCH_CLASS = new Map<string, number>(
  NOTE_NAMES.map((name, index) => [name, index]),
);

export function noteNameToMidi(name: string): number | null {
  const match = /^([A-G]#?)(-?\d+)$/.exec(name.trim());
  if (!match) {
    return null;
  }
  const semitone = NOTE_NAME_TO_PITCH_CLASS.get(match[1] ?? "");
  const octave = Number(match[2]);
  if (semitone === undefined || !Number.isInteger(octave)) {
    return null;
  }
  return (octave + 1) * SEMITONES_PER_OCTAVE + semitone;
}
