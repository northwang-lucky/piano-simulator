import { useEffect } from "react";
import type { RecordMetadata } from "../../storage/index.ts";
import { ModalFrame } from "../components/ModalFrame.tsx";
import { PanelAlert, PanelButton } from "../components/PanelControls.tsx";

export interface DeleteRecordPanelProps {
  readonly record: RecordMetadata;
  readonly isReplayingThis: boolean;
  readonly saving: boolean;
  readonly onCancel: () => void;
  readonly onConfirm: () => void;
}

/** A-25：删除确认弹窗；删除正在回放的记录前先停止回放。 */
export function DeleteRecordPanel({ record, isReplayingThis, saving, onCancel, onConfirm }: DeleteRecordPanelProps) {
  useEffect(() => {
    const handleKey = (event: KeyboardEvent): void => {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        onCancel();
      }
    };
    window.addEventListener("keydown", handleKey, true);
    return () => window.removeEventListener("keydown", handleKey, true);
  }, [onCancel]);

  return (
    <ModalFrame
      width={520}
      height={300}
      title="删除录音"
      subtitle="删除只移除本机记录，不影响已经导出的文件。"
      scrimOpacity={0.45}
      zIndex={60}
      onScrimClick={onCancel}
      footer={(
        <>
          <PanelButton label="取消" onClick={onCancel} disabled={saving} width={120} />
          <PanelButton label={saving ? "删除中…" : "删除"} variant="primary" disabled={saving} onClick={onConfirm} width={132} />
        </>
      )}
    >
      <div className="delete-alert-box">
        <PanelAlert title={record.name} lines={["删除后无法恢复，首版不提供回收站。"]} />
      </div>
      <div className="info-note-lines" style={{ marginTop: 12 }}>
        <div className="info-note-line">
          {isReplayingThis ? "这条记录正在回放，删除前会先停止回放。" : "确认后将从本机移除这条记录及其事件数据。"}
        </div>
      </div>
    </ModalFrame>
  );
}
