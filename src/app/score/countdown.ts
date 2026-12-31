import {
  FollowMode,
  ScoreCountdownSource,
  isCountdownRequestIdValid,
  isCountdownRequestValid,
  type ScoreCountdownRequest,
} from "../state/state.ts";
import { ScoreTransportStatus, type ScoreSessionState } from "./score-session.ts";

// 统一 3 秒倒计时：单调时钟换算剩余毫秒与数字，到点只完成一次，过期请求不改变状态。

export const SCORE_COUNTDOWN_MS = 3000;
export const SCORE_COUNTDOWN_STEP_MS = 1000;
export const SCORE_COUNTDOWN_MAX_DIGIT = 3;
export const SCORE_COUNTDOWN_FINISHED_DIGIT = 0;

const REQUEST_ID_PREFIX = "score-countdown";
let requestSequence = 0;

export interface CreateScoreCountdownRequestParams {
  readonly sessionId: number;
  readonly mode: FollowMode;
  readonly source: ScoreCountdownSource;
  readonly startedAtMs: number;
}

export { isCountdownRequestValid, isCountdownRequestIdValid };
export type { ScoreCountdownRequest };

/** 生成唯一请求编号，供取消与完成做令牌比对。 */
export function createScoreCountdownRequest(
  params: CreateScoreCountdownRequestParams,
): ScoreCountdownRequest {
  requestSequence += 1;
  return {
    requestId: `${REQUEST_ID_PREFIX}-${params.sessionId}-${requestSequence}`,
    sessionId: params.sessionId,
    mode: params.mode,
    source: params.source,
    startedAtMs: params.startedAtMs,
  };
}

/** 按单调时钟计算剩余毫秒；跨后台的大跳变直接归零，不串联多个定时器。 */
export function getCountdownRemainingMs(request: ScoreCountdownRequest, nowMs: number): number {
  return Math.max(0, request.startedAtMs + SCORE_COUNTDOWN_MS - nowMs);
}

/** 3000..2001 显示 3，2000..1001 显示 2，1000..1 显示 1，到点显示 0。 */
export function getCountdownDigit(remainingMs: number): number {
  if (remainingMs <= 0) {
    return SCORE_COUNTDOWN_FINISHED_DIGIT;
  }
  return Math.min(SCORE_COUNTDOWN_MAX_DIGIT, Math.ceil(remainingMs / SCORE_COUNTDOWN_STEP_MS));
}

export function isCountdownFinished(remainingMs: number): boolean {
  return remainingMs <= 0;
}

/** 倒计时期间底层传输状态：播放与重开为停止态，继续为暂停态。 */
export function getCountdownUnderlyingStatus(request: ScoreCountdownRequest): ScoreTransportStatus {
  return request.source === ScoreCountdownSource.Resume
    ? ScoreTransportStatus.Paused
    : ScoreTransportStatus.Stopped;
}

/** 请求时先定位起点；继续请求保留原位置与轮次。 */
export function prepareCountdownSession(
  session: ScoreSessionState,
  request: ScoreCountdownRequest,
  startPosition = 0,
): ScoreSessionState {
  if (request.source === ScoreCountdownSource.Resume) {
    return session;
  }
  return {
    ...session,
    status: ScoreTransportStatus.Stopped,
    targetIndex: 0,
    position: startPosition,
  };
}

/** 取消播放或重开倒计时统一回到停止态、位置 0、目标第 1 组；取消继续保留原进度。 */
export function cancelCountdownSession(
  session: ScoreSessionState,
  request: ScoreCountdownRequest,
): ScoreSessionState {
  if (request.source === ScoreCountdownSource.Resume) {
    return { ...session, status: ScoreTransportStatus.Paused };
  }
  return { ...session, status: ScoreTransportStatus.Stopped, targetIndex: 0, position: 0 };
}

/** 倒计时完成后只切换底层传输状态，位置与目标索引由已完成时的会话决定。 */
export function completeCountdownSession(
  session: ScoreSessionState,
  request: ScoreCountdownRequest,
): ScoreSessionState {
  return { ...session, status: ScoreTransportStatus.Playing };
}
