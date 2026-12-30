// 浏览器 KeyboardEvent.code 的合法物理键位集合，用于拒绝空值或非法按键码。

function range(prefix: string, start: number, end: number): string[] {
  return Array.from({ length: end - start + 1 }, (_, index) => `${prefix}${start + index}`);
}

const LETTER_CODES: readonly string[] = ["KeyA","KeyB","KeyC","KeyD","KeyE","KeyF","KeyG","KeyH","KeyI","KeyJ","KeyK","KeyL","KeyM","KeyN","KeyO","KeyP","KeyQ","KeyR","KeyS","KeyT","KeyU","KeyV","KeyW","KeyX","KeyY","KeyZ"];

const EXTRA_CODES = [
  "Backquote", "Minus", "Equal", "BracketLeft", "BracketRight", "Backslash",
  "Semicolon", "Quote", "Comma", "Period", "Slash",
  "Space", "Enter", "Tab", "Escape", "Backspace", "Delete", "Insert",
  "Home", "End", "PageUp", "PageDown", "CapsLock", "NumLock",
  "ScrollLock", "Pause", "PrintScreen", "ContextMenu",
  "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight",
  "ShiftLeft", "ShiftRight", "ControlLeft", "ControlRight",
  "AltLeft", "AltRight", "MetaLeft", "MetaRight",
  "NumpadDecimal", "NumpadDivide", "NumpadMultiply", "NumpadSubtract",
  "NumpadAdd", "NumpadEnter", "NumpadEqual", "NumpadComma",
  "IntlBackslash", "IntlRo", "IntlYen",
];

export const VALID_KEYBOARD_CODES: ReadonlySet<string> = new Set([
  ...LETTER_CODES,
  ...range("Digit", 0, 9),
  ...range("Numpad", 0, 9),
  ...range("F", 1, 12),
  ...EXTRA_CODES,
]);


export function isValidKeyboardCode(code: string): boolean {
  return typeof code === "string" && code.length > 0 && VALID_KEYBOARD_CODES.has(code);
}
