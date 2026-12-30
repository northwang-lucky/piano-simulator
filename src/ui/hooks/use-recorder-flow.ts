import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Dispatch } from "react";
import { EventType, MAX_RECORD_NAME_LENGTH } from "../../core/index.ts";
import type { RecordEvent } from "../../core/index.ts";
import { AppActionType, finishRecordingSession } from "../../app/index.ts";
import type { AppAction, AppState, RecordingFinishResult } from "../../app/index.ts";
import { EventRecorder } from "../../audio/index.ts";
import {
  CapacityErrorKind, STORAGE_FORMAT_VERSION, StorageErrorKind, checkSaveCapacity,
} from "../../storage/index.ts";
import type { RecordingDatabase } from "../../storage/index.ts";
import type { LiveVoiceEvent } from "./use-live-performance.ts";
import type { RecordingDbController } from "./use-recording-db.ts";
import type { SaveBlockKind } from "../panels/RecordFinishPanel.tsx";
import type { PianoAudioController } from "./use-piano-audio.ts";

const TIMER_TICK_MS = 200;

export interface RecorderFlowParams {
  readonly audio: PianoAudioController;
  readonly appState: AppState;
  readonly dispatch: Dispatch<AppAction>;
  readonly dbCtl: RecordingDbController;
  readonly getScoreDisplayName: () => string;
  readonly releaseLiveNotes: () => void;
  readonly onSavedOpenLibrary: () => void;
}

export interface RecorderFlowController {
  readonly recordingActive: boolean;
  readonly recordingSeconds: number;
  readonly finishResult: RecordingFinishResult | null;
  readonly noteCount: number;
  readonly blockKind: SaveBlockKind;
  readonly saveError: string | null;
  readonly saving: boolean;
  readonly handleLiveVoice: (event: LiveVoiceEvent) => void;
  readonly getActiveRecorder: () => EventRecorder | null;
  readonly getRecordingStartClock: () => number;
  readonly toggleRecording: () => void;
  readonly startRecording: () => void;
  readonly continueBlankRecording: () => void;
  readonly discardPending: () => void;
  readonly savePending: (name: string) => Promise<void>;
}

