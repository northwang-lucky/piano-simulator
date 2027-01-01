import {
  DEFAULT_TEMPO_BPM,
  PEDAL_BEAT_EPSILON,
  PEDAL_LIFT_GAP_BEAT_RATIO,
  PEDAL_LIFT_GAP_SEC,
  PEDAL_MAX_HOLD_BEATS,
  RELEASE_TAIL_SECONDS,
  SustainMode,
} from "../constants.ts";

// 延音模式叠加与曲谱延音方案 B：按真实速度逐拍取最低起音，变化或满两拍提前松开换踏板。

export interface TempoPoint {
  readonly time: number;
  readonly bpm: number;
}

export interface TimedNote {
  readonly start: number;
  readonly end: number;
  /** 方案 B 按每拍最低起音判断换踏板，必须携带音高 */
  readonly pitch: number;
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

const SECONDS_PER_MINUTE = 60;

export function beatSecondsAt(tempoMap: readonly TempoPoint[], time: number): number {
  let bpm = DEFAULT_TEMPO_BPM;
  for (const point of [...tempoMap].sort((a, b) => a.time - b.time)) {
    if (point.time <= time && point.bpm > 0) {
      bpm = point.bpm;
    }
  }
  return SECONDS_PER_MINUTE / bpm;
}

export function computeEffectiveSustain(params: EffectiveSustainParams): boolean {
  return (
    params.manualPedal ||
    params.mode === SustainMode.Sustained ||
    (params.mode === SustainMode.Score && params.scorePedal)
  );
}

interface BeatInfo {
  readonly start: number;
  readonly end: number;
  readonly minPitch: number | null;
}

interface BeatRun {
  readonly down: number;
  readonly firstBeatStart: number;
  readonly lastBeatStart: number;
  readonly minPitch: number;
  readonly beatCount: number;
}

function sortedTempos(tempoMap: readonly TempoPoint[]): TempoPoint[] {
  return [...tempoMap].filter((point) => point.bpm > 0).sort((a, b) => a.time - b.time);
}

function bpmAt(points: readonly TempoPoint[], time: number): number {
  let bpm = DEFAULT_TEMPO_BPM;
  for (const point of points) {
    if (point.time > time + PEDAL_BEAT_EPSILON) {
      break;
    }
    bpm = point.bpm;
  }
  return bpm;
}

/** 按 tempoMap 逐拍积分生成真实秒拍点，变速跨拍也保持在真实拍界上。 */
export function buildBeatTimes(tempoMap: readonly TempoPoint[], endSeconds: number): number[] {
  const points = sortedTempos(tempoMap);
  const times = [0];
  let cursor = 0;
  let carriedBeats = 0;
  while (cursor < endSeconds - PEDAL_BEAT_EPSILON) {
    const beatSeconds = SECONDS_PER_MINUTE / bpmAt(points, cursor);
    const nextChange = points.find((point) => point.time > cursor + PEDAL_BEAT_EPSILON)?.time
      ?? Number.POSITIVE_INFINITY;
    const segmentEnd = Math.min(endSeconds, nextChange);
    const segmentBeats = (segmentEnd - cursor) / beatSeconds;
    const startIndex = Math.floor(carriedBeats + PEDAL_BEAT_EPSILON);
    const endIndex = Math.floor(carriedBeats + segmentBeats + PEDAL_BEAT_EPSILON);
    for (let index = startIndex + 1; index <= endIndex; index += 1) {
      const beatTime = cursor + (index - carriedBeats) * beatSeconds;
      if (beatTime > PEDAL_BEAT_EPSILON && beatTime <= endSeconds + PEDAL_BEAT_EPSILON) {
        times.push(beatTime);
      }
    }
    carriedBeats += segmentBeats;
    cursor = segmentEnd;
  }
  return times;
}

/** 方案 B 曲谱延音：每拍取最低新起音，同低音连续拍合并，变化/空拍/满两拍提前松开。 */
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
  const lastEnd = Math.max(...sorted.map((note) => note.end));
  const beatTimes = buildBeatTimes(tempoMap, lastEnd);

  const beats: BeatInfo[] = [];
  let noteIndex = 0;
  for (let index = 0; index < beatTimes.length; index += 1) {
    const start = beatTimes[index] ?? 0;
    const end = beatTimes[index + 1] ?? lastEnd;
    let minPitch: number | null = null;
    while (noteIndex < sorted.length) {
      const note = sorted[noteIndex];
      if (note === undefined) {
        break;
      }
      if (note.start < start - PEDAL_BEAT_EPSILON) {
        noteIndex += 1;
        continue;
      }
      if (note.start >= end - PEDAL_BEAT_EPSILON) {
        break;
      }
      minPitch = minPitch === null ? note.pitch : Math.min(minPitch, note.pitch);
      noteIndex += 1;
    }
    beats.push({ start, end, minPitch });
  }

  const runs: BeatRun[] = [];
  let current: BeatRun | null = null;
  for (const beat of beats) {
    if (beat.minPitch === null) {
      if (current !== null) {
        runs.push(current);
        current = null;
      }
      continue;
    }
    if (current === null) {
      current = {
        down: beat.start,
        firstBeatStart: beat.start,
        lastBeatStart: beat.start,
        minPitch: beat.minPitch,
        beatCount: 1,
      };
      continue;
    }
    if (beat.minPitch !== current.minPitch || current.beatCount >= PEDAL_MAX_HOLD_BEATS) {
      runs.push(current);
      current = {
        down: beat.start,
        firstBeatStart: beat.start,
        lastBeatStart: beat.start,
        minPitch: beat.minPitch,
        beatCount: 1,
      };
    } else {
      current = { ...current, beatCount: current.beatCount + 1, lastBeatStart: beat.start };
    }
  }
  if (current !== null) {
    runs.push(current);
  }

  const segments: PedalSegment[] = [];
  for (let index = 0; index < runs.length; index += 1) {
    const run = runs[index];
    if (run === undefined) {
      continue;
    }
    const nextRun = runs[index + 1];
    let up: number;
    if (nextRun === undefined) {
      up = Math.max(run.down + PEDAL_BEAT_EPSILON, lastEnd + tailSeconds);
    } else {
      const beatInterval = nextRun.firstBeatStart - run.lastBeatStart;
      const liftGap = Math.min(PEDAL_LIFT_GAP_SEC, beatInterval * PEDAL_LIFT_GAP_BEAT_RATIO);
      up = nextRun.firstBeatStart - liftGap;
    }
    if (up > run.down) {
      segments.push({ down: run.down, up });
    }
  }
  return segments;
}

export function isScorePedalDownAt(segments: readonly PedalSegment[], position: number): boolean {
  return segments.some((segment) => position >= segment.down && position < segment.up);
}
