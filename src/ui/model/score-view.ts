import { HandAssignment, midiToNoteName, assignHands, DEFAULT_TEMPO_BPM } from "../../core/index.ts";
import type { TempoPoint } from "../../core/index.ts";
import { buildTargetGroups } from "../../app/index.ts";
import type { ScoreTargetGroup, TimedScoreNote } from "../../app/index.ts";
import { DEFAULT_TIME_SIGNATURE, ScoreFormat, ParseErrorKind, ScoreParseError } from "../../parsers/index.ts";
import type { ScoreNote, ScoreTrack, TimeSignaturePoint, UnifiedScore } from "../../parsers/index.ts";
import type { TrackDraftItem } from "./types.ts";

// 曲谱与分手视图模型：只调用 core 与 app 的纯函数，不在 UI 重写分手规则。

export function getTrackNoteStats(score: UnifiedScore, trackId: string): { count: number; min: number | null; max: number | null } {
  const pitches = score.notes.filter((note) => note.trackId === trackId).map((note) => note.pitch);
  if (pitches.length === 0) {
    return { count: 0, min: null, max: null };
  }
  return { count: pitches.length, min: Math.min(...pitches), max: Math.max(...pitches) };
}

export function buildTrackDraft(score: UnifiedScore): TrackDraftItem[] {
  const hasPlayableTrackSelected = score.tracks.some(
    (track) => track.selected && !track.isPercussion && getTrackNoteStats(score, track.id).count > 0,
  );
  const playableTracks = score.tracks.filter(
    (track) => !track.isPercussion && getTrackNoteStats(score, track.id).count > 0,
  );
  const multiPlayable = playableTracks.length > 1;

  return score.tracks.map((track) => {
    const stats = getTrackNoteStats(score, track.id);
    const disabled = track.isPercussion || stats.count === 0;
    const selected = !disabled && (hasPlayableTrackSelected ? track.selected : multiPlayable ? true : playableTracks[0]?.id === track.id);
    return {
      id: track.id,
      name: track.name,
      selected,
      assignment: track.assignment,
      disabled,
      noteCount: stats.count,
      minPitch: stats.min,
      maxPitch: stats.max,
    };
  });
}

export function playableTrackCount(draft: readonly TrackDraftItem[]): number {
  return draft.filter((item) => !item.disabled).length;
}

export function applyDraftToScore(score: UnifiedScore, draft: readonly TrackDraftItem[]): UnifiedScore {
  const byId = new Map(draft.map((item) => [item.id, item]));
  const tracks: ScoreTrack[] = score.tracks.map((track) => {
    const item = byId.get(track.id);
    if (item === undefined || item.disabled) {
      return { ...track, selected: false };
    }
    return { ...track, selected: item.selected, assignment: item.assignment };
  });
  return { ...score, tracks };
}

/** 用 core 的 assignHands 按轨道分配与有效分割点逐音分手；Auto 统一走有效分割点。 */
export function buildTimedScoreNotes(
  score: UnifiedScore,
  splitMidi: number,
): TimedScoreNote[] {
  const selectedIds = new Set(score.tracks.filter((track) => track.selected).map((track) => track.id));
  const trackAssignments: Record<string, HandAssignment> = {};
  for (const track of score.tracks) {
    trackAssignments[track.id] = track.assignment;
  }
  const selectedNotes: ScoreNote[] = score.notes.filter((note) => selectedIds.has(note.trackId));
  const assigned = assignHands(selectedNotes, { splitMidi, trackAssignments });
  return assigned.map((note) => ({
    id: note.id,
    pitch: note.pitch,
    hand: note.hand,
    start: note.start,
    end: note.end,
  }));
}

export function buildScoreGroups(timedNotes: readonly TimedScoreNote[]): ScoreTargetGroup[] {
  return buildTargetGroups(timedNotes);
}

