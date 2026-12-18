// STAGING-NO-SEED-DEMO (P-1100 (3), P-1096 (4), founder 18 Dec "Yes, three fixes"): the seeded firms stay on staging for
// automated checks only and never show in a demo. The staging reset (tools/staging-reset.ts, step a) loads them as before
// and then marks each one check-only: the firm setting platform.check_only (settings.ts CHECK_ONLY) set to true through
// the settings write path, so each mark has its own audit line (actor system:staging-reset). A setting, not a column: no
// migration. Idempotent: a firm already marked is left as it is (no second line); a firm that is not there is skipped.
// What reads the mark: checkOnlyFirmSql, the clause our console's firm lists add (the Firms page and the two privacy firm
// pickers, GET /api/system/firms; the support queue, GET /api/system/support/tickets). Signing in never reads it: the
// automated checks still sign in to a check-only firm, and one firm asked for by its id still opens.
// A Local copy never runs the staging reset, so nothing there is marked; production has no seeded firms (and refuses the
// reset). Runs as the database's owner without superuser or BYPASSRLS (RDS), as seedSampleSettings does (PF-8b F8).
import { Prisma, type PrismaClient } from "@prisma/client";
import { firmInTransaction, firmOfKey } from "./firm-scope.ts";
import { platformAuditWorkspaceId } from "./identity/audit.ts";
import { CHECK_ONLY, writeSetting } from "./settings.ts";
import { DEMO_FIRM_KEY, sampleFirmKeys } from "./seed-sample-firms.ts";

export const CHECK_ONLY_ACTOR = "system:staging-reset";
export const CHECK_ONLY_REASON = "seeded firm: automated checks only, never in a demo (STAGING-NO-SEED-DEMO)";

/** The firms the staging reset marks: the seed's Sample firms (samples/firms.json) and QA-871's Demo firm (Sample). */
export const checkOnlyFirmKeys = (): string[] => [...sampleFirmKeys(), DEMO_FIRM_KEY];

/** SQL: true when the firm row aliased `alias` (default f) is marked check-only; a firm list adds `AND NOT (…)`. */
export const checkOnlyFirmSql = (alias = "f"): Prisma.Sql => {
  if (!/^[a-z][a-z0-9_]*$/.test(alias)) throw new Error(`checkOnlyFirmSql: "${alias}" is not a table alias`);
  return Prisma.sql`EXISTS (SELECT 1 FROM platform_firm_setting co WHERE co.firm_id = ${Prisma.raw(alias)}.id AND co.key = ${CHECK_ONLY.key} AND co.value = 'true'::jsonb)`;
};

/** Marks each named firm check-only (one audited write each); returns the keys newly marked. */
export async function markCheckOnly(db: PrismaClient, keys: string[] = checkOnlyFirmKeys()): Promise<string[]> {
  const marked: string[] = [];
  for (const key of keys) {
    const done = await db.$transaction(async (tx) => {
      // PF-8b F8: found across the walls by its key, then written as that firm (as seedSampleSettings)
      const id = await firmOfKey(tx, key, async () => (await tx.platformFirm.findUnique({ where: { key }, select: { id: true } }))?.id ?? null);
      if (!id) return false;
      await firmInTransaction(tx, id);
      const there = await tx.platformFirmSetting.findFirst({ where: { firmId: id, key: CHECK_ONLY.key } });
      if (there && there.value === true) { await firmInTransaction(tx, null); return false; }
      await writeSetting(tx, { firmId: id, key: CHECK_ONLY.key, value: true, by: CHECK_ONLY_ACTOR, workspaceId: await platformAuditWorkspaceId(tx), reason: CHECK_ONLY_REASON });
      await firmInTransaction(tx, null);
      return true;
    });
    if (done) marked.push(key);
  }
  return marked;
}
