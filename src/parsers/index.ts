import { emptyScore, ParseErrorKind, ScoreFormat, ScoreParseError, type ParseResult } from "./model.ts";
import { parseMidi } from "./midi.ts";
import { parseMusicXml, type XmlParserLike } from "./musicxml.ts";

export * from "./model.ts";
export * from "./midi.ts";
export * from "./musicxml.ts";

export interface ParseScoreFileParams {
  readonly fileName: string;
  readonly data: ArrayBuffer | Uint8Array | string;
  readonly parser?: XmlParserLike;
}

/** 按文件扩展名分派解析；压缩的 .mxl 首版明确报不支持。 */
export function parseScoreFile(params: ParseScoreFileParams): ParseResult {
  const lower = params.fileName.toLowerCase();
  if (lower.endsWith(".mxl")) {
    return [new ScoreParseError(ParseErrorKind.UnsupportedFormat, "首版不支持压缩的 .mxl 曲谱，请使用未压缩 MusicXML"), emptyScore(ScoreFormat.MusicXml)];
  }
  if (lower.endsWith(".mid") || lower.endsWith(".midi")) {
    if (typeof params.data === "string") {
      return [new ScoreParseError(ParseErrorKind.UnsupportedFormat, "MIDI 必须按二进制读取"), emptyScore(ScoreFormat.Midi)];
    }
    return parseMidi(params.data, params.fileName);
  }
  if (lower.endsWith(".musicxml") || lower.endsWith(".xml")) {
    if (typeof params.data !== "string") {
      return [new ScoreParseError(ParseErrorKind.UnsupportedFormat, "MusicXML 必须按文本读取"), emptyScore(ScoreFormat.MusicXml)];
    }
    return parseMusicXml({ xmlText: params.data, name: params.fileName, parser: params.parser });
  }
  return [new ScoreParseError(ParseErrorKind.UnsupportedFormat, "仅支持 .mid、.midi、.musicxml、.xml"), emptyScore(ScoreFormat.MusicXml)];
}
