import { KEY_BASE_VELOCITY, SCORE_VELOCITY_TIME_EPSILON } from "../../core/index.ts";
import type { ScoreTargetGroup, TimedScoreNote } from "./score-session.ts";

// 自动按键力度纯决策：关闭时用输入层力度，开启后按当前组同音、当前时刻发声同音、80 兜底三级取音。

export interface ResolveManualVelocityParams {
  readonly enabled: boolean;
  readonly pitch: number;
  readonly fallbackVelocity: number;
  readonly currentGroup: ScoreTargetGroup | null;
  readonly timedNotes: readonly TimedScoreNote[];
  readonly position: number;
}

export function resolveManualVelocity(params: ResolveManualVelocityParams): number {
  if (!params.enabled) {
    return params.fallbackVelocity;
  }
  const groupNote = params.currentGroup?.notes.find((note) => note.pitch === params.pitch);
  if (groupNote !== undefined) {
    return groupNote.velocity;
  }

  const windowEnd = params.position + SCORE_VELOCITY_TIME_EPSILON;
  let latest: TimedScoreNote | null = null;
  for (const note of params.timedNotes) {
    if (note.pitch !== params.pitch || note.start > windowEnd || note.end <= windowEnd) {
      continue;
    }
    if (latest === null || note.start > latest.start) {
      latest = note;
    }
  }
  return latest?.velocity ?? KEY_BASE_VELOCITY;
}
