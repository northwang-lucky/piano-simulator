import { KEY_BASE_VELOCITY, POINTER_MAX_VELOCITY, POINTER_MIN_VELOCITY } from "../core/index.ts";

// 鼠标与触控笔输入：按指针编号跟踪按下与释放，落点越靠下力度越强，按该键自身 rect 计算。

export interface PointerNoteOnEvent {
  readonly pitch: number;
  readonly velocity: number;
}

export interface PointerInputParams {
  readonly container: HTMLElement;
  readonly onNoteOn: (event: PointerNoteOnEvent) => void;
  readonly onNoteOff: (pitch: number) => void;
  readonly pitchAttribute?: string;
}

/** 按 key rect 的 clientY 比例换算 50–115，height<=0 时回退基准力度 80。 */
export function resolvePointerVelocity(
  clientY: number,
  rect: { readonly top: number; readonly height: number },
): number {
  if (!(rect.height > 0)) {
    return KEY_BASE_VELOCITY;
  }
  const ratio = Math.min(1, Math.max(0, (clientY - rect.top) / rect.height));
  return Math.round(POINTER_MIN_VELOCITY + ratio * (POINTER_MAX_VELOCITY - POINTER_MIN_VELOCITY));
}

export class PointerInputController {
  private readonly params: PointerInputParams;
  private readonly activePointers = new Map<number, number>();
  private attached = false;

  private readonly handlePointerDown = (event: Event): void => {
    const pointerEvent = event as PointerEvent;
    const keyElement = (pointerEvent.target as HTMLElement | null)?.closest(
      `[${this.params.pitchAttribute ?? "data-pitch"}]`,
    );
    if (!(keyElement instanceof HTMLElement)) {
      return;
    }
    const pitch = Number(keyElement.getAttribute(this.params.pitchAttribute ?? "data-pitch"));
    if (!Number.isInteger(pitch)) {
      return;
    }
    const velocity = resolvePointerVelocity(
      pointerEvent.clientY,
      keyElement.getBoundingClientRect(),
    );
    // setPointerCapture 对合成 PointerEvent 或已失效指针可能抛 NotFoundError。
    // 捕获失败只表示不做指针捕获，不影响发声；activePointers 与真实发声保持一致。
    if (this.params.container.setPointerCapture) {
      try {
        this.params.container.setPointerCapture(pointerEvent.pointerId);
      } catch {
        // 指针捕获不可用，后续 releasePointer 仍按 pointerId 幂等释放
      }
    }
    this.activePointers.set(pointerEvent.pointerId, pitch);
    this.params.onNoteOn({ pitch, velocity });
  };

  private readonly handlePointerUp = (event: Event): void => {
    const pointerEvent = event as PointerEvent;
    this.releasePointer(pointerEvent.pointerId);
  };

  private readonly handleLostCapture = (event: Event): void => {
    const pointerEvent = event as PointerEvent;
    this.releasePointer(pointerEvent.pointerId);
  };

  constructor(params: PointerInputParams) {
    this.params = params;
  }

  attach(): void {
    if (this.attached) {
      return;
    }
    this.params.container.addEventListener("pointerdown", this.handlePointerDown);
    this.params.container.addEventListener("pointerup", this.handlePointerUp);
    this.params.container.addEventListener("pointercancel", this.handlePointerUp);
    this.params.container.addEventListener("lostpointercapture", this.handleLostCapture);
    this.attached = true;
  }

  detach(): void {
    if (!this.attached) {
      return;
    }
    this.params.container.removeEventListener("pointerdown", this.handlePointerDown);
    this.params.container.removeEventListener("pointerup", this.handlePointerUp);
    this.params.container.removeEventListener("pointercancel", this.handlePointerUp);
    this.params.container.removeEventListener("lostpointercapture", this.handleLostCapture);
    this.releaseAll();
    this.attached = false;
  }

  getActivePitches(): readonly number[] {
    return [...this.activePointers.values()];
  }

  private releasePointer(pointerId: number): void {
    const pitch = this.activePointers.get(pointerId);
    if (pitch === undefined) {
      return;
    }
    this.activePointers.delete(pointerId);
    this.params.onNoteOff(pitch);
  }

  private releaseAll(): void {
    for (const pointerId of [...this.activePointers.keys()]) {
      this.releasePointer(pointerId);
    }
  }
}
