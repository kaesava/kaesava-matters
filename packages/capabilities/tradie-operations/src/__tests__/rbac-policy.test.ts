import { describe, expect, it } from "vitest";
import { tradieRolePolicy, validateTradieRolePair } from "../rbac/policy.js";
import { evaluateRoleChangeEntitlement } from "../rbac/entitlements.js";

describe("tradieRolePolicy", () => {
  it("enforces role hierarchy for member management", () => {
    expect(tradieRolePolicy.canManageRole("OWNER", "OWNER", "MEMBER", "ADMIN")).toBe(true);
    expect(tradieRolePolicy.canManageRole("MEMBER", "ADMIN", "MEMBER", "TRADIE")).toBe(true);
    expect(tradieRolePolicy.canManageRole("MEMBER", "ADMIN", "VIEWER", "BOOKKEEPER")).toBe(true);
    expect(tradieRolePolicy.canManageRole("MEMBER", "ADMIN", "OWNER", "OWNER")).toBe(false);
    expect(tradieRolePolicy.canManageRole("MEMBER", "ADMIN", "MEMBER", "ADMIN")).toBe(false);
    expect(tradieRolePolicy.canManageRole("MEMBER", "TRADIE", "VIEWER", "BOOKKEEPER")).toBe(false);
  });

  it("grants scoped bookkeeping permissions to BOOKKEEPER and restricts payouts to OWNER", () => {
    expect(tradieRolePolicy.can("VIEWER", "BOOKKEEPER", "accounting:sync")).toBe(true);
    expect(tradieRolePolicy.can("VIEWER", "BOOKKEEPER", "invoices:record_payment")).toBe(true);
    expect(tradieRolePolicy.can("VIEWER", "BOOKKEEPER", "suppliers:write")).toBe(true);
    expect(tradieRolePolicy.can("VIEWER", "BOOKKEEPER", "jobs:write")).toBe(false);
    expect(tradieRolePolicy.can("MEMBER", "ADMIN", "business:write_payouts")).toBe(false);
    expect(tradieRolePolicy.can("OWNER", "OWNER", "business:write_payouts")).toBe(true);
  });

  it("validates baseRole and appRole pairs", () => {
    expect(validateTradieRolePair("OWNER", "OWNER")).toBe("OWNER");
    expect(validateTradieRolePair("MEMBER", "TRADIE")).toBe("TRADIE");
    expect(validateTradieRolePair("VIEWER", "BOOKKEEPER")).toBe("BOOKKEEPER");
    expect(() => validateTradieRolePair("MEMBER", "BOOKKEEPER")).toThrow();
    expect(() => validateTradieRolePair("MEMBER", null)).toThrow();
  });

  it("blocks Solo plan seat-cap bypass via BOOKKEEPER -> TRADIE promotion", () => {
    const res = evaluateRoleChangeEntitlement({
      planType: "SOLO",
      activeMemberSeats: 1,
      freeViewerSeats: 1,
      currentBaseRole: "VIEWER",
      currentAppRole: "BOOKKEEPER",
      nextBaseRole: "MEMBER",
      nextAppRole: "TRADIE",
    });
    expect(res.allowed).toBe(false);
  });
});
