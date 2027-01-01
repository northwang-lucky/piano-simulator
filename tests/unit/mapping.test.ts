import { describe, expect, it } from "vitest";
import {
  bindCustomCode,
  computeAutoAlignOffset,
  createDefaultSavedMapping,
  getEffectiveWindow,
  Hand,
  MappingConflictReason,
  manualOctaveStep,
  planTargetAssignment,
  resolveCodeToHandPitch,
  resolveCodeToPitch,
  resolvePitchToCode,
  restoreDefaultMapping,
  RESERVED_CODES,
  type RuntimeAlignment,
  type TargetNote,
} from "../../src/core/index.ts";

const NO_ALIGNMENT: RuntimeAlignment = { left: 0, right: 0 };

function target(id: number, pitch: number, hand: Hand, overrides: Partial<TargetNote> = {}): TargetNote {
  return { id, pitch, hand, start: 0, end: 0.5, velocity: 80, ...overrides };
}

describe("双手有效映射", () => {
  it("默认左手 C3–B3、右手 C4–B4，保留键不参与音符映射", () => {
    const mapping = createDefaultSavedMapping();
    expect(resolveCodeToPitch(mapping, Hand.Left, "KeyZ")).toBe(48);
    expect(resolveCodeToPitch(mapping, Hand.Left, "KeyM")).toBe(59);
    expect(resolveCodeToPitch(mapping, Hand.Right, "KeyY")).toBe(60);
    expect(resolveCodeToPitch(mapping, Hand.Right, "BracketRight")).toBe(71);
    for (const code of RESERVED_CODES) {
      expect(resolveCodeToHandPitch(mapping, code)).toBeNull();
    }
  });

  it("左右手手动八度偏移互不影响，且都在 88 键范围内", () => {
    const mapping = createDefaultSavedMapping();
    const leftUp = manualOctaveStep(mapping, Hand.Left, 1);
    expect(resolveCodeToPitch(leftUp, Hand.Left, "KeyZ")).toBe(60);
    expect(resolveCodeToPitch(leftUp, Hand.Right, "KeyY")).toBe(60);
    expect(leftUp.manualOctaveOffset[Hand.Right]).toBe(0);
    const rightDown = manualOctaveStep(leftUp, Hand.Right, -1);
    expect(resolveCodeToPitch(rightDown, Hand.Right, "KeyY")).toBe(48);
  });

  it("自定义映射改绑与恢复默认", () => {
    const mapping = createDefaultSavedMapping();
    const [reservedErr] = bindCustomCode({ mapping, hand: Hand.Left, code: "KeyQ", pitch: 48 });
    expect(reservedErr).toBe(MappingConflictReason.ReservedCode);
    const [conflictErr] = bindCustomCode({ mapping, hand: Hand.Left, code: "KeyY", pitch: 50 });
    expect(conflictErr).toBeNull();
    const rebound = bindCustomCode({ mapping, hand: Hand.Left, code: "KeyY", pitch: 50 })[1];
    expect(resolveCodeToHandPitch(rebound, "KeyY")).toEqual({ hand: Hand.Left, pitch: 50 });
    expect(resolvePitchToCode(rebound, Hand.Right, 60, 0)).toBeNull();
    expect(restoreDefaultMapping()).toEqual(createDefaultSavedMapping());
  });

  it("自动升降调保证提示音高与实际音高一致，且左右手独立", () => {
    const mapping = createDefaultSavedMapping();
    const rightAlign = computeAutoAlignOffset([72], Hand.Right, mapping);
    expect(resolvePitchToCode(mapping, Hand.Right, 72, rightAlign)).toBe("KeyY");
    const leftAlign = computeAutoAlignOffset([48], Hand.Left, mapping);
    expect(resolvePitchToCode(mapping, Hand.Left, 48, leftAlign)).toBe("KeyZ");
    expect(getEffectiveWindow(mapping, Hand.Left, leftAlign).windowStart).toBe(48);
    expect(getEffectiveWindow(mapping, Hand.Right, rightAlign).windowStart).toBe(72);
    expect(mapping).toEqual(createDefaultSavedMapping());
  });

  it("重叠音区按左手优先解析按键", () => {
    const mapping = createDefaultSavedMapping();
    const leftUp = manualOctaveStep(mapping, Hand.Left, 1);
    expect(resolveCodeToHandPitch(leftUp, "KeyZ")).toEqual({ hand: Hand.Left, pitch: 60 });
  });
});

