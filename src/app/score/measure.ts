import { DEFAULT_TEMPO_BPM, type TempoPoint } from "../../core/index.ts";
import { DEFAULT_TIME_SIGNATURE, type TimeSignaturePoint } from "../../parsers/index.ts";
import type { ScoreTargetGroup } from "./score-session.ts";

// 共享小节时间线：barAtTime 与区间边界都从同一套速度/拍号积分规则读取，支持变速与变拍号。

export const TIME_EPSILON = 1e-6;
export const FIRST_BAR = 1;
const SECONDS_PER_MINUTE = 60;
// 四分音符对应的拍号分母值：把「几分音符为一拍」换算成四分音符个数。
const QUARTER_NOTE_DENOMINATOR = 4;

export interface MeasureTimeline {
  readonly tempoMap: readonly TempoPoint[];
  readonly timeSignatureMap: readonly TimeSignaturePoint[];
}

export interface MeasureTimelineResult {
  /** 可选小节上限：最后一个目标组的开始时间所属小节，至少为 1 */
  readonly maxBar: number;
  readonly barAt: (time: number) => number;
  readonly timeAtBar: (bar: number) => number;
}

function sortedTempos(tempoMap: readonly TempoPoint[]): TempoPoint[] {
  return tempoMap.filter((point) => point.bpm > 0).sort((a, b) => a.time - b.time);
}

function sortedSignatures(timeSignatureMap: readonly TimeSignaturePoint[]): TimeSignaturePoint[] {
  return timeSignatureMap
    .filter((point) => point.numerator > 0 && point.denominator > 0)
    .sort((a, b) => a.time - b.time);
}

function exactBpmAt(sortedTemposList: readonly TempoPoint[], position: number): number {
  let bpm = DEFAULT_TEMPO_BPM;
  for (const point of sortedTemposList) {
    if (point.time > position + TIME_EPSILON) {
      break;
    }
    if (point.bpm > 0) {
      bpm = point.bpm;
    }
  }
  return bpm;
}

function signatureAt(sortedSignaturesList: readonly TimeSignaturePoint[], position: number): TimeSignaturePoint {
  let signature: TimeSignaturePoint = DEFAULT_TIME_SIGNATURE;
  for (const point of sortedSignaturesList) {
    if (point.time > position + TIME_EPSILON) {
      break;
    }
    signature = point;
  }
  return signature;
}

function quarterNotesPerBar(signature: TimeSignaturePoint): number {
  return signature.numerator * (QUARTER_NOTE_DENOMINATOR / signature.denominator);
}

export function bpmAtTime(
  tempoMap: readonly TempoPoint[],
  position: number,
): number {
  return Math.round(exactBpmAt(sortedTempos(tempoMap), position));
}

/** 按速度图与拍号图计算小节序号（从 1 开始）；等于小节边界时归新小节，未声明拍号回退 4/4。 */
export function barAtTime(
  tempoMap: readonly TempoPoint[],
  timeSignatureMap: readonly TimeSignaturePoint[],
  position: number,
): number {
  if (position <= 0) {
    return FIRST_BAR;
  }
  const tempos = sortedTempos(tempoMap);
  const signatures = sortedSignatures(timeSignatureMap);

  // 以所有速度与拍号变化点为切点分段，每段内速度和拍号恒定，逐段累加经过的小节数。
  const cuts = [0, position];
  for (const point of [...tempos, ...signatures]) {
    if (point.time > 0 && point.time < position - TIME_EPSILON) {
      cuts.push(point.time);
    }
  }
  cuts.sort((a, b) => a - b);

  let bars = 0;
  for (let index = 0; index < cuts.length - 1; index += 1) {
    const start = cuts[index] ?? 0;
    const end = cuts[index + 1] ?? position;
    const span = end - start;
    if (span <= TIME_EPSILON) {
      continue;
    }
    const perBar = quarterNotesPerBar(signatureAt(signatures, start));
    const quarterNotesInSpan = span * (exactBpmAt(tempos, start) / SECONDS_PER_MINUTE);
    bars += quarterNotesInSpan / perBar;
  }
  return Math.max(FIRST_BAR, Math.floor(bars + TIME_EPSILON) + FIRST_BAR);
}

/** barAtTime 的反算：用同一分段积分求第 N 小节起点时间，供区间起止边界使用。 */
export function measureTimeAtBar(
  tempoMap: readonly TempoPoint[],
  timeSignatureMap: readonly TimeSignaturePoint[],
  bar: number,
): number {
  if (bar <= FIRST_BAR) {
    return 0;
  }
  const tempos = sortedTempos(tempoMap);
  const signatures = sortedSignatures(timeSignatureMap);
  const changeTimes = [...new Set([...tempos, ...signatures].map((point) => point.time))]
    .filter((time) => time > 0)
    .sort((a, b) => a - b);

  const targetBars = bar - FIRST_BAR;
  let accumulated = 0;
  let start = 0;
  for (const cut of [...changeTimes, Number.POSITIVE_INFINITY]) {
    const perBar = quarterNotesPerBar(signatureAt(signatures, start));
    const bpm = exactBpmAt(tempos, start);
    const span = cut - start;
    const barsInSpan = Number.isFinite(span)
      ? span * (bpm / SECONDS_PER_MINUTE) / perBar
      : Number.POSITIVE_INFINITY;
    if (accumulated + barsInSpan >= targetBars - TIME_EPSILON) {
      const remainBars = Math.max(0, targetBars - accumulated);
      return start + remainBars * perBar * SECONDS_PER_MINUTE / bpm;
    }
    accumulated += barsInSpan;
    start = cut;
  }
  return start;
}

/** 可选小节上限按最后一个目标组的 start 计算，长音结束落到下一边界时不额外增加空小节。 */
export function getMeasureBarCount(
  groups: readonly ScoreTargetGroup[],
  tempoMap: readonly TempoPoint[],
  timeSignatureMap: readonly TimeSignaturePoint[],
): number {
  const last = groups.at(-1);
  if (last === undefined) {
    return FIRST_BAR;
  }
  return barAtTime(tempoMap, timeSignatureMap, last.start);
}

/** 创建与 barAtTime / measureTimeAtBar 同源的小节时间线，供 UI 与区间练习共用。 */
export function createMeasureTimeline(
  timeline: MeasureTimeline,
  groups: readonly ScoreTargetGroup[] = [],
): MeasureTimelineResult {
  return {
    maxBar: getMeasureBarCount(groups, timeline.tempoMap, timeline.timeSignatureMap),
    barAt: (time: number) => barAtTime(timeline.tempoMap, timeline.timeSignatureMap, time),
    timeAtBar: (bar: number) => measureTimeAtBar(timeline.tempoMap, timeline.timeSignatureMap, bar),
  };
}

/** 区间左闭右开边界：结束边界为 endBar 的下一小节起点，末小节无上界。 */
export function getMeasureRangeBounds(
  timeline: MeasureTimeline,
  startBar: number,
  endBar: number,
  maxBar: number,
): { readonly startAt: number; readonly endAt: number | null } {
  return {
    startAt: measureTimeAtBar(timeline.tempoMap, timeline.timeSignatureMap, startBar),
    endAt: endBar >= maxBar
      ? null
      : measureTimeAtBar(timeline.tempoMap, timeline.timeSignatureMap, endBar + 1),
  };
}
