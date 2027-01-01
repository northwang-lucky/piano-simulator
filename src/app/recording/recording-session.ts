import { EventType, serializeEvents, utf8ByteLength, type RecordEvent } from "../../core/index.ts";
import { buildDefaultRecordingName } from "../../storage/index.ts";

// 录制完成后的命名、空白判定与紧凑事件序列化，供保存弹窗消费。

export interface FinishRecordingParams {
  readonly events: readonly RecordEvent[];
  readonly durationSeconds: number;
  readonly scoreName: string;
  readonly date?: Date;
}

export interface RecordingFinishResult {
  readonly isBlank: boolean;
  readonly durationSeconds: number;
  readonly eventCount: number;
  readonly defaultName: string;
  readonly eventsText: string;
  readonly serializedBytes: number;
}

export function finishRecordingSession(params: FinishRecordingParams): RecordingFinishResult {
  const eventsText = serializeEvents(params.events);
  return {
    isBlank: !params.events.some((event) => event.type === EventType.NoteOn),
    durationSeconds: params.durationSeconds,
    eventCount: params.events.length,
    defaultName: buildDefaultRecordingName(params.scoreName || "自由演奏", params.date ?? new Date()),
    eventsText,
    serializedBytes: utf8ByteLength(eventsText),
  };
}
