import { describe, it, expect } from "vitest";
import { assertValidWorkOrderTransition } from "./index.js";

describe("@kaesava/capability-work-orders", () => {
  it("enforces default and custom work order lifecycle transitions", () => {
    expect(() => assertValidWorkOrderTransition("LEAD", "SCHEDULED")).not.toThrow();
    expect(() => assertValidWorkOrderTransition("INVOICED", "LEAD")).toThrow();
    const customGraph = { IN_PROGRESS: ["AWAITING_PARTS", "COMPLETED"], AWAITING_PARTS: ["IN_PROGRESS"] };
    expect(() => assertValidWorkOrderTransition("IN_PROGRESS", "AWAITING_PARTS", customGraph)).not.toThrow();
  });
});
