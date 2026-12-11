import { afterEach, describe, expect, it, vi } from "vitest";
import { canCreateWebGLContext } from "./webgl";

afterEach(() => vi.unstubAllGlobals());

describe("WebGL capability check", () => {
  it("requires WebGL 2 even if a WebGL 1 context is available", () => {
    const getContext = vi.fn((kind: string) => (kind === "webgl2" ? null : {}));
    vi.stubGlobal("document", { createElement: () => ({ getContext }) });
    expect(canCreateWebGLContext()).toBe(false);
    expect(getContext).toHaveBeenCalledExactlyOnceWith("webgl2");
  });
  it("still offers a plan when probing is forbidden", () => {
    vi.stubGlobal("document", {
      createElement: () => ({
        getContext: () => {
          throw new Error("blocked");
        },
      }),
    });
    expect(canCreateWebGLContext()).toBe(false);
  });
  it("releases a successful probe", () => {
    const loseContext = vi.fn();
    vi.stubGlobal("document", {
      createElement: () => ({
        getContext: () => ({ getExtension: () => ({ loseContext }) }),
      }),
    });
    expect(canCreateWebGLContext()).toBe(true);
    expect(loseContext).toHaveBeenCalledOnce();
  });
});
