import { HandAssignment, midiToNoteName } from "../../core/index.ts";
import type { TrackDraftItem } from "../model/types.ts";
import { trackRangeLabel } from "../model/score-view.ts";
import { ModalFrame } from "../components/ModalFrame.tsx";
import { InfoNoteLines, MiniButton, PanelButton } from "../components/PanelControls.tsx";

export interface TrackSelectPanelProps {
  readonly scoreName: string;
  readonly draft: readonly TrackDraftItem[];
  readonly splitMidi: number;
  readonly onToggleTrack: (trackId: string) => void;
  readonly onAssignTrack: (trackId: string, assignment: HandAssignment) => void;
  readonly onOpenSplit: () => void;
  readonly onCancel: () => void;
  readonly onConfirm: () => void;
}

const ASSIGN_OPTIONS = [
  { value: HandAssignment.Left, label: "左手" },
  { value: HandAssignment.Right, label: "右手" },
  { value: HandAssignment.Auto, label: "自动" },
] as const;

export function TrackSelectPanel(props: TrackSelectPanelProps) {
  const {
    scoreName, draft, splitMidi, onToggleTrack, onAssignTrack, onOpenSplit, onCancel, onConfirm,
  } = props;
  const selectedItems = draft.filter((item) => item.selected && !item.disabled);
  const totalNotes = selectedItems.reduce((sum, item) => sum + item.noteCount, 0);
  const minPitch = selectedItems.length === 0 ? null : Math.min(...selectedItems.map((item) => item.minPitch ?? 127));
  const maxPitch = selectedItems.length === 0 ? null : Math.max(...selectedItems.map((item) => item.maxPitch ?? 0));
  const listHeight = Math.min(4, draft.length) * 60;

  return (
    <ModalFrame
      width={860}
      height={560}
      title="选择轨道与声部"
      subtitle="MIDI 轨道和 MusicXML 声部在这里统一选择，不含钢琴音高的轨道不能选。每条选中的轨道指定左手、右手或自动分配。"
      onScrimClick={onCancel}
      footer={(
        <>
          <PanelButton label="取消" onClick={onCancel} width={120} />
          <PanelButton
            label="开始演奏"
            variant="primary"
            onClick={onConfirm}
            disabled={selectedItems.length === 0}
            width={132}
          />
        </>
      )}
    >
      <div className="track-list" style={{ height: listHeight, overflowY: draft.length > 4 ? "auto" : "visible" }}>
        {draft.map((track, index) => {
          const inkMuted = track.disabled || !track.selected;
          return (
            <div
              key={track.id}
              className={`panel-row track-row ${track.selected ? "is-highlight" : ""}`}
              style={{
                position: "absolute",
                left: 0,
                top: index * 60,
                width: "100%",
                height: 52,
              }}
              data-track-id={track.id}
              data-selected={String(track.selected)}
            >
              <button
                type="button"
                className="track-pick-toggle"
                disabled={track.disabled}
                onClick={() => onToggleTrack(track.id)}
                aria-label={`选择轨道 ${track.name}`}
              >
                <span className={`track-check ${track.selected ? "is-picked" : ""} ${track.disabled ? "is-disabled" : ""}`}>
                  {track.selected ? "✓" : ""}
                </span>
              </button>
              <span className={`track-cell track-name ${inkMuted ? "is-muted" : "is-strong"}`}>{track.name}</span>
              <span className={`track-cell track-notes mono-text ${inkMuted ? "is-muted" : "is-strong"}`}>{track.noteCount} 音符</span>
              <span className={`track-cell track-range mono-text ${inkMuted ? "is-muted" : "is-strong"}`}>{trackRangeLabel(track.minPitch, track.maxPitch)}</span>
              <span className={`track-cell track-assign-label ${inkMuted ? "is-muted" : "is-strong"}`}>分配</span>
              <div className="track-assign-buttons">
                {ASSIGN_OPTIONS.map((option) => (
                  <MiniButton
                    key={option.value}
                    label={option.label}
                    width={52}
                    height={26}
                    picked={track.assignment === option.value}
                    disabled={track.disabled || !track.selected}
                    onClick={() => onAssignTrack(track.id, option.value)}
                  />
                ))}
              </div>
              <span className={`track-cell track-state ${inkMuted ? "is-muted" : "is-strong"}`}>
                {track.disabled ? "不可选" : track.selected ? "已选" : "可选择"}
              </span>
            </div>
          );
        })}
      </div>

      <div style={{ marginTop: 8 }}>
        <InfoNoteLines lines={[
          selectedItems.length === 0
            ? "至少选一条含钢琴音高的轨道才能开始演奏。"
            : `《${scoreName}》已选 ${selectedItems.length} 条，共 ${totalNotes} 音符，音域 ${trackRangeLabel(minPitch, maxPitch)}。`,
          `自动分配按音符实际音高与有效分割点分手；单轨曲谱也可直接在分割点面板设置。`,
        ]} />
        <div className="track-split-bar">
          <span className="silk-text">当前有效分割点 {midiToNoteName(splitMidi)}（影响所有「自动」分配与单轨分手）</span>
          <MiniButton label="调整分割点" width={96} height={26} onClick={onOpenSplit} />
        </div>
      </div>
    </ModalFrame>
  );
}
