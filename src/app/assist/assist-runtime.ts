import {
  AUTO_PERFORMANCE_MIN_VELOCITY,
  computeAutoAlignOffset,
  computeEffectiveSustain,
  Hand,
  isBlackKey,
  planTargetAssignment,
  SustainMode,
  type RuntimeAlignment,
  type SavedMapping,
  type TargetNote,
} from "../../core/index.ts";
import { FollowMode, isWaitDrivenMode } from "../state/state.ts";
import type { TimedScoreNote } from "../score/score-session.ts";

// 辅助功能组合规则：自动升降调、曲谱延音、自动黑键与超范围补位/代弹。
// 全部为纯 TypeScript，不直接操作 DOM、React 或 Web Audio。

export enum AutoNoteReason {
  AutoPerformance = "autoPerformance",
  AutoBlackKey = "autoBlackKey",
  AutoReplace = "autoReplace",
  Fallback = "fallback",
}

export enum AutoNoteClock {
  Score = "score",
  Audio = "audio",
}

export interface AssistConfig {
  readonly autoTranspose: boolean;
  readonly sustainMode: SustainMode;
  readonly autoBlackKey: boolean;
  readonly autoOutOfScope: boolean;
  /** 自动按键力度：开启后手弹按曲谱力度三级取音，默认关闭且仅保存在内存 */
  readonly autoKeyVelocity: boolean;
}

export const DEFAULT_ASSIST_CONFIG: AssistConfig = {
  autoTranspose: false,
  sustainMode: SustainMode.Off,
  autoBlackKey: false,
  autoOutOfScope: false,
  autoKeyVelocity: false,
};

export interface AssistContext {
  readonly config: AssistConfig;
  readonly mapping: SavedMapping;
  readonly followMode: FollowMode;
  readonly scoreLoaded: boolean;
  readonly replayActive: boolean;
}

export interface AutoNoteAction {
  readonly noteId: number;
  readonly pitch: number;
  readonly hand: Hand;
  readonly start: number;
  readonly end: number;
  readonly velocity: number;
  readonly clock: AutoNoteClock;
  readonly reason: AutoNoteReason;
}

export interface AssistPlanResult {
  readonly alignment: RuntimeAlignment;
  readonly userKeys: readonly ReturnType<typeof planTargetAssignment>["userKeys"][number][];
  readonly autoNotes: readonly AutoNoteAction[];
  /** 等待模式只需要用户完成这些音符，自动音符由系统放行 */
  readonly requiredNoteIds: readonly number[];
}

export interface AutoNoteSchedule {
  /** 自动发声所属会话编号，取消调度时按此编号失效 */
  readonly sessionRunId: number;
  readonly noteId: number;
  readonly pitch: number;
  readonly velocity: number;
  readonly startAt: number;
  readonly endAt: number;
  readonly reason: AutoNoteReason;
}

export interface ScheduleAutoNotesParams {
  readonly autoNotes: readonly AutoNoteAction[];
  /** 自动发声所属会话编号 */
  readonly sessionRunId: number;
  /** 实际音频时钟当前秒值 */
  readonly audioNow: number;
  /** 当前曲谱时钟秒值，用于曲谱时钟模式的换算 */
  readonly scoreNow: number;
}

export interface ScheduleAutoNotesResult {
  readonly scheduled: readonly AutoNoteSchedule[];
  /** 全部目标都自动完成时，最后一个释放点的音频时钟时间 */
  readonly autoAdvanceAt: number | null;
}

export interface AssistIndicators {
  readonly manualPedal: boolean;
  readonly autoTranspose: boolean;
  readonly sustainModeActive: boolean;
  readonly autoBlackKey: boolean;
  readonly autoOutOfScope: boolean;
  readonly effectiveSustain: boolean;
}

const NO_ALIGNMENT: RuntimeAlignment = { left: 0, right: 0 };

/** 自动升降调只在已加载曲谱且非录音回放时，按当前目标重算左右手运行时对齐偏移。 */
export function computeAssistAlignment(
  targets: readonly TargetNote[],
  context: AssistContext,
): RuntimeAlignment {
  if (!context.config.autoTranspose || !context.scoreLoaded || context.replayActive) {
    return NO_ALIGNMENT;
  }
  const leftPitches = targets.filter((t) => t.hand === Hand.Left).map((t) => t.pitch);
  const rightPitches = targets.filter((t) => t.hand === Hand.Right).map((t) => t.pitch);
  return {
    left: computeAutoAlignOffset(leftPitches, Hand.Left, context.mapping),
    right: computeAutoAlignOffset(rightPitches, Hand.Right, context.mapping),
  };
}

/** 自动演奏直接按逐音 start、end、velocity 生成动作，不受映射与 12 键范围限制。 */
export function buildAutoPerformanceActions(notes: readonly TimedScoreNote[]): AutoNoteAction[] {
  return notes.map((note) => ({
    noteId: note.id,
    pitch: note.pitch,
    hand: note.hand,
    start: note.start,
    end: note.end,
    velocity: Math.max(note.velocity, AUTO_PERFORMANCE_MIN_VELOCITY),
    clock: AutoNoteClock.Score,
    reason: AutoNoteReason.AutoPerformance,
  }));
}

