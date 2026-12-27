import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("the offline algorithmic workshop", () => {
  it("checks the actual shipped algorithms and synthetic UI contract", () => {
    expect(() =>
      execFileSync(process.execPath, [
        "--test",
        "scripts/rain-reasoning/engine.test.mjs",
        "scripts/rain-reasoning/ui.test.mjs",
      ]),
    ).not.toThrow();
  });
  it("uses a local static page with same-origin assets and no inline code", () => {
    const html = readFileSync("public/rain-reasoning/index.html", "utf8");
    expect(html).toContain('src="./workshop.js"');
    expect(html).toContain('href="./workshop.css"');
    expect(html).not.toMatch(/<script(?![^>]*\bsrc=)/);
    const vercel = readFileSync("vercel.json", "utf8");
    expect(vercel).toContain("rain-reasoning(?:/|$)");
    const commons = readFileSync("src/bethesda/rain/ResearchCommons.tsx", "utf8");
    expect(commons).toContain('href="/rain-reasoning/index.html"');
  });
});
