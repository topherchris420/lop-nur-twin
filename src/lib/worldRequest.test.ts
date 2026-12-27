import { afterEach, describe, expect, it } from "vitest";
import { peekWorldRequest, requestWorld, takeWorldRequest } from "./worldRequest";

describe("a world chosen away from the twin", () => {
  afterEach(() => void takeWorldRequest());

  it("is opened once, by whoever takes it", () => {
    requestWorld("rain-lab");
    expect(peekWorldRequest()).toBe("rain-lab");
    expect(takeWorldRequest()).toBe("rain-lab");
    expect(takeWorldRequest()).toBeNull();
  });

  it("asks for nothing when the twin itself is chosen, and forgets an earlier choice", () => {
    requestWorld("bethesda");
    requestWorld("lop-nur");
    expect(peekWorldRequest()).toBeNull();
  });
});
