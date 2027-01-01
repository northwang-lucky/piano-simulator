import { describe, expect, it } from "vitest";
import {
  AutoNoteClock,
  AutoNoteReason,
  FollowMode,
  advanceScoreClock,
  applyScoreInput,
  buildAutoPerformanceActions,
  buildTargetGroups,
  createScoreSession,
  isWaitDrivenMode,
  planAssistedTargets,
  scheduleAutoNotes,
  startScoreSession,
  usesScoreClock,
  type AssistContext,
} from "../../src/app/index.ts";
import { createDefaultSavedMapping, Hand, manualOctaveStep } from "../../src/core/index.ts";
import type { TimedScoreNote } from "../../src/app/index.ts";

const notes: readonly TimedScoreNote[] = [
  { id: 1, pitch: 61, hand: Hand.Right, start: 0, end: 0.4, velocity: 55 },
  { id: 2, pitch: 108, hand: Hand.Right, start: 0, end: 0.9, velocity: 111 },
  { id: 3, pitch: 21, hand: Hand.Left, start: 1, end: 1.3, velocity: 33 },
];

function context(overrides: Partial<AssistContext> = {}): AssistContext {
  return {
    config: {
      autoTranspose: true,
      sustainMode: "off" as AssistContext["config"]["sustainMode"],
      autoBlackKey: true,
      autoOutOfScope: true,
      autoKeyVelocity: false,
    },
    mapping: createDefaultSavedMapping(),
    followMode: FollowMode.Auto,
    scoreLoaded: true,
    replayActive: false,
    ...overrides,
  };
}

describe("自动演奏优先认领与力度保留", () => {
  it("buildTargetGroups 保留逐音 velocity，自动动作读取逐音 start、end、velocity", () => {
    const groups = buildTargetGroups(notes);
    expect(groups[0]?.notes.map((n) => [n.id, n.velocity])).toEqual([[1, 55], [2, 111]]);
    expect(groups[1]?.notes[0]?.velocity).toBe(33);

    const actions = buildAutoPerformanceActions(notes);
    expect(actions.map((a) => [a.noteId, a.start, a.end, a.velocity, a.reason])).toEqual([
      [1, 0, 0.4, 80, AutoNoteReason.AutoPerformance],
      [2, 0, 0.9, 111, AutoNoteReason.AutoPerformance],
      [3, 1, 1.3, 80, AutoNoteReason.AutoPerformance],
    ]);
    expect(actions.every((a) => a.clock === AutoNoteClock.Score)).toBe(true);

    const scheduled = scheduleAutoNotes({ autoNotes: actions, sessionRunId: 7, audioNow: 10, scoreNow: 0 });
    expect(scheduled.scheduled.map((s) => [s.startAt, s.endAt, s.velocity, s.sessionRunId])).toEqual([
      [10, 10.4, 80, 7],
      [10, 10.9, 111, 7],
      [11, 11.3, 80, 7],
    ]);
  });

  it("自动演奏优先认领全部目标，不受映射与 12 键范围限制，不与自动黑键/代弹重复", () => {
    const mapping = manualOctaveStep(manualOctaveStep(createDefaultSavedMapping(), Hand.Right, -1), Hand.Right, -1);
    const plan = planAssistedTargets(notes, context({ mapping }));
    expect(usesScoreClock(FollowMode.Auto)).toBe(true);
    expect(isWaitDrivenMode(FollowMode.Auto)).toBe(false);
    expect(plan.autoNotes).toHaveLength(3);
    expect(plan.autoNotes.map((a) => a.reason)).toEqual([
      AutoNoteReason.AutoPerformance,
      AutoNoteReason.AutoPerformance,
      AutoNoteReason.AutoPerformance,
    ]);
    expect(plan.autoNotes.map((a) => a.pitch)).toEqual([61, 108, 21]);
    expect(plan.autoNotes.map((a) => a.velocity)).toEqual([80, 111, 80]);
    expect(plan.autoNotes.every((a) => a.velocity >= 80)).toBe(true);
    expect(plan.userKeys).toEqual([]);
    expect(plan.requiredNoteIds).toEqual([]);
    expect(plan.alignment.right).toBeGreaterThan(0);

    const targetById = new Map(notes.map((n) => [n.id, n]));
    for (const action of plan.autoNotes) {
      const target = targetById.get(action.noteId);
      expect(action.start).toBe(target?.start);
      expect(action.end).toBe(target?.end);
      expect(action.velocity).toBe(Math.max(target?.velocity ?? 0, 80));
    }
  });

  it("等待与区间自动音符走音频时钟，自动演奏走曲谱时钟", () => {
    const targets = notes.map((n) => ({
      id: n.id, pitch: n.pitch, hand: n.hand, start: n.start, end: n.end, velocity: n.velocity,
    }));
    const auto = planAssistedTargets(targets, context({ followMode: FollowMode.Auto }));
    const range = planAssistedTargets(targets, context({ followMode: FollowMode.Range }));
    expect(auto.autoNotes[0]?.clock).toBe(AutoNoteClock.Score);
    expect(range.autoNotes[0]?.clock).toBe(AutoNoteClock.Audio);
    expect(range.autoNotes[0]?.reason).toBe(AutoNoteReason.AutoBlackKey);
  });

  it("自动演奏按曲谱时钟推进，用户加花不改变曲谱进度", () => {
    const groups = buildTargetGroups(notes);
    let session = startScoreSession(createScoreSession(groups, FollowMode.Auto));
    expect(applyScoreInput(session, groups, [60]).advanced).toBe(false);
    session = advanceScoreClock(session, groups, 1.1);
    expect(session.targetIndex).toBe(1);
    expect(session.position).toBeCloseTo(1.1);
  });
});
