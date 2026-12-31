// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  AppActionType, AppPhase, FollowMode, ScoreCountdownSource, ScoreTransportStatus,
  advanceScoreClock, buildTargetGroups, createInitialAppState, createScoreSession, reduceAppState,
} from "../../src/app/index.ts";
import type { AppAction, AppState, ScoreSessionState, ScoreTargetGroup } from "../../src/app/index.ts";
import type { RangePracticeConfigState } from "../../src/ui/model/types.ts";
import { Hand } from "../../src/core/index.ts";
import { useScoreCountdown } from "../../src/ui/hooks/use-score-countdown.ts";
import type { ScoreCountdownController } from "../../src/ui/hooks/use-score-countdown.ts";

const groups: readonly ScoreTargetGroup[] = buildTargetGroups([
  { id: 1, pitch: 60, hand: Hand.Right, start: 0, end: 0.4, velocity: 80 },
  { id: 2, pitch: 64, hand: Hand.Right, start: 1, end: 1.4, velocity: 90 },
]);

interface Harness {
  readonly controller: ScoreCountdownController;
  readonly appStateRef: { current: AppState };
  readonly sessionRef: { current: ScoreSessionState };
  readonly tick: () => void;
  readonly advanceMs: (ms: number) => void;
  readonly unmount: () => void;
}

function createHarness(): Harness {
  let nowMs = 1000;
  vi.spyOn(performance, "now").mockImplementation(() => nowMs);
  let rafCallback: FrameRequestCallback | null = null;
  vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb: FrameRequestCallback) => {
    rafCallback = cb;
    return 1;
  });
  vi.spyOn(window, "cancelAnimationFrame").mockImplementation(() => {
    rafCallback = null;
    return undefined;
  });

  const appStateRef = { current: createInitialAppState() };
  const sessionRef = { current: createScoreSession(groups, FollowMode.Auto) };
  const rangeConfigRef: { current: RangePracticeConfigState | null } = { current: null };
  let rerender: () => void = () => {};

  const deps = {
    phase: appStateRef.current.phase,
    appStateRef,
    sessionRef,
    getActiveGroups: () => groups,
    rangeConfigRef,
    dispatchApp: (action: AppAction): AppState => {
      const next = reduceAppState(appStateRef.current, action);
      appStateRef.current = next;
      rerender();
      return next;
    },
    applySession: (next: ScoreSessionState): void => {
      sessionRef.current = next;
    },
    applyRangeConfig: (next: RangePracticeConfigState | null): void => {
      rangeConfigRef.current = next;
    },
    onSessionRunChanged: (): void => rerender(),
    onClearTransient: (): void => {},
  };

  const container = document.createElement("div");
  document.body.appendChild(container);
  const root = createRoot(container);
  let controller: ScoreCountdownController | null = null;
  deps.phase = appStateRef.current.phase;
  act(() => {
    root.render(createElement(function TestApp() {
      deps.phase = appStateRef.current.phase;
      const result = useScoreCountdown(deps);
      controller = result;
      rerender = () => {
        act(() => { root.render(createElement(TestApp)); });
      };
      return createElement("div", { "data-digit": result.countdownDigit ?? "" });
    }));
  });
  if (controller === null) {
    throw new Error("倒计时 hook 未挂载");
  }
  return {
    get controller() {
      if (controller === null) {
        throw new Error("倒计时 hook 已卸载");
      }
      return controller;
    },
    appStateRef,
    sessionRef,
    tick: () => {
      const cb = rafCallback;
      if (cb !== null) {
        act(() => { cb(nowMs); });
      }
    },
    advanceMs: (ms: number) => { nowMs += ms; },
    unmount: () => {
      act(() => root.unmount());
      container.remove();
    },
  };
}

beforeEach(() => {
  (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("统一倒计时 hook", () => {
  it("正常完成进入 Playing 且位置可继续推进，数字清空", () => {
    const h = createHarness();
    h.appStateRef.current = reduceAppState(h.appStateRef.current, { type: AppActionType.LoadScore });
    expect(h.appStateRef.current.phase).toBe(AppPhase.IdleWithScore);

    act(() => { expect(h.controller.beginCountdown(ScoreCountdownSource.Play)).toBe(true); });
    expect(h.controller.countdownDigit).toBe(3);
    expect(h.appStateRef.current.phase).toBe(AppPhase.ScoreCountdown);
    expect(h.appStateRef.current.scoreSessionActive).toBe(false);
    expect(h.sessionRef.current.status).toBe(ScoreTransportStatus.Stopped);
    const sessionId = h.appStateRef.current.scoreSessionId;

    h.advanceMs(3000);
    h.tick();
    expect(h.controller.countdownDigit).toBeNull();
    expect(h.appStateRef.current.phase).toBe(AppPhase.ScorePlaying);
    expect(h.appStateRef.current.countdownRequest).toBeNull();
    expect(h.appStateRef.current.scoreSessionActive).toBe(true);
    expect(h.appStateRef.current.scoreSessionId).toBe(sessionId + 1);
    expect(h.sessionRef.current.status).toBe(ScoreTransportStatus.Playing);

    h.sessionRef.current = advanceScoreClock(h.sessionRef.current, groups, 0.5);
    expect(h.sessionRef.current.position).toBeCloseTo(0.5);
    h.unmount();
  });

  it("请求失效时清理倒计时状态与数字，不每帧空转残留", () => {
    const h = createHarness();
    h.appStateRef.current = reduceAppState(h.appStateRef.current, { type: AppActionType.LoadScore });
    act(() => { expect(h.controller.beginCountdown(ScoreCountdownSource.Play)).toBe(true); });
    expect(h.controller.countdownDigit).toBe(3);

    // 模拟会话编号已被替换，但 RAF 仍持有旧请求：校验失败后必须清理本请求。
    h.appStateRef.current = {
      ...h.appStateRef.current,
      scoreSessionId: h.appStateRef.current.scoreSessionId + 1,
    };
    h.advanceMs(3000);
    h.tick();
    expect(h.controller.countdownDigit).toBeNull();
    expect(h.appStateRef.current.phase).toBe(AppPhase.IdleWithScore);
    expect(h.appStateRef.current.countdownRequest).toBeNull();
    expect(h.sessionRef.current.status).toBe(ScoreTransportStatus.Stopped);
    h.tick();
    expect(h.appStateRef.current.phase).toBe(AppPhase.IdleWithScore);
    expect(h.controller.countdownDigit).toBeNull();
    h.unmount();
  });
});
