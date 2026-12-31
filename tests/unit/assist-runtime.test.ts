import { describe, expect, it } from "vitest";
import {
  AssistAudioScheduler,
  AUTO_NOTE_ID_OFFSET,
  EventRecorder,
} from "../../src/audio/index.ts";
import {
  applyScoreInput,
  buildTargetGroups,
  commitScoreAdvance,
  createScoreSession,
  DEFAULT_ASSIST_CONFIG,
  FollowMode,
  getAssistIndicators,
  planAssistedTargets,
  resolveEffectiveSustain,
  scheduleAutoNotes,
  startScoreSession,
  type AssistContext,
} from "../../src/app/index.ts";
import {
  computeScorePedalTimeline,
  createDefaultSavedMapping,
  EventType,
  Hand,
  isScorePedalDownAt,
  manualOctaveStep,
  SustainMode,
  type TargetNote,
} from "../../src/core/index.ts";

function note(id: number, pitch: number, hand: Hand, start = 0, end = 0.5): TargetNote {
  return { id, pitch, hand, start, end, velocity: 80 };
}

function context(overrides: Partial<AssistContext> = {}): AssistContext {
  return {
    config: DEFAULT_ASSIST_CONFIG,
    mapping: createDefaultSavedMapping(),
    followMode: FollowMode.Free,
    scoreLoaded: true,
    replayActive: false,
    ...overrides,
  };
}

describe("辅助功能组合规则与去重", () => {
  it("自动黑键优先认领，剩余超范围音再补位或代弹，同一目标只出现一次", () => {
    const targets = [
      note(1, 61, Hand.Right), // C#4 黑键
      note(2, 84, Hand.Right), // C6 超范围
    ];
    const ctx = context({
      config: { ...DEFAULT_ASSIST_CONFIG, autoBlackKey: true, autoOutOfScope: false },
    });
    const plan = planAssistedTargets(targets, ctx);
    expect(plan.autoNotes.map((a) => [a.noteId, a.reason])).toEqual([[1, "autoBlackKey"]]);
    expect(plan.userKeys).toHaveLength(1);
    expect(plan.userKeys[0]?.noteId).toBe(2);
    expect(plan.userKeys[0]?.pitch).toBe(84);
    expect(plan.userKeys[0]?.compensated).toBe(true);
    const allIds = [...plan.userKeys.map((k) => k.noteId), ...plan.autoNotes.map((a) => a.noteId)];
    expect(new Set(allIds).size).toBe(2);
  });

  it("开关开启后代弹不补位，关闭时补位；全部超出时等待按最后释放点推进", () => {
    const targets = [note(1, 84, Hand.Right), note(2, 88, Hand.Right)];
    const off = planAssistedTargets(targets, context({ followMode: FollowMode.Wait }));
    expect(off.autoNotes).toHaveLength(0);
    expect(off.userKeys).toHaveLength(2);

    const onCtx = context({
      followMode: FollowMode.Wait,
      config: { ...DEFAULT_ASSIST_CONFIG, autoOutOfScope: true },
    });
    const on = planAssistedTargets(targets, onCtx);
    expect(on.userKeys).toHaveLength(0);
    expect(on.autoNotes.map((a) => a.reason)).toEqual(["autoReplace", "autoReplace"]);
    expect(on.requiredNoteIds).toEqual([]);

    const scheduled = scheduleAutoNotes({ autoNotes: on.autoNotes, sessionRunId: 1, audioNow: 10, scoreNow: 0 });
    expect(scheduled.scheduled[0]?.startAt).toBe(10);
    expect(scheduled.scheduled[0]?.endAt).toBe(10.5);
    expect(scheduled.autoAdvanceAt).toBe(10.5);

    const groups = buildTargetGroups(targets);
    const session = startScoreSession(createScoreSession(groups, FollowMode.Wait));
    const result = applyScoreInput(session, groups, [], {
      requiredNoteIds: new Set(on.requiredNoteIds),
      autoCompletedNoteIds: new Set(on.autoNotes.map((a) => a.noteId)),
    });
    expect(result.advanced).toBe(true);
    expect(commitScoreAdvance(session, groups, result).position).toBe(0);
  });

  it("自由跟弹自动黑键按曲谱时钟，等待模式按实际音频时钟", () => {
    const targets = [note(1, 61, Hand.Right, 2, 2.75)];
    const config = { ...DEFAULT_ASSIST_CONFIG, autoBlackKey: true };
    const free = planAssistedTargets(targets, context({ config, followMode: FollowMode.Free }));
    const wait = planAssistedTargets(targets, context({ config, followMode: FollowMode.Wait }));
    expect(free.autoNotes[0]?.clock).toBe("score");
    expect(wait.autoNotes[0]?.clock).toBe("audio");

    const freeScheduled = scheduleAutoNotes({ autoNotes: free.autoNotes, sessionRunId: 2, audioNow: 10, scoreNow: 1 });
    const waitScheduled = scheduleAutoNotes({ autoNotes: wait.autoNotes, sessionRunId: 3, audioNow: 10, scoreNow: 1 });
    expect(freeScheduled.scheduled[0]?.startAt).toBeCloseTo(11);
    expect(freeScheduled.scheduled[0]?.endAt).toBeCloseTo(11.75);
    expect(waitScheduled.scheduled[0]?.startAt).toBe(10);
    expect(waitScheduled.scheduled[0]?.endAt).toBeCloseTo(10.75);
  });
});

