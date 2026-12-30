import { BlockReason, getIdleBlockReason } from "../../app/index.ts";
import type { AppState } from "../../app/index.ts";
import { MAX_RECORD_COUNT, MAX_TOTAL_BYTES } from "../../core/index.ts";
import { ExportFormat } from "../../export/index.ts";
import {
  StorageErrorKind, STORAGE_FORMAT_VERSION,
} from "../../storage/index.ts";
import type { CapacityUsage, RecordMetadata, StorageError } from "../../storage/index.ts";

// 阶段 C 界面文案、尺寸与纯格式函数；业务规则仍由 src/app、src/storage、src/export 执行。

export const PAGE_SIZE = 4;
export const ROW_HEIGHT = 92;
export const ROW_STEP = 100;
export const NOTICE_HEIGHT = 40;
export const PAGE_BAR_HEIGHT = 28;
export const EXPORT_MENU_WIDTH = 360;
export const EXPORT_MENU_HEIGHT = 128;

export function formatBytesMbText(bytes: number): string {
  if (bytes <= 0) {
    return "0";
  }
  return (bytes / (1024 * 1024)).toFixed(1).replace(/\.0$/, "");
}

export function usageLineText(usage: CapacityUsage): string {
  const usedMb = formatBytesMbText(usage.totalBytes);
  const maxMb = Math.round(MAX_TOTAL_BYTES / (1024 * 1024));
  return `已保存 ${usage.recordCount}/${MAX_RECORD_COUNT} 条；事件与元数据已用 ${usedMb}/${maxMb} MB（估算值）。`;
}

export function formatSavedAt(ms: number): string {
  const date = new Date(ms);
  if (Number.isNaN(date.getTime())) {
    return "未知时间";
  }
  const pad = (v: number): string => String(v).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function formatEventSize(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  return `${(bytes / 1024).toFixed(1)} KB`;
}

export function busyReasonText(state: AppState): string | null {
  const reason = getIdleBlockReason(state);
  switch (reason) {
    case BlockReason.LiveRecording:
      return "模拟器不空闲：正在现场录制，停止录制后才能回放。";
    case BlockReason.ScoreSessionNotStopped:
      return "模拟器不空闲：曲谱仍在播放或暂停未归零，停止并归零后才能回放。";
    case BlockReason.ReplayNotStopped:
      return "模拟器不空闲：录音回放尚未停止，在主舞台停止回放后才能换一条。";
    default:
      break;
  }
  if (state.hasPendingRecording) {
    return "有尚未命名保存的录音，请先保存或丢弃这次演奏后再回放。";
  }
  return null;
}

/** 与设计 panel-library.js 一致的行数 + 提示条面板高度公式，保证四行约 620、带提示条 668、空列表 400。 */
export function libraryPanelHeight(rowCountOnPage: number, hasNotice: boolean): number {
  const rowsTop = 100 + (hasNotice ? NOTICE_HEIGHT + 8 : 0);
  const rowsBottom = rowsTop + rowCountOnPage * ROW_STEP - 8;
  const pageY = rowsBottom + 12;
  return pageY + PAGE_BAR_HEIGHT + 24 + 64;
}

export function isMetadataUsableByVersion(metadata: RecordMetadata): boolean {
  return metadata.formatVersion === STORAGE_FORMAT_VERSION;
}

export function isCapacityStorageError(err: StorageError): boolean {
  return err.kind === StorageErrorKind.RecordLimit
    || err.kind === StorageErrorKind.BytesLimit
    || err.kind === StorageErrorKind.QuotaExceeded;
}

export interface ExportFormatOption {
  readonly format: ExportFormat;
  readonly name: string;
  readonly desc: string;
}

export const EXPORT_FORMAT_OPTIONS: readonly ExportFormatOption[] = [
  {
    format: ExportFormat.Wav,
    name: "WAV",
    desc: "无损 PCM，适合后期编辑、混音和归档，文件较大",
  },
  {
    format: ExportFormat.Mp3,
    name: "MP3",
    desc: "压缩格式，适合分享、传输和日常回放，文件较小",
  },
];
