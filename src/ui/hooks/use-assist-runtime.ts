import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  LOOKAHEAD_SECONDS, RELEASE_TAIL_SECONDS, SustainMode,
  computeScorePedalTimeline, isScorePedalDownAt,
} from "../../core/index.ts";
import type { RuntimeAlignment, SavedMapping, TargetNote } from "../../core/index.ts";
import {
  FollowMode, ScoreTransportStatus, getAssistIndicators, getCurrentTargetGroup,
  planAssistedTargets, resolveEffectiveSustain, scheduleAutoNotes,
} from "../../app/index.ts";
import type {
  AssistConfig, AssistIndicators, AssistPlanResult,
} from "../../app/index.ts";
import { AssistAudioScheduler, EventRecorder } from "../../audio/index.ts";
import type { PianoAudioController } from "./use-piano-audio.ts";
import type { ScoreController } from "./use-score-controller.ts";

type AutoScheduleEntry = { readonly pitch: number; readonly endAt: number };

interface WaitGroupScheduleState {
  readonly key: string;
  readonly launchedIds: Set<number>;
  lastReleaseAt: number | null;
  advanced: boolean;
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

/** 阶段 D 辅助运行时：调用 app 的纯规划/踏板/排程函数与 audio 的 AssistAudioScheduler 执行自动发声和录制，UI 不自写分配算法。 */
export function useAssistRuntime(params: AssistRuntimeParams): AssistRuntimeController {
  const paramsRef = useRef(params);
  paramsRef.current = params;
  const mappingRef = useRef(params.mapping);
  mappingRef.current = params.mapping;

  const { config, score } = params;
  const loadedScore = score.loadedScore;
  const replayActive = score.appState.replayActive;
  const scoreLoaded = loadedScore !== null;
  const canAssist = scoreLoaded && !replayActive;

  const velocityById = useMemo(
    () => new Map((loadedScore?.score.notes ?? []).map((note) => [note.id, note.velocity])),
    [loadedScore?.score],
  );

  const currentGroup = getCurrentTargetGroup(score.session, score.groups);
  const targetNotes = useMemo<readonly TargetNote[]>(() => {
    if (currentGroup === null) {
      return [];
    }
    return currentGroup.notes.map((note) => ({
      id: note.id,
      pitch: note.pitch,
      hand: note.hand,
      start: currentGroup.start,
      end: currentGroup.end,
      velocity: velocityById.get(note.id) ?? 80,
    }));
  }, [currentGroup, velocityById]);

  const targetKey = targetNotes.map((t) => `${t.id}:${t.pitch}:${t.hand}:${t.start}:${t.end}`).join(";");

  // 自动对齐按目标计算：手动八度偏移不放入依赖，保证当前目标内手动调整有效，下一目标自动对齐再次接管（PLAN 4.2）。
  const plan = useMemo<AssistPlanResult>(() => {
    const inputs: readonly TargetNote[] = canAssist ? targetNotes : [];
    return planAssistedTargets(inputs, {
      config,
      mapping: mappingRef.current,
      followMode: score.appState.followMode,
      scoreLoaded: canAssist,
      replayActive,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 有意排除 manualOctaveOffset，见上方注释
  }, [
    targetKey,
    score.session.targetIndex,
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

  // 曲谱延音只按当前选中轨道或声部的音符时间与停顿计算。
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
  const velocityByIdRef = useRef(velocityById);
  velocityByIdRef.current = velocityById;

  const freeLaunchedRef = useRef<Set<number>>(new Set());
  const activeFreeAutoRef = useRef<Map<number, AutoScheduleEntry>>(new Map());
  const waitStateRef = useRef<WaitGroupScheduleState | null>(null);
  const idleRecorderRef = useRef<EventRecorder | null>(null);
  const lastPedalRef = useRef<boolean | null>(null);
  const lastScorePedalRef = useRef(false);
  const soundingKeyRef = useRef("");

  const [scorePedalActive, setScorePedalActive] = useState(false);
  const [soundingAutoPitches, setSoundingAutoPitches] = useState<readonly number[]>([]);

  // 新一轮跟弹（开始、重开、切换模式、换曲谱）或进出回放时清空已触发集合，保证新一轮可正常触发且回放不重算。
  useEffect(() => {
    freeLaunchedRef.current.clear();
    activeFreeAutoRef.current.clear();
    waitStateRef.current = null;
    soundingKeyRef.current = "";
    setSoundingAutoPitches([]);
  }, [score.sessionRunId, replayActive]);

  // 手动空格按下的瞬间立即同步一次踏板，无需等下一帧。
  useEffect(() => {
    if (params.score.appState.replayActive) {
      return;
    }
    const effective = resolveEffectiveSustain({
      config: params.config,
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
  }, [params.manualPedal, params.config, scorePedalActive, params.score.appState.replayActive, params.score.loadedScore, params.audio, params.getActiveRecorder]);

  useEffect(() => {
    let raf = 0;
    const tick = (): void => {
      const p = paramsRef.current;
      const session = p.score.getSessionNow();
      const ls = p.score.loadedScore;
      const isReplay = p.score.appState.replayActive;
      const canRun = ls !== null && !isReplay;
      const now = p.clockNow();
      const isPlaying = session.status === ScoreTransportStatus.Playing;

      const scorePedalNow = canRun
        && p.config.sustainMode === SustainMode.Score
        && isPlaying
        && isScorePedalDownAt(scorePedalSegmentsRef.current, session.position);
      if (scorePedalNow !== lastScorePedalRef.current) {
        lastScorePedalRef.current = scorePedalNow;
        setScorePedalActive(scorePedalNow);
      }

      // 踏板由本运行时统一写引擎与录制器；回放期间完全交给回放调度器。
      if (!isReplay) {
        const effective = resolveEffectiveSustain({
          config: p.config,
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

      if (canRun && isPlaying && session.mode === FollowMode.Free) {
        const scoreNow = session.position;
        const horizonNotes = timedNotesRef.current.filter(
          (note) => note.end > scoreNow && note.start <= scoreNow + LOOKAHEAD_SECONDS,
        );
        if (horizonNotes.length > 0 && p.audio.engineRef.current !== null) {
          const targets: TargetNote[] = horizonNotes.map((note) => ({
            id: note.id,
            pitch: note.pitch,
            hand: note.hand,
            start: note.start,
            end: note.end,
            velocity: velocityByIdRef.current.get(note.id) ?? 80,
          }));
          const horizonPlan = planAssistedTargets(targets, {
            config: p.config,
            mapping: p.mapping,
            followMode: FollowMode.Free,
            scoreLoaded: true,
            replayActive: false,
          });
          const fresh = horizonPlan.autoNotes.filter((n) => !freeLaunchedRef.current.has(n.noteId));
          if (fresh.length > 0) {
            const scheduled = scheduleAutoNotes({ autoNotes: fresh, audioNow: now, scoreNow });
            const recorder = p.getActiveRecorder();
            if (idleRecorderRef.current === null) {
              idleRecorderRef.current = new EventRecorder({ clock: () => paramsRef.current.clockNow() });
            }
            const scheduler = new AssistAudioScheduler({
              engine: p.audio.engineRef.current,
              recorder: recorder ?? idleRecorderRef.current,
            });
            scheduler.playAutoNotes({
              schedules: scheduled.scheduled,
              recordingStartClock: p.getRecordingStartClock(),
            });
            for (const item of scheduled.scheduled) {
              freeLaunchedRef.current.add(item.noteId);
              activeFreeAutoRef.current.set(item.noteId, { pitch: item.pitch, endAt: item.endAt });
            }
          }
        }
      }

      // 维护正在发声的自由跟弹自动音符视觉标记
      if (!canRun || !isPlaying) {
        if (activeFreeAutoRef.current.size > 0) {
          activeFreeAutoRef.current.clear();
        }
      } else {
        for (const [id, entry] of activeFreeAutoRef.current) {
          if (entry.endAt < now) {
            activeFreeAutoRef.current.delete(id);
          }
        }
      }
      const sounding = [...activeFreeAutoRef.current.values()].map((entry) => entry.pitch);
      const soundingKey = [...new Set(sounding)].sort((a, b) => a - b).join(",");
      if (soundingKey !== soundingKeyRef.current) {
        soundingKeyRef.current = soundingKey;
        setSoundingAutoPitches(soundingKey === "" ? [] : soundingKey.split(",").map(Number));
      }

      // 等待模式自动音符：成为当前目标时用实际音频时钟开始，按谱面时值保持与释放；全部自动时在最后释放点推进。
      if (canRun && isPlaying && session.mode === FollowMode.Wait && session.targetIndex === renderedTargetIndexRef.current) {
        const groupPlan = planRef.current;
        const wsKey = `${p.score.sessionRunId}:${session.targetIndex}:${p.config.autoBlackKey}:${p.config.autoOutOfScope}:${p.config.autoTranspose}`;
        let ws = waitStateRef.current;
        if (ws === null || ws.key !== wsKey) {
          ws = { key: wsKey, launchedIds: new Set(), lastReleaseAt: null, advanced: false };
          waitStateRef.current = ws;
        }
        const toLaunch = groupPlan.autoNotes.filter((n) => !ws.launchedIds.has(n.noteId));
        if (toLaunch.length > 0 && p.audio.engineRef.current !== null) {
          const scheduled = scheduleAutoNotes({ autoNotes: toLaunch, audioNow: now, scoreNow: session.position });
          if (idleRecorderRef.current === null) {
            idleRecorderRef.current = new EventRecorder({ clock: () => paramsRef.current.clockNow() });
          }
          const scheduler = new AssistAudioScheduler({
            engine: p.audio.engineRef.current,
            recorder: p.getActiveRecorder() ?? idleRecorderRef.current,
          });
          scheduler.playAutoNotes({
            schedules: scheduled.scheduled,
            recordingStartClock: p.getRecordingStartClock(),
          });
          for (const item of scheduled.scheduled) {
            ws.launchedIds.add(item.noteId);
            ws.lastReleaseAt = Math.max(ws.lastReleaseAt ?? 0, item.endAt);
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

      raf = window.requestAnimationFrame(tick);
    };
    raf = window.requestAnimationFrame(tick);
    return () => {
      window.cancelAnimationFrame(raf);
    };
  }, []);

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
    if (!canAssist || score.session.status !== ScoreTransportStatus.Playing) {
      return new Set<number>();
    }
    return new Set(plan.autoNotes.map((n) => n.pitch));
  }, [canAssist, plan, score.session.status]);

  const autoMarkerPitches = useMemo(
    () => [...new Set([...autoPitchSet, ...soundingAutoPitches])],
    [autoPitchSet, soundingAutoPitches],
  );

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
    return playingAutoSetRef.current.has(pitch);
  }, []);

  const indicators = useMemo(() => getAssistIndicators({
    config,
    manualPedal: params.manualPedal,
    scorePedal: scorePedalActive,
    scoreLoaded,
    replayActive,
  }), [config, params.manualPedal, scorePedalActive, scoreLoaded, replayActive]);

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
