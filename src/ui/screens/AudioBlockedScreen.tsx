import { useState } from "react";
import { ModalFrame } from "../components/ModalFrame.tsx";
import { InfoNoteLines, PanelAlert, PanelButton } from "../components/PanelControls.tsx";

export interface AudioBlockedScreenProps {
  readonly onRedetect: () => void;
}

/** A-14：浏览器不支持 Web Audio 或音频输出不可用时整页阻断，不加载键盘。 */
export function AudioBlockedScreen({ onRedetect }: AudioBlockedScreenProps) {
  const [showHelp, setShowHelp] = useState(false);
  return (
    <div className="window-hint-screen wood-body-bg" data-screen="audio-blocked">
      <ModalFrame
        width={620}
        height={380}
        title="浏览器音频能力不足"
        subtitle="当前浏览器无法生成音频，模拟器不能正常工作。"
        footer={(
          <>
            <PanelButton label="查看帮助" onClick={() => setShowHelp((value) => !value)} width={120} />
            <PanelButton label="重新检测" variant="primary" onClick={onRedetect} width={132} />
          </>
        )}
      >
        <PanelAlert
          title="没有检测到可用的音频输出"
          lines={["浏览器可能不支持 Web Audio，或者音频输出被禁用。"]}
        />
        <div style={{ marginTop: 12 }}>
          <InfoNoteLines lines={[
            "建议换用新版 Chrome 或 Edge，并确认系统音量没有静音。",
            "键盘没有加载，录制和导出也不可用。",
            ...(showHelp ? ["帮助：在 Chrome / Edge 设置中确认未禁用声音权限，并检查系统输出设备后点击「重新检测」。"] : []),
          ]} />
        </div>
      </ModalFrame>
    </div>
  );
}
