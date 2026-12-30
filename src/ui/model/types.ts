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
  LibraryPlaceholder = "libraryPlaceholder",
  RecordPlaceholder = "recordPlaceholder",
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
