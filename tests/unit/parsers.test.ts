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
});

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
