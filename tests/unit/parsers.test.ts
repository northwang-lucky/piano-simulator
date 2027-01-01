import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import { describe, expect, it } from "vitest";
import { assignHands, DEFAULT_SPLIT_MIDI, Hand, HandAssignment } from "../../src/core/index.ts";
import {
  parseMidi,
  parseMusicXml,
  parseScoreFile,
  ParseErrorKind,
  ScoreFormat,
  type XmlParserLike,
} from "../../src/parsers/index.ts";
import { barAtTime } from "../../src/ui/model/score-view.ts";
import { BUILTIN_SCORES } from "../../src/ui/model/builtin-scores.ts";

const xmlParser = new (new JSDOM().window.DOMParser)() as unknown as XmlParserLike;
const fixture = (name: string): Buffer => readFileSync(`tests/fixtures/${name}`);

describe("MIDI 解析", () => {
  it("真实单轨 MIDI 小样可解析并自动选中该轨", () => {
    const [err, score] = parseMidi(fixture("single-track.mid"));
    expect(err).toBeNull();
    expect(score.format).toBe(ScoreFormat.Midi);
    expect(score.notes).toHaveLength(5);
    expect(score.tracks.filter((t) => t.selected)).toHaveLength(1);
    expect(score.tempoMap[0]?.bpm).toBe(120);
    expect(score.notes[0]).toMatchObject({ pitch: 48, start: 0, end: 0.5 });
  });

  it("多轨 MIDI 跳过打击乐，自动分配按有效分割点执行并可重分配", () => {
    const [err, score] = parseMidi(fixture("multi-track.mid"));
    expect(err).toBeNull();
    expect(score.tracks).toHaveLength(3);
    expect(score.tracks.some((t) => t.isPercussion)).toBe(true);
    expect(score.notes).toHaveLength(6);
    expect(score.warnings.some((w) => w.includes("打击乐"))).toBe(true);

    const rule = {
      splitMidi: DEFAULT_SPLIT_MIDI,
      trackAssignments: Object.fromEntries(score.tracks.map((t) => [t.id, HandAssignment.Auto])),
    };
    const assigned = assignHands(score.notes, rule);
    expect(assigned.filter((n) => n.hand === Hand.Left)).toHaveLength(3);
    expect(assigned.filter((n) => n.hand === Hand.Right)).toHaveLength(3);

    const reassigned = assignHands(score.notes, { ...rule, splitMidi: 64 });
    expect(reassigned.filter((n) => n.hand === Hand.Left).length).toBeGreaterThan(3);
  });

  it("同音重叠使用独立音符编号，损坏文件给出明确错误", () => {
    const [err, score] = parseMidi(fixture("overlapping.mid"));
    expect(err).toBeNull();
    const c4 = score.notes.filter((n) => n.pitch === 60);
    expect(c4).toHaveLength(2);
    expect(c4[0]?.id).not.toBe(c4[1]?.id);

    const [badErr] = parseMidi(fixture("corrupt.mid"));
    expect(badErr?.kind).toBe(ParseErrorKind.UnsupportedFormat);
  });

  it("UTF-8 编码的中文 MIDI 轨名与曲谱名正确解码（覆盖内置小步舞曲与欢乐颂）", () => {
    const midiBuiltins = BUILTIN_SCORES.filter((def) => def.fileName.endsWith(".mid"));
    expect(midiBuiltins.map((def) => def.id)).toEqual(["minuet", "ode"]);
    for (const def of midiBuiltins) {
      const data = def.buildData();
      expect(data).toBeInstanceOf(ArrayBuffer);
      if (typeof data === "string") throw new Error("内置 MIDI 应产出二进制数据");
      const [err, score] = parseMidi(data);
      expect(err).toBeNull();
      expect(score.tracks.map((t) => t.name)).toEqual(["右手旋律", "左手伴奏"]);
      expect(score.name).toBe("右手旋律");
    }
  });

  it("非 UTF-8 编码（Latin-1、GBK）与纯 ASCII 轨名保持原样，不被误解码", () => {
    const cases: readonly (readonly [string, readonly number[], string])[] = [
      ["latin1-cafe", [0x43, 0x61, 0x66, 0xe9], "Café"],
      ["ascii", [0x50, 0x69, 0x61, 0x6e, 0x6f], "Piano"],
      ["gbk-piano", [0xb8, 0xd6, 0xc7, 0xd9], "¸ÖÇÙ"],
    ];
    for (const [label, rawNameBytes, expected] of cases) {
      const bytes = buildMidiWithTrackNameBytes(rawNameBytes);
      const [err, score] = parseMidi(bytes, label);
      expect(err).toBeNull();
      expect(score.tracks[0]?.name).toBe(expected);
    }
  });
});

/** 构造带指定原始字节轨名与单个 C4 音符的最小单轨 MIDI，用于隔离验证文本编码边界。 */
function buildMidiWithTrackNameBytes(rawNameBytes: readonly number[]): Uint8Array {
  const trackBody = [
    0x00, 0xff, 0x03, rawNameBytes.length, ...rawNameBytes,
    0x00, 0x90, 60, 90,
    0x60, 0x80, 60, 0,
    0x00, 0xff, 0x2f, 0x00,
  ];
  const trackLength = trackBody.length;
  return new Uint8Array([
    0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 0, 0, 1, 0, 96,
    0x4d, 0x54, 0x72, 0x6b,
    (trackLength >>> 24) & 0xff, (trackLength >>> 16) & 0xff, (trackLength >>> 8) & 0xff, trackLength & 0xff,
    ...trackBody,
  ]);
}

