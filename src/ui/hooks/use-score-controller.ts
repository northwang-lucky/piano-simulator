import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import type { MutableRefObject } from "react";
import { midiToNoteName } from "../../core/index.ts";
import {
  AppActionType, AppPhase, FollowMode, ScoreCountdownSource, ScoreTransportStatus, advanceScoreClock, applyScoreInput,
  convergeRangePractice, createInitialAppState, createRangePracticeSession, createScoreSession, getActionAvailability,
  getCurrentTargetGroup, getMeasureBarCount, getRangeTargetGroups, isWaitDrivenMode, pauseScoreSession, reduceAppState,
  stopScoreSession, usesScoreClock,
} from "../../app/index.ts";
import type {
  AppAction, AppState, MeasureTimeline, ScoreInputOptions, ScoreInputResult, ScoreSessionState, ScoreTargetGroup,
} from "../../app/index.ts";
import type { ScoreParseError, UnifiedScore } from "../../parsers/index.ts";
import { buildScoreGroups, buildTimedScoreNotes } from "../model/score-view.ts";
import { buildScoreSummary } from "../model/score-summary.ts";
import type { ScoreSummaryView } from "../model/score-summary.ts";
import { advanceWaitSession, switchSessionMode } from "../model/score-transitions.ts";
import { ModalKind } from "../model/types.ts";
import type {
  ImportSelectionFile, LoadedScoreSessionData, RangePracticeConfigState, RangePracticeDraft, ScreenHintCard, TrackDraftItem,
} from "../model/types.ts";
import type { FallingNoteItem, ScreenCanvasFrame } from "../components/ScoreScreen.tsx";
import { useScoreModals } from "./use-score-modals.ts";
import type { CommitLoadedScoreInput, SplitOrigin } from "./use-score-modals.ts";
import { useScoreCountdown } from "./use-score-countdown.ts";

export type { SplitOrigin } from "./use-score-modals.ts";

const LOOKAHEAD_HEIGHT_RATIO = 115;
const CLOCK_SYNC_INTERVAL_MS = 80;
const WRONG_CARD_DURATION_MS = 1600;
const WRONG_KEY_DURATION_MS = 520;
const HINT_CARD_BASE_Y = 64;
const NOTE_TIME_EPSILON = 1e-4;

export interface ScoreControllerParams {
  readonly audioCurrentTime: () => number;
  readonly screenHeight: number;
  readonly onClearLiveForSessionChange?: () => void;
  readonly getInputOptions?: () => ScoreInputOptions;
  readonly isAutoNoteTarget?: (noteId: number) => boolean;
}

