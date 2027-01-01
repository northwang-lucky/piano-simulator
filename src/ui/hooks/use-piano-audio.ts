import { useCallback, useEffect, useRef, useState } from "react";
import { PianoAudioEngine, loadSampleSet, SampleLoadError } from "../../audio/index.ts";
import type { LoadedSampleSet } from "../../audio/index.ts";
import {
  MASTER_VOLUME_DEFAULT_PERCENT, MASTER_VOLUME_MAX_PERCENT, MASTER_VOLUME_MIN_PERCENT, normalizeMasterVolumePercent,
} from "../../core/index.ts";
import { loadMasterVolumePercent, saveMasterVolumePercent } from "../../storage/index.ts";

type AudioContextConstructor = new (contextOptions?: AudioContextOptions) => AudioContext;

// 采样原始字节缓存：避免开发模式 StrictMode 双挂载重复下载同一批自托管 Ogg。
// decodeAudioData 会 detach 传入的 ArrayBuffer，因此每次返回 slice(0) 副本，失败时不缓存拒绝态。
const sampleBytesCache = new Map<string, Promise<ArrayBuffer>>();

function cachedSampleFetcher(url: string): Promise<ArrayBuffer> {
  let pending = sampleBytesCache.get(url);
  if (pending === undefined) {
    pending = fetch(url).then(async (response) => {
      if (!response.ok) {
        throw new Error(`采样加载失败：${url}（HTTP ${response.status}）`);
      }
      return response.arrayBuffer();
    });
    sampleBytesCache.set(url, pending);
    pending.catch(() => sampleBytesCache.delete(url));
  }
  return pending.then((bytes) => bytes.slice(0));
}

function resolveAudioContextConstructor(): AudioContextConstructor | null {
  if (typeof window === "undefined") {
    return null;
  }
  const withWebkit = window as Window & { readonly webkitAudioContext?: AudioContextConstructor };
  return window.AudioContext ?? withWebkit.webkitAudioContext ?? null;
}

export interface SampleProgress {
  readonly loaded: number;
  readonly total: number;
}

export interface PianoAudioController {
  /** 浏览器不支持 Web Audio 时整页阻断（设计 A-14）。 */
  readonly audioSupported: boolean;
  readonly contextState: string;
  readonly engineRef: React.RefObject<PianoAudioEngine | null>;
  readonly contextRef: React.RefObject<AudioContext | null>;
  readonly sampleSetRef: React.RefObject<LoadedSampleSet | null>;
  readonly samplesReady: boolean;
  readonly loadProgress: SampleProgress | null;
  readonly loadError: string | null;
  readonly resumeError: string | null;
  readonly ensureRunning: () => Promise<boolean>;
  readonly retryLoadSamples: () => void;
  readonly setEnginePedal: (down: boolean) => void;
  readonly releaseAllSounds: () => void;
  readonly redetectAudio: () => void;
  /** 当前整体音量百分比（0–200），静音为 0。 */
  readonly masterVolumePercent: number;
  /** 设置整体音量：更新 ref/state 并对现有引擎平滑生效，非零立即持久化，0% 不写存储。 */
  readonly setMasterVolumePercent: (percent: number) => void;
  /** 切换静音：非零时记为恢复目标并置 0，0% 时恢复最近非零值。 */
  readonly toggleMasterMute: () => void;
}

