import { useCallback, useEffect, useRef, useState } from "react";
import type { MutableRefObject } from "react";
import {
  AppActionType, AppPhase, SCORE_COUNTDOWN_MS, ScoreCountdownSource, createScoreCountdownRequest,
  getCountdownDigit, getCountdownRemainingMs, isCountdownFinished, isCountdownRequestValid, prepareCountdownSession,
} from "../../app/index.ts";
import type { AppAction, AppState, ScoreCountdownRequest, ScoreSessionState, ScoreTargetGroup } from "../../app/index.ts";
import type { RangePracticeConfigState } from "../model/types.ts";
import { cancelSessionForCountdown, completeSessionForCountdown } from "../model/score-transitions.ts";

// 统一 3 秒倒计时 hook：performance.now 驱动的单一 RAF 循环；完成、取消与失效全部经过 reducer 校验完整 request。

export interface ScoreCountdownDeps {
  readonly phase: AppPhase;
  readonly appStateRef: MutableRefObject<AppState>;
  readonly sessionRef: MutableRefObject<ScoreSessionState>;
  readonly getActiveGroups: () => readonly ScoreTargetGroup[];
  readonly rangeConfigRef: MutableRefObject<RangePracticeConfigState | null>;
  readonly dispatchApp: (action: AppAction) => AppState;
  readonly applySession: (next: ScoreSessionState) => void;
  readonly applyRangeConfig: (next: RangePracticeConfigState | null) => void;
  readonly onSessionRunChanged: () => void;
  readonly onClearTransient: () => void;
}


export interface ScoreCountdownController {
  readonly countdownDigit: number | null;
  readonly beginCountdown: (source: ScoreCountdownSource, explicitSessionId?: number) => boolean;
  readonly cancelCountdown: () => void;
}

export function useScoreCountdown(deps: ScoreCountdownDeps): ScoreCountdownController {
  const depsRef = useRef(deps);
  depsRef.current = deps;

  const [digitState, setDigitState] = useState<number | null>(null);
  const lastDigitRef = useRef<number | null>(null);

  const clearDigit = useCallback((): void => {
    lastDigitRef.current = null;
    setDigitState(null);
  }, []);

  const cancelCountdown = useCallback((): void => {
    const d = depsRef.current;
    const st = d.appStateRef.current;
    const req = st.countdownRequest;
    if (st.phase !== AppPhase.ScoreCountdown || req === null) {
      return;
    }
    const cancelled = cancelSessionForCountdown({
      session: d.sessionRef.current,
      request: req,
      rangeConfig: d.rangeConfigRef.current,
    });
    const nextSt = d.dispatchApp({
      type: AppActionType.CancelScoreCountdown,
      request: req,
      requestId: req.requestId,
    });
    if (nextSt.countdownRequest !== null) {
      return;
    }
    clearDigit();
    d.onClearTransient();
    d.applySession(cancelled.session);
    if (cancelled.rangeConfig !== d.rangeConfigRef.current) {
      d.applyRangeConfig(cancelled.rangeConfig);
    }
    d.onSessionRunChanged();
  }, [clearDigit]);

  const completeCountdown = useCallback((req: ScoreCountdownRequest): void => {
    const d = depsRef.current;
    // 请求失效时清理本请求的数字与会话状态，避免每帧空转残留；
    // 若已被新请求替换，则只退出，不误取消新请求。
    const cleanupIfStillActive = (): void => {
      const current = d.appStateRef.current;
      if (
        current.phase === AppPhase.ScoreCountdown
        && current.countdownRequest?.requestId === req.requestId
      ) {
        cancelCountdown();
      }
    };
    // 完成前完整核对请求编号、会话编号、模式、来源与时间戳，过期请求不改状态也不发声。
    if (!isCountdownRequestValid(d.appStateRef.current, req)) {
      cleanupIfStillActive();
      return;
    }
    const nextSession = completeSessionForCountdown({
      session: d.sessionRef.current,
      request: req,
      activeGroups: d.getActiveGroups(),
    });
    const nextSt = d.dispatchApp({ type: AppActionType.CompleteScoreCountdown, request: req });
    if (nextSt.phase !== AppPhase.ScorePlaying || nextSt.countdownRequest !== null) {
      cleanupIfStillActive();
      return;
    }
    clearDigit();
    d.applySession(nextSession);
    d.onSessionRunChanged();
  }, [cancelCountdown, clearDigit]);

  const beginCountdown = useCallback((source: ScoreCountdownSource, explicitSessionId?: number): boolean => {
    const d = depsRef.current;
    const st = d.appStateRef.current;
    const activeGroups = d.getActiveGroups();
    if (!st.scoreLoaded || activeGroups.length === 0 || st.phase === AppPhase.ScoreCountdown) {
      return false;
    }
    const request = createScoreCountdownRequest({
      sessionId: explicitSessionId ?? st.scoreSessionId,
      mode: st.followMode,
      source,
      startedAtMs: performance.now(),
    });
    const nextSt = d.dispatchApp({ type: AppActionType.RequestScoreCountdown, request });
    if (nextSt.phase !== AppPhase.ScoreCountdown || nextSt.countdownRequest?.requestId !== request.requestId) {
      return false;
    }
    const prepared = prepareCountdownSession(
      { ...d.sessionRef.current, mode: st.followMode },
      request,
      0,
    );
    d.onClearTransient();
    d.applySession(prepared);
    lastDigitRef.current = getCountdownDigit(SCORE_COUNTDOWN_MS);
    setDigitState(lastDigitRef.current);
    return true;
  }, []);

  useEffect(() => {
    let raf = 0;
    const tick = (): void => {
      const st = depsRef.current.appStateRef.current;
      const req = st.countdownRequest;
      if (st.phase !== AppPhase.ScoreCountdown || req === null) {
        if (lastDigitRef.current !== null) {
          clearDigit();
        }
      } else {
        const remainingMs = getCountdownRemainingMs(req, performance.now());
        if (isCountdownFinished(remainingMs)) {
          completeCountdown(req);
        } else {
          const digit = getCountdownDigit(remainingMs);
          if (digit !== lastDigitRef.current) {
            lastDigitRef.current = digit;
            setDigitState(digit);
          }
        }
      }
      raf = window.requestAnimationFrame(tick);
    };
    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, [clearDigit, completeCountdown]);

  const activeNow = deps.phase === AppPhase.ScoreCountdown && digitState !== null;
  return {
    countdownDigit: activeNow ? digitState : null,
    beginCountdown,
    cancelCountdown,
  };
}
