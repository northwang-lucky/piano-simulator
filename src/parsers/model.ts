import { HandAssignment, type TempoPoint } from "../core/index.ts";

// 统一曲谱中间模型：MIDI 与 MusicXML 都先转成此结构，后续只处理这一种模型。

export enum ScoreFormat {
  Midi = "midi",
  MusicXml = "musicxml",
}

export enum ParseErrorKind {
  EmptyFile = "emptyFile",
  UnsupportedFormat = "unsupportedFormat",
  Corrupted = "corrupted",
  NoNotes = "noNotes",
  UnsupportedResolution = "unsupportedResolution",
  MissingDivisions = "missingDivisions",
  InvalidDuration = "invalidDuration",
}

export class ScoreParseError extends Error {
  override readonly name = "ScoreParseError";
  constructor(
    readonly kind: ParseErrorKind,
    message: string,
    options?: ErrorOptions,
  ) {
    super(message, options);
  }
}

export interface ScoreTrack {
  readonly id: string;
  readonly name: string;
  readonly selected: boolean;
  readonly assignment: HandAssignment;
  readonly isPercussion: boolean;
}

export interface ScoreNote {
  readonly id: number;
  readonly pitch: number;
  readonly start: number;
  readonly end: number;
  readonly velocity: number;
  readonly trackId: string;
}

/** 拍号点：time 为曲谱秒时间，numerator 为分子（每小节几拍），denominator 为分母（几分音符为一拍）。 */
export interface TimeSignaturePoint {
  readonly time: number;
  readonly numerator: number;
  readonly denominator: number;
}

/** 缺省拍号 4/4：曲谱文件未声明拍号时按四拍子回退。 */
export const DEFAULT_TIME_SIGNATURE: TimeSignaturePoint = { time: 0, numerator: 4, denominator: 4 };

const TIME_SIGNATURE_EPSILON = 1e-6;

/** 规范化拍号时间线：剔除非法值、按时间排序，同一时刻被多个声部重复声明时只保留一条。 */
export function normalizeTimeSignatureMap(points: readonly TimeSignaturePoint[]): TimeSignaturePoint[] {
  const sorted = points
    .filter((point) =>
      Number.isFinite(point.time) && point.time >= 0
      && Number.isFinite(point.numerator) && point.numerator > 0
      && Number.isFinite(point.denominator) && point.denominator > 0)
    .sort((a, b) => a.time - b.time);
  const result: TimeSignaturePoint[] = [];
  for (const point of sorted) {
    const last = result.at(-1);
    if (last !== undefined && Math.abs(last.time - point.time) <= TIME_SIGNATURE_EPSILON) {
      result[result.length - 1] = point;
      continue;
    }
    result.push(point);
  }
  return result;
}

export interface UnifiedScore {
  readonly format: ScoreFormat;
  readonly name: string;
  readonly tracks: readonly ScoreTrack[];
  readonly notes: readonly ScoreNote[];
  readonly tempoMap: readonly TempoPoint[];
  readonly timeSignatureMap: readonly TimeSignaturePoint[];
  readonly warnings: readonly string[];
}

export type ParseResult = [err: ScoreParseError | null, score: UnifiedScore];

export function emptyScore(format: ScoreFormat): UnifiedScore {
  return { format, name: "", tracks: [], notes: [], tempoMap: [], timeSignatureMap: [], warnings: [] };
}
