import { useEffect, useState } from "react";
import { MAX_SPLIT_MIDI, MIN_SPLIT_MIDI, SPLIT_WHITE_KEYS, midiToNoteName, stepSplitPoint } from "../../core/index.ts";
import { ModalFrame } from "../components/ModalFrame.tsx";
import { PanelButton } from "../components/PanelControls.tsx";

export interface SplitPointPanelProps {
  readonly initialSplitMidi: number;
  readonly subtitleNote?: string;
  readonly onCancel: () => void;
  readonly onConfirm: (splitMidi: number) => void;
}

export function SplitPointPanel(props: SplitPointPanelProps) {
  const { initialSplitMidi, subtitleNote, onCancel, onConfirm } = props;
  const [draftSplit, setDraftSplit] = useState<number>(initialSplitMidi);

  useEffect(() => {
    setDraftSplit(initialSplitMidi);
  }, [initialSplitMidi]);

  const stripW = 760 - 64;
  const keyW = Math.floor(stripW / SPLIT_WHITE_KEYS.length);
  const index = Math.max(0, SPLIT_WHITE_KEYS.indexOf(draftSplit));
  const markerX = index * keyW;
  const leftRangeText = draftSplit === MIN_SPLIT_MIDI ? "无（全给右手）" : `C2–${midiToNoteName(draftSplit - 1)}`;
  const splitText = `当前分割点 ${midiToNoteName(draftSplit)} · 左手 ${leftRangeText} · 右手 ${midiToNoteName(draftSplit)}–C6`;

  return (
    <ModalFrame
      width={760}
      height={420}
      title="单轨分割点"
      subtitle="单轨曲谱按分割点把音符分给左右手。低于分割点的音符给左手，分割点及以上的给右手。"
      onScrimClick={onCancel}
      footer={(
        <>
          <PanelButton label="取消" onClick={onCancel} width={120} />
          <PanelButton label="确认分割点" variant="primary" onClick={() => onConfirm(draftSplit)} width={132} />
        </>
      )}
    >
      <div className="split-strip-wrap" style={{ position: "relative", marginTop: 6, height: 96 }}>
        <div className="split-handle" style={{ left: markerX - 11 }} />
        <div className="split-strip" style={{ width: stripW, height: 70, marginTop: 12 }}>
          {SPLIT_WHITE_KEYS.map((midi, i) => {
            const name = midiToNoteName(midi);
            const isC = name.startsWith("C") && !name.includes("#");
            return (
              <div
                key={midi}
                className="split-white-key"
                style={{ position: "absolute", left: i * keyW, top: 0, width: keyW - 1, height: 69 }}
              >
                {isC && <span className="split-note-label">{name}</span>}
              </div>
            );
          })}
        </div>
        <div className="split-marker-line" style={{ left: markerX - 1, top: 6 }} />
      </div>
      <div className="silk-text split-value-text" data-split-value={midiToNoteName(draftSplit)}>{splitText}</div>
      <div className="split-buttons-row">
        <PanelButton
          label="向左移动一个白键"
          width={150}
          height={36}
          disabled={draftSplit <= MIN_SPLIT_MIDI}
          onClick={() => setDraftSplit((current) => stepSplitPoint(current, -1))}
        />
        <PanelButton
          label="向右移动一个白键"
          width={150}
          height={36}
          disabled={draftSplit >= MAX_SPLIT_MIDI}
          onClick={() => setDraftSplit((current) => stepSplitPoint(current, 1))}
        />
        <span className="silk-text split-range-note">每次移动一个白键，范围 C2–C6。</span>
      </div>
      <div className="info-note-lines split-notes">
        <div className="info-note-line">和弦按每个音的实际音高分手：C3 给左手，C6 给右手。</div>
        <div className="info-note-line">{subtitleNote ?? "分割点只影响这条曲谱的分手结果，不改写曲谱音高。多轨「自动」分配也沿用此有效分割点。"}</div>
      </div>
    </ModalFrame>
  );
}
