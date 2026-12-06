// PF-118 part 2 (SA-9-9a, SA-9-8): the feature-usage port. A plan-gated feature's entry point calls `used(firm, feature)`;
// one row per firm, feature and day (America/Toronto) is kept (a second use that day writes nothing); never what was done inside the
// feature. It runs as the firm (PF-12's wall: a firm writes only its own row). A failure to record never stops the
// feature (it is logged): usage numbers are a count, not a record a person relies on.
import type { PrismaClient } from "@prisma/client";
import { withFirm } from "../firm-scope.ts";
import { logPort } from "../observability/log.ts";
import { BUSINESS_ZONE } from "./zone.ts";   // never nightly.ts: the link and portal doors import this file (FO-15b DW8)

/** The features whose use is counted: one code each (the Usage tab's rows). */
export const FEATURE = /^[a-z][a-z0-9_]{1,39}$/;

/** QA-877: the plan-gated features on main (plans gate limits only, no feature flag yet), each counted at its new use:
 *  a new invitation (seats), a new case (active cases), a new file through the upload rail (storage). Resending an
 *  invitation or reactivating someone also checks seats but is not a new use. Each entry point calls `featureUsed`
 *  once after its work is committed. */
export const PLAN_GATED = { staffInvite: "staff_invite", caseOpen: "case_open", documentUpload: "document_upload" } as const;
export type PlanGatedFeature = typeof PLAN_GATED[keyof typeof PLAN_GATED];

let bound: FeatureUsagePort | null = null;
/** Binds the port the entry points record through (features/platform-analytics.ts at start-up; a suite binds its own).
 *  Returns the one before. Unbound, a use records nothing. */
export function bindFeatureUsage(next: FeatureUsagePort | null): FeatureUsagePort | null { const was = bound; bound = next; return was; }
/** The one line a plan-gated entry point adds. Never throws: a failure to record never stops the feature. */
export async function featureUsed(firmId: string | null | undefined, feature: PlanGatedFeature): Promise<void> {
  if (!bound || !firmId) return;
  try { await bound.used(firmId, feature); } catch (e) { logPort.error("feature_usage_not_recorded", e, { firmId, feature }); }
}

export interface FeatureUsagePort { used(firmId: string, feature: string): Promise<void> }

export class FeatureUsage implements FeatureUsagePort {
  constructor(private readonly d: { db: Pick<PrismaClient, "$executeRaw">; now: () => Date }) {}
  async used(firmId: string, feature: string): Promise<void> {
    if (!FEATURE.test(feature)) throw new Error(`feature usage: "${feature}" is not a feature code`);
    // The business time zone's day (SA-09 BR-15), as the nightly numbers count it.
    const day = new Intl.DateTimeFormat("en-CA", { timeZone: BUSINESS_ZONE, year: "numeric", month: "2-digit", day: "2-digit" }).format(this.d.now());
    // SA-9-23: a demo firm's use is kept like any other; the nightly count reads the marker at run time and leaves it out,
    // so a firm moved out of demo is counted on the next run (QA-877 review: never filtered here).
    try {
      await withFirm(firmId, () => this.d.db.$executeRaw`INSERT INTO platform_feature_usage (firm_id, feature, day) VALUES (${firmId}::uuid, ${feature}, ${day}::date) ON CONFLICT DO NOTHING`);
    } catch (e) { logPort.error("feature_usage_not_recorded", e, { firmId, feature }); }
  }
}
