import type { Hand } from "../../core/index.ts";
import { FollowMode } from "../state/state.ts";

// 曲谱跟弹与等待模式的纯逻辑：时钟推进与按键判定分离，界面只消费输出。

export interface ScoreTargetNote {
  readonly id: number;
  readonly pitch: number;
  readonly hand: Hand;
}

export interface TimedScoreNote extends ScoreTargetNote {
  readonly start: number;
  readonly end: number;
}

export interface ScoreTargetGroup {
  readonly index: number;
  readonly start: number;
  readonly end: number;
  readonly notes: readonly ScoreTargetNote[];
}

export enum ScoreTransportStatus {
  Stopped = "stopped",
  Playing = "playing",
  Paused = "paused",
}

export interface ScoreSessionState {
  readonly status: ScoreTransportStatus;
  readonly mode: FollowMode;
  readonly position: number;
  readonly targetIndex: number;
  readonly targetCount: number;
}

export interface ScoreInputOptions {
  /** 自动黑键、补位兜底或代弹已经完成的目标音符编号 */
  readonly autoCompletedNoteIds?: ReadonlySet<number>;
  /** 等待模式需要用户实际按键的目标音符编号；省略时要求组内全部音符 */
  readonly requiredNoteIds?: ReadonlySet<number>;
}

export interface ScoreInputResult {
  readonly advanced: boolean;
  readonly wrongPitch: boolean;
  readonly completedGroupIndex: number | null;
  readonly finished: boolean;
}

const START_EPSILON = 1e-6;

export function buildTargetGroups(notes: readonly TimedScoreNote[]): ScoreTargetGroup[] {
  const sorted = [...notes].sort((a, b) => a.start - b.start || a.id - b.id);
  const groups: ScoreTargetGroup[] = [];
  for (const note of sorted) {
    const last = groups.at(-1);
    if (last !== undefined && Math.abs(last.start - note.start) <= START_EPSILON) {
      groups[groups.length - 1] = {
        ...last,
        end: Math.max(last.end, note.end),
        notes: [...last.notes, { id: note.id, pitch: note.pitch, hand: note.hand }],
      };
    } else {
      groups.push({
        index: groups.length,
        start: note.start,
        end: note.end,
        notes: [{ id: note.id, pitch: note.pitch, hand: note.hand }],
      });
    }
  }
  return groups;
}

export function createScoreSession(
  groups: readonly ScoreTargetGroup[],
  mode: FollowMode = FollowMode.Free,
): ScoreSessionState {
  return {
    status: ScoreTransportStatus.Stopped,
    mode,
    position: groups[0]?.start ?? 0,
    targetIndex: 0,
    targetCount: groups.length,
  };
}

export function startScoreSession(session: ScoreSessionState): ScoreSessionState {
  if (session.targetCount === 0) {
    return session;
  }
  return { ...session, status: ScoreTransportStatus.Playing, targetIndex: 0, position: 0 };
}

export function pauseScoreSession(session: ScoreSessionState): ScoreSessionState {
  return session.status === ScoreTransportStatus.Playing
    ? { ...session, status: ScoreTransportStatus.Paused }
    : session;
}

export function resumeScoreSession(session: ScoreSessionState): ScoreSessionState {
  return session.status === ScoreTransportStatus.Paused
    ? { ...session, status: ScoreTransportStatus.Playing }
    : session;
}

export function stopScoreSession(session: ScoreSessionState): ScoreSessionState {
  return { ...session, status: ScoreTransportStatus.Stopped, targetIndex: 0, position: 0 };
}

export function restartScoreSession(session: ScoreSessionState): ScoreSessionState {
  return startScoreSession(stopScoreSession(session));
}

export function getCurrentTargetGroup(
  session: ScoreSessionState,
  groups: readonly ScoreTargetGroup[],
): ScoreTargetGroup | null {
  return groups[session.targetIndex] ?? null;
}

/** 自由跟弹按曲谱时钟推进；等待模式在等待期间不推进曲谱时间。 */
export function advanceScoreClock(
  session: ScoreSessionState,
  groups: readonly ScoreTargetGroup[],
  deltaSeconds: number,
): ScoreSessionState {
  if (session.status !== ScoreTransportStatus.Playing || session.mode === FollowMode.Wait) {
    return session;
  }
  const next = session.position + Math.max(0, deltaSeconds);
  const last = groups.at(-1);
  if (last === undefined) {
    return session;
  }
  if (next >= last.end) {
    return { ...session, status: ScoreTransportStatus.Stopped, position: last.end, targetIndex: groups.length };
  }
  let index = groups.length;
  for (let i = 0; i < groups.length; i += 1) {
    const group = groups[i];
    if (group !== undefined && group.end > next) {
      index = i;
      break;
    }
  }
  return { ...session, position: next, targetIndex: index };
}

/** 等待模式按键判定：按错正常发声但不推进；完成当前目标后推进到下一组。 */
export function applyScoreInput(
  session: ScoreSessionState,
  groups: readonly ScoreTargetGroup[],
  pressedPitches: readonly number[],
  options: ScoreInputOptions = {},
): ScoreInputResult {
  const group = groups[session.targetIndex];
  if (session.status !== ScoreTransportStatus.Playing || session.mode !== FollowMode.Wait || group === undefined) {
    return { advanced: false, wrongPitch: false, completedGroupIndex: null, finished: false };
  }
  const pressed = new Set(pressedPitches);
  const wrongPitch = pressedPitches.some((pitch) => !group.notes.some((note) => note.pitch === pitch));
  const required = group.notes.filter(
    (note) => options.requiredNoteIds === undefined || options.requiredNoteIds.has(note.id),
  );
  const completed = required.every(
    (note) => pressed.has(note.pitch) || options.autoCompletedNoteIds?.has(note.id) === true,
  );
  if (!completed) {
    return { advanced: false, wrongPitch, completedGroupIndex: null, finished: false };
  }
  const nextIndex = session.targetIndex + 1;
  const nextGroup = groups[nextIndex];
  if (nextGroup === undefined) {
    return {
      advanced: true,
      wrongPitch,
      completedGroupIndex: group.index,
      finished: true,
    };
  }
  return {
    advanced: true,
    wrongPitch,
    completedGroupIndex: group.index,
    finished: false,
  };
}

export function commitScoreAdvance(
  session: ScoreSessionState,
  groups: readonly ScoreTargetGroup[],
  result: ScoreInputResult,
): ScoreSessionState {
  if (!result.advanced) {
    return session;
  }
  const nextIndex = session.targetIndex + 1;
  if (result.finished) {
    return { ...session, status: ScoreTransportStatus.Stopped, targetIndex: nextIndex, position: 0 };
  }
  const nextGroup = groups[nextIndex];
  return { ...session, targetIndex: nextIndex, position: nextGroup?.start ?? 0 };
}
