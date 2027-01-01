import { LOOKAHEAD_SECONDS, SCHEDULER_INTERVAL_MS, sortEvents, type RecordEvent } from "../core/index.ts";

// 实时与离线共用的调度时间口径；音频引擎本身在阶段 B 接入 BaseAudioContext。

export const EXPORT_SAMPLE_RATE = 48000;
export const SCHEDULER_TICK_MS = SCHEDULER_INTERVAL_MS;
export const SCHEDULER_LOOKAHEAD_SECONDS = LOOKAHEAD_SECONDS;

export function orderedScheduleEvents(events: readonly RecordEvent[]): RecordEvent[] {
  return sortEvents(events);
}

export function isInLookaheadWindow(eventTime: number, position: number): boolean {
  return eventTime >= position && eventTime <= position + SCHEDULER_LOOKAHEAD_SECONDS;
}
