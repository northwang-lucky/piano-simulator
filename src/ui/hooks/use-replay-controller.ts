import { useCallback, useEffect, useRef, useState } from "react";
import type { Dispatch } from "react";
import { deserializeEvents, reconstructAt } from "../../core/index.ts";
import type { RecordEvent } from "../../core/index.ts";
import {
  AppActionType, ReplayStatus, createReplayClock, getActionAvailability, isReplayFinished,
  pauseReplayClock, replayPosition, resumeReplayClock, seekReplayClock, startReplayClock, stopReplayClock,
} from "../../app/index.ts";
import type { AppAction, AppState, ReplayClockState } from "../../app/index.ts";
import { SCHEDULER_LOOKAHEAD_SECONDS, restoreReplayState, scheduleReplayWindow } from "../../audio/index.ts";
import type { PianoAudioController } from "./use-piano-audio.ts";
import type { RecordingDbController } from "./use-recording-db.ts";
import type { ReplayScreenView } from "../components/ReplayStagePlayer.tsx";
import { busyReasonText } from "../model/stage-c-view.ts";

const CURSOR_EPSILON = 1e-6;
const VISUAL_SYNC_INTERVAL_MS = 50;

interface ActiveReplayData {
  readonly recordId: string;
  readonly name: string;
  readonly durationSeconds: number;
  readonly events: readonly RecordEvent[];
}

interface ReplayVisualTick {
  readonly position: number;
  readonly pressed: readonly number[];
  readonly pedal: boolean;
  readonly status: ReplayStatus;
}

export interface ReplayControllerParams {
  readonly audio: PianoAudioController;
  readonly getAppState: () => AppState;
  readonly dispatch: Dispatch<AppAction>;
  readonly dbCtl: RecordingDbController;
  readonly releaseLive: () => void;
  readonly closeLibrary: () => void;
  /** 回放前取消停止态倒计时，使 AppState 与控制器 sessionRef 同步归零；由 PianoApp 注入 score.cancelCountdown。 */
  readonly cancelScoreCountdown?: () => void;
}

export interface ReplayController {
  readonly activeRecordId: string | null;
  readonly activeName: string | null;
  readonly activeDuration: number;
  readonly paused: boolean;
  readonly positionSeconds: number;
  readonly pressedPitches: readonly number[];
  readonly pedalDown: boolean;
  readonly screenView: ReplayScreenView | null;
  readonly startReplay: (recordId: string) => Promise<boolean>;
  readonly togglePlay: () => void;
  readonly stopReplay: () => void;
  readonly seekCommit: (targetSeconds: number) => void;
}