/** 音频生命周期：只在浏览器支持时创建 AudioContext，采样自托管异步加载，真实手势里 resume。 */
export function usePianoAudio(): PianoAudioController {
  const [constructorAvailable, setConstructorAvailable] = useState<boolean>(() => resolveAudioContextConstructor() !== null);
  const [contextState, setContextState] = useState<string>("suspended");
  const [samplesReady, setSamplesReady] = useState(false);
  const [loadProgress, setLoadProgress] = useState<SampleProgress | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [resumeError, setResumeError] = useState<string | null>(null);
  const [loadAttempt, setLoadAttempt] = useState(0);
  // 惰性初始化只读一次本地非零音量偏好；ref 始终保存最新目标百分比供异步采样完成时读取。
  const [masterVolumePercent, setMasterVolumePercentState] = useState<number>(() => loadMasterVolumePercent());
  const masterVolumePercentRef = useRef<number>(masterVolumePercent);
  const lastNonZeroPercentRef = useRef<number>(
    masterVolumePercent > MASTER_VOLUME_MIN_PERCENT ? masterVolumePercent : MASTER_VOLUME_DEFAULT_PERCENT,
  );

  const contextRef = useRef<AudioContext | null>(null);
  const engineRef = useRef<PianoAudioEngine | null>(null);
  const sampleSetRef = useRef<LoadedSampleSet | null>(null);
  const pedalRef = useRef(false);

  useEffect(() => {
    const Ctor = resolveAudioContextConstructor();
    if (Ctor === null) {
      setConstructorAvailable(false);
      return;
    }
    setConstructorAvailable(true);
    setSamplesReady(false);
    setLoadError(null);
    setLoadProgress(null);

    let context: AudioContext;
    try {
      context = new Ctor({ latencyHint: "interactive" });
    } catch (cause) {
      setLoadError(`AudioContext 创建失败：${cause instanceof Error ? cause.message : String(cause)}`);
      return;
    }
    contextRef.current = context;
    setContextState(context.state);
    const handleStateChange = (): void => setContextState(context.state);
    context.addEventListener("statechange", handleStateChange);

    let cancelled = false;
    loadSampleSet({
      context,
      fetcher: cachedSampleFetcher,
      onProgress: (loaded, total) => {
        if (!cancelled) {
          setLoadProgress({ loaded, total });
        }
      },
    })
      .then((sampleSet) => {
        if (cancelled || context.state === "closed") {
          return;
        }
        sampleSetRef.current = sampleSet;
        const engine = new PianoAudioEngine({ context, sampleSet });
        // 新引擎先按最新 ref 立即对齐总音量，再置 samplesReady，避免采样延迟加载期间先按默认音量冲一声。
        engine.setMasterVolume(masterVolumePercentRef.current, { immediate: true });
        engineRef.current = engine;
        engine.setPedal(pedalRef.current);
        setSamplesReady(true);
      })
      .catch((cause: unknown) => {
        if (cancelled) {
          return;
        }
        const message = cause instanceof SampleLoadError
          ? cause.message
          : `采样加载失败：${cause instanceof Error ? cause.message : String(cause)}`;
        setLoadError(message);
      });

    return () => {
      cancelled = true;
      context.removeEventListener("statechange", handleStateChange);
      engineRef.current?.releaseAll();
      engineRef.current = null;
      sampleSetRef.current = null;
      contextRef.current = null;
      if (context.state !== "closed") {
        void context.close().catch(() => undefined);
      }
    };
  }, [loadAttempt]);

  const ensureRunning = useCallback(async (): Promise<boolean> => {
    const context = contextRef.current;
    if (context === null) {
      return false;
    }
    if (context.state === "running") {
      setResumeError(null);
      return true;
    }
    try {
      await context.resume();
      const stateAfter: string = context.state;
      const running = stateAfter === "running";
      setResumeError(running ? null : "音频输出尚未启动，请点击琴键或按钮重试");
      return running;
    } catch (cause) {
      setResumeError(`浏览器拒绝恢复音频：${cause instanceof Error ? cause.message : String(cause)}`);
      return false;
    }
  }, []);

  const retryLoadSamples = useCallback(() => {
    setLoadAttempt((value) => value + 1);
  }, []);

  const setEnginePedal = useCallback((down: boolean) => {
    pedalRef.current = down;
    engineRef.current?.setPedal(down);
  }, []);

  const releaseAllSounds = useCallback(() => {
    pedalRef.current = false;
    engineRef.current?.releaseAll();
  }, []);

  // 只更新 ref/state 与现有引擎平滑增益（setTargetAtTime 在引擎内完成），绝不重建 AudioContext 或引擎。
  const setMasterVolumePercent = useCallback((percent: number): void => {
    const next = normalizeMasterVolumePercent(percent);
    masterVolumePercentRef.current = next;
    setMasterVolumePercentState(next);
    engineRef.current?.setMasterVolume(next);
    if (next > MASTER_VOLUME_MIN_PERCENT) {
      lastNonZeroPercentRef.current = next;
      saveMasterVolumePercent(next);
    }
  }, []);

  const toggleMasterMute = useCallback((): void => {
    const current = masterVolumePercentRef.current;
    if (current > MASTER_VOLUME_MIN_PERCENT) {
      lastNonZeroPercentRef.current = current;
      setMasterVolumePercent(MASTER_VOLUME_MIN_PERCENT);
      return;
    }
    const normalizedRestore = normalizeMasterVolumePercent(lastNonZeroPercentRef.current);
    const restore = normalizedRestore >= 1 && normalizedRestore <= MASTER_VOLUME_MAX_PERCENT
      ? normalizedRestore
      : MASTER_VOLUME_DEFAULT_PERCENT;
    setMasterVolumePercent(restore);
  }, [setMasterVolumePercent]);

  const redetectAudio = useCallback(() => {
    setConstructorAvailable(resolveAudioContextConstructor() !== null);
    setLoadAttempt((value) => value + 1);
  }, []);

  return {
    audioSupported: constructorAvailable,
    contextState,
    engineRef,
    contextRef,
    sampleSetRef,
    samplesReady,
    loadProgress,
    loadError,
    resumeError,
    ensureRunning,
    retryLoadSamples,
    setEnginePedal,
    releaseAllSounds,
    redetectAudio,
    masterVolumePercent,
    setMasterVolumePercent,
    toggleMasterMute,
  };
}
