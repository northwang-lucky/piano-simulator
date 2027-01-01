import { useEffect, useRef, useState } from "react";
import type { MouseEvent as ReactMouseEvent } from "react";
import type { ExportFormat } from "../../export/index.ts";
import type { CapacityUsage, RecordMetadata } from "../../storage/index.ts";
import { formatTimeSeconds } from "../model/layout.ts";
import {
  EXPORT_FORMAT_OPTIONS, EXPORT_MENU_HEIGHT, EXPORT_MENU_WIDTH,
  PAGE_BAR_HEIGHT, PAGE_SIZE, ROW_HEIGHT, ROW_STEP,
  formatEventSize, formatSavedAt, isMetadataUsableByVersion, libraryPanelHeight, usageLineText,
} from "../model/stage-c-view.ts";
import { ModalFrame } from "../components/ModalFrame.tsx";
import { Icon } from "../components/Icon.tsx";
import { MiniButton, PanelButton } from "../components/PanelControls.tsx";

export interface LibraryPanelProps {
  readonly records: readonly RecordMetadata[];
  readonly usage: CapacityUsage;
  readonly busyNotice: string | null;
  readonly replayingRecordId: string | null;
  readonly replayPaused: boolean;
  readonly exporting: boolean;
  readonly extraUnusableIds: ReadonlySet<string>;
  readonly bannerText: string | null;
  readonly persistNotice: boolean;
  readonly canGoRecord: boolean;
  readonly goRecordTitle?: string;
  readonly subDialogOpen: boolean;
  readonly onReplay: (id: string) => void;
  readonly onExport: (id: string, format: ExportFormat) => void;
  readonly onRename: (record: RecordMetadata) => void;
  readonly onDelete: (record: RecordMetadata) => void;
  readonly onClose: () => void;
  readonly onGoRecord: () => void;
}

interface ExportMenuAnchor {
  readonly recordId: string;
  readonly left: number;
  readonly top: number;
}

