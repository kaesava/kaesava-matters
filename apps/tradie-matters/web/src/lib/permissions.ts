export type EffectiveTradieRole = "OWNER" | "ADMIN" | "TRADIE" | "BOOKKEEPER";

export function resolveEffectiveTradieRole(
  baseRole?: string | null,
  appRole?: string | null
): EffectiveTradieRole {
  if ((baseRole ?? "").toUpperCase() === "OWNER") return "OWNER";
  const upperApp = (appRole ?? "").toUpperCase();
  if (upperApp === "ADMIN" || upperApp === "TRADIE" || upperApp === "BOOKKEEPER") {
    return upperApp;
  }
  if ((baseRole ?? "").toUpperCase() === "VIEWER") return "BOOKKEEPER";
  return "TRADIE";
}

export function getTradieRoleFlags(baseRole?: string | null, appRole?: string | null) {
  const effectiveRole = resolveEffectiveTradieRole(baseRole, appRole);
  return {
    effectiveRole,
    isOwner: effectiveRole === "OWNER",
    isAdmin: effectiveRole === "ADMIN",
    isOwnerOrAdmin: effectiveRole === "OWNER" || effectiveRole === "ADMIN",
    isTradie: effectiveRole === "TRADIE",
    isBookkeeper: effectiveRole === "BOOKKEEPER",
    canApproveTimesheets: effectiveRole === "OWNER" || effectiveRole === "ADMIN",
    canLogForCrew: effectiveRole === "OWNER" || effectiveRole === "ADMIN",
    canExportPayroll: effectiveRole === "OWNER" || effectiveRole === "ADMIN" || effectiveRole === "BOOKKEEPER",
    canWriteOwnTimesheets: effectiveRole !== "BOOKKEEPER",
    canReadCostRates: effectiveRole === "OWNER" || effectiveRole === "ADMIN" || effectiveRole === "BOOKKEEPER",
    canWriteMaterials: effectiveRole !== "BOOKKEEPER",
  };
}
