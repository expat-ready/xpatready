// PF-11c part 2: the platform's own purger (ports/firm-purge.ts). A closed firm's platform rows, as a table list, children
// first: settings, notification choices, web address, invitations, exports, usage and limits, terms acceptances, support
// tickets, the staff's and clients' sign-in credentials, role grants, office links, and the subscription (our billing: a
// floor of 7 years, AUD-5, so its rows are given to the step's archive copy first, rule 3).
// Not here, on purpose: platform_firm (kept, SA-2-21), every audit line (BR-1, BR-8), platform_session_revocation (the
// record that the firm's sessions ended), and the rows other modules point at (platform_staff, platform_office,
// platform_client_account): their foreign keys are RESTRICT, so they go with part 2b, once every module has its purger;
// plat_* rows belong to their own modules' purgers (register, import, custom fields, tasks, files), also part 2b.
import type { Prisma } from "@prisma/client";
import type { FirmPurger, KeptRows, PurgeOrder, PurgeOutcome } from "../../../../ports/firm-purge.ts";
import type { KeepClass } from "../../../../ports/keep-period.ts";

type Tx = Prisma.TransactionClient;
type Table = { table: string; keep?: KeepClass };

/** Deleted in this order (a child before its parent). Names are fixed here, never from input. */
export const PLATFORM_PURGE_TABLES: readonly Table[] = Object.freeze([
  { table: "platform_support_message" }, { table: "platform_support_ticket" },
  { table: "platform_subscription_change", keep: "our_billing" }, { table: "platform_subscription", keep: "our_billing" },
  { table: "platform_firm_setting" }, { table: "platform_notification_preference" },
  { table: "platform_firm_web_address" }, { table: "platform_firm_address_history" },
  { table: "platform_invitation" }, { table: "platform_firm_export" }, { table: "platform_person_export" },
  { table: "platform_feature_usage" }, { table: "platform_limit_change_firm" }, { table: "platform_storage_over" },
  { table: "platform_firm_account_manager" }, { table: "platform_firm_demo" }, { table: "platform_terms_acceptance" },
  { table: "platform_client_invitation" }, { table: "platform_client_credential" },
  { table: "platform_staff_credential" }, { table: "platform_role_grant" }, { table: "platform_staff_office" },
].map((t) => Object.freeze(t)));

const NAME = /^[a-z][a-z0-9_]*$/;
for (const t of PLATFORM_PURGE_TABLES) if (!NAME.test(t.table)) throw new Error(`platform purger: "${t.table}" is not a table name`);

export const platformPurger: FirmPurger<Tx> = {
  module: "platform",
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
