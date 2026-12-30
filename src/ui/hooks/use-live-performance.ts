import { useCallback, useEffect, useRef, useState } from "react";
import type { RefObject } from "react";
import {
  Hand, SustainMode, computeEffectiveSustain, manualOctaveStep, resolveCodeToHandPitch,
} from "../../core/index.ts";
import type { SavedMapping, RuntimeAlignment } from "../../core/index.ts";
import { KeyboardInputController, PointerInputController } from "../../input/index.ts";
import type { PianoAudioController } from "./use-piano-audio.ts";

const DEFAULT_VELOCITY = 88;
const FIRST_LIVE_NOTE_ID = 100000;

interface InternalVoice {
  readonly pitch: number;
  readonly noteId: number;
  readonly velocity: number;
  sounding: boolean;
}

export interface LiveVoiceEvent {
  readonly action: "on" | "off";
  readonly voiceId: number;
  readonly pitch: number;
  readonly velocity: number;
}

export interface LivePerformanceParams {
  readonly mapping: SavedMapping;
  readonly onMappingChange: (next: SavedMapping) => void;
  readonly alignment: RuntimeAlignment;
  readonly sustainMode: SustainMode;
  readonly audio: PianoAudioController;
  readonly isPlayBlocked: () => boolean;
  readonly shouldSuppressKeyboard: () => boolean;
  readonly onLiveVoice?: (event: LiveVoiceEvent) => void;
  readonly onPedalChange?: (down: boolean) => void;
  readonly resolvePressPitch?: (code: string, defaultPitch: number, hand: Hand) => number;
  readonly onNoteStruck?: (pitch: number) => void;
  readonly onKeyReleased?: (pitch: number) => void;
}

export interface LivePerformanceController {
  readonly livePitches: ReadonlySet<number>;
  readonly manualPedal: boolean;
  readonly effectivePedal: boolean;
  readonly blurNoticeAt: number;
  readonly keybedRef: RefObject<HTMLDivElement | null>;
  readonly releaseAllLive: () => void;
}

function defaultEditableCheck(target: EventTarget | null): boolean {
  if (typeof HTMLElement === "undefined" || !(target instanceof HTMLElement)) {
    return false;
  }
  return target.isContentEditable
    || target instanceof HTMLInputElement
    || target instanceof HTMLTextAreaElement
    || target instanceof HTMLSelectElement;
}

