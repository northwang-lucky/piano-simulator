// 纯 TypeScript 应用状态机：所有锁定规则集中在这里，界面只消费状态与动作。

export enum AppPhase {
  IdleNoScore = "idleNoScore",
  IdleWithScore = "idleWithScore",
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
  Free = "free",
  Wait = "wait",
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
  readonly scoreProgress: number;
  readonly scoreSessionActive: boolean;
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
}

export type ActionAvailabilityResult = [err: BlockReason | null, allowed: boolean];

export function createInitialAppState(): AppState {
  return {
    phase: AppPhase.IdleNoScore,
    scoreLoaded: false,
    scoreProgress: 0,
    scoreSessionActive: false,
    recordingActive: false,
    replayActive: false,
    exporting: false,
    hasPendingRecording: false,
    removeScoreConfirmOpen: false,
    followMode: FollowMode.Free,
  };
}

/** 空闲判定：未现场录制、曲谱停止且进度归零、无未停止回放。 */
export function getIdleBlockReason(state: AppState): BlockReason | null {
  if (state.recordingActive) {
    return BlockReason.LiveRecording;
  }
  if (state.scoreSessionActive || state.scoreProgress > 0) {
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

export function getActionAvailability(state: AppState, action: AppActionType): ActionAvailabilityResult {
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

export function reduceAppState(state: AppState, action: AppAction): AppState {
  const [err, allowed] = getActionAvailability(state, action.type);
  if (err !== null || !allowed) {
    return state;
  }
  switch (action.type) {
    case AppActionType.LoadScore:
      return { ...state, phase: AppPhase.IdleWithScore, scoreLoaded: true };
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
        scoreProgress: 0,
        scoreSessionActive: false,
        removeScoreConfirmOpen: false,
      };
    case AppActionType.SetFollowMode:
      return action.mode === undefined ? state : { ...state, followMode: action.mode };
    case AppActionType.StartScore:
      return { ...state, phase: AppPhase.ScorePlaying, scoreSessionActive: true };
    case AppActionType.PauseScore:
      return state.phase === AppPhase.ScorePlaying
        ? { ...state, phase: AppPhase.ScorePaused }
        : state;
    case AppActionType.ResumeScore:
      return state.phase === AppPhase.ScorePaused
        ? { ...state, phase: AppPhase.ScorePlaying }
        : state;
    case AppActionType.PlayLive:
      return state;
    case AppActionType.StopScore:
      return state.scoreSessionActive
        ? { ...state, phase: idlePhase(state.scoreLoaded), scoreSessionActive: false, scoreProgress: 0 }
        : state;
    case AppActionType.StartRecording:
      return { ...state, phase: AppPhase.LiveRecording, recordingActive: true };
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
      return { ...state, phase: AppPhase.ReplayPlaying, replayActive: true };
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
            scoreProgress: 0,
          }
        : state;
    case AppActionType.StartExport:
      return { ...state, phase: AppPhase.Exporting, exporting: true };
    case AppActionType.FinishExport:
      return state.exporting
        ? { ...state, phase: idlePhase(state.scoreLoaded), exporting: false }
        : state;
  }
}
