import { useEffect, useState } from "react";
import {
  Hand, MappingConflictReason, MIDI_MIN, RESERVED_CODES, ReservedCode,
  bindCustomCode, getEffectiveWindow, isValidKeyboardCode, midiToNoteName, restoreDefaultMapping,
} from "../../core/index.ts";
import type { SavedMapping } from "../../core/index.ts";
import { codeToShortLabel, formatHandRange } from "../model/labels.ts";
import type { MappingCaptureTarget } from "../model/types.ts";
import { ModalFrame } from "../components/ModalFrame.tsx";
import { KeyCap, MiniButton, PanelAlert, PanelButton } from "../components/PanelControls.tsx";

export interface MappingPanelProps {
  readonly mapping: SavedMapping;
  readonly onChange: (next: SavedMapping) => void;
  readonly onClose: () => void;
  readonly disabled?: boolean;
  readonly onCapturingChange?: (active: boolean) => void;
}

interface ConflictState {
  readonly title: string;
  readonly detail: string;
  readonly holderPitch: number | null;
  readonly reassignable: boolean;
  readonly code: string;
}

const CONTROL_ITEMS = [
  { glyph: "空格", label: "手动踏板", hint: "按住踩下，松开释放" },
  { glyph: "Q", label: "左手降八度", hint: "每按一次降一个八度" },
  { glyph: "E", label: "左手升八度", hint: "每按一次升一个八度" },
  { glyph: ",", label: "右手降八度", hint: "每按一次降一个八度" },
  { glyph: ".", label: "右手升八度", hint: "每按一次升一个八度" },
] as const;

function isReservedForCapture(code: string): boolean {
  if (RESERVED_CODES.has(code)) {
    return true;
  }
  return code === ReservedCode.Space;
}

