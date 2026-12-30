import { DEFAULT_TEMPO_BPM, RELEASE_TAIL_SECONDS, SustainMode } from "../constants.ts";

// 延音模式叠加与曲谱延音的一拍停顿判断，全部按曲谱时间计算。

export interface TempoPoint {
  readonly time: number;
  readonly bpm: number;
}

export interface TimedNote {
  readonly start: number;
  readonly end: number;
}

export interface PedalSegment {
  readonly down: number;
  readonly up: number;
}

export interface EffectiveSustainParams {
  readonly manualPedal: boolean;
  readonly mode: SustainMode;
  readonly scorePedal: boolean;
}

export function beatSecondsAt(tempoMap: readonly TempoPoint[], time: number): number {
  let bpm = DEFAULT_TEMPO_BPM;
  for (const point of [...tempoMap].sort((a, b) => a.time - b.time)) {
    if (point.time <= time && point.bpm > 0) {
      bpm = point.bpm;
    }
  }
  return 60 / bpm;
}

export function computeEffectiveSustain(params: EffectiveSustainParams): boolean {
  return (
    params.manualPedal ||
    params.mode === SustainMode.Sustained ||
    (params.mode === SustainMode.Score && params.scorePedal)
  );
}

/** 把曲谱音符合并成可演奏组，组间空隙达到一拍时产生踏板释放区间。 */
export function computeScorePedalTimeline(
  notes: readonly TimedNote[],
  tempoMap: readonly TempoPoint[] = [],
  tailSeconds = RELEASE_TAIL_SECONDS,
): PedalSegment[] {
  const sorted = [...notes]
    .filter((note) => note.end >= note.start)
    .sort((a, b) => a.start - b.start);
  if (sorted.length === 0) {
    return [];
  }

  const segments: PedalSegment[] = [];
  let groupStart = sorted[0]?.start ?? 0;
  let groupEnd = sorted[0]?.end ?? 0;

  for (let index = 1; index < sorted.length; index += 1) {
    const note = sorted[index];
    if (note === undefined) {
      continue;
    }
    const gap = note.start - groupEnd;
    if (gap >= beatSecondsAt(tempoMap, groupEnd)) {
      segments.push({ down: groupStart, up: groupEnd });
      groupStart = note.start;
      groupEnd = note.end;
    } else {
      groupEnd = Math.max(groupEnd, note.end);
    }
  }
  segments.push({ down: groupStart, up: groupEnd + tailSeconds });
  return segments;
}

export function isScorePedalDownAt(segments: readonly PedalSegment[], position: number): boolean {
  return segments.some((segment) => position >= segment.down && position < segment.up);
}
