// 纯 TypeScript 应用状态机：所有锁定规则集中在这里，界面只消费状态与动作。

export enum AppPhase {
  IdleNoScore = "idleNoScore",
  IdleWithScore = "idleWithScore",
  ScoreCountdown = "scoreCountdown",
  ScorePlaying = "scorePlaying",
  ScorePaused = "scorePaused",
  LiveRecording = "liveRecording",
  RecordingFinish = "recordingFinish",
  ReplayPlaying = "replayPlaying",
  ReplayPaused = "replayPaused",
  ReplaySeeking = "replaySeeking",
  Exporting = "exporting",
}

export enum FollowMode {
  Auto = "auto",
  Free = "free",
  Wait = "wait",
  Range = "range",
}

/** 等待类模式由用户目标判定推进；自由跟弹与自动演奏由曲谱时钟推进。 */
export function isWaitDrivenMode(mode: FollowMode): boolean {
  return mode === FollowMode.Wait || mode === FollowMode.Range;
}

/** 使用曲谱时钟推进的模式集合，与等待类模式互补。 */
export function usesScoreClock(mode: FollowMode): boolean {
  return mode === FollowMode.Auto || mode === FollowMode.Free;
}

export enum ScoreCountdownSource {
  Play = "play",
  Resume = "resume",
  Restart = "restart",
}

/** 启动倒计时的唯一请求令牌：完成时由 reducer 核对会话编号、模式和请求编号。 */
export interface ScoreCountdownRequest {
  readonly requestId: string;
  readonly sessionId: number;
  readonly mode: FollowMode;
  readonly source: ScoreCountdownSource;
  readonly startedAtMs: number;
}

export enum BlockReason {
  LiveRecording = "liveRecording",
  ScoreSessionNotStopped = "scoreSessionNotStopped",
  ReplayNotStopped = "replayNotStopped",
  NoScoreLoaded = "noScoreLoaded",
  RecordingPending = "recordingPending",
  Exporting = "exporting",
  ConfirmationRequired = "confirmationRequired",
}

export enum AppActionType {
  LoadScore = "loadScore",
  OpenRemoveScoreConfirm = "openRemoveScoreConfirm",
  CancelRemoveScoreConfirm = "cancelRemoveScoreConfirm",
  ConfirmRemoveScore = "confirmRemoveScore",
  RemoveScore = "removeScore",
  SetFollowMode = "setFollowMode",
  StartScore = "startScore",
  PauseScore = "pauseScore",
  ResumeScore = "resumeScore",
  StopScore = "stopScore",
  RequestScoreCountdown = "requestScoreCountdown",
  CompleteScoreCountdown = "completeScoreCountdown",
  CancelScoreCountdown = "cancelScoreCountdown",
  AdvanceScoreSession = "advanceScoreSession",
  SetScoreSessionId = "setScoreSessionId",
  PlayLive = "playLive",
  StartRecording = "startRecording",
  FinishRecording = "finishRecording",
  SaveRecording = "saveRecording",
  DiscardRecording = "discardRecording",
  StartReplay = "startReplay",
  PauseReplay = "pauseReplay",
  ResumeReplay = "resumeReplay",
  SeekReplay = "seekReplay",
  StopReplay = "stopReplay",
  ReplayFinished = "replayFinished",
  StartExport = "startExport",
  FinishExport = "finishExport",
}

export interface AppState {
  readonly phase: AppPhase;
  readonly scoreLoaded: boolean;
  readonly scoreSessionActive: boolean;
  /** 单调递增的曲谱会话编号，倒计时与自动调度都按它失效 */
  readonly scoreSessionId: number;
  readonly countdownRequest: ScoreCountdownRequest | null;
  readonly recordingActive: boolean;
  readonly replayActive: boolean;
  readonly exporting: boolean;
  readonly hasPendingRecording: boolean;
  readonly removeScoreConfirmOpen: boolean;
  readonly followMode: FollowMode;
}

export interface AppAction {
  readonly type: AppActionType;
  readonly mode?: FollowMode;
  readonly request?: ScoreCountdownRequest;
  readonly requestId?: string;
  readonly sessionId?: number;
}

export type ActionAvailabilityResult = [err: BlockReason | null, allowed: boolean];

