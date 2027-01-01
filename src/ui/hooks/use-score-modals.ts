import { useCallback, useRef, useState } from "react";
import type { MutableRefObject } from "react";
import { DEFAULT_SPLIT_MIDI } from "../../core/index.ts";
import { AppActionType, FollowMode, getActionAvailability } from "../../app/index.ts";
import type { AppAction, AppState } from "../../app/index.ts";
import { parseScoreFile } from "../../parsers/index.ts";
import type { ScoreParseError, UnifiedScore } from "../../parsers/index.ts";
import {
  applyDraftToScore, buildTrackDraft, playableTrackCount, scoreFormatLabel, scoreTrackUnit,
} from "../model/score-view.ts";
import { ModalKind } from "../model/types.ts";
import type { ImportSelectionFile, TrackDraftItem } from "../model/types.ts";

// 曲谱导入、轨道选择、分割点与弹窗状态管理；不直接维护曲谱会话，载入与移除通过回调交回会话控制器。

export type SplitOrigin = "import" | "trackSelect" | "main";

export interface CommitLoadedScoreInput {
  readonly score: UnifiedScore;
  readonly displayName: string;
  readonly sourceMeta: string;
  readonly splitMidi: number;
}

export interface ScoreModalsParams {
  readonly appStateRef: MutableRefObject<AppState>;
  readonly dispatchApp: (action: AppAction) => AppState;
  readonly commitLoadedScore: (input: CommitLoadedScoreInput) => void;
  readonly splitLoadedScore: (splitMidi: number) => void;
  readonly cleanupForRemoveScore: (nextMode: FollowMode) => void;
}

export interface ScoreModalsController {
  readonly modal: ModalKind;
  readonly parseFailure: { readonly fileName: string; readonly error: ScoreParseError } | null;
  readonly pendingScore: { readonly score: UnifiedScore; readonly displayName: string; readonly fileName: string; readonly sourceMeta: string } | null;
  readonly trackDraft: readonly TrackDraftItem[];
  readonly importSplitMidi: number;
  readonly splitOrigin: SplitOrigin;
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
  readonly requestRemoveScore: () => void;
  readonly cancelRemoveScore: () => void;
  readonly confirmRemoveScore: () => void;
}

