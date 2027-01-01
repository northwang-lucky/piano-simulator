import { ModalFrame } from "../components/ModalFrame.tsx";
import { PanelButton } from "../components/PanelControls.tsx";

export interface EmptyRecordPanelProps {
  readonly onContinueRecord: () => void;
  readonly onDiscard: () => void;
}

/** A-11：没有录到音符时由用户选择继续录制或放弃录音。 */
export function EmptyRecordPanel({ onContinueRecord, onDiscard }: EmptyRecordPanelProps) {
  return (
    <ModalFrame
      width={560}
      height={340}
      title="没有录到演奏"
      subtitle="这次录制里没有检测到任何按键。"
      footer={(
        <>
          <PanelButton label="放弃录音" onClick={onDiscard} width={120} />
          <PanelButton label="继续录制" variant="primary" onClick={onContinueRecord} width={132} />
        </>
      )}
    >
      <div className="panel-row empty-record-box">
        <div className="empty-record-title">本次没有录到音符，没有可保存的录音</div>
        <div className="empty-record-sub">可以继续录制，或者放弃这次录音。</div>
      </div>
      <div className="info-note-lines" style={{ marginTop: 12 }}>
        <div className="info-note-line">「继续录制」将重新开始一次干净的录制计时，不保留这段空白时间。</div>
      </div>
    </ModalFrame>
  );
}
