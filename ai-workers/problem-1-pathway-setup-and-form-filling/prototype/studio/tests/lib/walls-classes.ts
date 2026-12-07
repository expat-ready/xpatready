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
  // CS-W4 part 1 (Lead 32 on #5094) walled 23 case tables whose every query is in a file on CS-W3's PROVEN or SETS_FIRM
  // list (20261206094900_shared__csw4_case_walls; tests/check_csw4_walls.ts). Each table below is still read or written by a
  // file on CS-W3's ALLOW list (tests/check_csw3_firm_scope.ts), named after it; it leaves this list, with its forced policy,
  // in the CS-W4 part that follows the CS-W3 part 4 area that moves its last ALLOW file (BACKLOG rows CS-W3, CS-W4).
  runtime_case: "case side (CS-W4): ALLOW files case-access, case-count, case-reports, case-export/exporter, documents/keep-period and others",
  case_client: "case side (CS-W4): ALLOW files case-access, case-clients/*, case-export/exporter, client-money/*, documents/keep-period, search/party-search",
  case_decision: "case side (CS-W4): no ALLOW file since CS-W3 part 4 (export and Studio); walled in a later CS-W4 part", case_stage: "case side (CS-W4): no ALLOW file since CS-W3 part 4 (export and Studio); walled in a later CS-W4 part",
  case_party_index: "case side (CS-W4): ALLOW file search/party-search",
  case_client_counter: "case side: a firm's client numbers, by firm_key, no firm_id (CS-W4)",
  case_note: "case side: notes on a case (CS-NT1 part 1); the firm is checked on insert by its trigger (CS-W4): no ALLOW file since CS-W3 part 4 (export and Studio); walled in a later CS-W4 part",
  // CS-W2 part filings (#3811): the firm column on the filings tables, filled from the parent and kept once set
  filing: "case side (CS-W2 filings; CS-W4): no ALLOW file since CS-W3 part 4 (export and Studio); walled in a later CS-W4 part", filing_applicant: "case side (CS-W2 filings; CS-W4): no ALLOW file since CS-W3 part 4 (export and Studio); walled in a later CS-W4 part",
  assessment: "case side (CS-W2 filings; CS-W4): no ALLOW file since CS-W3 part 4 (export and Studio); walled in a later CS-W4 part", filing_change: "case side (CS-W2 filings; CS-W4): no ALLOW file since CS-W3 part 4 (export and Studio); walled in a later CS-W4 part",
  // CS-W2 part links (#3823)
  person_link: "case side (CS-W2 links; CS-W4): no ALLOW file since #5284; person-link.ts (PROVEN) reads it; walling waits on the tech lead's person-link question",
  person_link_session: "case side (CS-W2 links; CS-W4): no ALLOW file, but person-link.ts sends the code and opens sessions with no firm set (check_csw3_firm_scope DW2, DW9, W1 fail with it walled)",
  demo_message: "case side (CS-W2 links; CS-W4): no ALLOW file, but person-link.ts writes the code email and reads the demo inbox with no firm set (as person_link_session)",
  // CS-W2 part review (#3831)
  review_finding: "case side (CS-W2 review; CS-W4): no ALLOW file since CS-W3 part 4 (clients and access); walled in a later CS-W4 part",
  // CS-W2 part submission
  filing_person_record: "case side (CS-W2 submission; CS-W4): no ALLOW file since CS-W3 part 4 (export and Studio); walled in a later CS-W4 part", filing_record_correction: "case side (CS-W2 submission; CS-W4): no ALLOW file since CS-W3 part 4 (export and Studio); walled in a later CS-W4 part",
  // CS-W2 part cases 3a and 3b
  case_team_member: "case side (CS-W2 cases; CS-W4): no ALLOW file since CS-W3 part 4 (clients and access); walled in a later CS-W4 part", pack_work_pin: "case side (CS-W2 cases; CS-W4): ALLOW files form-library, where-used",
  case_participant: "case side (CS-W2 cases; CS-W4): no ALLOW file since CS-W3 part 4 (export and Studio); walled in a later CS-W4 part",
  case_task: "case side (CS-W2 cases; CS-W4): no ALLOW file since CS-W3 part 4 (export and Studio); walled in a later CS-W4 part",
  party: "case side (CS-W2 cases 3b; CS-W4): ALLOW files case-clients/client-link, client-money/*, search/party-search", party_relationship: "case side (CS-W2 cases 3b; CS-W4): no ALLOW file since CS-W3 part 4 (export and Studio); walled in a later CS-W4 part",
  // CS-D1 part 1 (R1.64): its files are read through FilesPort under that firm (documents/store.ts)
  case_document: "case side (CS-D1 part 1; CS-W4): no ALLOW file since CS-W3 part 4 (export and Studio); walled in a later CS-W4 part",
  // CS-W2 part answers (R1.3)
  form_instance: "case side (CS-W2 answers; CS-W4): ALLOW files health, sample-validated",
  client_canonical_answer: "case side (CS-W2 answers; CS-W4): no ALLOW file since CS-W3 part 4 (export and Studio); walled in a later CS-W4 part", client_fact_record: "case side (CS-W2 answers; CS-W4): no ALLOW file since CS-W3 part 4 (export and Studio); walled in a later CS-W4 part",
  client_group_answer: "case side (CS-W2 answers; CS-W4): no ALLOW file since CS-W3 part 4 (export and Studio); walled in a later CS-W4 part",
  // CS-W2 part evidence (R1.3, QA-897; Lead 40 on #5429: CS-W4's sweep forces their walls)
  checklist_line: "case side (CS-W2 evidence; CS-W4): walled by CS-W4's sweep (Lead 40 on #5429)", document_review: "case side (CS-W2 evidence; CS-W4): walled by CS-W4's sweep (Lead 40 on #5429)",
  read_value: "case side (CS-W2 evidence; CS-W4): walled by CS-W4's sweep (Lead 40 on #5429)", answer_check: "case side (CS-W2 evidence; CS-W4): walled by CS-W4's sweep (Lead 40 on #5429)",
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