export function useScoreModals(params: ScoreModalsParams): ScoreModalsController {
  const paramsRef = useRef(params);
  paramsRef.current = params;

  const [modal, setModal] = useState<ModalKind>(ModalKind.None);
  const modalRef = useRef<ModalKind>(ModalKind.None);
  const [splitOrigin, setSplitOrigin] = useState<SplitOrigin>("main");
  const [pendingScore, setPendingScore] = useState<ScoreModalsController["pendingScore"]>(null);
  const [trackDraft, setTrackDraft] = useState<TrackDraftItem[]>([]);
  const [importSplitMidi, setImportSplitMidi] = useState<number>(DEFAULT_SPLIT_MIDI);
  const [parseFailure, setParseFailure] = useState<{ fileName: string; error: ScoreParseError } | null>(null);

  const setModalBoth = useCallback((next: ModalKind): void => {
    modalRef.current = next;
    setModal(next);
  }, []);

  const openModal = useCallback((kind: ModalKind): void => {
    const st = paramsRef.current.appStateRef.current;
    if (kind === ModalKind.Import) {
      if (!getActionAvailability(st, AppActionType.LoadScore)[1]) {
        return;
      }
      setPendingScore(null);
    }
    if (kind === ModalKind.RangePractice && (!st.scoreLoaded || st.replayActive || st.recordingActive)) {
      return;
    }
    setModalBoth(kind);
  }, [setModalBoth]);

  const closeModal = useCallback((): void => {
    if (modalRef.current === ModalKind.RemoveScore) {
      paramsRef.current.dispatchApp({ type: AppActionType.CancelRemoveScoreConfirm });
    }
    setModalBoth(ModalKind.None);
  }, [setModalBoth]);

  const importSource = useCallback((source: ImportSelectionFile): void => {
    const [err, score] = parseScoreFile({ fileName: source.fileName, data: source.data });
    if (err !== null) {
      setParseFailure({ fileName: source.fileName, error: err });
      setModalBoth(ModalKind.ParseError);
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
    setSplitOrigin(pCount === 1 ? "import" : "trackSelect");
    setModalBoth(pCount === 1 ? ModalKind.SplitPoint : ModalKind.TrackSelect);
  }, [setModalBoth]);

  const toggleTrack = useCallback((trackId: string): void => {
    setTrackDraft((prev) => prev.map((item) => item.id === trackId && !item.disabled ? { ...item, selected: !item.selected } : item));
  }, []);

  const assignTrack = useCallback((trackId: string, assignment: UnifiedScore["tracks"][number]["assignment"]): void => {
    setTrackDraft((prev) => prev.map((item) => item.id === trackId && !item.disabled ? { ...item, assignment } : item));
  }, []);

  const confirmTrackSelect = useCallback((): void => {
    if (pendingScore === null || trackDraft.every((item) => !item.selected || item.disabled)) {
      return;
    }
    const finalScore = applyDraftToScore(pendingScore.score, trackDraft);
    paramsRef.current.commitLoadedScore({
      score: finalScore,
      displayName: pendingScore.displayName,
      sourceMeta: pendingScore.sourceMeta,
      splitMidi: importSplitMidi,
    });
    setModalBoth(ModalKind.None);
  }, [importSplitMidi, pendingScore, setModalBoth, trackDraft]);

  const openSplitFromMain = useCallback((): void => {
    const st = paramsRef.current.appStateRef.current;
    if (!st.scoreLoaded || st.replayActive || st.recordingActive) {
      return;
    }
    setSplitOrigin("main");
    setModalBoth(ModalKind.SplitPoint);
  }, [setModalBoth]);

  const openSplitFromTrackPanel = useCallback((): void => {
    setSplitOrigin("trackSelect");
    setModalBoth(ModalKind.SplitPoint);
  }, [setModalBoth]);

  const confirmSplitPoint = useCallback((nextSplit: number): void => {
    setImportSplitMidi(nextSplit);
    if (splitOrigin === "trackSelect") {
      setModalBoth(ModalKind.TrackSelect);
      return;
    }
    if (splitOrigin === "import" && pendingScore !== null) {
      const finalScore = applyDraftToScore(pendingScore.score, trackDraft);
      paramsRef.current.commitLoadedScore({
        score: finalScore,
        displayName: pendingScore.displayName,
        sourceMeta: pendingScore.sourceMeta,
        splitMidi: nextSplit,
      });
      setModalBoth(ModalKind.None);
      return;
    }
    paramsRef.current.splitLoadedScore(nextSplit);
    setModalBoth(ModalKind.None);
  }, [pendingScore, setModalBoth, splitOrigin, trackDraft]);

  const cancelSplitPoint = useCallback((): void => {
    if (splitOrigin === "import") {
      setModalBoth(ModalKind.Import);
    } else if (splitOrigin === "trackSelect") {
      setModalBoth(ModalKind.TrackSelect);
    } else {
      setModalBoth(ModalKind.None);
    }
  }, [setModalBoth, splitOrigin]);

  const requestRemoveScore = useCallback((): void => {
    if (!getActionAvailability(paramsRef.current.appStateRef.current, AppActionType.OpenRemoveScoreConfirm)[1]) {
      return;
    }
    paramsRef.current.dispatchApp({ type: AppActionType.OpenRemoveScoreConfirm });
    setModalBoth(ModalKind.RemoveScore);
  }, [setModalBoth]);

  const cancelRemoveScore = useCallback((): void => {
    paramsRef.current.dispatchApp({ type: AppActionType.CancelRemoveScoreConfirm });
    setModalBoth(ModalKind.None);
  }, [setModalBoth]);

  const confirmRemoveScore = useCallback((): void => {
    const p = paramsRef.current;
    const st = p.appStateRef.current;
    if (!getActionAvailability(st, AppActionType.RemoveScore)[1]) {
      return;
    }
    const nextMode = st.followMode === FollowMode.Range ? FollowMode.Free : st.followMode;
    p.cleanupForRemoveScore(nextMode);
    p.dispatchApp({ type: AppActionType.ConfirmRemoveScore });
    if (nextMode !== st.followMode) {
      p.dispatchApp({ type: AppActionType.SetFollowMode, mode: nextMode });
    }
    setModalBoth(ModalKind.None);
  }, [setModalBoth]);

  return {
    modal,
    parseFailure,
    pendingScore,
    trackDraft,
    importSplitMidi,
    splitOrigin,
    openModal,
    closeModal,
    importSource,
    toggleTrack,
    assignTrack,
    confirmTrackSelect,
    openSplitFromMain,
    openSplitFromTrackPanel,
    confirmSplitPoint,
    cancelSplitPoint,
    requestRemoveScore,
    cancelRemoveScore,
    confirmRemoveScore,
  };
}