const COUNTDOWN_SOURCE_PHASES: Readonly<Record<ScoreCountdownSource, readonly AppPhase[]>> = {
  [ScoreCountdownSource.Play]: [AppPhase.IdleWithScore],
  [ScoreCountdownSource.Resume]: [AppPhase.ScorePaused],
  [ScoreCountdownSource.Restart]: [AppPhase.IdleWithScore, AppPhase.ScorePlaying, AppPhase.ScorePaused],
};

const COUNTDOWN_ACTIONS: ReadonlySet<AppActionType> = new Set([
  AppActionType.RequestScoreCountdown,
  AppActionType.CompleteScoreCountdown,
  AppActionType.CancelScoreCountdown,
  AppActionType.AdvanceScoreSession,
  AppActionType.SetScoreSessionId,
]);

export function createInitialAppState(): AppState {
  return {
    phase: AppPhase.IdleNoScore,
    scoreLoaded: false,
    scoreSessionActive: false,
    scoreSessionId: 0,
    countdownRequest: null,
    recordingActive: false,
    replayActive: false,
    exporting: false,
    hasPendingRecording: false,
    removeScoreConfirmOpen: false,
    followMode: FollowMode.Free,
  };
}

/** 空闲判定：未现场录制、曲谱会话已停止、无未停止回放；停止态倒计时仍属于空闲。 */
export function getIdleBlockReason(state: AppState): BlockReason | null {
  if (state.recordingActive) {
    return BlockReason.LiveRecording;
  }
  if (state.scoreSessionActive) {
    return BlockReason.ScoreSessionNotStopped;
  }
  if (state.replayActive) {
    return BlockReason.ReplayNotStopped;
  }
  return null;
}

export function isSimulatorIdle(state: AppState): boolean {
  return getIdleBlockReason(state) === null;
}

/** 完整校验倒计时请求：阶段、请求编号、会话编号、模式与来源全部一致才有效。 */
export function isCountdownRequestValid(
  state: AppState,
  request: ScoreCountdownRequest | undefined,
): request is ScoreCountdownRequest {
  if (request === undefined || state.phase !== AppPhase.ScoreCountdown || state.countdownRequest === null) {
    return false;
  }
  const active = state.countdownRequest;
  return request.requestId.length > 0
    && Number.isFinite(request.startedAtMs)
    && request.requestId === active.requestId
    && request.sessionId === active.sessionId
    && request.source === active.source
    && request.mode === active.mode
    && request.startedAtMs === active.startedAtMs
    && request.sessionId === state.scoreSessionId
    && request.mode === state.followMode;
}

/** 按请求编号取消：同样校验会话编号与模式，避免过期令牌生效。 */
export function isCountdownRequestIdValid(state: AppState, requestId: string | undefined): boolean {
  if (requestId === undefined || requestId.length === 0 || state.phase !== AppPhase.ScoreCountdown) {
    return false;
  }
  const active = state.countdownRequest;
  if (active === null || active.requestId !== requestId) {
    return false;
  }
  return active.sessionId === state.scoreSessionId && active.mode === state.followMode;
}

export function getActionAvailability(state: AppState, action: AppActionType): ActionAvailabilityResult {
  if (COUNTDOWN_ACTIONS.has(action)) {
    return [null, true];
  }
  switch (action) {
    case AppActionType.StartReplay: {
      const reason = getIdleBlockReason(state);
      return reason === null ? [null, true] : [reason, false];
    }
    case AppActionType.StartRecording: {
      if (state.replayActive) {
        return [BlockReason.ReplayNotStopped, false];
      }
      if (state.exporting) {
        return [BlockReason.Exporting, false];
      }
      if (state.hasPendingRecording) {
        return [BlockReason.RecordingPending, false];
      }
      return [null, true];
    }
    case AppActionType.PlayLive: {
      if (state.replayActive) {
        return [BlockReason.ReplayNotStopped, false];
      }
      if (state.exporting) {
        return [BlockReason.Exporting, false];
      }
      return [null, true];
    }
    case AppActionType.LoadScore:
    case AppActionType.OpenRemoveScoreConfirm: {
      if (action === AppActionType.OpenRemoveScoreConfirm && !state.scoreLoaded) {
        return [BlockReason.NoScoreLoaded, false];
      }
      if (state.recordingActive) {
        return [BlockReason.LiveRecording, false];
      }
      if (state.replayActive) {
        return [BlockReason.ReplayNotStopped, false];
      }
      if (state.exporting) {
        return [BlockReason.Exporting, false];
      }
      return [null, true];
    }
    case AppActionType.RemoveScore: {
      const reason = getActionAvailability(state, AppActionType.OpenRemoveScoreConfirm)[0];
      if (reason !== null) {
        return [reason, false];
      }
      if (!state.removeScoreConfirmOpen) {
        return [BlockReason.ConfirmationRequired, false];
      }
      return [null, true];
    }
    case AppActionType.StartScore: {
      if (!state.scoreLoaded) {
        return [BlockReason.NoScoreLoaded, false];
      }
      if (state.phase === AppPhase.ScoreCountdown) {
        return [BlockReason.ScoreSessionNotStopped, false];
      }
      if (state.recordingActive) {
        return [BlockReason.LiveRecording, false];
      }
      if (state.replayActive) {
        return [BlockReason.ReplayNotStopped, false];
      }
      if (state.exporting) {
        return [BlockReason.Exporting, false];
      }
      return [null, true];
    }
    case AppActionType.StartExport: {
      if (state.exporting) {
        return [BlockReason.Exporting, false];
      }
      return [null, true];
    }
    default:
      return [null, true];
  }
}

