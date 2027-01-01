import { describe, expect, it } from "vitest";
import { DEFAULT_ASSIST_CONFIG, resolveManualVelocity, buildTargetGroups } from "../../src/app/index.ts";
import { Hand } from "../../src/core/index.ts";
import type { TimedScoreNote } from "../../src/app/index.ts";

const timedNotes: readonly TimedScoreNote[] = [
  { id: 1, pitch: 60, hand: Hand.Right, start: 0, end: 1, velocity: 42 },
  { id: 2, pitch: 60, hand: Hand.Right, start: 0.5, end: 1.5, velocity: 66 },
  { id: 3, pitch: 64, hand: Hand.Right, start: 0, end: 2, velocity: 99 },
];

describe("辅助配置与自动按键力度", () => {
  it("autoKeyVelocity 默认关闭", () => {
    expect(DEFAULT_ASSIST_CONFIG.autoKeyVelocity).toBe(false);
  });

  it("开关关闭时直接返回输入层力度，不读取曲谱", () => {
    const groups = buildTargetGroups(timedNotes);
    expect(resolveManualVelocity({
      enabled: false,
      pitch: 60,
      fallbackVelocity: 115,
      currentGroup: groups[0] ?? null,
      timedNotes,
      position: 0,
    })).toBe(115);
  });

  it("第 1 级优先取当前组同音第一条 velocity，覆盖第 2 级", () => {
    const groups = buildTargetGroups([
      { id: 1, pitch: 60, hand: Hand.Right, start: 0, end: 1, velocity: 45 },
      { id: 2, pitch: 60, hand: Hand.Right, start: 0, end: 1, velocity: 110 },
    ]);
    expect(resolveManualVelocity({
      enabled: true,
      pitch: 60,
      fallbackVelocity: 80,
      currentGroup: groups[0] ?? null,
      timedNotes,
      position: 0.75,
    })).toBe(45);
  });

  it("第 2 级按当前曲谱时间窗筛同音并取 start 最大者，容差 1e-4", () => {
    const params = {
      enabled: true,
      pitch: 60,
      fallbackVelocity: 50,
      currentGroup: null,
      timedNotes,
    };
    expect(resolveManualVelocity({ ...params, position: 0.25 })).toBe(42);
    expect(resolveManualVelocity({ ...params, position: 0.75 })).toBe(66);
    expect(resolveManualVelocity({ ...params, position: 0.5 - 5e-5 })).toBe(66);
    expect(resolveManualVelocity({ ...params, position: 0.5 - 2e-4 })).toBe(42);
    expect(resolveManualVelocity({ ...params, position: 0, pitch: 64 })).toBe(99);
  });

  it("前两级都没命中或没有曲谱数据时返回 80 兜底", () => {
    expect(resolveManualVelocity({
      enabled: true,
      pitch: 72,
      fallbackVelocity: 50,
      currentGroup: null,
      timedNotes: [],
      position: 0,
    })).toBe(80);
    expect(resolveManualVelocity({
      enabled: true,
      pitch: 72,
      fallbackVelocity: 115,
      currentGroup: buildTargetGroups(timedNotes)[0] ?? null,
      timedNotes,
      position: 0.5,
    })).toBe(80);
  });
});
