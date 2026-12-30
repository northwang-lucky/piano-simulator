import { describe, expect, it } from "vitest";
import {
  buildDefaultRecordingName,
  CapacityErrorKind,
  checkSaveCapacity,
  computeUsedBytes,
  getCapacityUsage,
  isRecordUsable,
  sanitizeFileName,
  STORAGE_MAX_RECORD_COUNT,
  STORAGE_MAX_TOTAL_BYTES,
  type RecordMetadata,
  type StoredRecording,
} from "../../src/storage/index.ts";
import { serializeEvents, EventType, utf8ByteLength } from "../../src/core/index.ts";

function metadata(id: string, serializedBytes: number): RecordMetadata {
  return { id, name: id, durationSeconds: 1, savedAt: 1, eventCount: 1, serializedBytes, formatVersion: 1 };
}

describe("默认命名与文件安全", () => {
  it("默认名称拼接固定 16 字符时间后缀，前缀超长截断并去尾空白", () => {
    const date = new Date(2026, 11, 30, 22, 41, 5);
    expect(buildDefaultRecordingName("自由演奏", date)).toBe("自由演奏_20261230_224105");
    const long = buildDefaultRecordingName("一二三四五六七八九十甲乙丙丁戊己庚辛", date);
    expect(long.endsWith("_20261230_224105")).toBe(true);
    expect(long.length).toBeLessThanOrEqual(40);
    expect(long.slice(0, 24).endsWith(" ")).toBe(false);
    expect(buildDefaultRecordingName("   ", date)).toBe("未命名曲谱_20261230_224105");
  });

  it("文件名非法字符被替换，空名称回退未命名", () => {
    expect(sanitizeFileName('a/b:c*d?e"f<g>h|i')).toBe("a_b_c_d_e_f_g_h_i");
    expect(sanitizeFileName("  /  ")).toBe("未命名");
  });
});

describe("50 条与 50 MB 容量保护", () => {
  it("按实际序列化字节合计计算已用空间并拦截超限", () => {
    const metadatas = [metadata("a", 100), metadata("b", 200)];
    const usage = getCapacityUsage(metadatas);
    expect(usage.recordCount).toBe(2);
    expect(usage.totalBytes).toBe(computeUsedBytes(metadatas));

    const eventsText = serializeEvents([
      { time: 0, type: EventType.NoteOn, pitch: 60, velocity: 80, noteId: 1 },
      { time: 0.5, type: EventType.NoteOff, pitch: 60, velocity: 0, noteId: 1 },
    ]);
    const next: StoredRecording = {
      metadata: metadata("c", utf8ByteLength(eventsText)),
      eventsText,
    };
    expect(checkSaveCapacity(usage, next)).toEqual([null, true]);

    const fullUsage = { recordCount: STORAGE_MAX_RECORD_COUNT, totalBytes: 0 };
    expect(checkSaveCapacity(fullUsage, next)).toEqual([CapacityErrorKind.RecordLimit, false]);
    const bytesFull = { recordCount: 0, totalBytes: STORAGE_MAX_TOTAL_BYTES };
    expect(checkSaveCapacity(bytesFull, next)).toEqual([CapacityErrorKind.BytesLimit, false]);
  });

  it("损坏或版本不认识的记录不可用", () => {
    const text = "[[0,1,60,80,1]]";
    expect(isRecordUsable(metadata("ok", utf8ByteLength(text)), text)).toBe(true);
    expect(isRecordUsable({ ...metadata("bad", utf8ByteLength(text)), formatVersion: 99 }, text)).toBe(false);
    expect(isRecordUsable(metadata("broken", 999), text)).toBe(false);
    expect(isRecordUsable(metadata("corrupt", 9), "[[0,1,60,80,1]")).toBe(false);
  });
});
