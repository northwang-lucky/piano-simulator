import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { SAMPLE_ASSETS, validateSampleManifest, type SampleAssetEntry } from "../../src/assets/sample-manifest.ts";
import { loadSampleSet } from "../../src/audio/sample-set.ts";

const first = SAMPLE_ASSETS[0] as SampleAssetEntry;

describe("采样清单与自托管文件", () => {
  it("60 个 URL 不含 # 锚点，磁盘文件逐一对应且力度层齐全", () => {
    expect(SAMPLE_ASSETS).toHaveLength(60);
    expect(() => validateSampleManifest(SAMPLE_ASSETS)).not.toThrow();
    const keys = new Set<string>();
    for (const asset of SAMPLE_ASSETS) {
      expect(asset.url).not.toContain("#");
      expect(asset.url).not.toContain("?");
      expect(asset.url.endsWith(".ogg")).toBe(true);
      const path = fileURLToPath(asset.url);
      expect(existsSync(path), `缺少采样文件：${path}`).toBe(true);
      keys.add(`${asset.rootMidi}:${asset.velocityLayer}`);
    }
    expect(keys.size).toBe(60);
    expect(new Set(SAMPLE_ASSETS.map((a) => a.rootMidi)).size).toBe(30);
  });

  it("清单校验拒绝锚点 URL 与重复键位", () => {
    const broken: SampleAssetEntry[] = [{ ...first, url: "http://localhost/samples/D#1v3.ogg" }];
    expect(() => validateSampleManifest(broken)).toThrow(/锚点/);
    const duplicated: SampleAssetEntry[] = [first, first];
    expect(() => validateSampleManifest(duplicated)).toThrow(/重复键位/);
  });

  it("loadSampleSet 在加载前拒绝含锚点的清单", async () => {
    const broken: SampleAssetEntry[] = [{ ...first, url: "http://localhost/samples/D#1v3.ogg" }];
    const context = { decodeAudioData: async () => ({ duration: 3 }) } as unknown as BaseAudioContext;
    await expect(loadSampleSet({ context, assets: broken })).rejects.toThrow(/锚点/);
  });
});
