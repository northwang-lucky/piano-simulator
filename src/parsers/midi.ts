import { Midi } from "@tonejs/midi";
import { DEFAULT_TEMPO_BPM } from "../core/index.ts";
import { DEFAULT_TIME_SIGNATURE, emptyScore, normalizeTimeSignatureMap, ParseErrorKind, ScoreFormat, ScoreParseError, type ParseResult, type ScoreNote, type ScoreTrack } from "./model.ts";

// MIDI 解析：用 @tonejs/midi 换算秒值，再转成统一曲谱模型。

const PERCUSSION_CHANNEL = 9;
const MIDI_HEADER_SIZE = 14;
const MIDI_HEADER_TAG = "MThd";
const MIDI_FORMAT_2 = 2;
const SMPTE_FLAG = 0x8000;
const DEFAULT_MIDI_VELOCITY = 80;
const ASCII_MAX_CODE_UNIT = 0x7f;
const BYTE_MAX_CODE_UNIT = 0xff;
const UTF8_TEXT_DECODER = new TextDecoder("utf-8", { fatal: true });

/**
 * 解码 MIDI 文本 meta（轨名等）。
 * @tonejs/midi 的 readString 用 String.fromCharCode 逐字节映射码位，UTF-8 中文会被当成 Latin-1 显示成乱码。
 * 这里把码位还原为原始字节后用 fatal 模式尝试 UTF-8 解码；遇到 Latin-1 重音字母、GBK 双字节等非 UTF-8 序列会抛错并保留原串。
 */
function decodeMidiMetaText(text: string): string {
  let hasNonAscii = false;
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    if (code > BYTE_MAX_CODE_UNIT) return text;
    if (code > ASCII_MAX_CODE_UNIT) hasNonAscii = true;
  }
  if (!hasNonAscii) return text;

  const bytes = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i += 1) {
    bytes[i] = text.charCodeAt(i);
  }
  try {
    return UTF8_TEXT_DECODER.decode(bytes) || text;
  } catch {
    return text;
  }
}

export function parseMidi(data: ArrayBuffer | Uint8Array, name = "未命名曲谱"): ParseResult {
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
  if (bytes.length === 0) {
    return [new ScoreParseError(ParseErrorKind.EmptyFile, "MIDI 文件为空"), emptyScore(ScoreFormat.Midi)];
  }
  if (bytes.length < MIDI_HEADER_SIZE) {
    return [new ScoreParseError(ParseErrorKind.Corrupted, "MIDI 文件头不完整"), emptyScore(ScoreFormat.Midi)];
  }
  const headerText = String.fromCharCode(...bytes.subarray(0, 4));
  if (headerText !== MIDI_HEADER_TAG) {
    return [new ScoreParseError(ParseErrorKind.UnsupportedFormat, "文件头不是标准 MIDI（MThd）"), emptyScore(ScoreFormat.Midi)];
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const format = view.getUint16(8);
  const division = view.getUint16(12);
  if (format === MIDI_FORMAT_2) {
    return [new ScoreParseError(ParseErrorKind.UnsupportedFormat, "暂不支持 MIDI 格式 2"), emptyScore(ScoreFormat.Midi)];
  }
  if ((division & SMPTE_FLAG) !== 0 || division === 0) {
    return [new ScoreParseError(ParseErrorKind.UnsupportedResolution, "暂不支持 SMPTE 或零分辨率 MIDI"), emptyScore(ScoreFormat.Midi)];
  }

  let midi: Midi;
  try {
    midi = new Midi(bytes);
  } catch (cause) {
    return [new ScoreParseError(ParseErrorKind.Corrupted, "MIDI 解析失败", { cause } as ErrorOptions), emptyScore(ScoreFormat.Midi)];
  }

  const tracks: ScoreTrack[] = [];
  const notes: ScoreNote[] = [];
  const warnings: string[] = [];
  let noteId = 1;
  let playableTrackCount = 0;

  midi.tracks.forEach((track, index) => {
    const isPercussion = track.channel === PERCUSSION_CHANNEL;
    const trackId = `track-${index}`;
    const trackName = decodeMidiMetaText(track.name);
    const hasNotes = track.notes.length > 0;
    if (hasNotes && !isPercussion) {
      playableTrackCount += 1;
    }
    if (isPercussion && hasNotes) {
      warnings.push(`已跳过打击乐轨道：${trackName || trackId}`);
    }
    tracks.push({
      id: trackId,
      name: trackName || `轨道 ${index + 1}`,
      selected: false,
      assignment: "auto" as ScoreTrack["assignment"],
      isPercussion,
    });
    if (isPercussion) {
      return;
    }
    for (const note of track.notes) {
      const duration = note.duration;
      if (!Number.isFinite(note.time) || !Number.isFinite(duration) || duration <= 0) {
        continue;
      }
      notes.push({
        id: noteId++,
        pitch: note.midi,
        start: note.time,
        end: note.time + duration,
        velocity: Math.round(Math.min(1, Math.max(0, note.velocity)) * 127) || DEFAULT_MIDI_VELOCITY,
        trackId,
      });
    }
  });

  if (notes.length === 0) {
    return [new ScoreParseError(ParseErrorKind.NoNotes, "MIDI 中没有可演奏音符"), emptyScore(ScoreFormat.Midi)];
  }
  if (playableTrackCount === 1) {
    const onlyTrack = tracks.find((track) => !track.isPercussion && notes.some((note) => note.trackId === track.id));
    if (onlyTrack) {
      tracks[tracks.indexOf(onlyTrack)] = { ...onlyTrack, selected: true };
    }
  }
  const tempoMap = midi.header.tempos
    .map((tempo) => ({ time: tempo.time ?? 0, bpm: tempo.bpm }))
    .filter((tempo) => tempo.bpm > 0);
  if (tempoMap.length === 0) {
    tempoMap.push({ time: 0, bpm: DEFAULT_TEMPO_BPM });
  }
  const timeSignatureMap = normalizeTimeSignatureMap(midi.header.timeSignatures.map((event) => {
    const [numerator = DEFAULT_TIME_SIGNATURE.numerator, denominator = DEFAULT_TIME_SIGNATURE.denominator] = event.timeSignature;
    return { time: midi.header.ticksToSeconds(event.ticks), numerator, denominator };
  }));
  warnings.push("已忽略 MIDI 内的 CC64 踏板事件，踏板由模拟器延音模式决定");

  return [null, {
    format: ScoreFormat.Midi,
    name: decodeMidiMetaText(midi.name) || name,
    tracks,
    notes,
    tempoMap,
    timeSignatureMap,
    warnings,
  }];
}
