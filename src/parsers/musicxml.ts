import { DEFAULT_TEMPO_BPM } from "../core/index.ts";
import type { TempoPoint } from "../core/index.ts";
import { emptyScore, normalizeTimeSignatureMap, ParseErrorKind, ScoreFormat, ScoreParseError, type ParseResult, type ScoreNote, type ScoreTrack, type TimeSignaturePoint } from "./model.ts";

// MusicXML（score-partwise）轻量解析：只取演奏所需的音高、时值、声部、速度与延音线。

export interface XmlParserLike {
  parseFromString(text: string, type: "application/xml"): Document;
}

export interface ParseMusicXmlParams {
  readonly xmlText: string;
  readonly name?: string;
  readonly parser?: XmlParserLike;
}

const STEP_SEMITONES: Readonly<Record<string, number>> = {
  C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11,
};
const DEFAULT_VELOCITY = 80;

function getDefaultParser(): XmlParserLike {
  if (typeof DOMParser === "undefined") {
    throw new ScoreParseError(
      ParseErrorKind.UnsupportedFormat,
      "MusicXML 解析需要浏览器 DOMParser，或显式传入解析器",
    );
  }
  return new DOMParser();
}

function textOf(parent: Element, selector: string): string | null {
  return parent.querySelector(selector)?.textContent?.trim() ?? null;
}

function numberAt(parent: Element, selector: string): number | null {
  const raw = textOf(parent, selector);
  if (raw === null || raw === "") {
    return null;
  }
  const value = Number(raw);
  return Number.isFinite(value) ? value : null;
}

interface TieState {
  readonly start: boolean;
  readonly stop: boolean;
}

function readTie(note: Element): TieState {
  let start = false;
  let stop = false;
  for (const tie of note.querySelectorAll("tie")) {
    const type = tie.getAttribute("type");
    if (type === "start") start = true;
    if (type === "stop") stop = true;
  }
  for (const tied of note.querySelectorAll("notations tied")) {
    const type = tied.getAttribute("type");
    if (type === "start") start = true;
    if (type === "stop") stop = true;
  }
  return { start, stop };
}

function readPitchMidi(note: Element): number | null {
  const step = textOf(note, "pitch > step");
  const octave = numberAt(note, "pitch > octave");
  if (step === null || !(step in STEP_SEMITONES) || octave === null || !Number.isInteger(octave)) {
    return null;
  }
  const alter = numberAt(note, "pitch > alter") ?? 0;
  return (octave + 1) * 12 + (STEP_SEMITONES[step] ?? 0) + alter;
}

