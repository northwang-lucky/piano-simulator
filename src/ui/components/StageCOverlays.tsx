import type { AppState } from "../../app/index.ts";
import { ModalKind } from "../model/types.ts";
import { busyReasonText } from "../model/stage-c-view.ts";
import type { RecordingDbController } from "../hooks/use-recording-db.ts";
import type { RecorderFlowController } from "../hooks/use-recorder-flow.ts";
import type { ReplayController } from "../hooks/use-replay-controller.ts";
import type { RecordLibraryController } from "../hooks/use-record-library.ts";
import { RecordFinishPanel } from "../panels/RecordFinishPanel.tsx";
import { EmptyRecordPanel } from "../panels/EmptyRecordPanel.tsx";
import { LibraryPanel } from "../panels/LibraryPanel.tsx";
import { RenameRecordPanel } from "../panels/RenameRecordPanel.tsx";
import { DeleteRecordPanel } from "../panels/DeleteRecordPanel.tsx";
import { MiniButton } from "./PanelControls.tsx";

export interface StageCOverlaysProps {
  readonly appState: AppState;
  readonly modal: ModalKind;
  readonly dbCtl: RecordingDbController;
  readonly recorder: RecorderFlowController;
  readonly replay: ReplayController;
  readonly library: RecordLibraryController;
  readonly onOpenLibraryModal: () => void;
}

/** 阶段 C 全部弹窗、导出中提示条、版本变更刷新提示与通知 Toast。 */
export function StageCOverlays(props: StageCOverlaysProps) {
  const { appState, modal, dbCtl, recorder, replay, library, onOpenLibraryModal } = props;
  const finish = recorder.finishResult;
  const showSaveModal = appState.hasPendingRecording
    && finish !== null
    && modal !== ModalKind.Library;

  return (
    <>
      {showSaveModal && finish !== null && (
        finish.isBlank ? (
          <EmptyRecordPanel
            onContinueRecord={recorder.continueBlankRecording}
            onDiscard={recorder.discardPending}
          />
        ) : (
          <RecordFinishPanel
            defaultName={finish.defaultName}
            durationSeconds={finish.durationSeconds}
            noteCount={recorder.noteCount}
            eventCount={finish.eventCount}
            usage={dbCtl.usage}
            persistRisk={dbCtl.persistRisk && dbCtl.usage.recordCount > 0}
            blockKind={recorder.blockKind}
            saveError={recorder.saveError}
            saving={recorder.saving}
            onSave={(name) => void recorder.savePending(name)}
            onDiscard={recorder.discardPending}
            onManageRecords={onOpenLibraryModal}
          />
        )
      )}

      {modal === ModalKind.Library && (
        <>
          <LibraryPanel
            records={dbCtl.records}
            usage={dbCtl.usage}
            busyNotice={busyReasonText(appState)}
            replayingRecordId={replay.activeRecordId}
            replayPaused={replay.paused}
            exporting={library.exporting}
            extraUnusableIds={dbCtl.unusableIds}
            bannerText={dbCtl.versionChanged ? null : dbCtl.storageNotice}
            persistNotice={dbCtl.persistRisk}
            canGoRecord={library.canGoRecord}
            goRecordTitle={library.goRecordTitle}
            subDialogOpen={library.dialog !== null}
            onReplay={(id) => void replay.startReplay(id)}
            onExport={(id, format) => void library.startExport(id, format)}
            onRename={library.requestRename}
            onDelete={library.requestDelete}
            onClose={library.closeLibrary}
            onGoRecord={library.goRecordFromLibrary}
          />
          {library.dialog?.kind === "rename" && (
            <RenameRecordPanel
              record={library.dialog.record}
              saving={library.dialogSaving}
              errorText={library.dialogError}
              onCancel={library.cancelDialog}
              onConfirm={(name) => void library.confirmRename(name)}
            />
          )}
          {library.dialog?.kind === "delete" && (
            <DeleteRecordPanel
              record={library.dialog.record}
              isReplayingThis={replay.activeRecordId === library.dialog.record.id}
              saving={library.dialogSaving}
              onCancel={library.cancelDialog}
              onConfirm={() => void library.confirmDelete()}
            />
          )}
        </>
      )}

      {library.exporting && (
        <div className="stage-c-banner" role="status" data-export-banner="true" style={{ top: 6 }}>
          <span>正在导出 {library.exportingFormat?.toUpperCase()}：离线分片渲染与编码中，请稍候…</span>
          <MiniButton label="取消导出" width={88} height={26} onClick={library.cancelExport} />
        </div>
      )}

      {dbCtl.versionChanged && (
        <div
          className="stage-c-banner is-danger"
          role="alert"
          data-version-banner="true"
          style={{ top: library.exporting ? 46 : 6 }}
        >
          <span>录音数据库在其他标签页发生了版本变更，本页连接已关闭，请刷新后继续。</span>
          <MiniButton label="刷新页面" width={88} height={26} onClick={() => window.location.reload()} />
        </div>
      )}

      {dbCtl.toast !== null && (
        <div
          className={`stage-c-toast is-${dbCtl.toast.tone}`}
          role={dbCtl.toast.tone === "error" ? "alert" : "status"}
          data-stage-c-toast={dbCtl.toast.tone}
        >
          <div className="stage-c-toast-text">{dbCtl.toast.text}</div>
          <button type="button" className="stage-c-toast-close" aria-label="关闭提示" onClick={dbCtl.dismissToast}>×</button>
        </div>
      )}
    </>
  );
}
