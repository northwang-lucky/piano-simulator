import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ExportFormat,
  ExportWorkerMessageType,
  type ExportWorkerInbound,
  type ExportWorkerOutbound,
  type WorkerScopeLike,
} from "../../src/export/protocol.ts";

const state = vi.hoisted(() => ({
  events: [] as string[],
  createEncoderDelayMs: 40,
}));

vi.mock("wasm-media-encoders", () => ({
  createEncoder: vi.fn(async () => {
    await new Promise((resolve) => setTimeout(resolve, state.createEncoderDelayMs));
    state.events.push("createEncoder");
    return {
      configure: () => { state.events.push("configure"); },
      encode: () => {
        expect(state.events).toContain("configure");
        state.events.push("encode");
        return new Uint8Array([1, 2, 3]);
      },
      finalize: () => {
        state.events.push("finalize");
        return new Uint8Array([4, 5]);
      },
    };
  }),
}));

class FakeWorkerScope implements WorkerScopeLike {
  onmessage: ((event: MessageEvent<ExportWorkerInbound>) => void) | null = null;
  readonly outbound: ExportWorkerOutbound[] = [];
  postMessage(message: ExportWorkerOutbound): void {
    this.outbound.push(message);
  }
  send(message: ExportWorkerInbound): void {
    this.onmessage?.({ data: message } as MessageEvent<ExportWorkerInbound>);
  }
}

const originalSelf = Object.getOwnPropertyDescriptor(globalThis, "self");

async function loadWorker(scope: FakeWorkerScope, suffix: string): Promise<void> {
  Object.defineProperty(globalThis, "self", { value: scope, configurable: true, writable: true });
  const modulePath = `../../src/export/encoder-worker.ts?race=${suffix}`;
  await import(modulePath);
}

afterEach(() => {
  if (originalSelf === undefined) {
    Reflect.deleteProperty(globalThis, "self");
  } else {
    Object.defineProperty(globalThis, "self", originalSelf);
  }
});

describe("编码 Worker 消息串行队列", () => {
  it("createEncoder 人为延迟时，连续发送 Init、Chunk、Finish 也不会提前编码", async () => {
    state.events = [];
    const scope = new FakeWorkerScope();
    await loadWorker(scope, "1");

    const chunk = { left: new Float32Array(4), right: new Float32Array(4) };
    scope.send({ type: ExportWorkerMessageType.Init, format: ExportFormat.Mp3, sampleRate: 48000, channels: 2, totalFrames: 8, wasmBytes: new ArrayBuffer(8) });
    scope.send({ type: ExportWorkerMessageType.Chunk, ...chunk });
    scope.send({ type: ExportWorkerMessageType.Chunk, ...chunk });
    scope.send({ type: ExportWorkerMessageType.Finish });

    const deadline = Date.now() + 3000;
    while (!scope.outbound.some((m) => m.type === ExportWorkerMessageType.Done || m.type === ExportWorkerMessageType.Error) && Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 10));
    }

    expect(scope.outbound.some((m) => m.type === ExportWorkerMessageType.Error)).toBe(false);
    expect(scope.outbound.some((m) => m.type === ExportWorkerMessageType.Done)).toBe(true);
    expect(state.events).toEqual(["createEncoder", "configure", "encode", "encode", "finalize"]);
    expect(scope.outbound.filter((m) => m.type === ExportWorkerMessageType.Part)).toHaveLength(3);
  });

  it("Init 失败时上报错误并清理，不继续处理后续分片", async () => {
    state.events = [];
    const scope = new FakeWorkerScope();
    await loadWorker(scope, "2");
    scope.send({ type: ExportWorkerMessageType.Init, format: ExportFormat.Mp3, sampleRate: 48000, channels: 2, totalFrames: 8 });
    scope.send({ type: ExportWorkerMessageType.Chunk, left: new Float32Array(2), right: new Float32Array(2) });
    const deadline = Date.now() + 2000;
    while (!scope.outbound.some((m) => m.type === ExportWorkerMessageType.Error) && Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 10));
    }
    expect(scope.outbound.some((m) => m.type === ExportWorkerMessageType.Error)).toBe(true);
    expect(state.events).toEqual([]);
  });
});