/** 现场录制与命名保存流程：事件采集用 EventRecorder，命名序列化用 app 纯函数，落库用 RecordingDatabase。 */
export function useRecorderFlow(params: RecorderFlowParams): RecorderFlowController {
  const paramsRef = useRef(params);
  paramsRef.current = params;
  const { dispatch, dbCtl } = params;

  const recorderRef = useRef<EventRecorder | null>(null);
  const liveToRecIdRef = useRef<Map<number, number>>(new Map());
  const startClockRef = useRef(0);

  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [finishResult, setFinishResult] = useState<RecordingFinishResult | null>(null);
  const [noteCount, setNoteCount] = useState(0);
  const [overrideBlock, setOverrideBlock] = useState<SaveBlockKind>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const clockNow = useCallback((): number => {
    return paramsRef.current.audio.contextRef.current?.currentTime ?? performance.now() / 1000;
  }, []);

  // 录制计时显示（200ms 刷新一次文字）
  useEffect(() => {
    if (!params.appState.recordingActive) {
      return;
    }
    const update = (): void => setRecordingSeconds(Math.max(0, clockNow() - startClockRef.current));
    update();
    const timer = window.setInterval(update, TIMER_TICK_MS);
    return () => window.clearInterval(timer);
  }, [params.appState.recordingActive, clockNow]);

  // 关闭或刷新页面前仍有未保存或未结束录音时提醒（浏览器原生 beforeunload）。
  useEffect(() => {
    const pending = params.appState.recordingActive || params.appState.hasPendingRecording;
    if (!pending) {
      return;
    }
    const handleBeforeUnload = (event: BeforeUnloadEvent): void => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [params.appState.recordingActive, params.appState.hasPendingRecording]);

  const handleLiveVoice = useCallback((event: LiveVoiceEvent): void => {
    const recorder = recorderRef.current;
    if (recorder === null || !recorder.isActive) {
      return;
    }
    if (event.action === "on") {
      const recNoteId = recorder.recordNoteOn(event.pitch, event.velocity);
      liveToRecIdRef.current.set(event.voiceId, recNoteId);
      return;
    }
    const recNoteId = liveToRecIdRef.current.get(event.voiceId);
    if (recNoteId !== undefined) {
      recorder.recordNoteOff(event.pitch, recNoteId);
      liveToRecIdRef.current.delete(event.voiceId);
    }
  }, []);

  const getActiveRecorder = useCallback((): EventRecorder | null => {
    const recorder = recorderRef.current;
    return recorder !== null && recorder.isActive ? recorder : null;
  }, []);

  const getRecordingStartClock = useCallback((): number => startClockRef.current, []);

  const beginFreshRecording = useCallback((): void => {
    const p = paramsRef.current;
    void p.audio.ensureRunning();
    const recorder = new EventRecorder({ clock: clockNow });
    recorder.start();
    recorderRef.current = recorder;
    liveToRecIdRef.current.clear();
    startClockRef.current = clockNow();
    setRecordingSeconds(0);
    setFinishResult(null);
    setOverrideBlock(null);
    setSaveError(null);
    dispatch({ type: AppActionType.StartRecording });
  }, [clockNow, dispatch]);

  const startRecording = useCallback((): void => {
    const st = paramsRef.current.appState;
    if (st.recordingActive || st.replayActive || st.hasPendingRecording || st.exporting) {
      return;
    }
    beginFreshRecording();
  }, [beginFreshRecording]);

  const stopRecordingToFinish = useCallback((): void => {
    const recorder = recorderRef.current;
    if (recorder === null || !recorder.isActive) {
      return;
    }
    const p = paramsRef.current;
    // 先释放仍按住的现场音符与踏板，让停止前的按下时长完整写入事件，再统计 1.5 秒自然余音。
    p.releaseLiveNotes();
    recorder.recordPedal(false);
    const raw = recorder.stop();
    recorderRef.current = null;
    liveToRecIdRef.current.clear();

    dispatch({ type: AppActionType.FinishRecording });
    const result = finishRecordingSession({
      events: raw.events,
      durationSeconds: raw.durationSeconds,
      scoreName: p.getScoreDisplayName(),
      date: new Date(),
    });
    setFinishResult(result);
    setNoteCount(countNoteOns(raw.events));
    setOverrideBlock(null);
    setSaveError(null);
    void p.dbCtl.refresh();
  }, [dispatch]);

  const toggleRecording = useCallback((): void => {
    if (paramsRef.current.appState.recordingActive) {
      stopRecordingToFinish();
    } else {
      startRecording();
    }
  }, [startRecording, stopRecordingToFinish]);

  const discardPending = useCallback((): void => {
    recorderRef.current = null;
    liveToRecIdRef.current.clear();
    setFinishResult(null);
    setOverrideBlock(null);
    setSaveError(null);
    dispatch({ type: AppActionType.DiscardRecording });
  }, [dispatch]);

  const continueBlankRecording = useCallback((): void => {
    // 空白录音没有音符可保留；丢弃本次未保存空壳并立即重新计时，避免留下长段空白前导。
    discardPending();
    beginFreshRecording();
  }, [discardPending, beginFreshRecording]);

  const blockKind = useMemo<SaveBlockKind>(() => {
    if (overrideBlock !== null) {
      return overrideBlock;
    }
    if (finishResult === null) {
      return null;
    }
    const candidate = {
      metadata: {
        id: "__capacity_preview__",
        name: finishResult.defaultName,
        durationSeconds: finishResult.durationSeconds,
        savedAt: Date.now(),
        eventCount: finishResult.eventCount,
        serializedBytes: finishResult.serializedBytes,
        formatVersion: STORAGE_FORMAT_VERSION,
      },
      eventsText: finishResult.eventsText,
    };
    const [capErr] = checkSaveCapacity(dbCtl.usage, candidate);
    if (capErr === CapacityErrorKind.RecordLimit) {
      return "count";
    }
    if (capErr === CapacityErrorKind.BytesLimit) {
      return "bytes";
    }
    return null;
  }, [overrideBlock, finishResult, dbCtl.usage]);

  const savePending = useCallback(async (name: string): Promise<void> => {
    const current = finishResult;
    if (current === null || saving) {
      return;
    }
    const cleaned = name.trim().slice(0, MAX_RECORD_NAME_LENGTH);
    if (cleaned.length === 0) {
      setSaveError("名称去掉首尾空白后不能为空");
      return;
    }
    setSaving(true);
    setSaveError(null);
    try {
      const db: RecordingDatabase = paramsRef.current.dbCtl.getDb();
      const [err] = await db.saveRecording({
        eventsText: current.eventsText,
        name: cleaned,
        durationSeconds: current.durationSeconds,
        eventCount: current.eventCount,
      });
      if (err !== null) {
        if (err.kind === StorageErrorKind.RecordLimit) {
          setOverrideBlock("count");
        } else if (err.kind === StorageErrorKind.BytesLimit) {
          setOverrideBlock("bytes");
        } else if (err.kind === StorageErrorKind.QuotaExceeded) {
          setOverrideBlock("quota");
        } else {
          setSaveError(err.message);
        }
        await paramsRef.current.dbCtl.refresh();
        return;
      }

      dispatch({ type: AppActionType.SaveRecording });
      setFinishResult(null);
      setOverrideBlock(null);
      setSaveError(null);
      await paramsRef.current.dbCtl.refresh();
      paramsRef.current.dbCtl.broadcastChanged();

      const est = await paramsRef.current.dbCtl.getDb().getStorageEstimate();
      if (est.persisted === false) {
        paramsRef.current.dbCtl.showToast("录音已保存到本机；浏览器未允许持久保留站点数据，空间紧张时可能被清理，建议及时导出。", "warn");
      } else {
        paramsRef.current.dbCtl.showToast("录音已保存到本机，可在录音记录中回放或导出。", "info");
      }
      paramsRef.current.onSavedOpenLibrary();
    } finally {
      setSaving(false);
    }
  }, [finishResult, saving, dispatch]);

  return {
    recordingActive: params.appState.recordingActive,
    recordingSeconds,
    finishResult,
    noteCount,
    blockKind,
    saveError,
    saving,
    handleLiveVoice,
    getActiveRecorder,
    getRecordingStartClock,
    toggleRecording,
    startRecording,
    continueBlankRecording,
    discardPending,
    savePending,
  };
}

function countNoteOns(events: readonly RecordEvent[]): number {
  return events.filter((event) => event.type === EventType.NoteOn).length;
}
