import { beforeEach, describe, expect, it } from "vitest";
import { battlefield, battlefieldFor } from "./battlefield";
import { BRAIN_KINDS, useGameStore } from "./gameStore";

describe("which rules a match has", () => {
  it("is live for a person and unchanged for everything that is measured", () => {
    for (const brain of BRAIN_KINDS) {
      expect(battlefieldFor(brain)).toBe(brain === "human" ? "live" : "benchmark");
    }
  });

  it("can be pinned either way", () => {
    expect(battlefieldFor("human", "benchmark")).toBe("benchmark");
    expect(battlefieldFor("script", "live")).toBe("live");
  });
});

describe("when the rules may change", () => {
  const store = useGameStore.getState;
  beforeEach(() => {
    store().setScreen("menu");
    store().setBrain("human");
  });

  it("follows the choice in the menu", () => {
    store().setBrain("script");
    expect(store().battlefield).toBe("benchmark");
    expect(battlefield.rules).toBe("benchmark");
    store().setBrain("human");
    expect(store().battlefield).toBe("live");
    expect(battlefield.rules).toBe("live");
  });

  it("does not change under a match somebody takes over", () => {
    store().setBrain("script");
    store().setScreen("playing");
    store().setBrain("human");
    expect(store().battlefield).toBe("benchmark");
    store().setScreen("paused");
    store().setScreen("playing");
    expect(store().battlefield).toBe("benchmark");
  });

  it("is settled again for the next match", () => {
    store().setBrain("script");
    store().setScreen("playing");
    store().setBrain("human");
    store().replayMatchSeed();
    expect(store().battlefield).toBe("live");

    store().setBrain("script");
    expect(store().battlefield).toBe("live");
    store().rerollMatchSeed();
    expect(store().battlefield).toBe("benchmark");

    store().setBrain("human");
    store().setScreen("menu");
    expect(store().battlefield).toBe("live");
  });
});
