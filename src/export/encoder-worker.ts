import { createEncoder } from "wasm-media-encoders";
import type { WasmMediaEncoder } from "wasm-media-encoders";
import { writeWavHeader, WAV_BITS_PER_SAMPLE } from "./wav.ts";
import {
  ExportFormat,
  ExportWorkerMessageType,
  type ExportWorkerInbound,
  type ExportWorkerInitMessage,
  type WorkerScopeLike,
} from "./protocol.ts";

// 编码 Worker：主线程渲染 PCM，Worker 完成 WAV 组装与 MP3 编码，逐片输出避免整段 PCM 常驻。
// 所有消息进入严格串行队列，Init 中的 createEncoder 完成前不会执行任何 Chunk 或 Finish。

const scope = self as unknown as WorkerScopeLike;
let format: ExportFormat = ExportFormat.Wav;
let sampleRate = 48000;
let channels = 2;
let mp3Encoder: WasmMediaEncoder<"audio/mpeg"> | null = null;
let failed = false;
let queue: Promise<void> = Promise.resolve();

function postBytes(bytes: Uint8Array): void {
  scope.postMessage({ type: ExportWorkerMessageType.Part, bytes }, [bytes.buffer]);
}

function encodeWavChunk(left: Float32Array, right: Float32Array): void {
  const frames = left.length;
  const pcm = new Uint8Array(frames * channels * (WAV_BITS_PER_SAMPLE / 8));
  const view = new DataView(pcm.buffer);
  for (let frame = 0; frame < frames; frame += 1) {
    for (let channel = 0; channel < channels; channel += 1) {
      const value = channel === 0 ? left[frame] ?? 0 : right[frame] ?? 0;
      const clamped = Math.min(1, Math.max(-1, value));
      const sample = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
      view.setInt16(frame * channels * 2 + channel * 2, Math.round(sample), true);
    }
  }
  postBytes(pcm);
}

function encodeMp3Chunk(left: Float32Array, right: Float32Array): void {
  if (mp3Encoder === null) {
    throw new Error("MP3 编码器尚未初始化");
  }
  // 该库返回的 Uint8Array 由编码器持有并复用，必须立即复制。
  postBytes(new Uint8Array(mp3Encoder.encode([left, right])));
}

async function handleInit(message: ExportWorkerInitMessage): Promise<void> {
  format = message.format;
  sampleRate = message.sampleRate;
  channels = message.channels;
  if (format === ExportFormat.Wav) {
    const dataBytes = message.totalFrames * channels * (WAV_BITS_PER_SAMPLE / 8);
    postBytes(writeWavHeader(dataBytes, sampleRate, channels));
    return;
  }
  if (message.wasmBytes === undefined) {
    throw new Error("缺少自托管 MP3 WASM 字节");
  }
  mp3Encoder = await createEncoder("audio/mpeg", message.wasmBytes);
  mp3Encoder.configure({ channels: channels as 1 | 2, sampleRate, bitrate: 192 });
}

function reportError(cause: unknown): void {
  failed = true;
  mp3Encoder = null;
  scope.postMessage({
    type: ExportWorkerMessageType.Error,
    message: cause instanceof Error ? cause.message : String(cause),
  });
}

async function handleMessage(message: ExportWorkerInbound): Promise<void> {
  switch (message.type) {
    case ExportWorkerMessageType.Init:
      await handleInit(message);
      return;
    case ExportWorkerMessageType.Chunk:
      if (format === ExportFormat.Wav) {
        encodeWavChunk(message.left, message.right);
      } else {
        encodeMp3Chunk(message.left, message.right);
      }
      return;
    case ExportWorkerMessageType.Finish:
      if (mp3Encoder !== null) {
        postBytes(new Uint8Array(mp3Encoder.finalize()));
        mp3Encoder = null;
      }
      scope.postMessage({ type: ExportWorkerMessageType.Done });
      return;
  }
}

function enqueue(message: ExportWorkerInbound): void {
  if (failed) {
    return;
  }
  queue = queue
    .then(() => (failed ? undefined : handleMessage(message)))
    .catch(reportError);
}

scope.onmessage = (event: MessageEvent<ExportWorkerInbound>) => enqueue(event.data);
