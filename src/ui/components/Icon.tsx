import type { CSSProperties } from "react";

export type IconName =
  | "score" | "eject" | "play" | "pause" | "restart" | "keyboard" | "note" | "clock"
  | "record" | "import" | "export" | "check" | "warn" | "list" | "assist" | "stop" | "close"
  | "autoPlay" | "rangeLoop" | "volume" | "volumeMute";

const DEFAULT_ICON_VIEW_BOX = "0 0 14 14";
const VOLUME_ICON_VIEW_BOX = "0 0 20 20";
// 与已确认设计稿 icons.js 的 20×20 喇叭几何一致：实心圆角喇叭身、两道分离圆弧、独立直斜线大叉。
const VOLUME_BODY_PATH = "M 3.4 7.65 L 6 7.4 L 11.1 4.6 L 11.1 15.4 L 6 12.6 L 3.4 12.35 Z";
const VOLUME_WAVE_INNER_PATH = "M 13.72 7.3 A 4.2 4.2 0 0 1 13.72 12.7";
const VOLUME_WAVE_OUTER_PATH = "M 15.86 5.5 A 7 7 0 0 1 15.86 14.5";
const VOLUME_MUTE_LINE_A = "M 14.5 7.6 L 19 12.1";
const VOLUME_MUTE_LINE_B = "M 19 7.6 L 14.5 12.1";
const VOLUME_BODY_STROKE = 0.8;
const VOLUME_WAVE_STROKE = 1.8;
const VOLUME_MUTE_STROKE = 1.9;

export interface IconProps {
  readonly name: IconName;
  readonly size?: number;
  readonly color?: string;
  readonly style?: CSSProperties;
}

