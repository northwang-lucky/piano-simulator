import { useCallback, useRef, useState } from "react";
import type { Dispatch } from "react";
import { deserializeEvents } from "../../core/index.ts";
import { AppActionType } from "../../app/index.ts";
import type { AppAction, AppState } from "../../app/index.ts";
import {
  ExportCancelledError, ExportFormat, exportRecording,
} from "../../export/index.ts";
import { StorageError, sanitizeFileName } from "../../storage/index.ts";
import type { RecordMetadata } from "../../storage/index.ts";
import type { PianoAudioController } from "./use-piano-audio.ts";
import type { RecordingDbController } from "./use-recording-db.ts";
import type { ReplayController } from "./use-replay-controller.ts";

export type LibraryDialogState =
  | { readonly kind: "rename"; readonly record: RecordMetadata }
  | { readonly kind: "delete"; readonly record: RecordMetadata };

export interface RecordLibraryParams {
  readonly appState: AppState;
  readonly dispatch: Dispatch<AppAction>;
  readonly audio: PianoAudioController;
  readonly dbCtl: RecordingDbController;
  readonly replay: ReplayController;
  readonly openLibraryModal: () => void;
  readonly closeLibraryModal: () => void;
  readonly startRecording: () => void;
}

export interface RecordLibraryController {
  readonly exporting: boolean;
  readonly exportingRecordId: string | null;
  readonly exportingFormat: ExportFormat | null;
  readonly dialog: LibraryDialogState | null;
  readonly dialogSaving: boolean;
  readonly dialogError: string | null;
  readonly canGoRecord: boolean;
  readonly goRecordTitle: string;
  readonly openLibrary: () => void;
  readonly closeLibrary: () => void;
  readonly goRecordFromLibrary: () => void;
  readonly requestRename: (record: RecordMetadata) => void;
  readonly requestDelete: (record: RecordMetadata) => void;
  readonly cancelDialog: () => void;
  readonly confirmRename: (newName: string) => Promise<void>;
  readonly confirmDelete: () => Promise<void>;
  readonly startExport: (recordId: string, format: ExportFormat) => Promise<void>;
  readonly cancelExport: () => void;
}

function errorMessageOf(cause: unknown, fallback: string): string {
  if (cause instanceof StorageError) {
    return cause.message;
  }
  return cause instanceof Error ? cause.message : fallback;
}

function triggerDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 15000);
}

