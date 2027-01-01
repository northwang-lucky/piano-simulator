import type { ImportSelectionFile } from "./types.ts";

// 内置示例曲谱：在内存中生成标准 MIDI 二进制与未压缩 MusicXML 文本，
// 与本地导入走完全相同的 parseScoreFile 解析入口。
// 旋律与伴奏分别落在右手 C4–B4、左手 C3–B3 默认窗口内，用户不先调音区就能直接跟弹。

export interface BuiltinScoreDef {
  readonly id: string;
  readonly title: string;
  readonly meta: string;
  readonly fileName: string;
  readonly buildData: () => ArrayBuffer | string;
}

const TICKS_PER_QUARTER = 480;

function encodeVarLen(value: number): number[] {
  const bytes = [value & 0x7f];
  let rest = value >> 7;
  while (rest > 0) {
    bytes.unshift((rest & 0x7f) | 0x80);
    rest >>= 7;
  }
  return bytes;
}

interface RawMidiEvent {
  readonly tick: number;
  readonly order: number;
  readonly bytes: readonly number[];
}

function buildTrackChunk(events: readonly RawMidiEvent[]): number[] {
  const sorted = [...events].sort((a, b) => a.tick - b.tick || a.order - b.order);
  const body: number[] = [];
  let lastTick = 0;
  for (const event of sorted) {
    body.push(...encodeVarLen(Math.max(0, event.tick - lastTick)), ...event.bytes);
    lastTick = event.tick;
  }
  body.push(0x00, 0xff, 0x2f, 0x00);
  const length = body.length;
  return [
    0x4d, 0x54, 0x72, 0x6b,
    (length >>> 24) & 0xff, (length >>> 16) & 0xff, (length >>> 8) & 0xff, length & 0xff,
    ...body,
  ];
}

function buildTrackNameBytes(name: string): number[] {
  const encoded = new TextEncoder().encode(name);
  return [0xff, 0x03, ...encodeVarLen(encoded.length), ...encoded];
}

interface BuiltInMidiNote {
  readonly midi: number;
  readonly beat: number;
  readonly beats: number;
  readonly velocity?: number;
}

interface MeterSpec {
  readonly numerator: number;
  readonly denominator: number;
}

const DEFAULT_METER: MeterSpec = { numerator: 4, denominator: 4 };
const THREE_FOUR_METER: MeterSpec = { numerator: 3, denominator: 4 };
// 标准 MIDI 拍号 Meta 尾部两字节：24 个时钟信号为一拍，每四分音符含 8 个 32 分音符。
const MIDI_METRONOME_CLOCKS = 24;
const MIDI_32NDS_PER_QUARTER = 8;

function buildMidiFile(
  bpm: number,
  tracks: readonly { readonly channel: number; readonly name: string; readonly notes: readonly BuiltInMidiNote[] }[],
  meter: MeterSpec = DEFAULT_METER,
): ArrayBuffer {
  const usPerQuarter = Math.round(60000000 / bpm);
  const denominatorPower = Math.round(Math.log2(meter.denominator));
  const chunks = tracks.map((track, index) => {
    const events: RawMidiEvent[] = [
      { tick: 0, order: 0, bytes: buildTrackNameBytes(track.name) },
    ];
    if (index === 0) {
      events.push({
        tick: 0,
        order: 1,
        bytes: [0xff, 0x51, 0x03, (usPerQuarter >>> 16) & 0xff, (usPerQuarter >>> 8) & 0xff, usPerQuarter & 0xff],
      });
      events.push({
        tick: 0,
        order: 1,
        bytes: [0xff, 0x58, 0x04, meter.numerator, denominatorPower, MIDI_METRONOME_CLOCKS, MIDI_32NDS_PER_QUARTER],
      });
    }
    for (const note of track.notes) {
      const startTick = Math.round(note.beat * TICKS_PER_QUARTER);
      const endTick = Math.round((note.beat + note.beats) * TICKS_PER_QUARTER);
      events.push({ tick: startTick, order: 3, bytes: [0x90 | track.channel, note.midi, note.velocity ?? 90] });
      events.push({ tick: endTick, order: 2, bytes: [0x80 | track.channel, note.midi, 0] });
    }
    return buildTrackChunk(events);
  });
  const header = [
    0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 1,
    (tracks.length >>> 8) & 0xff, tracks.length & 0xff,
    (TICKS_PER_QUARTER >>> 8) & 0xff, TICKS_PER_QUARTER & 0xff,
  ];
  return new Uint8Array([...header, ...chunks.flat()]).buffer;
}