export function scoreFormatLabel(score: UnifiedScore): string {
  return score.format === ScoreFormat.Midi ? "MIDI" : "MusicXML";
}

export function scoreTrackUnit(score: UnifiedScore): string {
  return score.format === ScoreFormat.Midi ? "轨" : "声部";
}

export function selectedTrackCount(score: UnifiedScore): number {
  return score.tracks.filter((track) => track.selected).length;
}

export function trackRangeLabel(min: number | null, max: number | null): string {
  if (min === null || max === null) {
    return "不含钢琴音高";
  }
  return `${midiToNoteName(min)}–${midiToNoteName(max)}`;
}

const TIME_EPSILON = 1e-6;
// 四分音符对应的拍号分母值：用来把「几分音符为一拍」换算成四分音符个数，与 BPM 定义保持一致。
const QUARTER_NOTE_DENOMINATOR = 4;

/** 按已排序的速度图取指定时刻的精确 BPM（不做四舍五入，供小节时长积分使用）。 */
function exactBpmAt(sortedTempos: readonly TempoPoint[], position: number): number {
  let bpm = DEFAULT_TEMPO_BPM;
  for (const point of sortedTempos) {
    if (point.time > position + TIME_EPSILON) {
      break;
    }
    if (point.bpm > 0) {
      bpm = point.bpm;
    }
  }
  return bpm;
}

export function bpmAtTime(tempoMap: readonly { readonly time: number; readonly bpm: number }[], position: number): number {
  return Math.round(exactBpmAt([...tempoMap].sort((a, b) => a.time - b.time), position));
}

/** 按速度图与拍号图计算小节序号（从 1 开始）；未声明拍号时回退 4/4，支持分段变速与变拍号。 */
export function barAtTime(
  tempoMap: readonly TempoPoint[],
  timeSignatureMap: readonly TimeSignaturePoint[],
  position: number,
): number {
  if (position <= 0) {
    return 1;
  }
  const tempos = [...tempoMap].filter((point) => point.bpm > 0).sort((a, b) => a.time - b.time);
  const signatures = [...timeSignatureMap]
    .filter((point) => point.numerator > 0 && point.denominator > 0)
    .sort((a, b) => a.time - b.time);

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
    let signature: TimeSignaturePoint = DEFAULT_TIME_SIGNATURE;
    for (const point of signatures) {
      if (point.time > start + TIME_EPSILON) {
        break;
      }
      signature = point;
    }
    const quarterNotesPerBar = signature.numerator * (QUARTER_NOTE_DENOMINATOR / signature.denominator);
    const quarterNotesInSpan = span * (exactBpmAt(tempos, start) / 60);
    bars += quarterNotesInSpan / quarterNotesPerBar;
  }
  return Math.max(1, Math.floor(bars + TIME_EPSILON) + 1);
}

export function describeParseError(err: ScoreParseError): string {
  switch (err.kind) {
    case ParseErrorKind.EmptyFile:
      return "文件内容为空，没有可读取的曲谱数据。";
    case ParseErrorKind.UnsupportedFormat:
      return "文件格式不受支持，首版仅支持未压缩 MIDI（.mid/.midi）和 MusicXML（.musicxml/.xml）。";
    case ParseErrorKind.Corrupted:
      return "文件结构损坏或不是有效的曲谱文件，无法读取音符。";
    case ParseErrorKind.NoNotes:
      return "文件里没有可演奏的钢琴音符，请换一份有音符的曲谱。";
    case ParseErrorKind.UnsupportedResolution:
      return "MIDI 时间分辨率不受支持（不支持 SMPTE 或零分辨率）。";
    case ParseErrorKind.MissingDivisions:
      return "MusicXML 缺少 divisions 时值基准，无法换算音符时长。";
    case ParseErrorKind.InvalidDuration:
      return "MusicXML 含非法音符时值，无法确定音符长短。";
    default:
      return "解析器返回未知错误，请更换文件重试。";
  }
}

