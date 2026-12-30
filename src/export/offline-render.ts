import { EXPORT_SAMPLE_RATE, PianoAudioEngine, restoreReplayState, scheduleReplayWindow } from "../audio/index.ts";
import type { LoadedSampleSet } from "../audio/index.ts";
import type { RecordEvent } from "../core/index.ts";
import type { ExportChunk } from "./chunk-plan.ts";

// 主线程 OfflineAudioContext 分片渲染：片首用 reconstructAt 恢复状态并去掉分析前导。

export interface RenderChunkParams {
  readonly events: readonly RecordEvent[];
  readonly sampleSet: LoadedSampleSet;
  readonly chunk: ExportChunk;
  readonly sampleRate?: number;
  readonly contextFactory?: (length: number, sampleRate: number) => OfflineAudioContext;
}

export interface RenderedChunkPcm {
  readonly left: Float32Array;
  readonly right: Float32Array;
}

export async function renderExportChunk(params: RenderChunkParams): Promise<RenderedChunkPcm> {
  const sampleRate = params.sampleRate ?? EXPORT_SAMPLE_RATE;
  const { chunk, events } = params;
  const totalSeconds = chunk.end - chunk.leadStart;
  const totalFrames = Math.ceil(totalSeconds * sampleRate);
  const context = params.contextFactory
    ? params.contextFactory(totalFrames, sampleRate)
    : new OfflineAudioContext({ numberOfChannels: 2, length: totalFrames, sampleRate });
  const engine = new PianoAudioEngine({ context, sampleSet: params.sampleSet });
  restoreReplayState({ events, position: chunk.leadStart, engine, when: 0 });
  scheduleReplayWindow({ events, fromPosition: chunk.leadStart, toPosition: chunk.end, engine, when: 0 });
  const buffer = await context.startRendering();
  const leadFrames = Math.round(chunk.leadSeconds * sampleRate);
  const left = buffer.getChannelData(0).slice(leadFrames);
  const right = buffer.getChannelData(1).slice(leadFrames);
  return { left, right };
}
