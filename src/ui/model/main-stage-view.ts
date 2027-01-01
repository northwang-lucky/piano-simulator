import { Hand, MIDI_MAX, MIDI_MIN, midiToNoteName, resolvePitchToCode } from "../../core/index.ts";
import type { RuntimeAlignment, SavedMapping } from "../../core/index.ts";
import { AppPhase, FollowMode, ScoreTransportStatus, isWaitDrivenMode } from "../../app/index.ts";
import type { AppState } from "../../app/index.ts";
import { ScoreTargetLineKind, buildTargetText, formatScoreTargetLine } from "./target-text.ts";
import type { ScoreSummaryView } from "./score-summary.ts";
import type { AssistIndicators } from "../../app/index.ts";
import { formatTimeSeconds } from "./layout.ts";
import { codeToShortLabel } from "./labels.ts";
import type { KeyVisualState, ScreenHintCard } from "./types.ts";
import type { AssistStatusItem } from "../components/AssistStatusBar.tsx";

const OVERLAP_HINT_CARD: ScreenHintCard = {
  title: "音区重叠",
  lines: [
    "保留当前设置，系统不自动纠正",
    "目标仍按轨道分配或分割点决定由哪只手演奏",
    "按分配结果只触发一次，不会重复发声",
  ],
  tone: "info",
};

export interface BuildPitchLabelsParams {
  readonly mapping: SavedMapping;
  readonly alignment: RuntimeAlignment;
  readonly compensatedLabels: ReadonlyMap<number, string>;
}

export function buildPitchLabels(params: BuildPitchLabelsParams): Map<number, string> {
  const { mapping, alignment, compensatedLabels } = params;
  const map = new Map<number, string>();
  for (let pitch = MIDI_MIN; pitch <= MIDI_MAX; pitch += 1) {
    const leftCode = resolvePitchToCode(mapping, Hand.Left, pitch, alignment.left);
    const rightCode = resolvePitchToCode(mapping, Hand.Right, pitch, alignment.right);
    const code = leftCode ?? rightCode;
    if (code !== null) {
      map.set(pitch, codeToShortLabel(code));
    }
  }
  for (const [pitch, code] of compensatedLabels) {
    map.set(pitch, codeToShortLabel(code));
  }
  return map;
}

export interface BuildKeyStatesParams {
  readonly replayPressed: readonly number[] | null;
  readonly userTargetPitches: readonly number[];
  readonly autoMarkerPitches: readonly number[];
  readonly livePitches: ReadonlySet<number>;
  readonly sessionStatus: ScoreTransportStatus;
  readonly followMode: FollowMode;
  readonly wrongPitches: ReadonlyMap<number, number>;
}

export function buildKeyStates(params: BuildKeyStatesParams): Map<number, KeyVisualState> {
  const map = new Map<number, KeyVisualState>();
  if (params.replayPressed !== null) {
    for (const pitch of params.replayPressed) {
      map.set(pitch, "down");
    }
    return map;
  }
  for (const pitch of params.userTargetPitches) {
    map.set(pitch, "target");
  }
  for (const pitch of params.autoMarkerPitches) {
    map.set(pitch, "auto");
  }
  const userTargetSet = new Set(params.userTargetPitches);
  for (const pitch of params.livePitches) {
    const isTarget = userTargetSet.has(pitch);
    if (params.sessionStatus === ScoreTransportStatus.Playing && isWaitDrivenMode(params.followMode) && isTarget) {
      map.set(pitch, "correct");
    } else {
      map.set(pitch, "down");
    }
  }
  const nowPerf = performance.now();
  for (const [pitch, expiry] of params.wrongPitches) {
    if (expiry > nowPerf) {
      map.set(pitch, "wrong");
    }
  }
  return map;
}

export interface BuildTargetLineParams {
  readonly replayActive: boolean;
  readonly scoreLoaded: boolean;
  readonly summary: ScoreSummaryView;
  readonly mode: FollowMode;
  readonly groupNotes: readonly { readonly id: number; readonly pitch: number }[];
  readonly autoNotes: readonly { readonly pitch: number }[];
  readonly requiredNoteIds: ReadonlySet<number>;
}

/** 目标行：音名主体考虑辅助用户/自动拆分，后缀统一走 target-text.ts 的 PRD 8.5 模板。 */
export function buildTargetLine(params: BuildTargetLineParams): string | null {
  const { summary, mode } = params;
  if (params.replayActive || !params.scoreLoaded) {
    return summary.targetLine;
  }
  if (mode === FollowMode.Auto) {
    return summary.targetText !== null
      ? formatScoreTargetLine({ kind: ScoreTargetLineKind.Auto, targetText: summary.targetText })
      : summary.targetLine;
  }
  const autoLabels = [...new Set(params.autoNotes.map((n) => midiToNoteName(n.pitch)))];
  let targetText = summary.targetText;
  if (autoLabels.length > 0) {
    const reqSet = params.requiredNoteIds;
    const userLabels = [...new Set(params.groupNotes.filter((n) => reqSet.has(n.id)).map((n) => midiToNoteName(n.pitch)))];
    targetText = buildTargetText({ userLabels, autoLabels });
  }
  if (targetText === null || targetText === "") {
    return summary.targetLine;
  }
  if (mode === FollowMode.Range) {
    if (summary.rangeLoopFeedback) {
      return formatScoreTargetLine({ kind: ScoreTargetLineKind.RangeLoop, targetText });
    }
    return formatScoreTargetLine({
      kind: ScoreTargetLineKind.Range,
      targetText,
      startBar: summary.rangeStartBar ?? 1,
      endBar: summary.rangeEndBar ?? 1,
    });
  }
  return formatScoreTargetLine({ kind: ScoreTargetLineKind.Normal, targetText, groupNumber: summary.groupNumber });
}

