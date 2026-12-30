import { Hand } from "../constants.ts";
import {
  computeAutoAlignOffset,
  resolvePitchToCode,
  type RuntimeAlignment,
  type SavedMapping,
} from "./mapping.ts";

// 超范围目标的纯分配：另一只手空闲键补位，补位不成则系统自动发声兜底。
// 补位只改变提示和触发键，目标音高始终不变；每个目标编号只出现一次。

export interface TargetNote {
  readonly id: number;
  readonly pitch: number;
  readonly hand: Hand;
  readonly start: number;
  readonly end: number;
  readonly velocity: number;
}

export interface TargetAssignmentParams {
  readonly targets: readonly TargetNote[];
  readonly mapping: SavedMapping;
  readonly alignment: RuntimeAlignment;
  /** 已被自动黑键认领的目标编号，统一去重 */
  readonly claimedNoteIds?: ReadonlySet<number>;
  readonly autoReplaceEnabled: boolean;
}

export interface AssignedKey {
  readonly noteId: number;
  readonly pitch: number;
  readonly hand: Hand;
  readonly code: string;
  readonly compensated: boolean;
}

export type AutoPlayReason = "autoReplace" | "fallback";

export interface AutoPlayNote {
  readonly noteId: number;
  readonly pitch: number;
  readonly start: number;
  readonly end: number;
  readonly velocity: number;
  readonly reason: AutoPlayReason;
}

export interface TargetAssignmentResult {
  readonly userKeys: readonly AssignedKey[];
  readonly autoPlayNotes: readonly AutoPlayNote[];
}

function otherHandOf(hand: Hand): Hand {
  return hand === Hand.Left ? Hand.Right : Hand.Left;
}

export function planTargetAssignment(params: TargetAssignmentParams): TargetAssignmentResult {
  const { targets, mapping, alignment, claimedNoteIds, autoReplaceEnabled } = params;
  const seen = new Set<number>();
  const uniqueTargets = targets.filter((target) => {
    if (claimedNoteIds?.has(target.id) || seen.has(target.id)) {
      return false;
    }
    seen.add(target.id);
    return true;
  });

  const reservedCodes = new Set<string>();
  const ownTargetsByHand: Record<Hand, TargetNote[]> = { [Hand.Left]: [], [Hand.Right]: [] };
  const userKeys: AssignedKey[] = [];
  const outOfScope: TargetNote[] = [];

  for (const target of uniqueTargets) {
    const code = resolvePitchToCode(mapping, target.hand, target.pitch, alignment[target.hand]);
    if (code !== null) {
      reservedCodes.add(code);
      ownTargetsByHand[target.hand].push(target);
      userKeys.push({
        noteId: target.id,
        pitch: target.pitch,
        hand: target.hand,
        code,
        compensated: false,
      });
    } else {
      outOfScope.push(target);
    }
  }

  const autoPlayNotes: AutoPlayNote[] = [];
  for (const target of outOfScope) {
    if (autoReplaceEnabled) {
      autoPlayNotes.push({
        noteId: target.id,
        pitch: target.pitch,
        start: target.start,
        end: target.end,
        velocity: target.velocity,
        reason: "autoReplace",
      });
      continue;
    }
    const otherHand = otherHandOf(target.hand);
    const candidates = [alignment[otherHand], computeAutoAlignOffset([target.pitch], otherHand, mapping)];
    let compensation: AssignedKey | null = null;
    for (const candidate of candidates) {
      const displaced = ownTargetsByHand[otherHand].some(
        (own) => resolvePitchToCode(mapping, otherHand, own.pitch, candidate) === null,
      );
      if (displaced) {
        continue;
      }
      const code = resolvePitchToCode(mapping, otherHand, target.pitch, candidate);
      if (code !== null && !reservedCodes.has(code)) {
        compensation = {
          noteId: target.id,
          pitch: target.pitch,
          hand: otherHand,
          code,
          compensated: true,
        };
        reservedCodes.add(code);
        break;
      }
    }
    if (compensation !== null) {
      userKeys.push(compensation);
    } else {
      autoPlayNotes.push({
        noteId: target.id,
        pitch: target.pitch,
        start: target.start,
        end: target.end,
        velocity: target.velocity,
        reason: "fallback",
      });
    }
  }

  return { userKeys, autoPlayNotes };
}
