import { and, eq, inArray, isNull, or } from "drizzle-orm";
import {
  tmBusinessProfiles,
  tmJobs,
  tmJobVisitAssignees,
  tmJobVisits,
  tmTeamMemberProfiles,
  type DbOrTx,
} from "@kaesava/db/rings/tradie-matters";
import { tradieRolePolicy, type TradieAppRole } from "./policy.js";

export interface TradieAccessContext {
  tenantId: string;
  appId: string;
  userId: string;
  baseRole: string | null;
  appRole: string | null;
  effectiveAppRole: TradieAppRole;
  isOwner: boolean;
  isAdmin: boolean;
  isTradie: boolean;
  isBookkeeper: boolean;
  isAssignedOnly: boolean;
  canReadCostRates: boolean;
  canSendQuotes: boolean;
  canFieldInvoice: boolean;
}

export async function resolveTradieAccessContext(
  db: DbOrTx,
  params: {
    tenantId: string;
    appId: string;
    userId: string;
    role: string | null | undefined;
    appRole: string | null | undefined;
  }
): Promise<TradieAccessContext> {
  const effectiveAppRole =
    tradieRolePolicy.resolveEffectiveRole(params.role, params.appRole) ?? "TRADIE";

  const [[biz], [member]] = await Promise.all([
    db
      .select({
        tradieCanSendQuotes: tmBusinessProfiles.tradieCanSendQuotes,
        tradieCanInvoiceAndCollectPayment: tmBusinessProfiles.tradieCanInvoiceAndCollectPayment,
        adminCanViewMarginsAndWages: tmBusinessProfiles.adminCanViewMarginsAndWages,
      })
      .from(tmBusinessProfiles)
      .where(
        and(
          eq(tmBusinessProfiles.tenantId, params.tenantId),
          eq(tmBusinessProfiles.appId, params.appId),
          isNull(tmBusinessProfiles.archivedAt)
        )
      )
      .limit(1),
    db
      .select({ jobVisibility: tmTeamMemberProfiles.jobVisibility })
      .from(tmTeamMemberProfiles)
      .where(
        and(
          eq(tmTeamMemberProfiles.tenantId, params.tenantId),
          eq(tmTeamMemberProfiles.appId, params.appId),
          eq(tmTeamMemberProfiles.userId, params.userId),
          isNull(tmTeamMemberProfiles.archivedAt)
        )
      )
      .limit(1),
  ]);

  const isOwner = effectiveAppRole === "OWNER";
  const isAdmin = effectiveAppRole === "ADMIN";
  const isTradie = effectiveAppRole === "TRADIE";
  const isBookkeeper = effectiveAppRole === "BOOKKEEPER";

  const adminCanViewMargins = biz?.adminCanViewMarginsAndWages ?? true;
  const canReadCostRates =
    isOwner || isBookkeeper || (isAdmin && adminCanViewMargins);

  const isAssignedOnly = isTradie && (member?.jobVisibility ?? "ASSIGNED_ONLY") !== "ALL_JOBS";
  const canSendQuotes = isOwner || isAdmin || (isTradie && (biz?.tradieCanSendQuotes ?? true));
  const canFieldInvoice =
    isOwner || isAdmin || (isTradie && (biz?.tradieCanInvoiceAndCollectPayment ?? false));

  return {
    tenantId: params.tenantId,
    appId: params.appId,
    userId: params.userId,
    baseRole: params.role ?? null,
    appRole: params.appRole ?? null,
    effectiveAppRole,
    isOwner,
    isAdmin,
    isTradie,
    isBookkeeper,
    isAssignedOnly,
    canReadCostRates,
    canSendQuotes,
    canFieldInvoice,
  };
}

/**
 * Returns null when the caller can see all jobs in the tenant,
 * or the list of visible job IDs when scoped to ASSIGNED_ONLY.
 */
export async function getVisibleJobIdsQuery(
  db: DbOrTx,
  access: Pick<TradieAccessContext, "tenantId" | "appId" | "userId" | "isAssignedOnly">
): Promise<string[] | null> {
  if (!access.isAssignedOnly) return null;

  const [assignedVisits, createdJobs] = await Promise.all([
    db
      .select({ jobId: tmJobVisits.jobId })
      .from(tmJobVisitAssignees)
      .innerJoin(tmJobVisits, eq(tmJobVisitAssignees.visitId, tmJobVisits.id))
      .where(
        and(
          eq(tmJobVisitAssignees.tenantId, access.tenantId),
          eq(tmJobVisitAssignees.userId, access.userId),
          isNull(tmJobVisitAssignees.archivedAt),
          isNull(tmJobVisits.archivedAt)
        )
      ),
    db
      .select({ id: tmJobs.id })
      .from(tmJobs)
      .where(
        and(
          eq(tmJobs.tenantId, access.tenantId),
          eq(tmJobs.appId, access.appId),
          eq(tmJobs.createdBy, access.userId),
          isNull(tmJobs.archivedAt)
        )
      ),
  ]);

  const ids = new Set<string>();
  for (const row of assignedVisits) ids.add(row.jobId);
  for (const row of createdJobs) ids.add(row.id);
  return Array.from(ids);
}

export async function assertJobVisible(
  db: DbOrTx,
  access: Pick<TradieAccessContext, "tenantId" | "appId" | "userId" | "isAssignedOnly">,
  jobId: string
): Promise<void> {
  const visibleIds = await getVisibleJobIdsQuery(db, access);
  if (visibleIds !== null && !visibleIds.includes(jobId)) {
    throw new Error("You do not have access to this job.");
  }
}

export async function assertVisitVisible(
  db: DbOrTx,
  access: Pick<TradieAccessContext, "tenantId" | "appId" | "userId" | "isAssignedOnly">,
  visitId: string
): Promise<void> {
  if (!access.isAssignedOnly) return;
  const [visit] = await db
    .select({ jobId: tmJobVisits.jobId })
    .from(tmJobVisits)
    .where(and(eq(tmJobVisits.id, visitId), eq(tmJobVisits.tenantId, access.tenantId), isNull(tmJobVisits.archivedAt)))
    .limit(1);
  if (!visit) throw new Error("Visit not found.");
  await assertJobVisible(db, access, visit.jobId);
}

export async function getVisibleCrmScope(
  db: DbOrTx,
  access: Pick<TradieAccessContext, "tenantId" | "appId" | "userId" | "isAssignedOnly">
): Promise<{ allowedContactIds: string[] | null; allowedSiteIds: string[] | null }> {
  const visibleJobIds = await getVisibleJobIdsQuery(db, access);
  if (visibleJobIds === null) {
    return { allowedContactIds: null, allowedSiteIds: null };
  }
  if (visibleJobIds.length === 0) {
    return { allowedContactIds: [], allowedSiteIds: [] };
  }
  const jobs = await db
    .select({ customerId: tmJobs.customerId, siteId: tmJobs.siteId })
    .from(tmJobs)
    .where(
      and(
        eq(tmJobs.tenantId, access.tenantId),
        eq(tmJobs.appId, access.appId),
        inArray(tmJobs.id, visibleJobIds),
        or(isNull(tmJobs.archivedAt))
      )
    );
  const contactIds = new Set<string>();
  const siteIds = new Set<string>();
  for (const j of jobs) {
    contactIds.add(j.customerId);
    if (j.siteId) siteIds.add(j.siteId);
  }
  return {
    allowedContactIds: Array.from(contactIds),
    allowedSiteIds: Array.from(siteIds),
  };
}
