import { useRef, useState } from "react";
import { BUILTIN_SCORES, buildBuiltinSelection } from "../model/builtin-scores.ts";
import type { BuiltinScoreDef } from "../model/builtin-scores.ts";
import { readLocalScoreFile } from "../model/file-reader.ts";
import type { ImportSelectionFile } from "../model/types.ts";
import { Icon } from "../components/Icon.tsx";
import { ModalFrame } from "../components/ModalFrame.tsx";
import { InfoNoteLines, PanelAlert, PanelButton } from "../components/PanelControls.tsx";

export interface ImportScorePanelProps {
  readonly onCancel: () => void;
  readonly onImportSource: (source: ImportSelectionFile) => void;
  readonly onPickBuiltin: (selection: ImportSelectionFile & { readonly title: string }) => void;
}

export function ImportScorePanel(props: ImportScorePanelProps) {
  const { onCancel, onImportSource, onPickBuiltin } = props;
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFile, setSelectedFile] = useState<ImportSelectionFile | null>(null);
  const [selectedBuiltinId, setSelectedBuiltinId] = useState<string>(BUILTIN_SCORES[0]?.id ?? "minuet");
  const [dragOver, setDragOver] = useState(false);
  const [readingError, setReadingError] = useState<string | null>(null);

  const acceptFile = async (file: File): Promise<void> => {
    try {
      const selection = await readLocalScoreFile(file);
      setSelectedFile(selection);
      setReadingError(null);
    } catch (cause) {
      setReadingError(`读取文件失败：${cause instanceof Error ? cause.message : String(cause)}`);
    }
  };

  const handleImport = (): void => {
    if (selectedFile !== null) {
      onImportSource(selectedFile);
      return;
    }
    const def: BuiltinScoreDef | undefined = BUILTIN_SCORES.find((item) => item.id === selectedBuiltinId) ?? BUILTIN_SCORES[0];
    if (def !== undefined) {
      onPickBuiltin(buildBuiltinSelection(def));
    }
  };

  const selectionText = selectedFile !== null
    ? `已选本地文件：${selectedFile.fileName}`
    : `当前选中示例：${(BUILTIN_SCORES.find((item) => item.id === selectedBuiltinId) ?? BUILTIN_SCORES[0])?.title ?? "小步舞曲"}`;

  return (
    <ModalFrame
      width={760}
      height={560}
      title="导入曲谱"
      subtitle="支持 MIDI 与 MusicXML，统一转成下落音符，不显示五线谱。"
      onScrimClick={onCancel}
      footer={(
        <>
          <PanelButton label="取消" onClick={onCancel} width={120} />
          <PanelButton label="导入" variant="primary" onClick={handleImport} width={132} />
        </>
      )}
    >
      <div
        className={`import-dropzone ${dragOver ? "is-dragover" : ""}`}
        onDragOver={(event) => {
          event.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(event) => {
          event.preventDefault();
          setDragOver(false);
          const file = event.dataTransfer.files[0];
          if (file !== undefined) {
            void acceptFile(file);
          }
        }}
      >
        <div className="import-drop-icon"><Icon name="import" size={24} color="var(--ink-silk)" /></div>
        <div className="silk-text import-drop-title">把 MIDI 或 MusicXML 文件拖到这里</div>
        <div className="silk-text import-drop-sub">或者点「选择文件」从本机挑一个</div>
        <div className="import-drop-action">
          <PanelButton label="选择文件" onClick={() => inputRef.current?.click()} width={120} height={32} />
        </div>
        <input
          ref={inputRef}
          type="file"
          accept=".mid,.midi,.musicxml,.xml,.mxl"
          style={{ display: "none" }}
          data-file-input="score"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (file !== undefined) {
              void acceptFile(file);
            }
            event.target.value = "";
          }}
        />
      </div>
      <div className="import-selection-line" data-import-selection="true">{selectionText}</div>
      {readingError !== null && (
        <div style={{ marginTop: 8 }}><PanelAlert title={readingError} lines={[]} /></div>
      )}

      <div className="silk-text import-section-label" style={{ marginTop: 10 }}>格式说明</div>
      <InfoNoteLines lines={[
        "两种格式都会先解析成音符与轨道，再转成下落音符。解析失败时会提示原因，可以重新选择文件。",
      ]} />

      <div className="silk-text import-section-label" style={{ marginTop: 12 }}>内置示例</div>
      <div className="import-builtin-grid">
        {BUILTIN_SCORES.map((item) => {
          const active = selectedFile === null && selectedBuiltinId === item.id;
          return (
            <button
              key={item.id}
              type="button"
              className={`panel-row builtin-card ${active ? "is-highlight" : ""}`}
              data-builtin={item.title}
              onClick={() => {
                setSelectedBuiltinId(item.id);
                setSelectedFile(null);
              }}
              onDoubleClick={() => {
                onPickBuiltin(buildBuiltinSelection(item));
              }}
              title={`点击选中 ${item.title}，双击直接载入`}
            >
              <span className="builtin-title">{item.title}</span>
              <span className="builtin-meta">{item.meta}</span>
            </button>
          );
        })}
      </div>
      <div style={{ marginTop: 10 }}>
        <InfoNoteLines lines={["导入后会按轨道数进入轨道与声部选择或单轨分割点设置，再开始演奏。"]} />
      </div>
    </ModalFrame>
  );
}
