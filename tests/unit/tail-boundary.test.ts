import { describe, expect, it } from "vitest";
import { SAMPLE_ASSETS } from "../../src/assets/sample-manifest.ts";
import { buildExportChunks } from "../../src/export/chunk-plan.ts";
import { renderExportChunk } from "../../src/export/offline-render.ts";
import { exportRecording } from "../../src/export/exporter.ts";
import {
  ExportFormat,
  ExportWorkerMessageType,
  type ExportWorkerInbound,
  type ExportWorkerOutbound,
} from "../../src/export/protocol.ts";
import { EventType, RELEASE_TAIL_SECONDS, reconstructAt, type RecordEvent } from "../../src/core/index.ts";
import type { LoadedSampleSet } from "../../src/audio/index.ts";

class FakeParam {
  value = 0;
  setValueAtTime(): void {}
  linearRampToValueAtTime(): void {}
  cancelScheduledValues(): void {}
}

class FakeBufferSource {
  buffer: AudioBuffer | null = null;
  playbackRate = new FakeParam();
  started: { when: number; offset: number } | null = null;
  stoppedAt: number | null = null;
  connect(): void {}
  start(when: number, offset = 0): void { this.started = { when, offset }; }
  stop(when: number): void { this.stoppedAt = when; }
}

class FakeContext {
  readonly sources: FakeBufferSource[] = [];
  readonly length: number;
  readonly sampleRate: number;
  currentTime = 0;
  destination = new FakeBufferSource();

  constructor(length: number, sampleRate: number) {
    this.length = length;
    this.sampleRate = sampleRate;
  }
  createGain(): { gain: FakeParam; connect(): void } {
    return { gain: new FakeParam(), connect() {} };
  }
  createBufferSource(): FakeBufferSource {
    const source = new FakeBufferSource();
    this.sources.push(source);
    return source;
  }
  async startRendering(): Promise<AudioBuffer> {
    const frames = this.length;
    const data = new Float32Array(frames);
    // 模拟每个 voice 从 start 到 stop 持续发声，用于验证尾音区间有声音。
    for (const source of this.sources) {
      const start = Math.floor((source.started?.when ?? 0) * this.sampleRate);
      const end = Math.min(frames, Math.ceil((source.stoppedAt ?? frames / this.sampleRate) * this.sampleRate));
      for (let i = start; i < end; i += 1) {
        data[i] = (data[i] ?? 0) + 0.1;
      }
    }
    return {
      length: frames,
      sampleRate: this.sampleRate,
      numberOfChannels: 2,
      getChannelData: () => data,
      duration: frames / this.sampleRate,
      copyFromChannel: () => {},
      copyToChannel: () => {},
    } as AudioBuffer;
  }
}

function sampleSet(): LoadedSampleSet {
  const buffers = new Map<string, AudioBuffer>();
  for (const asset of SAMPLE_ASSETS) {
    buffers.set(`${asset.rootMidi}:${asset.velocityLayer}`, { duration: 3 } as AudioBuffer);
  }
  return { assets: SAMPLE_ASSETS, roots: [...new Set(SAMPLE_ASSETS.map((a) => a.rootMidi))], buffers };
}

class FakeWorker {
  readonly outbound: ExportWorkerOutbound[] = [];
  readonly chunks: Array<{ left: Float32Array; right: Float32Array }> = [];
  private readonly listeners = new Set<(event: MessageEvent<ExportWorkerOutbound>) => void>();
  addEventListener(_type: string, listener: (event: unknown) => void): void {
    this.listeners.add(listener as (event: MessageEvent<ExportWorkerOutbound>) => void);
  }
  removeEventListener(_type: string, listener: (event: unknown) => void): void {
    this.listeners.delete(listener as (event: MessageEvent<ExportWorkerOutbound>) => void);
  }
  postMessage(message: ExportWorkerInbound): void {
    if (message.type === ExportWorkerMessageType.Chunk) {
      this.chunks.push({ left: message.left, right: message.right });
    }
    if (message.type === ExportWorkerMessageType.Finish) {
      this.emit({ type: ExportWorkerMessageType.Done });
    }
  }
  terminate(): void {}
  private emit(message: ExportWorkerOutbound): void {
    const event = { data: message } as MessageEvent<ExportWorkerOutbound>;
    for (const listener of this.listeners) listener(event);
  }
}

const PEDAL_TAIL_EVENTS: readonly RecordEvent[] = [
  { time: 29.7, type: EventType.PedalDown },
  { time: 29.7, type: EventType.NoteOn, pitch: 60, velocity: 80, noteId: 1 },
  { time: 29.8, type: EventType.NoteOff, pitch: 60, velocity: 0, noteId: 1 },
  { time: 29.9, type: EventType.PedalUp },
];

const PLAIN_RELEASE_EVENTS: readonly RecordEvent[] = [
  { time: 29.7, type: EventType.NoteOn, pitch: 60, velocity: 80, noteId: 1 },
  { time: 30.0, type: EventType.NoteOff, pitch: 60, velocity: 0, noteId: 1 },
];

function rms(values: Float32Array, fromSeconds: number, toSeconds: number, sampleRate: number): number {
  let sum = 0;
  let count = 0;
  for (let i = Math.floor(fromSeconds * sampleRate); i < Math.min(values.length, Math.floor(toSeconds * sampleRate)); i += 1) {
    const value = values[i] ?? 0;
    sum += value * value;
    count += 1;
  }
  return count === 0 ? 0 : Math.sqrt(sum / count);
}

