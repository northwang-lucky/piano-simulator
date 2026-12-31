import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { createDefaultSavedMapping, Hand, KEY_BASE_VELOCITY } from "../../src/core/index.ts";
import {
  isValidKeyboardCode,
  isShiftBoundAsNote,
  KeyboardInputController,
  PointerInputController,
  resolveModifierVelocity,
  resolvePointerVelocity,
} from "../../src/input/index.ts";
import type { KeyboardNoteOnEvent, PointerNoteOnEvent } from "../../src/input/index.ts";
import type { SavedMapping } from "../../src/core/index.ts";

class FakeEventTarget {
  private readonly listeners = new Map<string, Array<(event: Event) => void>>();
  addEventListener(type: string, listener: (event: Event) => void): void {
    const list = this.listeners.get(type) ?? [];
    list.push(listener);
    this.listeners.set(type, list);
  }
  removeEventListener(type: string, listener: (event: Event) => void): void {
    const list = this.listeners.get(type) ?? [];
    this.listeners.set(type, list.filter((item) => item !== listener));
  }
  emit(type: string, event: Event): void {
    for (const listener of this.listeners.get(type) ?? []) {
      listener(event);
    }
  }
}

class FakeElement {
  constructor(
    private readonly pitch: string | null,
    private readonly rect: { readonly top: number; readonly height: number } = { top: 0, height: 100 },
  ) {}
  closest(): FakeElement | null {
    return this.pitch !== null ? this : null;
  }
  getAttribute(): string | null {
    return this.pitch;
  }
  getBoundingClientRect(): { readonly top: number; readonly height: number } {
    return this.rect;
  }
}

function keyEvent(code: string, repeat = false): KeyboardEvent {
  return { code, repeat, target: null, preventDefault: () => {} } as unknown as KeyboardEvent;
}

function pointerEvent(pointerId: number, clientY: number, target: FakeElement): PointerEvent {
  return { pointerId, clientY, target } as unknown as PointerEvent;
}

function createKeyboardController(getMapping?: () => SavedMapping) {
  const target = new FakeEventTarget();
  const downs: KeyboardNoteOnEvent[] = [];
  const ups: string[] = [];
  const controls: string[] = [];
  let blurred = false;
  const controller = new KeyboardInputController({
    target: target as unknown as Window,
    onNoteOn: (event) => downs.push(event),
    onNoteOff: (code) => ups.push(code),
    onControl: (code) => controls.push(code),
    onBlur: () => { blurred = true; },
    getMapping,
  });
  controller.attach();
  return { target, controller, downs, ups, controls, get blurred() { return blurred; } };
}

function mappingWithBoundShift(code: string): SavedMapping {
  const base = createDefaultSavedMapping();
  return {
    ...base,
    left: { ...base.left, codes: [...base.left.codes, code] },
    customBindings: base.customBindings,
  };
}

