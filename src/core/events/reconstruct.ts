import { EventType, RELEASE_TAIL_SECONDS, SAMPLE_DURATION_SECONDS } from "../constants.ts";
import { sortEvents, type RecordEvent } from "./model.ts";

// 回放、暂停续播、拖动定位与离线分片共用同一套状态重建算法。
// 已松开但仍处于自然释放尾音内的 voice 也会被保留，避免分片边界与拖动定位截断尾音。

export type VoiceStage = "held" | "sustained" | "released";

export interface ActiveVoice {
  readonly noteId: number;
  readonly pitch: number;
  readonly velocity: number;
  readonly noteOn: number;
  readonly noteOff: number | null;
  /** 样本内偏移，持续音不会从采样起点重放 */
  readonly sampleOffset: number;
  /** 释放/衰减包络已进行的秒数 */
  readonly releaseElapsed: number | null;
  readonly stage: VoiceStage;
}

export interface ReconstructAtParams {
  readonly events: readonly RecordEvent[];
  readonly position: number;
  readonly sampleDuration?: number;
  readonly releaseTailSeconds?: number;
}

export interface ReconstructAtResult {
  readonly position: number;
  readonly pedalDown: boolean;
  readonly heldNotes: readonly ActiveVoice[];
  readonly sustainedNotes: readonly ActiveVoice[];
  readonly releasedNotes: readonly ActiveVoice[];
  readonly voices: readonly ActiveVoice[];
  readonly pressedPitches: readonly number[];
}

type BaseVoice = Omit<ActiveVoice, "sampleOffset" | "releaseElapsed" | "stage">;
type ReleasingVoice = BaseVoice & { readonly releaseAt: number };

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function reconstructAt(params: ReconstructAtParams): ReconstructAtResult {
  const { events } = params;
  const position = Math.max(0, params.position);
  const sampleDuration = params.sampleDuration ?? SAMPLE_DURATION_SECONDS;
  const releaseTail = params.releaseTailSeconds ?? RELEASE_TAIL_SECONDS;

  let pedalDown = false;
  const held = new Map<number, BaseVoice>();
  const sustained = new Map<number, BaseVoice>();
  const releasing = new Map<number, ReleasingVoice>();

  const beginRelease = (voice: BaseVoice, releaseAt: number): void => {
    releasing.set(voice.noteId, { ...voice, releaseAt });
  };

  for (const event of sortEvents(events)) {
    if (event.time > position) {
      break;
    }
    switch (event.type) {
      case EventType.PedalDown:
        pedalDown = true;
        break;
      case EventType.PedalUp:
        pedalDown = false;
        for (const voice of sustained.values()) {
          beginRelease(voice, event.time);
        }
        sustained.clear();
        break;
      case EventType.NoteOn: {
        if (event.noteId === undefined || event.pitch === undefined || event.velocity === undefined) {
          continue;
        }
        held.set(event.noteId, {
          noteId: event.noteId,
          pitch: event.pitch,
          velocity: event.velocity,
          noteOn: event.time,
          noteOff: null,
        });
        releasing.delete(event.noteId);
        break;
      }
      case EventType.NoteOff: {
        if (event.noteId === undefined) {
          continue;
        }
        const voice = held.get(event.noteId);
        if (voice === undefined) {
          continue;
        }
        held.delete(event.noteId);
        const released: BaseVoice = { ...voice, noteOff: event.time };
        if (pedalDown) {
          sustained.set(event.noteId, released);
        } else {
          beginRelease(released, event.time);
        }
        break;
      }
    }
  }

  const toVoice = (
    base: BaseVoice,
    stage: VoiceStage,
    releaseFrom: number | null,
  ): ActiveVoice => ({
    ...base,
    sampleOffset: clamp(position - base.noteOn, 0, sampleDuration),
    releaseElapsed: releaseFrom === null
      ? null
      : clamp(position - releaseFrom, 0, releaseTail),
    stage,
  });

  const heldNotes = [...held.values()].map((voice) => toVoice(voice, "held", null));
  const sustainedNotes = [...sustained.values()].map((voice) =>
    toVoice(voice, "sustained", voice.noteOff),
  );
  const releasedNotes = [...releasing.values()]
    .filter((voice) => position - voice.releaseAt < releaseTail)
    .map((voice) => toVoice(voice, "released", voice.releaseAt));

  return {
    position,
    pedalDown,
    heldNotes,
    sustainedNotes,
    releasedNotes,
    voices: [...heldNotes, ...sustainedNotes, ...releasedNotes],
    pressedPitches: heldNotes.map((voice) => voice.pitch),
  };
}