/** 自动黑键优先认领，剩余超范围音再补位或代弹；同一目标编号只出现一次。 */
export function planAssistedTargets(
  targets: readonly TargetNote[],
  context: AssistContext,
): AssistPlanResult {
  const alignment = computeAssistAlignment(targets, context);
  if (context.replayActive || !context.scoreLoaded) {
    return {
      alignment: NO_ALIGNMENT,
      userKeys: [],
      autoNotes: [],
      requiredNoteIds: targets.map((t) => t.id),
    };
  }
  // 自动演奏优先认领全部曲谱目标，复用统一动作生成，不再重复一份逻辑。
  if (context.followMode === FollowMode.Auto && context.scoreLoaded) {
    const timedNotes: TimedScoreNote[] = targets.map((target) => ({
      id: target.id,
      pitch: target.pitch,
      hand: target.hand,
      start: target.start,
      end: target.end,
      velocity: target.velocity,
    }));
    return {
      alignment,
      userKeys: [],
      autoNotes: buildAutoPerformanceActions(timedNotes),
      requiredNoteIds: [],
    };
  }

  const clock = isWaitDrivenMode(context.followMode) ? AutoNoteClock.Audio : AutoNoteClock.Score;
  const claimed = new Set<number>();
  const autoNotes: AutoNoteAction[] = [];
  const targetById = new Map(targets.map((t) => [t.id, t]));

  if (context.config.autoBlackKey && context.scoreLoaded) {
    for (const target of targets) {
      if (!isBlackKey(target.pitch)) {
        continue;
      }
      claimed.add(target.id);
      autoNotes.push({
        noteId: target.id,
        pitch: target.pitch,
        hand: target.hand,
        start: target.start,
        end: target.end,
        velocity: target.velocity,
        clock,
        reason: AutoNoteReason.AutoBlackKey,
      });
    }
  }

  const assigned = planTargetAssignment({
    targets,
    mapping: context.mapping,
    alignment,
    claimedNoteIds: claimed,
    autoReplaceEnabled: context.config.autoOutOfScope,
  });

  for (const item of assigned.autoPlayNotes) {
    autoNotes.push({
      noteId: item.noteId,
      pitch: item.pitch,
      hand: targetById.get(item.noteId)?.hand ?? Hand.Right,
      start: item.start,
      end: item.end,
      velocity: item.velocity,
      clock,
      reason: item.reason === "autoReplace" ? AutoNoteReason.AutoReplace : AutoNoteReason.Fallback,
    });
  }

  return {
    alignment,
    userKeys: assigned.userKeys,
    autoNotes,
    requiredNoteIds: assigned.userKeys.map((key) => key.noteId),
  };
}

/** 曲谱时钟模式按曲谱时间换算音频时间；等待类模式用实际音频时钟按谱面时值计时。 */
export function scheduleAutoNotes(params: ScheduleAutoNotesParams): ScheduleAutoNotesResult {
  const { autoNotes, audioNow, scoreNow } = params;
  const scheduled: AutoNoteSchedule[] = autoNotes.map((note) => {
    const startAt = note.clock === AutoNoteClock.Audio
      ? audioNow
      : audioNow + (note.start - scoreNow);
    const duration = Math.max(0, note.end - note.start);
    return {
      sessionRunId: params.sessionRunId,
      noteId: note.noteId,
      pitch: note.pitch,
      velocity: note.velocity,
      startAt,
      endAt: startAt + duration,
      reason: note.reason,
    };
  });
  const autoAdvanceAt = scheduled.length > 0
    ? Math.max(...scheduled.map((item) => item.endAt))
    : null;
  return { scheduled, autoAdvanceAt };
}

/** 曲谱延音按选中轨道计算，手动空格叠加而不关闭模式；回放只使用已保存踏板事件。 */
export function resolveEffectiveSustain(params: {
  readonly config: AssistConfig;
  readonly manualPedal: boolean;
  readonly scorePedal: boolean;
  readonly scoreLoaded: boolean;
  readonly replayActive: boolean;
}): boolean {
  const effectiveScorePedal = params.scoreLoaded && !params.replayActive && params.scorePedal;
  return computeEffectiveSustain({
    manualPedal: params.manualPedal,
    mode: params.config.sustainMode,
    scorePedal: effectiveScorePedal,
  });
}

export function getAssistIndicators(params: {
  readonly config: AssistConfig;
  readonly manualPedal: boolean;
  readonly scorePedal: boolean;
  readonly scoreLoaded: boolean;
  readonly replayActive: boolean;
}): AssistIndicators {
  return {
    manualPedal: params.manualPedal,
    autoTranspose: params.config.autoTranspose,
    sustainModeActive: params.config.sustainMode !== SustainMode.Off,
    autoBlackKey: params.config.autoBlackKey,
    autoOutOfScope: params.config.autoOutOfScope,
    effectiveSustain: resolveEffectiveSustain(params),
  };
}