describe("键盘输入", () => {
  it("合法键码集合覆盖常规键并拒绝空值与非法值", () => {
    expect(isValidKeyboardCode("KeyA")).toBe(true);
    expect(isValidKeyboardCode("KeyT")).toBe(true);
    expect(isValidKeyboardCode("KeyF")).toBe(true);
    expect(isValidKeyboardCode("Digit7")).toBe(true);
    expect(isValidKeyboardCode("")).toBe(false);
    expect(isValidKeyboardCode("NotACode")).toBe(false);
  });

  it("忽略长按重复，保留键走控制回调，失焦释放全部按键", () => {
    const setup = createKeyboardController();
    const { target, controller, downs, ups, controls } = setup;
    target.emit("keydown", keyEvent("KeyZ"));
    target.emit("keydown", keyEvent("KeyZ", true));
    target.emit("keyup", keyEvent("KeyZ"));
    target.emit("keydown", keyEvent("KeyQ"));
    target.emit("keyup", keyEvent("KeyQ"));
    expect(downs).toEqual([{ code: "KeyZ", modifierVelocity: KEY_BASE_VELOCITY }]);
    expect(ups).toEqual(["KeyZ"]);
    expect(controls).toEqual(["KeyQ", "KeyQ"]);

    target.emit("keydown", keyEvent("KeyX"));
    target.emit("blur", new Event("blur"));
    expect(ups).toEqual(["KeyZ", "KeyX"]);
    expect(setup.blurred).toBe(true);
    expect(controller.getPressedCodes()).toEqual([]);
    controller.detach();
  });

  it("左 Shift 60、右 Shift 115、普通 80、同时按左 Shift 优先，松 Shift 不触发音符释放", () => {
    const { target, controller, downs, ups } = createKeyboardController();
    target.emit("keydown", keyEvent("KeyZ"));
    target.emit("keydown", keyEvent("ShiftLeft"));
    target.emit("keydown", keyEvent("KeyX"));
    target.emit("keydown", keyEvent("ShiftRight"));
    target.emit("keydown", keyEvent("KeyC"));
    target.emit("keyup", keyEvent("ShiftLeft"));
    target.emit("keyup", keyEvent("ShiftRight"));
    target.emit("keyup", keyEvent("KeyZ"));
    target.emit("keyup", keyEvent("KeyX"));
    target.emit("keyup", keyEvent("KeyC"));

    expect(downs).toEqual([
      { code: "KeyZ", modifierVelocity: 80 },
      { code: "KeyX", modifierVelocity: 60 },
      { code: "KeyC", modifierVelocity: 60 },
    ]);
    expect(ups).toEqual(["KeyZ", "KeyX", "KeyC"]);
    expect(controller.getPressedCodes()).toEqual([]);
    expect(controller.getActiveModifierCodes()).toEqual([]);

    target.emit("keydown", keyEvent("ShiftRight"));
    target.emit("keydown", keyEvent("KeyV"));
    expect(downs.at(-1)).toEqual({ code: "KeyV", modifierVelocity: 115 });
    target.emit("keyup", keyEvent("ShiftRight"));
    expect(ups).toEqual(["KeyZ", "KeyX", "KeyC"]);
    controller.detach();
  });

  it("Shift 被 left.codes 或 customBindings 绑定为音符时该侧走音符且基准力度 80", () => {
    let mapping = createDefaultSavedMapping();
    const { target, controller, downs, ups } = createKeyboardController(() => mapping);
    expect(isShiftBoundAsNote(mapping, "ShiftLeft")).toBe(false);
    expect(resolveModifierVelocity(new Set(["ShiftLeft", "ShiftRight"]))).toBe(60);

    mapping = mappingWithBoundShift("ShiftLeft");
    expect(isShiftBoundAsNote(mapping, "ShiftLeft")).toBe(true);
    target.emit("keydown", keyEvent("ShiftLeft"));
    target.emit("keydown", keyEvent("KeyZ"));
    target.emit("keyup", keyEvent("ShiftLeft"));
    target.emit("keyup", keyEvent("KeyZ"));
    expect(downs).toEqual([
      { code: "ShiftLeft", modifierVelocity: 80 },
      { code: "KeyZ", modifierVelocity: 80 },
    ]);
    expect(ups).toEqual(["ShiftLeft", "KeyZ"]);
    expect(controller.getPressedCodes()).toEqual([]);

    const custom = createDefaultSavedMapping();
    mapping = {
      ...custom,
      customBindings: [{ code: "ShiftRight", pitch: 72, hand: Hand.Right }],
    };
    target.emit("keydown", keyEvent("ShiftRight"));
    target.emit("keydown", keyEvent("KeyZ"));
    expect(downs.slice(-2)).toEqual([
      { code: "ShiftRight", modifierVelocity: 80 },
      { code: "KeyZ", modifierVelocity: 80 },
    ]);
    target.emit("keyup", keyEvent("ShiftRight"));
    target.emit("keyup", keyEvent("KeyZ"));
    expect(ups.slice(-2)).toEqual(["ShiftRight", "KeyZ"]);
    controller.detach();
  });
});

