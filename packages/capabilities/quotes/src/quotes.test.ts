import { describe, it, expect } from "vitest";
import { assertValidQuoteTransition } from "./index.js";

describe("@kaesava/capability-quotes", () => {
  it("enforces valid quote lifecycle transitions", () => {
    expect(() => assertValidQuoteTransition("DRAFT", "SENT")).not.toThrow();
    expect(() => assertValidQuoteTransition("SENT", "ACCEPTED")).not.toThrow();
    expect(() => assertValidQuoteTransition("ACCEPTED", "DRAFT")).toThrow();
  });
});