function noteNameToMidiLocal(name: string): number {
  const semitones: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  const match = /^([A-G])(-?\d)$/.exec(name);
  if (match === null) {
    throw new Error(`非法内置音名：${name}`);
  }
  return (Number(match[2]) + 1) * 12 + (semitones[match[1] ?? ""] ?? 0);
}

type BarSpec = readonly (readonly [string, number, number?])[];

function expandBarNotes(bars: readonly BarSpec[], beatsPerBar: number): BuiltInMidiNote[] {
  const result: BuiltInMidiNote[] = [];
  bars.forEach((bar, barIndex) => {
    let beatInBar = 0;
    for (const [name, beats, velocity] of bar) {
      result.push({
        midi: noteNameToMidiLocal(name),
        beat: barIndex * beatsPerBar + beatInBar,
        beats,
        ...(velocity !== undefined ? { velocity } : {}),
      });
      beatInBar += beats;
    }
  });
  return result;
}

function bassOomPahPah(roots: readonly string[], beatsPerBar: number): BarSpec[] {
  if (beatsPerBar === 3) {
    return roots.map((root) => [[root, 1, 74], [root, 1, 62], [root, 1, 58]] as const);
  }
  return roots.map((root) => [[root, 2, 72], [root, 2, 60]] as const);
}

function buildMinuetMidi(): ArrayBuffer {
  const melodyBars: BarSpec[] = [
    [["G4", 1], ["E4", 0.5], ["F4", 0.5], ["G4", 0.5], ["A4", 0.5]],
    [["A4", 1], ["G4", 1], ["E4", 1]],
    [["F4", 1], ["A4", 0.5], ["G4", 0.5], ["F4", 0.5], ["E4", 0.5]],
    [["D4", 2], ["C4", 1]],
    [["E4", 1], ["G4", 0.5], ["F4", 0.5], ["E4", 0.5], ["D4", 0.5]],
    [["C4", 1], ["D4", 0.5], ["E4", 0.5], ["F4", 1]],
    [["G4", 1], ["E4", 1], ["G4", 1]],
    [["A4", 1.5], ["G4", 0.5], ["F4", 1]],
    [["E4", 1], ["G4", 0.5], ["A4", 0.5], ["G4", 0.5], ["E4", 0.5]],
    [["F4", 1], ["A4", 1], ["G4", 1]],
    [["E4", 1], ["D4", 0.5], ["C4", 0.5], ["D4", 1]],
    [["C4", 2], ["G4", 1]],
  ];
  const bassRoots = ["C3", "C3", "F3", "G3", "C3", "F3", "G3", "C3", "A3", "F3", "G3", "C3"];
  return buildMidiFile(96, [
    { channel: 0, name: "右手旋律", notes: expandBarNotes(melodyBars, 3) },
    { channel: 1, name: "左手伴奏", notes: expandBarNotes(bassOomPahPah(bassRoots, 3), 3) },
  ], THREE_FOUR_METER);
}

function buildOdeMidi(): ArrayBuffer {
  const melodyBars: BarSpec[] = [
    [["E4", 1], ["E4", 1], ["F4", 1], ["G4", 1]],
    [["G4", 1], ["F4", 1], ["E4", 1], ["D4", 1]],
    [["C4", 1], ["C4", 1], ["D4", 1], ["E4", 1]],
    [["E4", 1.5], ["D4", 0.5], ["D4", 2]],
    [["E4", 1], ["E4", 1], ["F4", 1], ["G4", 1]],
    [["G4", 1], ["F4", 1], ["E4", 1], ["D4", 1]],
    [["C4", 1], ["C4", 1], ["D4", 1], ["E4", 1]],
    [["D4", 1.5], ["C4", 0.5], ["C4", 2]],
    [["D4", 1], ["D4", 1], ["E4", 1], ["C4", 1]],
    [["D4", 1], ["E4", 0.5], ["F4", 0.5], ["E4", 1], ["C4", 1]],
    [["D4", 1], ["E4", 0.5], ["F4", 0.5], ["E4", 1], ["D4", 1]],
    [["C4", 1], ["D4", 1], ["D4", 2]],
    [["E4", 1], ["E4", 1], ["F4", 1], ["G4", 1]],
    [["G4", 1], ["F4", 1], ["E4", 1], ["D4", 1]],
    [["C4", 1], ["C4", 1], ["D4", 1], ["E4", 1]],
    [["D4", 1.5], ["C4", 0.5], ["C4", 2]],
  ];
  const bassRoots = [
    "C3", "C3", "C3", "G3", "C3", "C3", "C3", "G3",
    "G3", "C3", "C3", "G3", "C3", "C3", "F3", "C3",
  ];
  return buildMidiFile(108, [
    { channel: 0, name: "右手旋律", notes: expandBarNotes(melodyBars, 4) },
    { channel: 1, name: "左手伴奏", notes: expandBarNotes(bassOomPahPah(bassRoots, 4), 4) },
  ]);
}

