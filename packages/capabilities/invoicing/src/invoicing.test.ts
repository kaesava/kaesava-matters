import { describe, it, expect } from "vitest";
import { assertValidInvoiceTransition } from "./index.js";

describe("@kaesava/capability-invoicing", () => {
  it("enforces valid invoice lifecycle transitions", () => {
    expect(() => assertValidInvoiceTransition("DRAFT", "SENT")).not.toThrow();
    expect(() => assertValidInvoiceTransition("SENT", "PAID")).not.toThrow();
    expect(() => assertValidInvoiceTransition("PAID", "DRAFT")).toThrow();
  });
});
