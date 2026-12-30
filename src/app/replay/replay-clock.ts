// 回放时钟：播放位置由锚点和音频时钟计算，暂停固定位置，停止归零。

export enum ReplayStatus {
  Playing = "playing",
  Paused = "paused",
  Stopped = "stopped",
}

export interface ReplayClockState {
  readonly status: ReplayStatus;
  readonly anchorPosition: number;
  readonly anchorTime: number;
  readonly duration: number;
}

export function createReplayClock(duration: number): ReplayClockState {
  return {
    status: ReplayStatus.Stopped,
    anchorPosition: 0,
    anchorTime: 0,
    duration: Math.max(0, duration),
  };
}

export function replayPosition(state: ReplayClockState, clockNow: number): number {
  if (state.status !== ReplayStatus.Playing) {
    return state.anchorPosition;
  }
  const elapsed = Math.max(0, clockNow - state.anchorTime);
  return Math.min(state.duration, state.anchorPosition + elapsed);
}

export function startReplayClock(state: ReplayClockState, clockNow: number): ReplayClockState {
  return {
    ...state,
    status: ReplayStatus.Playing,
    anchorPosition: 0,
    anchorTime: clockNow,
  };
}

export function pauseReplayClock(state: ReplayClockState, clockNow: number): ReplayClockState {
  if (state.status !== ReplayStatus.Playing) {
    return state;
  }
  return {
    ...state,
    status: ReplayStatus.Paused,
    anchorPosition: replayPosition(state, clockNow),
    anchorTime: clockNow,
  };
}

export function resumeReplayClock(state: ReplayClockState, clockNow: number): ReplayClockState {
  if (state.status !== ReplayStatus.Paused) {
    return state;
  }
  return {
    ...state,
    status: ReplayStatus.Playing,
    anchorTime: clockNow,
  };
}

export function seekReplayClock(
  state: ReplayClockState,
  position: number,
  clockNow: number,
): ReplayClockState {
  const clamped = Math.min(state.duration, Math.max(0, position));
  return {
    ...state,
    anchorPosition: clamped,
    anchorTime: clockNow,
    status: state.status === ReplayStatus.Playing ? ReplayStatus.Playing : ReplayStatus.Paused,
  };
}

export function stopReplayClock(state: ReplayClockState): ReplayClockState {
  return {
    ...state,
    status: ReplayStatus.Stopped,
    anchorPosition: 0,
    anchorTime: 0,
  };
}

export function isReplayFinished(state: ReplayClockState, clockNow: number): boolean {
  return state.status === ReplayStatus.Playing && replayPosition(state, clockNow) >= state.duration;
}
