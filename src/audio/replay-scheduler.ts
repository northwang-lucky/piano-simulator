import {
  EventType,
  RELEASE_TAIL_SECONDS,
  reconstructAt,
  sortEvents,
  type ActiveVoice,
  type RecordEvent,
} from "../core/index.ts";
import type { PianoAudioEngine } from "./engine.ts";

// 回放调度：统一用 core 的 reconstructAt 恢复片首状态，只读事件，不重算辅助功能。

export interface ReplayReconstructionParams {
  readonly events: readonly RecordEvent[];
  readonly position: number;
  readonly engine: PianoAudioEngine;
  readonly when: number;
  readonly releaseTailSeconds?: number;
}

export interface ReplayWindowParams {
  readonly events: readonly RecordEvent[];
  readonly fromPosition: number;
  readonly toPosition: number;
  readonly engine: PianoAudioEngine;
  readonly when: number;
}

/** 停止旧 voice 后按位置重建按住音、延音音、样本内偏移与踏板状态。 */
export function restoreReplayState(params: ReplayReconstructionParams): void {
  const { events, position, engine, when } = params;
  const releaseTail = params.releaseTailSeconds ?? RELEASE_TAIL_SECONDS;
  engine.releaseAll(when);
  const state = reconstructAt({ events, position, releaseTailSeconds: releaseTail });
  engine.setPedal(state.pedalDown, when);
  for (const voice of state.voices) {
    startReconstructedVoice(engine, voice, when, releaseTail);
  }
}

export function startReconstructedVoice(
  engine: PianoAudioEngine,
  voice: ActiveVoice,
  when: number,
  releaseTail = RELEASE_TAIL_SECONDS,
): void {
  const created = engine.noteOn({
    pitch: voice.pitch,
    velocity: voice.velocity,
    noteId: voice.noteId,
    when,
    sampleOffset: voice.sampleOffset,
  });
  if (created === null) {
    return;
  }
  if (voice.stage === "sustained" || voice.stage === "released") {
    const elapsed = voice.releaseElapsed ?? 0;
    created.releasedAt = when;
    created.sustainHeld = voice.stage === "sustained";
    const remaining = Math.max(0.01, releaseTail - elapsed);
    engine.applyDecay(created, when, remaining);
    if (voice.stage === "sustained") {
      engine.setPedal(true, when);
    }
  }
}

/** 按固定同刻事件顺序调度前瞻窗口内的事件。 */
export function scheduleReplayWindow(params: ReplayWindowParams): void {
  const { events, fromPosition, toPosition, engine, when } = params;
  for (const event of sortEvents(events)) {
    if (event.time < fromPosition || event.time > toPosition) {
      continue;
    }
    const eventWhen = when + Math.max(0, event.time - fromPosition);
    switch (event.type) {
      case EventType.PedalDown:
        engine.setPedal(true, eventWhen);
        break;
      case EventType.PedalUp:
        engine.setPedal(false, eventWhen);
        break;
      case EventType.NoteOn:
        if (event.pitch !== undefined && event.velocity !== undefined && event.noteId !== undefined) {
          engine.noteOn({ pitch: event.pitch, velocity: event.velocity, noteId: event.noteId, when: eventWhen });
        }
        break;
      case EventType.NoteOff:
        if (event.pitch !== undefined && event.noteId !== undefined) {
          engine.noteOff({ pitch: event.pitch, noteId: event.noteId, when: eventWhen });
        }
        break;
    }
  }
}
