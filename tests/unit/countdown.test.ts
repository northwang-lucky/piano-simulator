import { describe, expect, it } from "vitest";
import {
  AppActionType,
  AppPhase,
  BlockReason,
  FollowMode,
  ScoreCountdownSource,
  ScoreTransportStatus,
  buildTargetGroups,
  cancelCountdownSession,
  completeCountdownSession,
  createInitialAppState,
  createScoreCountdownRequest,
  createScoreSession,
  getActionAvailability,
  getCountdownDigit,
  getCountdownRemainingMs,
  getCountdownUnderlyingStatus,
  isCountdownFinished,
  isCountdownRequestIdValid,
  isCountdownRequestValid,
  isSimulatorIdle,
  prepareCountdownSession,
  reduceAppState,
  startScoreSession,
  pauseScoreSession,
} from "../../src/app/index.ts";
import { Hand } from "../../src/core/index.ts";
import type { AppState, ScoreCountdownRequest } from "../../src/app/index.ts";

const groups = buildTargetGroups([
  { id: 1, pitch: 60, hand: Hand.Right, start: 0, end: 0.5, velocity: 80 },
  { id: 2, pitch: 62, hand: Hand.Right, start: 1.5, end: 2, velocity: 90 },
]);

function loadedState(mode: FollowMode = FollowMode.Free): AppState {
  let state = reduceAppState(createInitialAppState(), { type: AppActionType.LoadScore });
  if (mode !== FollowMode.Free) {
    state = reduceAppState(state, { type: AppActionType.SetFollowMode, mode });
  }
  return state;
}

function request(
  state: AppState,
  source: ScoreCountdownSource,
  startedAtMs = 1000,
): ScoreCountdownRequest {
  return createScoreCountdownRequest({
    sessionId: state.scoreSessionId,
    mode: state.followMode,
    source,
    startedAtMs,
  });
}

describe("3 秒倒计时毫秒边界与数字", () => {
  it("覆盖 0、999、1000、1999、2000、2999、3000 与大跳变，到点只完成一次", () => {
    const req = request(loadedState(), ScoreCountdownSource.Play, 1000);
    const cases: readonly [number, number, number][] = [
      [0, 3000, 3],
      [1, 2999, 3],
      [999, 2001, 3],
      [1000, 2000, 2],
      [1001, 1999, 2],
      [1999, 1001, 2],
      [2000, 1000, 1],
      [2001, 999, 1],
      [2999, 1, 1],
      [3000, 0, 0],
      [60_000, 0, 0],
    ];
    for (const [elapsed, expectedRemaining, expectedDigit] of cases) {
      const remaining = getCountdownRemainingMs(req, req.startedAtMs + elapsed);
      expect(remaining).toBe(expectedRemaining);
      expect(getCountdownDigit(remaining)).toBe(expectedDigit);
      expect(isCountdownFinished(remaining)).toBe(expectedRemaining === 0);
    }
    expect(getCountdownUnderlyingStatus(req)).toBe(ScoreTransportStatus.Stopped);
    expect(getCountdownUnderlyingStatus({ ...req, source: ScoreCountdownSource.Resume }))
      .toBe(ScoreTransportStatus.Paused);
  });

  it("请求编号唯一，过期请求被令牌校验拒绝", () => {
    const state = loadedState();
    const a = request(state, ScoreCountdownSource.Play);
    const b = request(state, ScoreCountdownSource.Play);
    expect(a.requestId).not.toBe(b.requestId);
    expect(isCountdownRequestValid(state, a)).toBe(false);

    const countdown = reduceAppState(state, { type: AppActionType.RequestScoreCountdown, request: a });
    expect(isCountdownRequestValid(countdown, a)).toBe(true);
    expect(isCountdownRequestValid(countdown, b)).toBe(false);
    expect(isCountdownRequestValid(countdown, { ...a, sessionId: a.sessionId + 1 })).toBe(false);
    expect(isCountdownRequestValid(countdown, { ...a, mode: FollowMode.Wait })).toBe(false);
    expect(isCountdownRequestValid(countdown, { ...a, startedAtMs: a.startedAtMs + 1 })).toBe(false);
    expect(isCountdownRequestIdValid(countdown, b.requestId)).toBe(false);
  });
});

