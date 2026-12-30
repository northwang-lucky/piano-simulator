import { useEffect, useState } from "react";
import { MAX_RECORD_NAME_LENGTH } from "../../core/index.ts";
import type { CapacityUsage } from "../../storage/index.ts";
import { formatTimeSeconds } from "../model/layout.ts";
import { usageLineText } from "../model/stage-c-view.ts";
import { ModalFrame } from "../components/ModalFrame.tsx";
import { PanelAlert, PanelButton } from "../components/PanelControls.tsx";

export type SaveBlockKind = "count" | "bytes" | "quota" | null;

export interface RecordFinishPanelProps {
  readonly defaultName: string;
  readonly durationSeconds: number;
  readonly noteCount: number;
  readonly eventCount: number;
  readonly usage: CapacityUsage;
  readonly persistRisk: boolean;
  readonly blockKind: SaveBlockKind;
  readonly saveError: string | null;
  readonly saving: boolean;
  readonly onSave: (name: string) => void;
  readonly onDiscard: () => void;
  readonly onManageRecords: () => void;
}

function blockTitle(kind: Exclude<SaveBlockKind, null>): string {
  switch (kind) {
    case "count":
      return "已达到 50 条上限";
    case "bytes":
      return "已达到 50 MB 容量上限";
    case "quota":
      return "浏览器可用存储配额不足";
  }
}

/** A-10 / A-26 / A-27：录制完成命名保存；容量上限或持久化风险时显示提示条，不在当场导出。 */
export function RecordFinishPanel(props: RecordFinishPanelProps) {
  const {
    defaultName, durationSeconds, noteCount, eventCount, usage, persistRisk,
    blockKind, saveError, saving, onSave, onDiscard, onManageRecords,
  } = props;
  const [name, setName] = useState(defaultName);

  useEffect(() => {
    setName(defaultName);
  }, [defaultName]);

  const blocked = blockKind !== null;
  const hasAlert = blocked || persistRisk || saveError !== null;
  const alertOffset = hasAlert ? 70 : 0;
  // 与 panel-record.js 的 panelH 公式一致：普通 400、风险提示 470、容量阻止 494。
  const contentH = 72 + 16 + 48 + 12 + 72 + (blocked ? 24 : 0);
  const panelH = 100 + (hasAlert ? 70 : 0) + contentH + 80;

  const trimmedEmpty = name.trim().length === 0;
  const nameInvalid = trimmedEmpty || name.length > MAX_RECORD_NAME_LENGTH;
  const stats = [
    { label: "时长", value: formatTimeSeconds(durationSeconds) },
    { label: "音符", value: String(noteCount) },
    { label: "事件", value: String(eventCount) },
  ];

  return (
    <ModalFrame
      width={660}
      height={panelH}
      title="录制完成"
      subtitle="记录保存在本机，刷新或重新打开后仍在。导出在录音记录里进行。"
      footer={blocked
        ? (
          <>
            <div className="footer-left-group">
              <PanelButton label="丢弃" onClick={onDiscard} disabled={saving} width={120} />
              <PanelButton label="管理记录" onClick={onManageRecords} disabled={saving} width={120} />
            </div>
            <PanelButton label="保存记录" variant="primary" disabled width={132} />
          </>
        )
        : (
          <>
            <PanelButton label="丢弃" onClick={onDiscard} disabled={saving} width={120} />
            <PanelButton
              label={saving ? "保存中…" : "保存记录"}
              variant="primary"
              disabled={saving || nameInvalid}
              onClick={() => onSave(name)}
              width={132}
            />
          </>
        )}
    >
      <div style={{ position: "relative", height: contentH }}>
        {hasAlert && (
          <div
            className="record-alert-box"
            data-alert-kind={blocked ? "capacity" : saveError !== null ? "error" : "persist"}
            style={{ position: "absolute", left: 0, top: 0, width: "100%", height: 58 }}
          >
            {blocked && blockKind !== null ? (
              <PanelAlert
                title={blockTitle(blockKind)}
                lines={["先到录音记录里导出或删除旧记录，再保存这次演奏。"]}
              />
            ) : saveError !== null ? (
              <PanelAlert title="保存未完成" lines={[saveError]} />
            ) : (
              <PanelAlert
                tone="brass"
                title="浏览器未允许持久保留站点数据"
                lines={["存储空间紧张时记录可能被清理，建议及时导出。"]}
              />
            )}
          </div>
        )}

        {stats.map((stat, index) => (
          <div
            key={stat.label}
            className="panel-row record-stat-cell"
            style={{ position: "absolute", left: index * 203, top: alertOffset, width: 190, height: 72 }}
          >
            <div className="record-stat-label">{stat.label}</div>
            <div className="record-stat-value mono-text">{stat.value}</div>
          </div>
        ))}

        <div
          className={`panel-row name-input-row ${nameInvalid ? "is-invalid" : ""}`}
          style={{ position: "absolute", left: 0, top: alertOffset + 88, width: "100%", height: 48 }}
        >
          <input
            type="text"
            className="name-text-input"
            value={name}
            maxLength={MAX_RECORD_NAME_LENGTH}
            aria-label="录音名称"
            data-record-name-input="true"
            autoFocus
            onChange={(event) => setName(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter" && !saving && !blocked && !nameInvalid) {
                event.preventDefault();
                onSave(name);
              }
            }}
          />
          <span className="name-char-count mono-text">{`${name.length} / ${MAX_RECORD_NAME_LENGTH}`}</span>
        </div>

        <div className="info-note-lines" style={{ position: "absolute", left: 0, top: alertOffset + 88 + 60 }}>
          <div className={`info-note-line ${nameInvalid ? "is-warn-text" : ""}`} style={{ lineHeight: "24px" }}>
            {trimmedEmpty ? "名称去掉首尾空白后不能为空，请填写名称或丢弃。" : "名称最长 40 个字符，去掉首尾空白后不能为空。"}
          </div>
          <div className="info-note-line" data-finish-capacity="true" style={{ lineHeight: "24px" }}>{usageLineText(usage)}</div>
          <div className="info-note-line" style={{ lineHeight: "24px" }}>清除站点数据或使用隐私浏览可能导致记录丢失。</div>
          {blocked && (
            <div className="info-note-line" style={{ lineHeight: "24px" }}>达到上限后不会自动删除旧记录。</div>
          )}
        </div>
      </div>
    </ModalFrame>
  );
}
