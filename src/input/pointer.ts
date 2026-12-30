// 鼠标与触控笔输入：按指针编号跟踪按下与释放，支持移出琴键后抬起。

export interface PointerInputParams {
  readonly container: HTMLElement;
  readonly onNoteOn: (pitch: number) => void;
  readonly onNoteOff: (pitch: number) => void;
  readonly pitchAttribute?: string;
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
    this.activePointers.set(pointerEvent.pointerId, pitch);
    if (this.params.container.setPointerCapture) {
      this.params.container.setPointerCapture(pointerEvent.pointerId);
    }
    this.params.onNoteOn(pitch);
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
