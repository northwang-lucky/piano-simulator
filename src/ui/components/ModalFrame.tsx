import type { ReactNode } from "react";

export interface ModalFrameProps {
  readonly width: number;
  readonly height: number;
  readonly title: string;
  readonly subtitle?: string;
  readonly scrimOpacity?: number;
  readonly onScrimClick?: () => void;
  readonly footer?: ReactNode;
  readonly children: ReactNode;
  readonly ariaLabel?: string;
  readonly contentScrollable?: boolean;
  readonly zIndex?: number;
}

/** 通用模态面板：压暗层、胡桃木底、黄铜细边、标题/副标题、分隔线与底部按钮栏（对齐 panel.js）。 */
export function ModalFrame(props: ModalFrameProps) {
  const {
    width, height, title, subtitle, scrimOpacity, onScrimClick,
    footer, children, ariaLabel, contentScrollable = false, zIndex,
  } = props;
  const hasSubtitle = subtitle !== undefined && subtitle.length > 0;
  const panelH = Math.min(height, window.innerHeight - 24);
  const contentY = hasSubtitle ? 100 : 76;
  const footerY = panelH - 64;
  const contentBottom = footer !== undefined ? footerY - 10 : panelH - 20;

  return (
    <div
      className="modal-scrim"
      style={{
        ...(scrimOpacity !== undefined ? { background: `rgba(0, 0, 0, ${scrimOpacity})` } : {}),
        ...(zIndex !== undefined ? { zIndex } : {}),
      }}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && onScrimClick !== undefined) {
          onScrimClick();
        }
      }}
    >
      <section
        className="modal-panel wood-panel"
        style={{ width, height: panelH }}
        role="dialog"
        aria-modal="true"
        aria-label={ariaLabel ?? title}
        data-panel={title}
      >
        <div className="modal-title silk-text">{title}</div>
        {hasSubtitle && <div className="modal-subtitle silk-text">{subtitle}</div>}
        <div className="modal-divider" />
        <div
          className={`modal-content ${contentScrollable ? "is-scrollable" : ""}`}
          style={{
            top: contentY,
            maxHeight: Math.max(60, contentBottom - 6 - contentY),
          }}
        >
          {children}
        </div>
        {footer !== undefined && (
          <div className="modal-footer" style={{ top: footerY }}>
            {footer}
          </div>
        )}
      </section>
    </div>
  );
}
