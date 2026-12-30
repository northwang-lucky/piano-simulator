import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import type { MutableRefObject } from "react";
import { DEFAULT_SPLIT_MIDI, midiToNoteName } from "../../core/index.ts";
import {
  AppActionType, FollowMode, ScoreTransportStatus, createScoreSession, pauseScoreSession, advanceScoreClock,
  applyScoreInput, commitScoreAdvance, createInitialAppState, getActionAvailability, getCurrentTargetGroup,
  reduceAppState, restartScoreSession, resumeScoreSession, startScoreSession, stopScoreSession,
} from "../../app/index.ts";
import type { AppAction, AppState, ScoreInputOptions, ScoreInputResult, ScoreSessionState, ScoreTargetGroup } from "../../app/index.ts";
import { parseScoreFile } from "../../parsers/index.ts";
import type { ScoreParseError, UnifiedScore } from "../../parsers/index.ts";
import {
  applyDraftToScore, buildScoreGroups, buildTimedScoreNotes, buildTrackDraft,
  playableTrackCount, scoreFormatLabel, scoreTrackUnit,
} from "../model/score-view.ts";
import { buildScoreSummary } from "../model/score-summary.ts";
import type { ScoreSummaryView } from "../model/score-summary.ts";
import { ModalKind } from "../model/types.ts";
import type {
  ImportSelectionFile, LoadedScoreSessionData, PendingScoreData, ScreenHintCard, TrackDraftItem,
} from "../model/types.ts";
import type { FallingNoteItem, ScreenCanvasFrame } from "../components/ScoreScreen.tsx";

const LOOKAHEAD_HEIGHT_RATIO = 115;
const CLOCK_SYNC_INTERVAL_MS = 80;
const WRONG_CARD_DURATION_MS = 1600;
const WRONG_KEY_DURATION_MS = 520;
const HINT_CARD_BASE_Y = 64;

export type SplitOrigin = "import" | "trackSelect" | "main";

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
  readonly pendingScore: PendingScoreData | null;
  readonly trackDraft: readonly TrackDraftItem[];
  readonly importSplitMidi: number;
  readonly effectiveSplitMidi: number;
  readonly splitOrigin: SplitOrigin;
  readonly session: ScoreSessionState;
  readonly groups: readonly ScoreTargetGroup[];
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
  readonly setFollowMode: (mode: FollowMode) => void;
  readonly requestRemoveScore: () => void;
  readonly cancelRemoveScore: () => void;
  readonly confirmRemoveScore: () => void;
  readonly handleStruckPitch: (pitch: number) => void;
  readonly handleReleasedPitch: (pitch: number) => void;
  readonly clearWrongFeedback: () => void;
  readonly dispatch: React.Dispatch<AppAction>;
  readonly sessionRunId: number;
  readonly getSessionNow: () => ScoreSessionState;
  readonly advanceAutoGroup: () => void;
}