/** 主舞台回放控制：回放时钟用 app 纯函数，状态重建与窗口调度用 audio/replay-scheduler（内部走 reconstructAt）。 */
export function useReplayController(params: ReplayControllerParams): ReplayController {
  const paramsRef = useRef(params);
  paramsRef.current = params;
  const dispatchRef = useRef(params.dispatch);
  dispatchRef.current = params.dispatch;

  const activeRef = useRef<ActiveReplayData | null>(null);
  const clockRef = useRef<ReplayClockState>(createReplayClock(0));
  const cursorRef = useRef(0);

  const [activeInfo, setActiveInfo] = useState<{ readonly recordId: string; readonly name: string; readonly durationSeconds: number } | null>(null);
  const [tick, setTick] = useState<ReplayVisualTick>({
    position: 0, pressed: [], pedal: false, status: ReplayStatus.Stopped,
  });

  const clockNow = useCallback((): number => {
    return paramsRef.current.audio.contextRef.current?.currentTime ?? performance.now() / 1000;
  }, []);

  const readTick = (position: number): ReplayVisualTick => {
    const active = activeRef.current;
    if (active === null) {
      return { position: 0, pressed: [], pedal: false, status: ReplayStatus.Stopped };
    }
    const state = reconstructAt({ events: active.events, position });
    return {
      position,
      pressed: state.pressedPitches,
      pedal: state.pedalDown,
      status: clockRef.current.status,
    };
  };

  const clearReplayToIdle = useCallback((actionType: AppActionType.StopReplay | AppActionType.ReplayFinished): void => {
    const now = clockNow();
    const engine = paramsRef.current.audio.engineRef.current;
    engine?.releaseAll(now);
    engine?.setPedal(false, now);
    clockRef.current = stopReplayClock(clockRef.current);
    activeRef.current = null;
    setActiveInfo(null);
    setTick({ position: 0, pressed: [], pedal: false, status: ReplayStatus.Stopped });
    dispatchRef.current({ type: actionType });
  }, [clockNow]);

  useEffect(() => {
    let raf = 0;
    let lastSync = 0;
    const loop = (nowMs: number): void => {
      const active = activeRef.current;
      if (active !== null) {
        const now = clockNow();
        const clock = clockRef.current;
        if (clock.status === ReplayStatus.Playing) {
          if (isReplayFinished(clock, now)) {
            clearReplayToIdle(AppActionType.ReplayFinished);
          } else {
            const pos = replayPosition(clock, now);
            const windowEnd = Math.min(clock.duration, pos + SCHEDULER_LOOKAHEAD_SECONDS);
            const from = cursorRef.current;
            const engine = paramsRef.current.audio.engineRef.current;
            if (engine !== null && windowEnd > from) {
              scheduleReplayWindow({
                events: active.events,
                fromPosition: from,
                toPosition: windowEnd,
                engine,
                when: now + (from - pos),
              });
              cursorRef.current = windowEnd + CURSOR_EPSILON;
            }
            if (nowMs - lastSync >= VISUAL_SYNC_INTERVAL_MS) {
              lastSync = nowMs;
              setTick(readTick(pos));
            }
          }
        }
      }
      raf = window.requestAnimationFrame(loop);
    };
    raf = window.requestAnimationFrame(loop);
    return () => {
      window.cancelAnimationFrame(raf);
      if (activeRef.current !== null) {
        paramsRef.current.audio.engineRef.current?.releaseAll();
        activeRef.current = null;
      }
    };
  }, [clockNow, clearReplayToIdle]);

  const startReplay = useCallback(async (recordId: string): Promise<boolean> => {
    const p = paramsRef.current;
    const st = p.getAppState();
    const reason = busyReasonText(st);
    const [availErr, allowed] = getActionAvailability(st, AppActionType.StartReplay);
    if (reason !== null || availErr !== null || !allowed) {
      p.dbCtl.showToast(reason ?? "当前模拟器不空闲，不能开始回放。", "warn");
      return false;
    }
    if (p.audio.engineRef.current === null) {
      p.dbCtl.showToast("钢琴采样尚未加载完成，请稍候再回放。", "warn");
      return false;
    }

    // 异步读取记录前先取消停止态倒计时，同步清零曲谱会话位置与目标索引。
    p.cancelScoreCountdown?.();

    const db = p.dbCtl.getDb();
    const [loadErr, stored] = await db.loadRecording(recordId);
    if (loadErr !== null || stored === null) {
      p.dbCtl.markUnusable(recordId);
      await p.dbCtl.refresh();
      p.dbCtl.showToast(loadErr?.message ?? "记录不可用", "error");
      return false;
    }
    const [parseErr, events] = deserializeEvents(stored.eventsText);
    if (parseErr !== null) {
      p.dbCtl.markUnusable(recordId);
      await p.dbCtl.refresh();
      p.dbCtl.showToast("录音事件数据损坏，无法回放，只保留删除。", "error");
      return false;
    }

    // 异步读取期间若开始了新的曲谱会话或倒计时，重新核对空闲状态，避免过期读取覆盖新会话。
    const stAfterLoad = p.getAppState();
    const reasonAfterLoad = busyReasonText(stAfterLoad);
    if (reasonAfterLoad !== null || !getActionAvailability(stAfterLoad, AppActionType.StartReplay)[1]) {
      p.dbCtl.showToast(reasonAfterLoad ?? "当前模拟器不空闲，不能开始回放。", "warn");
      return false;
    }

    await p.audio.ensureRunning();
    // 开始回放前释放现场琴键、踏板与余音，不改动已加载曲谱与自定义映射。
    p.releaseLive();
    const now = clockNow();
    const engine = p.audio.engineRef.current;
    if (engine === null) {
      return false;
    }
    engine.releaseAll(now);
    engine.setPedal(false, now);

    const data: ActiveReplayData = {
      recordId,
      name: stored.metadata.name,
      durationSeconds: stored.metadata.durationSeconds,
      events,
    };
    activeRef.current = data;
    clockRef.current = startReplayClock(createReplayClock(data.durationSeconds), now);
    restoreReplayState({ events, position: 0, engine, when: now });
    cursorRef.current = CURSOR_EPSILON;

    setActiveInfo({ recordId, name: data.name, durationSeconds: data.durationSeconds });
    setTick(readTick(0));
    p.dispatch({ type: AppActionType.StartReplay });
    p.closeLibrary();
    return true;
  }, [clockNow]);

  const togglePlay = useCallback((): void => {
    const active = activeRef.current;
    if (active === null) {
      return;
    }
    const now = clockNow();
    const engine = paramsRef.current.audio.engineRef.current;
    const clock = clockRef.current;
    if (clock.status === ReplayStatus.Playing) {
      clockRef.current = pauseReplayClock(clock, now);
      engine?.releaseAll(now);
      engine?.setPedal(false, now);
      paramsRef.current.dispatch({ type: AppActionType.PauseReplay });
      setTick(readTick(clockRef.current.anchorPosition));
      return;
    }
    if (clock.status === ReplayStatus.Paused) {
      clockRef.current = resumeReplayClock(clock, now);
      const position = clockRef.current.anchorPosition;
      if (engine !== null) {
        restoreReplayState({ events: active.events, position, engine, when: now });
      }
      cursorRef.current = position + CURSOR_EPSILON;
      paramsRef.current.dispatch({ type: AppActionType.ResumeReplay });
      setTick(readTick(position));
    }
  }, [clockNow]);

  const seekCommit = useCallback((targetSeconds: number): void => {
    const active = activeRef.current;
    if (active === null) {
      return;
    }
    const now = clockNow();
    const engine = paramsRef.current.audio.engineRef.current;
    const nextClock = seekReplayClock(clockRef.current, targetSeconds, now);
    clockRef.current = nextClock;

    // 先停止旧 voice；暂停态只重建画面位置并保持静音等待续播，播放态立即重建持续音并继续调度。
    if (engine !== null) {
      engine.releaseAll(now);
      engine.setPedal(false, now);
      if (nextClock.status === ReplayStatus.Playing) {
        restoreReplayState({ events: active.events, position: nextClock.anchorPosition, engine, when: now });
      }
    }
    cursorRef.current = nextClock.anchorPosition + CURSOR_EPSILON;

    const d = paramsRef.current.dispatch;
    d({ type: AppActionType.SeekReplay });
    if (nextClock.status === ReplayStatus.Playing) {
      d({ type: AppActionType.ResumeReplay });
    } else {
      d({ type: AppActionType.ResumeReplay });
      d({ type: AppActionType.PauseReplay });
    }
    setTick(readTick(nextClock.anchorPosition));
  }, [clockNow]);

  const stopReplay = useCallback((): void => {
    if (activeRef.current === null) {
      return;
    }
    clearReplayToIdle(AppActionType.StopReplay);
  }, [clearReplayToIdle]);

  const playing = tick.status === ReplayStatus.Playing;
  const paused = tick.status === ReplayStatus.Paused;
  const screenView: ReplayScreenView | null = activeInfo === null
    ? null
    : {
        name: activeInfo.name,
        statusLabel: playing ? "回放中" : paused ? "已暂停" : "已停止",
        toggleLabel: playing ? "暂停" : "续播",
        playing,
        positionSeconds: tick.position,
        durationSeconds: activeInfo.durationSeconds,
        onTogglePlay: togglePlay,
        onStop: stopReplay,
        onSeekCommit: seekCommit,
      };

  return {
    activeRecordId: activeInfo?.recordId ?? null,
    activeName: activeInfo?.name ?? null,
    activeDuration: activeInfo?.durationSeconds ?? 0,
    paused,
    positionSeconds: tick.position,
    pressedPitches: tick.pressed,
    pedalDown: tick.pedal,
    screenView,
    startReplay,
    togglePlay,
    stopReplay,
    seekCommit,
  };
}
