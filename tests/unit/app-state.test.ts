import { describe, expect, it } from "vitest";
import {
  AppActionType,
  AppPhase,
  BlockReason,
  createInitialAppState,
  getActionAvailability,
  getIdleBlockReason,
  isSimulatorIdle,
  reduceAppState,
} from "../../src/app/index.ts";

function withScore() {
  return reduceAppState(createInitialAppState(), { type: AppActionType.LoadScore });
}

describe("应用状态机与空闲判定", () => {
  it("未加载曲谱且未录制时属于空闲；纯自由弹奏也属于空闲", () => {
    const state = createInitialAppState();
    expect(isSimulatorIdle(state)).toBe(true);
    expect(getIdleBlockReason(state)).toBeNull();
    expect(getActionAvailability(state, AppActionType.StartReplay)).toEqual([null, true]);
  });

  it("现场录制、曲谱会话未归零与未停止回放分别给出禁用原因", () => {
    const recording = reduceAppState(createInitialAppState(), { type: AppActionType.StartRecording });
    expect(getIdleBlockReason(recording)).toBe(BlockReason.LiveRecording);
    expect(getActionAvailability(recording, AppActionType.StartReplay)).toEqual([BlockReason.LiveRecording, false]);

    const scorePlaying = reduceAppState(withScore(), { type: AppActionType.StartScore });
    expect(getActionAvailability(scorePlaying, AppActionType.StartReplay)).toEqual([BlockReason.ScoreSessionNotStopped, false]);
    const scorePaused = reduceAppState(scorePlaying, { type: AppActionType.PauseScore });
    expect(getActionAvailability(scorePaused, AppActionType.StartReplay)).toEqual([BlockReason.ScoreSessionNotStopped, false]);

    const replay = reduceAppState(createInitialAppState(), { type: AppActionType.StartReplay });
    expect(getActionAvailability(replay, AppActionType.StartRecording)).toEqual([BlockReason.ReplayNotStopped, false]);
    expect(getActionAvailability(replay, AppActionType.PlayLive)).toEqual([BlockReason.ReplayNotStopped, false]);
    expect(getActionAvailability(replay, AppActionType.StartReplay)).toEqual([BlockReason.ReplayNotStopped, false]);
  });

  it("切换录音必须先停止当前回放，停止后恢复现场能力且不恢复曲谱会话", () => {
    const scoreState = reduceAppState(withScore(), { type: AppActionType.StartScore });
    const stoppedScore = reduceAppState(scoreState, { type: AppActionType.StopScore });
    const replay = reduceAppState(stoppedScore, { type: AppActionType.StartReplay });
    const paused = reduceAppState(replay, { type: AppActionType.PauseReplay });
    expect(paused.phase).toBe(AppPhase.ReplayPaused);
    expect(getActionAvailability(paused, AppActionType.StartReplay)).toEqual([BlockReason.ReplayNotStopped, false]);
    const stopped = reduceAppState(paused, { type: AppActionType.StopReplay });
    expect(isSimulatorIdle(stopped)).toBe(true);
    expect(stopped.scoreSessionActive).toBe(false);
    expect(getActionAvailability(stopped, AppActionType.StartReplay)).toEqual([null, true]);
  });

  it("录制完成进入命名保存态，保存前不允许新录制", () => {
    const recording = reduceAppState(createInitialAppState(), { type: AppActionType.StartRecording });
    const finish = reduceAppState(recording, { type: AppActionType.FinishRecording });
    expect(finish.phase).toBe(AppPhase.RecordingFinish);
    expect(finish.hasPendingRecording).toBe(true);
    expect(getActionAvailability(finish, AppActionType.StartRecording)).toEqual([BlockReason.RecordingPending, false]);
    const saved = reduceAppState(finish, { type: AppActionType.SaveRecording });
    expect(saved.hasPendingRecording).toBe(false);
    expect(getActionAvailability(saved, AppActionType.StartRecording)).toEqual([null, true]);
  });

  it("录制与回放期间锁定曲谱移除与导入", () => {
    const recording = reduceAppState(withScore(), { type: AppActionType.StartRecording });
    expect(getActionAvailability(recording, AppActionType.RemoveScore)).toEqual([BlockReason.LiveRecording, false]);
    const replay = reduceAppState(withScore(), { type: AppActionType.StartReplay });
    expect(getActionAvailability(replay, AppActionType.RemoveScore)).toEqual([BlockReason.ReplayNotStopped, false]);
  });
});
