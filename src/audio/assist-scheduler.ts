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

export interface CancelScheduledSessionResult {
  /** 尚未启动、被取消的未来自动音符数 */
  readonly cancelledFuture: number;
  /** 引擎中取消或提前释放的 voice 数 */
  readonly releasedVoices: number;
}

interface SessionAutoEntry {
  readonly noteId: number;
  readonly pitch: number;
  readonly startAt: number;
  readonly endAt: number;
  readonly recordingStartClock: number;
}

export class AssistAudioScheduler {
  private readonly engine: PianoAudioEngine;
  private readonly recorder: EventRecorder;
  private readonly sessions = new Map<number, Map<number, SessionAutoEntry>>();

  constructor(params: AssistAudioSchedulerParams) {
    this.engine = params.engine;
    this.recorder = params.recorder;
  }

  playAutoNotes(params: ScheduleAutoPerformanceParams): void {
    for (const item of params.schedules) {
      const noteId = AUTO_NOTE_ID_OFFSET + item.noteId;
      this.engine.scheduleAutoNote({
        pitch: item.pitch,
        velocity: item.velocity,
        noteId,
        startAt: item.startAt,
        endAt: item.endAt,
      });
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
      this.registerEntry(item.sessionRunId, {
        noteId,
        pitch: item.pitch,
        startAt: item.startAt,
        endAt: item.endAt,
        recordingStartClock: params.recordingStartClock,
      });
    }
  }

  /** 按会话取消未来自动音符并释放已启动 voice；暂停、停止、切模式、循环与卸载共用此入口。 */
  cancelScheduledSession(sessionRunId: number, now: number): CancelScheduledSessionResult {
    const entries = this.sessions.get(sessionRunId);
    if (entries === undefined || entries.size === 0) {
      return { cancelledFuture: 0, releasedVoices: 0 };
    }
    const all = [...entries.values()];
    const noteIds = new Set(all.map((entry) => entry.noteId));
    const cancelledFuture = all.filter((entry) => entry.startAt > now).length;
    const releasedVoices = this.engine.cancelScheduledNotes(noteIds, now);

    const recordingStartClock = all[0]?.recordingStartClock ?? 0;
    const relativeNow = now - recordingStartClock;
    this.recorder.discardScheduledNoteEvents(noteIds, relativeNow);
    for (const entry of all) {
      if (entry.startAt <= now) {
        this.recorder.recordNoteOffAtIfAbsent(entry.pitch, entry.noteId, relativeNow);
      }
    }
    this.sessions.delete(sessionRunId);
    return { cancelledFuture, releasedVoices };
  }

  getActiveSessionIds(): readonly number[] {
    return [...this.sessions.keys()];
  }

  setAssistPedal(down: boolean, at: number, recordingStartClock: number): void {
    this.engine.setPedal(down, at);
    this.recorder.recordPedalAt(down, at - recordingStartClock);
  }

  private registerEntry(sessionRunId: number, entry: SessionAutoEntry): void {
    let session = this.sessions.get(sessionRunId);
    if (session === undefined) {
      session = new Map<number, SessionAutoEntry>();
      this.sessions.set(sessionRunId, session);
    }
    session.set(entry.noteId, entry);
  }
}
