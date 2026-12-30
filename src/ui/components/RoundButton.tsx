import type { IconName } from "./Icon.tsx";
import { Icon } from "./Icon.tsx";

export interface RoundButtonProps {
  readonly label: string;
  readonly icon: IconName;
  readonly onClick?: () => void;
  readonly disabled?: boolean;
  readonly primary?: boolean;
  /** stateRing 为 true 时按状态控件画环形背光（on 决定亮灭），否则为纯动作按钮。 */
  readonly stateRing?: boolean;
  readonly on?: boolean;
  readonly ledColor?: string;
  readonly width?: number;
  readonly title?: string;
}

export function RoundButton(props: RoundButtonProps) {
  const {
    label, icon, onClick, disabled = false, primary = false,
    stateRing = false, on = false, ledColor = "var(--state-led-on)",
    width = 72, title,
  } = props;
  const ringLit = stateRing && on && !disabled;
  const classes = [
    "labeled-button",
    primary ? "is-primary" : "",
    disabled ? "is-disabled" : "",
  ].filter(Boolean).join(" ");

  return (
    <button
      type="button"
      className={classes}
      style={{ width }}
      disabled={disabled}
      onClick={onClick}
      title={title ?? label}
      aria-label={label}
      aria-pressed={stateRing ? on : undefined}
      data-label={label}
      data-on={stateRing ? String(on) : undefined}
    >
      <span className="round-button-disc">
        <span className="round-button-cap">
          {stateRing && (
            <span
              className={`round-button-state-ring ${ringLit ? "is-lit" : ""}`}
              style={ringLit ? { borderColor: ledColor, boxShadow: `0 0 6px ${ledColor}` } : undefined}
            />
          )}
          <span className="round-button-icon">
            <Icon name={icon} size={15} color="var(--ink-silk)" />
          </span>
        </span>
      </span>
      <span className="silk-label round-button-label">{label}</span>
    </button>
  );
}
