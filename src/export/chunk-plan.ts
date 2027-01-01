// 长录音分片计划：每片带 100 ms 分析前导，拼接时去掉前导，边界不重不漏。

export const CHUNK_SECONDS_MIN = 20;
export const CHUNK_SECONDS_MAX = 60;
export const DEFAULT_CHUNK_SECONDS = 30;
export const ANALYSIS_LEAD_SECONDS = 0.1;

export interface ExportChunk {
  readonly index: number;
  /** 本片最终保留的起点（秒） */
  readonly start: number;
  /** 本片最终保留的终点（秒） */
  readonly end: number;
  /** 带分析前导的渲染起点（秒） */
  readonly leadStart: number;
  /** 需要丢弃的前导秒数 */
  readonly leadSeconds: number;
}

export interface BuildExportChunksParams {
  readonly durationSeconds: number;
  readonly chunkSeconds?: number;
  readonly leadSeconds?: number;
}

export function buildExportChunks(params: BuildExportChunksParams): ExportChunk[] {
  const duration = Math.max(0, params.durationSeconds);
  const chunkSeconds = Math.min(
    CHUNK_SECONDS_MAX,
    Math.max(CHUNK_SECONDS_MIN, params.chunkSeconds ?? DEFAULT_CHUNK_SECONDS),
  );
  const leadSeconds = Math.min(ANALYSIS_LEAD_SECONDS, params.leadSeconds ?? ANALYSIS_LEAD_SECONDS);
  if (duration === 0) {
    return [];
  }
  const chunks: ExportChunk[] = [];
  let start = 0;
  while (start < duration) {
    const end = Math.min(duration, start + chunkSeconds);
    chunks.push({
      index: chunks.length,
      start,
      end,
      leadStart: Math.max(0, start - leadSeconds),
      leadSeconds: start - Math.max(0, start - leadSeconds),
    });
    start = end;
  }
  return chunks;
}
