import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ARRIVAL_WORLD_IDS, getWorld, WORLDS } from "./worlds";

describe("the list of worlds", () => {
  it("names each world once", () => {
    expect(new Set(WORLDS.map((w) => w.id)).size).toBe(WORLDS.length);
    expect(new Set(WORLDS.map((w) => w.title)).size).toBe(WORLDS.length);
  });

  it("says what every world is beside what it invites you to do", () => {
    for (const world of WORLDS) {
      expect(world.basis, world.id).not.toBe("");
      expect(world.invitation, world.id).not.toBe("");
    }
    // The fiction and the alternate history must never read as the reconstruction.
    expect(getWorld("blacksite").basis).toMatch(/fictional/i);
    expect(getWorld("noeterra").basis).toMatch(/alternate history/i);
  });

  it("leads only to routes that exist, and outside only over https in a new tab", () => {
    for (const { id, basis, entry } of WORLDS) {
      if (entry.kind === "route")
        expect(existsSync(`src/routes${entry.to}.tsx`), id).toBe(true);
      if (entry.kind === "external") {
        expect(new URL(entry.href).protocol, id).toBe("https:");
        expect(basis, id).toMatch(/new tab/);
      }
    }
  });

  it("offers four doors at the arrival, none of them the twin or another site", () => {
    expect(ARRIVAL_WORLD_IDS).toHaveLength(4);
    for (const id of ARRIVAL_WORLD_IDS) {
      expect(id).not.toBe("lop-nur");
      expect(getWorld(id).entry.kind).not.toBe("external");
    }
  });

  it("is the list the navigation check and the controls guide describe", () => {
    const tool = readFileSync("tools/world-navigation.mjs", "utf8");
    const expected = /const expected = \[([^\]]*)\]/.exec(tool)?.[1] ?? "";
    expect([...expected.matchAll(/"([^"]+)"/g)].map((m) => m[1])).toEqual(
      WORLDS.map((w) => w.title),
    );
    const guide = readFileSync("docs/CONTROLS.md", "utf8");
    for (const { title } of WORLDS)
      expect(guide).toMatch(new RegExp(`^\\| ${title} `, "m"));
  });
});
