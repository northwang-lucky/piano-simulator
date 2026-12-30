import { describe, expect, it } from "vitest";
import {
  createReplayClock,
  isReplayFinished,
  pauseReplayClock,
  replayPosition,
  resumeReplayClock,
  seekReplayClock,
  startReplayClock,
  stopReplayClock,
} from "../../src/app/replay/replay-clock.ts";
import { restoreReplayState, scheduleReplayWindow } from "../../src/audio/replay-scheduler.ts";
import { EventType, type RecordEvent } from "../../src/core/index.ts";

const events: RecordEvent[] = [
  { time: 0, type: EventType.PedalDown },
  { time: 0, type: EventType.NoteOn, pitch: 60, velocity: 80, noteId: 1 },
  { time: 0.5, type: EventType.NoteOff, pitch: 60, velocity: 0, noteId: 1 },
  { time: 1, type: EventType.PedalUp },
  { time: 1.5, type: EventType.NoteOn, pitch: 64, velocity: 90, noteId: 2 },
  { time: 2, type: EventType.NoteOff, pitch: 64, velocity: 0, noteId: 2 },
];

describe("回放时钟", () => {
  it("播放位置由锚点与音频时钟计算，暂停固定、续播继续、停止归零", () => {
    let clock = createReplayClock(3.5);
    clock = startReplayClock(clock, 10);
    expect(replayPosition(clock, 11.25)).toBeCloseTo(1.25);
    clock = pauseReplayClock(clock, 11.25);
    expect(replayPosition(clock, 20)).toBeCloseTo(1.25);
    clock = resumeReplayClock(clock, 20);
    expect(replayPosition(clock, 21)).toBeCloseTo(2.25);
    clock = seekReplayClock(clock, 0.5, 21);
    expect(replayPosition(clock, 21)).toBeCloseTo(0.5);
    expect(isReplayFinished(clock, 30)).toBe(true);
    expect(replayPosition(clock, 30)).toBe(3.5);
    expect(stopReplayClock(clock).anchorPosition).toBe(0);
  });
});

describe("回放状态重建与调度", () => {
  it("restoreReplayState 恢复按住音、延音音、样本内偏移与踏板", () => {
    const calls: string[] = [];
    const fakeEngine = {
      releaseAll: (when: number) => calls.push(`releaseAll:${when}`),
      setPedal: (down: boolean, when: number) => calls.push(`pedal:${down}:${when}`),
      noteOn: (params: { pitch: number; noteId: number; sampleOffset?: number }) => {
        calls.push(`noteOn:${params.pitch}:${params.noteId}:${params.sampleOffset}`);
        return { pitch: params.pitch, stage: "held" };
      },
      applyDecay: (voice: unknown, when: number, remaining: number) => {
        calls.push(`decay:${when}:${remaining.toFixed(2)}`);
      },
    };
    restoreReplayState({ events, position: 0.8, engine: fakeEngine as never, when: 5 });
    expect(calls).toContain("releaseAll:5");
    expect(calls).toContain("pedal:true:5");
    expect(calls.some((c) => c.startsWith("noteOn:60:1:0.8"))).toBe(true);
    expect(calls.some((c) => c.startsWith("decay:5:"))).toBe(true);
  });

  it("前瞻窗口按固定同刻顺序调度事件", () => {
    const order: string[] = [];
    const fakeEngine = {
      setPedal: (down: boolean, when: number) => order.push(`pedal:${down}:${when}`),
      noteOn: (p: { pitch: number; when: number }) => order.push(`on:${p.pitch}:${p.when}`),
      noteOff: (p: { pitch: number; when: number }) => order.push(`off:${p.pitch}:${p.when}`),
    };
    scheduleReplayWindow({ events, fromPosition: 0, toPosition: 0.5, engine: fakeEngine as never, when: 10 });
    expect(order).toEqual(["pedal:true:10", "on:60:10", "off:60:10.5"]);
  });
});
