import {
  KEY_ACCENT_VELOCITY,
  KEY_BASE_VELOCITY,
  KEY_SOFT_VELOCITY,
  SHIFT_LEFT_CODE,
  SHIFT_RIGHT_CODE,
  type SavedMapping,
} from "../core/index.ts";
import { isReservedCode, shouldIgnoreKeyRepeat } from "./codes.ts";

// 键盘输入：物理键码识别琴键，左右 Shift 未绑定为音符时单独维护力度修饰，不进 pressed 也不建 voice。

export interface KeyboardNoteOnEvent {
  readonly code: string;
  /** 按下瞬间锁定到音符的修饰力度；Shift 被自定义绑定为音符时固定为基准力度 */
  readonly modifierVelocity: number;
}

export interface KeyboardInputParams {
  readonly target: Window | HTMLElement;
  readonly onNoteOn: (event: KeyboardNoteOnEvent) => void;
  readonly onNoteOff: (code: string) => void;
  readonly onControl?: (code: string, pressed: boolean) => void;
  readonly onBlur?: () => void;
  readonly isEditableTarget?: (target: EventTarget | null) => boolean;
  /** 上层提供当前映射，用于判断 Shift 是否已被显式绑定为音符 */
  readonly getMapping?: () => SavedMapping;
}

/** 左右 Shift 已被左右手码表或自定义映射绑定为音符时，该侧优先作为音符。 */
export function isShiftBoundAsNote(mapping: SavedMapping, code: string): boolean {
  return mapping.left.codes.includes(code)
    || mapping.right.codes.includes(code)
    || mapping.customBindings.some((binding) => binding.code === code);
}

/** 左 Shift 轻弹优先，右 Shift 重弹，未修饰为基准力度。 */
export function resolveModifierVelocity(modifiers: ReadonlySet<string>): number {
  if (modifiers.has(SHIFT_LEFT_CODE)) {
    return KEY_SOFT_VELOCITY;
  }
  if (modifiers.has(SHIFT_RIGHT_CODE)) {
    return KEY_ACCENT_VELOCITY;
  }
  return KEY_BASE_VELOCITY;
}

function isShiftCode(code: string): boolean {
  return code === SHIFT_LEFT_CODE || code === SHIFT_RIGHT_CODE;
}

function defaultIsEditable(target: EventTarget | null): boolean {
  if (target === null || typeof HTMLElement === "undefined" || !(target instanceof HTMLElement)) {
    return false;
  }
  return target.isContentEditable || target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement;
}

export class KeyboardInputController {
  private readonly params: KeyboardInputParams;
  private readonly pressed = new Set<string>();
  private readonly modifiers = new Set<string>();
  private attached = false;

  private readonly handleKeyDown = (event: Event): void => {
    const keyboardEvent = event as KeyboardEvent;
    if (shouldIgnoreKeyRepeat(keyboardEvent.repeat)) {
      return;
    }
    if ((this.params.isEditableTarget ?? defaultIsEditable)(keyboardEvent.target)) {
      return;
    }
    const code = keyboardEvent.code;
    if (isReservedCode(code)) {
      keyboardEvent.preventDefault();
      this.params.onControl?.(code, true);
      return;
    }
    if (isShiftCode(code)) {
      const mapping = this.params.getMapping?.();
      if (mapping !== undefined && isShiftBoundAsNote(mapping, code)) {
        if (this.pressed.has(code)) {
          return;
        }
        this.pressed.add(code);
        this.params.onNoteOn({ code, modifierVelocity: KEY_BASE_VELOCITY });
        return;
      }
      this.modifiers.add(code);
      this.params.onControl?.(code, true);
      return;
    }
    if (this.pressed.has(code)) {
      return;
    }
    this.pressed.add(code);
    this.params.onNoteOn({ code, modifierVelocity: resolveModifierVelocity(this.modifiers) });
  };

  private readonly handleKeyUp = (event: Event): void => {
    const keyboardEvent = event as KeyboardEvent;
    if ((this.params.isEditableTarget ?? defaultIsEditable)(keyboardEvent.target)) {
      return;
    }
    const code = keyboardEvent.code;
    if (isReservedCode(code)) {
      keyboardEvent.preventDefault();
      this.params.onControl?.(code, false);
      return;
    }
    if (isShiftCode(code)) {
      this.modifiers.delete(code);
      const mapping = this.params.getMapping?.();
      if (mapping !== undefined && isShiftBoundAsNote(mapping, code)) {
        if (this.pressed.delete(code)) {
          this.params.onNoteOff(code);
        }
        return;
      }
      this.params.onControl?.(code, false);
      return;
    }
    if (!this.pressed.delete(code)) {
      return;
    }
    this.params.onNoteOff(code);
  };

  private readonly handleBlur = (): void => {
    this.releaseAll();
    this.params.onBlur?.();
  };

  constructor(params: KeyboardInputParams) {
    this.params = params;
  }

  attach(): void {
    if (this.attached) {
      return;
    }
    this.params.target.addEventListener("keydown", this.handleKeyDown);
    this.params.target.addEventListener("keyup", this.handleKeyUp);
    this.params.target.addEventListener("blur", this.handleBlur);
    this.attached = true;
  }

  detach(): void {
    if (!this.attached) {
      return;
    }
    this.params.target.removeEventListener("keydown", this.handleKeyDown);
    this.params.target.removeEventListener("keyup", this.handleKeyUp);
    this.params.target.removeEventListener("blur", this.handleBlur);
    this.releaseAll();
    this.attached = false;
  }

  getPressedCodes(): readonly string[] {
    return [...this.pressed];
  }

  getActiveModifierCodes(): readonly string[] {
    return [...this.modifiers];
  }

  releaseAll(): void {
    this.modifiers.clear();
    for (const code of [...this.pressed]) {
      this.pressed.delete(code);
      this.params.onNoteOff(code);
    }
  }
}
