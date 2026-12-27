import { describe, expect, it } from "vitest";
import { lostWords, noFlyWords } from "./absence";

describe("what /live says when it cannot show the fly now", () => {
  it("says it cannot reach ECHO, and that the life does not depend on the page", () => {
    expect(noFlyWords({ status: "lost", cause: "unreachable" })).toEqual({
      title: "No connection",
      text: "We can’t reach ECHO right now. Trying again. ECHO’s life runs on its own server, so this page can’t show it until we reconnect.",
    });
  });

  it("does not promise a retry that is not happening", () => {
    const { text } = noFlyWords({ status: "lost", cause: "unreadable" });
    expect(text).not.toMatch(/trying again|reconnect/i);
    expect(text).toMatch(/reload/i);
  });

  it("passes on what the server says when it answers without a fly", () => {
    const { text } = noFlyWords({ status: "unavailable", reason: "no life is running" });
    expect(text).toContain("no life is running");
    expect(text).toContain("won’t draw a stand-in");
  });

  it("calls a held picture the last reading, never the present", () => {
    for (const cause of ["unreachable", "hidden"] as const)
      expect(lostWords(cause)).toContain("the last reading we received");
  });
});