export function LibraryPanel(props: LibraryPanelProps) {
  const {
    records, usage, busyNotice, replayingRecordId, replayPaused, exporting,
    extraUnusableIds, bannerText, persistNotice, canGoRecord, goRecordTitle, subDialogOpen,
    onReplay, onExport, onRename, onDelete, onClose, onGoRecord,
  } = props;
  const [page, setPage] = useState(1);
  const [menuAnchor, setMenuAnchor] = useState<ExportMenuAnchor | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const totalPages = Math.max(1, Math.ceil(records.length / PAGE_SIZE));
  useEffect(() => {
    if (page > totalPages) {
      setPage(totalPages);
    }
  }, [page, totalPages]);

  // 持久化风险或普通横幅在没有不空闲原因时展示，统一只占一条提示位。
  const persistText = persistNotice
    ? "持久保留提示：浏览器未开启持久保留站点数据，记录可能被清理，建议及时导出。"
    : null;
  const noticeText = busyNotice ?? persistText ?? bannerText;
  const hasNotice = noticeText !== null;
  const pageRows = records.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const panelH = records.length === 0 ? 400 : libraryPanelHeight(pageRows.length, hasNotice);

  const rowsTopRel = hasNotice ? 48 : 0;
  const pageYRel = rowsTopRel + pageRows.length * ROW_STEP - 8 + 12;
  const contentHeight = records.length === 0 ? 150 : pageYRel + PAGE_BAR_HEIGHT;

  useEffect(() => {
    if (menuAnchor === null) {
      return;
    }
    const handleOutside = (event: MouseEvent): void => {
      const target = event.target as Node | null;
      if (menuRef.current !== null && target !== null && menuRef.current.contains(target)) {
        return;
      }
      setMenuAnchor(null);
    };
    const handleKey = (event: KeyboardEvent): void => {
      if (event.key === "Escape") {
        event.stopPropagation();
        setMenuAnchor(null);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleKey, true);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKey, true);
    };
  }, [menuAnchor]);

  useEffect(() => {
    if (subDialogOpen) {
      setMenuAnchor(null);
    }
  }, [subDialogOpen]);

  const toggleExportMenu = (recordId: string, event: ReactMouseEvent<HTMLButtonElement>): void => {
    event.stopPropagation();
    if (exporting) {
      return;
    }
    if (menuAnchor?.recordId === recordId) {
      setMenuAnchor(null);
      return;
    }
    const btnRect = event.currentTarget.getBoundingClientRect();
    const panelEl = event.currentTarget.closest(".modal-panel");
    const panelRect = panelEl?.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    // 菜单右边缘对齐导出按钮右边缘，并夹在面板与窗口边界内。
    const minLeft = Math.max(8, panelRect ? panelRect.left + 8 : 8);
    const maxLeft = Math.min(vw - EXPORT_MENU_WIDTH - 8, panelRect ? panelRect.right - EXPORT_MENU_WIDTH - 8 : vw - EXPORT_MENU_WIDTH - 8);
    const left = Math.max(minLeft, Math.min(btnRect.right - EXPORT_MENU_WIDTH, maxLeft));

    const belowLimit = Math.min(vh - 8, panelRect ? panelRect.bottom - 68 : vh - 8);
    const aboveLimit = Math.max(8, panelRect ? panelRect.top + 8 : 8);
    const wantUp = btnRect.bottom + 4 + EXPORT_MENU_HEIGHT > belowLimit
      && btnRect.top - 4 - EXPORT_MENU_HEIGHT >= aboveLimit;
    const rawTop = wantUp
      ? btnRect.top - 4 - EXPORT_MENU_HEIGHT
      : btnRect.bottom + 4;
    const top = Math.max(aboveLimit, Math.min(rawTop, Math.min(vh - EXPORT_MENU_HEIGHT - 8, panelRect ? panelRect.bottom - EXPORT_MENU_HEIGHT - 8 : vh - EXPORT_MENU_HEIGHT - 8)));
    setMenuAnchor({ recordId, left, top });
  };

  const subtitle = records.length === 0
    ? "记录保存在本机，刷新后仍在。还没有保存过录音。"
    : `记录保存在本机，刷新后仍在。${usageLineText(usage)}`;

  return (
    <ModalFrame
      width={760}
      height={panelH}
      title="录音记录"
      subtitle={subtitle}
      onScrimClick={subDialogOpen ? undefined : onClose}
      footer={(
        <>
          <PanelButton label="关闭" onClick={onClose} width={120} />
          <PanelButton
            label="去录制"
            variant="primary"
            onClick={onGoRecord}
            disabled={!canGoRecord}
            width={132}
            title={!canGoRecord ? goRecordTitle ?? "当前状态不能开始新录制" : "关闭列表并开始现场录制"}
          />
        </>
      )}
    >
      <div style={{ position: "relative", width: "100%" }}>
        {noticeText !== null && (
          <div
            className={`library-busy-notice ${busyNotice !== null ? "is-busy" : ""}`}
            style={{ position: "absolute", left: 0, top: 0, width: "100%", height: 40, zIndex: 2 }}
            data-busy-notice={busyNotice !== null ? "true" : "false"}
          >
            <span className="library-busy-text" title={noticeText}>{noticeText}</span>
          </div>
        )}
        {records.length === 0 ? (
          <div className="panel-row library-empty-zone" style={{ marginTop: hasNotice ? 48 : 0 }}>
            <div className="library-empty-icon"><Icon name="list" size={22} color="var(--ink-silk)" /></div>
            <div className="library-empty-title">暂无录音</div>
            <div className="library-empty-sub">录制结束后在这里保存，就能随时回放和导出。</div>
            <div className="library-empty-capacity" data-library-usage="empty">{usageLineText(usage)}</div>
          </div>
        ) : (
          <div style={{ position: "relative", width: "100%", height: contentHeight }} data-library-page={page}>

          {pageRows.map((rec, index) => {
            const broken = !isMetadataUsableByVersion(rec) || extraUnusableIds.has(rec.id);
            const isCurrentReplay = replayingRecordId === rec.id;
            return (
              <div
                key={rec.id}
                className={`panel-row library-record-row ${isCurrentReplay ? "is-highlight" : ""}`}
                style={{ position: "absolute", left: 0, top: rowsTopRel + index * ROW_STEP, width: "100%", height: ROW_HEIGHT }}
                data-record-row={rec.id}
                data-record-broken={String(broken)}
              >
                <div className="record-row-name" title={rec.name} data-record-name="true">{rec.name}</div>
                <div className="record-row-meta">
                  {`时长 ${formatTimeSeconds(rec.durationSeconds)} · 保存于 ${formatSavedAt(rec.savedAt)}`}
                </div>
                <div className="record-row-status">
                  {broken ? (
                    <span className="record-broken-label" data-record-state="unavailable">记录不可用</span>
                  ) : isCurrentReplay ? (
                    <span className="record-playing-label" data-record-state="playing">{replayPaused ? "回放已暂停 · 主舞台继续" : "回放中 · 主舞台控制"}</span>
                  ) : (
                    <span className="record-normal-sub">{`事件 ${rec.eventCount} · ${formatEventSize(rec.serializedBytes)}`}</span>
                  )}
                </div>

                <div className="record-row-actions">
                  <MiniButton
                    label="回放"
                    width={56}
                    height={28}
                    disabled={broken || busyNotice !== null}
                    onClick={() => onReplay(rec.id)}
                    title={busyNotice !== null ? busyNotice : broken ? "记录不可用" : "在主舞台从头回放"}
                  />
                  <MiniButton
                    label="导出"
                    width={56}
                    height={28}
                    disabled={broken || exporting}
                    onClick={(e) => toggleExportMenu(rec.id, e)}
                    title={exporting ? "正在导出，请稍候或先取消当前导出" : "选择 WAV 或 MP3 导出"}
                  />
                  <MiniButton
                    label="重命名"
                    width={56}
                    height={28}
                    disabled={broken}
                    onClick={() => onRename(rec)}
                    title="重命名记录（只改名称）"
                  />
                  <MiniButton
                    label="删除"
                    width={44}
                    height={28}
                    disabled={false}
                    onClick={() => onDelete(rec)}
                    title="删除本机记录"
                  />
                </div>
              </div>
            );
          })}

          <div style={{ position: "absolute", left: 0, top: pageYRel, width: "100%", height: PAGE_BAR_HEIGHT }}>
            <div style={{ position: "absolute", left: 0, top: 0 }}>
              <MiniButton label="上一页" width={88} height={PAGE_BAR_HEIGHT} disabled={page <= 1} onClick={() => setPage((p) => Math.max(1, p - 1))} />
            </div>
            <div className="silk-text library-page-text" style={{ position: "absolute", left: 0, top: 4, width: "100%", textAlign: "center" }} data-library-page-text="true">
              {`第 ${page} / ${totalPages} 页`}
            </div>
            <div style={{ position: "absolute", right: 0, top: 0 }}>
              <MiniButton label="下一页" width={88} height={PAGE_BAR_HEIGHT} disabled={page >= totalPages} onClick={() => setPage((p) => Math.min(totalPages, p + 1))} />
            </div>
          </div>
          </div>
        )}
      </div>

      {menuAnchor !== null && (
        <div
          ref={menuRef}
          className="export-dropdown-menu"
          style={{ position: "fixed", left: menuAnchor.left, top: menuAnchor.top, width: EXPORT_MENU_WIDTH, height: EXPORT_MENU_HEIGHT }}
          role="menu"
          aria-label="选择导出格式"
          data-export-menu={menuAnchor.recordId}
        >
          {EXPORT_FORMAT_OPTIONS.map((opt) => (
            <button
              key={opt.name}
              type="button"
              className="export-menu-option"
              role="menuitem"
              data-export-format={opt.format}
              disabled={exporting}
              onClick={(event) => {
                event.stopPropagation();
                const targetId = menuAnchor.recordId;
                setMenuAnchor(null);
                onExport(targetId, opt.format);
              }}
            >
              <span className="export-option-name">{opt.name}</span>
              <span className="export-option-desc">{opt.desc}</span>
            </button>
          ))}
        </div>
      )}
    </ModalFrame>
  );
}