export function parseMusicXml(params: ParseMusicXmlParams): ParseResult {
  const { xmlText, name = "未命名曲谱" } = params;
  if (xmlText.trim() === "") {
    return [new ScoreParseError(ParseErrorKind.EmptyFile, "MusicXML 文件为空"), emptyScore(ScoreFormat.MusicXml)];
  }
  let document: Document;
  try {
    document = (params.parser ?? getDefaultParser()).parseFromString(xmlText, "application/xml");
  } catch (cause) {
    return [new ScoreParseError(ParseErrorKind.Corrupted, "MusicXML 解析失败", { cause } as ErrorOptions), emptyScore(ScoreFormat.MusicXml)];
  }
  const root = document.documentElement;
  if (root === null || root.tagName !== "score-partwise") {
    return [new ScoreParseError(ParseErrorKind.UnsupportedFormat, "只支持未压缩的 score-partwise MusicXML"), emptyScore(ScoreFormat.MusicXml)];
  }
  if (document.querySelector("parsererror") !== null) {
    return [new ScoreParseError(ParseErrorKind.Corrupted, "MusicXML 结构损坏"), emptyScore(ScoreFormat.MusicXml)];
  }

  const parts = [...root.querySelectorAll("part")];
  if (parts.length === 0) {
    return [new ScoreParseError(ParseErrorKind.NoNotes, "MusicXML 中没有可演奏音符"), emptyScore(ScoreFormat.MusicXml)];
  }

  const partNames = new Map<string, string>();
  for (const scorePart of root.querySelectorAll("part-list score-part")) {
    const id = scorePart.getAttribute("id");
    if (id !== null) {
      partNames.set(id, textOf(scorePart, "part-name") ?? id);
    }
  }

  const tracks: ScoreTrack[] = parts.map((part, index) => {
    const id = part.getAttribute("id") ?? `part-${index}`;
    return {
      id,
      name: partNames.get(id) ?? `声部 ${index + 1}`,
      selected: parts.length === 1,
      assignment: "auto" as ScoreTrack["assignment"],
      isPercussion: false,
    };
  });

  const notes: ScoreNote[] = [];
  const tempoMap: TempoPoint[] = [{ time: 0, bpm: DEFAULT_TEMPO_BPM }];
  const rawTimeSignatures: TimeSignaturePoint[] = [];
  const openTies = new Map<string, number>();
  const warnings: string[] = [];
  let skippedOrnamentCount = 0;
  let repeatCount = 0;
  let noteId = 1;

  for (const part of parts) {
    const trackId = part.getAttribute("id") ?? "part-0";
    let divisions: number | null = null;
    let beatSeconds = 60 / DEFAULT_TEMPO_BPM;
    let cursorSeconds = 0;
    let lastNoteStart = 0;

    for (const measure of part.querySelectorAll("measure")) {
      const measureStart = cursorSeconds;
      cursorSeconds = measureStart;
      for (const child of measure.children) {
        switch (child.tagName) {
          case "attributes": {
            const nextDivisions = numberAt(child, "divisions");
            if (nextDivisions !== null && nextDivisions > 0) {
              divisions = nextDivisions;
            }
            const timeNode = child.querySelector("time");
            if (timeNode !== null) {
              const numerator = numberAt(timeNode, "beats");
              const denominator = numberAt(timeNode, "beat-type");
              if (numerator !== null && denominator !== null) {
                rawTimeSignatures.push({ time: cursorSeconds, numerator, denominator });
              }
            }
            break;
          }
          case "direction": {
            const tempoValue = child.querySelector("sound[tempo]")?.getAttribute("tempo");
            const tempo = tempoValue === undefined || tempoValue === null ? null : Number(tempoValue);
            if (tempo !== null && Number.isFinite(tempo) && tempo > 0) {
              beatSeconds = 60 / tempo;
              tempoMap.push({ time: cursorSeconds, bpm: tempo });
            }
            if (child.querySelector("repeat") !== null) {
              repeatCount += 1;
            }
            break;
          }
          case "note": {
            if (child.querySelector("grace") !== null || child.querySelector("cue") !== null) {
              skippedOrnamentCount += 1;
              break;
            }
            if (divisions === null) {
              return [new ScoreParseError(ParseErrorKind.MissingDivisions, "MusicXML 缺少有效的 divisions"), emptyScore(ScoreFormat.MusicXml)];
            }
            const duration = numberAt(child, "duration");
            if (duration === null || duration < 0) {
              return [new ScoreParseError(ParseErrorKind.InvalidDuration, "MusicXML 音符时值无效"), emptyScore(ScoreFormat.MusicXml)];
            }
            const secondsPerDivision = beatSeconds / divisions;
            const isChord = child.querySelector("chord") !== null;
            const start = isChord ? lastNoteStart : cursorSeconds;
            const end = start + duration * secondsPerDivision;
            if (!isChord) {
              cursorSeconds = end;
              lastNoteStart = start;
            }
            const pitch = readPitchMidi(child);
            if (pitch === null || child.querySelector("rest") !== null) {
              break;
            }
            const tie = readTie(child);
            const tieKey = `${trackId}:${pitch}`;
            if (tie.stop) {
              const openId = openTies.get(tieKey);
              if (openId !== undefined) {
                const index = notes.findIndex((item) => item.id === openId);
                if (index >= 0) {
                  const existing = notes[index];
                  if (existing) {
                    notes[index] = { ...existing, end: Math.max(existing.end, end) };
                  }
                }
                openTies.delete(tieKey);
              }
            }
            if (!tie.stop) {
              const created: ScoreNote = {
                id: noteId++,
                pitch,
                start,
                end,
                velocity: DEFAULT_VELOCITY,
                trackId,
              };
              notes.push(created);
              if (tie.start) {
                openTies.set(tieKey, created.id);
              }
            }
            break;
          }
          case "backup":
          case "forward": {
            if (divisions === null) {
              return [new ScoreParseError(ParseErrorKind.MissingDivisions, "MusicXML 缺少有效的 divisions"), emptyScore(ScoreFormat.MusicXml)];
            }
            const duration = numberAt(child, "duration");
            if (duration === null || duration < 0) {
              return [new ScoreParseError(ParseErrorKind.InvalidDuration, "MusicXML 位移时值无效"), emptyScore(ScoreFormat.MusicXml)];
            }
            const delta = duration * (beatSeconds / divisions);
            cursorSeconds = child.tagName === "backup"
              ? Math.max(measureStart, cursorSeconds - delta)
              : cursorSeconds + delta;
            break;
          }
          default:
            break;
        }
      }
    }
  }

  if (notes.length === 0) {
    return [new ScoreParseError(ParseErrorKind.NoNotes, "MusicXML 中没有可演奏音符"), emptyScore(ScoreFormat.MusicXml)];
  }
  if (skippedOrnamentCount > 0) {
    warnings.push(`已跳过 ${skippedOrnamentCount} 个装饰音或提示音`);
  }
  if (repeatCount > 0) {
    warnings.push(`已按谱面顺序单遍演奏，未展开 ${repeatCount} 处反复记号`);
  }
  return [null, {
    format: ScoreFormat.MusicXml,
    name: textOf(root, "work > work-title") ?? name,
    tracks,
    notes,
    tempoMap,
    timeSignatureMap: normalizeTimeSignatureMap(rawTimeSignatures),
    warnings,
  }];
}
