import {
  CROSSFADE_SECONDS,
  MASTER_VOLUME_DEFAULT_GAIN,
  MASTER_VOLUME_DEFAULT_PERCENT,
  MASTER_VOLUME_SMOOTH_TIME_CONSTANT_SEC,
  MAX_VOICES,
  RELEASE_TAIL_SECONDS,
  masterVolumeGain,
  normalizeMasterVolumePercent,
} from "../core/index.ts";
import { selectSampleAsset, type LoadedSampleSet } from "./sample-set.ts";
import { PianoVoice, type VoiceStartParams } from "./voice.ts";

// 实时发声引擎：覆盖 88 键、同音重击、松开释放、踏板与最大同时发声数。

export interface PianoAudioEngineParams {
  readonly context: BaseAudioContext;
  readonly sampleSet: LoadedSampleSet;
  readonly destination?: AudioNode;
  readonly maxVoices?: number;
  readonly releaseTailSeconds?: number;
  readonly crossfadeSeconds?: number;
}

export interface NoteOnParams {
  readonly pitch: number;
  readonly velocity: number;
  readonly noteId: number;
  readonly when?: number;
  readonly sampleOffset?: number;
}

export interface NoteOffParams {
  readonly pitch: number;
  readonly noteId?: number;
  readonly when?: number;
}

export interface ScheduleAutoNoteParams {
  readonly pitch: number;
  readonly velocity: number;
  readonly noteId: number;
  readonly startAt: number;
  readonly endAt: number;
}

export interface SetMasterVolumeOptions {
  readonly immediate?: boolean;
}

const RETRIGGER_CROSSFADE_SECONDS = 0.02;

function isOfflineAudioContext(context: BaseAudioContext): boolean {
  return typeof (context as Partial<OfflineAudioContext>).startRendering === "function";
}

export class PianoAudioEngine {
  private readonly context: BaseAudioContext;
  private readonly sampleSet: LoadedSampleSet;
  private readonly masterGain: GainNode | null;
  private readonly voiceDestination: AudioNode;
  private masterVolumePercent = MASTER_VOLUME_DEFAULT_PERCENT;
  private readonly maxVoices: number;
  private readonly releaseTailSeconds: number;
  private readonly crossfadeSeconds: number;
  private readonly voices: PianoVoice[] = [];
  private readonly scheduledAutoNotes = new Map<number, { readonly voice: PianoVoice; readonly endAt: number }>();
  private pedalDown = false;

  constructor(params: PianoAudioEngineParams) {
    this.context = params.context;
    this.sampleSet = params.sampleSet;
    const destination = params.destination ?? params.context.destination;
    this.voiceDestination = destination;
    // 实时演奏经 masterGain 统一受控；离线导出自动旁路，保持与改动前音频图位级一致。
    const useMasterGain = !isOfflineAudioContext(params.context);
    this.masterGain = useMasterGain ? params.context.createGain() : null;
    if (this.masterGain !== null) {
      this.masterGain.channelCount = 2;
      this.masterGain.channelCountMode = "explicit";
      this.masterGain.gain.value = MASTER_VOLUME_DEFAULT_GAIN;
      this.masterGain.connect(destination);
    }
    this.maxVoices = params.maxVoices ?? MAX_VOICES;
    this.releaseTailSeconds = params.releaseTailSeconds ?? RELEASE_TAIL_SECONDS;
    this.crossfadeSeconds = params.crossfadeSeconds ?? CROSSFADE_SECONDS;
  }

  noteOn(params: NoteOnParams): PianoVoice | null {
    const when = params.when ?? this.context.currentTime;
    const asset = selectSampleAsset(this.sampleSet.assets, params.pitch, params.velocity);
    if (asset === null) {
      return null;
    }
    const buffer = this.sampleSet.buffers.get(`${asset.rootMidi}:${asset.velocityLayer}`);
    if (buffer === undefined) {
      return null;
    }
    this.crossfadeSamePitch(params.pitch, when);
    this.enforceVoiceLimit(when);
    const startParams: VoiceStartParams = {
      noteId: params.noteId,
      pitch: params.pitch,
      velocity: params.velocity,
      when,
      sampleOffset: params.sampleOffset ?? 0,
      rootMidi: asset.rootMidi,
    };
    const voice = new PianoVoice(this.context, startParams, buffer, this.masterGain ?? this.voiceDestination);
    this.voices.push(voice);
    return voice;
  }

  noteOff(params: NoteOffParams): void {
    const when = params.when ?? this.context.currentTime;
    const matches = this.voices.filter(
      (voice) => voice.pitch === params.pitch && (params.noteId === undefined || voice.noteId === params.noteId),
    );
    const target = params.noteId === undefined ? matches.at(-1) : matches[0];
    if (target === undefined) {
      return;
    }
    if (this.pedalDown) {
      target.releasedAt = when;
      target.sustainHeld = true;
      return;
    }
    target.release(when, this.releaseTailSeconds);
    this.removeVoice(target);
  }