describe("MusicXML 解析", () => {
  it("多 voice、跨小节 tie、和弦、速度变化与装饰音跳过", () => {
    const [err, score] = parseMusicXml({ xmlText: fixture("multivoice-tie.musicxml").toString("utf8"), parser: xmlParser });
    expect(err).toBeNull();
    expect(score.format).toBe(ScoreFormat.MusicXml);
    expect(score.tracks).toHaveLength(1);
    expect(score.tempoMap.map((t) => t.bpm)).toEqual([120, 120, 60]);

    const tiedC4 = score.notes.filter((n) => n.pitch === 60);
    expect(tiedC4).toHaveLength(1);
    expect(tiedC4[0]?.start).toBe(0);
    expect(tiedC4[0]?.end).toBeCloseTo(1.5);

    expect(score.notes.filter((n) => n.start === 0).map((n) => n.pitch).sort((a, b) => a - b))
      .toEqual([48, 60]);
    const chord = score.notes.filter((n) => n.start === 0.5);
    expect(chord.map((n) => n.pitch).sort((a, b) => a - b)).toEqual([67, 72]);
    expect(score.warnings.some((w) => w.includes("装饰音"))).toBe(true);
  });

  it("拍号解析与 barAtTime：MIDI 3/4、6/8 分母换算、缺省 4/4 与 MusicXML 拍号", () => {
    // 内置《小步舞曲》声明 3/4 拍号，96 BPM 下每拍 0.625 秒，12 小节共 36 拍
    const minuetDef = BUILTIN_SCORES.find((item) => item.id === "minuet");
    expect(minuetDef).toBeDefined();
    const [minuetErr, minuet] = parseMidi(minuetDef?.buildData() as ArrayBuffer);
    expect(minuetErr).toBeNull();
    expect(minuet.timeSignatureMap).toEqual([{ time: 0, numerator: 3, denominator: 4 }]);
    const beatSec = 60 / 96;
    expect(barAtTime(minuet.tempoMap, minuet.timeSignatureMap, 0)).toBe(1);
    expect(barAtTime(minuet.tempoMap, minuet.timeSignatureMap, 3 * beatSec - 0.001)).toBe(1);
    expect(barAtTime(minuet.tempoMap, minuet.timeSignatureMap, 3 * beatSec)).toBe(2);
    expect(barAtTime(minuet.tempoMap, minuet.timeSignatureMap, 33 * beatSec)).toBe(12);
    expect(barAtTime(minuet.tempoMap, minuet.timeSignatureMap, 35 * beatSec)).toBe(12);

    // 无拍号事件的旧 MIDI 回退 4/4：120 BPM 下第 2 小节从第 5 拍（2 秒）开始
    const [plainErr, plain] = parseMidi(fixture("single-track.mid"));
    expect(plainErr).toBeNull();
    expect(plain.timeSignatureMap).toEqual([]);
    expect(barAtTime(plain.tempoMap, plain.timeSignatureMap, 1.9)).toBe(1);
    expect(barAtTime(plain.tempoMap, plain.timeSignatureMap, 2.0)).toBe(2);

    // 6/8 拍：分母为 8，每小节 6 个八分音符即 3 个四分音符（120 BPM 下 1.5 秒一小节）
    const sixEightXml = '<score-partwise><part id="P1"><measure number="1"><attributes><divisions>2</divisions><time><beats>6</beats><beat-type>8</beat-type></time></attributes><direction><sound tempo="120"/></direction><note><pitch><step>C</step><octave>4</octave></pitch><duration>12</duration></note></measure></part></score-partwise>';
    const [sixEightErr, sixEight] = parseMusicXml({ xmlText: sixEightXml, parser: xmlParser });
    expect(sixEightErr).toBeNull();
    expect(sixEight.timeSignatureMap).toEqual([{ time: 0, numerator: 6, denominator: 8 }]);
    expect(barAtTime(sixEight.tempoMap, sixEight.timeSignatureMap, 1.49)).toBe(1);
    expect(barAtTime(sixEight.tempoMap, sixEight.timeSignatureMap, 1.5)).toBe(2);

    // 内置《卡农》MusicXML 自带 4/4 拍号，多声部重复声明只保留一条
    const canonDef = BUILTIN_SCORES.find((item) => item.id === "canon");
    const [canonErr, canon] = parseMusicXml({
      xmlText: String(canonDef?.buildData()),
      parser: xmlParser,
    });
    expect(canonErr).toBeNull();
    expect(canon.timeSignatureMap).toEqual([{ time: 0, numerator: 4, denominator: 4 }]);
  });

  it("空文件、缺 divisions 与 .mxl 给出明确错误分类", () => {
    const [emptyErr] = parseMusicXml({ xmlText: "", parser: xmlParser });
    expect(emptyErr?.kind).toBe(ParseErrorKind.EmptyFile);
    const noDiv = `<score-partwise><part id="P1"><measure number="1"><note><pitch><step>C</step><octave>4</octave></pitch><duration>1</duration></note></measure></part></score-partwise>`;
    const [divErr] = parseMusicXml({ xmlText: noDiv, parser: xmlParser });
    expect(divErr?.kind).toBe(ParseErrorKind.MissingDivisions);
    const [mxlErr] = parseScoreFile({ fileName: "song.mxl", data: "" });
    expect(mxlErr?.kind).toBe(ParseErrorKind.UnsupportedFormat);
  });
});