export function useScoreController(params: ScoreControllerParams): ScoreController {
  const paramsRef = useRef(params);
  paramsRef.current = params;

  const [appState, dispatch] = useReducer(reduceAppState, undefined, createInitialAppState);
  const appStateRef = useRef(appState);
  appStateRef.current = appState;

  const [modal, setModal] = useState<ModalKind>(ModalKind.None);
  const [splitOrigin, setSplitOrigin] = useState<SplitOrigin>("main");
  const [pendingScore, setPendingScore] = useState<PendingScoreData | null>(null);
  const [trackDraft, setTrackDraft] = useState<TrackDraftItem[]>([]);
  const [importSplitMidi, setImportSplitMidi] = useState<number>(DEFAULT_SPLIT_MIDI);
  const [parseFailure, setParseFailure] = useState<{ fileName: string; error: ScoreParseError } | null>(null);

  const [loadedScore, setLoadedScore] = useState<LoadedScoreSessionData | null>(null);
  const loadedScoreRef = useRef(loadedScore);
  loadedScoreRef.current = loadedScore;

  const [session, setSession] = useState<ScoreSessionState>(() => createScoreSession([], FollowMode.Free));
  const sessionRef = useRef(session);
  const [sessionRunId, setSessionRunId] = useState(0);
  const getSessionNow = useCallback((): ScoreSessionState => sessionRef.current, []);

  const updateSession = (next: ScoreSessionState): void => {
    sessionRef.current = next;
    setSession(next);
  };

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

  const clearWrongFeedback = useCallback(() => {
    if (wrongTimerRef.current !== null) {
      window.clearTimeout(wrongTimerRef.current);
      wrongTimerRef.current = null;
    }
    setWrongPitches(new Map());
    setWrongCard(null);
  }, []);

  const scheduleWrongClear = (pitch: number): void => {
    const now = performance.now();
    setWrongPitches((prev) => new Map(prev).set(pitch, now + WRONG_KEY_DURATION_MS));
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
  };

  interface CommitLoadParams {
    readonly score: UnifiedScore;
    readonly displayName: string;
    readonly sourceMeta: string;
    readonly splitMidi: number;
    readonly startNow: boolean;
  }

  const commitLoadAndStart = (input: CommitLoadParams): void => {
    const { score, displayName, sourceMeta, splitMidi, startNow } = input;
    const nextLoaded: LoadedScoreSessionData = { score, displayName, sourceMeta, splitMidi };
    loadedScoreRef.current = nextLoaded;
    setLoadedScore(nextLoaded);
    setPendingScore(null);
    setParseFailure(null);
    setModal(ModalKind.None);
    heldTargetRef.current = new Set();
    setHeldTargetPitches(new Set());
    setExternalCard(null);
    clearWrongFeedback();

    const nextTimed = buildTimedScoreNotes(score, splitMidi);
    const nextGroups = buildScoreGroups(nextTimed);
    groupsRef.current = nextGroups;
    timedNotesRef.current = nextTimed;
    let nextSession = createScoreSession(nextGroups, appStateRef.current.followMode);
    if (startNow && nextGroups.length > 0) {
      nextSession = startScoreSession(nextSession);
      dispatch({ type: AppActionType.LoadScore });
      dispatch({ type: AppActionType.StartScore });
    } else {
      dispatch({ type: AppActionType.LoadScore });
      dispatch({ type: AppActionType.StopScore });
    }
    setSessionRunId((value) => value + 1);
    updateSession(nextSession);
  };

  const importSource = useCallback((source: ImportSelectionFile) => {
    const [err, score] = parseScoreFile({ fileName: source.fileName, data: source.data });
    if (err !== null) {
      setParseFailure({ fileName: source.fileName, error: err });
      setModal(ModalKind.ParseError);
      return;
    }
    const draft = buildTrackDraft(score);
    const pCount = playableTrackCount(draft);
    const selectedCount = draft.filter((t) => t.selected && !t.disabled).length;
    const meta = source.sourceMeta ?? `本地文件·${scoreFormatLabel(score)}·${Math.max(1, selectedCount)}${scoreTrackUnit(score)}`;
    const displayName = source.displayName ?? (score.name === source.fileName || score.name.trim() === ""
      ? source.fileName.replace(/\.(mid|midi|musicxml|xml)$/i, "")
      : score.name);
    setPendingScore({ score, displayName, fileName: source.fileName, sourceMeta: meta });
    setTrackDraft(draft);
    setImportSplitMidi(DEFAULT_SPLIT_MIDI);
    setParseFailure(null);
    if (pCount === 1) {
      setSplitOrigin("import");
      setModal(ModalKind.SplitPoint);
    } else {
      setModal(ModalKind.TrackSelect);
    }
  }, []);

  const openModal = useCallback((kind: ModalKind) => {
    if (kind === ModalKind.Import) {
      const [err] = getActionAvailability(appStateRef.current, AppActionType.LoadScore);
      if (err !== null) {
        return;
      }
      setPendingScore(null);
    }
    setModal(kind);
  }, []);

  const closeModal = useCallback(() => {
    if (modal === ModalKind.RemoveScore) {
      dispatch({ type: AppActionType.CancelRemoveScoreConfirm });
    }
    setModal(ModalKind.None);
  }, [modal]);

  const requestRemoveScore = useCallback(() => {
    const [err, allowed] = getActionAvailability(appStateRef.current, AppActionType.OpenRemoveScoreConfirm);
    if (err !== null || !allowed) {
      return;
    }
    dispatch({ type: AppActionType.OpenRemoveScoreConfirm });
    setModal(ModalKind.RemoveScore);
  }, []);

  const cancelRemoveScore = useCallback(() => {
    dispatch({ type: AppActionType.CancelRemoveScoreConfirm });
    setModal(ModalKind.None);
  }, []);

  const confirmRemoveScore = useCallback(() => {
    const [err, allowed] = getActionAvailability(appStateRef.current, AppActionType.RemoveScore);
    if (err !== null || !allowed) {
      return;
    }
    paramsRef.current.onClearLiveForSessionChange?.();
    loadedScoreRef.current = null;
    setLoadedScore(null);
    setPendingScore(null);
    heldTargetRef.current = new Set();
    setHeldTargetPitches(new Set());
    setExternalCard(null);
    clearWrongFeedback();
    const empty = createScoreSession([], appStateRef.current.followMode);
    groupsRef.current = [];
    timedNotesRef.current = [];
    updateSession(empty);
    dispatch({ type: AppActionType.ConfirmRemoveScore });
    setModal(ModalKind.None);
  }, [clearWrongFeedback]);

  const startOrResumeScore = useCallback(() => {
    const st = appStateRef.current;
    if (!st.scoreLoaded || loadedScoreRef.current === null) {
      return;
    }
    const cur = sessionRef.current;
    if (cur.status === ScoreTransportStatus.Playing) {
      return;
    }
    const next = cur.status === ScoreTransportStatus.Paused
      ? resumeScoreSession(cur)
      : startScoreSession({ ...cur, mode: st.followMode });
    if (cur.status === ScoreTransportStatus.Stopped) {
      setSessionRunId((value) => value + 1);
    }
    updateSession(next);
    dispatch({ type: cur.status === ScoreTransportStatus.Paused ? AppActionType.ResumeScore : AppActionType.StartScore });
  }, []);

  const pauseScore = useCallback(() => {
    const cur = sessionRef.current;
    if (cur.status !== ScoreTransportStatus.Playing) {
      return;
    }
    updateSession(pauseScoreSession(cur));
    dispatch({ type: AppActionType.PauseScore });
  }, []);

  const restartScore = useCallback(() => {
    if (!appStateRef.current.scoreLoaded || loadedScoreRef.current === null) {
      return;
    }
    const next = restartScoreSession({ ...sessionRef.current, mode: appStateRef.current.followMode });
    heldTargetRef.current = new Set();
    setHeldTargetPitches(new Set());
    clearWrongFeedback();
    setSessionRunId((value) => value + 1);
    updateSession(next);
    dispatch({ type: AppActionType.StartScore });
  }, [clearWrongFeedback]);

  const setFollowMode = useCallback((mode: FollowMode) => {
    const st = appStateRef.current;
    if (!st.scoreLoaded || st.replayActive) {
      return;
    }
    dispatch({ type: AppActionType.SetFollowMode, mode });
    const cur = sessionRef.current;
    const currentGroup = getCurrentTargetGroup(cur, groupsRef.current);
    const position = currentGroup?.start ?? cur.position;
    setSessionRunId((value) => value + 1);
    updateSession({ ...cur, mode, position });
    heldTargetRef.current = new Set();
    setHeldTargetPitches(new Set());
    clearWrongFeedback();
  }, [clearWrongFeedback]);

  const handleReleasedPitch = useCallback((pitch: number) => {
    if (heldTargetRef.current.has(pitch)) {
      const next = new Set(heldTargetRef.current);
      next.delete(pitch);
      heldTargetRef.current = next;
      setHeldTargetPitches(next);
    }
  }, []);

  const commitInputAdvance = useCallback((cur: ScoreSessionState, result: ScoreInputResult) => {
    const advanced = commitScoreAdvance(cur, groupsRef.current, result);
    heldTargetRef.current = new Set();
    setHeldTargetPitches(new Set());
    clearWrongFeedback();
    if (result.finished || advanced.status === ScoreTransportStatus.Stopped) {
      updateSession(stopScoreSession(advanced));
      dispatch({ type: AppActionType.StopScore });
    } else {
      updateSession(advanced);
    }
  }, [clearWrongFeedback]);

  const handleStruckPitch = useCallback((pitch: number) => {
    const cur = sessionRef.current;
    if (cur.status !== ScoreTransportStatus.Playing || cur.mode !== FollowMode.Wait) {
      return;
    }
    const options: ScoreInputOptions = paramsRef.current.getInputOptions?.() ?? {};
    if (options.requiredNoteIds !== undefined && options.requiredNoteIds.size === 0) {
      // 当前目标全部由系统自动完成，不由用户按键推进或判错。
      return;
    }
    const nextHeld = new Set(heldTargetRef.current);
    nextHeld.add(pitch);
    heldTargetRef.current = nextHeld;
    setHeldTargetPitches(nextHeld);

    const result = applyScoreInput(cur, groupsRef.current, [...nextHeld], options);
    if (result.wrongPitch) {
      setWrongCard({
        title: `按错了 ${midiToNoteName(pitch)}`,
        lines: ["非目标音符可正常发声，但等待模式不会前进", "请按亮起的琥珀色用户目标键"],
      });
      scheduleWrongClear(pitch);
    }
    if (result.advanced) {
      commitInputAdvance(cur, result);
    }
  }, [commitInputAdvance]);

  const advanceAutoGroup = useCallback((): void => {
    const cur = sessionRef.current;
    if (cur.status !== ScoreTransportStatus.Playing || cur.mode !== FollowMode.Wait) {
      return;
    }
    const result = applyScoreInput(cur, groupsRef.current, [], {
      requiredNoteIds: new Set(),
      autoCompletedNoteIds: new Set(),
    });
    if (result.advanced) {
      commitInputAdvance(cur, result);
    }
  }, [commitInputAdvance]);

  // 自由跟弹时钟：按音频时钟推进；UI 文本按 80ms 节流同步，Canvas 每帧读 frameRef。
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
      if (cur.status === ScoreTransportStatus.Playing && cur.mode === FollowMode.Free) {
        const next = advanceScoreClock(cur, groupsRef.current, delta);
        if (next.status === ScoreTransportStatus.Stopped) {
          const stopped = stopScoreSession(next);
          sessionRef.current = stopped;
          setSession(stopped);
          dispatch({ type: AppActionType.StopScore });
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
  }, []);

  const frameRef = useRef<ScreenCanvasFrame>({
    notes: [],
    position: 0,
    visibleSeconds: 2.5,
    hitLineColor: "#F5A623",
    showNotes: false,
    hintBottomY: 0,
  });

  const summary = useMemo<ScoreSummaryView>(() => buildScoreSummary({
    loadedScore, groups, session, wrongCard, externalCard, heldTargetPitches,
  }), [loadedScore, groups, session, wrongCard, externalCard, heldTargetPitches]);

  hintCardForFrameRef.current = summary.hintCard;

  useEffect(() => {
    let raf = 0;
    const pushFrame = (): void => {
      const cur = sessionRef.current;
      const currentGroup = getCurrentTargetGroup(cur, groupsRef.current);
      const refPos = cur.position;
      const screenH = paramsRef.current.screenHeight;
      const visibleSeconds = Math.max(1.9, Math.min(3.6, screenH / LOOKAHEAD_HEIGHT_RATIO));
      const notes: FallingNoteItem[] = [];
      for (const note of timedNotesRef.current) {
        if (note.end < refPos - 0.01 || note.start > refPos + visibleSeconds) {
          continue;
        }
        if (cur.mode === FollowMode.Wait && currentGroup !== null && note.start < currentGroup.start - 1e-4) {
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
        hintBottomY: card !== null ? HINT_CARD_BASE_Y + 46 + card.lines.length * 20 : 52,
      };
      raf = window.requestAnimationFrame(pushFrame);
    };
    raf = window.requestAnimationFrame(pushFrame);
    return () => window.cancelAnimationFrame(raf);
  }, []);

  return {
    appState,
    modal,
    loadedScore,
    pendingScore,
    trackDraft,
    importSplitMidi,
    effectiveSplitMidi: loadedScore?.splitMidi ?? importSplitMidi,
    splitOrigin,
    session,
    groups,
    parseFailure,
    wrongPitches,
    heldTargetPitches,
    timedNotes,
    frameRef,
    summary,
    externalCard,
    setExternalCard,
    openModal,
    closeModal,
    importSource,
    toggleTrack: (trackId) => {
      setTrackDraft((prev) => prev.map((item) => item.id === trackId && !item.disabled ? { ...item, selected: !item.selected } : item));
    },
    assignTrack: (trackId, assignment) => {
      setTrackDraft((prev) => prev.map((item) => item.id === trackId && !item.disabled ? { ...item, assignment } : item));
    },
    confirmTrackSelect: () => {
      if (pendingScore === null || trackDraft.every((item) => !item.selected || item.disabled)) {
        return;
      }
      const finalScore = applyDraftToScore(pendingScore.score, trackDraft);
      commitLoadAndStart({ score: finalScore, displayName: pendingScore.displayName, sourceMeta: pendingScore.sourceMeta, splitMidi: importSplitMidi, startNow: true });
    },
    openSplitFromMain: () => {
      if (loadedScore === null || appState.replayActive || appState.recordingActive) {
        return;
      }
      setSplitOrigin("main");
      setModal(ModalKind.SplitPoint);
    },
    openSplitFromTrackPanel: () => {
      setSplitOrigin("trackSelect");
      setModal(ModalKind.SplitPoint);
    },
    confirmSplitPoint: (nextSplit) => {
      setImportSplitMidi(nextSplit);
      if (splitOrigin === "trackSelect") {
        setModal(ModalKind.TrackSelect);
        return;
      }
      if (splitOrigin === "import" && pendingScore !== null) {
        const finalScore = applyDraftToScore(pendingScore.score, trackDraft);
        commitLoadAndStart({ score: finalScore, displayName: pendingScore.displayName, sourceMeta: pendingScore.sourceMeta, splitMidi: nextSplit, startNow: true });
        return;
      }
      if (loadedScore !== null) {
        loadedScoreRef.current = { ...loadedScore, splitMidi: nextSplit };
        setLoadedScore(loadedScoreRef.current);
      }
      setModal(ModalKind.None);
    },
    cancelSplitPoint: () => {
      if (splitOrigin === "import") {
        setModal(ModalKind.Import);
      } else if (splitOrigin === "trackSelect") {
        setModal(ModalKind.TrackSelect);
      } else {
        setModal(ModalKind.None);
      }
    },
    startOrResumeScore,
    pauseScore,
    restartScore,
    setFollowMode,
    requestRemoveScore,
    cancelRemoveScore,
    confirmRemoveScore,
    handleStruckPitch,
    handleReleasedPitch,
    clearWrongFeedback,
    dispatch,
    sessionRunId,
    getSessionNow,
    advanceAutoGroup,
  };
}
