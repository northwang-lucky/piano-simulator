import { ModalFrame } from "../components/ModalFrame.tsx";
import { InfoNoteLines, PanelAlert, PanelButton } from "../components/PanelControls.tsx";

export interface RemoveScorePanelProps {
  readonly scoreName: string;
  readonly onCancel: () => void;
  readonly onConfirm: () => void;
}

export function RemoveScorePanel({ scoreName, onCancel, onConfirm }: RemoveScorePanelProps) {
  return (
    <ModalFrame
      width={520}
      height={340}
      title="移除当前曲谱"
      subtitle="确认后才会移除，取消不会改动当前曲谱和进度。"
      onScrimClick={onCancel}
      footer={(
        <>
          <PanelButton label="取消" onClick={onCancel} width={120} />
          <PanelButton label="确认移除" variant="danger" onClick={onConfirm} width={132} />
        </>
      )}
    >
      <PanelAlert
        title={`确认移除当前曲谱《${scoreName}》？`}
        lines={["移除后无法恢复，当前进度不会保留。"]}
      />
      <div style={{ marginTop: 12 }}>
        <InfoNoteLines lines={[
          "移除后将停止曲谱，清空已加载曲谱、已选轨道和播放进度。",
          "回到未加载曲谱的纯自由弹奏状态，进度不保留。",
          <strong key="keep" style={{ fontWeight: 700 }}>已保存的录音记录和自定义按键映射不受影响。</strong>,
          "弹窗打开期间曲谱保持当前播放状态，取消不会停止、清空或归零。",
        ]} />
      </div>
    </ModalFrame>
  );
}
