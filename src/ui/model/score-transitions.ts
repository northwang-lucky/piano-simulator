import {
  AppPhase, FollowMode, ScoreCountdownSource, ScoreTransportStatus, cancelCountdownSession, commitRangePracticeAdvance,
  commitScoreAdvance, completeCountdownSession, getRangeStartPosition, stopScoreSession,
} from "../../app/index.ts";
import type {
  ScoreCountdownRequest, ScoreInputResult, ScoreSessionState, ScoreTargetGroup,
} from "../../app/index.ts";
import type { RangePracticeConfigState } from "./types.ts";

// 曲谱会话纯转换：倒计时完成/取消、模式切换、等待类推进与区间循环都在这里算出下一份会话，hook 只负责应用与派发。

export interface CompleteSessionForCountdownParams {
  readonly session: ScoreSessionState;
  readonly request: ScoreCountdownRequest;
  readonly activeGroups: readonly ScoreTargetGroup[];
}

/** 倒计时完成后的会话：继续保留原位置与目标；播放/重开定位起点，区间定位区间首组。 */
export function completeSessionForCountdown(params: CompleteSessionForCountdownParams): ScoreSessionState {
  const { session, request, activeGroups } = params;
  const base = completeCountdownSession(session, request);
  if (request.source === ScoreCountdownSource.Resume) {
    return { ...base, targetCount: activeGroups.length };
  }
  const position = request.mode === FollowMode.Range ? getRangeStartPosition(activeGroups) : 0;
  return { ...base, mode: request.mode, position, targetIndex: 0, targetCount: activeGroups.length };
}

export interface CancelSessionForCountdownParams {
  readonly session: ScoreSessionState;
  readonly request: ScoreCountdownRequest;
  readonly rangeConfig: RangePracticeConfigState | null;
}

export interface CancelSessionForCountdownResult {
  readonly session: ScoreSessionState;
  readonly rangeConfig: RangePracticeConfigState | null;
}

/** 取消倒计时：继续回暂停态并保留进度；播放与重开回停止态、position 0、目标第 1 组。 */
export function cancelSessionForCountdown(params: CancelSessionForCountdownParams): CancelSessionForCountdownResult {
  const session = cancelCountdownSession(params.session, params.request);
  const rangeConfig = session.mode === FollowMode.Range && params.rangeConfig !== null
    ? { ...params.rangeConfig, round: 1, loopFeedback: false }
    : params.rangeConfig;
  return { session, rangeConfig };
}

export interface SwitchSessionModeParams {
  readonly session: ScoreSessionState;
  readonly nextMode: FollowMode;
  readonly appPhase: AppPhase;
  readonly allGroups: readonly ScoreTargetGroup[];
}

export interface SwitchSessionModeResult {
  readonly session: ScoreSessionState;
  readonly rangeConfig: RangePracticeConfigState | null;
}

/** 模式切换：普通非区间模式互切保留目标与播放/暂停状态；切出区间或倒计时中切模式停止归零。 */
export function switchSessionMode(params: SwitchSessionModeParams): SwitchSessionModeResult {
  const { session, nextMode, appPhase, allGroups } = params;
  if (nextMode === FollowMode.Range) {
    return {
      session: { status: ScoreTransportStatus.Stopped, mode: nextMode, position: 0, targetIndex: 0, targetCount: 0 },
      rangeConfig: null,
    };
  }
  const stopsSession = session.mode === FollowMode.Range || appPhase === AppPhase.ScoreCountdown;
  if (stopsSession) {
    return {
      session: { status: ScoreTransportStatus.Stopped, mode: nextMode, position: 0, targetIndex: 0, targetCount: allGroups.length },
      rangeConfig: null,
    };
  }
  return {
    session: { ...session, mode: nextMode, targetCount: allGroups.length },
    rangeConfig: null,
  };
}

export interface AdvanceWaitSessionParams {
  readonly session: ScoreSessionState;
  readonly activeGroups: readonly ScoreTargetGroup[];
  readonly result: ScoreInputResult;
  readonly rangeConfig: RangePracticeConfigState | null;
  readonly scoreSessionId: number;
}

export interface AdvanceWaitSessionResult {
  readonly session: ScoreSessionState;
  readonly rangeConfig: RangePracticeConfigState | null;
  readonly looped: boolean;
  readonly stopSession: boolean;
  /** 区间循环时为已计算好的下一个 scoreSessionId（供 AdvanceScoreSession 使用），其余为 null。 */
  readonly nextScoreSessionId: number | null;
}

/** 等待与区间按键推进：区间末组只循环（Playing、轮次+1、不停止不倒计时），其余按普通推进处理。 */
export function advanceWaitSession(params: AdvanceWaitSessionParams): AdvanceWaitSessionResult {
  const { session, activeGroups, result, rangeConfig, scoreSessionId } = params;
  if (session.mode === FollowMode.Range) {
    const outcome = commitRangePracticeAdvance({
      session,
      rangeGroups: activeGroups,
      result,
      round: rangeConfig?.round ?? 1,
      sessionId: scoreSessionId,
    });
    if (outcome.looped) {
      const baseConfig = rangeConfig ?? { startBar: 1, endBar: 1, round: 1, loopFeedback: false };
      return {
        session: outcome.session,
        rangeConfig: { ...baseConfig, round: outcome.round, loopFeedback: true },
        looped: true,
        stopSession: false,
        nextScoreSessionId: outcome.sessionId,
      };
    }
    const nextConfig = rangeConfig !== null && outcome.session.targetIndex !== session.targetIndex
      ? { ...rangeConfig, loopFeedback: false }
      : rangeConfig;
    return { session: outcome.session, rangeConfig: nextConfig, looped: false, stopSession: false, nextScoreSessionId: null };
  }

  const advanced = commitScoreAdvance(session, activeGroups, result);
  const shouldStop = result.finished || advanced.status === ScoreTransportStatus.Stopped;
  return {
    session: shouldStop ? stopScoreSession(advanced) : advanced,
    rangeConfig: null,
    looped: false,
    stopSession: shouldStop,
    nextScoreSessionId: null,
  };
}

