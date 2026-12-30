import { EventType, getRecordingDuration, type RecordEvent } from "../core/index.ts";

// 实际音频时钟事件录制：只记录音符与踏板事件，不保存音频主文件。

export interface EventRecorderParams {
  /** 返回音频时钟当前秒值，默认 0 */
  readonly clock: () => number;
  readonly releaseTailSeconds?: number;
}

export interface RecordingStartResult {
  readonly events: readonly RecordEvent[];
  readonly durationSeconds: number;
  readonly isBlank: boolean;
}

export class EventRecorder {
  private readonly clock: () => number;
  private readonly releaseTailSeconds: number | undefined;
  private events: RecordEvent[] = [];
  private startClock = 0;
  private active = false;
  private nextNoteId = 1;
  private pedalDown = false;

  constructor(params: EventRecorderParams) {
    this.clock = params.clock;
    this.releaseTailSeconds = params.releaseTailSeconds;
  }

  start(): void {
    if (this.active) {
      return;
    }
    this.events = [];
    this.nextNoteId = 1;
    this.pedalDown = false;
    this.startClock = this.clock();
    this.active = true;
  }

  get isActive(): boolean {
    return this.active;
  }

  get eventCount(): number {
    return this.events.length;
  }

  recordNoteOn(pitch: number, velocity: number): number {
    if (!this.active) {
      return -1;
    }
    const noteId = this.nextNoteId++;
    this.push({ type: EventType.NoteOn, pitch, velocity, noteId });
    return noteId;
  }

  recordNoteOff(pitch: number, noteId?: number): void {
    if (!this.active) {
      return;
    }
    const targetId = noteId ?? this.findLatestNoteId(pitch);
    if (targetId === null) {
      return;
    }
    this.push({ type: EventType.NoteOff, pitch, velocity: 0, noteId: targetId });
  }

  recordPedal(down: boolean): void {
    if (!this.active || down === this.pedalDown) {
      return;
    }
    this.pedalDown = down;
    this.push({ type: down ? EventType.PedalDown : EventType.PedalUp });
  }

  /** 按指定音频时钟记录自动音符开，供采样精确调度使用。 */
  recordNoteOnAt(pitch: number, velocity: number, time: number, noteId?: number): number {
    if (!this.active) {
      return -1;
    }
    const id = noteId ?? this.nextNoteId++;
    this.pushAt({ type: EventType.NoteOn, pitch, velocity, noteId: id }, time);
    return id;
  }

  recordNoteOffAt(pitch: number, noteId: number, time: number): void {
    if (!this.active) {
      return;
    }
    this.pushAt({ type: EventType.NoteOff, pitch, velocity: 0, noteId }, time);
  }

  recordPedalAt(down: boolean, time: number): void {
    if (!this.active || down === this.pedalDown) {
      return;
    }
    this.pedalDown = down;
    this.pushAt({ type: down ? EventType.PedalDown : EventType.PedalUp }, time);
  }

  stop(): RecordingStartResult {
    this.active = false;
    const durationSeconds = getRecordingDuration(this.events, this.releaseTailSeconds);
    const isBlank = !this.events.some((event) => event.type === EventType.NoteOn);
    return { events: [...this.events], durationSeconds, isBlank };
  }

  private push(event: Omit<RecordEvent, "time">): void {
    this.pushAt(event, this.clock() - this.startClock);
  }

  private pushAt(event: Omit<RecordEvent, "time">, relativeTime: number): void {
    this.events.push({ time: Math.max(0, relativeTime), ...event });
  }

  private findLatestNoteId(pitch: number): number | null {
    for (let index = this.events.length - 1; index >= 0; index -= 1) {
      const event = this.events[index];
      if (event?.type === EventType.NoteOn && event.pitch === pitch) {
        return event.noteId ?? null;
      }
    }
    return null;
  }
}