describe("绝对自定义映射", () => {
  it("非默认键可映射到任意合法钢琴键，包括窗口外的 C2 与 C8", () => {
    const base = createDefaultSavedMapping();
    const [errA, withC2] = bindCustomCode({ mapping: base, hand: Hand.Left, code: "KeyA", pitch: 36 });
    expect(errA).toBeNull();
    const [errT, withBoth] = bindCustomCode({ mapping: withC2, hand: Hand.Right, code: "KeyT", pitch: 108 });
    expect(errT).toBeNull();

    expect(resolveCodeToHandPitch(withBoth, "KeyA")).toEqual({ hand: Hand.Left, pitch: 36 });
    expect(resolveCodeToHandPitch(withBoth, "KeyT")).toEqual({ hand: Hand.Right, pitch: 108 });
    expect(resolveCodeToPitch(withBoth, Hand.Left, "KeyA", 24)).toBe(36);
    expect(resolveCodeToPitch(withBoth, Hand.Right, "KeyT", -24)).toBe(108);
    expect(resolvePitchToCode(withBoth, Hand.Left, 36, 24)).toBe("KeyA");
    expect(resolvePitchToCode(withBoth, Hand.Right, 108, 0)).toBe("KeyT");
    expect(withBoth.customBindings).toHaveLength(2);
  });

  it("保留键、空值、非法按键码与越界音高均被拒绝", () => {
    const mapping = createDefaultSavedMapping();
    for (const code of RESERVED_CODES) {
      expect(bindCustomCode({ mapping, hand: Hand.Left, code, pitch: 48 })[0])
        .toBe(MappingConflictReason.ReservedCode);
    }
    expect(bindCustomCode({ mapping, hand: Hand.Left, code: "", pitch: 48 })[0])
      .toBe(MappingConflictReason.InvalidCode);
    expect(bindCustomCode({ mapping, hand: Hand.Left, code: "NotACode", pitch: 48 })[0])
      .toBe(MappingConflictReason.InvalidCode);
    expect(bindCustomCode({ mapping, hand: Hand.Left, code: "KeyA", pitch: 20 })[0])
      .toBe(MappingConflictReason.PitchOutOfRange);
    expect(bindCustomCode({ mapping, hand: Hand.Left, code: "KeyA", pitch: 109 })[0])
      .toBe(MappingConflictReason.PitchOutOfRange);
  });

  it("自定义映射不影响默认键位与自动升降调，也不会被自动对齐改写", () => {
    const base = createDefaultSavedMapping();
    const [, withCustom] = bindCustomCode({ mapping: base, hand: Hand.Left, code: "KeyA", pitch: 36 });
    expect(resolveCodeToPitch(withCustom, Hand.Left, "KeyZ")).toBe(48);
    expect(resolveCodeToPitch(withCustom, Hand.Right, "KeyY")).toBe(60);

    const rightAlign = computeAutoAlignOffset([72], Hand.Right, withCustom);
    expect(rightAlign).toBe(computeAutoAlignOffset([72], Hand.Right, base));
    expect(resolvePitchToCode(withCustom, Hand.Right, 72, rightAlign)).toBe("KeyY");
    expect(withCustom.customBindings).toEqual([{ code: "KeyA", pitch: 36, hand: Hand.Left }]);

    const shifted = manualOctaveStep(withCustom, Hand.Left, 1);
    expect(resolveCodeToPitch(shifted, Hand.Left, "KeyA")).toBe(36);
    expect(resolveCodeToPitch(shifted, Hand.Left, "KeyZ")).toBe(60);
  });

  it("恢复默认清空自定义项并还原被占用的默认键", () => {
    const base = createDefaultSavedMapping();
    const [, withCustom] = bindCustomCode({ mapping: base, hand: Hand.Right, code: "KeyY", pitch: 108 });
    const restored = restoreDefaultMapping();
    expect(restored.customBindings).toHaveLength(0);
    expect(resolveCodeToHandPitch(restored, "KeyY")).toEqual({ hand: Hand.Right, pitch: 60 });
    expect(resolveCodeToHandPitch(restored, "KeyA")).toBeNull();
  });
});