describe("分片边界释放尾音回归", () => {
  it("踏板释放后 reconstructAt 保留仍处尾音内的已松开 voice，并在尾音到期后清除", () => {
    const atBoundary = reconstructAt({ events: PEDAL_TAIL_EVENTS, position: 30.0 });
    expect(atBoundary.pedalDown).toBe(false);
    expect(atBoundary.sustainedNotes).toHaveLength(0);
    expect(atBoundary.releasedNotes).toHaveLength(1);
    expect(atBoundary.releasedNotes[0]).toMatchObject({
      noteId: 1,
      pitch: 60,
      noteOn: 29.7,
      noteOff: 29.8,
      stage: "released",
    });
    expect(atBoundary.releasedNotes[0]?.releaseElapsed).toBeCloseTo(0.1);
    expect(atBoundary.releasedNotes[0]?.sampleOffset).toBeCloseTo(0.3);
    expect(atBoundary.pressedPitches).toEqual([]);

    const expired = reconstructAt({ events: PEDAL_TAIL_EVENTS, position: 29.9 + RELEASE_TAIL_SECONDS + 0.01 });
    expect(expired.releasedNotes).toHaveLength(0);
    expect(expired.voices).toHaveLength(0);
  });

  it("普通松键且 noteOff 恰好落在片首时保留释放尾音", () => {
    const atBoundary = reconstructAt({ events: PLAIN_RELEASE_EVENTS, position: 30.0 });
    expect(atBoundary.heldNotes).toHaveLength(0);
    expect(atBoundary.releasedNotes).toHaveLength(1);
    expect(atBoundary.releasedNotes[0]?.releaseElapsed).toBeCloseTo(0);
    expect(atBoundary.releasedNotes[0]?.sampleOffset).toBeCloseTo(0.3);
    const expired = reconstructAt({ events: PLAIN_RELEASE_EVENTS, position: 30.0 + RELEASE_TAIL_SECONDS + 0.01 });
    expect(expired.releasedNotes).toHaveLength(0);
  });

  it("每个分片额外渲染释放尾音，但只输出本组帧数且不重复纳入下一片音符", async () => {
    const sampleRate = 8000;
    const chunks = buildExportChunks({ durationSeconds: 31.4, chunkSeconds: 30 });
    expect(chunks).toHaveLength(2);
    const contexts: FakeContext[] = [];
    const factory = (length: number, rate: number): OfflineAudioContext => {
      const ctx = new FakeContext(length, rate);
      contexts.push(ctx);
      return ctx as unknown as OfflineAudioContext;
    };

    const first = await renderExportChunk({
      events: PEDAL_TAIL_EVENTS,
      sampleSet: sampleSet(),
      chunk: chunks[0] as never,
      sampleRate,
      contextFactory: factory,
    });
    const second = await renderExportChunk({
      events: PEDAL_TAIL_EVENTS,
      sampleSet: sampleSet(),
      chunk: chunks[1] as never,
      sampleRate,
      contextFactory: factory,
    });

    expect(first.left).toHaveLength(30 * sampleRate);
    expect(second.left).toHaveLength(Math.round(1.4 * sampleRate));
    // 上下文长度为渲染窗口 + 释放尾音
    expect(contexts[0]?.length).toBe(Math.ceil((30 + RELEASE_TAIL_SECONDS) * sampleRate));
    expect(contexts[1]?.length).toBe(Math.ceil((0.1 + 1.4 + RELEASE_TAIL_SECONDS) * sampleRate));
    // 第二片从 29.9 片首重建了释放中的 voice，尾音延续到超过 30.9 秒
    expect(contexts[1]?.sources.length).toBeGreaterThan(0);
    expect(rms(second.left, 0, 0.9, sampleRate)).toBeGreaterThan(0);
  });

  it("noteOff 落在片首的普通松键可跨分片，拼接后 30.0–30.9 秒仍有尾音", async () => {
    const sampleRate = 8000;
    const chunks = buildExportChunks({ durationSeconds: 31.4, chunkSeconds: 30 });
    const worker = new FakeWorker();
    await exportRecording({
      events: PLAIN_RELEASE_EVENTS,
      durationSeconds: 31.4,
      sampleSet: sampleSet(),
      format: ExportFormat.Wav,
      chunkSeconds: 30,
      renderChunk: async (chunk) => renderExportChunk({
        events: PLAIN_RELEASE_EVENTS,
        sampleSet: sampleSet(),
        chunk,
        sampleRate,
        contextFactory: (length, rate) => new FakeContext(length, rate) as unknown as OfflineAudioContext,
      }),
      workerFactory: () => worker as unknown as Worker,
    });
    expect(worker.chunks).toHaveLength(2);
    const tail = worker.chunks[1]?.left;
    expect(tail).toBeDefined();
    expect(rms(tail as Float32Array, 0, 0.9, sampleRate)).toBeGreaterThan(0);
    const totalFrames = worker.chunks.reduce((sum, part) => sum + part.left.length, 0);
    expect(totalFrames).toBe(Math.round(31.4 * sampleRate));
  });

  it("暂停、续播与普通回放行为不回退", () => {
    const atPause = reconstructAt({ events: PEDAL_TAIL_EVENTS, position: 29.85 });
    expect(atPause.sustainedNotes).toHaveLength(1);
    expect(atPause.sustainedNotes[0]?.releaseElapsed).toBeCloseTo(0.05);
    const resumed = reconstructAt({ events: PEDAL_TAIL_EVENTS, position: 30.2 });
    expect(resumed.releasedNotes).toHaveLength(1);
    expect(resumed.releasedNotes[0]?.releaseElapsed).toBeCloseTo(0.3);
  });
});
