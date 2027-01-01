import {
  MASTER_VOLUME_DEFAULT_PERCENT,
  MASTER_VOLUME_MAX_PERCENT,
  MASTER_VOLUME_MIN_PERCENT,
} from "../constants.ts";

// 整体音量纯映射：非有限值回退默认，四舍五入钳制后按线性倍数换算增益。

/** 把任意音量百分比规范化到 [0, 200] 的整数，非有限值回退 100。 */
export function normalizeMasterVolumePercent(percent: number): number {
  if (!Number.isFinite(percent)) {
    return MASTER_VOLUME_DEFAULT_PERCENT;
  }
  return Math.min(
    MASTER_VOLUME_MAX_PERCENT,
    Math.max(MASTER_VOLUME_MIN_PERCENT, Math.round(percent)),
  );
}

/** 线性增益 percent / 100：0→0、50→0.5、100→1、150→1.5、200→2。 */
export function masterVolumeGain(percent: number): number {
  return normalizeMasterVolumePercent(percent) / MASTER_VOLUME_DEFAULT_PERCENT;
}
