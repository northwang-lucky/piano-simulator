import { midiToNoteName, DEFAULT_TEMPO_BPM } from "../../core/index.ts";
import { FollowMode, ScoreTransportStatus, getCurrentTargetGroup } from "../../app/index.ts";
import type { ScoreSessionState, ScoreTargetGroup } from "../../app/index.ts";
import { bpmAtTime, barAtTime } from "./score-view.ts";
import type { LoadedScoreSessionData, ScreenHintCard } from "./types.ts";

export interface ScoreSummaryView {
  readonly infoLine: string | null;
  readonly targetLine: string | null;
  readonly modeLine: string | null;
  readonly hintCard: ScreenHintCard | null;
  readonly progressRatio: number | null;
  readonly currentSeconds: number;
  readonly totalSeconds: number;
  readonly targetPitchLabels: readonly string[];
}

export interface BuildScoreSummaryParams {
  readonly loadedScore: LoadedScoreSessionData | null;
  readonly groups: readonly ScoreTargetGroup[];
  readonly session: ScoreSessionState;
  readonly wrongCard: { readonly title: string; readonly lines: readonly string[] } | null;
  readonly externalCard: ScreenHintCard | null;
  readonly heldTargetPitches: ReadonlySet<number>;
}

/** 纯函数：把曲谱会话状态格式化为玻璃屏上的信息行、目标行、模式行、进度与提示条。 */
export function buildScoreSummary(input: BuildScoreSummaryParams): ScoreSummaryView {
  const { loadedScore, groups, session, wrongCard, externalCard, heldTargetPitches } = input;
  const currentGroup = getCurrentTargetGroup(session, groups);
  const targetPitchLabels = (currentGroup?.notes ?? []).map((note) => midiToNoteName(note.pitch));

  if (loadedScore === null) {
    return {
      infoLine: null,
      targetLine: null,
      modeLine: null,
      hintCard: {
        title: "还没有曲谱",
        lines: [
          "点「更换曲谱」导入 MIDI 或 MusicXML",
          "或者从内置示例里选一首开始",
          "没有曲谱时，跟弹模式和继续、暂停、重新开始不可用",
          "键盘演奏、左右手音区、录制和录音记录仍然可用",
        ],
        tone: "info",
      },
      progressRatio: null,
      currentSeconds: 0,
      totalSeconds: 0,
      targetPitchLabels: [],
    };
  }

  const totalDuration = groups.length === 0 ? 0 : (groups[groups.length - 1]?.end ?? 0);
  const bpm = bpmAtTime(loadedScore.score.tempoMap, session.position);
  const bar = barAtTime(loadedScore.score.tempoMap, loadedScore.score.timeSignatureMap, session.position);
  const infoLine = `${loadedScore.displayName || "未命名曲谱"} · 第 ${bar} 小节 · ${bpm || DEFAULT_TEMPO_BPM} BPM`;
  const modeLine = session.mode === FollowMode.Wait ? "等待模式" : "自由跟弹";
  const targetLine = targetPitchLabels.length > 0 ? `目标 ${targetPitchLabels.join(" ")}` : null;

  let hintCard: ScreenHintCard | null = null;
  if (wrongCard !== null) {
    hintCard = { ...wrongCard, tone: "warn" };
  } else if (externalCard !== null) {
    hintCard = externalCard;
  } else if (session.mode === FollowMode.Wait && session.status === ScoreTransportStatus.Playing && currentGroup !== null) {
    const remaining = currentGroup.notes.filter((note) => !heldTargetPitches.has(note.pitch));
    const hit = currentGroup.notes.filter((note) => heldTargetPitches.has(note.pitch));
    hintCard = {
      title: "等待模式",
      lines: [
        remaining.length === 0
          ? "目标已全部按对，即将前进"
          : `已按对 ${hit.map((n) => midiToNoteName(n.pitch)).join("、") || "无"}，还差 ${remaining.map((n) => midiToNoteName(n.pitch)).join("、")}`,
        "按对全部目标音后曲谱才前进，按错正常发声不前进",
      ],
      tone: "info",
    };
  }

  const progressRatio = totalDuration > 0 ? Math.min(1, Math.max(0, session.position / totalDuration)) : 0;
  return {
    infoLine,
    targetLine,
    modeLine,
    hintCard,
    progressRatio,
    currentSeconds: session.position,
    totalSeconds: totalDuration,
    targetPitchLabels,
  };
}
