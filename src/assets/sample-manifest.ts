// 自托管 Salamander Grand Piano V3 采样子集清单：30 个根音 × 2 个力度层。
// 文件名中升号用 -sharp- 表示，避免 # 被当作 URL 锚点截断请求。
// 由 Vite 静态解析 new URL，构建产物随站点发布，不请求第三方地址。
export interface SampleAssetEntry {
  readonly rootMidi: number;
  readonly velocityLayer: 3 | 9;
  readonly url: string;
}

export const SOFT_VELOCITY_LAYER = 3;
export const LOUD_VELOCITY_LAYER = 9;

export const SAMPLE_ASSETS: readonly SampleAssetEntry[] = [
  { rootMidi: 21, velocityLayer: 3, url: new URL("./samples/A0v3.ogg", import.meta.url).href },
  { rootMidi: 21, velocityLayer: 9, url: new URL("./samples/A0v9.ogg", import.meta.url).href },
  { rootMidi: 24, velocityLayer: 3, url: new URL("./samples/C1v3.ogg", import.meta.url).href },
  { rootMidi: 24, velocityLayer: 9, url: new URL("./samples/C1v9.ogg", import.meta.url).href },
  { rootMidi: 27, velocityLayer: 3, url: new URL("./samples/D-sharp-1v3.ogg", import.meta.url).href },
  { rootMidi: 27, velocityLayer: 9, url: new URL("./samples/D-sharp-1v9.ogg", import.meta.url).href },
  { rootMidi: 30, velocityLayer: 3, url: new URL("./samples/F-sharp-1v3.ogg", import.meta.url).href },
  { rootMidi: 30, velocityLayer: 9, url: new URL("./samples/F-sharp-1v9.ogg", import.meta.url).href },
  { rootMidi: 33, velocityLayer: 3, url: new URL("./samples/A1v3.ogg", import.meta.url).href },
  { rootMidi: 33, velocityLayer: 9, url: new URL("./samples/A1v9.ogg", import.meta.url).href },
  { rootMidi: 36, velocityLayer: 3, url: new URL("./samples/C2v3.ogg", import.meta.url).href },
  { rootMidi: 36, velocityLayer: 9, url: new URL("./samples/C2v9.ogg", import.meta.url).href },
  { rootMidi: 39, velocityLayer: 3, url: new URL("./samples/D-sharp-2v3.ogg", import.meta.url).href },
  { rootMidi: 39, velocityLayer: 9, url: new URL("./samples/D-sharp-2v9.ogg", import.meta.url).href },
  { rootMidi: 42, velocityLayer: 3, url: new URL("./samples/F-sharp-2v3.ogg", import.meta.url).href },
  { rootMidi: 42, velocityLayer: 9, url: new URL("./samples/F-sharp-2v9.ogg", import.meta.url).href },
  { rootMidi: 45, velocityLayer: 3, url: new URL("./samples/A2v3.ogg", import.meta.url).href },
  { rootMidi: 45, velocityLayer: 9, url: new URL("./samples/A2v9.ogg", import.meta.url).href },
  { rootMidi: 48, velocityLayer: 3, url: new URL("./samples/C3v3.ogg", import.meta.url).href },
  { rootMidi: 48, velocityLayer: 9, url: new URL("./samples/C3v9.ogg", import.meta.url).href },
  { rootMidi: 51, velocityLayer: 3, url: new URL("./samples/D-sharp-3v3.ogg", import.meta.url).href },
  { rootMidi: 51, velocityLayer: 9, url: new URL("./samples/D-sharp-3v9.ogg", import.meta.url).href },
  { rootMidi: 54, velocityLayer: 3, url: new URL("./samples/F-sharp-3v3.ogg", import.meta.url).href },
  { rootMidi: 54, velocityLayer: 9, url: new URL("./samples/F-sharp-3v9.ogg", import.meta.url).href },
  { rootMidi: 57, velocityLayer: 3, url: new URL("./samples/A3v3.ogg", import.meta.url).href },
  { rootMidi: 57, velocityLayer: 9, url: new URL("./samples/A3v9.ogg", import.meta.url).href },
  { rootMidi: 60, velocityLayer: 3, url: new URL("./samples/C4v3.ogg", import.meta.url).href },
  { rootMidi: 60, velocityLayer: 9, url: new URL("./samples/C4v9.ogg", import.meta.url).href },
  { rootMidi: 63, velocityLayer: 3, url: new URL("./samples/D-sharp-4v3.ogg", import.meta.url).href },
  { rootMidi: 63, velocityLayer: 9, url: new URL("./samples/D-sharp-4v9.ogg", import.meta.url).href },
  { rootMidi: 66, velocityLayer: 3, url: new URL("./samples/F-sharp-4v3.ogg", import.meta.url).href },
  { rootMidi: 66, velocityLayer: 9, url: new URL("./samples/F-sharp-4v9.ogg", import.meta.url).href },
  { rootMidi: 69, velocityLayer: 3, url: new URL("./samples/A4v3.ogg", import.meta.url).href },
  { rootMidi: 69, velocityLayer: 9, url: new URL("./samples/A4v9.ogg", import.meta.url).href },
  { rootMidi: 72, velocityLayer: 3, url: new URL("./samples/C5v3.ogg", import.meta.url).href },
  { rootMidi: 72, velocityLayer: 9, url: new URL("./samples/C5v9.ogg", import.meta.url).href },
  { rootMidi: 75, velocityLayer: 3, url: new URL("./samples/D-sharp-5v3.ogg", import.meta.url).href },
  { rootMidi: 75, velocityLayer: 9, url: new URL("./samples/D-sharp-5v9.ogg", import.meta.url).href },
  { rootMidi: 78, velocityLayer: 3, url: new URL("./samples/F-sharp-5v3.ogg", import.meta.url).href },
  { rootMidi: 78, velocityLayer: 9, url: new URL("./samples/F-sharp-5v9.ogg", import.meta.url).href },
  { rootMidi: 81, velocityLayer: 3, url: new URL("./samples/A5v3.ogg", import.meta.url).href },
  { rootMidi: 81, velocityLayer: 9, url: new URL("./samples/A5v9.ogg", import.meta.url).href },
  { rootMidi: 84, velocityLayer: 3, url: new URL("./samples/C6v3.ogg", import.meta.url).href },
  { rootMidi: 84, velocityLayer: 9, url: new URL("./samples/C6v9.ogg", import.meta.url).href },
  { rootMidi: 87, velocityLayer: 3, url: new URL("./samples/D-sharp-6v3.ogg", import.meta.url).href },
  { rootMidi: 87, velocityLayer: 9, url: new URL("./samples/D-sharp-6v9.ogg", import.meta.url).href },
  { rootMidi: 90, velocityLayer: 3, url: new URL("./samples/F-sharp-6v3.ogg", import.meta.url).href },
  { rootMidi: 90, velocityLayer: 9, url: new URL("./samples/F-sharp-6v9.ogg", import.meta.url).href },
  { rootMidi: 93, velocityLayer: 3, url: new URL("./samples/A6v3.ogg", import.meta.url).href },
  { rootMidi: 93, velocityLayer: 9, url: new URL("./samples/A6v9.ogg", import.meta.url).href },
  { rootMidi: 96, velocityLayer: 3, url: new URL("./samples/C7v3.ogg", import.meta.url).href },
  { rootMidi: 96, velocityLayer: 9, url: new URL("./samples/C7v9.ogg", import.meta.url).href },
  { rootMidi: 99, velocityLayer: 3, url: new URL("./samples/D-sharp-7v3.ogg", import.meta.url).href },
  { rootMidi: 99, velocityLayer: 9, url: new URL("./samples/D-sharp-7v9.ogg", import.meta.url).href },
  { rootMidi: 102, velocityLayer: 3, url: new URL("./samples/F-sharp-7v3.ogg", import.meta.url).href },
  { rootMidi: 102, velocityLayer: 9, url: new URL("./samples/F-sharp-7v9.ogg", import.meta.url).href },
  { rootMidi: 105, velocityLayer: 3, url: new URL("./samples/A7v3.ogg", import.meta.url).href },
  { rootMidi: 105, velocityLayer: 9, url: new URL("./samples/A7v9.ogg", import.meta.url).href },
  { rootMidi: 108, velocityLayer: 3, url: new URL("./samples/C8v3.ogg", import.meta.url).href },
  { rootMidi: 108, velocityLayer: 9, url: new URL("./samples/C8v9.ogg", import.meta.url).href },
];

