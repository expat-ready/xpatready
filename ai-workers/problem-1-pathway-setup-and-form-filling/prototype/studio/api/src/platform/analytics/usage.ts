// PF-118 part 2 (SA-9-9a, SA-9-8): the feature-usage port. A plan-gated feature's entry point calls `used(firm, feature)`;
// one row per firm, feature and day (UTC) is kept (a second use that day writes nothing); never what was done inside the
// feature. It runs as the firm (PF-12's wall: a firm writes only its own row). A failure to record never stops the
// feature (it is logged): usage numbers are a count, not a record a person relies on.
import type { PrismaClient } from "@prisma/client";
import { withFirm } from "../firm-scope.ts";
import { logPort } from "../observability/log.ts";

/** The features whose use is counted: one code each (the Usage tab's rows). Which features are plan-gated is not known on
 *  main (no plan gates a feature yet: plans gate limits only); see the PR's question. */
export const FEATURE = /^[a-z][a-z0-9_]{1,39}$/;

export interface FeatureUsagePort { used(firmId: string, feature: string): Promise<void> }

export class FeatureUsage implements FeatureUsagePort {
  constructor(private readonly d: { db: Pick<PrismaClient, "$executeRaw">; now: () => Date }) {}
  async used(firmId: string, feature: string): Promise<void> {
    if (!FEATURE.test(feature)) throw new Error(`feature usage: "${feature}" is not a feature code`);
    const day = this.d.now().toISOString().slice(0, 10);
    try {
      await withFirm(firmId, () => this.d.db.$executeRaw`INSERT INTO platform_feature_usage (firm_id, feature, day) VALUES (${firmId}::uuid, ${feature}, ${day}::date) ON CONFLICT DO NOTHING`);
    } catch (e) { logPort.error("feature_usage_not_recorded", e, { firmId, feature }); }
  }
}
