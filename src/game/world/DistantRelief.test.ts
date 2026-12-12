import { describe, expect, it } from "vitest";
import { SITE_SIZE } from "@/lib/layout";
import { buildRelief } from "./DistantRelief";

describe.each([false, true])("Blacksite relief (detailed=%s)", (detailed) => {
  it("keeps the scenery outside the lakebed with finite, upward-facing geometry", () => {
    const geometry = buildRelief(detailed);
    const positions = geometry.getAttribute("position");
    const normals = geometry.getAttribute("normal");
    const colors = geometry.getAttribute("color");
    expect(geometry.index?.array).toBeInstanceOf(Uint16Array);
    expect(
      [positions, normals, colors].every((a) => a.array.every(Number.isFinite)),
    ).toBe(true);
    let nearest = Infinity;
    let up = Infinity;
    for (let i = 0; i < positions.count; i++) {
      nearest = Math.min(nearest, Math.hypot(positions.getX(i), positions.getZ(i)));
      up = Math.min(up, normals.getY(i));
    }
    expect(nearest).toBeGreaterThan(SITE_SIZE / 2);
    expect(up).toBeGreaterThan(0);
    geometry.dispose();
  });

  it("reproduces the same ridges and joins positions, colors and normals across the wrap", () => {
    const geometry = buildRelief(detailed);
    const second = buildRelief(detailed);
    const stride = geometry.index!.getX(2);
    for (const name of ["position", "color", "normal"]) {
      const a = geometry.getAttribute(name);
      const b = second.getAttribute(name);
      expect(a.array.every((v, i) => v === b.array[i])).toBe(true);
      expect(a.count % stride).toBe(0);
      for (let i = 0; i < a.count; i += stride) {
        const end = i + stride - 1;
        expect([a.getX(i), a.getY(i), a.getZ(i)]).toEqual([
          a.getX(end),
          a.getY(end),
          a.getZ(end),
        ]);
      }
    }
    geometry.dispose();
    second.dispose();
  });
});