/** 现场键盘/鼠标/保留键/手动踏板/失焦释放：通过 src/input 控制器与 core 映射接口驱动。 */
export function useLivePerformance(params: LivePerformanceParams): LivePerformanceController {
  const { audio, sustainMode } = params;
  const paramsRef = useRef(params);
  paramsRef.current = params;

  const [keyboardPitches, setKeyboardPitches] = useState<ReadonlyMap<string, number>>(new Map());
  const [pointerPitches, setPointerPitches] = useState<ReadonlySet<number>>(new Set());
  const [manualPedal, setManualPedal] = useState(false);
  const [blurNoticeAt, setBlurNoticeAt] = useState(0);

  const keybedRef = useRef<HTMLDivElement | null>(null);
  const nextNoteIdRef = useRef(FIRST_LIVE_NOTE_ID);
  const codeVoicesRef = useRef<Map<string, InternalVoice>>(new Map());
  const pointerVoicesRef = useRef<Map<number, InternalVoice[]>>(new Map());
  const manualPedalRef = useRef(false);

  const effectivePedal = computeEffectiveSustain({ manualPedal, mode: sustainMode, scorePedal: false });

  // 延音模式或手动空格变化时，通过 core 的叠加函数同步引擎踏板。
  const { setEnginePedal } = audio;
  const liveBlocked = params.isPlayBlocked();
  useEffect(() => {
    const nextPedal = computeEffectiveSustain({ manualPedal, mode: sustainMode, scorePedal: false });
    // 回放与导出锁定期间引擎踏板由回放调度器独占；解锁后恢复现场踏板状态。
    if (!paramsRef.current.isPlayBlocked()) {
      setEnginePedal(nextPedal);
    }
    paramsRef.current.onPedalChange?.(nextPedal);
  }, [manualPedal, sustainMode, setEnginePedal, audio.samplesReady, liveBlocked]);

  // 采样就绪后，只补发尚未送入引擎、且仍按住的现场音符（用 sounding 标记防重复）。
  useEffect(() => {
    const engine = audio.engineRef.current;
    if (!audio.samplesReady || engine === null) {
      return;
    }
    const emitIfNeeded = (voice: InternalVoice): void => {
      if (voice.sounding) {
        return;
      }
      voice.sounding = true;
      engine.noteOn({ pitch: voice.pitch, velocity: DEFAULT_VELOCITY, noteId: voice.noteId });
    };
    for (const voice of codeVoicesRef.current.values()) {
      emitIfNeeded(voice);
    }
    for (const list of pointerVoicesRef.current.values()) {
      for (const voice of list) {
        emitIfNeeded(voice);
      }
    }
  }, [audio.samplesReady, audio.engineRef]);

  const stopVoiceRecord = (voice: InternalVoice): void => {
    const engine = paramsRef.current.audio.engineRef.current;
    if (engine !== null && voice.sounding) {
      engine.noteOff({ pitch: voice.pitch, noteId: voice.noteId });
    }
    voice.sounding = false;
    paramsRef.current.onLiveVoice?.({ action: "off", voiceId: voice.noteId, pitch: voice.pitch, velocity: 0 });
    paramsRef.current.onKeyReleased?.(voice.pitch);
  };

  const startPitch = (pitch: number): InternalVoice => {
    const p = paramsRef.current;
    const engine = p.audio.engineRef.current;
    const voice: InternalVoice = {
      pitch,
      noteId: nextNoteIdRef.current++,
      velocity: DEFAULT_VELOCITY,
      sounding: engine !== null,
    };
    if (engine !== null) {
      engine.noteOn({ pitch, velocity: DEFAULT_VELOCITY, noteId: voice.noteId });
    }
    p.onLiveVoice?.({ action: "on", voiceId: voice.noteId, pitch, velocity: DEFAULT_VELOCITY });
    p.onNoteStruck?.(pitch);
    return voice;
  };

  const handleCodeDown = (code: string): void => {
    const p = paramsRef.current;
    if (p.isPlayBlocked() || codeVoicesRef.current.has(code)) {
      return;
    }
    void p.audio.ensureRunning();
    const resolved = resolveCodeToHandPitch(p.mapping, code, p.alignment);
    if (resolved === null) {
      return;
    }
    const pitch = p.resolvePressPitch !== undefined
      ? p.resolvePressPitch(code, resolved.pitch, resolved.hand)
      : resolved.pitch;
    const voice = startPitch(pitch);
    codeVoicesRef.current.set(code, voice);
    setKeyboardPitches((prev) => new Map(prev).set(code, pitch));
  };

  const handleCodeUp = (code: string): void => {
    const voice = codeVoicesRef.current.get(code);
    if (voice === undefined) {
      return;
    }
    codeVoicesRef.current.delete(code);
    stopVoiceRecord(voice);
    setKeyboardPitches((prev) => {
      const next = new Map(prev);
      next.delete(code);
      return next;
    });
  };

  const handleControl = (code: string, pressed: boolean): void => {
    const p = paramsRef.current;
    if (code === "Space") {
      if (pressed && p.isPlayBlocked()) {
        return;
      }
      if (pressed) {
        void p.audio.ensureRunning();
      }
      manualPedalRef.current = pressed;
      setManualPedal(pressed);
      return;
    }
    if (!pressed || p.isPlayBlocked()) {
      return;
    }
    if (code === "KeyQ" || code === "KeyE") {
      p.onMappingChange(manualOctaveStep(p.mapping, Hand.Left, code === "KeyQ" ? -1 : 1));
      return;
    }
    if (code === "Comma" || code === "Period") {
      p.onMappingChange(manualOctaveStep(p.mapping, Hand.Right, code === "Comma" ? -1 : 1));
    }
  };

  const releaseAllLive = useCallback((): void => {
    for (const voice of [...codeVoicesRef.current.values()]) {
      stopVoiceRecord(voice);
    }
    for (const list of [...pointerVoicesRef.current.values()]) {
      for (const voice of [...list]) {
        stopVoiceRecord(voice);
      }
    }
    codeVoicesRef.current.clear();
    pointerVoicesRef.current.clear();
    setKeyboardPitches(new Map());
    setPointerPitches(new Set());
    manualPedalRef.current = false;
    setManualPedal(false);
    paramsRef.current.audio.releaseAllSounds();
  }, []);

  const handleWindowBlur = useCallback((): void => {
    releaseAllLive();
    setBlurNoticeAt(Date.now());
  }, [releaseAllLive]);

  useEffect(() => {
    const controller = new KeyboardInputController({
      target: window,
      onNoteOn: handleCodeDown,
      onNoteOff: handleCodeUp,
      onControl: handleControl,
      onBlur: handleWindowBlur,
      isEditableTarget: (target) => {
        if (paramsRef.current.shouldSuppressKeyboard()) {
          return true;
        }
        return defaultEditableCheck(target);
      },
    });
    controller.attach();
    const onVisibility = (): void => {
      if (document.hidden) {
        handleWindowBlur();
      }
    };
    window.addEventListener("blur", handleWindowBlur);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      controller.detach();
      window.removeEventListener("blur", handleWindowBlur);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [handleWindowBlur]);

  useEffect(() => {
    const container = keybedRef.current;
    if (container === null) {
      return;
    }
    const pointer = new PointerInputController({
      container,
      onNoteOn: (pitch) => {
        const p = paramsRef.current;
        if (p.isPlayBlocked()) {
          return;
        }
        void p.audio.ensureRunning();
        const voice = startPitch(pitch);
        const list = pointerVoicesRef.current.get(pitch) ?? [];
        list.push(voice);
        pointerVoicesRef.current.set(pitch, list);
        setPointerPitches(new Set(pointerVoicesRef.current.keys()));
      },
      onNoteOff: (pitch) => {
        const list = pointerVoicesRef.current.get(pitch);
        if (list === undefined || list.length === 0) {
          return;
        }
        const voice = list.pop();
        if (voice !== undefined) {
          stopVoiceRecord(voice);
        }
        if (list.length === 0) {
          pointerVoicesRef.current.delete(pitch);
        }
        setPointerPitches(new Set(pointerVoicesRef.current.keys()));
      },
    });
    pointer.attach();
    return () => pointer.detach();
  }, []);

  const livePitches = new Set<number>([...keyboardPitches.values(), ...pointerPitches]);

  return {
    livePitches,
    manualPedal,
    effectivePedal,
    blurNoticeAt,
    keybedRef,
    releaseAllLive,
  };
}
