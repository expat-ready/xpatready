// PF-11c part 2: the platform's own purger (ports/firm-purge.ts). A closed firm's platform rows that a firm's own session
// may delete today, as a table list, children first: settings, sales tax numbers (SA4-TAXNUM: issued invoices keep
// their own copy, so no keep class), notification choices, staff invitations, firm exports,
// client portal invitations and sign-in credentials, the staff's sign-in credentials, role grants and office links.
// Not here, on purpose: platform_firm (kept, SA-2-21), every audit line (BR-1, BR-8), platform_session_revocation (the
// record that the firm's sessions ended). Part 2b, each with its own change: the rows other modules point at
// (platform_staff, platform_office, platform_client_account: RESTRICT foreign keys, so after every module's purger); the
// tables whose own trigger refuses any delete (web address and its history, terms acceptances, support tickets and
// messages, the storage mark, limit changes, subscription changes and so the subscription, person exports); and the
// tables only our staff write (feature usage, account manager, demo marker). plat_* rows belong to their own modules'
// purgers (register, import, custom fields, tasks, files). A floored class (rule 3) has no table here yet: the platform's
// own billing rows (our_billing) come with the subscription in part 2b; the step's floor path is proven by the test module.
// It names its tables (rule 7): the tables it leaves are named by no purger, so purge.ts blocks every firm until part 2b.
import type { Prisma } from "@prisma/client";
import type { FirmPurger, KeptRows, PurgeOrder, PurgeOutcome } from "../../../../ports/firm-purge.ts";
import type { KeepClass } from "../../../../ports/keep-period.ts";

type Tx = Prisma.TransactionClient;
type Table = { table: string; keep?: KeepClass };

/** Deleted in this order (a child before its parent). Names are fixed here, never from input. */
export const PLATFORM_PURGE_TABLES: readonly Table[] = Object.freeze([
  { table: "platform_firm_setting" }, { table: "platform_firm_tax" }, { table: "platform_notification_preference" },
  { table: "platform_invitation" }, { table: "platform_firm_export" },
  { table: "platform_client_invitation" }, { table: "platform_client_credential" },
  { table: "platform_staff_credential" }, { table: "platform_role_grant" }, { table: "platform_staff_office" },
].map((t) => Object.freeze(t)));

const NAME = /^[a-z][a-z0-9_]*$/;
for (const t of PLATFORM_PURGE_TABLES) if (!NAME.test(t.table)) throw new Error(`platform purger: "${t.table}" is not a table name`);

export const platformPurger: FirmPurger<Tx> = {
  module: "platform",
  tables: PLATFORM_PURGE_TABLES.map((t) => t.table),
  async kept(tx: Tx, order: PurgeOrder): Promise<KeptRows[]> {
    const out: KeptRows[] = [];
    for (const t of PLATFORM_PURGE_TABLES) {
      if (!t.keep) continue;
      const rows = await tx.$queryRawUnsafe<{ r: Record<string, unknown> }[]>(`select to_jsonb(x) as r from "${t.table}" x where x.firm_id = $1::uuid order by x.id`, order.firmId);
      if (rows.length) out.push({ cls: t.keep, table: t.table, rows: rows.map((x) => x.r) });
    }
    return out;
  },
  async purge(tx: Tx, order: PurgeOrder): Promise<PurgeOutcome> {
    const counts: string[] = [];
    let rows = 0;
    for (const t of PLATFORM_PURGE_TABLES) {
      const n = await tx.$executeRawUnsafe(`delete from "${t.table}" where firm_id = $1::uuid`, order.firmId);
      if (n) { rows += n; counts.push(`${t.table} ${n}`); }
    }
    return rows ? { outcome: "PURGED", rows, note: counts.join(", ").slice(0, 300) } : { outcome: "NOTHING", rows: 0, note: "no platform rows" };
  },
};
