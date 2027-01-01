import { describe, expect, it, vi } from "vitest";
import {
  bindCustomCode,
  createDefaultSavedMapping,
  Hand,
  manualOctaveStep,
  restoreDefaultMapping,
  SustainMode,
} from "../../src/core/index.ts";
import {
  ASSIST_STORAGE_KEY,
  clearMappingPreferences,
  DEFAULT_ASSIST_PREFERENCES,
  loadAssistPreferences,
  loadMappingPreferences,
  loadMasterVolumePercent,
  MAPPING_STORAGE_KEY,
  MASTER_VOLUME_STORAGE_KEY,
  saveAssistPreferences,
  saveMappingPreferences,
  saveMasterVolumePercent,
  type AssistPreferences,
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

describe("辅助功能开关本地持久化", () => {
  it("首次无存档返回默认全关，5 个字段往返保存，sustainMode 三档均保留", () => {
    const storage = memoryStorage();
    expect(loadAssistPreferences(storage)).toEqual(DEFAULT_ASSIST_PREFERENCES);

    for (const mode of [SustainMode.Off, SustainMode.Sustained, SustainMode.Score]) {
      const prefs: AssistPreferences = {
        transpose: true,
        sustainMode: mode,
        autoBlack: true,
        autoReplace: true,
        autoKeyVelocity: true,
      };
      saveAssistPreferences(prefs, storage);
      expect(loadAssistPreferences(storage)).toEqual(prefs);
    }
    expect(storage.getItem(MAPPING_STORAGE_KEY)).toBeNull();
  });

  it("逐字段校验：非法或缺失只回退该字段，保留其余合法项", () => {
    const storage = memoryStorage({
      [ASSIST_STORAGE_KEY]: JSON.stringify({
        transpose: true,
        sustainMode: "unknown",
        autoBlack: "yes",
        autoReplace: false,
      }),
    });
    expect(loadAssistPreferences(storage)).toEqual({
      transpose: true,
      sustainMode: SustainMode.Off,
      autoBlack: false,
      autoReplace: false,
      autoKeyVelocity: false,
    });

    const arrayStorage = memoryStorage({ [ASSIST_STORAGE_KEY]: "[]" });
    expect(loadAssistPreferences(arrayStorage)).toEqual(DEFAULT_ASSIST_PREFERENCES);
  });

  it("坏 JSON 与无 storage 环境安全回退默认，不抛错", () => {
    const storage = memoryStorage({ [ASSIST_STORAGE_KEY]: "{broken" });
    expect(loadAssistPreferences(storage)).toEqual(DEFAULT_ASSIST_PREFERENCES);
    expect(loadAssistPreferences(null)).toEqual(DEFAULT_ASSIST_PREFERENCES);
    expect(saveAssistPreferences({ ...DEFAULT_ASSIST_PREFERENCES, transpose: true }, null)).toBeUndefined();
  });

  it("setItem 异常时警告但不阻塞，且不写入", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const storage = { ...memoryStorage(), setItem: () => { throw new Error("quota exceeded"); } };
    expect(() => saveAssistPreferences({ ...DEFAULT_ASSIST_PREFERENCES, autoKeyVelocity: true }, storage))
      .not.toThrow();
    expect(warn).toHaveBeenCalledOnce();
    expect(storage.getItem(ASSIST_STORAGE_KEY)).toBeNull();
    warn.mockRestore();
  });

  it("与自定义映射 key 独立，恢复默认映射不影响辅助开关", () => {
    const storage = memoryStorage();
    const prefs: AssistPreferences = {
      transpose: true,
      sustainMode: SustainMode.Score,
      autoBlack: true,
      autoReplace: true,
      autoKeyVelocity: true,
    };
    saveMappingPreferences(createDefaultSavedMapping(), storage);
    saveAssistPreferences(prefs, storage);
    clearMappingPreferences(storage);
    expect(loadAssistPreferences(storage)).toEqual(prefs);
    expect(loadMappingPreferences(storage)).toEqual(createDefaultSavedMapping());
  });
});

describe("整体音量偏好持久化", () => {
  it("1..200 整数往返，含 200 上限，与其他 key 独立", () => {
    const storage = memoryStorage();
    expect(loadMasterVolumePercent(storage)).toBe(100);
    for (const percent of [1, 50, 135, 200]) {
      saveMasterVolumePercent(percent, storage);
      expect(loadMasterVolumePercent(storage)).toBe(percent);
    }
    expect(storage.getItem(MAPPING_STORAGE_KEY)).toBeNull();
    expect(storage.getItem(ASSIST_STORAGE_KEY)).toBeNull();
  });

  it("0 与越界写入忽略，不覆盖已保存的非零值", () => {
    const storage = memoryStorage();
    saveMasterVolumePercent(130, storage);
    saveMasterVolumePercent(0, storage);
    saveMasterVolumePercent(201, storage);
    saveMasterVolumePercent(-1, storage);
    saveMasterVolumePercent(50.5, storage);
    expect(loadMasterVolumePercent(storage)).toBe(130);
  });

  it("坏 JSON、非整数、0、越界与无 storage 均回退 100", () => {
    expect(loadMasterVolumePercent(null)).toBe(100);
    for (const raw of ["{broken", "0", "201", "50.5", "null", '"80"']) {
      expect(loadMasterVolumePercent(memoryStorage({ [MASTER_VOLUME_STORAGE_KEY]: raw }))).toBe(100);
    }
  });

  it("getItem 与 setItem 异常只警告，不阻塞", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const brokenRead = { ...memoryStorage(), getItem: () => { throw new Error("denied"); } };
    expect(loadMasterVolumePercent(brokenRead)).toBe(100);
    const brokenWrite = { ...memoryStorage(), setItem: () => { throw new Error("quota"); } };
    expect(() => saveMasterVolumePercent(150, brokenWrite)).not.toThrow();
    expect(warn).toHaveBeenCalledTimes(2);
    warn.mockRestore();
  });
});
