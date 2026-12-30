import { useEffect, useState } from "react";
import { MAX_RECORD_NAME_LENGTH } from "../../core/index.ts";
import type { RecordMetadata } from "../../storage/index.ts";
import { ModalFrame } from "../components/ModalFrame.tsx";
import { PanelButton } from "../components/PanelControls.tsx";

export interface RenameRecordPanelProps {
  readonly record: RecordMetadata;
  readonly saving: boolean;
  readonly errorText: string | null;
  readonly onCancel: () => void;
  readonly onConfirm: (newName: string) => void;
}

/** A-24：叠在列表上方（遮罩 0.45）的重命名弹窗，只改名称。 */
export function RenameRecordPanel({ record, saving, errorText, onCancel, onConfirm }: RenameRecordPanelProps) {
  const [name, setName] = useState(record.name);
  const invalid = name.trim().length === 0;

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
      title="重命名录音"
      subtitle={`名称最长 ${MAX_RECORD_NAME_LENGTH} 个字符，去掉首尾空白后不能为空。`}
      scrimOpacity={0.45}
      zIndex={60}
      onScrimClick={onCancel}
      footer={(
        <>
          <PanelButton label="取消" onClick={onCancel} width={120} />
          <PanelButton
            label={saving ? "保存中…" : "保存"}
            variant="primary"
            disabled={saving || invalid}
            onClick={() => onConfirm(name)}
            width={132}
          />
        </>
      )}
    >
      <div className={`panel-row name-input-row ${invalid ? "is-invalid" : ""}`} style={{ position: "relative", width: "100%", height: 48 }}>
        <input
          type="text"
          className="name-text-input"
          value={name}
          maxLength={MAX_RECORD_NAME_LENGTH}
          aria-label="新录音名称"
          data-rename-input="true"
          autoFocus
          onChange={(event) => setName(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !saving && !invalid) {
              event.preventDefault();
              onConfirm(name);
            }
          }}
        />
        <span className="name-char-count mono-text">{`${name.length} / ${MAX_RECORD_NAME_LENGTH}`}</span>
      </div>
      <div className="info-note-lines" style={{ marginTop: 10 }}>
        <div className={`info-note-line ${invalid ? "is-warn-text" : ""}`}>
          {invalid ? "名称去掉首尾空白后不能为空。" : "重命名不改变事件数据、时长和原始保存时间。"}
        </div>
        {errorText !== null && <div className="info-note-line is-warn-text">{errorText}</div>}
      </div>
    </ModalFrame>
  );
}