export interface BuildHintCardParams {
  readonly replayStatusLabel: string | null;
  readonly replayName: string | null;
  readonly replayPositionSeconds: number;
  readonly overlap: boolean;
  readonly externalCard: ScreenHintCard | null;
  readonly hasWrongPitches: boolean;
  readonly fallbackCard: ScreenHintCard | null;
  /** Auto/Range/Wait 演奏态为 true：不让音区重叠等提示卡顶替 null，只保留 fallbackCard 里的按错或外部卡。 */
  readonly suppressStageCard: boolean;
}

export function buildHintCard(params: BuildHintCardParams): ScreenHintCard | null {
  if (params.replayStatusLabel !== null) {
    const name = params.replayName ?? "";
    if (params.replayStatusLabel === "回放中") {
      return {
        title: "回放中",
        lines: [`录音：${name}`, "键盘和鼠标演奏已停用，曲谱与演奏控件已锁定", "停止回放后恢复"],
        tone: "info",
      };
    }
    return {
      title: "已暂停",
      lines: [`录音：${name}`, `停在 ${formatTimeSeconds(params.replayPositionSeconds)}，点「续播」继续`, "键盘和鼠标演奏已停用，停止回放后恢复"],
      tone: "info",
    };
  }
  if (!params.suppressStageCard && params.overlap && params.externalCard === null && !params.hasWrongPitches) {
    return OVERLAP_HINT_CARD;
  }
  return params.fallbackCard;
}

export interface BuildStatusItemsParams {
  readonly inReplay: boolean;
  readonly replayPedalDown: boolean;
  readonly indicators: AssistIndicators;
}

/** 底部只保留手动踏板与延音保持两项：普通态看实时踏板与有效延音，回放态看录音踏板。 */
export function buildStatusItems(params: BuildStatusItemsParams): readonly AssistStatusItem[] {
  const ind = params.indicators;
  const pedalOn = params.inReplay ? params.replayPedalDown : ind.manualPedal;
  const sustainOn = params.inReplay ? params.replayPedalDown : ind.effectiveSustain;
  return [
    {
      key: "manualPedal",
      label: `手动踏板 ${pedalOn ? "已踩下" : "未踩下"}`,
      hint: params.inReplay ? "录音" : "空格",
      on: pedalOn,
    },
    {
      key: "sustainHold",
      label: sustainOn ? "延音保持中" : "延音未保持",
      on: sustainOn,
    },
  ];
}

export interface BuildBarHintsParams {
  readonly appState: AppState;
  readonly exporting: boolean;
  readonly hasWrong: boolean;
  readonly transposeOn: boolean;
  readonly sessionMode: FollowMode;
  readonly sessionStatus: ScoreTransportStatus;
}

export function buildBarHints(params: BuildBarHintsParams): { full: string; short: string } {
  const { appState } = params;
  if (appState.phase === AppPhase.ScoreCountdown) {
    return { full: "倒计时 3 秒：曲谱不推进，点「暂停」或按 Escape 取消", short: "倒计时中" };
  }
  const full = appState.replayActive
    ? "回放中：曲谱与演奏控件已锁定，停止回放后恢复"
    : appState.recordingActive
      ? "正在现场录制：再次点击录制按钮结束并命名保存"
      : params.exporting
        ? "正在导出音频文件，可稍候或取消导出"
        : params.hasWrong
          ? "按错了：曲谱不前进，请按目标音"
          : !appState.scoreLoaded
            ? "还没有曲谱：点「更换曲谱」导入文件或选内置示例"
            : params.sessionMode === FollowMode.Auto
              ? params.sessionStatus === ScoreTransportStatus.Playing
                ? "自动演奏：系统按曲谱原音高自动发声，你可以随时加花"
                : params.sessionStatus === ScoreTransportStatus.Paused
                  ? "已暂停：曲谱停在当前进度，点「继续」接着播放"
                  : "自动演奏：点「播放」由系统按曲谱原音高自动演奏"
              : params.sessionMode === FollowMode.Range
                ? "区间练习：只判定所选小节的目标组，弹完最后一组回到起点"
                : params.transposeOn && params.sessionStatus === ScoreTransportStatus.Playing
                  ? "自动升降调开启：按目标音高调整左右手有效映射"
                  : params.sessionMode === FollowMode.Wait
                    ? "等待模式：按对全部目标音，曲谱才前进"
                    : params.sessionStatus === ScoreTransportStatus.Playing
                      ? "自由跟弹：按提示演奏，曲谱不会等待"
                      : params.sessionStatus === ScoreTransportStatus.Paused
                        ? "已暂停：曲谱停在当前进度，点「继续」接着演奏"
                        : "曲谱已载入：点「播放」开始，载入完成后不会自动播放";
  const short = appState.replayActive
    ? "回放中 · 控件锁定"
    : appState.recordingActive
      ? "录制中"
      : params.exporting
        ? "导出中"
        : params.hasWrong
          ? "按错不前进"
          : !appState.scoreLoaded
            ? "未加载曲谱"
            : params.sessionMode === FollowMode.Auto
              ? "自动演奏中"
              : params.sessionMode === FollowMode.Range
                ? "区间练习"
                : params.transposeOn && params.sessionStatus === ScoreTransportStatus.Playing
                  ? "自动升降调 开启"
                  : params.sessionMode === FollowMode.Wait
                    ? "等待目标音"
                    : params.sessionStatus === ScoreTransportStatus.Playing
                      ? "自由跟弹中"
                      : "已载入 · 点播放";
  return { full, short };
}