/** 按 design/authoring/src/icons.js 矢量绘制 SVG（常规图标 14×14，音量图标 20×20），避免字体符号跨平台差异。 */
export function Icon({ name, size = 16, color = "currentColor", style }: IconProps) {
  const common = { fill: color };
  const viewBox = name === "volume" || name === "volumeMute" ? VOLUME_ICON_VIEW_BOX : DEFAULT_ICON_VIEW_BOX;
  return (
    <svg width={size} height={size} viewBox={viewBox} aria-hidden="true" style={style} focusable="false">
      {name === "score" && (
        <>
          <rect x={0} y={0} width={2} height={14} {...common} />
          <rect x={4} y={1} width={10} height={2} {...common} />
          <rect x={4} y={6} width={10} height={2} {...common} />
          <rect x={4} y={11} width={10} height={2} {...common} />
        </>
      )}
      {name === "play" && <path d="M 1 0 L 13 7 L 1 14 Z" {...common} />}
      {name === "pause" && (
        <>
          <rect x={2} y={1} width={4} height={12} {...common} />
          <rect x={8} y={1} width={4} height={12} {...common} />
        </>
      )}
      {name === "restart" && (
        <>
          <rect x={1} y={1} width={2} height={12} {...common} />
          <path d="M 13 1 L 13 13 L 4 7 Z" {...common} />
        </>
      )}
      {name === "keyboard" && (
        <>
          <rect x={1} y={2} width={12} height={10} fill="none" stroke={color} strokeWidth={1.8} />
          <rect x={4} y={7} width={6} height={2} {...common} />
        </>
      )}
      {name === "note" && (
        // 自然八分音符：倾斜椭圆符头 + 曲线飘旗（在 24 网格绘制后缩放进 14 视图框，避免直角方旗畸形）。
        <g transform="scale(0.5833333)" fill={color}>
          <g transform="translate(-1.4 0)">
            <ellipse cx={10} cy={18} rx={6.2} ry={4.4} transform="rotate(-20 10 18)" />
            <path d="M13.6 18 L13.6 2.4 L16.2 2.4 C19.8 4.2 22.6 6.6 22.8 10.4 C20.6 8.8 18.6 8.4 16.2 9 L16.2 18 Z" />
          </g>
        </g>
      )}
      {name === "clock" && (
        <>
          <circle cx={7} cy={7} r={6} fill="none" stroke={color} strokeWidth={1.8} />
          <rect x={6} y={4} width={2} height={4} {...common} />
          <rect x={6} y={6} width={4} height={2} {...common} />
        </>
      )}
      {name === "record" && <circle cx={7} cy={7} r={6} {...common} />}
      {name === "import" && (
        <>
          <path d="M 6 0 L 8 0 L 8 6 L 11 6 L 7 10 L 3 6 L 6 6 Z" {...common} />
          <rect x={1} y={12} width={12} height={2} {...common} />
        </>
      )}
      {name === "export" && (
        <>
          <path d="M 6 10 L 8 10 L 8 4 L 11 4 L 7 0 L 3 4 L 6 4 Z" {...common} />
          <rect x={1} y={12} width={12} height={2} {...common} />
        </>
      )}
      {name === "check" && <path d="M 0 7 L 2 5 L 5 9 L 12 1 L 14 3 L 5 13 Z" {...common} />}
      {name === "warn" && (
        <>
          <path d="M 7 0 L 14 13 L 0 13 Z" {...common} />
          <rect x={6} y={5} width={2} height={4} fill="#3A1512" />
          <rect x={6} y={10} width={2} height={2} fill="#3A1512" />
        </>
      )}
      {name === "list" && (
        <>
          <rect x={1} y={2} width={2} height={2} {...common} />
          <rect x={5} y={2} width={8} height={2} {...common} />
          <rect x={1} y={6} width={2} height={2} {...common} />
          <rect x={5} y={6} width={8} height={2} {...common} />
          <rect x={1} y={10} width={2} height={2} {...common} />
          <rect x={5} y={10} width={8} height={2} {...common} />
        </>
      )}
      {name === "assist" && (
        <>
          <rect x={0} y={4} width={14} height={2} {...common} />
          <rect x={3} y={1} width={4} height={8} {...common} />
          <rect x={0} y={10} width={14} height={2} {...common} />
          <rect x={8} y={7} width={4} height={8} {...common} />
        </>
      )}
      {name === "eject" && (
        <>
          <path d="M 7 0 L 14 8 L 0 8 Z" {...common} />
          <rect x={1} y={11} width={12} height={2} {...common} />
        </>
      )}
      {name === "stop" && <rect x={2} y={2} width={10} height={10} {...common} />}
      {name === "autoPlay" && (
        // 自动演奏：与自由跟弹同款八分音符母形缩小置左 + 右侧圆角播放三角，二者保持清晰净间距。
        <g transform="scale(0.5833333)" fill={color}>
          <g transform="translate(-1.4 2.4) scale(0.76)">
            <ellipse cx={10} cy={18} rx={6.2} ry={4.4} transform="rotate(-20 10 18)" />
            <path d="M13.6 18 L13.6 2.4 L16.2 2.4 C19.8 4.2 22.6 6.6 22.8 10.4 C20.6 8.8 18.6 8.4 16.2 9 L16.2 18 Z" />
          </g>
          <path d="M17.6 6.8 L22.8 12 L17.6 17.2 Z" stroke={color} strokeWidth={1.4} strokeLinejoin="round" />
        </g>
      )}
      {name === "rangeLoop" && (
        <>
          <rect x={1} y={1} width={2} height={12} {...common} />
          <rect x={11} y={1} width={2} height={12} {...common} />
          <path d="M 10 3 L 4 7 L 10 11 Z" {...common} />
        </>
      )}
      {(name === "volume" || name === "volumeMute") && (
        <>
          <path
            d={VOLUME_BODY_PATH}
            fill={color}
            stroke={color}
            strokeWidth={VOLUME_BODY_STROKE}
            strokeLinejoin="round"
            strokeLinecap="round"
          />
          {name === "volume" ? (
            <>
              <path d={VOLUME_WAVE_INNER_PATH} fill="none" stroke={color} strokeWidth={VOLUME_WAVE_STROKE} strokeLinecap="round" />
              <path d={VOLUME_WAVE_OUTER_PATH} fill="none" stroke={color} strokeWidth={VOLUME_WAVE_STROKE} strokeLinecap="round" />
            </>
          ) : (
            <>
              <path d={VOLUME_MUTE_LINE_A} fill="none" stroke={color} strokeWidth={VOLUME_MUTE_STROKE} strokeLinecap="round" />
              <path d={VOLUME_MUTE_LINE_B} fill="none" stroke={color} strokeWidth={VOLUME_MUTE_STROKE} strokeLinecap="round" />
            </>
          )}
        </>
      )}
      {name === "close" && (
        <>
          <rect x={6} y={-1} width={2} height={16} {...common} transform="rotate(45 7 7)" />
          <rect x={6} y={-1} width={2} height={16} {...common} transform="rotate(-45 7 7)" />
        </>
      )}
    </svg>
  );
}
