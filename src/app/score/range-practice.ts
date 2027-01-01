import { FollowMode } from "../state/state.ts";
import { createMeasureTimeline, FIRST_BAR, type MeasureTimeline } from "./measure.ts";
import { commitScoreAdvance, ScoreTransportStatus } from "./score-session.ts";
import type {
  ScoreInputResult,
  ScoreSessionState,
  ScoreTargetGroup,
} from "./score-session.ts";

// 区间练习：范围收敛、按目标组开始时间筛小节与末组循环，不触发倒计时也不停止会话。

export interface RangePracticeBounds {
  readonly startBar: number;
  readonly endBar: number;
}

export interface RangeConvergenceParams {
  readonly requestedStartBar: number;
  readonly requestedEndBar: number;
  /** 可选小节上限，来自最后一个目标组的 start 所属小节 */
  readonly maxBar: number;
}

export interface RangeConvergenceResult {
  readonly valid: boolean;
  readonly startBar: number;
  readonly endBar: number;
  readonly maxBar: number;
  readonly adjusted: boolean;
  readonly notice: string | null;
}

export interface RangeLoopResult {
  readonly session: ScoreSessionState;
  readonly round: number;
  readonly sessionId: number;
  readonly looped: boolean;
}

const RANGE_ADJUST_NOTICE_PREFIX = "已自动调整结束小节为第";
const RANGE_ADJUST_NOTICE_SUFFIX = "小节";
const RANGE_EMPTY_NOTICE = "所选区间没有目标组，请调整范围";

function clampBar(value: number, maxBar: number): number {
  if (!Number.isFinite(value)) {
    return FIRST_BAR;
  }
  return Math.min(maxBar, Math.max(FIRST_BAR, Math.floor(value)));
}

/** 非法或越界输入收敛到合法范围；起始大于结束时顺延结束小节并给出固定说明。 */
export function convergeRangePractice(params: RangeConvergenceParams): RangeConvergenceResult {
  const maxBar = Math.max(FIRST_BAR, Math.floor(params.maxBar));
  const startBar = clampBar(params.requestedStartBar, maxBar);
  let endBar = clampBar(params.requestedEndBar, maxBar);
  let adjusted = false;
  let notice: string | null = null;
  if (startBar > endBar) {
    endBar = startBar;
    adjusted = true;
    notice = `${RANGE_ADJUST_NOTICE_PREFIX} ${endBar} ${RANGE_ADJUST_NOTICE_SUFFIX}`;
  }
  return { valid: params.maxBar >= FIRST_BAR, startBar, endBar, maxBar, adjusted, notice };
}

/** 区间内目标组按 start 所属小节筛选；开始等于小节边界时归新小节，保留原音符时值。 */
export function getRangeTargetGroups(
  groups: readonly ScoreTargetGroup[],
  bounds: RangePracticeBounds,
  timeline: MeasureTimeline,
): ScoreTargetGroup[] {
  const measure = createMeasureTimeline(timeline);
  return groups.filter((group) => {
    const bar = measure.barAt(group.start);
    return bar >= bounds.startBar && bar <= bounds.endBar;
  });
}

export function getRangeStartPosition(rangeGroups: readonly ScoreTargetGroup[]): number {
  return rangeGroups[0]?.start ?? 0;
}

/** 区间练习停止态会话：目标定位区间首组，位置为首组起点。 */
export function createRangePracticeSession(
  rangeGroups: readonly ScoreTargetGroup[],
): ScoreSessionState {
  return {
    status: ScoreTransportStatus.Stopped,
    mode: FollowMode.Range,
    position: getRangeStartPosition(rangeGroups),
    targetIndex: 0,
    targetCount: rangeGroups.length,
  };
}

/** 末组完成后直接回到起点并增加轮次，保持 Playing 与新的会话编号，不触发倒计时。 */
export function loopRangePractice(params: {
  readonly session: ScoreSessionState;
  readonly rangeGroups: readonly ScoreTargetGroup[];
  readonly round: number;
  readonly sessionId: number;
}): RangeLoopResult {
  const { session, rangeGroups, round, sessionId } = params;
  if (rangeGroups.length === 0) {
    return { session, round, sessionId, looped: false };
  }
  return {
    session: {
      ...session,
      status: ScoreTransportStatus.Playing,
      mode: FollowMode.Range,
      targetIndex: 0,
      position: getRangeStartPosition(rangeGroups),
    },
    round: round + 1,
    sessionId: sessionId + 1,
    looped: true,
  };
}

/** 区间末组完成只循环不停止；其余情况按普通等待判定推进。 */
export function commitRangePracticeAdvance(params: {
  readonly session: ScoreSessionState;
  readonly rangeGroups: readonly ScoreTargetGroup[];
  readonly result: ScoreInputResult;
  readonly round: number;
  readonly sessionId: number;
}): RangeLoopResult {
  const { session, rangeGroups, result, round, sessionId } = params;
  if (result.advanced && session.mode === FollowMode.Range && result.finished) {
    return loopRangePractice({ session, rangeGroups, round, sessionId });
  }
  return {
    session: commitScoreAdvance(session, rangeGroups, result),
    round,
    sessionId,
    looped: false,
  };
}

export { RANGE_EMPTY_NOTICE, FIRST_BAR };
