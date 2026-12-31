import { DEFAULT_TEMPO_BPM, midiToNoteName } from "../../core/index.ts";
import {
  FollowMode, ScoreTransportStatus, barAtTime, bpmAtTime, getCurrentTargetGroup,
} from "../../app/index.ts";
import type { ScoreSessionState, ScoreTargetGroup } from "../../app/index.ts";
import {
  formatAutoTargetLine, formatNormalTargetLine, formatRangeLoopTargetLine, formatRangeRoundText, formatRangeTargetLine,
} from "./target-text.ts";
import type { LoadedScoreSessionData, RangePracticeConfigState, ScreenHintCard } from "./types.ts";

export interface ScoreSummaryView {
  readonly infoLine: string | null;
  readonly targetLine: string | null;
  readonly targetText: string | null;
  readonly groupNumber: number;
  readonly modeLine: string | null;
  readonly roundLine: string | null;
  readonly rangeStartBar: number | null;
  readonly rangeEndBar: number | null;
  readonly rangeLoopFeedback: boolean;
  readonly hintCard: ScreenHintCard | null;
  readonly progressRatio: number | null;
  readonly currentSeconds: number;
  readonly totalSeconds: number;
  readonly targetPitchLabels: readonly string[];
}

export interface BuildScoreSummaryParams {
  readonly loadedScore: LoadedScoreSessionData | null;
  /** 全部曲谱目标组：总时长与进度条分母取完整曲谱。 */
  readonly groups: readonly ScoreTargetGroup[];
  /** 当前会话目标组：区间练习为区间组，其余模式等于 groups。 */
  readonly activeGroups?: readonly ScoreTargetGroup[];
  readonly session: ScoreSessionState;
  readonly wrongCard: { readonly title: string; readonly lines: readonly string[] } | null;
  readonly externalCard: ScreenHintCard | null;
  readonly rangeConfig?: RangePracticeConfigState | null;
  readonly countdownActive?: boolean;
}

const MODE_LABELS: Readonly<Record<FollowMode, string>> = {
  [FollowMode.Auto]: "自动演奏",
  [FollowMode.Free]: "自由跟弹",
  [FollowMode.Wait]: "等待模式",
  [FollowMode.Range]: "区间练习",
};

export function followModeLabel(mode: FollowMode): string {
  return MODE_LABELS[mode];
}

/** 按 PRD 8.5 生成不含辅助拆分的默认目标行。 */
function buildDefaultTargetLine(
  mode: FollowMode,
  targetText: string | null,
  groupNumber: number,
  range: RangePracticeConfigState | null,
): string | null {
  if (targetText === null || targetText === "") {
    return null;
  }
  if (mode === FollowMode.Auto) {
    return formatAutoTargetLine({ targetText });
  }
  if (mode === FollowMode.Range) {
    if (range?.loopFeedback) {
      return formatRangeLoopTargetLine({ targetText });
    }
    return formatRangeTargetLine({
      targetText,
      startBar: range?.startBar ?? 1,
      endBar: range?.endBar ?? 1,
    });
  }
  return formatNormalTargetLine({ targetText, groupNumber });
}

/** 纯函数：把曲谱会话状态格式化为玻璃屏上的信息行、目标行、模式行、轮数行、进度与提示条。 */
export function buildScoreSummary(input: BuildScoreSummaryParams): ScoreSummaryView {
  const { loadedScore, groups, session, wrongCard, externalCard } = input;
  const activeGroups = input.activeGroups ?? groups;
  const currentGroup = getCurrentTargetGroup(session, activeGroups);
  const targetPitchLabels = (currentGroup?.notes ?? []).map((note) => midiToNoteName(note.pitch));

  if (loadedScore === null) {
    return {
      infoLine: null,
      targetLine: null,
      targetText: null,
      groupNumber: 1,
      modeLine: null,
      roundLine: null,
      rangeStartBar: null,
      rangeEndBar: null,
      rangeLoopFeedback: false,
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
  const targetText = targetPitchLabels.length > 0 ? targetPitchLabels.join(" ") : null;
  const groupNumber = Math.max(1, session.targetIndex + 1);
  const activeRange = session.mode === FollowMode.Range ? (input.rangeConfig ?? null) : null;
  const targetLine = buildDefaultTargetLine(session.mode, targetText, groupNumber, activeRange);
  const roundLine = activeRange !== null ? formatRangeRoundText({ round: activeRange.round }) : null;

  const hintCard = buildSessionHintCard({
    session, wrongCard, externalCard,
    countdownActive: input.countdownActive === true, isRange: session.mode === FollowMode.Range,
  });

  const progressRatio = totalDuration > 0 ? Math.min(1, Math.max(0, session.position / totalDuration)) : 0;
  return {
    infoLine,
    targetLine,
    targetText,
    groupNumber,
    modeLine: followModeLabel(session.mode),
    roundLine,
    rangeStartBar: activeRange?.startBar ?? null,
    rangeEndBar: activeRange?.endBar ?? null,
    rangeLoopFeedback: activeRange?.loopFeedback ?? false,
    hintCard,
    progressRatio,
    currentSeconds: session.position,
    totalSeconds: totalDuration,
    targetPitchLabels,
  };
}

interface BuildSessionHintCardParams {
  readonly session: ScoreSessionState;
  readonly wrongCard: { readonly title: string; readonly lines: readonly string[] } | null;
  readonly externalCard: ScreenHintCard | null;
  readonly countdownActive: boolean;
  readonly isRange: boolean;
}

// 提示卡优先级：按错警告 > 外部互斥卡 > 倒计时与 Auto/Range/Wait 演奏态不显示 > 通用暂停或载入卡（区间待播也不显示）。
function buildSessionHintCard(params: BuildSessionHintCardParams): ScreenHintCard | null {
  const { session, wrongCard, externalCard, countdownActive, isRange } = params;
  if (wrongCard !== null) {
    return { ...wrongCard, tone: "warn" };
  }
  if (externalCard !== null) {
    return externalCard;
  }
  if (countdownActive) {
    return null;
  }
  if (session.status === ScoreTransportStatus.Playing) {
    return null;
  }
  if (session.status === ScoreTransportStatus.Paused) {
    return {
      title: "已暂停",
      lines: ["曲谱停在当前进度，点「继续」倒计时后接着演奏", "点「重新开始」回到起点重新倒计时"],
      tone: "info",
    };
  }
  if (isRange) {
    return null;
  }
  return {
    title: "曲谱已载入",
    lines: ["进度 00:00，当前目标是第 1 组", "点「播放」开始，载入完成后不会自动播放"],
    tone: "info",
  };
}
