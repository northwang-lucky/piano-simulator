import { MAX_RECORD_COUNT, MAX_TOTAL_BYTES } from "../../core/index.ts";
import { getCapacityUsage } from "../../storage/index.ts";
import { ModalFrame } from "../components/ModalFrame.tsx";
import { InfoNoteLines, PanelButton } from "../components/PanelControls.tsx";

export interface StageCPlaceholderPanelProps {
  readonly mode: "library" | "record";
  readonly onClose: () => void;
}

/**
 * 阶段 C 占位弹窗：录音持久化事务、事件录制器与离线导出由开发角色在阶段 C 提供。
 * 这里只展示入口与容量口径常量，不自行实现录音或导出规则。
 */
export function StageCPlaceholderPanel({ mode, onClose }: StageCPlaceholderPanelProps) {
  const usage = getCapacityUsage([]);
  const maxMb = MAX_TOTAL_BYTES / (1024 * 1024);
  const isLibrary = mode === "library";

  return (
    <ModalFrame
      width={760}
      height={400}
      title={isLibrary ? "录音记录" : "现场录制"}
      subtitle={isLibrary
        ? "列表只用于挑选录音和管理记录；回放、导出与命名保存将在阶段 C 接入。"
        : "录制只保存音符与踏板事件，不采集麦克风或系统其他音频；事件录制器将在阶段 C 接入。"}
      onScrimClick={onClose}
      footer={(
        <PanelButton label="知道了" variant="primary" onClick={onClose} width={132} />
      )}
    >
      <div className="panel-row placeholder-box">
        <div className="placeholder-title">{isLibrary ? "暂无已保存的录音记录（阶段 C 待接入）" : "录制功能入口已就绪，事件写入待阶段 C 接口"}</div>
        <div className="placeholder-sub">
          {isLibrary
            ? `已保存 ${usage.recordCount}/${MAX_RECORD_COUNT} 条；事件与元数据已用 0/${maxMb} MB（估算值）。`
            : "当前阶段 B 不伪造录音状态或本地记录，请先在阶段 B 体验 88 键演奏、双手音区与曲谱跟弹。"}
        </div>
      </div>
      <div style={{ marginTop: 14 }}>
        <InfoNoteLines lines={[
          "等待接口（开发角色 · 阶段 C）：IndexedDB records / events 双对象存储读写事务、事件序列化写入与 50 条 / 50 MB 事务内重校验。",
          "等待接口（开发角色 · 阶段 C）：离线渲染与 WAV / MP3 导出、主舞台回放状态机与进度定位接口。",
          isLibrary
            ? "列表设计将按 A-22：每行只保留回放、导出、重命名、删除四个操作，导出为单个下拉按钮选择 WAV 或 MP3。"
            : "录制完成动线将按 A-10：停止后直接内嵌命名输入框，只提供丢弃与保存记录。",
        ]} />
      </div>
    </ModalFrame>
  );
}
