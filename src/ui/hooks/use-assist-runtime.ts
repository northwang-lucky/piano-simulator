import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  LOOKAHEAD_SECONDS, RELEASE_TAIL_SECONDS, SustainMode,
  computeScorePedalTimeline, isScorePedalDownAt,
} from "../../core/index.ts";
import type { RuntimeAlignment, SavedMapping, TargetNote } from "../../core/index.ts";
import {
  AppPhase, FollowMode, ScoreTransportStatus, buildAutoPerformanceActions, getAssistIndicators,
  getCurrentTargetGroup, isWaitDrivenMode, planAssistedTargets, resolveEffectiveSustain, scheduleAutoNotes,
  usesScoreClock,
} from "../../app/index.ts";
import type { AssistConfig, AssistIndicators, AssistPlanResult, AutoNoteAction } from "../../app/index.ts";
import { AssistAudioScheduler, EventRecorder } from "../../audio/index.ts";
import type { PianoAudioEngine } from "../../audio/index.ts";
import type { PianoAudioController } from "./use-piano-audio.ts";
import type { ScoreController } from "./use-score-controller.ts";

type AutoScheduleEntry = { readonly pitch: number; readonly endAt: number };

interface WaitGroupScheduleState {
  readonly key: string;
  readonly launchedIds: Set<number>;
  lastReleaseAt: number | null;
  advanced: boolean;
}

/**
 * 把 Auto 内建曲谱踏板接入统一 resolveEffectiveSustain：
 * core 的 computeEffectiveSustain 仅在 Score 档采信 scorePedal，因此 Auto 且用户档位 Off 时映射为 Score 传入；
 * Sustained 原样优先、非 Auto 原样不变，手动空格 OR 与回放屏蔽仍由统一函数计算。
 */
function resolveSustainConfig(config: AssistConfig, mode: FollowMode): AssistConfig {
  if (mode === FollowMode.Auto && config.sustainMode === SustainMode.Off) {
    return { ...config, sustainMode: SustainMode.Score };
  }
  return config;
}

export interface AssistRuntimeParams {
  readonly config: AssistConfig;
  readonly mapping: SavedMapping;
  readonly score: ScoreController;
  readonly audio: PianoAudioController;
  readonly manualPedal: boolean;
  readonly getActiveRecorder: () => EventRecorder | null;
  readonly getRecordingStartClock: () => number;
  readonly clockNow: () => number;
}

export interface AssistRuntimeController {
  readonly plan: AssistPlanResult;
  readonly alignment: RuntimeAlignment;
  readonly indicators: AssistIndicators;
  readonly scorePedalActive: boolean;
  readonly userTargetPitches: readonly number[];
  readonly autoMarkerPitches: readonly number[];
  readonly autoNoteIds: ReadonlySet<number>;
  readonly autoPitchSet: ReadonlySet<number>;
  readonly compensatedPitches: ReadonlySet<number>;
  readonly compensatedLabelByPitch: ReadonlyMap<number, string>;
  readonly requiredNoteIds: ReadonlySet<number>;
  readonly autoCompletedIds: ReadonlySet<number>;
  readonly leftAuto: boolean;
  readonly rightAuto: boolean;
  readonly resolvePressPitch: (code: string, defaultPitch: number) => number;
  readonly shouldSuppressPitch: (pitch: number) => boolean;
}

/**
 * 辅助运行时：调用 app 纯规划与 audio 调度器执行自动发声和录制。
 * scheduler 按 recorder 缓存复用，取消入口能遍历所有已排程会话；不在每批音符上新建失联 scheduler。
 */