describe("自动升降调与边界", () => {
  it("按目标音高对齐有效映射，未加载曲谱与回放不重算，不改写保存映射", () => {
    const mapping = createDefaultSavedMapping();
    const targets = [note(1, 72, Hand.Right)];
    const active = planAssistedTargets(targets, context({
      mapping,
      config: { ...DEFAULT_ASSIST_CONFIG, autoTranspose: true },
    }));
    expect(active.alignment.right).toBe(12);
    expect(mapping).toEqual(createDefaultSavedMapping());

    const noScore = planAssistedTargets(targets, context({
      mapping,
      scoreLoaded: false,
      config: { ...DEFAULT_ASSIST_CONFIG, autoTranspose: true },
    }));
    expect(noScore.alignment.right).toBe(0);

    const replay = planAssistedTargets(targets, context({
      mapping,
      replayActive: true,
      config: { ...DEFAULT_ASSIST_CONFIG, autoTranspose: true },
    }));
    expect(replay.alignment.right).toBe(0);
    expect(replay.autoNotes).toEqual([]);
  });

  it("手动偏移不关闭辅助，下一目标自动对齐再次接管", () => {
    const mapping = createDefaultSavedMapping();
    const manual = manualOctaveStep(mapping, Hand.Right, -1);
    expect(manual.manualOctaveOffset[Hand.Right]).toBe(-12);
    const ctx = context({
      mapping: manual,
      config: { ...DEFAULT_ASSIST_CONFIG, autoTranspose: true },
    });
    const first = planAssistedTargets([note(1, 60, Hand.Right)], ctx);
    expect(first.alignment.right).toBe(12);
    const next = planAssistedTargets([note(2, 84, Hand.Right)], ctx);
    expect(next.alignment.right).toBe(36);
    expect(ctx.config.autoTranspose).toBe(true);
  });
});

