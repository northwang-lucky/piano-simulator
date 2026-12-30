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

export interface UnifiedScore {
  readonly format: ScoreFormat;
  readonly name: string;
  readonly tracks: readonly ScoreTrack[];
  readonly notes: readonly ScoreNote[];
  readonly tempoMap: readonly TempoPoint[];
  readonly warnings: readonly string[];
}

export type ParseResult = [err: ScoreParseError | null, score: UnifiedScore];

export function emptyScore(format: ScoreFormat): UnifiedScore {
  return { format, name: "", tracks: [], notes: [], tempoMap: [], warnings: [] };
}