// 清单自检：防止锚点字符、重复键位或缺失力度层再次导致静默无声。
export function validateSampleManifest(assets: readonly SampleAssetEntry[]): void {
  const seen = new Set<string>();
  for (const asset of assets) {
    if (asset.url.includes('#') || asset.url.includes('?')) {
      throw new Error(`采样 URL 含锚点或查询串：${asset.url}`);
    }
    if (asset.velocityLayer !== SOFT_VELOCITY_LAYER && asset.velocityLayer !== LOUD_VELOCITY_LAYER) {
      throw new Error(`采样力度层无效：${asset.velocityLayer}`);
    }
    const key = `${asset.rootMidi}:${asset.velocityLayer}`;
    if (seen.has(key)) {
      throw new Error(`采样清单重复键位：${key}`);
    }
    seen.add(key);
  }
  const roots = [...new Set(assets.map((a) => a.rootMidi))].sort((a, b) => a - b);
  if (roots.length !== 30) {
    throw new Error(`采样根音数量应为 30，实际 ${roots.length}`);
  }
  for (const root of roots) {
    if (!seen.has(`${root}:${SOFT_VELOCITY_LAYER}`) || !seen.has(`${root}:${LOUD_VELOCITY_LAYER}`)) {
      throw new Error(`采样根音缺少力度层：${root}`);
    }
  }
}

validateSampleManifest(SAMPLE_ASSETS);