function pitchXml(midi: number): string {
  const steps = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"][midi % 12] ?? "C";
  const octave = Math.floor(midi / 12) - 1;
  return `<pitch><step>${steps.charAt(0)}</step><octave>${octave}</octave></pitch>`;
}

function buildCanonXml(): string {
  // 声部 1、2 落在右手 C4–B4，声部 3 落在左手 C3–B3。
  const rightPatterns: number[][] = [
    [60, 64, 67, 64], [62, 67, 71, 67], [60, 64, 69, 64], [64, 67, 71, 67],
    [60, 65, 69, 65], [60, 64, 67, 64], [60, 65, 69, 65], [62, 67, 71, 67],
  ];
  const midPatterns: number[][] = [
    [64, 67, 64, 60], [67, 71, 67, 62], [64, 69, 64, 60], [67, 71, 67, 64],
    [65, 69, 65, 60], [64, 67, 64, 60], [65, 69, 65, 60], [67, 71, 67, 62],
  ];
  const bassRoots: number[][] = [
    [48, 55], [55, 55], [57, 55], [52, 55], [53, 57], [48, 55], [53, 57], [55, 55],
  ];
  const voices = [
    { id: "P1", name: "高声部", pattern: rightPatterns, kind: "quarter" as const },
    { id: "P2", name: "中声部", pattern: midPatterns, kind: "quarter" as const },
    { id: "P3", name: "低声部", pattern: bassRoots, kind: "half" as const },
  ];

  const partsXml = voices.map((voice, voiceIndex) => {
    const measures: string[] = [];
    for (let bar = 0; bar < 11; bar += 1) {
      const chordBar = bar - voiceIndex * 2;
      let notesXml = "";
      if (chordBar < 0 || chordBar >= voice.pattern.length) {
        notesXml = `<note><rest/><duration>8</duration><type>whole</type></note>`;
      } else {
        const pitches = voice.pattern[chordBar] ?? [];
        for (const pitch of pitches) {
          const dur = voice.kind === "quarter" ? 2 : 4;
          const type = voice.kind === "quarter" ? "quarter" : "half";
          notesXml += `<note>${pitchXml(pitch)}<duration>${dur}</duration><type>${type}</type><voice>1</voice></note>`;
        }
      }
      const attrs = bar === 0
        ? `<attributes><divisions>2</divisions><key><fifths>0</fifths></key><time><beats>4</beats><beat-type>4</beat-type></time><clef><sign>G</sign><line>2</line></clef></attributes><direction placement="above"><direction-type><metronome><beat-unit>quarter</beat-unit><per-minute>60</per-minute></metronome></direction-type><sound tempo="60"/></direction>`
        : "";
      measures.push(`<measure number="${bar + 1}">${attrs}${notesXml}</measure>`);
    }
    return `<part id="${voice.id}">${measures.join("")}</part>`;
  }).join("");

  const partList = voices.map((voice) => `<score-part id="${voice.id}"><part-name>${voice.name}</part-name></score-part>`).join("");
  return `<?xml version="1.0" encoding="UTF-8"?><score-partwise version="4.0"><work><work-title>卡农</work-title></work><part-list>${partList}</part-list>${partsXml}</score-partwise>`;
}

export const BUILTIN_SCORES: readonly BuiltinScoreDef[] = [
  {
    id: "minuet",
    title: "小步舞曲",
    meta: "MIDI · 2 轨 · 96 BPM",
    fileName: "minuet-builtin.mid",
    buildData: buildMinuetMidi,
  },
  {
    id: "canon",
    title: "卡农",
    meta: "MusicXML · 3 声部 · 60 BPM",
    fileName: "canon-builtin.musicxml",
    buildData: buildCanonXml,
  },
  {
    id: "ode",
    title: "欢乐颂",
    meta: "MIDI · 2 轨 · 108 BPM",
    fileName: "ode-to-joy-builtin.mid",
    buildData: buildOdeMidi,
  },
];

export function buildBuiltinSelection(def: BuiltinScoreDef): ImportSelectionFile & { readonly title: string } {
  return {
    title: def.title,
    displayName: def.title,
    fileName: def.fileName,
    data: def.buildData(),
    sourceMeta: `内置示例 · ${def.meta.split(" · ").slice(0, 2).join(" · ")}`,
  };
}
