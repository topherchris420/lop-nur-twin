import { beforeEach, describe, expect, it } from "vitest";
import { battlefield, battlefieldFor } from "./battlefield";
import { BRAIN_KINDS, useGameStore, type GameScreen } from "./gameStore";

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

describe("when the lobby sets up a new match", () => {
  const store = useGameStore.getState;
  beforeEach(() => {
    store().setScreen("menu");
  });

  it("does so on the way back from a match, however it was left", () => {
    for (const leave of [["paused"], ["results"], ["killcam"], ["paused", "loadout"]]) {
      store().setScreen("playing");
      const played = store().matchNonce;
      for (const screen of leave as GameScreen[]) store().setScreen(screen);
      expect(store().matchNonce, leave.join(" > ")).toBe(played);
      store().setScreen("menu");
      expect(store().matchNonce, leave.join(" > ")).toBe(played + 1);
    }
  });

  it("keeps the seed, so the next match is the same place", () => {
    const { matchSeed } = store();
    store().setScreen("playing");
    store().setScreen("menu");
    expect(store().matchSeed).toBe(matchSeed);
  });

  it("does not for a look at the loadout from the menu", () => {
    const { matchNonce } = store();
    store().setScreen("loadout");
    store().setScreen("menu");
    store().setScreen("menu");
    expect(store().matchNonce).toBe(matchNonce);
  });
});
