import { describe, expect, it } from "vitest";
import { isValidKeyboardCode, KeyboardInputController } from "../../src/input/index.ts";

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

function keyEvent(code: string, repeat = false): KeyboardEvent {
  return { code, repeat, target: null, preventDefault: () => {} } as unknown as KeyboardEvent;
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
    const target = new FakeEventTarget();
    const downs: string[] = [];
    const ups: string[] = [];
    const controls: string[] = [];
    let blurred = false;
    const controller = new KeyboardInputController({
      target: target as unknown as Window,
      onNoteOn: (code) => downs.push(code),
      onNoteOff: (code) => ups.push(code),
      onControl: (code) => controls.push(code),
      onBlur: () => { blurred = true; },
    });
    controller.attach();
    target.emit("keydown", keyEvent("KeyZ"));
    target.emit("keydown", keyEvent("KeyZ", true));
    target.emit("keyup", keyEvent("KeyZ"));
    target.emit("keydown", keyEvent("KeyQ"));
    target.emit("keyup", keyEvent("KeyQ"));
    expect(downs).toEqual(["KeyZ"]);
    expect(ups).toEqual(["KeyZ"]);
    expect(controls).toEqual(["KeyQ", "KeyQ"]);

    target.emit("keydown", keyEvent("KeyX"));
    target.emit("blur", new Event("blur"));
    expect(ups).toEqual(["KeyZ", "KeyX"]);
    expect(blurred).toBe(true);
    expect(controller.getPressedCodes()).toEqual([]);
    controller.detach();
  });
});