describe("三种倒计时请求与精确取消状态", () => {
  it("播放倒计时：活跃状态为 false，取消回停止态、位置 0、目标第 1 组，允许立即回放", () => {
    const base = loadedState();
    const req = request(base, ScoreCountdownSource.Play);
    const countdown = reduceAppState(base, { type: AppActionType.RequestScoreCountdown, request: req });
    expect(countdown.phase).toBe(AppPhase.ScoreCountdown);
    expect(countdown.scoreSessionActive).toBe(false);
    expect(getActionAvailability(countdown, AppActionType.StartScore)[1]).toBe(false);
    expect(getActionAvailability(countdown, AppActionType.StartReplay)).toEqual([null, true]);

    const session = prepareCountdownSession(createScoreSession(groups), req, 1.5);
    expect(session.position).toBe(1.5);
    const canceled = reduceAppState(countdown, { type: AppActionType.CancelScoreCountdown, requestId: req.requestId });
    expect(canceled.phase).toBe(AppPhase.IdleWithScore);
    expect(canceled.scoreSessionActive).toBe(false);
    expect(canceled.countdownRequest).toBeNull();
    expect(cancelCountdownSession(session, req)).toMatchObject({ status: ScoreTransportStatus.Stopped, position: 0, targetIndex: 0 });

    const completed = reduceAppState(countdown, { type: AppActionType.CompleteScoreCountdown, request: req });
    expect(completed.phase).toBe(AppPhase.ScorePlaying);
    expect(completed.scoreSessionActive).toBe(true);
    expect(completed.scoreSessionId).toBe(base.scoreSessionId + 1);
    expect(completeCountdownSession(session, req).status).toBe(ScoreTransportStatus.Playing);
    // 重复完成或过期回调不得再次修改状态
    expect(reduceAppState(completed, { type: AppActionType.CompleteScoreCountdown, request: req })).toBe(completed);
  });

  it("继续倒计时：活跃状态保持 true，取消回暂停态并保留原进度，禁止回放", () => {
    let base = loadedState();
    base = reduceAppState(base, { type: AppActionType.StartScore });
    base = reduceAppState(base, { type: AppActionType.PauseScore });
    const pausedSession = { ...pauseScoreSession(startScoreSession(createScoreSession(groups))), position: 1.5, targetIndex: 1 };
    const req = request(base, ScoreCountdownSource.Resume);
    const countdown = reduceAppState(base, { type: AppActionType.RequestScoreCountdown, request: req });
    expect(countdown.phase).toBe(AppPhase.ScoreCountdown);
    expect(countdown.scoreSessionActive).toBe(true);
    expect(getActionAvailability(countdown, AppActionType.StartReplay))
      .toEqual([BlockReason.ScoreSessionNotStopped, false]);
    expect(prepareCountdownSession(pausedSession, req, 0)).toBe(pausedSession);
    expect(cancelCountdownSession(pausedSession, req)).toMatchObject({ status: ScoreTransportStatus.Paused, position: 1.5, targetIndex: 1 });

    const canceled = reduceAppState(countdown, { type: AppActionType.CancelScoreCountdown, requestId: req.requestId });
    expect(canceled.phase).toBe(AppPhase.ScorePaused);
    expect(canceled.scoreSessionActive).toBe(true);
    expect(canceled.scoreSessionId).toBe(base.scoreSessionId);

    const completed = reduceAppState(countdown, { type: AppActionType.CompleteScoreCountdown, request: req });
    expect(completed.phase).toBe(AppPhase.ScorePlaying);
    expect(completed.scoreSessionActive).toBe(true);
    expect(completed.scoreSessionId).toBe(base.scoreSessionId);
  });

  it("重新开始倒计时：请求时先定位区间起点，取消统一回停止态、位置 0、目标第 1 组", () => {
    const base = loadedState(FollowMode.Range);
    const req = request(base, ScoreCountdownSource.Restart);
    const countdown = reduceAppState(base, { type: AppActionType.RequestScoreCountdown, request: req });
    expect(countdown.scoreSessionActive).toBe(false);
    const session = prepareCountdownSession(createScoreSession(groups, FollowMode.Range), req, 1.5);
    expect(session.position).toBe(1.5);
    expect(cancelCountdownSession(session, req)).toMatchObject({ status: ScoreTransportStatus.Stopped, position: 0, targetIndex: 0 });
    const canceled = reduceAppState(countdown, { type: AppActionType.CancelScoreCountdown, request: req });
    expect(canceled.phase).toBe(AppPhase.IdleWithScore);
    expect(canceled.scoreSessionActive).toBe(false);
    expect(isSimulatorIdle(canceled)).toBe(true);
  });
});

