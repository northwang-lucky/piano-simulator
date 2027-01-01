import { CROSSFADE_SECONDS, RELEASE_TAIL_SECONDS } from "../core/index.ts";
import { playbackRateFor } from "./sample-set.ts";

// 单个发声 voice：采样源 + 增益包络，支持松开释放与同音重击交叉淡出。

const ATTACK_SECONDS = 0.005;
const DECAY_SECONDS = 0.3;
const SUSTAIN_LEVEL_RATIO = 0.7;
const MAX_GAIN = 0.5;

export interface VoiceStartParams {
  readonly noteId: number;
  readonly pitch: number;
  readonly velocity: number;
  readonly when: number;
  readonly sampleOffset: number;
  readonly rootMidi: number;
}

export class PianoVoice {
  readonly noteId: number;
  readonly pitch: number;
  readonly velocity: number;
  readonly startedAt: number;
  readonly source: AudioBufferSourceNode;
  readonly gain: GainNode;
  releasedAt: number | null = null;
  sustainHeld = false;

  private readonly peakGain: number;
  private stopped = false;
  private cancelDisabled = false;

  constructor(
    private readonly context: BaseAudioContext,
    params: VoiceStartParams,
    buffer: AudioBuffer,
    destination: AudioNode,
  ) {
    this.noteId = params.noteId;
    this.pitch = params.pitch;
    this.velocity = params.velocity;
    this.startedAt = params.when;
    this.peakGain = MAX_GAIN * (Math.min(127, Math.max(1, params.velocity)) / 127) ** 1.5;

    this.source = context.createBufferSource();
    this.source.buffer = buffer;
    this.source.playbackRate.value = playbackRateFor(params.pitch, params.rootMidi);
    this.gain = context.createGain();
    this.gain.gain.setValueAtTime(0, params.when);
    this.gain.gain.linearRampToValueAtTime(this.peakGain, params.when + ATTACK_SECONDS);
    this.gain.gain.linearRampToValueAtTime(
      this.peakGain * SUSTAIN_LEVEL_RATIO,
      params.when + ATTACK_SECONDS + DECAY_SECONDS,
    );
    this.source.connect(this.gain);
    this.gain.connect(destination);
    const duration = buffer.duration / this.source.playbackRate.value;
    const offset = Math.min(params.sampleOffset, Math.max(0, duration - 0.001));
    if (duration > 0) {
      this.source.start(params.when, offset);
    }
  }

  release(when: number, releaseSeconds = RELEASE_TAIL_SECONDS): void {
    if (this.stopped) {
      return;
    }
    this.stopped = true;
    this.cancelDisabled = true;
    this.releasedAt = when;
    const gainParam = this.gain.gain;
    gainParam.cancelScheduledValues(when);
    gainParam.setValueAtTime(this.peakGain * SUSTAIN_LEVEL_RATIO, when);
    gainParam.linearRampToValueAtTime(0, when + releaseSeconds);
    this.source.stop(when + releaseSeconds);
  }

  crossfade(when: number, fadeSeconds = CROSSFADE_SECONDS): void {
    if (this.stopped) {
      return;
    }
    this.stopped = true;
    this.cancelDisabled = true;
    this.releasedAt = when;
    const gainParam = this.gain.gain;
    gainParam.cancelScheduledValues(when);
    gainParam.setValueAtTime(this.peakGain * SUSTAIN_LEVEL_RATIO, when);
    gainParam.linearRampToValueAtTime(0, when + fadeSeconds);
    this.source.stop(when + fadeSeconds);
  }

  /** 预约未来的释放时刻，仍允许会话取消提前止住。 */
  scheduleRelease(when: number, releaseSeconds = RELEASE_TAIL_SECONDS): void {
    if (this.stopped) {
      return;
    }
    this.stopped = true;
    this.releasedAt = when;
    const gainParam = this.gain.gain;
    gainParam.cancelScheduledValues(when);
    gainParam.setValueAtTime(this.peakGain * SUSTAIN_LEVEL_RATIO, when);
    gainParam.linearRampToValueAtTime(0, when + releaseSeconds);
    this.source.stop(when + releaseSeconds);
  }

  /** 取消会话自动音符：未来启动直接止住，已启动则快速淡出释放。 */
  cancelAt(when: number, fadeSeconds = CROSSFADE_SECONDS): void {
    if (this.cancelDisabled) {
      return;
    }
    this.cancelDisabled = true;
    this.stopped = true;
    this.releasedAt = when;
    const gainParam = this.gain.gain;
    gainParam.cancelScheduledValues(when);
    if (when < this.startedAt) {
      gainParam.setValueAtTime(0, when);
      this.source.stop(when);
      return;
    }
    gainParam.setValueAtTime(this.peakGain * SUSTAIN_LEVEL_RATIO, when);
    gainParam.linearRampToValueAtTime(0, when + fadeSeconds);
    this.source.stop(when + fadeSeconds);
  }
}