function idlePhase(scoreLoaded: boolean): AppPhase {
  return scoreLoaded ? AppPhase.IdleWithScore : AppPhase.IdleNoScore;
}

/** 只有进出区间练习或倒计时中切模式才停止归零；其余模式互切保留播放/暂停态与活跃状态。 */
function reduceSetFollowMode(state: AppState, mode: FollowMode | undefined): AppState {
  if (mode === undefined) {
    return state;
  }
  const stopsSession = state.followMode === FollowMode.Range
    || mode === FollowMode.Range
    || state.phase === AppPhase.ScoreCountdown;
  return {
    ...state,
    phase: stopsSession ? idlePhase(state.scoreLoaded) : state.phase,
    followMode: mode,
    scoreSessionActive: stopsSession ? false : state.scoreSessionActive,
    countdownRequest: null,
    scoreSessionId: state.scoreSessionId + 1,
  };
}

function reduceCountdownAction(state: AppState, action: AppAction): AppState {
  switch (action.type) {
    case AppActionType.RequestScoreCountdown: {
      const request = action.request;
      if (
        request === undefined
        || request.requestId.length === 0
        || !Number.isFinite(request.startedAtMs)
        || state.recordingActive
        || state.replayActive
        || state.exporting
        || request.sessionId !== state.scoreSessionId
        || request.mode !== state.followMode
      ) {
        return state;
      }
      if (!COUNTDOWN_SOURCE_PHASES[request.source].includes(state.phase)) {
        return state;
      }
      return {
        ...state,
        phase: AppPhase.ScoreCountdown,
        countdownRequest: request,
        // 继续倒计时沿用暂停会话的活跃状态；停止态播放与重新开始仍为非活跃。
        scoreSessionActive: request.source === ScoreCountdownSource.Resume,
      };
    }
    case AppActionType.CompleteScoreCountdown: {
      if (!isCountdownRequestValid(state, action.request)) {
        return state;
      }
      const request = action.request;
      return {
        ...state,
        phase: AppPhase.ScorePlaying,
        scoreSessionActive: true,
        countdownRequest: null,
        scoreSessionId: request.source === ScoreCountdownSource.Resume
          ? state.scoreSessionId
          : state.scoreSessionId + 1,
      };
    }
    case AppActionType.CancelScoreCountdown: {
      const isResume = isCountdownRequestValid(state, action.request)
        ? action.request.source === ScoreCountdownSource.Resume
        : state.countdownRequest?.source === ScoreCountdownSource.Resume
          && isCountdownRequestIdValid(state, action.requestId);
      if (
        !isCountdownRequestValid(state, action.request)
        && !isCountdownRequestIdValid(state, action.requestId)
      ) {
        return state;
      }
      return {
        ...state,
        phase: isResume ? AppPhase.ScorePaused : idlePhase(state.scoreLoaded),
        scoreSessionActive: isResume,
        countdownRequest: null,
        scoreSessionId: isResume ? state.scoreSessionId : state.scoreSessionId + 1,
      };
    }
    case AppActionType.AdvanceScoreSession:
      return {
        ...state,
        scoreSessionId: action.sessionId ?? state.scoreSessionId + 1,
        countdownRequest: null,
      };
    case AppActionType.SetScoreSessionId:
      return {
        ...state,
        scoreSessionId: action.sessionId ?? state.scoreSessionId + 1,
        countdownRequest: null,
      };
    default:
      return state;
  }
}

