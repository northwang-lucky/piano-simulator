import { describe, expect, it } from "vitest";
import {
  AppActionType,
  BlockReason,
  createInitialAppState,
  FollowMode,
  getActionAvailability,
  reduceAppState,
  ScoreTransportStatus,
  advanceScoreClock,
  applyScoreInput,
  buildTargetGroups,
  commitScoreAdvance,
  createScoreSession,
  pauseScoreSession,
  restartScoreSession,
  resumeScoreSession,
  startScoreSession,
  stopScoreSession,
} from "../../src/app/index.ts";
import { Hand } from "../../src/core/index.ts";

const groups = buildTargetGroups([
  { id: 1, pitch: 60, hand: Hand.Right, start: 0, end: 0.5, velocity: 80 },
  { id: 2, pitch: 64, hand: Hand.Right, start: 0, end: 0.5, velocity: 90 },
  { id: 3, pitch: 48, hand: Hand.Left, start: 1, end: 1.5, velocity: 70 },
  { id: 4, pitch: 61, hand: Hand.Right, start: 2, end: 2.5, velocity: 100 },
]);

describe("曲谱分组与跟弹模式", () => {
  it("和弦按同刻分组，自由跟弹按曲谱时钟推进", () => {
    expect(groups).toHaveLength(3);
    expect(groups[0]?.notes).toHaveLength(2);
    let session = startScoreSession(createScoreSession(groups, FollowMode.Free));
    session = advanceScoreClock(session, groups, 0.6);
    expect(session.targetIndex).toBe(1);
    expect(session.position).toBeCloseTo(0.6);
    session = advanceScoreClock(session, groups, 2.0);
    expect(session.status).toBe(ScoreTransportStatus.Stopped);
  });

  it("等待模式不随时钟推进，按错正常发声但不推进，完成和弦才推进", () => {
    let session = startScoreSession(createScoreSession(groups, FollowMode.Wait));
    session = advanceScoreClock(session, groups, 5);
    expect(session.position).toBe(0);

    const wrong = applyScoreInput(session, groups, [67]);
    expect(wrong.advanced).toBe(false);
    expect(wrong.wrongPitch).toBe(true);

    const partial = applyScoreInput(session, groups, [60]);
    expect(partial.advanced).toBe(false);
    expect(partial.wrongPitch).toBe(false);

    const complete = applyScoreInput(session, groups, [60, 64]);
    expect(complete.advanced).toBe(true);
    expect(complete.completedGroupIndex).toBe(0);
    session = commitScoreAdvance(session, groups, complete);
    expect(session.targetIndex).toBe(1);

    const auto = applyScoreInput(session, groups, [], { autoCompletedNoteIds: new Set([3]) });
    expect(auto.advanced).toBe(true);
    session = commitScoreAdvance(session, groups, auto);
    expect(session.targetIndex).toBe(2);

    const blackAuto = applyScoreInput(session, groups, [], { autoCompletedNoteIds: new Set([4]) });
    expect(blackAuto.finished).toBe(true);
  });

  it("开始、暂停、继续、停止与重新开始保持位置一致", () => {
    const initial = createScoreSession(groups, FollowMode.Free);
    let session = startScoreSession(initial);
    session = advanceScoreClock(session, groups, 0.4);
    const paused = pauseScoreSession(session);
    expect(paused.status).toBe(ScoreTransportStatus.Paused);
    expect(advanceScoreClock(paused, groups, 1).position).toBeCloseTo(0.4);
    expect(resumeScoreSession(paused).status).toBe(ScoreTransportStatus.Playing);
    const stopped = stopScoreSession(paused);
    expect(stopped.position).toBe(0);
    expect(restartScoreSession(stopped).position).toBe(0);
  });
});

describe("移除曲谱二次确认状态", () => {
  it("打开确认弹窗保持播放态，取消不清除，确认后才清空", () => {
    let state = reduceAppState(createInitialAppState(), { type: AppActionType.LoadScore });
    state = reduceAppState(state, { type: AppActionType.StartScore });
    expect(getActionAvailability(state, AppActionType.RemoveScore)).toEqual([BlockReason.ConfirmationRequired, false]);

    const opened = reduceAppState(state, { type: AppActionType.OpenRemoveScoreConfirm });
    expect(opened.removeScoreConfirmOpen).toBe(true);
    expect(opened.phase).toBe(state.phase);
    expect(opened.scoreSessionActive).toBe(state.scoreSessionActive);

    const canceled = reduceAppState(opened, { type: AppActionType.CancelRemoveScoreConfirm });
    expect(canceled.removeScoreConfirmOpen).toBe(false);
    expect(canceled.scoreLoaded).toBe(true);
    expect(canceled.phase).toBe(state.phase);

    const confirmed = reduceAppState(opened, { type: AppActionType.RemoveScore });
    expect(confirmed.scoreLoaded).toBe(false);
    expect(confirmed.scoreSessionActive).toBe(false);
    expect(confirmed.scoreSessionActive).toBe(false);
    expect(confirmed.removeScoreConfirmOpen).toBe(false);
  });

  it("录制与回放期间不能打开移除确认弹窗", () => {
    let state = reduceAppState(createInitialAppState(), { type: AppActionType.LoadScore });
    state = reduceAppState(state, { type: AppActionType.StartRecording });
    expect(getActionAvailability(state, AppActionType.OpenRemoveScoreConfirm))
      .toEqual([BlockReason.LiveRecording, false]);
  });
});
