import { useCallback, useEffect, useRef, useState } from "react";
import { RecordingDatabase, StorageError } from "../../storage/index.ts";
import type { CapacityUsage, RecordMetadata, StorageEstimateResult } from "../../storage/index.ts";

const SYNC_CHANNEL_NAME = "piano-simulator-recordings-sync";
const TOAST_DURATION_MS = 6500;

export interface StageCToast {
  readonly id: number;
  readonly text: string;
  readonly tone: "info" | "warn" | "error";
}

export interface RecordingDbController {
  readonly getDb: () => RecordingDatabase;
  readonly records: readonly RecordMetadata[];
  readonly usage: CapacityUsage;
  readonly estimate: StorageEstimateResult | null;
  readonly persistRisk: boolean;
  readonly versionChanged: boolean;
  readonly unusableIds: ReadonlySet<string>;
  readonly storageNotice: string | null;
  readonly setStorageNotice: (text: string | null) => void;
  readonly markUnusable: (id: string) => void;
  readonly refresh: () => Promise<void>;
  readonly broadcastChanged: () => void;
  readonly toast: StageCToast | null;
  readonly showToast: (text: string, tone?: "info" | "warn" | "error") => void;
  readonly dismissToast: () => void;
}

/** IndexedDB 连接、元数据列表、容量估算与跨标签页变更通知的共享控制器；存储算法全部走 RecordingDatabase。 */
export function useRecordingDb(): RecordingDbController {
  const dbRef = useRef<RecordingDatabase | null>(null);
  const [records, setRecords] = useState<readonly RecordMetadata[]>([]);
  const [usage, setUsage] = useState<CapacityUsage>({ recordCount: 0, totalBytes: 0 });
  const [estimate, setEstimate] = useState<StorageEstimateResult | null>(null);
  const [versionChanged, setVersionChanged] = useState(false);
  const [unusableIds, setUnusableIds] = useState<ReadonlySet<string>>(new Set());
  const [storageNotice, setStorageNotice] = useState<string | null>(null);
  const [toast, setToast] = useState<StageCToast | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const channelRef = useRef<BroadcastChannel | null>(null);

  const getDb = useCallback((): RecordingDatabase => {
    if (dbRef.current === null) {
      dbRef.current = new RecordingDatabase({
        onVersionChange: () => {
          setVersionChanged(true);
          setStorageNotice("录音数据库已在其他标签页变更版本，本页连接已关闭。请刷新页面后继续。");
        },
      });
    }
    return dbRef.current;
  }, []);

  const showToast = useCallback((text: string, tone: "info" | "warn" | "error" = "info"): void => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast({ id: Date.now() + Math.random(), text, tone });
    toastTimerRef.current = window.setTimeout(() => setToast(null), TOAST_DURATION_MS);
  }, []);

  const dismissToast = useCallback((): void => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setToast(null);
  }, []);

  const refresh = useCallback(async (): Promise<void> => {
    try {
      const db = getDb();
      const list = await db.listRecords();
      const used = await db.getUsedSpace();
      const est = await db.getStorageEstimate();
      setRecords(list);
      setUsage(used);
      setEstimate(est);
    } catch (cause) {
      const message = cause instanceof StorageError
        ? cause.message
        : cause instanceof Error
          ? cause.message
          : "读取本机录音记录失败";
      setStorageNotice(message);
    }
  }, [getDb]);

  const broadcastChanged = useCallback((): void => {
    try {
      channelRef.current?.postMessage("changed");
    } catch {
      // BroadcastChannel 不可用时静默跳过，列表仍会在打开或聚焦时刷新。
    }
  }, []);

  const markUnusable = useCallback((id: string): void => {
    setUnusableIds((prev) => new Set(prev).add(id));
  }, []);

  useEffect(() => {
    void refresh();
    if (typeof BroadcastChannel !== "undefined") {
      const channel = new BroadcastChannel(SYNC_CHANNEL_NAME);
      channel.onmessage = () => {
        void refresh();
      };
      channelRef.current = channel;
    }
    const handleFocus = (): void => {
      void refresh();
    };
    window.addEventListener("focus", handleFocus);
    return () => {
      window.removeEventListener("focus", handleFocus);
      channelRef.current?.close();
      channelRef.current = null;
      dbRef.current?.close();
      dbRef.current = null;
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, [refresh]);

  return {
    getDb,
    records,
    usage,
    estimate,
    persistRisk: estimate?.persisted === false,
    versionChanged,
    unusableIds,
    storageNotice,
    setStorageNotice,
    markUnusable,
    refresh,
    broadcastChanged,
    toast,
    showToast,
    dismissToast,
  };
}