/** A-06 / A-07：自定义映射与按键捕获；复用 core 的 bindCustomCode，重复占用先提示冲突再给两个解决方向。 */
export function MappingPanel({ mapping, onChange, onClose, disabled = false, onCapturingChange }: MappingPanelProps) {
  const [capturing, setCapturing] = useState<MappingCaptureTarget | null>(null);
  const [conflict, setConflict] = useState<ConflictState | null>(null);

  useEffect(() => {
    onCapturingChange?.(capturing !== null);
  }, [capturing, onCapturingChange]);

  const applyBinding = (target: MappingCaptureTarget, code: string, force: boolean): void => {
    if (!isValidKeyboardCode(code) || isReservedForCapture(code)) {
      const reason = RESERVED_CODES.has(code)
        ? "该键属于保留控制键（空格踏板、Q/E 左手八度、逗号/句号右手八度），不能用于音符映射。"
        : "该按键码无效，请按键盘上的常规字母、数字或符号键。";
      setConflict({
        title: `${codeToShortLabel(code) || "未知键"} 不能绑定音符`,
        detail: reason,
        holderPitch: null,
        reassignable: false,
        code,
      });
      return;
    }

    // 查找该键当前是否绑在其他钢琴音高上（自定义映射优先，其次左右手默认窗口槽位）。
    const customOwner = mapping.customBindings.find((binding) => binding.code === code);
    let holderPitch: number | null = customOwner ? customOwner.pitch : null;
    if (holderPitch === null) {
      for (const hand of [Hand.Left, Hand.Right]) {
        const win = getEffectiveWindow(mapping, hand, 0);
        const slot = win.codes.indexOf(code);
        if (slot >= 0) {
          holderPitch = win.windowStart + slot;
          break;
        }
      }
    }

    if (!force && holderPitch !== null && (holderPitch !== target.pitch || (customOwner !== undefined && customOwner.hand !== target.hand))) {
      setConflict({
        title: `键 ${codeToShortLabel(code)} 已被 ${midiToNoteName(holderPitch)} 占用`,
        detail: `先释放 ${midiToNoteName(holderPitch)} 的绑定再绑定 ${target.label}，或选择立即替换原绑定。`,
        holderPitch,
        reassignable: true,
        code,
      });
      return;
    }

    const [err, next] = bindCustomCode({
      mapping,
      hand: target.hand,
      code,
      pitch: Math.max(MIDI_MIN, target.pitch),
    });
    if (err !== null) {
      const detail = err === MappingConflictReason.ReservedCode
        ? "该键为保留控制键，请换一个键。"
        : "按键码或目标音高不合法，请重新按键。";
      setConflict({ title: "无法完成绑定", detail, holderPitch: null, reassignable: false, code });
      return;
    }
    onChange(next);
    setCapturing(null);
    setConflict(null);
  };

  useEffect(() => {
    if (capturing === null) {
      return;
    }
    const handleKeyDown = (event: KeyboardEvent): void => {
      event.preventDefault();
      event.stopPropagation();
      if (event.repeat) {
        return;
      }
      if (event.key === "Escape" || event.code === "Escape") {
        setCapturing(null);
        setConflict(null);
        return;
      }
      applyBinding(capturing, event.code, false);
    };
    window.addEventListener("keydown", handleKeyDown, true);
    return () => window.removeEventListener("keydown", handleKeyDown, true);
  });

  const renderGroup = (hand: Hand, title: string, top: number) => {
    const win = getEffectiveWindow(mapping, hand, 0);
    const rangeText = formatHandRange(win.windowStart);
    return (
      <div style={{ position: "absolute", left: 0, top, width: "100%" }}>
        <div className="silk-text mapping-group-title">{`${title} ${rangeText}`}</div>
        {Array.from({ length: 12 }, (_, slot) => {
          const pitch = win.windowStart + slot;
          const noteName = midiToNoteName(pitch);
          const custom = mapping.customBindings.find((b) => b.hand === hand && b.pitch === pitch);
          const code = custom?.code ?? win.codes[slot] ?? null;
          const isCapturing = capturing !== null && capturing.hand === hand && capturing.pitch === pitch;
          const isConflictHolder = conflict !== null && conflict.holderPitch === pitch && code !== null;
          return (
            <button
              key={slot}
              type="button"
              className={`panel-row mapping-cell ${isCapturing ? "is-highlight" : ""} ${isConflictHolder ? "is-conflict" : ""}`}
              style={{
                position: "absolute",
                left: (slot % 6) * 120,
                top: 24 + Math.floor(slot / 6) * 56,
                width: 112,
                height: 52,
              }}
              disabled={disabled}
              onClick={() => {
                setConflict(null);
                setCapturing({ hand, pitch, label: noteName });
              }}
              data-mapping-pitch={pitch}
              data-mapping-hand={hand}
              aria-label={`改绑 ${noteName}`}
            >
              <span className="mapping-note-name">{noteName}</span>
              <KeyCap label={code !== null ? codeToShortLabel(code) : "?"} />
            </button>
          );
        })}
      </div>
    );
  };

  const isCaptureMode = capturing !== null || conflict !== null;
  const customSummary = mapping.customBindings.length === 0
    ? "点击上方音名格改绑任意钢琴键"
    : mapping.customBindings.slice(0, 4).map((b) => `${codeToShortLabel(b.code)}→${midiToNoteName(b.pitch)}`).join(" · ");

  return (
    <ModalFrame
      width={780}
      height={isCaptureMode ? 690 : 620}
      title={isCaptureMode ? "按键捕获" : "自定义映射"}
      subtitle={capturing !== null
        ? `正在为 ${capturing.label} 等待新键，按下要绑定的键（Esc 取消）。`
        : "逐键改绑，保存在本机，刷新后保留。空格、Q、E、逗号和句号是保留控制键，音符键不能占用。"}
      onScrimClick={() => {
        if (capturing !== null || conflict !== null) {
          setCapturing(null);
          setConflict(null);
        } else {
          onClose();
        }
      }}
      footer={(
        <>
          <PanelButton
            label="恢复默认"
            onClick={() => {
              setCapturing(null);
              setConflict(null);
              onChange(restoreDefaultMapping());
            }}
            width={120}
          />
          {capturing !== null && conflict === null && (
            <PanelButton
              label="取消捕获"
              onClick={() => setCapturing(null)}
              width={110}
            />
          )}
          <PanelButton label="完成" variant="primary" onClick={onClose} width={132} />
        </>
      )}
    >
      <fieldset disabled={disabled} style={{ border: "none", padding: 0, margin: 0, position: "relative", height: isCaptureMode ? 590 : 520 }}>
        {conflict !== null && (
          <div className="panel-alert mapping-conflict-alert" style={{ position: "absolute", left: 0, top: 0, width: "100%" }}>
            <div className="panel-alert-title">{conflict.title}</div>
            <div className="panel-alert-line">{conflict.detail}</div>
            <div className="mapping-conflict-actions">
              {conflict.reassignable && capturing !== null && (
                <MiniButton
                  label="替换原绑定"
                  width={96}
                  height={28}
                  onClick={() => applyBinding(capturing, conflict.code, true)}
                />
              )}
              <MiniButton
                label={conflict.reassignable ? "继续等待按键" : "重新按键"}
                width={96}
                height={28}
                onClick={() => setConflict(null)}
              />
              <MiniButton
                label="取消改绑"
                width={88}
                height={28}
                onClick={() => {
                  setCapturing(null);
                  setConflict(null);
                }}
              />
            </div>
          </div>
        )}

        {renderGroup(Hand.Left, "左手", conflict !== null ? 74 : 0)}
        {renderGroup(Hand.Right, "右手", (conflict !== null ? 74 : 0) + 144)}

        <div style={{ position: "absolute", left: 0, top: (conflict !== null ? 74 : 0) + 288, width: "100%" }}>
          <div className="silk-text mapping-group-title">保留控制键</div>
          {CONTROL_ITEMS.map((info, index) => (
            <div
              key={info.glyph}
              className="panel-row control-key-row"
              style={{
                position: "absolute",
                left: (index % 3) * 242,
                top: 24 + Math.floor(index / 3) * 60,
                width: 232,
                height: 52,
              }}
            >
              <KeyCap label={info.glyph} tone="brass" width={56} />
              <div className="control-key-text">
                <div className="control-key-label">{info.label}</div>
                <div className="control-key-hint">{info.hint}</div>
              </div>
            </div>
          ))}
          <div
            className="panel-row control-key-row custom-summary-cell"
            style={{ position: "absolute", left: 2 * 242, top: 84, width: 232, height: 52 }}
          >
            <div className="control-key-text">
              <div className="control-key-label">自定义映射 {mapping.customBindings.length} 项</div>
              <div className="control-key-hint custom-summary-hint" title={customSummary}>{customSummary}</div>
            </div>
          </div>
          <div
            className="silk-text"
            style={{ position: "absolute", left: 2, top: 140, width: "100%", fontSize: 12, lineHeight: "16px", whiteSpace: "nowrap" }}
            data-mapping-shift-note="true"
          >
            力度提示：未绑定时左 Shift 轻弹（60）、普通键 80、右 Shift 重弹（115）；已绑定音符的 Shift 仍弹原音符。
          </div>
        </div>
      </fieldset>
    </ModalFrame>
  );
}
