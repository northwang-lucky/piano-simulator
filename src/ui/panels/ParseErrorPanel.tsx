import type { ScoreParseError } from "../../parsers/index.ts";
import { describeParseError } from "../model/score-view.ts";
import { BUILTIN_SCORES, buildBuiltinSelection } from "../model/builtin-scores.ts";
import type { ImportSelectionFile } from "../model/types.ts";
import { ModalFrame } from "../components/ModalFrame.tsx";
import { InfoNoteLines, PanelAlert, PanelButton } from "../components/PanelControls.tsx";

export interface ParseErrorPanelProps {
  readonly fileName: string;
  readonly error: ScoreParseError;
  readonly onRetryFile: () => void;
  readonly onUseBuiltin: (selection: ImportSelectionFile & { readonly title: string }) => void;
  readonly onClose: () => void;
}

export function ParseErrorPanel(props: ParseErrorPanelProps) {
  const { fileName, error, onRetryFile, onUseBuiltin, onClose } = props;
  const defaultBuiltin = BUILTIN_SCORES[0];
  return (
    <ModalFrame
      width={760}
      height={400}
      title="曲谱解析失败"
      subtitle="文件没有解析成功，演奏界面没有换成新曲谱。"
      onScrimClick={onClose}
      footer={(
        <>
          <PanelButton label="重新选择文件" onClick={onRetryFile} width={148} />
          <PanelButton
            label="用内置示例"
            variant="primary"
            width={148}
            disabled={defaultBuiltin === undefined}
            onClick={() => {
              if (defaultBuiltin !== undefined) {
                onUseBuiltin(buildBuiltinSelection(defaultBuiltin));
              }
            }}
          />
        </>
      )}
    >
      <PanelAlert
        title={fileName}
        monoTitle
        lines={[
          error.message,
          describeParseError(error),
        ]}
      />
      <div style={{ marginTop: 14 }}>
        <InfoNoteLines lines={[
          "可以换一个文件重新导入，或者先用内置示例开始演奏。",
          "原来的曲谱保持不变，键盘仍然可以自由演奏。",
        ]} />
      </div>
    </ModalFrame>
  );
}
