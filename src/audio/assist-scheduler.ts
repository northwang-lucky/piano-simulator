import type { AutoNoteSchedule } from "../app/assist/assist-runtime.ts";
import type { PianoAudioEngine } from "./engine.ts";
import type { EventRecorder } from "./recorder.ts";

// 辅助功能音频调度：自动音符与踏板直接调用内部引擎与状态函数，不模拟电脑按键事件。
// 发声按 AudioContext 时钟精确排程，录制按同一实际音频时钟写入事件。

export const AUTO_NOTE_ID_OFFSET = 1_000_000;

export interface AssistAudioSchedulerParams {
  readonly engine: PianoAudioEngine;
  readonly recorder: EventRecorder;
}

export interface ScheduleAutoPerformanceParams {
  readonly schedules: readonly AutoNoteSchedule[];
  /** 录制起点对应的音频时钟秒值 */
  readonly recordingStartClock: number;
}

export class AssistAudioScheduler {
  private readonly engine: PianoAudioEngine;
  private readonly recorder: EventRecorder;

  constructor(params: AssistAudioSchedulerParams) {
    this.engine = params.engine;
    this.recorder = params.recorder;
  }

  playAutoNotes(params: ScheduleAutoPerformanceParams): void {
    for (const item of params.schedules) {
      const noteId = AUTO_NOTE_ID_OFFSET + item.noteId;
      this.engine.noteOn({
        pitch: item.pitch,
        velocity: item.velocity,
        noteId,
        when: item.startAt,
      });
      this.engine.noteOff({ pitch: item.pitch, noteId, when: item.endAt });
      this.recorder.recordNoteOnAt(
        item.pitch,
        item.velocity,
        item.startAt - params.recordingStartClock,
        noteId,
      );
      this.recorder.recordNoteOffAt(
        item.pitch,
        noteId,
        item.endAt - params.recordingStartClock,
      );
    }
  }

  setAssistPedal(down: boolean, at: number, recordingStartClock: number): void {
    this.engine.setPedal(down, at);
    this.recorder.recordPedalAt(down, at - recordingStartClock);
  }
}
