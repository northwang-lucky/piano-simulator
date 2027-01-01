import { describe, expect, it } from "vitest";
import {
  AppActionType,
  AppPhase,
  BlockReason,
  FollowMode,
  ScoreTransportStatus,
  advanceScoreClock,
  applyScoreInput,
  barAtTime,
  buildTargetGroups,
  commitRangePracticeAdvance,
  commitScoreAdvance,
  convergeRangePractice,
  createInitialAppState,
  createMeasureTimeline,
  createRangePracticeSession,
  createScoreSession,
  getActionAvailability,
  getMeasureBarCount,
  getMeasureRangeBounds,
  getRangeTargetGroups,
  isSimulatorIdle,
  isWaitDrivenMode,
  measureTimeAtBar,
  reduceAppState,
  startScoreSession,
  usesScoreClock,
} from "../../src/app/index.ts";
import { Hand } from "../../src/core/index.ts";
import type { TempoPoint } from "../../src/core/index.ts";
import type { TimeSignaturePoint } from "../../src/parsers/index.ts";
import type { TimedScoreNote } from "../../src/app/index.ts";

const TEMPO_120: readonly TempoPoint[] = [{ time: 0, bpm: 120 }];
const FOUR_FOUR: readonly TimeSignaturePoint[] = [{ time: 0, numerator: 4, denominator: 4 }];
const THREE_FOUR: readonly TimeSignaturePoint[] = [{ time: 0, numerator: 3, denominator: 4 }];

function timedNote(id: number, pitch: number, start: number, end: number, hand = Hand.Right): TimedScoreNote {
  return { id, pitch, hand, start, end, velocity: 80 };
}

function rangeState(): ReturnType<typeof createInitialAppState> {
  let state = reduceAppState(createInitialAppState(), { type: AppActionType.LoadScore });
  state = reduceAppState(state, { type: AppActionType.SetFollowMode, mode: FollowMode.Range });
  return reduceAppState(state, { type: AppActionType.StartScore });
}

describe("四模式统一判断与分支", () => {
  it("等待与区间走用户判定，自由与自动演奏走曲谱时钟", () => {
    expect([FollowMode.Auto, FollowMode.Free].every(usesScoreClock)).toBe(true);
    expect([FollowMode.Wait, FollowMode.Range].every(isWaitDrivenMode)).toBe(true);
    expect([FollowMode.Auto, FollowMode.Free].every((mode) => !isWaitDrivenMode(mode))).toBe(true);
    expect([FollowMode.Wait, FollowMode.Range].every((mode) => !usesScoreClock(mode))).toBe(true);
  });

  it("自动演奏与自由跟弹按曲谱时钟推进，等待类模式不推进；按键判定只对等待类生效", () => {
    const groups = buildTargetGroups([
      timedNote(1, 60, 0, 0.5),
      timedNote(2, 64, 1, 1.5),
    ]);
    for (const mode of [FollowMode.Auto, FollowMode.Free]) {
      const session = startScoreSession(createScoreSession(groups, mode));
      const advanced = advanceScoreClock(session, groups, 1.1);
      expect(advanced.targetIndex).toBe(1);
      expect(advanced.position).toBeCloseTo(1.1);
      expect(applyScoreInput(session, groups, [99]).advanced).toBe(false);
    }
    for (const mode of [FollowMode.Wait, FollowMode.Range]) {
      const session = startScoreSession(createScoreSession(groups, mode));
      expect(advanceScoreClock(session, groups, 5).position).toBe(0);
      expect(applyScoreInput(session, groups, [99]).wrongPitch).toBe(true);
      const hit = applyScoreInput(session, groups, [60]);
      expect(hit.advanced).toBe(true);
      expect(commitScoreAdvance(session, groups, hit).targetIndex).toBe(1);
    }
  });

  it("载入后停在停止态，首音符大于 0 时位置仍为 0 且目标为第 1 组", () => {
    const groups = buildTargetGroups([timedNote(1, 60, 3, 3.5)]);
    const session = createScoreSession(groups, FollowMode.Auto);
    expect(session.status).toBe(ScoreTransportStatus.Stopped);
    expect(session.position).toBe(0);
    expect(session.targetIndex).toBe(0);
    const state = reduceAppState(createInitialAppState(), { type: AppActionType.LoadScore });
    expect(state.phase).toBe(AppPhase.IdleWithScore);
    expect(state.scoreSessionActive).toBe(false);
  });
});

