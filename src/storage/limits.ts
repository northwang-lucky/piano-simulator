import {
  MAX_RECORD_COUNT,
  MAX_RECORD_NAME_LENGTH,
  MAX_RECORD_PREFIX_LENGTH,
  MAX_TOTAL_BYTES,
  RECORD_FORMAT_VERSION,
  TIME_SUFFIX_LENGTH,
  utf8ByteLength,
} from "../core/index.ts";

// 录音元数据与容量保护：条数与总字节数统一按实际序列化结果的 UTF-8 字节计算。

export { MAX_RECORD_NAME_LENGTH };
export const STORAGE_MAX_RECORD_COUNT = MAX_RECORD_COUNT;
export const STORAGE_MAX_TOTAL_BYTES = MAX_TOTAL_BYTES;
export const STORAGE_FORMAT_VERSION = RECORD_FORMAT_VERSION;

export interface RecordMetadata {
  readonly id: string;
  readonly name: string;
  readonly durationSeconds: number;
  readonly savedAt: number;
  readonly eventCount: number;
  readonly serializedBytes: number;
  readonly formatVersion: number;
}

export interface StoredRecording {
  readonly metadata: RecordMetadata;
  readonly eventsText: string;
}

export enum CapacityErrorKind {
  RecordLimit = "recordLimit",
  BytesLimit = "bytesLimit",
}

export interface CapacityUsage {
  readonly recordCount: number;
  readonly totalBytes: number;
}

export type CapacityCheckResult = [err: CapacityErrorKind | null, allowed: boolean];

export function metadataBytes(metadata: RecordMetadata): number {
  return utf8ByteLength(JSON.stringify(metadata));
}

export function computeUsedBytes(metadatas: readonly RecordMetadata[]): number {
  return metadatas.reduce((sum, metadata) => sum + metadataBytes(metadata) + metadata.serializedBytes, 0);
}

export function getCapacityUsage(metadatas: readonly RecordMetadata[]): CapacityUsage {
  return { recordCount: metadatas.length, totalBytes: computeUsedBytes(metadatas) };
}

export function checkSaveCapacity(
  usage: CapacityUsage,
  next: StoredRecording,
  maxCount = STORAGE_MAX_RECORD_COUNT,
  maxBytes = STORAGE_MAX_TOTAL_BYTES,
): CapacityCheckResult {
  if (usage.recordCount + 1 > maxCount) {
    return [CapacityErrorKind.RecordLimit, false];
  }
  const nextBytes = metadataBytes(next.metadata) + next.metadata.serializedBytes;
  if (usage.totalBytes + nextBytes > maxBytes) {
    return [CapacityErrorKind.BytesLimit, false];
  }
  return [null, true];
}

function pad(value: number, width = 2): string {
  return String(value).padStart(width, "0");
}

export function buildTimeSuffix(date: Date): string {
  const part = `${pad(date.getFullYear(), 4)}${pad(date.getMonth() + 1)}${pad(date.getDate())}_${pad(date.getHours())}${pad(date.getMinutes())}${pad(date.getSeconds())}`;
  return `_${part}`;
}

export function buildDefaultRecordingName(prefix: string, date: Date): string {
  const suffix = buildTimeSuffix(date);
  if (suffix.length !== TIME_SUFFIX_LENGTH) {
    throw new RangeError("时间后缀长度不符合约定");
  }
  const cleaned = prefix.slice(0, MAX_RECORD_PREFIX_LENGTH).replace(/\s+$/, "");
  const safePrefix = cleaned.length > 0 ? cleaned : "未命名曲谱";
  return `${safePrefix}${suffix}`.slice(0, MAX_RECORD_NAME_LENGTH);
}

export function sanitizeFileName(name: string): string {
  const cleaned = name
    .replace(/[\\/:*?"<>|\x00-\x1f]+/g, "_")
    .trim()
    .replace(/^_+|_+$/g, "");
  return cleaned.length > 0 ? cleaned : "未命名";
}

export function isRecordUsable(metadata: RecordMetadata, eventsText: string): boolean {
  if (metadata.formatVersion !== STORAGE_FORMAT_VERSION) {
    return false;
  }
  if (utf8ByteLength(eventsText) !== metadata.serializedBytes) {
    return false;
  }
  try {
    const parsed: unknown = JSON.parse(eventsText);
    return Array.isArray(parsed);
  } catch {
    return false;
  }
}
