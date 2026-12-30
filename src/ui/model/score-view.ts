import { HandAssignment, midiToNoteName, assignHands } from "../../core/index.ts";
import { buildTargetGroups } from "../../app/index.ts";
import type { ScoreTargetGroup, TimedScoreNote } from "../../app/index.ts";
import { ScoreFormat, ParseErrorKind, ScoreParseError } from "../../parsers/index.ts";
import type { ScoreNote, ScoreTrack, UnifiedScore } from "../../parsers/index.ts";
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

export function bpmAtTime(tempoMap: readonly { readonly time: number; readonly bpm: number }[], position: number): number {
  let bpm = 120;
  for (const point of [...tempoMap].sort((a, b) => a.time - b.time)) {
    if (point.time <= position + 1e-6 && point.bpm > 0) {
      bpm = point.bpm;
    }
  }
  return Math.round(bpm);
}

export function barAtTime(tempoMap: readonly { readonly time: number; readonly bpm: number }[], position: number): number {
  const points = [...tempoMap].filter((point) => point.bpm > 0).sort((a, b) => a.time - b.time);
  let beats = 0;
  for (let index = 0; index < points.length; index += 1) {
    const current = points[index];
    if (current === undefined || current.time >= position) {
      break;
    }
    const next = points[index + 1];
    const segmentEnd = next !== undefined && next.time < position ? next.time : position;
    beats += Math.max(0, segmentEnd - current.time) * (current.bpm / 60);
  }
  return Math.max(1, Math.floor(beats / 4) + 1);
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

