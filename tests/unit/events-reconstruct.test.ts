import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  compareEvents,
  deserializeEvents,
  EventType,
  getRecordingDuration,
  reconstructAt,
  serializeEvents,
  utf8ByteLength,
  type RecordEvent,
} from "../../src/core/index.ts";

const events: RecordEvent[] = [
  { time: 0, type: EventType.PedalDown },
  { time: 0, type: EventType.NoteOn, pitch: 60, velocity: 80, noteId: 1 },
  { time: 0.5, type: EventType.NoteOn, pitch: 64, velocity: 80, noteId: 2 },
  { time: 1, type: EventType.NoteOff, pitch: 60, velocity: 0, noteId: 1 },
  { time: 1.5, type: EventType.PedalUp },
  { time: 2, type: EventType.NoteOff, pitch: 64, velocity: 0, noteId: 2 },
  { time: 2.5, type: EventType.NoteOn, pitch: 60, velocity: 90, noteId: 3 },
  { time: 3, type: EventType.NoteOff, pitch: 60, velocity: 0, noteId: 3 },
];

describe("事件模型与序列化", () => {
  it("同刻事件固定顺序：踏板按下、音符开、音符关、踏板释放", () => {
    const unordered: RecordEvent[] = [
      { time: 1, type: EventType.PedalUp },
      { time: 1, type: EventType.NoteOff, pitch: 60, velocity: 0, noteId: 1 },
      { time: 1, type: EventType.NoteOn, pitch: 60, velocity: 80, noteId: 2 },
      { time: 1, type: EventType.PedalDown },
    ];
    expect([...unordered].sort(compareEvents).map((e) => e.type)).toEqual([
      EventType.PedalDown, EventType.NoteOn, EventType.NoteOff, EventType.PedalUp,
    ]);
  });

  it("序列化往返与 UTF-8 字节口径一致，损坏数据返回错误", () => {
    const text = serializeEvents(events);
    const [err, restored] = deserializeEvents(text);
    expect(err).toBeNull();
    expect(restored).toEqual(events);
    expect(utf8ByteLength(text)).toBe(Buffer.byteLength(text, "utf8"));
    const [badErr] = deserializeEvents("[[0,9,60]]");
    expect(badErr?.message).toContain("事件类型无效");
  });

  it("录制时长取最后事件加固定释放尾音", () => {
    expect(getRecordingDuration(events)).toBe(4.5);
    expect(getRecordingDuration([])).toBe(0);
  });
});

describe("reconstructAt 状态重建", () => {
  it("按住音、踏板延音音与样本内偏移准确", () => {
    const state = reconstructAt({ events, position: 1.2 });
    expect(state.pedalDown).toBe(true);
    expect(state.heldNotes.map((v) => v.noteId)).toEqual([2]);
    expect(state.sustainedNotes.map((v) => v.noteId)).toEqual([1]);
    expect(state.heldNotes[0]?.sampleOffset).toBeCloseTo(0.7);
    expect(state.sustainedNotes[0]?.releaseElapsed).toBeCloseTo(0.2);
    expect(state.sustainedNotes[0]?.stage).toBe("sustained");
    expect(state.pressedPitches).toEqual([64]);
  });

  it("边界口径：等于音符开视为按下，等于音符关视为已松开", () => {
    const atOn = reconstructAt({ events, position: 0 });
    expect(atOn.pressedPitches).toContain(60);
    expect(atOn.sustainedNotes).toHaveLength(0);
    const atOff = reconstructAt({ events, position: 1 });
    expect(atOff.pressedPitches).toEqual([64]);
    expect(atOff.sustainedNotes.map((v) => v.noteId)).toEqual([1]);
  });

  it("踏板释放后清除延音音，后续音符正常重建", () => {
    const afterPedalUp = reconstructAt({ events, position: 1.6 });
    expect(afterPedalUp.pedalDown).toBe(false);
    expect(afterPedalUp.sustainedNotes).toHaveLength(0);
    expect(afterPedalUp.heldNotes.map((v) => v.noteId)).toEqual([2]);
    const shard = reconstructAt({ events, position: 2.7 });
    expect(shard.heldNotes.map((v) => v.noteId)).toEqual([3]);
    expect(shard.heldNotes[0]?.sampleOffset).toBeCloseTo(0.2);
  });

  it("10 分钟事件序列在任意分片位置都可重建", () => {
    const raw = JSON.parse(readFileSync("tests/fixtures/long-events.json", "utf8")) as unknown[];
    const [err, parsed] = deserializeEvents(JSON.stringify(raw));
    expect(err).toBeNull();
    expect(parsed.length).toBe(1220);
    const state = reconstructAt({ events: parsed, position: 300.25 });
    expect(state.heldNotes.length).toBeGreaterThan(0);
    expect(state.position).toBe(300.25);
  });
});