describe("倒计时失效与回放入口", () => {
  it("切模式、载入、停止、移除、会话编号变化都使旧请求失效", () => {
    const base = loadedState();
    const req = request(base, ScoreCountdownSource.Play);
    const countdown = reduceAppState(base, { type: AppActionType.RequestScoreCountdown, request: req });
    expect(countdown.countdownRequest).not.toBeNull();

    const modeSwitch = reduceAppState(countdown, { type: AppActionType.SetFollowMode, mode: FollowMode.Wait });
    expect(modeSwitch.phase).toBe(AppPhase.IdleWithScore);
    expect(modeSwitch.countdownRequest).toBeNull();
    expect(reduceAppState(modeSwitch, { type: AppActionType.CompleteScoreCountdown, request: req })).toBe(modeSwitch);

    const again = reduceAppState(base, { type: AppActionType.RequestScoreCountdown, request: req });
    const reloaded = reduceAppState(again, { type: AppActionType.LoadScore });
    expect(reloaded.countdownRequest).toBeNull();
    expect(reloaded.scoreSessionId).toBe(base.scoreSessionId + 1);

    const stopped = reduceAppState(again, { type: AppActionType.StopScore });
    expect(stopped.countdownRequest).toBeNull();
    const advanced = reduceAppState(again, { type: AppActionType.AdvanceScoreSession });
    expect(advanced.countdownRequest).toBeNull();
    expect(reduceAppState(advanced, { type: AppActionType.CompleteScoreCountdown, request: req })).toBe(advanced);

    const opened = reduceAppState(again, { type: AppActionType.OpenRemoveScoreConfirm });
    const removed = reduceAppState(opened, { type: AppActionType.RemoveScore });
    expect(removed.phase).toBe(AppPhase.IdleNoScore);
    expect(removed.countdownRequest).toBeNull();
  });

  it("旧请求编号不能取消已替换的新倒计时，活动请求编号可安全恢复", () => {
    const base = loadedState();
    const oldReq = request(base, ScoreCountdownSource.Play);
    const countdown = reduceAppState(base, { type: AppActionType.RequestScoreCountdown, request: oldReq });
    const canceled = reduceAppState(countdown, { type: AppActionType.CancelScoreCountdown, requestId: oldReq.requestId });
    const newReq = request(canceled, ScoreCountdownSource.Play);
    const nextCountdown = reduceAppState(canceled, { type: AppActionType.RequestScoreCountdown, request: newReq });
    expect(reduceAppState(nextCountdown, { type: AppActionType.CancelScoreCountdown, requestId: oldReq.requestId }))
      .toBe(nextCountdown);

    const mismatched = { ...nextCountdown, scoreSessionId: nextCountdown.scoreSessionId + 1 };
    const recovered = reduceAppState(mismatched, { type: AppActionType.CancelScoreCountdown, requestId: newReq.requestId });
    expect(recovered.phase).toBe(AppPhase.IdleWithScore);
    expect(recovered.countdownRequest).toBeNull();
  });

  it("停止态倒计时进入回放时立即取消并使旧回调失效", () => {
    const base = loadedState();
    const req = request(base, ScoreCountdownSource.Play);
    const countdown = reduceAppState(base, { type: AppActionType.RequestScoreCountdown, request: req });
    const replay = reduceAppState(countdown, { type: AppActionType.StartReplay });
    expect(replay.phase).toBe(AppPhase.ReplayPlaying);
    expect(replay.countdownRequest).toBeNull();
    expect(reduceAppState(replay, { type: AppActionType.CompleteScoreCountdown, request: req })).toBe(replay);
  });

  it("PlayLive 不清除倒计时请求，倒计时中的手动发声不改变状态", () => {
    const base = loadedState();
    const req = request(base, ScoreCountdownSource.Play);
    const countdown = reduceAppState(base, { type: AppActionType.RequestScoreCountdown, request: req });
    expect(reduceAppState(countdown, { type: AppActionType.PlayLive })).toBe(countdown);
    expect(countdown.phase).toBe(AppPhase.ScoreCountdown);
    expect(countdown.countdownRequest).toBe(req);
    expect(reduceAppState(countdown, { type: AppActionType.CompleteScoreCountdown, request: req }).phase)
      .toBe(AppPhase.ScorePlaying);
  });
});

