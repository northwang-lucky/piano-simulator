import { EXPORT_SAMPLE_RATE } from "../audio/index.ts";
import type { LoadedSampleSet } from "../audio/index.ts";
import { MP3_WASM_URL } from "../assets/mp3-wasm.ts";
import type { RecordEvent } from "../core/index.ts";
import { buildExportChunks, type ExportChunk } from "./chunk-plan.ts";
import { renderExportChunk, type RenderedChunkPcm } from "./offline-render.ts";
import {
  ExportFormat,
  ExportWorkerMessageType,
  type ExportWorkerInbound,
  type ExportWorkerOutbound,
} from "./protocol.ts";

// 导出编排：同一次事件序列逐片渲染，WAV/MP3 共享同一份 PCM，支持取消与资源清理。

export class ExportCancelledError extends Error {
  override readonly name = "ExportCancelledError";
}

export interface ExportRecordingParams {
  readonly events: readonly RecordEvent[];
  readonly durationSeconds: number;
  readonly sampleSet: LoadedSampleSet;
  readonly format: ExportFormat;
  readonly chunkSeconds?: number;
  readonly signal?: AbortSignal;
  readonly wasmUrl?: string;
  readonly renderChunk?: (chunk: ExportChunk) => Promise<RenderedChunkPcm>;
  readonly workerFactory?: () => Worker;
}

export interface ExportResult {
  readonly blob: Blob;
  readonly mimeType: string;
  readonly bytes: number;
  readonly durationSeconds: number;
  readonly chunkCount: number;
}

const DEFAULT_CHUNK_SECONDS = 30;
const MIME_BY_FORMAT: Readonly<Record<ExportFormat, string>> = {
  [ExportFormat.Wav]: "audio/wav",
  [ExportFormat.Mp3]: "audio/mpeg",
};

async function fetchMp3Wasm(url: string): Promise<ArrayBuffer> {
  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`自托管 MP3 WASM 读取失败：${url}（HTTP ${response.status}）`);
  }
  return response.arrayBuffer();
}

function createDefaultWorker(): Worker {
  return new Worker(new URL("./encoder-worker.ts", import.meta.url), { type: "module" });
}

function sendMessage(worker: Worker, message: ExportWorkerInbound, transfer: Transferable[] = []): void {
  worker.postMessage(message, transfer);
}

export async function exportRecording(params: ExportRecordingParams): Promise<ExportResult> {
  const { events, durationSeconds, sampleSet, format } = params;
  const chunks = buildExportChunks({ durationSeconds, chunkSeconds: params.chunkSeconds ?? DEFAULT_CHUNK_SECONDS });
  const worker = params.workerFactory ? params.workerFactory() : createDefaultWorker();
  const parts: ArrayBuffer[] = [];
  let doneHandle: WaitForDoneHandle | null = null;

  const cleanup = (): void => {
    worker.terminate();
    parts.length = 0;
  };
  const checkAbort = (): void => {
    if (params.signal?.aborted === true) {
      throw new ExportCancelledError("导出已取消");
    }
  };

  try {
    const wasmBytes = format === ExportFormat.Mp3
      ? await fetchMp3Wasm(params.wasmUrl ?? MP3_WASM_URL)
      : undefined;
    checkAbort();
    const totalFrames = Math.round(durationSeconds * EXPORT_SAMPLE_RATE);
    const done = waitForDone(worker, parts, params.signal);
    doneHandle = done;
    // 取消可能先于 await 触发，提前挂接处理避免未捕获拒绝。
    done.promise.catch(() => {});
    sendMessage(worker, {
      type: ExportWorkerMessageType.Init,
      format,
      sampleRate: EXPORT_SAMPLE_RATE,
      channels: 2,
      totalFrames,
      wasmBytes,
    }, wasmBytes === undefined ? [] : [wasmBytes]);

    for (const chunk of chunks) {
      checkAbort();
      const pcm = params.renderChunk
        ? await params.renderChunk(chunk)
        : await renderExportChunk({ events, sampleSet, chunk });
      checkAbort();
      sendMessage(worker, {
        type: ExportWorkerMessageType.Chunk,
        left: pcm.left,
        right: pcm.right,
      }, [pcm.left.buffer, pcm.right.buffer]);
    }
    sendMessage(worker, { type: ExportWorkerMessageType.Finish });
    await done.promise;
    const bytes = parts.reduce((sum, part) => sum + part.byteLength, 0);
    const mimeType = MIME_BY_FORMAT[format];
    return {
      blob: new Blob(parts, { type: mimeType }),
      mimeType,
      bytes,
      durationSeconds,
      chunkCount: chunks.length,
    };
  } finally {
    // 成功、失败、取消与渲染异常路径都移除监听器、终止 Worker 并清理中间数组。
    doneHandle?.dispose();
    cleanup();
  }
}

interface WaitForDoneHandle {
  readonly promise: Promise<void>;
  readonly dispose: () => void;
}

function waitForDone(worker: Worker, parts: ArrayBuffer[], signal?: AbortSignal): WaitForDoneHandle {
  let disposed = false;
  let removeListeners: () => void = () => undefined;
  const promise = new Promise<void>((resolve, reject) => {
    const dispose = (): void => {
      if (disposed) {
        return;
      }
      disposed = true;
      removeListeners();
    };
    removeListeners = () => {
      worker.removeEventListener("message", onMessage);
      worker.removeEventListener("error", onError);
      signal?.removeEventListener("abort", onAbort);
    };
    const onMessage = (event: MessageEvent<ExportWorkerOutbound>): void => {
      const message = event.data;
      if (message.type === ExportWorkerMessageType.Part) {
        parts.push(message.bytes.buffer as ArrayBuffer);
        return;
      }
      dispose();
      if (message.type === ExportWorkerMessageType.Done) {
        resolve();
      } else {
        reject(new Error(message.message));
      }
    };
    const onError = (event: ErrorEvent): void => {
      dispose();
      reject(new Error(event.message || "编码 Worker 异常"));
    };
    const onAbort = (): void => {
      dispose();
      worker.terminate();
      reject(new ExportCancelledError("导出已取消"));
    };
    worker.addEventListener("message", onMessage);
    worker.addEventListener("error", onError);
    signal?.addEventListener("abort", onAbort, { once: true });
  });
  return {
    promise,
    dispose: () => {
      disposed = true;
      removeListeners();
    },
  };
}
