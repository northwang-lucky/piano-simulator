import { describe, expect, it } from "vitest";
import {
  bindCustomCode,
  createDefaultSavedMapping,
  Hand,
  manualOctaveStep,
  restoreDefaultMapping,
} from "../../src/core/index.ts";
import {
  clearMappingPreferences,
  loadMappingPreferences,
  MAPPING_STORAGE_KEY,
  saveMappingPreferences,
  type MappingPreferencesStorage,
} from "../../src/storage/index.ts";

function memoryStorage(initial: Record<string, string> = {}): MappingPreferencesStorage & { data: Record<string, string> } {
  return {
    data: { ...initial },
    getItem(key: string): string | null { return this.data[key] ?? null; },
    setItem(key: string, value: string): void { this.data[key] = value; },
    removeItem(key: string): void { delete this.data[key]; },
  };
}

describe("自定义映射本地持久化", () => {
  it("绝对自定义映射与手动偏移保存后刷新仍保留", () => {
    const storage = memoryStorage();
    let mapping = createDefaultSavedMapping();
    mapping = bindCustomCode({ mapping, hand: Hand.Left, code: "KeyA", pitch: 36 })[1];
    mapping = bindCustomCode({ mapping, hand: Hand.Right, code: "KeyT", pitch: 108 })[1];
    mapping = manualOctaveStep(mapping, Hand.Left, 1);
    saveMappingPreferences(mapping, storage);

    const loaded = loadMappingPreferences(storage);
    expect(loaded).toEqual(mapping);
    expect(loaded.customBindings).toHaveLength(2);
    expect(loaded.manualOctaveOffset[Hand.Left]).toBe(12);
  });

  it("损坏数据回退默认，恢复默认清空自定义项", () => {
    const storage = memoryStorage({ [MAPPING_STORAGE_KEY]: "{bad json" });
    expect(loadMappingPreferences(storage)).toEqual(createDefaultSavedMapping());

    const map = bindCustomCode({ mapping: createDefaultSavedMapping(), hand: Hand.Left, code: "KeyA", pitch: 36 })[1];
    saveMappingPreferences(map, storage);
    clearMappingPreferences(storage);
    expect(loadMappingPreferences(storage)).toEqual(restoreDefaultMapping());
  });
});
