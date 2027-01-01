import {
  EVENT_TYPE_ORDER,
  EventType,
  MIDI_MAX,
  MIDI_MIN,
  RELEASE_TAIL_SECONDS,
} from "../constants.ts";

// 录音事件模型：只保存音符开/关与踏板按/松，回放与导出统一从事件重建。

export interface RecordEvent {
  readonly time: number;
  readonly type: EventType;
  readonly pitch?: number;
  readonly velocity?: number;
  readonly noteId?: number;
}

export class EventSerializationError extends Error {
  override readonly name = "EventSerializationError";
}

export function compareEvents(a: RecordEvent, b: RecordEvent): number {
  if (a.time !== b.time) {
    return a.time - b.time;
  }
  const orderDiff = EVENT_TYPE_ORDER.indexOf(a.type) - EVENT_TYPE_ORDER.indexOf(b.type);
  if (orderDiff !== 0) {
    return orderDiff;
  }
  if ((a.pitch ?? -1) !== (b.pitch ?? -1)) {
    return (a.pitch ?? -1) - (b.pitch ?? -1);
  }
  return (a.noteId ?? -1) - (b.noteId ?? -1);
}

export function sortEvents(events: readonly RecordEvent[]): RecordEvent[] {
  return [...events].sort(compareEvents);
}

export function serializeEvents(events: readonly RecordEvent[]): string {
  const rows = sortEvents(events).map((event) => {
    const typeCode = EVENT_TYPE_ORDER.indexOf(event.type);
    const isNote = event.type === EventType.NoteOn || event.type === EventType.NoteOff;
    return isNote
      ? [event.time, typeCode, event.pitch, event.velocity, event.noteId]
      : [event.time, typeCode];
  });
  return JSON.stringify(rows);
}

export function deserializeEvents(text: string): [err: Error | null, events: readonly RecordEvent[]] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch (cause) {
    return [new EventSerializationError("事件数据不是合法 JSON", { cause }), []];
  }
  if (!Array.isArray(parsed)) {
    return [new EventSerializationError("事件数据顶层必须是数组"), []];
  }
  const events: RecordEvent[] = [];
  for (let index = 0; index < parsed.length; index += 1) {
    const row: unknown = parsed[index];
    const err = validateEventRow(row, index, events);
    if (err !== null) {
      return [err, []];
    }
  }
  return [null, sortEvents(events)];
}

function validateEventRow(row: unknown, index: number, target: RecordEvent[]): Error | null {
  if (!Array.isArray(row)) {
    return new EventSerializationError(`第 ${index} 条事件不是数组`);
  }
  const [time, typeCode, pitch, velocity, noteId] = row;
  if (typeof time !== "number" || !Number.isFinite(time) || time < 0) {
    return new EventSerializationError(`第 ${index} 条事件时间无效`);
  }
  if (typeof typeCode !== "number" || !Number.isInteger(typeCode) || typeCode < 0 || typeCode >= EVENT_TYPE_ORDER.length) {
    return new EventSerializationError(`第 ${index} 条事件类型无效`);
  }
  const type = EVENT_TYPE_ORDER[typeCode];
  if (type === undefined) {
    return new EventSerializationError(`第 ${index} 条事件类型无效`);
  }
  const isNote = type === EventType.NoteOn || type === EventType.NoteOff;
  if (!isNote) {
    if (row.length !== 2) {
      return new EventSerializationError(`第 ${index} 条踏板事件字段过多`);
    }
    target.push({ time, type });
    return null;
  }
  if (
    typeof pitch !== "number" || !Number.isInteger(pitch) || pitch < MIDI_MIN || pitch > MIDI_MAX ||
    typeof velocity !== "number" || !Number.isInteger(velocity) || velocity < 0 || velocity > 127 ||
    typeof noteId !== "number" || !Number.isInteger(noteId) || noteId < 0
  ) {
    return new EventSerializationError(`第 ${index} 条音符事件字段无效`);
  }
  target.push({ time, type, pitch, velocity, noteId });
  return null;
}

export function utf8ByteLength(text: string): number {
  return new TextEncoder().encode(text).length;
}

export function getRecordingDuration(
  events: readonly RecordEvent[],
  tailSeconds = RELEASE_TAIL_SECONDS,
): number {
  if (events.length === 0) {
    return 0;
  }
  const last = Math.max(...events.map((event) => event.time));
  return last + tailSeconds;
}
