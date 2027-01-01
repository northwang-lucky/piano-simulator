import { describe, expect, it } from "vitest";
import { AUTO_NOTE_ID_OFFSET, AssistAudioScheduler, EventRecorder, PianoAudioEngine, type LoadedSampleSet } from "../../src/audio/index.ts";
import { SAMPLE_ASSETS } from "../../src/assets/sample-manifest.ts";
import { AutoNoteReason } from "../../src/app/index.ts";
import type { AutoNoteSchedule } from "../../src/app/index.ts";
import { EventType } from "../../src/core/index.ts";

class FakeParam {
  value = 0;
  readonly calls: string[] = [];
  setValueAtTime(value: number, when: number): void {
    this.value = value;
    this.calls.push(`set:${value}:${when}`);
  }
  linearRampToValueAtTime(value: number, when: number): void {
    this.value = value;
    this.calls.push(`ramp:${value}:${when}`);
  }
  cancelScheduledValues(when: number): void {
    this.calls.push(`cancel:${when}`);
  }
}

class FakeBufferSource {
  buffer: AudioBuffer | null = null;
  playbackRate = new FakeParam();
  started: { when: number; offset: number } | null = null;
  stoppedAt: number | null = null;
  connect(): void {}
  start(when: number, offset = 0): void {
    this.started = { when, offset };
  }
  stop(when: number): void {
    this.stoppedAt = when;
  }
}

class FakeGainNode {
  gain = new FakeParam();
  connect(): void {}
}

class FakeContext {
  currentTime = 0;
  destination = new FakeGainNode();
  createGain(): FakeGainNode { return new FakeGainNode(); }
  createBufferSource(): FakeBufferSource { return new FakeBufferSource(); }
}

function createScheduler(): {
  scheduler: AssistAudioScheduler;
  engine: PianoAudioEngine;
  recorder: EventRecorder;
  context: FakeContext;
} {
  const context = new FakeContext();
  const buffers = new Map<string, AudioBuffer>();
  for (const asset of SAMPLE_ASSETS) {
    buffers.set(`${asset.rootMidi}:${asset.velocityLayer}`, { duration: 3 } as AudioBuffer);
  }
  const sampleSet: LoadedSampleSet = {
    assets: SAMPLE_ASSETS,
    roots: [...new Set(SAMPLE_ASSETS.map((a) => a.rootMidi))],
    buffers,
  };
  const engine = new PianoAudioEngine({
    context: context as unknown as BaseAudioContext,
    sampleSet,
    destination: context.destination as unknown as AudioNode,
  });
  const recorder = new EventRecorder({ clock: () => context.currentTime });
  recorder.start();
  return { scheduler: new AssistAudioScheduler({ engine, recorder }), engine, recorder, context };
}

function schedule(
  sessionRunId: number,
  noteId: number,
  pitch: number,
  startAt: number,
  endAt: number,
): AutoNoteSchedule {
  return {
    sessionRunId,
    noteId,
    pitch,
    velocity: 90,
    startAt,
    endAt,
    reason: AutoNoteReason.AutoPerformance,
  };
}

describe("按会话取消自动调度", () => {
  it("取消未来自动事件并释放已启动 voice，保留其他会话与手动音符", () => {
    const { scheduler, engine, recorder, context } = createScheduler();
    scheduler.playAutoNotes({
      schedules: [
        schedule(1, 10, 60, 0.5, 2),
        schedule(1, 11, 64, 1.5, 2.5),
        schedule(2, 12, 67, 0.8, 1.2),
      ],
      recordingStartClock: 0,
    });
    const manualId = recorder.recordNoteOn(72, 70);
    expect(engine.getVoices()).toHaveLength(3);

    const cancelledStartedVoice = engine.getVoices().find((v) => v.noteId === AUTO_NOTE_ID_OFFSET + 10);
    context.currentTime = 1;
    const result = scheduler.cancelScheduledSession(1, 1);
    expect(result).toEqual({ cancelledFuture: 1, releasedVoices: 2 });
    expect(scheduler.getActiveSessionIds()).toEqual([2]);
    expect(engine.getVoices().map((v) => v.noteId)).toEqual([AUTO_NOTE_ID_OFFSET + 12]);

    expect((cancelledStartedVoice?.source as unknown as FakeBufferSource).stoppedAt).toBeCloseTo(1.03);
    const otherVoice = engine.getVoices().find((v) => v.noteId === AUTO_NOTE_ID_OFFSET + 12);
    expect((otherVoice?.source as unknown as FakeBufferSource).stoppedAt).toBeCloseTo(2.7);
    expect(scheduler.cancelScheduledSession(1, 1)).toEqual({ cancelledFuture: 0, releasedVoices: 0 });

    const events = recorder.stop().events;
    const notesFor = (id: number) => events.filter((e) => e.noteId === id);
    expect(notesFor(AUTO_NOTE_ID_OFFSET + 10).map((e) => [e.type, e.time])).toEqual([
      [EventType.NoteOn, 0.5],
      [EventType.NoteOff, 1],
    ]);
    expect(notesFor(AUTO_NOTE_ID_OFFSET + 11)).toEqual([]);
    expect(notesFor(AUTO_NOTE_ID_OFFSET + 12).map((e) => [e.type, e.time])).toEqual([
      [EventType.NoteOn, 0.8],
      [EventType.NoteOff, 1.2],
    ]);
    expect(notesFor(manualId)).toHaveLength(1);
  });

  it("未来启动的自动 voice 在启动前被止住，不产生声音", () => {
    const { scheduler, engine, recorder, context } = createScheduler();
    scheduler.playAutoNotes({
      schedules: [schedule(9, 20, 72, 2, 3)],
      recordingStartClock: 0,
    });
    const voice = engine.getVoices()[0];
    expect((voice?.source as unknown as FakeBufferSource).started?.when).toBe(2);

    context.currentTime = 1;
    expect(scheduler.cancelScheduledSession(9, 1)).toEqual({ cancelledFuture: 1, releasedVoices: 1 });
    expect((voice?.source as unknown as FakeBufferSource).stoppedAt).toBe(1);
    expect(engine.getVoices()).toHaveLength(0);
    expect(recorder.stop().events).toEqual([]);
  });
});
