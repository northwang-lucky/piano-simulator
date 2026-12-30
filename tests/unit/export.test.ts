import { describe, expect, it } from "vitest";
import { MP3_WASM_URL } from "../../src/assets/mp3-wasm.ts";
import { buildExportChunks } from "../../src/export/chunk-plan.ts";
import { ExportCancelledError, exportRecording } from "../../src/export/exporter.ts";
import {
  ExportFormat,
  ExportWorkerMessageType,
  type ExportWorkerInbound,
  type ExportWorkerOutbound,
} from "../../src/export/protocol.ts";
import { encodeWavPcm16, writeWavHeader } from "../../src/export/wav.ts";
import { EventType } from "../../src/core/index.ts";

class FakeWorker {
  failOnFinish = false;
  onmessage: ((event: MessageEvent<ExportWorkerOutbound>) => void) | null = null;
  onerror: ((event: ErrorEvent) => void) | null = null;
  terminated = false;
  private readonly listeners = new Map<string, Array<(event: unknown) => void>>();
  get listenerCount(): number {
    return [...this.listeners.values()].reduce((sum, list) => sum + list.length, 0);
  }
  addEventListener(type: string, listener: (event: unknown) => void): void {
    const list = this.listeners.get(type) ?? [];
    list.push(listener);
    this.listeners.set(type, list);
  }
  removeEventListener(type: string, listener: (event: unknown) => void): void {
    this.listeners.set(type, (this.listeners.get(type) ?? []).filter((item) => item !== listener));
  }
  postMessage(message: ExportWorkerInbound): void {
    if (message.type === ExportWorkerMessageType.Init) {
      this.emit({ type: ExportWorkerMessageType.Part, bytes: writeWavHeader(8, 48000, 2) });
      return;
    }
    if (message.type === ExportWorkerMessageType.Chunk) {
      this.emit({ type: ExportWorkerMessageType.Part, bytes: new Uint8Array([1, 2, 3, 4]) });
      return;
    }
    if (this.failOnFinish) {
      this.emit({ type: ExportWorkerMessageType.Error, message: "编码失败" });
      return;
    }
    this.emit({ type: ExportWorkerMessageType.Done });
  }
  terminate(): void { this.terminated = true; }
  private emit(message: ExportWorkerOutbound): void {
    const payload = { data: message } as MessageEvent<ExportWorkerOutbound>;
    this.onmessage?.(payload);
    for (const listener of this.listeners.get("message") ?? []) {
      listener(payload);
    }
  }
}

describe("WAV 封装与分片计划", () => {
  it("44 字节 RIFF 头与 16 位采样值正确", () => {
    const wav = encodeWavPcm16([new Float32Array([0, 1, -1]), new Float32Array([0, 0.5, -0.5])], 48000);
    const view = new DataView(wav.buffer);
    expect(String.fromCharCode(...wav.slice(0, 4))).toBe("RIFF");
    expect(String.fromCharCode(...wav.slice(8, 12))).toBe("WAVE");
    expect(view.getUint16(22, true)).toBe(2);
    expect(view.getUint32(24, true)).toBe(48000);
    expect(view.getUint32(40, true)).toBe(12);
    expect(wav).toHaveLength(56);
    expect(view.getInt16(44, true)).toBe(0);
    expect(view.getInt16(46, true)).toBe(0);
    expect(view.getInt16(48, true)).toBe(32767);
    expect(view.getInt16(52, true)).toBe(-32768);
  });

  it("10 分钟录音分片边界连续，前导不跨越片首且无缺口", () => {
    const chunks = buildExportChunks({ durationSeconds: 600, chunkSeconds: 30 });
    expect(chunks).toHaveLength(20);
    expect(chunks[0]?.start).toBe(0);
    expect(chunks[0]?.leadSeconds).toBe(0);
    expect(chunks[1]?.start).toBe(30);
    expect(chunks[1]?.leadStart).toBeCloseTo(29.9);
    expect(chunks[1]?.leadSeconds).toBeCloseTo(0.1);
    expect(chunks.at(-1)?.end).toBe(600);
    for (let i = 1; i < chunks.length; i += 1) {
      expect(chunks[i]?.start).toBe(chunks[i - 1]?.end);
    }
  });
});