/** 录音记录列表、重命名、删除与单下拉导出：全部调用 RecordingDatabase 与 exportRecording。 */
export function useRecordLibrary(params: RecordLibraryParams): RecordLibraryController {
  const paramsRef = useRef(params);
  paramsRef.current = params;

  const [exportingState, setExportingState] = useState<{ recordId: string; format: ExportFormat } | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const [dialog, setDialog] = useState<LibraryDialogState | null>(null);
  const [dialogSaving, setDialogSaving] = useState(false);
  const [dialogError, setDialogError] = useState<string | null>(null);

  const openLibrary = useCallback((): void => {
    setDialog(null);
    void paramsRef.current.dbCtl.refresh();
    paramsRef.current.openLibraryModal();
  }, []);

  const closeLibrary = useCallback((): void => {
    setDialog(null);
    // 若是从「管理记录」进来的，关闭列表后若仍有未保存录音会自动回到录制完成弹窗。
    paramsRef.current.closeLibraryModal();
  }, []);

  const goRecordFromLibrary = useCallback((): void => {
    const p = paramsRef.current;
    if (p.appState.hasPendingRecording) {
      p.closeLibraryModal();
      return;
    }
    if (p.appState.recordingActive || p.appState.replayActive || p.appState.exporting) {
      return;
    }
    p.closeLibraryModal();
    p.startRecording();
  }, []);

  const requestRename = useCallback((record: RecordMetadata): void => {
    setDialogError(null);
    setDialog({ kind: "rename", record });
  }, []);

  const requestDelete = useCallback((record: RecordMetadata): void => {
    setDialogError(null);
    setDialog({ kind: "delete", record });
  }, []);

  const dialogSavingRef = useRef(false);
  dialogSavingRef.current = dialogSaving;

  const cancelDialog = useCallback((): void => {
    if (dialogSavingRef.current) {
      return;
    }
    setDialog(null);
    setDialogError(null);
  }, []);

  const confirmRename = useCallback(async (newName: string): Promise<void> => {
    if (dialog?.kind !== "rename" || dialogSaving) {
      return;
    }
    const cleaned = newName.trim();
    if (cleaned.length === 0) {
      setDialogError("名称去掉首尾空白后不能为空");
      return;
    }
    setDialogSaving(true);
    setDialogError(null);
    try {
      const [err] = await paramsRef.current.dbCtl.getDb().renameRecord(dialog.record.id, cleaned);
      if (err !== null) {
        setDialogError(err.message);
        return;
      }
      setDialog(null);
      await paramsRef.current.dbCtl.refresh();
      paramsRef.current.dbCtl.broadcastChanged();
      paramsRef.current.dbCtl.showToast("已重命名记录。", "info");
    } finally {
      setDialogSaving(false);
    }
  }, [dialog, dialogSaving]);

  const confirmDelete = useCallback(async (): Promise<void> => {
    if (dialog?.kind !== "delete" || dialogSaving) {
      return;
    }
    setDialogSaving(true);
    try {
      const p = paramsRef.current;
      if (p.replay.activeRecordId === dialog.record.id) {
        p.replay.stopReplay();
      }
      const [err] = await p.dbCtl.getDb().deleteRecord(dialog.record.id);
      if (err !== null) {
        setDialogError(err.message);
        p.dbCtl.showToast(err.message, "error");
        return;
      }
      setDialog(null);
      await p.dbCtl.refresh();
      p.dbCtl.broadcastChanged();
      p.dbCtl.showToast("已删除本机录音记录。", "info");
    } finally {
      setDialogSaving(false);
    }
  }, [dialog, dialogSaving]);

  const startExport = useCallback(async (recordId: string, format: ExportFormat): Promise<void> => {
    const p = paramsRef.current;
    if (exportingState !== null || p.appState.exporting) {
      p.dbCtl.showToast("已有导出任务在进行中，请先完成或取消当前导出。", "warn");
      return;
    }
    const sampleSet = p.audio.sampleSetRef.current;
    if (sampleSet === null) {
      p.dbCtl.showToast("钢琴采样尚未加载完成，请稍候再导出。", "warn");
      return;
    }
    const meta = p.dbCtl.records.find((row) => row.id === recordId);
    if (meta === undefined) {
      await p.dbCtl.refresh();
      p.dbCtl.showToast("未找到该录音记录，请刷新列表。", "error");
      return;
    }

    const db = p.dbCtl.getDb();
    const [loadErr, stored] = await db.loadRecording(recordId);
    if (loadErr !== null || stored === null) {
      p.dbCtl.markUnusable(recordId);
      await p.dbCtl.refresh();
      p.dbCtl.showToast(loadErr?.message ?? "记录不可用，无法导出。", "error");
      return;
    }
    const [desErr, events] = deserializeEvents(stored.eventsText);
    if (desErr !== null) {
      p.dbCtl.markUnusable(recordId);
      await p.dbCtl.refresh();
      p.dbCtl.showToast("录音事件损坏，无法导出。", "error");
      return;
    }

    const controller = new AbortController();
    abortRef.current = controller;
    // 包装 workerFactory 记录创建的 Worker，在 finally 兜底终止，防止单次导出后 Worker 残留。
    const createdWorkers: Worker[] = [];
    const workerFactory = (): Worker => {
      const worker = new Worker(new URL("../../export/encoder-worker.ts", import.meta.url), { type: "module" });
      createdWorkers.push(worker);
      return worker;
    };

    p.dispatch({ type: AppActionType.StartExport });
    setExportingState({ recordId, format });
    p.dbCtl.showToast(`正在导出 ${format.toUpperCase()}，可在完成后到浏览器下载列表查看…`, "info");

    try {
      const result = await exportRecording({
        events,
        durationSeconds: meta.durationSeconds,
        sampleSet,
        format,
        signal: controller.signal,
        workerFactory,
      });
      const ext = format === ExportFormat.Wav ? "wav" : "mp3";
      const fileName = `${sanitizeFileName(meta.name)}.${ext}`;
      triggerDownload(result.blob, fileName);
      p.dbCtl.showToast(`已导出 ${fileName}（${Math.round(result.bytes / 1024)} KB）`, "info");
    } catch (cause) {
      if (cause instanceof ExportCancelledError) {
        p.dbCtl.showToast("已取消导出，未生成文件。", "info");
      } else {
        p.dbCtl.showToast(`导出失败：${errorMessageOf(cause, "未知错误")}`, "error");
      }
    } finally {
      for (const worker of createdWorkers) {
        worker.terminate();
      }
      abortRef.current = null;
      setExportingState(null);
      p.dispatch({ type: AppActionType.FinishExport });
    }
  }, [exportingState]);

  const cancelExport = useCallback((): void => {
    abortRef.current?.abort();
  }, []);

  const { appState } = params;
  const hasPending = appState.hasPendingRecording;
  const canGoRecord = !appState.recordingActive && !appState.replayActive && !hasPending && !appState.exporting;
  const goRecordTitle = hasPending
    ? "请先保存或丢弃当前待保存的录音，再开始新录制"
    : appState.recordingActive
      ? "正在现场录制中"
      : appState.replayActive
        ? "正在录音回放，请先在主舞台停止回放"
        : "关闭列表并开始现场录制";

  return {
    exporting: exportingState !== null,
    exportingRecordId: exportingState?.recordId ?? null,
    exportingFormat: exportingState?.format ?? null,
    dialog,
    dialogSaving,
    dialogError,
    canGoRecord,
    goRecordTitle,
    openLibrary,
    closeLibrary,
    goRecordFromLibrary,
    requestRename,
    requestDelete,
    cancelDialog,
    confirmRename,
    confirmDelete,
    startExport,
    cancelExport,
  };
}
