import { describe, expect, it } from "vitest";
import {
  beatSecondsAt,
  buildBeatTimes,
  computeEffectiveSustain,
  computeScorePedalTimeline,
  isScorePedalDownAt,
  PEDAL_LIFT_GAP_SEC,
  PEDAL_MAX_HOLD_BEATS,
  SustainMode,
} from "../../src/core/index.ts";

describe("延音模式与曲谱延音方案 B", () => {
  it("手动踏板与任一模式叠加，手动操作不关闭模式", () => {
    expect(computeEffectiveSustain({ manualPedal: false, mode: SustainMode.Off, scorePedal: false })).toBe(false);
    expect(computeEffectiveSustain({ manualPedal: true, mode: SustainMode.Off, scorePedal: false })).toBe(true);
    expect(computeEffectiveSustain({ manualPedal: false, mode: SustainMode.Sustained, scorePedal: false })).toBe(true);
    expect(computeEffectiveSustain({ manualPedal: false, mode: SustainMode.Score, scorePedal: true })).toBe(true);
    expect(computeEffectiveSustain({ manualPedal: false, mode: SustainMode.Score, scorePedal: false })).toBe(false);
  });

  it("按最低起音变化分段，空拍断开，速度变化按对应拍长换算", () => {
    const notes = [
      { start: 0, end: 0.5, pitch: 60 },
      { start: 0.75, end: 1.25, pitch: 64 },
      { start: 2.25, end: 2.75, pitch: 60 },
    ];
    const tempoMap = [{ time: 0, bpm: 120 }, { time: 1.25, bpm: 60 }];
    const segments = computeScorePedalTimeline(notes, tempoMap, 1.5);
    expect(segments).toEqual([
      { down: 0, up: 0.35 },
      { down: 0.5, up: 1.6 },
      { down: 1.75, up: 4.25 },
    ]);
    expect(isScorePedalDownAt(segments, 0.25)).toBe(true);
    expect(isScorePedalDownAt(segments, 0.4)).toBe(false);
    expect(isScorePedalDownAt(segments, 1)).toBe(true);
    expect(isScorePedalDownAt(segments, 1.7)).toBe(false);
    expect(isScorePedalDownAt(segments, 2.5)).toBe(true);
    expect(beatSecondsAt(tempoMap, 1.5)).toBe(1);
  });

  it("密集无静音音符仍产生大量分段与明确松开窗口，不同于持续延音", () => {
    const notes = Array.from({ length: 16 }, (_, index) => ({
      start: index * 0.5,
      end: (index + 1) * 0.5,
      pitch: index % 2 === 0 ? 48 : 72,
    }));
    const segments = computeScorePedalTimeline(notes, [{ time: 0, bpm: 120 }], 1.5);
    expect(segments.length).toBe(16);
    expect(segments.every((segment) => segment.up > segment.down)).toBe(true);
    for (let index = 0; index < 15; index += 1) {
      const current = segments[index];
      const next = segments[index + 1];
      if (current === undefined || next === undefined) {
        continue;
      }
      expect(next.down - current.up).toBeCloseTo(PEDAL_LIFT_GAP_SEC);
      expect(isScorePedalDownAt(segments, current.up + PEDAL_LIFT_GAP_SEC / 2)).toBe(false);
      expect(isScorePedalDownAt(segments, current.down + 0.1)).toBe(true);
    }
    expect(segments.at(-1)?.up).toBeCloseTo(8 + 1.5);
  });

  it("快拍下实际提前量按拍间隔折半约束，保证每段 up > down", () => {
    const notes = [
      { start: 0, end: 0.125, pitch: 48 },
      { start: 0.125, end: 0.25, pitch: 72 },
      { start: 0.25, end: 0.375, pitch: 48 },
    ];
    const segments = computeScorePedalTimeline(notes, [{ time: 0, bpm: 480 }], 1.5);
    expect(segments).toEqual([
      { down: 0, up: 0.0625 },
      { down: 0.125, up: 0.1875 },
      { down: 0.25, up: 1.875 },
    ]);
    expect(segments.every((segment) => segment.up > segment.down)).toBe(true);
  });

  it("变速逐拍积分保持真实拍点，变速跨拍不错位", () => {
    const tempoMap = [{ time: 0, bpm: 120 }, { time: 1.25, bpm: 60 }];
    expect(buildBeatTimes(tempoMap, 3)).toEqual([0, 0.5, 1, 1.75, 2.75]);
    const notes = [
      { start: 0, end: 0.5, pitch: 48 },
      { start: 0.5, end: 1, pitch: 48 },
      { start: 1, end: 1.25, pitch: 72 },
      { start: 1.25, end: 1.75, pitch: 48 },
      { start: 1.75, end: 2, pitch: 60 },
    ];
    const segments = computeScorePedalTimeline(notes, tempoMap, 1.5);
    expect(segments.slice(0, 3)).toEqual([
      { down: 0, up: 0.85 },
      { down: 1, up: 1.6 },
      { down: 1.75, up: 3.5 },
    ]);
  });

  it("同低音连续拍合并，最多连续保持 PEDAL_MAX_HOLD_BEATS 拍", () => {
    const notes = Array.from({ length: 5 }, (_, index) => ({
      start: index * 0.5,
      end: (index + 1) * 0.5,
      pitch: 48,
    }));
    const segments = computeScorePedalTimeline(notes, [{ time: 0, bpm: 120 }], 1.5);
    expect(PEDAL_MAX_HOLD_BEATS).toBe(2);
    expect(segments).toEqual([
      { down: 0, up: 0.85 },
      { down: 1, up: 1.85 },
      { down: 2, up: 4 },
    ]);
  });

  it("空拍断开并跳过 up <= down 的空段", () => {
    const sparse = [
      { start: 0, end: 0.5, pitch: 48 },
      { start: 1.5, end: 2, pitch: 48 },
    ];
    expect(computeScorePedalTimeline(sparse, [{ time: 0, bpm: 120 }], 1.5))
      .toEqual([{ down: 0, up: 1.35 }, { down: 1.5, up: 3.5 }]);

    const midBeat = [
      { start: 0.9, end: 1, pitch: 48 },
      { start: 1, end: 1.5, pitch: 72 },
    ];
    const segments = computeScorePedalTimeline(midBeat, [{ time: 0, bpm: 120 }], 1.5);
    expect(segments.every((segment) => segment.up > segment.down)).toBe(true);
    expect(segments).toEqual([{ down: 0.5, up: 0.85 }, { down: 1, up: 3 }]);
  });

  it("拍中起音的新段 down 仍在拍点，且每段 up > down", () => {
    const notes = [
      { start: 0.2, end: 0.5, pitch: 48 },
      { start: 0.7, end: 1, pitch: 72 },
    ];
    const segments = computeScorePedalTimeline(notes, [{ time: 0, bpm: 120 }], 1.5);
    expect(segments).toEqual([
      { down: 0, up: 0.35 },
      { down: 0.5, up: 2.5 },
    ]);
    expect(segments.every((segment) => segment.up > segment.down)).toBe(true);
    expect(isScorePedalDownAt(segments, 0.1)).toBe(true);
    expect(isScorePedalDownAt(segments, 0.6)).toBe(true);
  });
});
