import type { ReactNode } from "react";
import { SustainMode } from "../../core/index.ts";
import type { AssistSettingsState } from "../model/types.ts";
import { ModalFrame } from "../components/ModalFrame.tsx";
import { PanelButton } from "../components/PanelControls.tsx";
import { WoodSelect } from "../components/WoodSelect.tsx";
import type { WoodSelectOption } from "../components/WoodSelect.tsx";

export interface AssistPanelProps {
  readonly settings: AssistSettingsState;
  readonly onChange: (next: AssistSettingsState) => void;
  readonly onClose: () => void;
  readonly disabled?: boolean;
}

const ON_OFF_OPTIONS: readonly WoodSelectOption<string>[] = [
  { value: "off", label: "关闭" },
  { value: "on", label: "开启" },
];

const SUSTAIN_OPTIONS: readonly WoodSelectOption<SustainMode>[] = [
  { value: SustainMode.Off, label: "关闭" },
  { value: SustainMode.Sustained, label: "持续延音" },
  { value: SustainMode.Score, label: "曲谱延音" },
];

interface AssistRowSpec {
  readonly id: string;
  readonly title: string;
  readonly desc: string;
  readonly select: ReactNode;
}

/** A-55：四个独立 select（关闭/开启；延音三档），默认全关；本轮仅保存选择与指示灯状态，规则调度在阶段 D 接入。 */
export function AssistPanel({ settings, onChange, onClose, disabled = false }: AssistPanelProps) {
  const rows: readonly AssistRowSpec[] = [
    {
      id: "transpose",
      title: "自动升降调",
      desc: "按曲谱目标音高调整左右手有效映射，实际发声与曲谱一致",
      select: (
        <WoodSelect
          name="自动升降调"
          options={ON_OFF_OPTIONS}
          value={settings.transpose ? "on" : "off"}
          onChange={(value) => onChange({ ...settings, transpose: value === "on" })}
        />
      ),
    },
    {
      id: "sustain",
      title: "延音模式",
      desc: "三档可选；手动空格可以叠加",
      select: (
        <WoodSelect
          name="延音模式"
          options={SUSTAIN_OPTIONS}
          value={settings.sustainMode}
          onChange={(mode) => onChange({ ...settings, sustainMode: mode })}
        />
      ),
    },
    {
      id: "black",
      title: "自动黑键",
      desc: "曲谱目标中的黑键由系统自动发声，用户只负责白键",
      select: (
        <WoodSelect
          name="自动黑键"
          options={ON_OFF_OPTIONS}
          value={settings.autoBlack ? "on" : "off"}
          onChange={(value) => onChange({ ...settings, autoBlack: value === "on" })}
        />
      ),
    },
    {
      id: "outOfScope",
      title: "超范围自动代弹",
      desc: "关闭时另一只手补位与满载兜底；开启后直接自动代弹。",
      select: (
        <WoodSelect
          name="超范围自动代弹"
          options={ON_OFF_OPTIONS}
          value={settings.autoReplace ? "on" : "off"}
          onChange={(value) => onChange({ ...settings, autoReplace: value === "on" })}
        />
      ),
    },
  ];

  return (
    <ModalFrame
      width={620}
      height={636}
      title="辅助功能"
      subtitle="统一管理自动升降调、延音模式、自动黑键和超范围自动代弹；默认全部关闭，手动操作不会改变选中项。"
      onScrimClick={onClose}
      footer={(
        <PanelButton label="完成" variant="primary" onClick={onClose} width={132} />
      )}
    >
      <fieldset disabled={disabled} style={{ border: "none", padding: 0, margin: 0, position: "relative", height: 440 }}>
        {rows.map((row, index) => (
          <div
            key={row.id}
            className="panel-row assist-row"
            style={{ position: "absolute", left: 0, top: index * 88, width: "100%", height: 76 }}
          >
            <div className="assist-row-text">
              <div className="assist-row-title">{row.title}</div>
              <div className="assist-row-desc">{row.desc}</div>
            </div>
            <div className="assist-row-select">{row.select}</div>
          </div>
        ))}
        <div className="info-note-lines assist-notes" style={{ position: "absolute", left: 0, top: 352 }}>
          <div className="info-note-line">四个配置项各用一个独立 select，每个只控制对应功能，不影响其他辅助功能的组合开启。</div>
          <div className="info-note-line">超范围自动代弹关闭时，超出的目标音改由另一只手的空闲键补位；另一只手也满载时由系统自动发声。</div>
          <div className="info-note-line">辅助功能只调整运行时有效映射，不改写曲谱音高、实际录制音高和已保存的自定义映射。</div>
          <div className="info-note-line">Q、E、逗号、句号和空格只产生当次手动控制效果，不改变这里的选中项。</div>
        </div>
      </fieldset>
    </ModalFrame>
  );
}
