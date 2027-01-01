// PRD 8.5 目标行与区间轮数精确文案：集中在这里格式化，组件与视图模型不各自拼接后缀。
// 连接符「–」为短破折号（U+2013），两侧不留空格；组号 N 与轮次 R 均从 1 开始由调用方传入。

export enum ScoreTargetLineKind {
  Normal = "normal",
  Auto = "auto",
  Range = "range",
  RangeLoop = "rangeLoop",
}

export interface BuildTargetTextParams {
  /** 需要用户手动完成的目标音名（已按曲谱顺序）。 */
  readonly userLabels: readonly string[];
  /** 由辅助功能自动完成的目标音名。 */
  readonly autoLabels: readonly string[];
}

export interface FormatNormalTargetLineParams {
  readonly targetText: string;
  /** 从 1 开始的目标组序号。 */
  readonly groupNumber: number;
}

export interface FormatAutoTargetLineParams {
  readonly targetText: string;
}

export interface FormatRangeTargetLineParams {
  readonly targetText: string;
  /** 已收敛的起始小节（从 1 开始）。 */
  readonly startBar: number;
  /** 已收敛的结束小节（从 1 开始）。 */
  readonly endBar: number;
}

export interface FormatRangeLoopTargetLineParams {
  /** 新一轮第 1 组的目标音名文本。 */
  readonly targetText: string;
}

export interface FormatRangeRoundTextParams {
  /** 从 1 开始的练习轮次。 */
  readonly round: number;
}

export type ScoreTargetLineInput =
  | ({ readonly kind: ScoreTargetLineKind.Normal } & FormatNormalTargetLineParams)
  | ({ readonly kind: ScoreTargetLineKind.Auto } & FormatAutoTargetLineParams)
  | ({ readonly kind: ScoreTargetLineKind.Range } & FormatRangeTargetLineParams)
  | ({ readonly kind: ScoreTargetLineKind.RangeLoop } & FormatRangeLoopTargetLineParams);

const TARGET_LINE_PREFIX = "目标 ";
const SUFFIX_SEPARATOR = " · ";
const AUTO_DONE_SUFFIX = "由系统自动演奏";
const AUTO_TARGET_DONE_LABEL = "由系统完成";
const RANGE_LOOP_SUFFIX = "回到区间起点";
const BAR_CONNECTOR = "–";

/** 去重并保持首次出现顺序，避免同一音名重复展示。 */
function uniqueLabels(labels: readonly string[]): string[] {
  return [...new Set(labels)];
}

/** 生成「目标 」后面的 targetText：辅助功能同时存在用户与自动目标时沿用「用户音名 · 自动音名 由系统完成」。 */
export function buildTargetText(params: BuildTargetTextParams): string {
  const user = uniqueLabels(params.userLabels);
  const auto = uniqueLabels(params.autoLabels);
  if (user.length === 0) {
    return auto.join(" ");
  }
  if (auto.length === 0) {
    return user.join(" ");
  }
  return `${user.join(" ")}${SUFFIX_SEPARATOR}${auto.join(" ")} ${AUTO_TARGET_DONE_LABEL}`;
}

/** 普通自由跟弹与等待模式：目标 {targetText} · 第 {N} 组。 */
export function formatNormalTargetLine(params: FormatNormalTargetLineParams): string {
  return `${TARGET_LINE_PREFIX}${params.targetText}${SUFFIX_SEPARATOR}第 ${params.groupNumber} 组`;
}

/** 自动演奏：目标 {targetText} · 由系统自动演奏（targetText 为全部目标音名空格分隔，不再追加全部由系统完成）。 */
export function formatAutoTargetLine(params: FormatAutoTargetLineParams): string {
  return `${TARGET_LINE_PREFIX}${params.targetText}${SUFFIX_SEPARATOR}${AUTO_DONE_SUFFIX}`;
}

/** 区间练习：目标 {targetText} · 区间第 {X}–{Y} 小节。 */
export function formatRangeTargetLine(params: FormatRangeTargetLineParams): string {
  return `${TARGET_LINE_PREFIX}${params.targetText}${SUFFIX_SEPARATOR}区间第 ${params.startBar}${BAR_CONNECTOR}${params.endBar} 小节`;
}

/** 区间循环回到起点：目标 {targetText} · 回到区间起点（targetText 取新一轮第 1 组目标）。 */
export function formatRangeLoopTargetLine(params: FormatRangeLoopTargetLineParams): string {
  return `${TARGET_LINE_PREFIX}${params.targetText}${SUFFIX_SEPARATOR}${RANGE_LOOP_SUFFIX}`;
}

/** 区间轮数提示：区间练习 · 第 {R} 轮。 */
export function formatRangeRoundText(params: FormatRangeRoundTextParams): string {
  return `区间练习${SUFFIX_SEPARATOR}第 ${params.round} 轮`;
}

/** 统一目标行入口：按展示类型分派到对应精确模板。 */
export function formatScoreTargetLine(input: ScoreTargetLineInput): string {
  switch (input.kind) {
    case ScoreTargetLineKind.Normal:
      return formatNormalTargetLine(input);
    case ScoreTargetLineKind.Auto:
      return formatAutoTargetLine(input);
    case ScoreTargetLineKind.Range:
      return formatRangeTargetLine(input);
    case ScoreTargetLineKind.RangeLoop:
      return formatRangeLoopTargetLine(input);
  }
}
