import { describe, expect, it } from "vitest";
import { SAMPLE_ASSETS } from "../../src/assets/sample-manifest.ts";
import { PianoAudioEngine } from "../../src/audio/engine.ts";
import { playbackRateFor, selectSampleAsset, type LoadedSampleSet } from "../../src/audio/sample-set.ts";
import { MIDI_MAX, MIDI_MIN } from "../../src/core/index.ts";

class FakeParam {
  value = 0;
  readonly calls: string[] = [];
  setValueAtTime(value: number, when: number): void {
    this.value = value;
    this.calls.push(`set:${value}:${when}`);
  }
  linearRampToValueAtTime(value: number, when: number): void {
    this.value = value;
    this.calls.push(`ramp:${value}:${when}`);
  }
  cancelScheduledValues(when: number): void {
    this.calls.push(`cancel:${when}`);
  }
}

class FakeBufferSource {
  buffer: AudioBuffer | null = null;
  playbackRate = new FakeParam();
  started: { when: number; offset: number } | null = null;
  stoppedAt: number | null = null;
  connect(): void {}
  start(when: number, offset = 0): void {
    this.started = { when, offset };
  }
  stop(when: number): void {
    this.stoppedAt = when;
  }
}

class FakeGainNode {
  gain = new FakeParam();
  connect(): void {}
}

class FakeContext {
  currentTime = 0;
  destination = new FakeGainNode();
  createGain(): FakeGainNode { return new FakeGainNode(); }
  createBufferSource(): FakeBufferSource { return new FakeBufferSource(); }
}

function createSampleSet(): LoadedSampleSet {
  const buffers = new Map<string, AudioBuffer>();
  for (const asset of SAMPLE_ASSETS) {
    buffers.set(`${asset.rootMidi}:${asset.velocityLayer}`, { duration: 3 } as AudioBuffer);
  }
  return { assets: SAMPLE_ASSETS, roots: [...new Set(SAMPLE_ASSETS.map((a) => a.rootMidi))], buffers };
}

function createEngine(maxVoices = 96): { engine: PianoAudioEngine; context: FakeContext } {
  const context = new FakeContext();
  const engine = new PianoAudioEngine({
    context: context as unknown as BaseAudioContext,
    sampleSet: createSampleSet(),
    destination: context.destination as unknown as AudioNode,
    maxVoices,
  });
  return { engine, context };
}

describe("采样选择与音高覆盖", () => {
  it("30 个根音 × 2 力度层覆盖 88 键，移调比例不超过一个半音半", () => {
    expect(SAMPLE_ASSETS).toHaveLength(60);
    for (let pitch = MIDI_MIN; pitch <= MIDI_MAX; pitch += 1) {
      for (const velocity of [40, 100]) {
        const asset = selectSampleAsset(SAMPLE_ASSETS, pitch, velocity);
        expect(asset).not.toBeNull();
        const rate = playbackRateFor(pitch, asset?.rootMidi ?? 0);
        expect(Math.abs(pitch - (asset?.rootMidi ?? 0))).toBeLessThanOrEqual(1.5);
        expect(rate).toBeGreaterThan(0.3);
        expect(rate).toBeLessThan(3);
      }
    }
    expect(selectSampleAsset(SAMPLE_ASSETS, 20, 80)).toBeNull();
    expect(selectSampleAsset(SAMPLE_ASSETS, 109, 80)).toBeNull();
    expect(selectSampleAsset(SAMPLE_ASSETS, 60, 30)?.velocityLayer).toBe(3);
    expect(selectSampleAsset(SAMPLE_ASSETS, 60, 100)?.velocityLayer).toBe(9);
  });
});

describe("实时发声引擎", () => {
  it("同音重击新建 voice 并交叉淡出旧 voice", () => {
    const { engine, context } = createEngine();
    const first = engine.noteOn({ pitch: 60, velocity: 80, noteId: 1 });
    expect(first).not.toBeNull();
    expect(engine.getVoices()).toHaveLength(1);
    context.currentTime = 0.1;
    const second = engine.noteOn({ pitch: 60, velocity: 100, noteId: 2 });
    expect(second).not.toBeNull();
    expect(second?.noteId).toBe(2);
    expect((first?.source as unknown as FakeBufferSource).stoppedAt).toBeCloseTo(0.13);
    expect(engine.getVoices()).toHaveLength(1);
  });

  it("松开释放与踏板保持：踏板按下时标记延音，抬起时统一释放", () => {
    const { engine, context } = createEngine();
    engine.noteOn({ pitch: 60, velocity: 80, noteId: 1 });
    engine.setPedal(true);
    engine.noteOff({ pitch: 60, noteId: 1 });
    const sustained = engine.getVoices()[0];
    expect(sustained?.sustainHeld).toBe(true);
    expect((sustained?.source as unknown as FakeBufferSource).stoppedAt).toBeNull();

    context.currentTime = 0.5;
    engine.setPedal(false);
    expect(engine.getVoices()).toHaveLength(0);
    expect((sustained?.source as unknown as FakeBufferSource).stoppedAt).toBeCloseTo(2.0);
  });

  it("最大发声数超限时优先释放已松开 voice，保持数量不越界", () => {
    const { engine } = createEngine(2);
    engine.noteOn({ pitch: 60, velocity: 80, noteId: 1 });
    engine.noteOn({ pitch: 62, velocity: 80, noteId: 2 });
    engine.setPedal(true);
    engine.noteOff({ pitch: 60, noteId: 1 });
    engine.noteOn({ pitch: 64, velocity: 80, noteId: 3 });
    expect(engine.getVoices()).toHaveLength(2);
    expect(engine.getVoices().map((v) => v.noteId)).toEqual([2, 3]);
  });

  it("重建发声支持样本内偏移，releaseAll 释放全部并清除踏板", () => {
    const { engine, context } = createEngine();
    context.currentTime = 1.2;
    const voice = engine.noteOn({ pitch: 72, velocity: 90, noteId: 10, sampleOffset: 0.7 });
    expect((voice?.source as unknown as FakeBufferSource).started?.offset).toBeCloseTo(0.7);
    engine.setPedal(true);
    engine.releaseAll();
    expect(engine.getVoices()).toHaveLength(0);
    expect(engine.getPedalDown()).toBe(false);
  });
});
