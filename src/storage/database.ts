import {
  getCapacityUsage,
  isRecordUsable,
  MAX_RECORD_NAME_LENGTH,
  sanitizeFileName,
  STORAGE_FORMAT_VERSION,
  checkSaveCapacity,
  type CapacityUsage,
  type RecordMetadata,
  type StoredRecording,
} from "./limits.ts";
import { utf8ByteLength } from "../core/index.ts";

// IndexedDB 双对象存储：records 存元数据，events 存紧凑事件串。
// 数量与 50 MB 校验在同一读写事务内完成，跨标签页串行生效。

export const DEFAULT_DB_NAME = "piano-simulator-recordings";
export const DB_VERSION = 1;
export const RECORDS_STORE = "records";
export const EVENTS_STORE = "events";
export const SAVED_AT_INDEX = "savedAt";

export enum StorageErrorKind {
  RecordLimit = "recordLimit",
  BytesLimit = "bytesLimit",
  QuotaExceeded = "quotaExceeded",
  Corrupted = "corrupted",
  TransactionFailed = "transactionFailed",
  VersionChange = "versionchange",
  DatabaseUnavailable = "databaseUnavailable",
}

export class StorageError extends Error {
  override readonly name = "StorageError";
  constructor(
    readonly kind: StorageErrorKind,
    message: string,
    options?: ErrorOptions,
  ) {
    super(message, options);
  }
}

export interface RecordingDatabaseParams {
  readonly factory?: IDBFactory;
  readonly dbName?: string;
  readonly onVersionChange?: () => void;
}

export interface SaveRecordingParams {
  readonly eventsText: string;
  readonly name: string;
  readonly durationSeconds: number;
  readonly eventCount: number;
}

export interface StorageEstimateResult {
  readonly usage: number | null;
  readonly quota: number | null;
  readonly persisted: boolean | null;
  readonly persistDenied: boolean;
}

export type SaveRecordingResult = [err: StorageError | null, metadata: RecordMetadata | null];
export type LoadRecordingResult = [err: StorageError | null, recording: StoredRecording | null];
export type OperationResult = [err: StorageError | null];

function requestToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("IndexedDB 请求失败"));
  });
}

function transactionDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("IndexedDB 事务失败"));
    tx.onabort = () => reject(tx.error ?? new Error("IndexedDB 事务已中止"));
  });
}

function normalizeName(name: string): string {
  const cleaned = name.trim().slice(0, MAX_RECORD_NAME_LENGTH);
  return sanitizeFileName(cleaned).slice(0, MAX_RECORD_NAME_LENGTH);
}

