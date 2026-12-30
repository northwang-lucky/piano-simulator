// 主线程与编码 Worker 的消息协议。

export enum ExportFormat {
  Wav = "wav",
  Mp3 = "mp3",
}

export enum ExportWorkerMessageType {
  Init = "init",
  Chunk = "chunk",
  Finish = "finish",
  Part = "part",
  Done = "done",
  Error = "error",
}

export interface ExportWorkerInitMessage {
  readonly type: ExportWorkerMessageType.Init;
  readonly format: ExportFormat;
  readonly sampleRate: number;
  readonly channels: number;
  readonly totalFrames: number;
  readonly wasmBytes?: ArrayBuffer;
}

export interface ExportWorkerChunkMessage {
  readonly type: ExportWorkerMessageType.Chunk;
  readonly left: Float32Array;
  readonly right: Float32Array;
}

export interface ExportWorkerFinishMessage {
  readonly type: ExportWorkerMessageType.Finish;
}

export interface ExportWorkerPartMessage {
  readonly type: ExportWorkerMessageType.Part;
  readonly bytes: Uint8Array;
}

export interface ExportWorkerDoneMessage {
  readonly type: ExportWorkerMessageType.Done;
}

export interface ExportWorkerErrorMessage {
  readonly type: ExportWorkerMessageType.Error;
  readonly message: string;
}

export type ExportWorkerInbound =
  | ExportWorkerInitMessage
  | ExportWorkerChunkMessage
  | ExportWorkerFinishMessage;

export type ExportWorkerOutbound =
  | ExportWorkerPartMessage
  | ExportWorkerDoneMessage
  | ExportWorkerErrorMessage;

export interface WorkerScopeLike {
  onmessage: ((event: MessageEvent<ExportWorkerInbound>) => void) | null;
  postMessage(message: ExportWorkerOutbound, transfer?: Transferable[]): void;
}