describe("各来源请求的允许阶段", () => {
  it("Play 只允许停止态，Resume 只允许暂停态", () => {
    const idle = loadedState();
    const playing = reduceAppState(idle, { type: AppActionType.StartScore });
    const paused = reduceAppState(playing, { type: AppActionType.PauseScore });

    expect(reduceAppState(playing, { type: AppActionType.RequestScoreCountdown, request: request(playing, ScoreCountdownSource.Play) }))
      .toBe(playing);
    expect(reduceAppState(paused, { type: AppActionType.RequestScoreCountdown, request: request(paused, ScoreCountdownSource.Play) }))
      .toBe(paused);
    expect(reduceAppState(idle, { type: AppActionType.RequestScoreCountdown, request: request(idle, ScoreCountdownSource.Resume) }))
      .toBe(idle);
    expect(reduceAppState(playing, { type: AppActionType.RequestScoreCountdown, request: request(playing, ScoreCountdownSource.Resume) }))
      .toBe(playing);
    expect(reduceAppState(paused, { type: AppActionType.RequestScoreCountdown, request: request(paused, ScoreCountdownSource.Resume) }).phase)
      .toBe(AppPhase.ScoreCountdown);
  });

  it("Restart 允许停止态、播放中与暂停态，请求时 scoreSessionActive=false，取消与完成规则不变", () => {
    for (const phase of ["idle", "playing", "paused"] as const) {
      const base = loadedState();
      const before = phase === "playing"
        ? reduceAppState(base, { type: AppActionType.StartScore })
        : phase === "paused"
          ? reduceAppState(reduceAppState(base, { type: AppActionType.StartScore }), { type: AppActionType.PauseScore })
          : base;
      const req = request(before, ScoreCountdownSource.Restart);
      const countdown = reduceAppState(before, { type: AppActionType.RequestScoreCountdown, request: req });
      expect(countdown.phase).toBe(AppPhase.ScoreCountdown);
      expect(countdown.scoreSessionActive).toBe(false);
      expect(countdown.countdownRequest).toBe(req);
      expect(getActionAvailability(countdown, AppActionType.StartReplay)).toEqual([null, true]);

      const canceled = reduceAppState(countdown, { type: AppActionType.CancelScoreCountdown, requestId: req.requestId });
      expect(canceled.phase).toBe(AppPhase.IdleWithScore);
      expect(canceled.scoreSessionActive).toBe(false);
      expect(cancelCountdownSession(createScoreSession(groups), req))
        .toMatchObject({ status: ScoreTransportStatus.Stopped, position: 0, targetIndex: 0 });

      const completed = reduceAppState(countdown, { type: AppActionType.CompleteScoreCountdown, request: req });
      expect(completed.phase).toBe(AppPhase.ScorePlaying);
      expect(completed.scoreSessionActive).toBe(true);
      expect(completed.scoreSessionId).toBe(before.scoreSessionId + 1);
    }
  });
});
