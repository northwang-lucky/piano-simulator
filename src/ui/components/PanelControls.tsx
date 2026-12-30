import type { MouseEvent as ReactMouseEvent, ReactNode } from "react";

export type PanelButtonVariant = "primary" | "secondary" | "danger";

export interface PanelButtonProps {
  readonly label: string;
  readonly variant?: PanelButtonVariant;
  readonly onClick?: () => void;
  readonly disabled?: boolean;
  readonly width?: number;
  readonly height?: number;
  readonly title?: string;
}

export function PanelButton(props: PanelButtonProps) {
  const { label, variant = "secondary", onClick, disabled = false, width, height = 40, title } = props;
  return (
    <button
      type="button"
      className={`panel-button panel-button-${variant}`}
      style={{ ...(width !== undefined ? { width } : {}), height }}
      disabled={disabled}
      onClick={onClick}
      title={title ?? label}
      data-button={label}
    >
      {label}
    </button>
  );
}

export interface MiniButtonProps {
  readonly label: string;
  readonly picked?: boolean;
  readonly disabled?: boolean;
  readonly onClick?: (event: ReactMouseEvent<HTMLButtonElement>) => void;
  readonly width?: number;
  readonly height?: number;
  readonly title?: string;
}

export function MiniButton(props: MiniButtonProps) {
  const { label, picked = false, disabled = false, onClick, width = 52, height = 26, title } = props;
  return (
    <button
      type="button"
      className={`mini-button ${picked && !disabled ? "is-picked" : ""}`}
      style={{ width, height }}
      disabled={disabled}
      onClick={onClick}
      aria-pressed={picked}
      title={title ?? label}
    >
      {label}
    </button>
  );
}

export interface KeyCapProps {
  readonly label: string;
  readonly tone?: "ivory" | "brass";
  readonly width?: number;
}

export function KeyCap({ label, tone = "ivory", width = 40 }: KeyCapProps) {
  return (
    <span className={`key-cap key-cap-${tone}`} style={{ width }}>
      {label}
    </span>
  );
}

export interface PanelAlertProps {
  readonly title: string;
  readonly lines: readonly string[];
  readonly monoTitle?: boolean;
  readonly tone?: "danger" | "brass";
}

/** 信息块：danger 用深红底警示边（移除/删除/容量阻止），brass 用木底黄铜边（持久化风险提示）。 */
export function PanelAlert({ title, lines, monoTitle = false, tone = "danger" }: PanelAlertProps) {
  return (
    <div className={`panel-alert ${tone === "brass" ? "panel-alert-brass" : ""}`} role={tone === "brass" ? "status" : "alert"}>
      <div className={`panel-alert-title ${monoTitle ? "is-mono" : ""}`}>{title}</div>
      {lines.map((line, index) => (
        <div className="panel-alert-line" key={`${index}-${line.slice(0, 8)}`}>{line}</div>
      ))}
    </div>
  );
}

export interface InfoNoteLinesProps {
  readonly lines: readonly ReactNode[];
}

export function InfoNoteLines({ lines }: InfoNoteLinesProps) {
  return (
    <div className="info-note-lines">
      {lines.map((line, index) => (
        <div className="info-note-line" key={index}>{line}</div>
      ))}
    </div>
  );
}
