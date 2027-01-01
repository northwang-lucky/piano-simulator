import { describe, expect, it } from "vitest";
import { FollowMode, ScoreTransportStatus, buildTargetGroups } from "../../src/app/index.ts";
import type { ScoreSessionState, ScoreTargetGroup } from "../../src/app/index.ts";
import { Hand } from "../../src/core/index.ts";
import { ScoreFormat, emptyScore } from "../../src/parsers/index.ts";
import { buildScoreSummary } from "../../src/ui/model/score-summary.ts";
import type { BuildScoreSummaryParams } from "../../src/ui/model/score-summary.ts";
import type { LoadedScoreSessionData, ScreenHintCard } from "../../src/ui/model/types.ts";

const groups: readonly ScoreTargetGroup[] = buildTargetGroups([
  { id: 1, pitch: 67, hand: Hand.Right, start: 0, end: 0.5, velocity: 80 },
  { id: 2, pitch: 48, hand: Hand.Left, start: 0.5, end: 1, velocity: 90 },
]);

const loadedScore: LoadedScoreSessionData = {
  score: { ...emptyScore(ScoreFormat.Midi), tempoMap: [{ time: 0, bpm: 120 }] },
  displayName: "测试曲谱",
  sourceMeta: "内置示例",
  splitMidi: 60,
};

const externalCard: ScreenHintCard = {
  title: "窗口失去焦点",
  lines: ["已释放全部按键和手动踏板"],
  tone: "info",
};

function params(overrides: Partial<BuildScoreSummaryParams> = {}): BuildScoreSummaryParams {
  return {
    loadedScore,
    groups,
    session: { status: ScoreTransportStatus.Stopped, mode: FollowMode.Free, position: 0, targetIndex: 0, targetCount: groups.length },
    wrongCard: null,
    externalCard: null,
    countdownActive: false,
    ...overrides,
  };
}

function session(status: ScoreTransportStatus, mode: FollowMode): ScoreSessionState {
  return { status, mode, position: 0, targetIndex: 0, targetCount: groups.length };
}

describe("舞台提示卡优先级与模式规则", () => {
  it("Auto、Range、Wait 演奏中都不显示模式提示卡，保留信息行与目标行", () => {
    for (const mode of [FollowMode.Auto, FollowMode.Range, FollowMode.Wait]) {
      const summary = buildScoreSummary(params({
        session: session(ScoreTransportStatus.Playing, mode),
        rangeConfig: mode === FollowMode.Range ? { startBar: 1, endBar: 2, round: 1, loopFeedback: false } : null,
      }));
      expect(summary.hintCard).toBeNull();
      expect(summary.infoLine).toContain("测试曲谱");
      expect(summary.targetLine).not.toBeNull();
    }
    expect(buildScoreSummary(params({ session: session(ScoreTransportStatus.Playing, FollowMode.Auto) })).targetLine)
      .toBe("目标 G4 · 由系统自动演奏");
    expect(buildScoreSummary(params({ session: session(ScoreTransportStatus.Playing, FollowMode.Wait) })).targetLine)
      .toBe("目标 G4 · 第 1 组");
    expect(buildScoreSummary(params({
      session: session(ScoreTransportStatus.Playing, FollowMode.Range),
      rangeConfig: { startBar: 1, endBar: 2, round: 2, loopFeedback: false },
    })).roundLine).toBe("区间练习 · 第 2 轮");
  });

  it("Range 停止待播不显示区间说明卡，通用暂停与载入卡保留", () => {
    expect(buildScoreSummary(params({ session: session(ScoreTransportStatus.Stopped, FollowMode.Range) })).hintCard)
      .toBeNull();
    expect(buildScoreSummary(params({ session: session(ScoreTransportStatus.Stopped, FollowMode.Free) })).hintCard?.title)
      .toBe("曲谱已载入");
    expect(buildScoreSummary(params({ session: session(ScoreTransportStatus.Paused, FollowMode.Auto) })).hintCard?.title)
      .toBe("已暂停");
  });

  it("按错卡与外部互斥卡优先于模式卡和倒计时，倒计时时普通卡为 null", () => {
    const playing = session(ScoreTransportStatus.Playing, FollowMode.Wait);
    expect(buildScoreSummary(params({
      session: playing,
      wrongCard: { title: "按错了 C4", lines: ["按错不前进"] },
      externalCard,
    })).hintCard).toMatchObject({ title: "按错了 C4", tone: "warn" });
    expect(buildScoreSummary(params({ session: playing, externalCard })).hintCard).toEqual(externalCard);
    expect(buildScoreSummary(params({ session: session(ScoreTransportStatus.Paused, FollowMode.Free), countdownActive: true })).hintCard)
      .toBeNull();
    expect(buildScoreSummary(params({
      session: session(ScoreTransportStatus.Paused, FollowMode.Free),
      countdownActive: true,
      externalCard,
    })).hintCard).toEqual(externalCard);
  });
});
