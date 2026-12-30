import { describe, expect, it, vi } from "vitest";
import { InputManager, TOUCH_LOOK_SCALE, TOUCH_SPRINT_AT } from "./input";

const manager = (over: Partial<ConstructorParameters<typeof InputManager>[0]> = {}) =>
  new InputManager({
    sensitivity: 1,
    adsSensitivity: 0.5,
    invertY: false,
    touch: true,
    ...over,
  });

describe("touch input", () => {
  it("walks with the stick and sprints only near its edge", () => {
    const input = manager();
    input.touchMove(0.3, 0.5);
    expect(input.state).toMatchObject({ moveX: 0.3, moveY: 0.5, sprint: false });
    input.touchMove(0, 1);
    expect(input.state).toMatchObject({ moveX: 0, moveY: 1, sprint: true });
    input.touchMove(0, TOUCH_SPRINT_AT - 0.01);
    expect(input.state.sprint).toBe(false);
  });

  it("never walks faster than a key does", () => {
    const input = manager();
    input.touchMove(4, -9);
    expect(input.state.moveX).toBe(1);
    expect(input.state.moveY).toBe(-1);
  });

  it("turns the way the finger drags, by the player's own settings", () => {
    const input = manager({ sensitivity: 2 });
    input.touchLook(10, 5);
    expect(input.state.lookYaw).toBeCloseTo(-10 * TOUCH_LOOK_SCALE * 2);
    expect(input.state.lookPitch).toBeCloseTo(-5 * TOUCH_LOOK_SCALE * 2);

    const inverted = manager({ invertY: true });
    inverted.touchLook(0, 5);
    expect(inverted.state.lookPitch).toBeCloseTo(5 * TOUCH_LOOK_SCALE);

    const aiming = manager();
    aiming.adsBlend = 1;
    aiming.touchLook(10, 0);
    expect(aiming.state.lookYaw).toBeCloseTo(-10 * TOUCH_LOOK_SCALE * 0.5);
  });

  it("holds the trigger until it is let go, and marks the press once", () => {
    const input = manager();
    input.touchFire(true);
    expect(input.state).toMatchObject({ fire: true, firePressed: true });
    input.endFrame();
    expect(input.state).toMatchObject({ fire: true, firePressed: false });
    input.touchFire(false);
    expect(input.state.fire).toBe(false);
  });

  it("presses one-shot actions for one step", () => {
    const input = manager();
    input.touchPress("reload");
    input.touchPress("jump");
    input.touchPress("crouch");
    input.touchPress("swap");
    expect(input.state).toMatchObject({
      reloadPressed: true,
      jumpPressed: true,
      crouchPressed: true,
      swapPressed: true,
    });
    input.endFrame();
    expect(input.state).toMatchObject({
      reloadPressed: false,
      jumpPressed: false,
      crouchPressed: false,
      swapPressed: false,
    });
  });

  it("lets everything go on reset", () => {
    const input = manager();
    input.touchMove(0, 1);
    input.touchFire(true);
    input.touchAim(true);
    input.touchLook(40, 40);
    input.touchPress("reload");
    input.reset();
    expect(input.state).toMatchObject({
      moveX: 0,
      moveY: 0,
      sprint: false,
      fire: false,
      firePressed: false,
      ads: false,
      reloadPressed: false,
      lookYaw: 0,
      lookPitch: 0,
    });
  });

  it("does not ask a touch screen for the pointer", () => {
    const requestPointerLock = vi.fn();
    const element = { requestPointerLock } as unknown as HTMLElement;
    const listeners = { addEventListener: vi.fn(), removeEventListener: vi.fn() };
    vi.stubGlobal("window", listeners);
    vi.stubGlobal("document", listeners);
    try {
      const touch = manager();
      touch.attach(element);
      touch.requestLock();
      expect(requestPointerLock).not.toHaveBeenCalled();

      const mouse = manager({ touch: false });
      mouse.attach(element);
      mouse.requestLock();
      expect(requestPointerLock).toHaveBeenCalledOnce();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
