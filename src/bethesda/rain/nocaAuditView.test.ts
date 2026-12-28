import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import NocaAudit from "./NocaAudit";

describe("NOCA audit desk", () => {
  it("opens as an offline empty receipt desk, with labelled local input and no run authority", () => {
    const html = renderToStaticMarkup(createElement(NocaAudit));
    expect(html).toContain("NOCA audit desk");
    expect(html).toContain("does not install, launch or replay NOCA");
    expect(html).toContain("No receipt open");
    expect(html).toContain('for="noca-receipt-file"');
    expect(html).toContain('id="noca-receipt-file"');
    expect(html).toContain('for="noca-receipt-paste"');
    expect(html).not.toContain("SYNTHETIC_PRIVATE_PAYLOAD");
    expect(html).not.toContain("<form");
    expect(html).not.toContain("https://");
  });
});
