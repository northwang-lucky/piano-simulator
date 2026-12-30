import "fake-indexeddb/auto";
import { describe, expect, it } from "vitest";
import {
  RecordingDatabase,
  StorageErrorKind,
  STORAGE_MAX_RECORD_COUNT,
  type SaveRecordingParams,
} from "../../src/storage/index.ts";
import { EventType, serializeEvents } from "../../src/core/index.ts";

function sampleParams(name: string, eventsText?: string): SaveRecordingParams {
  const text = eventsText ?? serializeEvents([
    { time: 0, type: EventType.NoteOn, pitch: 60, velocity: 80, noteId: 1 },
    { time: 0.5, type: EventType.NoteOff, pitch: 60, velocity: 0, noteId: 1 },
  ]);
  return { name, eventsText: text, durationSeconds: 2, eventCount: 2 };
}

function uniqueDbName(): string {
  return `piano-test-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

describe("IndexedDB 双对象存储", () => {
  it("保存、列表、加载事件、重命名与删除覆盖两个对象存储", async () => {
    const db = new RecordingDatabase({ dbName: uniqueDbName() });
    const [saveErr, metadata] = await db.saveRecording(sampleParams("录音 A"));
    expect(saveErr).toBeNull();
    expect(metadata?.name).toBe("录音 A");

    const list = await db.listRecords();
    expect(list).toHaveLength(1);
    const [loadErr, loaded] = await db.loadRecording(metadata?.id ?? "");
    expect(loadErr).toBeNull();
    expect(loaded?.eventsText).toBe(sampleParams("录音 A").eventsText);

    const [renameErr] = await db.renameRecord(metadata?.id ?? "", "  新名称  ");
    expect(renameErr).toBeNull();
    const renamed = (await db.listRecords())[0];
    expect(renamed?.name).toBe("新名称");
    expect(renamed?.savedAt).toBe(metadata?.savedAt);

    const [deleteErr] = await db.deleteRecord(metadata?.id ?? "");
    expect(deleteErr).toBeNull();
    expect(await db.listRecords()).toHaveLength(0);
    expect(await db.getEvents(metadata?.id ?? "")).toBeNull();
    db.close();
  });

  it("50 条上限与 50 MB 上限在同一事务内生效，不留下半成品", async () => {
    const db = new RecordingDatabase({ dbName: uniqueDbName() });
    for (let i = 0; i < STORAGE_MAX_RECORD_COUNT; i += 1) {
      const [err] = await db.saveRecording(sampleParams(`录音 ${i}`));
      expect(err).toBeNull();
    }
    const [limitErr, rejected] = await db.saveRecording(sampleParams("超出条数"));
    expect(limitErr?.kind).toBe(StorageErrorKind.RecordLimit);
    expect(rejected).toBeNull();
    expect(await db.listRecords()).toHaveLength(STORAGE_MAX_RECORD_COUNT);
    db.close();

    const bigDb = new RecordingDatabase({ dbName: uniqueDbName() });
    const huge = "x".repeat(51 * 1024 * 1024);
    const [bytesErr, bigRejected] = await bigDb.saveRecording(sampleParams("超大事件", huge));
    expect(bytesErr?.kind).toBe(StorageErrorKind.BytesLimit);
    expect(bigRejected).toBeNull();
    expect(await bigDb.listRecords()).toHaveLength(0);
    bigDb.close();
  });

  it("损坏记录或版本不认识时只允许删除，不可加载", async () => {
    const db = new RecordingDatabase({ dbName: uniqueDbName() });
    const [, metadata] = await db.saveRecording(sampleParams("待损坏"));
    const id = metadata?.id ?? "";
    const request = indexedDB.open((db as unknown as { dbName: string }).dbName, 1);
    await new Promise<void>((resolve, reject) => {
      request.onsuccess = () => {
        const raw = request.result;
        const tx = raw.transaction("events", "readwrite");
        tx.objectStore("events").put({ id, eventsText: "[[0,9,60]]" });
        tx.oncomplete = () => { raw.close(); resolve(); };
        tx.onerror = () => reject(tx.error);
      };
      request.onerror = () => reject(request.error);
    });
    const [err, loaded] = await db.loadRecording(id);
    expect(err?.kind).toBe(StorageErrorKind.Corrupted);
    expect(loaded).toBeNull();
    expect((await db.listRecords())).toHaveLength(1);
    const [deleteErr] = await db.deleteRecord(id);
    expect(deleteErr).toBeNull();
    db.close();
  });

  it("并发保存共享同一事务上限校验，versionchange 触发关闭回调", async () => {
    let versionChanged = 0;
    const dbName = uniqueDbName();
    const db = new RecordingDatabase({ dbName, onVersionChange: () => { versionChanged += 1; } });
    for (let i = 0; i < STORAGE_MAX_RECORD_COUNT - 1; i += 1) {
      await db.saveRecording(sampleParams(`录音 ${i}`));
    }
    const other = new RecordingDatabase({ dbName });
    const [a, b] = await Promise.all([
      db.saveRecording(sampleParams("并发 A")),
      other.saveRecording(sampleParams("并发 B")),
    ]);
    expect([a[0]?.kind, b[0]?.kind].filter((k) => k === undefined)).toHaveLength(1);
    expect([a[0]?.kind, b[0]?.kind].filter((k) => k === StorageErrorKind.RecordLimit)).toHaveLength(1);
    expect(await db.listRecords()).toHaveLength(STORAGE_MAX_RECORD_COUNT);
    other.close();

    const upgrade = indexedDB.open(dbName, 2);
    await new Promise<void>((resolve, reject) => {
      upgrade.onsuccess = () => { upgrade.result.close(); resolve(); };
      upgrade.onerror = () => reject(upgrade.error);
    });
    expect(versionChanged).toBe(1);
    db.close();
  });
});
