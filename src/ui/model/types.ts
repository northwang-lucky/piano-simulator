import type { Hand, HandAssignment, SustainMode } from "../../core/index.ts";
import type { UnifiedScore } from "../../parsers/index.ts";

// 主界面弹窗种类；ModalKind.None 表示没有弹窗。
export enum ModalKind {
  None = "none",
  Import = "import",
  TrackSelect = "trackSelect",
  SplitPoint = "splitPoint",
  RemoveScore = "removeScore",
  ParseError = "parseError",
  Assist = "assist",
  Mapping = "mapping",
  Library = "library",
  RangePractice = "rangePractice",
}

/** 区间练习起止小节草稿（1 起始的小节号）。 */
export interface RangePracticeDraft {
  readonly startBar: number;
  readonly endBar: number;
}

/** 进行中的区间练习配置：起止小节、从 1 开始的轮次与「刚回到起点」提示标记。 */
export interface RangePracticeConfigState {
  readonly startBar: number;
  readonly endBar: number;
  readonly round: number;
  readonly loopFeedback: boolean;
}

/** 区间练习合法范围展示状态：下拉框始终展示收敛后的合法值，只用普通或琥珀说明，不用错误描边。 */
export interface RangePracticeRangeView {
  readonly startBar: number;
  readonly endBar: number;
  readonly maxBar: number;
  readonly targetCount: number;
  readonly canStart: boolean;
  readonly clampNotice: string | null;
  readonly emptyNotice: string | null;
}

export type HintTone = "info" | "warn" | "record";

export interface ScreenHintCard {
  readonly title: string;
  readonly lines: readonly string[];
  readonly tone: HintTone;
}

export interface AssistSettingsState {
  readonly transpose: boolean;
  readonly sustainMode: SustainMode;
  readonly autoBlack: boolean;
  readonly autoReplace: boolean;
  readonly autoKeyVelocity: boolean;
}

// 单个琴键的视觉状态：与设计的 keyStates 一一对应。
export type KeyVisualState = "down" | "target" | "correct" | "wrong" | "auto";

export interface LoadedScoreSessionData {
  readonly score: UnifiedScore;
  readonly displayName: string;
  readonly sourceMeta: string;
  readonly splitMidi: number;
}

export interface PendingScoreData {
  readonly score: UnifiedScore;
  readonly displayName: string;
  readonly fileName: string;
  readonly sourceMeta: string;
}

export interface TrackDraftItem {
  readonly id: string;
  readonly name: string;
  readonly selected: boolean;
  readonly assignment: HandAssignment;
  readonly disabled: boolean;
  readonly noteCount: number;
  readonly minPitch: number | null;
  readonly maxPitch: number | null;
}

export interface ImportSelectionFile {
  readonly fileName: string;
  readonly data: ArrayBuffer | string;
  readonly sourceMeta?: string;
  readonly displayName?: string;
}

export interface MappingCaptureTarget {
  readonly hand: Hand;
  /** 目标钢琴音高：窗口槽位对应有效音高，自定义槽位对应绝对音高 */
  readonly pitch: number;
  readonly label: string;
}
