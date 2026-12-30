import { isReservedCode, shouldIgnoreKeyRepeat } from "./codes.ts";

// 键盘输入：使用物理键码，忽略长按重复，失焦释放全部按键。

export interface KeyboardInputParams {
  readonly target: Window | HTMLElement;
  readonly onNoteOn: (code: string) => void;
  readonly onNoteOff: (code: string) => void;
  readonly onControl?: (code: string, pressed: boolean) => void;
  readonly onBlur?: () => void;
  readonly isEditableTarget?: (target: EventTarget | null) => boolean;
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
    if (this.pressed.has(code)) {
      return;
    }
    this.pressed.add(code);
    this.params.onNoteOn(code);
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

  releaseAll(): void {
    for (const code of [...this.pressed]) {
      this.pressed.delete(code);
      this.params.onNoteOff(code);
    }
  }
}
