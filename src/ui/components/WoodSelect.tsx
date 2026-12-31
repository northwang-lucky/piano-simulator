import { useEffect, useRef, useState } from "react";

export interface WoodSelectOption<T extends string> {
  readonly value: T;
  readonly label: string;
}

export interface WoodSelectProps<T extends string> {
  readonly name: string;
  readonly options: readonly WoodSelectOption<T>[];
  readonly value: T;
  readonly onChange: (value: T) => void;
  readonly defaultOpen?: boolean;
  /** 可选菜单最大高度：选项较多时限制菜单高度并内部滚动，避免越出弹窗或窗口底部。 */
  readonly menuMaxHeight?: number;
}

/** 木质黄铜 select（168×36）：深木凹槽、黄铜细边、左值右箭头；菜单等宽 32 高选项，琥珀底加黄铜标记点。 */
export function WoodSelect<T extends string>(props: WoodSelectProps<T>) {
  const { name, options, value, onChange, defaultOpen = false, menuMaxHeight } = props;
  const [open, setOpen] = useState(defaultOpen);
  const rootRef = useRef<HTMLDivElement | null>(null);
  const current = options.find((option) => option.value === value) ?? options[0];

  useEffect(() => {
    if (!open) {
      return;
    }
    const handleOutside = (event: MouseEvent): void => {
      if (rootRef.current !== null && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent): void => {
      if (event.key === "Escape") {
        event.stopPropagation();
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEscape, true);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEscape, true);
    };
  }, [open]);

  return (
    <div ref={rootRef} className={`wood-select ${open ? "is-open" : ""}`} data-select={name}>
      <button
        type="button"
        className="wood-select-trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={name}
        onClick={() => setOpen((prev) => !prev)}
      >
        <span className="wood-select-value">{current?.label ?? value}</span>
        <span className={`wood-select-arrow ${open ? "is-up" : ""}`} />
      </button>
      {open && (
        <ul
          className="wood-select-menu"
          role="listbox"
          aria-label={`${name}选项`}
          style={menuMaxHeight !== undefined ? { maxHeight: menuMaxHeight, overflowY: "auto" } : undefined}
        >
          {options.map((option) => {
            const picked = option.value === value;
            return (
              <li key={option.value} role="option" aria-selected={picked}>
                <button
                  type="button"
                  className={`wood-select-option ${picked ? "is-picked" : ""}`}
                  onClick={() => {
                    onChange(option.value);
                    setOpen(false);
                  }}
                >
                  <span className={`wood-select-dot ${picked ? "is-picked" : ""}`} />
                  <span>{option.label}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
