import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { it, expect } from "vitest";
import { methods } from "./toneSources";
it("keeps the scoring code and instrument bound to the approved protocol", () => {
  expect(Object.keys(methods)).toHaveLength(8);
  for (const [path, pin] of Object.entries(methods)) {
    const text = readFileSync(path, "utf8").replaceAll("\r\n", "\n");
    expect(createHash("sha256").update(text).digest("hex"), path).toBe(pin);
  }
});
