import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import VerificationWorkbench from "./VerificationWorkbench";

describe("Verification workbench entry", () => {
  it("starts empty and requires human entry rather than simulating model work", () => {
    const html = renderToStaticMarkup(createElement(VerificationWorkbench));
    expect(html).toContain("Verification Workbench");
    expect(html).toContain("Human-entered role prompts, not model messages");
    expect(html).toContain("Freeze plan before measuring");
    expect(html).toContain("Open synthetic example");
    expect(html).not.toContain("Reported checks met");
    expect(html).not.toContain("https://");
    expect(html).not.toContain("<form");
  });
});
