import { Hand, HandAssignment } from "../constants.ts";

// 目标音符的手归属：显式轨道分配优先，自动分配按有效分割点逐音判断。

export interface HandAssignableNote {
  readonly id: number;
  readonly pitch: number;
  readonly trackId?: string;
}

export interface HandAssignmentRule {
  readonly splitMidi: number;
  readonly trackAssignments?: Readonly<Record<string, HandAssignment>>;
  readonly defaultAssignment?: HandAssignment;
}

export function assignHandForPitch(pitch: number, splitMidi: number): Hand {
  return pitch < splitMidi ? Hand.Left : Hand.Right;
}

export function assignHands<T extends HandAssignableNote>(
  notes: readonly T[],
  rule: HandAssignmentRule,
): Array<T & { readonly hand: Hand }> {
  return notes.map((note) => {
    const assignment = note.trackId
      ? (rule.trackAssignments?.[note.trackId] ?? rule.defaultAssignment ?? HandAssignment.Auto)
      : (rule.defaultAssignment ?? HandAssignment.Auto);
    const hand =
      assignment === HandAssignment.Left
        ? Hand.Left
        : assignment === HandAssignment.Right
          ? Hand.Right
          : assignHandForPitch(note.pitch, rule.splitMidi);
    return { ...note, hand };
  });
}
