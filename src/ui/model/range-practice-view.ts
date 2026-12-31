import {
  FIRST_BAR, RANGE_EMPTY_NOTICE, convergeRangePractice, getMeasureBarCount, getRangeTargetGroups,
} from "../../app/index.ts";
import type { MeasureTimeline, ScoreTargetGroup } from "../../app/index.ts";
import { DEFAULT_TIME_SIGNATURE } from "../../parsers/index.ts";
import type { TimeSignaturePoint } from "../../parsers/index.ts";
import type { RangePracticeDraft, RangePracticeRangeView } from "./types.ts";

// 区间练习展示模型：复用 app 的拍号时间线与范围收敛纯函数，不复制第二套小节或收敛算法。

export const DEFAULT_RANGE_END_BAR = 4;
/** 下拉菜单限高：7 个选项 × 32 + 上下各 4 内边距，保证长小节列表不越出窗口底部。 */
export const RANGE_SELECT_MENU_MAX_HEIGHT = 232;

const DEFAULT_BAR_LABEL_PREFIX = "第 ";
const DEFAULT_BAR_LABEL_SUFFIX = " 小节";

export interface BuildInitialRangeDraftParams {
  readonly maxBar: number;
  readonly initialStartBar?: number;
  readonly initialEndBar?: number;
}

export interface InitialRangeDraftResult {
  readonly draft: RangePracticeDraft;
  readonly clampNotice: string | null;
}

export interface BuildRangePracticeRangeViewParams {
  readonly draft: RangePracticeDraft;
  readonly groups: readonly ScoreTargetGroup[];
  readonly timeline: MeasureTimeline;
  /** 最近一次用户选择触发收敛时的说明（draft 已收敛，重算时需保留这次说明）。 */
  readonly clampNotice: string | null;
}

export interface BuildRangeScopeNoteParams {
  readonly maxBar: number;
  readonly scoreName?: string | null;
  readonly timeSignatureText?: string;
}

/** 可选小节上限：按最后一个目标组开始时间所属小节计算，长音跨边界不额外加空小节。 */
export function getRangeMaxBar(
  groups: readonly ScoreTargetGroup[],
  timeline: MeasureTimeline,
): number {
  return getMeasureBarCount(groups, timeline.tempoMap, timeline.timeSignatureMap);
}

/** 起始与结束下拉框选项：只列第 1 到 maxBar 小节。 */
export function buildRangeBarOptions(maxBar: number): readonly { value: string; label: string }[] {
  const safeMax = Math.max(FIRST_BAR, Math.floor(maxBar));
  const options: { value: string; label: string }[] = [];
  for (let bar = FIRST_BAR; bar <= safeMax; bar += 1) {
    options.push({ value: String(bar), label: `${DEFAULT_BAR_LABEL_PREFIX}${bar}${DEFAULT_BAR_LABEL_SUFFIX}` });
  }
  return options;
}

/** 初始草稿默认第 1 到 min(4, maxBar) 小节，越界或反向输入先收敛到合法值。 */
export function buildInitialRangeDraft(params: BuildInitialRangeDraftParams): InitialRangeDraftResult {
  const maxBar = Math.max(FIRST_BAR, Math.floor(params.maxBar));
  const defaultEnd = Math.min(maxBar, DEFAULT_RANGE_END_BAR);
  const result = convergeRangePractice({
    requestedStartBar: params.initialStartBar ?? FIRST_BAR,
    requestedEndBar: params.initialEndBar ?? defaultEnd,
    maxBar,
  });
  return {
    draft: { startBar: result.startBar, endBar: result.endBar },
    clampNotice: result.notice,
  };
}

/** 用户选择起止后的收敛结果：下拉框值与提示同步更新。 */
export function applyRequestedRangeDraft(
  requestedStartBar: number,
  requestedEndBar: number,
  maxBar: number,
): InitialRangeDraftResult {
  const result = convergeRangePractice({ requestedStartBar, requestedEndBar, maxBar });
  return {
    draft: { startBar: result.startBar, endBar: result.endBar },
    clampNotice: result.notice,
  };
}

/** 汇总面板当前展示状态：合法起止、区间内目标组数量、是否可开始、收敛说明与空区间提示。 */
export function buildRangePracticeRangeView(params: BuildRangePracticeRangeViewParams): RangePracticeRangeView {
  const maxBar = getRangeMaxBar(params.groups, params.timeline);
  const converged = convergeRangePractice({
    requestedStartBar: params.draft.startBar,
    requestedEndBar: params.draft.endBar,
    maxBar,
  });
  const bounds = { startBar: converged.startBar, endBar: converged.endBar };
  const targetCount = getRangeTargetGroups(params.groups, bounds, params.timeline).length;
  const canStart = converged.valid && targetCount > 0;
  return {
    startBar: bounds.startBar,
    endBar: bounds.endBar,
    maxBar,
    targetCount,
    canStart,
    clampNotice: params.clampNotice ?? converged.notice,
    emptyNotice: canStart ? null : RANGE_EMPTY_NOTICE,
  };
}

/** 循环说明：与设计 panel-range.js 的 RangeLoopNote 完全一致。 */
export function buildRangeLoopNote(bounds: RangePracticeDraft): string {
  return `循环：弹完第 ${bounds.endBar} 小节最后一组后自动回到第 ${bounds.startBar} 小节，轮与轮之间不倒计时。`;
}

/** 取曲谱初始拍号文案（如 3/4 拍），未声明时回退 4/4。 */
export function resolveInitialTimeSignatureText(points: readonly TimeSignaturePoint[]): string {
  const valid = points
    .filter((point) => point.numerator > 0 && point.denominator > 0)
    .sort((a, b) => a.time - b.time);
  const first = valid[0] ?? DEFAULT_TIME_SIGNATURE;
  return `${first.numerator}/${first.denominator} 拍`;
}

/** 范围说明：标明曲谱、拍号与实际可选小节上限。 */
export function buildRangeScopeNote(params: BuildRangeScopeNoteParams): string {
  const sigText = params.timeSignatureText ?? "";
  const prefix = params.scoreName !== undefined && params.scoreName !== null && params.scoreName !== ""
    ? `曲谱：${params.scoreName} · ${sigText}`
    : `曲谱：${sigText}`;
  return `${prefix} · 共 ${params.maxBar} 小节；超出范围的选项不可选。`;
}
