import { describe, it, expect } from "vitest";
import { assertValidTimesheetTransition } from "./schemas.js";

describe("@kaesava/capability-timesheets", () => {
  it("allows valid lifecycle transitions and rejects invalid ones", () => {
    expect(() => assertValidTimesheetTransition("RUNNING", "LOGGED")).not.toThrow();
    expect(() => assertValidTimesheetTransition("LOGGED", "APPROVED")).not.toThrow();
    expect(() => assertValidTimesheetTransition("INVOICED", "RUNNING")).toThrow();
  });
});
