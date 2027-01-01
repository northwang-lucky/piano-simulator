import { describe, expect, it } from "vitest";
import { EventRecorder } from "../../src/audio/recorder.ts";
import { finishRecordingSession } from "../../src/app/recording/recording-session.ts";
import { EventType } from "../../src/core/index.ts";

describe("实际音频时钟事件录制", () => {
  it("按音频时钟记录音符与踏板，停止时加固定释放尾音", () => {
    let clock = 10;
    const recorder = new EventRecorder({ clock: () => clock });
    recorder.start();
    clock = 10.5;
    const id = recorder.recordNoteOn(60, 90);
    clock = 11;
    recorder.recordPedal(true);
    clock = 11.5;
    recorder.recordNoteOff(60, id);
    clock = 12;
    recorder.recordPedal(false);
    const result = recorder.stop();

    expect(result.isBlank).toBe(false);
    expect(result.durationSeconds).toBeCloseTo(3.5);
    expect(result.events.map((e) => e.type)).toEqual([
      EventType.NoteOn, EventType.PedalDown, EventType.NoteOff, EventType.PedalUp,
    ]);
    expect(result.events.map((e) => e.time)).toEqual([0.5, 1, 1.5, 2]);
    expect(result.events[0]?.noteId).toBe(id);
  });

  it("空白录制可识别，录制完成按默认命名并计算紧凑字节", () => {
    let clock = 0;
    const recorder = new EventRecorder({ clock: () => clock });
    recorder.start();
    clock = 2;
    recorder.recordPedal(true);
    const stopped = recorder.stop();
    const finished = finishRecordingSession({
      events: stopped.events,
      durationSeconds: stopped.durationSeconds,
      scoreName: "小步舞曲",
      date: new Date(2026, 11, 30, 23, 30, 1),
    });
    expect(finished.isBlank).toBe(true);
    expect(finished.defaultName).toBe("小步舞曲_20261230_233001");
    expect(finished.serializedBytes).toBeGreaterThan(0);

    const withNotes = finishRecordingSession({
      events: [{ time: 0, type: EventType.NoteOn, pitch: 60, velocity: 80, noteId: 1 }],
      durationSeconds: 1.5,
      scoreName: "",
      date: new Date(2026, 11, 30, 23, 30, 2),
    });
    expect(withNotes.isBlank).toBe(false);
    expect(withNotes.defaultName).toBe("自由演奏_20261230_233002");
  });
});
