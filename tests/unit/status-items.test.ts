import { describe, expect, it } from "vitest";
import { buildStatusItems } from "../../src/ui/model/main-stage-view.ts";
import type { AssistIndicators } from "../../src/app/index.ts";

const OFF_INDICATORS: AssistIndicators = {
  manualPedal: false,
  autoTranspose: false,
  sustainModeActive: false,
  autoBlackKey: false,
  autoOutOfScope: false,
  effectiveSustain: false,
};

function indicators(overrides: Partial<AssistIndicators> = {}): AssistIndicators {
  return { ...OFF_INDICATORS, ...overrides };
}

describe("底部两灯状态栏", () => {
  it("普通态只返回手动踏板与延音保持两项，标签、提示与亮灭正确", () => {
    const pedalOn = buildStatusItems({
      inReplay: false,
      replayPedalDown: false,
      indicators: indicators({ manualPedal: true, sustainModeActive: true, autoTranspose: true, effectiveSustain: false }),
    });
    expect(pedalOn).toEqual([
      { key: "manualPedal", label: "手动踏板 已踩下", hint: "空格", on: true },
      { key: "sustainHold", label: "延音未保持", on: false },
    ]);

    const sustainOn = buildStatusItems({
      inReplay: false,
      replayPedalDown: false,
      indicators: indicators({ effectiveSustain: true, sustainModeActive: true }),
    });
    expect(sustainOn).toEqual([
      { key: "manualPedal", label: "手动踏板 未踩下", hint: "空格", on: false },
      { key: "sustainHold", label: "延音保持中", on: true },
    ]);
  });

  it("回放态只返回两项，第一项提示改为录音且状态取回放踏板", () => {
    const on = buildStatusItems({
      inReplay: true,
      replayPedalDown: true,
      indicators: indicators({ manualPedal: false, effectiveSustain: false }),
    });
    expect(on).toEqual([
      { key: "manualPedal", label: "手动踏板 已踩下", hint: "录音", on: true },
      { key: "sustainHold", label: "延音保持中", on: true },
    ]);

    const off = buildStatusItems({
      inReplay: true,
      replayPedalDown: false,
      indicators: indicators({ manualPedal: true, effectiveSustain: true }),
    });
    expect(off).toEqual([
      { key: "manualPedal", label: "手动踏板 未踩下", hint: "录音", on: false },
      { key: "sustainHold", label: "延音未保持", on: false },
    ]);
  });
});