describe("导出编排", () => {
  it("自托管 MP3 WASM 地址不含外部域名，导出使用同一事件序列", async () => {
    expect(MP3_WASM_URL).not.toContain("unpkg.com");
    expect(MP3_WASM_URL.endsWith("mp3.wasm")).toBe(true);
    const workers: FakeWorker[] = [];
    const result = await exportRecording({
      events: [{ time: 0, type: EventType.NoteOn, pitch: 60, velocity: 80, noteId: 1 }],
      durationSeconds: 60,
      sampleSet: { assets: [], roots: [], buffers: new Map() },
      format: ExportFormat.Wav,
      chunkSeconds: 30,
      renderChunk: async () => ({ left: new Float32Array(10), right: new Float32Array(10) }),
      workerFactory: () => {
        const worker = new FakeWorker();
        workers.push(worker);
        return worker as unknown as Worker;
      },
    });
    expect(result.chunkCount).toBe(2);
    expect(result.mimeType).toBe("audio/wav");
    expect(result.bytes).toBe(44 + 8);
    expect(workers[0]?.terminated).toBe(true);
    const blobBytes = new Uint8Array(await result.blob.arrayBuffer());
    expect(blobBytes.byteLength).toBe(44 + 8);
    expect(String.fromCharCode(...blobBytes.slice(0, 4))).toBe("RIFF");
  });

  it("Worker 报错时终止 Worker 并释放资源", async () => {
    const workers: FakeWorker[] = [];
    await expect(exportRecording({
      events: [],
      durationSeconds: 30,
      sampleSet: { assets: [], roots: [], buffers: new Map() },
      format: ExportFormat.Wav,
      chunkSeconds: 30,
      renderChunk: async () => ({ left: new Float32Array(2), right: new Float32Array(2) }),
      workerFactory: () => {
        const worker = new FakeWorker();
        worker.failOnFinish = true;
        workers.push(worker);
        return worker as unknown as Worker;
      },
    })).rejects.toThrow("编码失败");
    expect(workers[0]?.terminated).toBe(true);
  });

  it("renderChunk 抛错时移除 AbortSignal 与 Worker 监听并终止 Worker", async () => {
    const controller = new AbortController();
    let addCount = 0;
    let removeCount = 0;
    const originalAdd = controller.signal.addEventListener.bind(controller.signal);
    const originalRemove = controller.signal.removeEventListener.bind(controller.signal);
    controller.signal.addEventListener = ((...args: Parameters<typeof originalAdd>) => {
      addCount += 1;
      return originalAdd(...args);
    }) as typeof controller.signal.addEventListener;
    controller.signal.removeEventListener = ((...args: Parameters<typeof originalRemove>) => {
      removeCount += 1;
      return originalRemove(...args);
    }) as typeof controller.signal.removeEventListener;

    const workers: FakeWorker[] = [];
    await expect(exportRecording({
      events: [],
      durationSeconds: 30,
      sampleSet: { assets: [], roots: [], buffers: new Map() },
      format: ExportFormat.Wav,
      chunkSeconds: 30,
      signal: controller.signal,
      renderChunk: async () => { throw new Error("渲染失败"); },
      workerFactory: () => {
        const worker = new FakeWorker();
        workers.push(worker);
        return worker as unknown as Worker;
      },
    })).rejects.toThrow("渲染失败");

    expect(addCount).toBe(1);
    expect(removeCount).toBe(1);
    expect(workers[0]?.terminated).toBe(true);
    expect(workers[0]?.listenerCount).toBe(0);
  });

  it("取消时终止 Worker 并释放资源", async () => {
    const controller = new AbortController();
    const workers: FakeWorker[] = [];
    await expect(exportRecording({
      events: [],
      durationSeconds: 60,
      sampleSet: { assets: [], roots: [], buffers: new Map() },
      format: ExportFormat.Wav,
      chunkSeconds: 30,
      signal: controller.signal,
      renderChunk: async () => {
        controller.abort();
        return { left: new Float32Array(2), right: new Float32Array(2) };
      },
      workerFactory: () => {
        const worker = new FakeWorker();
        workers.push(worker);
        return worker as unknown as Worker;
      },
    })).rejects.toBeInstanceOf(ExportCancelledError);
    expect(workers[0]?.terminated).toBe(true);
  });
});
