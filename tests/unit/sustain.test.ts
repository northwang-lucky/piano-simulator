import { describe, expect, it } from "vitest";
import {
  beatSecondsAt,
  computeEffectiveSustain,
  computeScorePedalTimeline,
  isScorePedalDownAt,
  SustainMode,
} from "../../src/core/index.ts";

describe("延音模式与曲谱延音", () => {
  it("手动踏板与任一模式叠加，手动操作不关闭模式", () => {
    expect(computeEffectiveSustain({ manualPedal: false, mode: SustainMode.Off, scorePedal: false })).toBe(false);
    expect(computeEffectiveSustain({ manualPedal: true, mode: SustainMode.Off, scorePedal: false })).toBe(true);
    expect(computeEffectiveSustain({ manualPedal: false, mode: SustainMode.Sustained, scorePedal: false })).toBe(true);
    expect(computeEffectiveSustain({ manualPedal: false, mode: SustainMode.Score, scorePedal: true })).toBe(true);
    expect(computeEffectiveSustain({ manualPedal: false, mode: SustainMode.Score, scorePedal: false })).toBe(false);
  });

  it("相邻目标间隙达到一拍时释放踏板，速度变化按对应拍长换算", () => {
    const notes = [
      { start: 0, end: 0.5 },
      { start: 0.75, end: 1.25 }, // 间隔 0.25s < 0.5s（120 BPM 一拍）
      { start: 2.25, end: 2.75 }, // 间隔 1.0s >= 1.0s（60 BPM 一拍）
    ];
    const segments = computeScorePedalTimeline(notes, [{ time: 0, bpm: 120 }, { time: 1.25, bpm: 60 }], 1.5);
    expect(segments).toHaveLength(2);
    expect(segments[0]).toEqual({ down: 0, up: 1.25 });
    expect(segments[1]).toEqual({ down: 2.25, up: 4.25 });
    expect(isScorePedalDownAt(segments, 1)).toBe(true);
    expect(isScorePedalDownAt(segments, 1.5)).toBe(false);
    expect(beatSecondsAt([{ time: 0, bpm: 120 }, { time: 1.25, bpm: 60 }], 1.5)).toBe(1);
  });
});
