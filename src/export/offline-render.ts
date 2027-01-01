import { RELEASE_TAIL_SECONDS } from "../core/index.ts";
import { EXPORT_SAMPLE_RATE, PianoAudioEngine, restoreReplayState, scheduleReplayWindow } from "../audio/index.ts";
import type { LoadedSampleSet } from "../audio/index.ts";
import type { RecordEvent } from "../core/index.ts";
import type { ExportChunk } from "./chunk-plan.ts";

// 主线程 OfflineAudioContext 分片渲染：片首用 reconstructAt 恢复状态，额外渲染释放尾音，
// 输出只保留 [start, end) 帧，避免重复纳入下一片音符或截断尾音。

export interface RenderChunkParams {
  readonly events: readonly RecordEvent[];
  readonly sampleSet: LoadedSampleSet;
  readonly chunk: ExportChunk;
  readonly sampleRate?: number;
  readonly releaseTailSeconds?: number;
  readonly contextFactory?: (length: number, sampleRate: number) => OfflineAudioContext;
}

export interface RenderedChunkPcm {
  readonly left: Float32Array;
  readonly right: Float32Array;
}

export async function renderExportChunk(params: RenderChunkParams): Promise<RenderedChunkPcm> {
  const sampleRate = params.sampleRate ?? EXPORT_SAMPLE_RATE;
  const releaseTail = params.releaseTailSeconds ?? RELEASE_TAIL_SECONDS;
  const { chunk, events } = params;
  const renderSeconds = chunk.end - chunk.leadStart + releaseTail;
  const totalFrames = Math.ceil(renderSeconds * sampleRate);
  const context = params.contextFactory
    ? params.contextFactory(totalFrames, sampleRate)
    : new OfflineAudioContext({ numberOfChannels: 2, length: totalFrames, sampleRate });
  const engine = new PianoAudioEngine({ context, sampleSet: params.sampleSet });
  restoreReplayState({
    events,
    position: chunk.leadStart,
    engine,
    when: 0,
    releaseTailSeconds: releaseTail,
  });
  // 事件窗口仍只到 chunk.end，后续分片负责自己的音符与释放。
  scheduleReplayWindow({ events, fromPosition: chunk.leadStart, toPosition: chunk.end, engine, when: 0 });
  const buffer = await context.startRendering();
  const leadFrames = Math.round(chunk.leadSeconds * sampleRate);
  const keepFrames = Math.round((chunk.end - chunk.start) * sampleRate);
  const left = buffer.getChannelData(0).slice(leadFrames, leadFrames + keepFrames);
  const right = buffer.getChannelData(1).slice(leadFrames, leadFrames + keepFrames);
  return { left, right };
}