  setPedal(down: boolean, when?: number): void {
    if (down) {
      this.pedalDown = true;
      return;
    }
    const time = when ?? this.context.currentTime;
    this.pedalDown = false;
    for (const voice of [...this.voices]) {
      if (voice.sustainHeld) {
        voice.release(time, this.releaseTailSeconds);
        this.removeVoice(voice);
      }
    }
  }

  /** 登记自动音符的未来开与关，保持 voice 可取消直到自然结束。 */
  scheduleAutoNote(params: ScheduleAutoNoteParams): PianoVoice | null {
    this.pruneScheduledAutoNotes(this.context.currentTime);
    const voice = this.noteOn({
      pitch: params.pitch,
      velocity: params.velocity,
      noteId: params.noteId,
      when: params.startAt,
    });
    if (voice === null) {
      return null;
    }
    voice.scheduleRelease(params.endAt, this.releaseTailSeconds);
    this.scheduledAutoNotes.set(params.noteId, { voice, endAt: params.endAt });
    return voice;
  }

  /** 清理已自然结束的预约自动音符。 */
  pruneScheduledAutoNotes(now: number): void {
    for (const [noteId, entry] of [...this.scheduledAutoNotes]) {
      if (entry.endAt + this.releaseTailSeconds <= now) {
        this.scheduledAutoNotes.delete(noteId);
        this.removeVoice(entry.voice);
      }
    }
  }

  /** 按 noteId 集合取消未来自动音符并释放已启动的 voice，返回受影响数量。 */
  cancelScheduledNotes(noteIds: ReadonlySet<number>, when?: number): number {
    const time = when ?? this.context.currentTime;
    this.pruneScheduledAutoNotes(time);
    let count = 0;
    for (const [noteId, entry] of [...this.scheduledAutoNotes]) {
      if (!noteIds.has(noteId)) {
        continue;
      }
      entry.voice.cancelAt(time);
      this.removeVoice(entry.voice);
      this.scheduledAutoNotes.delete(noteId);
      count += 1;
    }
    return count;
  }

  releaseAll(when?: number): void {
    const time = when ?? this.context.currentTime;
    for (const voice of [...this.voices]) {
      voice.release(time, this.releaseTailSeconds);
    }
    this.voices.length = 0;
    this.pedalDown = false;
  }

  getVoices(): readonly PianoVoice[] {
    return [...this.voices];
  }

  getPedalDown(): boolean {
    return this.pedalDown;
  }

  /** 设置整体音量：默认 20ms 平滑过渡，immediate 直接.setValueAtTime；离线旁路时不改音频图。 */
  setMasterVolume(percent: number, options: SetMasterVolumeOptions = {}): void {
    const normalized = normalizeMasterVolumePercent(percent);
    this.masterVolumePercent = normalized;
    if (this.masterGain === null) {
      return;
    }
    const gain = masterVolumeGain(normalized);
    const now = this.context.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    if (options.immediate === true) {
      this.masterGain.gain.setValueAtTime(gain, now);
    } else {
      this.masterGain.gain.setTargetAtTime(gain, now, MASTER_VOLUME_SMOOTH_TIME_CONSTANT_SEC);
    }
  }

  /** 返回当前目标百分比，供 UI 状态核对。 */
  getMasterVolumePercent(): number {
    return this.masterVolumePercent;
  }

  /** 重建已松开但仍受延音的 voice：按剩余衰减时间释放并移出活跃列表。 */
  applyDecay(voice: PianoVoice, when: number, remainingSeconds: number): void {
    voice.release(when, remainingSeconds);
    this.removeVoice(voice);
  }

  private crossfadeSamePitch(pitch: number, when: number): void {
    for (const voice of [...this.voices]) {
      if (voice.pitch === pitch) {
        voice.crossfade(when, this.crossfadeSeconds);
        this.removeVoice(voice);
      }
    }
  }

  private enforceVoiceLimit(when: number): void {
    if (this.voices.length < this.maxVoices) {
      return;
    }
    const released = this.voices
      .filter((voice) => voice.releasedAt !== null)
      .sort((a, b) => (a.releasedAt ?? 0) - (b.releasedAt ?? 0))[0];
    const victim = released ?? [...this.voices].sort((a, b) => a.startedAt - b.startedAt)[0];
    if (victim !== undefined) {
      victim.crossfade(when, RETRIGGER_CROSSFADE_SECONDS);
      this.removeVoice(victim);
    }
  }

  private removeVoice(voice: PianoVoice): void {
    const index = this.voices.indexOf(voice);
    if (index >= 0) {
      this.voices.splice(index, 1);
    }
  }
}