describe("曲谱延音与指示灯", () => {
  it("空拍提前松开换踏板，手动叠加且不关闭模式，回放不重算", () => {
    const notes = [
      { start: 0, end: 0.5, pitch: 60 },
      { start: 1.5, end: 2, pitch: 64 },
    ];
    const segments = computeScorePedalTimeline(notes, [{ time: 0, bpm: 120 }], 1.5);
    expect(segments).toEqual([{ down: 0, up: 1.35 }, { down: 1.5, up: 3.5 }]);
    expect(isScorePedalDownAt(segments, 0.25)).toBe(true);
    expect(isScorePedalDownAt(segments, 1.4)).toBe(false);
    expect(isScorePedalDownAt(segments, 1.5)).toBe(true);

    const config = { ...DEFAULT_ASSIST_CONFIG, sustainMode: SustainMode.Score };
    expect(resolveEffectiveSustain({ config, manualPedal: false, scorePedal: false, scoreLoaded: true, replayActive: false })).toBe(false);
    expect(resolveEffectiveSustain({ config, manualPedal: false, scorePedal: true, scoreLoaded: true, replayActive: false })).toBe(true);
    expect(resolveEffectiveSustain({ config, manualPedal: true, scorePedal: false, scoreLoaded: true, replayActive: false })).toBe(true);
    expect(resolveEffectiveSustain({ config, manualPedal: false, scorePedal: true, scoreLoaded: true, replayActive: true })).toBe(false);
  });

  it("六个指示灯反映真实状态", () => {
    const indicators = getAssistIndicators({
      config: { ...DEFAULT_ASSIST_CONFIG, autoTranspose: true, autoBlackKey: true, autoOutOfScope: true, sustainMode: SustainMode.Sustained },
      manualPedal: true,
      scorePedal: false,
      scoreLoaded: true,
      replayActive: false,
    });
    expect(indicators).toEqual({
      manualPedal: true,
      autoTranspose: true,
      sustainModeActive: true,
      autoBlackKey: true,
      autoOutOfScope: true,
      effectiveSustain: true,
    });
  });
});

describe("自动事件按实际音频时钟写入录制", () => {
  it("自动音符与踏板写入录制事件，音高与时钟与调度一致且不与手动音符冲突", () => {
    let clock = 100;
    const recorder = new EventRecorder({ clock: () => clock });
    recorder.start();
    clock = 100.2;
    const manualId = recorder.recordNoteOn(60, 80);

    const engineCalls: string[] = [];
    const fakeEngine = {
      scheduleAutoNote: (p: { pitch: number; noteId: number; startAt: number; endAt: number }) => {
        engineCalls.push(`on:${p.pitch}:${p.noteId}:${p.startAt}`);
        engineCalls.push(`off:${p.pitch}:${p.noteId}:${p.endAt}`);
      },
      cancelScheduledNotes: () => 0,
      setPedal: (down: boolean, when: number) => engineCalls.push(`pedal:${down}:${when}`),
    };
    const scheduler = new AssistAudioScheduler({ engine: fakeEngine as never, recorder });
    scheduler.playAutoNotes({
      schedules: [{
        sessionRunId: 4,
        noteId: 7,
        pitch: 61,
        velocity: 80,
        startAt: 100.5,
        endAt: 101.25,
        reason: "autoBlackKey" as never,
      }],
      recordingStartClock: 100,
    });
    scheduler.setAssistPedal(true, 100.4, 100);
    scheduler.setAssistPedal(false, 101.3, 100);
    clock = 100.6;
    recorder.recordNoteOff(60, manualId);
    const result = recorder.stop();

    const find = (type: EventType, pitch?: number) => result.events.find(
      (e) => e.type === type && (pitch === undefined || e.pitch === pitch),
    );
    expect(find(EventType.NoteOn, 60)?.noteId).toBe(manualId);
    expect(find(EventType.NoteOn, 60)?.time).toBeCloseTo(0.2);
    expect(find(EventType.PedalDown)?.time).toBeCloseTo(0.4);
    expect(find(EventType.NoteOn, 61)?.noteId).toBe(AUTO_NOTE_ID_OFFSET + 7);
    expect(find(EventType.NoteOn, 61)?.time).toBeCloseTo(0.5);
    expect(find(EventType.NoteOff, 61)?.time).toBeCloseTo(1.25);
    expect(find(EventType.PedalUp)?.time).toBeCloseTo(1.3);
    expect(engineCalls).toContain(`on:61:${AUTO_NOTE_ID_OFFSET + 7}:100.5`);
    expect(engineCalls).toContain(`off:61:${AUTO_NOTE_ID_OFFSET + 7}:101.25`);
  });
});
