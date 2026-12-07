// The walls' classes (PF-12, PF-12b part 5, CS-W4), moved unchanged in behaviour from tests/check_pf12_walls.ts by IR-8
// (concept product/screens/IR-8/concept.md BR-3) so two checks class the tables one way: check_pf12_walls (the gate) and
// check_ir8_trust (the Trust page's live count must equal it). Each function takes the suite's own `sql` (one query as
// the owner, rows as text). tests/check_csw4_walls.ts reads FIRM_ID_ELSEWHERE's keys from this file.
/** One query on the copy as its owner: the rows, one per line, columns tab-separated (psql -At). */
export type Sql = (q: string) => string;
/** The families the walls cover (contracts §9) and the named exceptions (brief): catalogues with no firm_id, and our own
 *  registers that only the bypass role reaches. Nothing else may go without a forced policy. */
export const FAMILIES = /^(platform_|fo_|money_|msg_|auto_|plat_complaint)/;
export const CATALOGUES = ["platform_plan", "platform_role_permission", "platform_setting_definition", "platform_permission_key", "platform_terms_version"];
/** Our own registers: row-level security forced and no policy at all, so only the bypass role reaches them. */
export const OWN = ["platform_signup_pending", "plat_breach", "plat_breach_event", "plat_breach_notice", "plat_data_request", "plat_legal_hold", "plat_support_session"];
/** Catalogues made after PF-12 (no firm_id; read by every firm and the case side): PF-15's plan limits. */
export const LATER_CATALOGUES = ["platform_plan_limit", "platform_limit_change"];
export const EXCEPTIONS = [...CATALOGUES, ...LATER_CATALOGUES, ...OWN];
/** PF-12b part 5 (QA-703): beyond the families, every table with a firm_id column is walled too, unless it is named here
 *  with why it is not under the platform firm's policy. A new firm_id table therefore fails the guard until it ships its
 *  forced policy or is added here on purpose (the next webhook_receipt cannot slip). */
export const FIRM_ID_ELSEWHERE: Record<string, string> = {
  audit_event: "the one trail: append-only at the database (AUD-1a); written with no platform firm by the case side too; a firm reads its own lines through AUD-4's own firm filter (audit/firm-read/service.ts)",
  module_event: "the event bus: written in each change's transaction and read across firms, and by the case side with no platform firm (case-count.ts, prospect-won.ts); its wall has no owner row yet (the tech lead's)",
  // CS-W4 parts 1 and 2 (Lead 32 on #5094; Lead 43 on #5094, 7 Dec) walled 44 case tables whose every query is in a file on
  // CS-W3's PROVEN or SETS_FIRM list (20261206094900_shared__csw4_case_walls, 20261207100000_shared__csw4_case_walls_2;
  // tests/check_csw4_walls.ts). Each table below is still read or written by a file on CS-W3's ALLOW list
  // (tests/check_csw3_firm_scope.ts: search/party-search, form-library, health, where-used), named after it; it leaves this
  // list, with its forced policy, in the CS-W4 part that follows the move of its last ALLOW file (BACKLOG rows CS-W3, CS-W4).
  runtime_case: "case side (CS-W4): still read by a file on CS-W3's ALLOW list (check_csw4_walls checks one does)",
  case_client: "case side (CS-W4): still read by a file on CS-W3's ALLOW list (check_csw4_walls checks one does)",
  case_party_index: "case side (CS-W4): ALLOW file search/party-search",
  case_client_counter: "case side: a firm's client numbers, by firm_key, no firm_id (CS-W4)",
  pack_work_pin: "case side (CS-W2 cases; CS-W4): ALLOW files form-library, where-used",
  party: "case side (CS-W2 cases 3b; CS-W4): no ALLOW file reads it; walled after BACKLOG row CS-W3-r1 repairs people with no firm (CS-W4 part 3a)",
  // CS-W2 evidence's four tables: walled by CS-W4 part 3a (20261207181100_shared__csw4_case_walls_3, QA-897).
  // form_instance: walled by CS-W4 part 3c (20261207120000_shared__csw4_form_instance_wall, QA-897).
};
export const elsewhere = (t: string) => Object.hasOwn(FIRM_ID_ELSEWHERE, t);   // never a prototype name (break m1)
/** The tables with a firm column: firm_id, or the case side's firm_key (break M2). */
export const firmIdTables = (sql: Sql) => new Set(sql(`select distinct c.relname from pg_class c join pg_attribute a on a.attrelid = c.oid and a.attname in ('firm_id', 'firm_key') and not a.attisdropped
  where c.relnamespace = 'public'::regnamespace and c.relkind in ('r','p')`).split("\n").filter(Boolean));
/** In the walls' scope: a family table, or any table with a firm_id column, less the named exceptions. */
export const walledScope = (sql: Sql) => { const f = firmIdTables(sql); return (t: string) => (FAMILIES.test(t) || f.has(t)) && !EXCEPTIONS.includes(t) && !elsewhere(t); };
/** The tables of the families with no forced firm policy, not on the exception list: the guard every later row runs. */
export function unwalled(sql: Sql, families = false): string[] {
  const rows = sql(`select c.relname from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r','p')
    and (not c.relrowsecurity or not c.relforcerowsecurity or not exists (select 1 from pg_policy p where p.polrelid = c.oid))
    order by 1`).split("\n").filter(Boolean);
  const own = sql(`select c.relname from pg_class c where c.relnamespace = 'public'::regnamespace and c.relkind in ('r','p')
    and c.relname = any('{${OWN.join(",")}}') and (not c.relrowsecurity or not c.relforcerowsecurity or exists (select 1 from pg_policy p where p.polrelid = c.oid))`).split("\n").filter(Boolean);
  const scoped = families ? (t: string) => FAMILIES.test(t) && !EXCEPTIONS.includes(t) : walledScope(sql);   // families: PF-12's own scope, measured right after its migration
  return [...rows.filter(scoped), ...own.map((t) => `${t} (own register: must be forced with no policy)`)];
}