export function useAssistRuntime(params: AssistRuntimeParams): AssistRuntimeController {
  const paramsRef = useRef(params);
  paramsRef.current = params;

  const { config, score } = params;
  const loadedScore = score.loadedScore;
  const replayActive = score.appState.replayActive;
  const scoreLoaded = loadedScore !== null;
  const canAssist = scoreLoaded && !replayActive;
  const countdownActive = score.appState.phase === AppPhase.ScoreCountdown;
  const isPlayingStatus = score.session.status === ScoreTransportStatus.Playing;
  // 渲染时读取当前活动录制器：同一录制期间对象引用稳定，建立新录制器时引用变化一次。
  const activeRecorder = params.getActiveRecorder();

  const timedNoteById = useMemo(
    () => new Map(score.timedNotes.map((note) => [note.id, note])),
    [score.timedNotes],
  );

  const currentGroup = getCurrentTargetGroup(score.session, score.activeGroups);
  const targetNotes = useMemo<readonly TargetNote[]>(() => {
    if (currentGroup === null) {
      return [];
    }
    return currentGroup.notes.map((note) => {
      const timed = timedNoteById.get(note.id);
      return {
        id: note.id,
        pitch: note.pitch,
        hand: note.hand,
        start: timed?.start ?? currentGroup.start,
        end: timed?.end ?? currentGroup.end,
        velocity: timed?.velocity ?? note.velocity,
      };
    });
  }, [currentGroup, timedNoteById]);

  const targetKey = targetNotes.map((t) => `${t.id}:${t.pitch}:${t.hand}:${t.start}:${t.end}`).join(";");

  // 自动对齐按目标计算：手动八度偏移不放入依赖，保证当前目标内手动调整有效，下一目标自动对齐再次接管。
  const plan = useMemo<AssistPlanResult>(() => {
    const inputs: readonly TargetNote[] = canAssist ? targetNotes : [];
    return planAssistedTargets(inputs, {
      config,
      mapping: params.mapping,
      followMode: score.session.mode,
      scoreLoaded: canAssist,
      replayActive,
    });
    // 有意排除 manualOctaveOffset 相关映射偏移，当前目标内手动调八度不被覆盖。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    targetKey,
    score.session.targetIndex,
    score.session.mode,
    canAssist,
    replayActive,
    score.appState.followMode,
    config.autoTranspose,
    config.autoBlackKey,
    config.autoOutOfScope,
    params.mapping.customBindings,
    params.mapping.left.basePitch,
    params.mapping.right.basePitch,
  ]);

  const scorePedalSegments = useMemo(() => {
    if (loadedScore === null) {
      return [];
    }
    const selectedIds = new Set(loadedScore.score.tracks.filter((t) => t.selected).map((t) => t.id));
    const notes = loadedScore.score.notes.filter((n) => selectedIds.has(n.trackId));
    return computeScorePedalTimeline(notes, loadedScore.score.tempoMap, RELEASE_TAIL_SECONDS);
  }, [loadedScore]);

  const planRef = useRef(plan);
  planRef.current = plan;
  const renderedTargetIndexRef = useRef(score.session.targetIndex);
  renderedTargetIndexRef.current = score.session.targetIndex;
  const scorePedalSegmentsRef = useRef(scorePedalSegments);
  scorePedalSegmentsRef.current = scorePedalSegments;
  const timedNotesRef = useRef(score.timedNotes);
  timedNotesRef.current = score.timedNotes;

  // 会话编号守卫：新 sessionRunId 未完成清理前，tick 不为新会话排程，避免旧批次混入。
  const renderedSessionRunIdRef = useRef(score.sessionRunId);
  renderedSessionRunIdRef.current = score.sessionRunId;
  const activeSessionRunIdRef = useRef(score.sessionRunId);

  const clockLaunchedRef = useRef<Set<number>>(new Set());
  const activeClockAutoRef = useRef<Map<number, AutoScheduleEntry>>(new Map());
  const waitStateRef = useRef<WaitGroupScheduleState | null>(null);
  const idleRecorderRef = useRef<EventRecorder | null>(null);
  const schedulersRef = useRef<Map<EventRecorder, AssistAudioScheduler>>(new Map());
  const schedulerEngineRef = useRef<PianoAudioEngine | null>(null);
  const scheduledDirtyRef = useRef(false);
  const lastPedalRef = useRef<boolean | null>(null);
  const lastScorePedalRef = useRef(false);
  const soundingKeyRef = useRef("");
  const modeRef = useRef(score.session.mode);
  modeRef.current = score.session.mode;
  const countdownRef = useRef(countdownActive);
  countdownRef.current = countdownActive;

  const [scorePedalActive, setScorePedalActive] = useState(false);
  const [soundingAutoPitches, setSoundingAutoPitches] = useState<readonly number[]>([]);

  // 未开始录制的兜底 recorder：EventRecorder 内部对非 active 状态全部忽略写入，仅用于未录音时的调度注册。
  const getIdleRecorder = useCallback((): EventRecorder => {
    if (idleRecorderRef.current === null) {
      idleRecorderRef.current = new EventRecorder({ clock: () => paramsRef.current.clockNow() });
    }
    return idleRecorderRef.current;
  }, []);

  // 同一 recorder 与 engine 复用同一个 scheduler，保证跨帧批次都登记到可追踪的会话表中。
  const getScheduler = useCallback((engine: PianoAudioEngine): AssistAudioScheduler => {
    if (schedulerEngineRef.current !== engine) {
      schedulersRef.current.clear();
      schedulerEngineRef.current = engine;
    }
    const recorder = paramsRef.current.getActiveRecorder() ?? getIdleRecorder();
    const cached = schedulersRef.current.get(recorder);
    if (cached !== undefined) {
      return cached;
    }
    const created = new AssistAudioScheduler({ engine, recorder });
    schedulersRef.current.set(recorder, created);
    return created;
  }, [getIdleRecorder]);

  const cancelAllScheduledAuto = useCallback((now: number): void => {
    for (const scheduler of schedulersRef.current.values()) {
      for (const sessionId of scheduler.getActiveSessionIds()) {
        scheduler.cancelScheduledSession(sessionId, now);
      }
    }
    // 已清空会话的非当前录制器缓存项可回收，避免多次录制后实例无限累积。
    const activeRecorder = paramsRef.current.getActiveRecorder();
    const idle = idleRecorderRef.current;
    for (const recorder of [...schedulersRef.current.keys()]) {
      if (recorder !== activeRecorder && recorder !== idle) {
        schedulersRef.current.delete(recorder);
      }
    }
    scheduledDirtyRef.current = false;
  }, []);

  const resetAutoTracking = useCallback((): void => {
    clockLaunchedRef.current.clear();
    activeClockAutoRef.current.clear();
    waitStateRef.current = null;
    if (soundingKeyRef.current !== "") {
      soundingKeyRef.current = "";
      setSoundingAutoPitches([]);
    }
  }, []);

  // 暂停、续播、开始、重开、切模式、区间循环、倒计时、换曲谱或进出回放：统一取消已排程会话并清 launched/active。
  useEffect(() => {
    cancelAllScheduledAuto(paramsRef.current.clockNow());
    resetAutoTracking();
    activeSessionRunIdRef.current = score.sessionRunId;
  }, [score.sessionRunId, replayActive, countdownActive, isPlayingStatus, cancelAllScheduledAuto, resetAutoTracking]);

  // 「先播放再录制」接线：开始播放后才建立活动录制器时，此前 horizon 内自动音已排进 idle recorder 并记入 launched。
  // 新录制器出现时取消 idle 等旧会话的未来声音，并清 launched/active/wait，下一帧用活动录制器重排当前 horizon。
  // 仅对非空录制器执行，覆盖每次新录制；停止录制变为 null 时不清理，避免破坏停止录制结果。同一录制内不会重复取消。
  useEffect(() => {
    if (activeRecorder === null) {
      return;
    }
    cancelAllScheduledAuto(paramsRef.current.clockNow());
    resetAutoTracking();
  }, [activeRecorder, cancelAllScheduledAuto, resetAutoTracking]);

  // 卸载时取消全部已排程自动音符并释放缓存引用。
  useEffect(() => () => {
    cancelAllScheduledAuto(paramsRef.current.clockNow());
    schedulersRef.current.clear();
  }, [cancelAllScheduledAuto]);

  // 手动空格或曲谱踏板状态变化时立即同步一次踏板（含 Auto 内建踏板），无需等下一帧。
  useEffect(() => {
    if (params.score.appState.replayActive) {
      return;
    }
    const effective = resolveEffectiveSustain({
      config: resolveSustainConfig(params.config, params.score.session.mode),
      manualPedal: params.manualPedal,
      scorePedal: scorePedalActive,
      scoreLoaded: params.score.loadedScore !== null,
      replayActive: params.score.appState.replayActive,
    });
    params.audio.setEnginePedal(effective);
    const rec = params.getActiveRecorder();
    if (rec !== null) {
      rec.recordPedal(effective);
    }
    lastPedalRef.current = effective;
  }, [params.manualPedal, params.config, scorePedalActive, params.score.session.mode, params.score.appState.replayActive, params.score.loadedScore, params.audio, params.getActiveRecorder]);

  useEffect(() => {
    let raf = 0;

    const latestRunId = (): number => renderedSessionRunIdRef.current;

    const playBatch = (autoNotes: readonly AutoNoteAction[], scoreNow: number, now: number, runId: number) => {
      if (autoNotes.length === 0 || latestRunId() !== runId) {
        return;
      }
      const engine = paramsRef.current.audio.engineRef.current;
      if (engine === null) {
        return;
      }
      const p = paramsRef.current;
      const scheduled = scheduleAutoNotes({
        autoNotes, sessionRunId: runId, audioNow: now, scoreNow,
      });
      if (scheduled.scheduled.length === 0 || latestRunId() !== runId) {
        return;
      }
      const scheduler = getScheduler(engine);
      scheduler.playAutoNotes({
        schedules: scheduled.scheduled,
        recordingStartClock: p.getRecordingStartClock(),
      });
      scheduledDirtyRef.current = true;
      return scheduled;
    };

    const tick = (): void => {
      const p = paramsRef.current;
      const session = p.score.getSessionNow();
      const ls = p.score.loadedScore;
      const isReplay = p.score.appState.replayActive;
      const canRun = ls !== null && !isReplay;
      const now = p.clockNow();
      const isPlaying = session.status === ScoreTransportStatus.Playing;
      const isCountdownNow = p.score.appState.phase === AppPhase.ScoreCountdown || p.score.appState.countdownRequest !== null;

      // Auto 内建曲谱延音：sustainMode 为 Off 时也按同一份曲谱踏板时间线踩放；暂停/倒计时/回放/未加载均不踩。
      const scorePedalNow = canRun
        && (session.mode === FollowMode.Auto || p.config.sustainMode === SustainMode.Score)
        && isPlaying
        && !isCountdownNow
        && isScorePedalDownAt(scorePedalSegmentsRef.current, session.position);
      if (scorePedalNow !== lastScorePedalRef.current) {
        lastScorePedalRef.current = scorePedalNow;
        setScorePedalActive(scorePedalNow);
      }

      // 踏板由本运行时统一写引擎与录制器；回放期间完全交给回放调度器。
      if (!isReplay) {
        const effective = resolveEffectiveSustain({
          config: resolveSustainConfig(p.config, session.mode),
          manualPedal: p.manualPedal,
          scorePedal: scorePedalNow,
          scoreLoaded: ls !== null,
          replayActive: isReplay,
        });
        if (effective !== lastPedalRef.current || now % 0.1 < 0.02) {
          p.audio.setEnginePedal(effective);
          const rec = p.getActiveRecorder();
          if (rec !== null) {
            rec.recordPedal(effective);
          }
          lastPedalRef.current = effective;
        }
      }

      const canSchedule = canRun && isPlaying && !isCountdownNow;
      if (!canSchedule) {
        if (
          scheduledDirtyRef.current
          || clockLaunchedRef.current.size > 0
          || activeClockAutoRef.current.size > 0
          || waitStateRef.current !== null
        ) {
          cancelAllScheduledAuto(now);
          resetAutoTracking();
        }
      } else {
        const runId = renderedSessionRunIdRef.current;
        // 旧会话 tick 校验：sessionRunId 已变化但清理尚未完成时，本帧不排程。
        if (runId === activeSessionRunIdRef.current) {
          if (usesScoreClock(session.mode)) {
            const scoreNow = session.position;
            const horizonNotes = timedNotesRef.current.filter(
              (note) => note.end > scoreNow && note.start <= scoreNow + LOOKAHEAD_SECONDS,
            );
            if (session.mode === FollowMode.Auto) {
              // 自动演奏：逐音 start/end/velocity 直接生成，不经映射或 12 键限制；自动黑键/代弹不重复认领。
              const fresh = buildAutoPerformanceActions(horizonNotes)
                .filter((n) => !clockLaunchedRef.current.has(n.noteId));
              const result = playBatch(fresh, scoreNow, now, runId);
              if (result !== undefined) {
                for (const item of result.scheduled) {
                  clockLaunchedRef.current.add(item.noteId);
                  activeClockAutoRef.current.set(item.noteId, { pitch: item.pitch, endAt: item.endAt });
                }
              }
            } else if (horizonNotes.length > 0) {
              const targets: TargetNote[] = horizonNotes.map((note) => ({
                id: note.id,
                pitch: note.pitch,
                hand: note.hand,
                start: note.start,
                end: note.end,
                velocity: note.velocity,
              }));
              const horizonPlan = planAssistedTargets(targets, {
                config: p.config,
                mapping: p.mapping,
                followMode: FollowMode.Free,
                scoreLoaded: true,
                replayActive: false,
              });
              const fresh = horizonPlan.autoNotes.filter((n) => !clockLaunchedRef.current.has(n.noteId));
              const result = playBatch(fresh, scoreNow, now, runId);
              if (result !== undefined) {
                for (const item of result.scheduled) {
                  clockLaunchedRef.current.add(item.noteId);
                  activeClockAutoRef.current.set(item.noteId, { pitch: item.pitch, endAt: item.endAt });
                }
              }
            }
          }

          // 等待类模式（等待模式与区间练习）：成为当前目标时按音频时钟发声，全部自动完成后推进或循环。
          if (isWaitDrivenMode(session.mode) && session.targetIndex === renderedTargetIndexRef.current) {
            const groupPlan = planRef.current;
            const wsKey = `${runId}:${session.targetIndex}:${p.config.autoBlackKey}:${p.config.autoOutOfScope}:${p.config.autoTranspose}`;
            let ws = waitStateRef.current;
            if (ws === null || ws.key !== wsKey) {
              ws = { key: wsKey, launchedIds: new Set(), lastReleaseAt: null, advanced: false };
              waitStateRef.current = ws;
            }
            const toLaunch = groupPlan.autoNotes.filter((n) => !ws.launchedIds.has(n.noteId));
            if (toLaunch.length > 0) {
              const result = playBatch(toLaunch, session.position, now, runId);
              if (result !== undefined) {
                for (const item of result.scheduled) {
                  ws.launchedIds.add(item.noteId);
                  ws.lastReleaseAt = Math.max(ws.lastReleaseAt ?? 0, item.endAt);
                }
              }
            }

            const allAuto = groupPlan.requiredNoteIds.length === 0 && groupPlan.autoNotes.length > 0;
            if (
              allAuto
              && !ws.advanced
              && ws.lastReleaseAt !== null
              && now >= ws.lastReleaseAt
              && ws.launchedIds.size >= groupPlan.autoNotes.length
            ) {
              ws.advanced = true;
              p.score.advanceAutoGroup();
            }
          }
        }
      }

      // 维护正在发声的曲谱时钟自动音符视觉标记。
      if (!canSchedule) {
        if (activeClockAutoRef.current.size > 0) {
          activeClockAutoRef.current.clear();
        }
      } else {
        for (const [id, entry] of activeClockAutoRef.current) {
          if (entry.endAt < now) {
            activeClockAutoRef.current.delete(id);
          }
        }
      }
      const sounding = [...activeClockAutoRef.current.values()].map((entry) => entry.pitch);
      const soundingKey = [...new Set(sounding)].sort((a, b) => a - b).join(",");
      if (soundingKey !== soundingKeyRef.current) {
        soundingKeyRef.current = soundingKey;
        setSoundingAutoPitches(soundingKey === "" ? [] : soundingKey.split(",").map(Number));
      }

      raf = window.requestAnimationFrame(tick);
    };
    raf = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(raf);
    };
  }, [cancelAllScheduledAuto, getScheduler, resetAutoTracking]);

  const userTargetPitches = useMemo(() => {
    if (!canAssist || score.session.status === ScoreTransportStatus.Stopped) {
      return [];
    }
    return [...new Set(plan.userKeys.map((key) => key.pitch))];
  }, [canAssist, plan, score.session.status]);

  const autoNoteIds = useMemo(
    () => (canAssist ? new Set(plan.autoNotes.map((n) => n.noteId)) : new Set<number>()),
    [canAssist, plan],
  );
  const autoPitchSet = useMemo(() => {
    if (!canAssist || score.session.status !== ScoreTransportStatus.Playing || score.appState.followMode === FollowMode.Auto) {
      return new Set<number>();
    }
    return new Set(plan.autoNotes.map((n) => n.pitch));
  }, [canAssist, plan, score.session.status, score.appState.followMode]);

  const autoMarkerPitches = useMemo(() => {
    if (score.session.mode === FollowMode.Auto && score.session.status === ScoreTransportStatus.Playing) {
      return [...new Set(plan.autoNotes.map((n) => n.pitch))];
    }
    return [...new Set([...autoPitchSet, ...soundingAutoPitches])];
  }, [autoPitchSet, soundingAutoPitches, plan.autoNotes, score.session.mode, score.session.status]);

  const compensatedLabelByPitch = useMemo(() => {
    const map = new Map<number, string>();
    if (canAssist) {
      for (const key of plan.userKeys) {
        if (key.compensated) {
          map.set(key.pitch, key.code);
        }
      }
    }
    return map;
  }, [canAssist, plan]);
  const compensatedPitches = useMemo(() => new Set(compensatedLabelByPitch.keys()), [compensatedLabelByPitch]);

  const requiredNoteIds = useMemo(() => new Set(plan.requiredNoteIds), [plan]);
  const autoCompletedIds = useMemo(() => new Set(plan.autoNotes.map((n) => n.noteId)), [plan]);

  const userKeysRef = useRef(plan.userKeys);
  userKeysRef.current = plan.userKeys;
  const playingAutoSetRef = useRef(autoPitchSet);
  playingAutoSetRef.current = autoPitchSet;

  const resolvePressPitch = useCallback((code: string, defaultPitch: number): number => {
    const match = userKeysRef.current.find((key) => key.code === code);
    return match !== undefined ? match.pitch : defaultPitch;
  }, []);

  const shouldSuppressPitch = useCallback((pitch: number): boolean => {
    // 自动演奏允许用户同音加花（独立实例编号），倒计时中也不抑制手动弹奏。
    if (modeRef.current === FollowMode.Auto || countdownRef.current) {
      return false;
    }
    return playingAutoSetRef.current.has(pitch);
  }, []);

  const indicators = useMemo(() => {
    const base = getAssistIndicators({
      config,
      manualPedal: params.manualPedal,
      scorePedal: scorePedalActive,
      scoreLoaded,
      replayActive,
    });
    return {
      ...base,
      effectiveSustain: resolveEffectiveSustain({
        config: resolveSustainConfig(config, score.session.mode),
        manualPedal: params.manualPedal,
        scorePedal: scorePedalActive,
        scoreLoaded,
        replayActive,
      }),
    };
  }, [config, score.session.mode, params.manualPedal, scorePedalActive, scoreLoaded, replayActive]);

  const autoAlignOn = config.autoTranspose && canAssist;

  return {
    plan,
    alignment: plan.alignment,
    indicators,
    scorePedalActive,
    userTargetPitches,
    autoMarkerPitches,
    autoNoteIds,
    autoPitchSet,
    compensatedPitches,
    compensatedLabelByPitch,
    requiredNoteIds,
    autoCompletedIds,
    leftAuto: autoAlignOn,
    rightAuto: autoAlignOn,
    resolvePressPitch,
    shouldSuppressPitch,
  };
}