export interface ScoreController {
  readonly appState: AppState;
  readonly modal: ModalKind;
  readonly loadedScore: LoadedScoreSessionData | null;
  readonly pendingScore: {
    readonly score: UnifiedScore;
    readonly displayName: string;
    readonly fileName: string;
    readonly sourceMeta: string;
  } | null;
  readonly trackDraft: readonly TrackDraftItem[];
  readonly importSplitMidi: number;
  readonly effectiveSplitMidi: number;
  readonly splitOrigin: SplitOrigin;
  readonly session: ScoreSessionState;
  /** 全部曲谱目标组：供区间设置面板、总时长与完整进度使用。 */
  readonly groups: readonly ScoreTargetGroup[];
  /** 当前会话目标组：区间练习为 rangeGroups，其余模式为 groups。 */
  readonly activeGroups: readonly ScoreTargetGroup[];
  readonly rangeGroups: readonly ScoreTargetGroup[];
  readonly rangeConfig: RangePracticeConfigState | null;
  readonly countdownDigit: number | null;
  readonly countdownHint: string | null;
  readonly parseFailure: { readonly fileName: string; readonly error: ScoreParseError } | null;
  readonly wrongPitches: ReadonlyMap<number, number>;
  readonly heldTargetPitches: ReadonlySet<number>;
  readonly timedNotes: ReturnType<typeof buildTimedScoreNotes>;
  readonly frameRef: MutableRefObject<ScreenCanvasFrame>;
  readonly summary: ScoreSummaryView;
  readonly externalCard: ScreenHintCard | null;
  readonly setExternalCard: (card: ScreenHintCard | null) => void;
  readonly openModal: (kind: ModalKind) => void;
  readonly closeModal: () => void;
  readonly importSource: (source: ImportSelectionFile) => void;
  readonly toggleTrack: (trackId: string) => void;
  readonly assignTrack: (trackId: string, assignment: UnifiedScore["tracks"][number]["assignment"]) => void;
  readonly confirmTrackSelect: () => void;
  readonly openSplitFromMain: () => void;
  readonly openSplitFromTrackPanel: () => void;
  readonly confirmSplitPoint: (splitMidi: number) => void;
  readonly cancelSplitPoint: () => void;
  readonly startOrResumeScore: () => void;
  readonly pauseScore: () => void;
  readonly restartScore: () => void;
  readonly cancelCountdown: () => void;
  readonly confirmRangePractice: (bounds: RangePracticeDraft) => void;
  readonly setFollowMode: (mode: FollowMode) => void;
  readonly requestRemoveScore: () => void;
  readonly cancelRemoveScore: () => void;
  readonly confirmRemoveScore: () => void;
  readonly handleStruckPitch: (pitch: number) => void;
  readonly handleReleasedPitch: (pitch: number) => void;
  readonly clearWrongFeedback: () => void;
  readonly dispatch: (action: AppAction) => AppState;
  readonly sessionRunId: number;
  readonly getSessionNow: () => ScoreSessionState;
  readonly advanceAutoGroup: () => void;
}
export function useScoreController(params: ScoreControllerParams): ScoreController {
  const paramsRef = useRef(params);
  paramsRef.current = params;

  const [appState, dispatch] = useReducer(reduceAppState, undefined, createInitialAppState);
  const appStateRef = useRef<AppState>(appState);
  appStateRef.current = appState;

  // 同步镜像 reducer 结果，保证同一事件内连续 dispatch 读到最新 scoreSessionId/phase，不拿到过期 ref。
  const dispatchApp = useCallback((action: AppAction): AppState => {
    const next = reduceAppState(appStateRef.current, action);
    appStateRef.current = next;
    dispatch(action);
    return next;
  }, []);

  const [loadedScore, setLoadedScore] = useState<LoadedScoreSessionData | null>(null);
  const loadedScoreRef = useRef<LoadedScoreSessionData | null>(loadedScore);
  loadedScoreRef.current = loadedScore;

  const [session, setSession] = useState<ScoreSessionState>(() => createScoreSession([], FollowMode.Free));
  const sessionRef = useRef<ScoreSessionState>(session);
  const [sessionRunId, setSessionRunId] = useState(0);
  const getSessionNow = useCallback((): ScoreSessionState => sessionRef.current, []);
  const bumpSessionRun = useCallback((): void => setSessionRunId((value) => value + 1), []);
  const updateSession = useCallback((next: ScoreSessionState): void => {
    sessionRef.current = next;
    setSession(next);
  }, []);

  const [rangeGroups, setRangeGroups] = useState<readonly ScoreTargetGroup[]>([]);
  const rangeGroupsRef = useRef<readonly ScoreTargetGroup[]>(rangeGroups);
  const [rangeConfig, setRangeConfig] = useState<RangePracticeConfigState | null>(null);
  const rangeConfigRef = useRef<RangePracticeConfigState | null>(rangeConfig);
  const setRangeGroupsBoth = useCallback((next: readonly ScoreTargetGroup[]): void => {
    rangeGroupsRef.current = next;
    setRangeGroups(next);
  }, []);
  const setRangeConfigBoth = useCallback((next: RangePracticeConfigState | null): void => {
    rangeConfigRef.current = next;
    setRangeConfig(next);
  }, []);

  const [wrongPitches, setWrongPitches] = useState<ReadonlyMap<number, number>>(new Map());
  const wrongPitchesRef = useRef(wrongPitches);
  wrongPitchesRef.current = wrongPitches;
  const [wrongCard, setWrongCard] = useState<{ title: string; lines: readonly string[] } | null>(null);
  const [heldTargetPitches, setHeldTargetPitches] = useState<ReadonlySet<number>>(new Set());
  const heldTargetRef = useRef<Set<number>>(new Set());
  const wrongTimerRef = useRef<number | null>(null);
  const [externalCard, setExternalCard] = useState<ScreenHintCard | null>(null);
  const hintCardForFrameRef = useRef<ScreenHintCard | null>(null);

  const timedNotes = useMemo(
    () => (loadedScore === null ? [] : buildTimedScoreNotes(loadedScore.score, loadedScore.splitMidi)),
    [loadedScore],
  );
  const groups = useMemo(() => buildScoreGroups(timedNotes), [timedNotes]);
  const groupsRef = useRef(groups);
  groupsRef.current = groups;
  const timedNotesRef = useRef(timedNotes);
  timedNotesRef.current = timedNotes;

  const getActiveGroupsNow = useCallback((): readonly ScoreTargetGroup[] => (
    sessionRef.current.mode === FollowMode.Range ? rangeGroupsRef.current : groupsRef.current
  ), []);
  const activeGroups = useMemo(
    () => (session.mode === FollowMode.Range ? rangeGroups : groups),
    [session.mode, rangeGroups, groups],
  );

  const clearWrongFeedback = useCallback((): void => {
    if (wrongTimerRef.current !== null) {
      window.clearTimeout(wrongTimerRef.current);
      wrongTimerRef.current = null;
    }
    setWrongPitches(new Map());
    setWrongCard(null);
  }, []);

  const clearTransient = useCallback((): void => {
    heldTargetRef.current = new Set();
    setHeldTargetPitches(new Set());
    clearWrongFeedback();
  }, [clearWrongFeedback]);

  const scheduleWrongClear = useCallback((pitch: number): void => {
    setWrongPitches((prev) => new Map(prev).set(pitch, performance.now() + WRONG_KEY_DURATION_MS));
    window.setTimeout(() => {
      setWrongPitches((prev) => {
        const next = new Map(prev);
        const expiry = next.get(pitch);
        if (expiry !== undefined && expiry <= performance.now()) {
          next.delete(pitch);
        }
        return next;
      });
    }, WRONG_KEY_DURATION_MS + 30);
    if (wrongTimerRef.current !== null) {
      window.clearTimeout(wrongTimerRef.current);
    }
    wrongTimerRef.current = window.setTimeout(() => setWrongCard(null), WRONG_CARD_DURATION_MS);
  }, []);

  // 曲谱只载入不播放：进入 IdleWithScore、位置 0、目标第 1 组；清空旧区间，原 Range 模式回到 Free。
  const commitLoadedScore = useCallback((input: CommitLoadedScoreInput): void => {
    const { score, displayName, sourceMeta, splitMidi } = input;
    const nextLoaded: LoadedScoreSessionData = { score, displayName, sourceMeta, splitMidi };
    const nextTimed = buildTimedScoreNotes(score, splitMidi);
    const nextGroups = buildScoreGroups(nextTimed);
    const st = appStateRef.current;
    const nextMode = st.followMode === FollowMode.Range ? FollowMode.Free : st.followMode;

    loadedScoreRef.current = nextLoaded;
    setLoadedScore(nextLoaded);
    groupsRef.current = nextGroups;
    timedNotesRef.current = nextTimed;
    setRangeGroupsBoth([]);
    setRangeConfigBoth(null);
    setExternalCard(null);
    clearTransient();
    paramsRef.current.onClearLiveForSessionChange?.();

    if (st.followMode === FollowMode.Range) {
      dispatchApp({ type: AppActionType.SetFollowMode, mode: FollowMode.Free });
    }
    dispatchApp({ type: AppActionType.LoadScore });
    updateSession(createScoreSession(nextGroups, nextMode));
    bumpSessionRun();
  }, [bumpSessionRun, clearTransient, dispatchApp, setRangeConfigBoth, setRangeGroupsBoth, updateSession]);

  const splitLoadedScore = useCallback((splitMidi: number): void => {
    const ls = loadedScoreRef.current;
    if (ls === null) {
      return;
    }
    const next = { ...ls, splitMidi };
    loadedScoreRef.current = next;
    setLoadedScore(next);
  }, []);

  const cleanupForRemoveScore = useCallback((nextMode: FollowMode): void => {
    paramsRef.current.onClearLiveForSessionChange?.();
    loadedScoreRef.current = null;
    setLoadedScore(null);
    groupsRef.current = [];
    timedNotesRef.current = [];
    setRangeGroupsBoth([]);
    setRangeConfigBoth(null);
    setExternalCard(null);
    clearTransient();
    updateSession(createScoreSession([], nextMode));
    bumpSessionRun();
  }, [bumpSessionRun, clearTransient, setRangeConfigBoth, setRangeGroupsBoth, updateSession]);
  const modals = useScoreModals({
    appStateRef, dispatchApp, commitLoadedScore, splitLoadedScore, cleanupForRemoveScore,
  });

  const {
    countdownDigit, countdownHint, beginCountdown, cancelCountdown,
  } = useScoreCountdown({
    phase: appState.phase,
    appStateRef,
    sessionRef,
    getActiveGroups: getActiveGroupsNow,
    rangeConfigRef,
    dispatchApp,
    applySession: updateSession,
    applyRangeConfig: setRangeConfigBoth,
    onSessionRunChanged: bumpSessionRun,
    onClearTransient: clearTransient,
  });

  const startOrResumeScore = useCallback((): void => {
    const st = appStateRef.current;
    if (!st.scoreLoaded || loadedScoreRef.current === null || st.phase === AppPhase.ScoreCountdown) {
      return;
    }
    if (!getActionAvailability(st, AppActionType.StartScore)[1]) {
      return;
    }
    const cur = sessionRef.current;
    if (cur.status === ScoreTransportStatus.Playing) {
      return;
    }
    const source = cur.status === ScoreTransportStatus.Paused || st.phase === AppPhase.ScorePaused
      ? ScoreCountdownSource.Resume
      : ScoreCountdownSource.Play;
    beginCountdown(source);
  }, [beginCountdown]);

  const pauseScore = useCallback((): void => {
    const st = appStateRef.current;
    if (st.phase === AppPhase.ScoreCountdown || st.countdownRequest !== null) {
      cancelCountdown();
      return;
    }
    const cur = sessionRef.current;
    if (cur.status !== ScoreTransportStatus.Playing) {
      return;
    }
    updateSession(pauseScoreSession(cur));
    dispatchApp({ type: AppActionType.PauseScore });
    bumpSessionRun();
  }, [bumpSessionRun, cancelCountdown, dispatchApp, updateSession]);

  const restartScore = useCallback((): void => {
    const st = appStateRef.current;
    if (!st.scoreLoaded || loadedScoreRef.current === null || st.phase === AppPhase.ScoreCountdown) {
      return;
    }
    if (st.phase !== AppPhase.IdleWithScore && st.phase !== AppPhase.ScorePlaying && st.phase !== AppPhase.ScorePaused) {
      return;
    }
    if (!getActionAvailability(st, AppActionType.StartScore)[1]) {
      return;
    }
    if (st.followMode === FollowMode.Range && rangeConfigRef.current !== null) {
      setRangeConfigBoth({ ...rangeConfigRef.current, round: 1, loopFeedback: false });
    }
    beginCountdown(ScoreCountdownSource.Restart);
  }, [beginCountdown, setRangeConfigBoth]);

  const setFollowMode = useCallback((mode: FollowMode): void => {
    const st = appStateRef.current;
    if (!st.scoreLoaded || st.replayActive || st.recordingActive) {
      return;
    }
    if (mode === FollowMode.Range) {
      modals.openModal(ModalKind.RangePractice);
      return;
    }
    if (mode === st.followMode && st.phase !== AppPhase.ScoreCountdown) {
      return;
    }
    const switched = switchSessionMode({
      session: sessionRef.current, nextMode: mode, appPhase: st.phase, allGroups: groupsRef.current,
    });
    setRangeConfigBoth(switched.rangeConfig);
    if (switched.rangeConfig === null) {
      setRangeGroupsBoth([]);
    }
    clearTransient();
    // SetFollowMode 自身使倒计时请求失效并递增 scoreSessionId，reducer 与 session 同步回到非倒计时态。
    dispatchApp({ type: AppActionType.SetFollowMode, mode });
    updateSession(switched.session);
    bumpSessionRun();
  }, [bumpSessionRun, clearTransient, dispatchApp, modals.openModal, setRangeConfigBoth, setRangeGroupsBoth, updateSession]);

  const confirmRangePractice = useCallback((bounds: RangePracticeDraft): void => {
    const st = appStateRef.current;
    const ls = loadedScoreRef.current;
    if (ls === null || !st.scoreLoaded || st.replayActive || st.recordingActive) {
      return;
    }
    const { tempoMap, timeSignatureMap } = ls.score;
    const maxBar = getMeasureBarCount(groupsRef.current, tempoMap, timeSignatureMap);
    const converged = convergeRangePractice({
      requestedStartBar: bounds.startBar, requestedEndBar: bounds.endBar, maxBar,
    });
    const legalBounds = { startBar: converged.startBar, endBar: converged.endBar };
    const timeline: MeasureTimeline = { tempoMap, timeSignatureMap };
    const nextRangeGroups = getRangeTargetGroups(groupsRef.current, legalBounds, timeline);
    if (nextRangeGroups.length === 0) {
      return;
    }
    const nextConfig: RangePracticeConfigState = {
      startBar: converged.startBar, endBar: converged.endBar, round: 1, loopFeedback: false,
    };

    paramsRef.current.onClearLiveForSessionChange?.();
    clearTransient();
    setExternalCard(null);
    // SetFollowMode 会递增 scoreSessionId；dispatchApp 同步更新镜像后显式读取变更后的 id。
    const modeSt = dispatchApp({ type: AppActionType.SetFollowMode, mode: FollowMode.Range });
    setRangeGroupsBoth(nextRangeGroups);
    setRangeConfigBoth(nextConfig);
    updateSession(createRangePracticeSession(nextRangeGroups));
    bumpSessionRun();
    modals.closeModal();
    beginCountdown(ScoreCountdownSource.Play, modeSt.scoreSessionId);
  }, [beginCountdown, bumpSessionRun, clearTransient, dispatchApp, modals.closeModal, setRangeConfigBoth, setRangeGroupsBoth, updateSession]);

  const handleReleasedPitch = useCallback((pitch: number): void => {
    if (!heldTargetRef.current.has(pitch)) {
      return;
    }
    const next = new Set(heldTargetRef.current);
    next.delete(pitch);
    heldTargetRef.current = next;
    setHeldTargetPitches(next);
  }, []);

  const commitInputAdvance = useCallback((cur: ScoreSessionState, result: ScoreInputResult): void => {
    const outcome = advanceWaitSession({
      session: cur,
      activeGroups: getActiveGroupsNow(),
      result,
      rangeConfig: rangeConfigRef.current,
      scoreSessionId: appStateRef.current.scoreSessionId,
    });
    clearTransient();
    if (outcome.rangeConfig !== rangeConfigRef.current) {
      setRangeConfigBoth(outcome.rangeConfig);
    }
    updateSession(outcome.session);
    if (outcome.looped && outcome.nextScoreSessionId !== null) {
      // 区间末组循环：只递增会话编号并保持 Playing，不 StopScore、不重新倒计时。
      dispatchApp({ type: AppActionType.AdvanceScoreSession, sessionId: outcome.nextScoreSessionId });
      bumpSessionRun();
      return;
    }
    if (outcome.stopSession) {
      dispatchApp({ type: AppActionType.StopScore });
    }
  }, [bumpSessionRun, clearTransient, dispatchApp, getActiveGroupsNow, setRangeConfigBoth, updateSession]);

  const handleStruckPitch = useCallback((pitch: number): void => {
    const st = appStateRef.current;
    const cur = sessionRef.current;
    if (st.phase === AppPhase.ScoreCountdown || cur.status !== ScoreTransportStatus.Playing || !isWaitDrivenMode(cur.mode)) {
      return;
    }
    const options: ScoreInputOptions = paramsRef.current.getInputOptions?.() ?? {};
    if (options.requiredNoteIds !== undefined && options.requiredNoteIds.size === 0) {
      return;
    }
    const nextHeld = new Set(heldTargetRef.current);
    nextHeld.add(pitch);
    heldTargetRef.current = nextHeld;
    setHeldTargetPitches(nextHeld);

    const result = applyScoreInput(cur, getActiveGroupsNow(), [...nextHeld], options);
    if (result.wrongPitch) {
      const modeText = cur.mode === FollowMode.Range ? "区间练习" : "等待模式";
      setWrongCard({
        title: `按错了 ${midiToNoteName(pitch)}`,
        lines: [`非目标音符可正常发声，但${modeText}不会前进`, "请按亮起的琥珀色用户目标键"],
      });
      scheduleWrongClear(pitch);
    }
    if (result.advanced) {
      commitInputAdvance(cur, result);
    }
  }, [commitInputAdvance, scheduleWrongClear]);

  const advanceAutoGroup = useCallback((): void => {
    const st = appStateRef.current;
    const cur = sessionRef.current;
    if (st.phase === AppPhase.ScoreCountdown || cur.status !== ScoreTransportStatus.Playing || !isWaitDrivenMode(cur.mode)) {
      return;
    }
    const result = applyScoreInput(cur, getActiveGroupsNow(), [], {
      requiredNoteIds: new Set(), autoCompletedNoteIds: new Set(),
    });
    if (result.advanced) {
      commitInputAdvance(cur, result);
    }
  }, [commitInputAdvance, getActiveGroupsNow]);

  // 自由与自动演奏走曲谱时钟：传输状态以 session.status 为准。appState.phase 在录制中为 LiveRecording、
  // 保存录音后回 IdleWithScore，不代表曲谱暂停；只需额外排除倒计时与录音回放。
  const lastTickTimeRef = useRef<number | null>(null);
  const lastSyncMsRef = useRef(0);
  useEffect(() => {
    let raf = 0;
    const tick = (nowMs: number): void => {
      const nowAudio = paramsRef.current.audioCurrentTime();
      const last = lastTickTimeRef.current;
      lastTickTimeRef.current = nowAudio;
      const delta = last === null ? 0 : Math.min(0.25, Math.max(0, nowAudio - last));
      const cur = sessionRef.current;
      if (
        cur.status === ScoreTransportStatus.Playing
        && usesScoreClock(cur.mode)
        && appStateRef.current.phase !== AppPhase.ScoreCountdown
        && !appStateRef.current.replayActive
      ) {
        const next = advanceScoreClock(cur, getActiveGroupsNow(), delta);
        if (next.status === ScoreTransportStatus.Stopped) {
          const stopped = stopScoreSession(next);
          sessionRef.current = stopped;
          setSession(stopped);
          dispatchApp({ type: AppActionType.StopScore });
          bumpSessionRun();
        } else {
          sessionRef.current = next;
          if (nowMs - lastSyncMsRef.current >= CLOCK_SYNC_INTERVAL_MS) {
            lastSyncMsRef.current = nowMs;
            setSession(next);
          }
        }
      }
      raf = window.requestAnimationFrame(tick);
    };
    raf = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(raf);
  }, [bumpSessionRun, dispatchApp, getActiveGroupsNow]);

  const summary = useMemo<ScoreSummaryView>(() => buildScoreSummary({
    loadedScore, groups, activeGroups, session, wrongCard, externalCard, heldTargetPitches, rangeConfig,
    countdownActive: appState.phase === AppPhase.ScoreCountdown,
  }), [loadedScore, groups, activeGroups, session, wrongCard, externalCard, heldTargetPitches, rangeConfig, appState.phase]);
  hintCardForFrameRef.current = summary.hintCard;

  const frameRef = useRef<ScreenCanvasFrame>({
    notes: [], position: 0, visibleSeconds: 2.5, hitLineColor: "#F5A623", showNotes: false, hintBottomY: 0,
  });

  useEffect(() => {
    let raf = 0;
    const pushFrame = (): void => {
      const cur = sessionRef.current;
      const active = getActiveGroupsNow();
      const currentGroup = getCurrentTargetGroup(cur, active);
      const refPos = cur.position;
      const screenH = paramsRef.current.screenHeight;
      const visibleSeconds = Math.max(1.9, Math.min(3.6, screenH / LOOKAHEAD_HEIGHT_RATIO));
      const rangeFirst = cur.mode === FollowMode.Range ? active[0] : undefined;
      const rangeLast = cur.mode === FollowMode.Range ? active[active.length - 1] : undefined;
      const notes: FallingNoteItem[] = [];
      for (const note of timedNotesRef.current) {
        if (rangeFirst === undefined || rangeLast === undefined) {
          if (cur.mode === FollowMode.Range) {
            continue;
          }
        } else if (note.start < rangeFirst.start - NOTE_TIME_EPSILON || note.start > rangeLast.start + NOTE_TIME_EPSILON) {
          continue;
        }
        if (note.end < refPos - 0.01 || note.start > refPos + visibleSeconds) {
          continue;
        }
        if (isWaitDrivenMode(cur.mode) && currentGroup !== null && note.start < currentGroup.start - NOTE_TIME_EPSILON) {
          continue;
        }
        let kind: FallingNoteItem["kind"] = "upcoming";
        if (currentGroup !== null && currentGroup.notes.some((target) => target.id === note.id)) {
          if (paramsRef.current.isAutoNoteTarget?.(note.id)) {
            kind = "auto";
          } else {
            kind = heldTargetRef.current.has(note.pitch) ? "hit" : "target";
          }
        }
        notes.push({ id: note.id, pitch: note.pitch, start: note.start, end: note.end, kind });
      }
      const nowPerf = performance.now();
      const wrongActive = [...wrongPitchesRef.current.values()].some((expiry) => expiry > nowPerf);
      const card = hintCardForFrameRef.current;
      frameRef.current = {
        notes,
        position: refPos,
        visibleSeconds,
        hitLineColor: wrongActive ? "#E5484D" : "#F5A623",
        showNotes: loadedScoreRef.current !== null && !appStateRef.current.replayActive,
        hintBottomY: card !== null ? HINT_CARD_BASE_Y + 46 + card.lines.length * 20 : HINT_CARD_BASE_Y - 12,
      };
      raf = window.requestAnimationFrame(pushFrame);
    };
    raf = window.requestAnimationFrame(pushFrame);
    return () => window.cancelAnimationFrame(raf);
  }, [getActiveGroupsNow]);

  return {
    appState, modal: modals.modal, loadedScore,
    pendingScore: modals.pendingScore, trackDraft: modals.trackDraft,
    importSplitMidi: modals.importSplitMidi,
    effectiveSplitMidi: loadedScore?.splitMidi ?? modals.importSplitMidi,
    splitOrigin: modals.splitOrigin,
    session, groups, activeGroups, rangeGroups, rangeConfig, countdownDigit, countdownHint,
    parseFailure: modals.parseFailure, wrongPitches, heldTargetPitches, timedNotes, frameRef, summary,
    externalCard, setExternalCard,
    openModal: modals.openModal, closeModal: modals.closeModal, importSource: modals.importSource,
    toggleTrack: modals.toggleTrack, assignTrack: modals.assignTrack, confirmTrackSelect: modals.confirmTrackSelect,
    openSplitFromMain: modals.openSplitFromMain, openSplitFromTrackPanel: modals.openSplitFromTrackPanel,
    confirmSplitPoint: modals.confirmSplitPoint, cancelSplitPoint: modals.cancelSplitPoint,
    startOrResumeScore, pauseScore, restartScore, cancelCountdown, confirmRangePractice, setFollowMode,
    requestRemoveScore: modals.requestRemoveScore, cancelRemoveScore: modals.cancelRemoveScore,
    confirmRemoveScore: modals.confirmRemoveScore,
    handleStruckPitch, handleReleasedPitch, clearWrongFeedback,
    dispatch: dispatchApp, sessionRunId, getSessionNow, advanceAutoGroup,
  };
}