export function reduceAppState(state: AppState, action: AppAction): AppState {
  if (COUNTDOWN_ACTIONS.has(action.type)) {
    return reduceCountdownAction(state, action);
  }
  const [err, allowed] = getActionAvailability(state, action.type);
  if (err !== null || !allowed) {
    return state;
  }
  switch (action.type) {
    case AppActionType.LoadScore:
      return {
        ...state,
        phase: AppPhase.IdleWithScore,
        scoreLoaded: true,
        scoreSessionActive: false,
        countdownRequest: null,
        scoreSessionId: state.scoreSessionId + 1,
      };
    case AppActionType.OpenRemoveScoreConfirm:
      return { ...state, removeScoreConfirmOpen: true };
    case AppActionType.CancelRemoveScoreConfirm:
      return { ...state, removeScoreConfirmOpen: false };
    case AppActionType.ConfirmRemoveScore:
    case AppActionType.RemoveScore:
      return {
        ...state,
        phase: AppPhase.IdleNoScore,
        scoreLoaded: false,
        scoreSessionActive: false,
        countdownRequest: null,
        scoreSessionId: state.scoreSessionId + 1,
        removeScoreConfirmOpen: false,
      };
    case AppActionType.SetFollowMode:
      return reduceSetFollowMode(state, action.mode);
    case AppActionType.StartScore:
      return {
        ...state,
        phase: AppPhase.ScorePlaying,
        scoreSessionActive: true,
        countdownRequest: null,
        scoreSessionId: state.scoreSessionId + 1,
      };
    case AppActionType.PauseScore:
      return state.phase === AppPhase.ScorePlaying
        ? { ...state, phase: AppPhase.ScorePaused, countdownRequest: null }
        : state;
    case AppActionType.ResumeScore:
      return state.phase === AppPhase.ScorePaused
        ? { ...state, phase: AppPhase.ScorePlaying, countdownRequest: null }
        : state;
    case AppActionType.StopScore:
      return state.phase === AppPhase.ScorePlaying
        || state.phase === AppPhase.ScorePaused
        || state.phase === AppPhase.ScoreCountdown
        || state.scoreSessionActive
        ? {
            ...state,
            phase: idlePhase(state.scoreLoaded),
            scoreSessionActive: false,
            countdownRequest: null,
            scoreSessionId: state.scoreSessionId + 1,
          }
        : state;
    case AppActionType.PlayLive:
      return state;
    case AppActionType.StartRecording:
      return {
        ...state,
        phase: AppPhase.LiveRecording,
        recordingActive: true,
        countdownRequest: null,
      };
    case AppActionType.FinishRecording:
      return state.recordingActive
        ? {
            ...state,
            phase: AppPhase.RecordingFinish,
            recordingActive: false,
            hasPendingRecording: true,
          }
        : state;
    case AppActionType.SaveRecording:
    case AppActionType.DiscardRecording:
      return state.hasPendingRecording
        ? { ...state, phase: idlePhase(state.scoreLoaded), hasPendingRecording: false }
        : state;
    case AppActionType.StartReplay:
      return {
        ...state,
        phase: AppPhase.ReplayPlaying,
        replayActive: true,
        scoreSessionActive: false,
        countdownRequest: null,
      };
    case AppActionType.PauseReplay:
      return state.phase === AppPhase.ReplayPlaying
        ? { ...state, phase: AppPhase.ReplayPaused }
        : state;
    case AppActionType.ResumeReplay:
      return state.phase === AppPhase.ReplayPaused || state.phase === AppPhase.ReplaySeeking
        ? { ...state, phase: AppPhase.ReplayPlaying }
        : state;
    case AppActionType.SeekReplay:
      return state.replayActive
        ? { ...state, phase: AppPhase.ReplaySeeking }
        : state;
    case AppActionType.StopReplay:
    case AppActionType.ReplayFinished:
      return state.replayActive
        ? {
            ...state,
            phase: idlePhase(state.scoreLoaded),
            replayActive: false,
            scoreSessionActive: false,
            countdownRequest: null,
          }
        : state;
    case AppActionType.StartExport:
      return { ...state, phase: AppPhase.Exporting, exporting: true };
    case AppActionType.FinishExport:
      return state.exporting
        ? { ...state, phase: idlePhase(state.scoreLoaded), exporting: false }
        : state;
    default:
      return state;
  }
}