beforeAll(() => {
  vi.stubGlobal("HTMLElement", FakeElement);
});

afterAll(() => {
  vi.unstubAllGlobals();
});

describe("鼠标落点力度", () => {
  it("顶部 50、底部 115、越界 clamp、height<=0 回退 80", () => {
    const rect = { top: 100, height: 100 };
    expect(resolvePointerVelocity(100, rect)).toBe(50);
    expect(resolvePointerVelocity(200, rect)).toBe(115);
    expect(resolvePointerVelocity(0, rect)).toBe(50);
    expect(resolvePointerVelocity(999, rect)).toBe(115);
    expect(resolvePointerVelocity(150, rect)).toBe(83);
    expect(resolvePointerVelocity(150, { top: 100, height: 0 })).toBe(80);
    expect(resolvePointerVelocity(150, { top: 100, height: -10 })).toBe(80);
  });

  it("setPointerCapture 抛 NotFoundError 时仍发声，释放不重复不残留", () => {
    const container = new FakeEventTarget();
    (container as unknown as { setPointerCapture: () => void }).setPointerCapture = () => {
      throw new DOMException("No active pointer with the given id is found.", "NotFoundError");
    };
    const downs: PointerNoteOnEvent[] = [];
    const ups: number[] = [];
    const controller = new PointerInputController({
      container: container as unknown as HTMLElement,
      onNoteOn: (event) => downs.push(event),
      onNoteOff: (pitch) => ups.push(pitch),
    });
    controller.attach();
    const whiteKey = new FakeElement("60", { top: 10, height: 100 });
    container.emit("pointerdown", pointerEvent(7, 110, whiteKey));
    expect(downs).toEqual([{ pitch: 60, velocity: 115 }]);
    expect(controller.getActivePitches()).toEqual([60]);

    container.emit("pointerup", pointerEvent(7, 110, whiteKey));
    container.emit("pointerup", pointerEvent(7, 110, whiteKey));
    container.emit("lostpointercapture", pointerEvent(7, 110, whiteKey));
    expect(ups).toEqual([60]);
    expect(controller.getActivePitches()).toEqual([]);
    controller.detach();
    expect(ups).toEqual([60]);
  });

  it("按各自 key rect 计算方向，不同 pointerId 各自记力度与释放", () => {
    const container = new FakeEventTarget();
    const downs: PointerNoteOnEvent[] = [];
    const ups: number[] = [];
    const controller = new PointerInputController({
      container: container as unknown as HTMLElement,
      onNoteOn: (event) => downs.push(event),
      onNoteOff: (pitch) => ups.push(pitch),
    });
    controller.attach();

    const whiteKey = new FakeElement("60", { top: 0, height: 100 });
    const blackKey = new FakeElement("61", { top: 0, height: 60 });
    container.emit("pointerdown", pointerEvent(1, 0, whiteKey));
    container.emit("pointerdown", pointerEvent(2, 100, whiteKey));
    container.emit("pointerdown", pointerEvent(3, 60, blackKey));
    expect(downs).toEqual([
      { pitch: 60, velocity: 50 },
      { pitch: 60, velocity: 115 },
      { pitch: 61, velocity: 115 },
    ]);
    expect(controller.getActivePitches()).toEqual([60, 60, 61]);

    container.emit("pointerup", pointerEvent(1, 0, whiteKey));
    expect(ups).toEqual([60]);
    expect(controller.getActivePitches()).toEqual([60, 61]);
    container.emit("pointercancel", pointerEvent(3, 60, blackKey));
    expect(ups).toEqual([60, 61]);
    controller.detach();
    expect(controller.getActivePitches()).toEqual([]);
  });
});