describe("超范围目标分配", () => {
  it("另一只手空闲键补位，不抢占原有目标且音高不变", () => {
    const mapping = createDefaultSavedMapping();
    // 右手目标 C4、D4 占满低两键，另给右手分配 C6（超出右手窗口 C4–B4）
    const targets = [
      target(1, 60, Hand.Right),
      target(2, 62, Hand.Right),
      target(3, 84, Hand.Right),
    ];
    const result = planTargetAssignment({ targets, mapping, alignment: NO_ALIGNMENT, autoReplaceEnabled: false });
    expect(result.userKeys).toHaveLength(3);
    const compensated = result.userKeys.find((key) => key.noteId === 3);
    expect(compensated?.compensated).toBe(true);
    expect(compensated?.pitch).toBe(84);
    expect(compensated?.hand).toBe(Hand.Left);
    expect(result.autoPlayNotes).toHaveLength(0);
    expect(new Set(result.userKeys.map((k) => k.code)).size).toBe(3);
  });

  it("另一只手满载时自动发声兜底，不暂停且事件不丢", () => {
    const mapping = createDefaultSavedMapping();
    const targets = [
      target(1, 60, Hand.Right),
      ...Array.from({ length: 12 }, (_, i) => target(2 + i, 48 + i, Hand.Left)),
      target(14, 84, Hand.Right),
    ];
    const result = planTargetAssignment({ targets, mapping, alignment: NO_ALIGNMENT, autoReplaceEnabled: false });
    expect(result.autoPlayNotes.map((n) => n.noteId)).toEqual([14]);
    expect(result.autoPlayNotes[0]?.reason).toBe("fallback");
    expect(result.autoPlayNotes[0]?.pitch).toBe(84);
    expect(result.userKeys).toHaveLength(13);
  });

  it("开关开启直接自动代弹，关闭走补位", () => {
    const mapping = createDefaultSavedMapping();
    const targets = [target(1, 60, Hand.Right), target(2, 84, Hand.Right)];
    const on = planTargetAssignment({ targets, mapping, alignment: NO_ALIGNMENT, autoReplaceEnabled: true });
    expect(on.userKeys.map((k) => k.noteId)).toEqual([1]);
    expect(on.autoPlayNotes.map((n) => n.noteId)).toEqual([2]);
    expect(on.autoPlayNotes[0]?.reason).toBe("autoReplace");
    const off = planTargetAssignment({ targets, mapping, alignment: NO_ALIGNMENT, autoReplaceEnabled: false });
    expect(off.autoPlayNotes).toHaveLength(0);
    expect(off.userKeys.find((k) => k.noteId === 2)?.compensated).toBe(true);
  });

  it("自动黑键认领的目标不再进入补位或代弹", () => {
    const mapping = createDefaultSavedMapping();
    const targets = [target(1, 61, Hand.Right), target(2, 84, Hand.Right)];
    const result = planTargetAssignment({
      targets,
      mapping,
      alignment: NO_ALIGNMENT,
      claimedNoteIds: new Set([1]),
      autoReplaceEnabled: true,
    });
    expect(result.autoPlayNotes.map((n) => n.noteId)).toEqual([2]);
    expect(result.userKeys.map((k) => k.noteId)).toEqual([]);
  });

  it("窗口对齐不得挤掉另一只手原本的目标音", () => {
    const mapping = createDefaultSavedMapping();
    // 左手原本覆盖 C3–B3，右手目标是 C6（对齐后 C6–B6 会挤掉左手原目标 C3）
    const targets = [target(1, 48, Hand.Left), target(2, 84, Hand.Right)];
    const result = planTargetAssignment({ targets, mapping, alignment: NO_ALIGNMENT, autoReplaceEnabled: false });
    expect(result.userKeys.find((k) => k.noteId === 1)).toMatchObject({ hand: Hand.Left, compensated: false });
    expect(result.autoPlayNotes.map((n) => n.noteId)).toContain(2);
  });
});
