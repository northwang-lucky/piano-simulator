import { describe, expect, it } from "vitest";
import {
  AppActionType,
  AppPhase,
  FollowMode,
  ScoreCountdownSource,
  createInitialAppState,
  createScoreCountdownRequest,
  reduceAppState,
} from "../../src/app/index.ts";
import type { AppState } from "../../src/app/index.ts";

const MUTUAL_MODES: readonly FollowMode[] = [FollowMode.Auto, FollowMode.Free, FollowMode.Wait];

function loaded(mode: FollowMode = FollowMode.Free): AppState {
  let state = reduceAppState(createInitialAppState(), { type: AppActionType.LoadScore });
  if (mode !== FollowMode.Free) {
    state = reduceAppState(state, { type: AppActionType.SetFollowMode, mode });
  }
  return state;
}

function switchMode(state: AppState, mode: FollowMode): AppState {
  return reduceAppState(state, { type: AppActionType.SetFollowMode, mode });
}

describe("模式切换对会话状态的影响", () => {
  it("空闲态互切保持 idle 与 scoreSessionActive=false，并递增会话编号", () => {
    let state = loaded();
    for (const mode of [FollowMode.Auto, FollowMode.Wait, FollowMode.Free]) {
      const before = state.scoreSessionId;
      state = switchMode(state, mode);
      expect(state.followMode).toBe(mode);
      expect(state.phase).toBe(AppPhase.IdleWithScore);
      expect(state.scoreSessionActive).toBe(false);
      expect(state.scoreSessionId).toBe(before + 1);
    }
  });

  it("播放态互切保持 ScorePlaying 与 scoreSessionActive=true，并递增会话编号", () => {
    for (const from of MUTUAL_MODES) {
      for (const to of MUTUAL_MODES) {
        if (from === to) {
          continue;
        }
        const before = switchMode(loaded(), from);
        const playing = reduceAppState(before, { type: AppActionType.StartScore });
        const next = switchMode(playing, to);
        expect(next.followMode).toBe(to);
        expect(next.phase).toBe(AppPhase.ScorePlaying);
        expect(next.scoreSessionActive).toBe(true);
        expect(next.scoreSessionId).toBe(playing.scoreSessionId + 1);
        expect(next.countdownRequest).toBeNull();
      }
    }
  });

  it("暂停态互切保持 ScorePaused 与 scoreSessionActive=true，并递增会话编号", () => {
    for (const from of MUTUAL_MODES) {
      for (const to of MUTUAL_MODES) {
        if (from === to) {
          continue;
        }
        const before = switchMode(loaded(), from);
        const playing = reduceAppState(before, { type: AppActionType.StartScore });
        const paused = reduceAppState(playing, { type: AppActionType.PauseScore });
        const next = switchMode(paused, to);
        expect(next.followMode).toBe(to);
        expect(next.phase).toBe(AppPhase.ScorePaused);
        expect(next.scoreSessionActive).toBe(true);
        expect(next.scoreSessionId).toBe(paused.scoreSessionId + 1);
      }
    }
  });

  it("进入区间练习与从区间练习切出都停止归零", () => {
    const playing = reduceAppState(loaded(), { type: AppActionType.StartScore });
    const entering = switchMode(playing, FollowMode.Range);
    expect(entering.phase).toBe(AppPhase.IdleWithScore);
    expect(entering.scoreSessionActive).toBe(false);
    expect(entering.scoreSessionId).toBe(playing.scoreSessionId + 1);

    const rangePlaying = reduceAppState(entering, { type: AppActionType.StartScore });
    const leaving = switchMode(rangePlaying, FollowMode.Auto);
    expect(leaving.followMode).toBe(FollowMode.Auto);
    expect(leaving.phase).toBe(AppPhase.IdleWithScore);
    expect(leaving.scoreSessionActive).toBe(false);
    expect(leaving.scoreSessionId).toBe(rangePlaying.scoreSessionId + 1);
  });

  it("倒计时中切模式取消倒计时并回到停止态", () => {
    const base = loaded();
    const req = createScoreCountdownRequest({
      sessionId: base.scoreSessionId,
      mode: base.followMode,
      source: ScoreCountdownSource.Play,
      startedAtMs: 1000,
    });
    const countdown = reduceAppState(base, { type: AppActionType.RequestScoreCountdown, request: req });
    const next = switchMode(countdown, FollowMode.Wait);
    expect(next.phase).toBe(AppPhase.IdleWithScore);
    expect(next.scoreSessionActive).toBe(false);
    expect(next.countdownRequest).toBeNull();
    expect(reduceAppState(next, { type: AppActionType.CompleteScoreCountdown, request: req })).toBe(next);
  });
});
