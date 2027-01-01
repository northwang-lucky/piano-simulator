import { describe, expect, it } from "vitest";
import {
  assignHandForPitch,
  assignHands,
  DEFAULT_SPLIT_MIDI,
  Hand,
  HandAssignment,
  isBlackKey,
  MAX_SPLIT_MIDI,
  midiToNoteName,
  MIN_SPLIT_MIDI,
  noteNameToMidi,
  SPLIT_WHITE_KEYS,
  stepSplitPoint,
} from "../../src/core/index.ts";

describe("音高与分割点", () => {
  it("音名换算与黑键判断准确", () => {
    expect(midiToNoteName(60)).toBe("C4");
    expect(midiToNoteName(61)).toBe("C#4");
    expect(noteNameToMidi("A#3")).toBe(58);
    expect(isBlackKey(61)).toBe(true);
    expect(isBlackKey(60)).toBe(false);
  });

  it("分割点按 C2–C6 白键步进且跳过黑键", () => {
    expect(SPLIT_WHITE_KEYS).toHaveLength(29);
    expect(SPLIT_WHITE_KEYS[0]).toBe(MIN_SPLIT_MIDI);
    expect(SPLIT_WHITE_KEYS.at(-1)).toBe(MAX_SPLIT_MIDI);
    expect(stepSplitPoint(DEFAULT_SPLIT_MIDI, -1)).toBe(59); // B3
    expect(stepSplitPoint(DEFAULT_SPLIT_MIDI, 1)).toBe(62); // D4
    expect(stepSplitPoint(MIN_SPLIT_MIDI, -1)).toBe(MIN_SPLIT_MIDI);
    expect(stepSplitPoint(MAX_SPLIT_MIDI, 1)).toBe(MAX_SPLIT_MIDI);
  });

  it("和弦逐音分手，默认 C4 以下给左手", () => {
    const notes = [
      { id: 1, pitch: 48 },
      { id: 2, pitch: 60 },
      { id: 3, pitch: 84 },
    ];
    expect(assignHandForPitch(59, DEFAULT_SPLIT_MIDI)).toBe(Hand.Left);
    expect(assignHandForPitch(60, DEFAULT_SPLIT_MIDI)).toBe(Hand.Right);
    expect(assignHands(notes, { splitMidi: DEFAULT_SPLIT_MIDI }).map((n) => n.hand))
      .toEqual([Hand.Left, Hand.Right, Hand.Right]);
  });

  it("多轨自动分配按有效分割点，调整后按新边界重分配", () => {
    const notes = [
      { id: 1, pitch: 62, trackId: "p1" },
      { id: 2, pitch: 65, trackId: "p2" },
      { id: 3, pitch: 48, trackId: "p3" },
    ];
    const rule = { splitMidi: 60, trackAssignments: { p1: HandAssignment.Auto, p2: HandAssignment.Auto, p3: HandAssignment.Auto } };
    expect(assignHands(notes, rule).map((n) => n.hand))
      .toEqual([Hand.Right, Hand.Right, Hand.Left]);

    const moved = assignHands(notes, { ...rule, splitMidi: 65 }).map((n) => n.hand);
    expect(moved).toEqual([Hand.Left, Hand.Right, Hand.Left]);

    const fixed = assignHands(notes, { ...rule, trackAssignments: { p1: HandAssignment.Left, p2: HandAssignment.Auto, p3: HandAssignment.Auto } });
    expect(fixed[0]?.hand).toBe(Hand.Left);
    expect(fixed[1]?.hand).toBe(Hand.Right);
  });
});
