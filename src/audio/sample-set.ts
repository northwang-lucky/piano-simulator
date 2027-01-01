import {
  LOUD_VELOCITY_LAYER,
  SAMPLE_ASSETS,
  SOFT_VELOCITY_LAYER,
  validateSampleManifest,
  type SampleAssetEntry,
} from "../assets/sample-manifest.ts";
import { MIDI_MAX, MIDI_MIN } from "../core/index.ts";

// 本地多层采样集：30 个根音 × 2 个力度层，实时与离线引擎共用同一组解码结果。

export const VELOCITY_LAYER_THRESHOLD = 80;

export interface LoadedSampleSet {
  readonly assets: readonly SampleAssetEntry[];
  readonly roots: readonly number[];
  readonly buffers: ReadonlyMap<string, AudioBuffer>;
}

export interface LoadSampleSetParams {
  readonly context: BaseAudioContext;
  readonly assets?: readonly SampleAssetEntry[];
  readonly fetcher?: (url: string) => Promise<ArrayBuffer>;
  readonly onProgress?: (loaded: number, total: number) => void;
}

export class SampleLoadError extends Error {
  override readonly name = "SampleLoadError";
}

export function selectSampleAsset(
  assets: readonly SampleAssetEntry[],
  pitch: number,
  velocity: number,
): SampleAssetEntry | null {
  if (!Number.isInteger(pitch) || pitch < MIDI_MIN || pitch > MIDI_MAX) {
    return null;
  }
  const layer = velocity >= VELOCITY_LAYER_THRESHOLD ? LOUD_VELOCITY_LAYER : SOFT_VELOCITY_LAYER;
  const candidates = assets.filter((asset) => asset.velocityLayer === layer);
  const pool = candidates.length > 0 ? candidates : assets;
  let best: SampleAssetEntry | null = null;
  let bestDistance = Number.POSITIVE_INFINITY;
  for (const asset of pool) {
    const distance = Math.abs(pitch - asset.rootMidi);
    if (distance < bestDistance || (distance === bestDistance && best !== null && asset.rootMidi < best.rootMidi)) {
      best = asset;
      bestDistance = distance;
    }
  }
  return best;
}

export function playbackRateFor(pitch: number, rootMidi: number): number {
  return 2 ** ((pitch - rootMidi) / 12);
}

function defaultFetcher(url: string): Promise<ArrayBuffer> {
  return fetch(url).then((response) => {
    if (!response.ok) {
      throw new Error(`采样加载失败：${url}（HTTP ${response.status}）`);
    }
    return response.arrayBuffer();
  });
}

export async function loadSampleSet(params: LoadSampleSetParams): Promise<LoadedSampleSet> {
  const assets = params.assets ?? SAMPLE_ASSETS;
  validateSampleManifest(assets);
  const fetcher = params.fetcher ?? defaultFetcher;
  const buffers = new Map<string, AudioBuffer>();
  for (let index = 0; index < assets.length; index += 1) {
    const asset = assets[index];
    if (asset === undefined) {
      continue;
    }
    const key = `${asset.rootMidi}:${asset.velocityLayer}`;
    try {
      const data = await fetcher(asset.url);
      const buffer = await params.context.decodeAudioData(data);
      buffers.set(key, buffer);
    } catch (cause) {
      throw new SampleLoadError(`采样解码失败：${asset.url}`, { cause });
    }
    params.onProgress?.(index + 1, assets.length);
  }
  const roots = [...new Set(assets.map((asset) => asset.rootMidi))].sort((a, b) => a - b);
  return { assets, roots, buffers };
}