function createRecordId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `rec-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function classifyError(cause: unknown): StorageError {
  if (cause instanceof StorageError) {
    return cause;
  }
  const domError = cause as { name?: string } | null;
  if (domError?.name === "QuotaExceededError") {
    return new StorageError(StorageErrorKind.QuotaExceeded, "浏览器存储空间不足", { cause });
  }
  return new StorageError(StorageErrorKind.TransactionFailed, "IndexedDB 事务失败", { cause });
}

export class RecordingDatabase {
  private readonly factory: IDBFactory | undefined;
  private readonly dbName: string;
  private readonly onVersionChange: (() => void) | undefined;
  private connection: IDBDatabase | null = null;
  private persistRequested = false;

  constructor(params: RecordingDatabaseParams = {}) {
    this.factory = params.factory;
    this.dbName = params.dbName ?? DEFAULT_DB_NAME;
    this.onVersionChange = params.onVersionChange;
  }

  private getFactory(): IDBFactory {
    const factory = this.factory ?? (typeof indexedDB === "undefined" ? undefined : indexedDB);
    if (factory === undefined) {
      throw new StorageError(StorageErrorKind.DatabaseUnavailable, "当前环境不支持 IndexedDB");
    }
    return factory;
  }

  private async open(): Promise<IDBDatabase> {
    if (this.connection !== null) {
      return this.connection;
    }
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = this.getFactory().open(this.dbName, DB_VERSION);
      request.onupgradeneeded = () => {
        const database = request.result;
        if (!database.objectStoreNames.contains(RECORDS_STORE)) {
          const records = database.createObjectStore(RECORDS_STORE, { keyPath: "id" });
          records.createIndex(SAVED_AT_INDEX, SAVED_AT_INDEX);
        }
        if (!database.objectStoreNames.contains(EVENTS_STORE)) {
          database.createObjectStore(EVENTS_STORE, { keyPath: "id" });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error ?? new Error("打开 IndexedDB 失败"));
      request.onblocked = () => {
        reject(new StorageError(StorageErrorKind.VersionChange, "数据库升级被其他标签页阻塞"));
      };
    });
    db.onversionchange = () => {
      db.close();
      this.connection = null;
      this.onVersionChange?.();
    };
    this.connection = db;
    return db;
  }

  async listRecords(): Promise<RecordMetadata[]> {
    const db = await this.open();
    const tx = db.transaction(RECORDS_STORE, "readonly");
    const records = await requestToPromise(tx.objectStore(RECORDS_STORE).getAll() as IDBRequest<RecordMetadata[]>);
    return records.sort((a, b) => b.savedAt - a.savedAt);
  }

  async getUsedSpace(): Promise<CapacityUsage> {
    return getCapacityUsage(await this.listRecords());
  }

  async getEvents(id: string): Promise<string | null> {
    const db = await this.open();
    const tx = db.transaction(EVENTS_STORE, "readonly");
    const row = await requestToPromise(
      tx.objectStore(EVENTS_STORE).get(id) as IDBRequest<{ id: string; eventsText: string } | undefined>,
    );
    return row?.eventsText ?? null;
  }

  async loadRecording(id: string): Promise<LoadRecordingResult> {
    const db = await this.open();
    const tx = db.transaction([RECORDS_STORE, EVENTS_STORE], "readonly");
    const [metadata, row] = await Promise.all([
      requestToPromise(tx.objectStore(RECORDS_STORE).get(id) as IDBRequest<RecordMetadata | undefined>),
      requestToPromise(
        tx.objectStore(EVENTS_STORE).get(id) as IDBRequest<{ id: string; eventsText: string } | undefined>,
      ),
    ]);
    if (metadata === undefined || row === undefined) {
      return [new StorageError(StorageErrorKind.Corrupted, "记录或事件数据缺失"), null];
    }
    if (!isRecordUsable(metadata, row.eventsText)) {
      return [new StorageError(StorageErrorKind.Corrupted, "记录损坏或格式版本无法读取"), null];
    }
    return [null, { metadata, eventsText: row.eventsText }];
  }

  async saveRecording(params: SaveRecordingParams): Promise<SaveRecordingResult> {
    let db: IDBDatabase;
    try {
      db = await this.open();
    } catch (cause) {
      return [classifyError(cause), null];
    }
    const id = createRecordId();
    const metadata: RecordMetadata = {
      id,
      name: normalizeName(params.name),
      durationSeconds: params.durationSeconds,
      savedAt: Date.now(),
      eventCount: params.eventCount,
      serializedBytes: utf8ByteLength(params.eventsText),
      formatVersion: STORAGE_FORMAT_VERSION,
    };
    try {
      const tx = db.transaction([RECORDS_STORE, EVENTS_STORE], "readwrite");
      const recordsStore = tx.objectStore(RECORDS_STORE);
      const eventsStore = tx.objectStore(EVENTS_STORE);
      const existing = await requestToPromise(recordsStore.getAll() as IDBRequest<RecordMetadata[]>);
      const [capacityErr] = checkSaveCapacity(getCapacityUsage(existing), {
        metadata,
        eventsText: params.eventsText,
      });
      if (capacityErr !== null) {
        tx.abort();
        const kind = capacityErr === "recordLimit"
          ? StorageErrorKind.RecordLimit
          : StorageErrorKind.BytesLimit;
        return [new StorageError(kind, kind === StorageErrorKind.RecordLimit ? "已达到 50 条记录上限" : "已达到 50 MB 容量上限"), null];
      }
      recordsStore.put(metadata);
      eventsStore.put({ id, eventsText: params.eventsText });
      await transactionDone(tx);
      await this.requestPersistenceIfNeeded();
      return [null, metadata];
    } catch (cause) {
      return [classifyError(cause), null];
    }
  }

  async renameRecord(id: string, newName: string): Promise<OperationResult> {
    let db: IDBDatabase;
    try {
      db = await this.open();
    } catch (cause) {
      return [classifyError(cause)];
    }
    try {
      const tx = db.transaction(RECORDS_STORE, "readwrite");
      const store = tx.objectStore(RECORDS_STORE);
      const metadata = await requestToPromise(store.get(id) as IDBRequest<RecordMetadata | undefined>);
      if (metadata === undefined) {
        tx.abort();
        return [new StorageError(StorageErrorKind.Corrupted, "记录不存在")];
      }
      store.put({ ...metadata, name: normalizeName(newName) });
      await transactionDone(tx);
      return [null];
    } catch (cause) {
      return [classifyError(cause)];
    }
  }

  async deleteRecord(id: string): Promise<OperationResult> {
    let db: IDBDatabase;
    try {
      db = await this.open();
    } catch (cause) {
      return [classifyError(cause)];
    }
    try {
      const tx = db.transaction([RECORDS_STORE, EVENTS_STORE], "readwrite");
      tx.objectStore(RECORDS_STORE).delete(id);
      tx.objectStore(EVENTS_STORE).delete(id);
      await transactionDone(tx);
      return [null];
    } catch (cause) {
      return [classifyError(cause)];
    }
  }

  async getStorageEstimate(): Promise<StorageEstimateResult> {
    if (typeof navigator === "undefined" || navigator.storage === undefined) {
      return { usage: null, quota: null, persisted: null, persistDenied: false };
    }
    let persisted: boolean | null = null;
    let persistDenied = false;
    if (typeof navigator.storage.persisted === "function") {
      try {
        persisted = await navigator.storage.persisted();
      } catch {
        persisted = null;
      }
    }
    let usage: number | null = null;
    let quota: number | null = null;
    if (typeof navigator.storage.estimate === "function") {
      try {
        const estimate = await navigator.storage.estimate();
        usage = estimate.usage ?? null;
        quota = estimate.quota ?? null;
      } catch {
        usage = null;
        quota = null;
      }
    }
    return { usage, quota, persisted, persistDenied };
  }

  private async requestPersistenceIfNeeded(): Promise<void> {
    if (this.persistRequested || typeof navigator === "undefined" || navigator.storage === undefined) {
      return;
    }
    this.persistRequested = true;
    if (typeof navigator.storage.persist === "function") {
      try {
        await navigator.storage.persist();
      } catch {
        // 拒绝持久保留时仍允许保存，界面依据 getStorageEstimate 提示风险。
      }
    }
  }

  close(): void {
    this.connection?.close();
    this.connection = null;
  }
}