describe("真实拍号小节时间线", () => {
  it("4/4 与 3/4 的小节边界正确，等于边界归新小节", () => {
    const timeline = createMeasureTimeline({ tempoMap: TEMPO_120, timeSignatureMap: FOUR_FOUR });
    expect(timeline.barAt(0)).toBe(1);
    expect(timeline.barAt(1.999)).toBe(1);
    expect(timeline.barAt(2)).toBe(2);
    expect(timeline.barAt(2 - 5e-7)).toBe(2);
    expect(timeline.timeAtBar(3)).toBeCloseTo(4);
    expect(timeline.timeAtBar(12)).toBeCloseTo(22);

    const waltz = createMeasureTimeline({ tempoMap: TEMPO_120, timeSignatureMap: THREE_FOUR });
    expect(waltz.barAt(1.499)).toBe(1);
    expect(waltz.barAt(1.5)).toBe(2);
    expect(waltz.barAt(3)).toBe(3);
    expect(waltz.timeAtBar(12)).toBeCloseTo(16.5);
  });

  it("变速与变拍号共用同一分段积分，正算反算一致", () => {
    const tempos: readonly TempoPoint[] = [{ time: 0, bpm: 120 }, { time: 2, bpm: 60 }];
    expect(barAtTime(tempos, FOUR_FOUR, 2)).toBe(2);
    expect(barAtTime(tempos, FOUR_FOUR, 6)).toBe(3);
    expect(measureTimeAtBar(tempos, FOUR_FOUR, 3)).toBeCloseTo(6);
    expect(barAtTime(tempos, FOUR_FOUR, 10)).toBe(4);

    const signatures: readonly TimeSignaturePoint[] = [
      { time: 0, numerator: 4, denominator: 4 },
      { time: 2, numerator: 3, denominator: 4 },
    ];
    expect(barAtTime(TEMPO_120, signatures, 2)).toBe(2);
    expect(barAtTime(TEMPO_120, signatures, 3.5)).toBe(3);
    expect(measureTimeAtBar(TEMPO_120, signatures, 3)).toBeCloseTo(3.5);
    expect(measureTimeAtBar(TEMPO_120, signatures, 4)).toBeCloseTo(5);
  });

  it("可选小节上限按最后目标组 start，长音跨出边界不增加空小节", () => {
    const groups = buildTargetGroups([
      timedNote(1, 60, 0, 0.5),
      timedNote(2, 64, 22, 24),
    ]);
    expect(barAtTime(TEMPO_120, FOUR_FOUR, 24)).toBe(13);
    expect(getMeasureBarCount(groups, TEMPO_120, FOUR_FOUR)).toBe(12);
    const bounds = getMeasureRangeBounds(
      { tempoMap: TEMPO_120, timeSignatureMap: FOUR_FOUR },
      1,
      12,
      12,
    );
    expect(bounds.startAt).toBe(0);
    expect(bounds.endAt).toBeNull();
    const range = getRangeTargetGroups(groups, { startBar: 12, endBar: 12 }, {
      tempoMap: TEMPO_120,
      timeSignatureMap: FOUR_FOUR,
    });
    expect(range).toHaveLength(1);
    expect(range[0]?.end).toBe(24);
  });
});

describe("区间练习范围与循环", () => {
  it("范围收敛，起始大于结束时调整结束小节并给出固定说明，空区间被拒绝", () => {
    const adjusted = convergeRangePractice({ requestedStartBar: 5, requestedEndBar: 2, maxBar: 12 });
    expect(adjusted).toEqual({
      valid: true,
      startBar: 5,
      endBar: 5,
      maxBar: 12,
      adjusted: true,
      notice: "已自动调整结束小节为第 5 小节",
    });
    expect(convergeRangePractice({ requestedStartBar: -3, requestedEndBar: 99, maxBar: 12 }))
      .toMatchObject({ startBar: 1, endBar: 12, adjusted: false, notice: null });
    expect(convergeRangePractice({ requestedStartBar: 1, requestedEndBar: 2, maxBar: 0 }))
      .toMatchObject({ valid: false, maxBar: 1 });
  });

  it("按目标组 start 所属小节筛选，等于边界归新小节，跨边界音符保留原时值", () => {
    const groups = buildTargetGroups([
      timedNote(1, 60, 0, 0.5),
      timedNote(2, 62, 1.5, 3.2),
      timedNote(3, 64, 3, 3.5),
      timedNote(4, 65, 4.5, 4.8),
    ]);
    const timeline = { tempoMap: TEMPO_120, timeSignatureMap: THREE_FOUR };
    const range = getRangeTargetGroups(groups, { startBar: 2, endBar: 3 }, timeline);
    expect(range.map((g) => g.index)).toEqual([1, 2]);
    expect(range[0]?.end).toBe(3.2);
    expect(getRangeTargetGroups(groups, { startBar: 10, endBar: 12 }, timeline)).toEqual([]);
  });

  it("末组完成只循环不停止，轮次增加且下一组立即可判定，非零起点仍为非空闲", () => {
    const groups = buildTargetGroups([
      timedNote(1, 60, 0, 0.5),
      timedNote(2, 62, 1.5, 2),
      timedNote(3, 64, 3, 3.5),
      timedNote(4, 65, 4.5, 5),
    ]);
    const timeline = { tempoMap: TEMPO_120, timeSignatureMap: THREE_FOUR };
    const rangeGroups = getRangeTargetGroups(groups, { startBar: 2, endBar: 4 }, timeline);
    expect(rangeGroups.map((g) => g.index)).toEqual([1, 2, 3]);

    let state = rangeState();
    expect(state.phase).toBe(AppPhase.ScorePlaying);
    expect(isSimulatorIdle(state)).toBe(false);
    let session = startScoreSession(createRangePracticeSession(rangeGroups));
    session = { ...session, targetIndex: 2, position: 4.5, status: ScoreTransportStatus.Playing };

    const finished = applyScoreInput(session, rangeGroups, [65]);
    expect(finished.finished).toBe(true);
    const looped = commitRangePracticeAdvance({
      session,
      rangeGroups,
      result: finished,
      round: 1,
      sessionId: state.scoreSessionId,
    });
    expect(looped.looped).toBe(true);
    expect(looped.round).toBe(2);
    expect(looped.sessionId).toBe(state.scoreSessionId + 1);
    expect(looped.session.status).toBe(ScoreTransportStatus.Playing);
    expect(looped.session.targetIndex).toBe(0);
    expect(looped.session.position).toBeCloseTo(1.5);

    state = reduceAppState(state, { type: AppActionType.AdvanceScoreSession, sessionId: looped.sessionId });
    expect(state.phase).toBe(AppPhase.ScorePlaying);
    expect(state.scoreSessionActive).toBe(true);
    expect(getActionAvailability(state, AppActionType.StartReplay))
      .toEqual([BlockReason.ScoreSessionNotStopped, false]);
    const next = applyScoreInput(looped.session, rangeGroups, [62]);
    expect(next.advanced).toBe(true);
    expect(next.completedGroupIndex).toBe(1);
  });
});
