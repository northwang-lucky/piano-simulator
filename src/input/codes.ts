import { DEFAULT_MAPPING_CODES, isValidKeyboardCode, RESERVED_CODES, ReservedCode } from "../core/index.ts";

// 输入层键位口径：物理按键码与保留键统一取自 core 映射，避免两处定义漂移。

export { DEFAULT_MAPPING_CODES, isValidKeyboardCode, RESERVED_CODES, ReservedCode };

export function isReservedCode(code: string): boolean {
  return RESERVED_CODES.has(code);
}

export function shouldIgnoreKeyRepeat(repeat: boolean): boolean {
  return repeat;
}
