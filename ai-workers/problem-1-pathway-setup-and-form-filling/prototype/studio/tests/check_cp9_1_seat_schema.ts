// CP9-1 (P-954; BACKLOG "AG-17 and CP-9 in Release 1", row CP9-1; AG-15-10, -11, -12, AG-17-21): a company's portal seats,
// its roster of files and a file's portal switch, in PF-4p's area file. Each Done-when rule with a passing and a failing case:
//   DW1 two live PRIMARY seats for one company are refused (SUSPENDED is live; a REVOKED one frees the place)
//   DW2 a seat on another firm's account is refused (and another firm's company, another company's contact, a contact
//       who is not the account's person)
//   DW3 a roster file of another firm (its case or its company) is refused
//   DW4 the switch (employer_items_on) defaults off
//   DW5 the migration, measured right after its own migration (rows rev 16.7: never assumed the newest); its stamp, its
//       rollback in one transaction, applied again, later ones on top
//   DW6 demo reset passes: on the isolated copy, the configured checkpoint loads, the firm writes a seat, a roster file and a switch on a
//       Sample case, and POST /api/demo/reset answers 2xx with the three tables in place
//   plus: fixed columns, REVOKED is final, a seat is never deleted, PF-12's wall on all three.
// Part A: one scratch database, no app. Part B: the isolated copy. No browser, no model call (US$0).
//   zsh studio/tools/isolated.sh runtime_cp91 4691 start && tsx studio/tests/check_cp9_1_seat_schema.ts 4691 xr_studio_runtime_cp91
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const PORT = Number(process.argv[2] ?? 4691), COPY = process.argv[3] ?? "xr_studio_runtime_cp91";
const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations");
const BIN = ["/opt/homebrew/opt/postgresql@18/bin", "/usr/lib/postgresql/18/bin"].find((b) => existsSync(join(b, "psql"))) ?? "";
const PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_cp91_scratch_${process.pid}`;
const urlOf = (db: string) => `postgresql://xr_studio@127.0.0.1:54329/${db}`;
const sqlIn = (db: string, q: string) => execFileSync(join(BIN, "psql"), [urlOf(db), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const sql = (q: string) => sqlIn(DB, q);
const refusedBySql = (q: string, like: RegExp) => { try { sql(q); return false; } catch (e) { return like.test(String((e as { stderr?: unknown }).stderr ?? e)); } };
const psqlFile = (f: string, one = false) => { try { execFileSync(join(BIN, "psql"), [urlOf(DB), "-X", "-v", "ON_ERROR_STOP=1", "-q", ...(one ? ["-1"] : []), "-f", f], { stdio: ["ignore", "ignore", "pipe"] }); return true; } catch { return false; } };

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 600)}` : ""}`); };

const ALL = readdirSync(MIG).filter((x) => /^\d{14}_/.test(x)).sort();
const OWN = ALL.find((x) => /^\d{14}_platform-client-identity__cp91_seats$/.test(x)) ?? "";
const own = ALL.indexOf(OWN);
const TABLES = "platform_client_case_visibility,platform_client_roster_file,platform_client_seat";
const tablesIn = (db: string) => sqlIn(db, `select coalesce(string_agg(table_name, ',' order by table_name), '') from information_schema.tables where table_schema = 'public' and table_name in ('platform_client_seat', 'platform_client_roster_file', 'platform_client_case_visibility')`);

// ------------------------------------------------------------------------------------------------ Part A: the database
execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", DB]); execFileSync(join(BIN, "createdb"), [...PG, DB]);
// Every migration up to and including its own, and none after: measured right after itself (rows rev 16.7).
for (const d of own < 0 ? ALL : ALL.slice(0, own + 1)) execFileSync(join(BIN, "psql"), [urlOf(DB), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-f", join(MIG, d, "migration.sql")], { stdio: ["ignore", "ignore", "pipe"] });

try {
  ok("CP9-1 setup: its migration folder is on disk (<stamp>_platform-client-identity__cp91_seats)", own >= 0, { found: OWN || "none" });
  ok("CP9-1 DW5 pass: the three tables exist right after its own migration, before any later one", tablesIn(DB) === TABLES, tablesIn(DB));
  if (own < 0) throw new Error("no CP9-1 migration: nothing more to check");

  // Two firms, each with a company, its contacts and portal accounts, and a case. Rows of other areas are written as the
  // owner with triggers and keys off (replica): they are not this row's; this row's own rows are written with every rule on.
  const [FA, FB] = [randomUUID(), randomUUID()];
  const [PA1, PA2, PA3, PA4, PB1] = [randomUUID(), randomUUID(), randomUUID(), randomUUID(), randomUUID()];   // people: four of firm A, one of firm B
  const [CA, CA2, CA3, CB] = [randomUUID(), randomUUID(), randomUUID(), randomUUID()];     // companies: three of firm A (CA3 merged into CA), one of firm B
  const [KA1, KA2, KA3, KA2b, KA1b, KA1o, KA3p, KA4, KA5, KB1] = Array.from({ length: 10 }, () => randomUUID());   // contacts
  const [UA1, UA2, UA3, UA4, UB1] = [randomUUID(), randomUUID(), randomUUID(), randomUUID(), randomUUID()];   // portal accounts (UA4 REVOKED)
  const [RA, RB, W, CMB] = [randomUUID(), randomUUID(), randomUUID(), randomUUID()];       // cases
  sql(`set session_replication_role = replica;
    insert into platform_firm (id, key, operating_name, country_code, status, contact_email, updated_at) values
      ('${FA}', 'cp91-a', 'Sample CP9-1 A', 'CA', 'ACTIVE', 'cp91-a@firm.example', now()), ('${FB}', 'cp91-b', 'Sample CP9-1 B', 'CA', 'ACTIVE', 'cp91-b@firm.example', now());
    insert into fo_sales_setup (firm_id) values ('${FA}'), ('${FB}');
    insert into fo_person (id, firm_id, given_names, family_name, email, created_by, updated_at) values
      ('${PA1}', '${FA}', 'Contact', 'One', 'one@example.test', 'seed:cp91', now()), ('${PA2}', '${FA}', 'Contact', 'Two', 'two@example.test', 'seed:cp91', now()),
      ('${PA3}', '${FA}', 'Contact', 'Three', 'three@example.test', 'seed:cp91', now()), ('${PA4}', '${FA}', 'Contact', 'Four', 'four@example.test', 'seed:cp91', now()), ('${PB1}', '${FB}', 'Contact', 'Bee', 'bee@example.test', 'seed:cp91', now());
    insert into fo_company (id, firm_id, operating_name, normalised_name, created_by, updated_at) values
      ('${CA}', '${FA}', 'Sample Employer A', 'sample employer a', 'seed:cp91', now()), ('${CA2}', '${FA}', 'Sample Employer A2', 'sample employer a2', 'seed:cp91', now()),
      ('${CB}', '${FB}', 'Sample Employer B', 'sample employer b', 'seed:cp91', now());
    insert into fo_company (id, firm_id, operating_name, normalised_name, created_by, updated_at, merged_into_id, merged_at) values ('${CA3}', '${FA}', 'Sample Employer A3', 'sample employer a3', 'seed:cp91', now(), '${CA}', now());
    insert into fo_company_contact (id, firm_id, company_id, person_id, role, created_by) values
      ('${KA1}', '${FA}', '${CA}', '${PA1}', 'PRIMARY', 'seed:cp91'), ('${KA2}', '${FA}', '${CA}', '${PA2}', 'HR', 'seed:cp91'),
      ('${KA3}', '${FA}', '${CA}', '${PA3}', 'BILLING', 'seed:cp91'), ('${KA2b}', '${FA}', '${CA2}', '${PA2}', 'PRIMARY', 'seed:cp91'),
      ('${KA1b}', '${FA}', '${CA2}', '${PA1}', 'OTHER', 'seed:cp91'), ('${KA1o}', '${FA}', '${CA}', '${PA1}', 'OTHER', 'seed:cp91'),
      ('${KA4}', '${FA}', '${CA}', '${PA4}', 'OTHER', 'seed:cp91'), ('${KA5}', '${FA}', '${CA3}', '${PA1}', 'PRIMARY', 'seed:cp91'),
      ('${KB1}', '${FB}', '${CB}', '${PB1}', 'PRIMARY', 'seed:cp91');
    insert into platform_client_account (id, firm_id, person_id, email, status) values
      ('${UA1}', '${FA}', '${PA1}', 'one@example.test', 'ACTIVE'), ('${UA2}', '${FA}', '${PA2}', 'two@example.test', 'ACTIVE'),
      ('${UA3}', '${FA}', '${PA3}', 'three@example.test', 'ACTIVE'), ('${UA4}', '${FA}', '${PA4}', 'four@example.test', 'REVOKED'), ('${UB1}', '${FB}', '${PB1}', 'bee@example.test', 'ACTIVE');
    insert into runtime_case (id, workspace_id, combination_id, client_actor_id, created_by, case_number, firm_key, firm_id, status) values
      ('${RA}', '${W}', '${CMB}', 'user-P', 'seed:cp91', 'C-2026-00001', 'cp91-a', '${FA}', 'OPEN'), ('${RB}', '${W}', '${CMB}', 'user-P', 'seed:cp91', 'C-2026-00001', 'cp91-b', '${FB}', 'OPEN');`);

  const seat = (f: string, account: string, company: string, contact: string, kind: string, status = "ACTIVE") =>
    `insert into platform_client_seat (id, firm_id, account_id, fo_company_id, fo_company_contact_id, kind, status, created_by) values (gen_random_uuid(), '${f}', '${account}', '${company}', '${contact}', '${kind}', '${status}', 'staff:cp91') returning id`;
  const roster = (f: string, company: string, kase: string) => `insert into platform_client_roster_file (id, firm_id, fo_company_id, case_id, created_by) values (gen_random_uuid(), '${f}', '${company}', '${kase}', 'staff:cp91') returning id`;
  const visibility = (f: string, kase: string) => `insert into platform_client_case_visibility (id, firm_id, case_id, updated_by) values (gen_random_uuid(), '${f}', '${kase}', 'staff:cp91') returning id`;

  // ---------------------------------------------------------------------------------------------------------- DW1
  const S1 = sql(seat(FA, UA1, CA, KA1, "PRIMARY"));
  ok("CP9-1 DW1 pass: the company's primary contact gets a PRIMARY seat, ACTIVE and ALL_ROSTER by default",
    sql(`select status || ' ' || scope from platform_client_seat where id = '${S1}'`) === "ACTIVE ALL_ROSTER");
  ok("CP9-1 DW1 pass: an ADDITIONAL seat at the same company sits beside it", !!sql(seat(FA, UA2, CA, KA2, "ADDITIONAL")));
  // The company's primary contact changes (the front office ends one PRIMARY link and makes another; one live PRIMARY
  // contact per company is its own rule) while the old contact's PRIMARY seat is still live.
  sql(`set session_replication_role = replica; update fo_company_contact set valid_to = now() where id = '${KA1}';
    insert into fo_company_contact (id, firm_id, company_id, person_id, role, created_by) values ('${KA3p}', '${FA}', '${CA}', '${PA3}', 'PRIMARY', 'seed:cp91')`);
  ok("CP9-1 DW1 fail: a second live PRIMARY seat for the same company is refused (the partial unique index), even for the new primary contact",
    refusedBySql(seat(FA, UA3, CA, KA3p, "PRIMARY"), /platform_client_seat_one_primary_key/));
  sql(`update platform_client_seat set status = 'SUSPENDED' where id = '${S1}'`);
  ok("CP9-1 DW1 fail: a SUSPENDED PRIMARY is still live: another PRIMARY is refused", refusedBySql(seat(FA, UA3, CA, KA3p, "PRIMARY"), /platform_client_seat_one_primary_key/));
  ok("CP9-1 DW1 fail: two PRIMARY seats written in one statement are refused too",
    refusedBySql(`update platform_client_seat set status = 'ACTIVE' where id = '${S1}'; ${seat(FA, UA3, CA, KA3p, "PRIMARY", "SUSPENDED")}`, /platform_client_seat_one_primary_key/));
  sql(`update platform_client_seat set status = 'REVOKED' where id = '${S1}'`);
  const S3 = sql(seat(FA, UA3, CA, KA3p, "PRIMARY"));
  ok("CP9-1 DW1 pass: once the PRIMARY seat is REVOKED, the new primary contact's PRIMARY seat is accepted (the revoked one is kept)",
    !!S3 && sql(`select count(*) from platform_client_seat where fo_company_id = '${CA}' and kind = 'PRIMARY'`) === "2");
  ok("CP9-1 DW1 pass: another company of the firm has its own PRIMARY seat", !!sql(seat(FA, UA2, CA2, KA2b, "PRIMARY")));
  ok("CP9-1 fail: a second live seat for the same account at the same company is refused", refusedBySql(seat(FA, UA2, CA, KA2, "ADDITIONAL"), /platform_client_seat_one_live_per_account_key/));
  ok("CP9-1 fail (break F2): a seat on an ended contact link (valid_to set) is refused", refusedBySql(seat(FA, UA1, CA, KA1, "ADDITIONAL"), /platform_client_seat_contact_fkey/));
  ok("CP9-1 pass (break F1): a REVOKED seat frees its account: the same account gets a new seat at that company (on its live link)", !!sql(seat(FA, UA1, CA, KA1o, "ADDITIONAL")));
  ok("CP9-1 fail (break F3): a PRIMARY seat on a contact whose role is not PRIMARY is refused", refusedBySql(seat(FA, UA1, CA2, KA1b, "PRIMARY"), /platform_client_seat_primary_contact/));
  ok("CP9-1 fail (break F4): a seat on a REVOKED portal account, or at a merged-away company, is refused",
    refusedBySql(seat(FA, UA4, CA, KA4, "ADDITIONAL"), /platform_client_seat_account_revoked/) && refusedBySql(seat(FA, UA1, CA3, KA5, "PRIMARY"), /platform_client_seat_company_merged/));

  // ---------------------------------------------------------------------------------------------------------- DW2
  ok("CP9-1 DW2 fail: a seat on another firm's account is refused (the seat trigger names it; the composite key backs it)", refusedBySql(seat(FA, UB1, CA, KA1, "ADDITIONAL"), /platform_client_seat_account_fkey/)
    && sql(`select confdeltype from pg_constraint where conname = 'platform_client_seat_firm_id_account_id_fkey'`) === "r");
  ok("CP9-1 DW2 fail: an unknown account is refused", refusedBySql(seat(FA, randomUUID(), CA, KA1, "ADDITIONAL"), /platform_client_seat_account_fkey/));
  ok("CP9-1 DW2 fail: a seat at another firm's company is refused", refusedBySql(seat(FA, UA1, CB, KB1, "ADDITIONAL"), /platform_client_seat_company_fkey/));
  ok("CP9-1 DW2 fail: a seat naming another company's contact is refused", refusedBySql(seat(FA, UA1, CA2, KA1, "ADDITIONAL"), /platform_client_seat_contact_fkey/));
  ok("CP9-1 DW2 fail: a seat whose contact is not the account's person is refused", refusedBySql(seat(FA, UA1, CA2, KA2b, "ADDITIONAL"), /platform_client_seat_contact_fkey/));
  ok("CP9-1 DW2 fail: a seat with an unknown contact or company is refused", refusedBySql(seat(FA, UA1, CA, randomUUID(), "ADDITIONAL"), /platform_client_seat_contact_fkey/) && refusedBySql(seat(FA, UA1, randomUUID(), KA1, "ADDITIONAL"), /platform_client_seat_company_fkey/));
  ok("CP9-1 DW2 pass: firm B's own primary contact gets firm B's own seat", !!sql(seat(FB, UB1, CB, KB1, "PRIMARY")));

  // ------------------------------------------------------------------------------------ fixed columns, REVOKED final, kept
  ok("CP9-1 fail: a seat's account, company, contact or kind never change",
    ["account_id = '" + UA1 + "'", "fo_company_id = '" + CA2 + "'", "fo_company_contact_id = '" + KA1 + "'", "kind = 'ADDITIONAL'", "created_by = 'staff:other'"]
      .every((set) => refusedBySql(`update platform_client_seat set ${set} where id = '${S3}'`, /platform_client_seat_fixed/)));
  ok("CP9-1 pass: its status and scope change (suspend, LISTED, back to ACTIVE)",
    (sql(`update platform_client_seat set status = 'SUSPENDED', scope = 'LISTED' where id = '${S3}'; update platform_client_seat set status = 'ACTIVE' where id = '${S3}'`), sql(`select status || ' ' || scope from platform_client_seat where id = '${S3}'`) === "ACTIVE LISTED"));
  ok("CP9-1 fail: a REVOKED seat never comes back", refusedBySql(`update platform_client_seat set status = 'ACTIVE' where id = '${S1}'`, /platform_client_seat_revoked/));
  ok("CP9-1 fail: a seat is never deleted or truncated", refusedBySql(`delete from platform_client_seat where id = '${S1}'`, /platform_client_seat_kept/) && refusedBySql(`truncate platform_client_seat`, /platform_client_seat_kept/));
  ok("CP9-1 fail: an unknown kind, status or scope, or a blank author, is refused",
    refusedBySql(seat(FA, UA1, CA, KA1, "OWNER"), /invalid input value for enum/) && refusedBySql(`update platform_client_seat set scope = 'SOME' where id = '${S3}'`, /invalid input value for enum/)
    && refusedBySql(seat(FA, UA1, CA2, KA1b, "ADDITIONAL").replace("'staff:cp91'", "'  '"), /platform_client_seat_created_by_ok/)
    && refusedBySql(seat(FA, UA1, CA2, KA1b, "ADDITIONAL").replace("'staff:cp91'", "E'\\t\\n'"), /platform_client_seat_created_by_ok/));

  // ---------------------------------------------------------------------------------------------------------- DW3
  const R1 = sql(roster(FA, CA, RA));
  ok("CP9-1 DW3 pass: the firm puts its own file on its own company's roster", !!R1);
  ok("CP9-1 DW3 fail: a roster file of another firm's case is refused", refusedBySql(roster(FA, CA, RB), /platform_client_roster_file_case_fkey/));
  ok("CP9-1 DW3 fail: a roster file at another firm's company is refused", refusedBySql(roster(FA, CB, RA), /platform_client_roster_file_company_fkey/));
  ok("CP9-1 DW3 fail: an unknown case is refused", refusedBySql(roster(FA, CA, randomUUID()), /platform_client_roster_file_case_fkey/));
  ok("CP9-1 DW3 fail: the same file twice on one company's roster is refused", refusedBySql(roster(FA, CA, RA), /platform_client_roster_file_firm_id_fo_company_id_case_id_key/));
  ok("CP9-1 DW3 fail: a roster file's case or company never changes (moved by remove and add)",
    refusedBySql(`update platform_client_roster_file set case_id = '${RB}' where id = '${R1}'`, /platform_client_roster_file_fixed/) && refusedBySql(`update platform_client_roster_file set fo_company_id = '${CA2}' where id = '${R1}'`, /platform_client_roster_file_fixed/));
  ok("CP9-1 DW3 pass: the same file on another company's roster, and a file taken off the roster",
    !!sql(roster(FA, CA2, RA)) && (sql(`delete from platform_client_roster_file where id = '${R1}'`), sql(`select count(*) from platform_client_roster_file where id = '${R1}'`) === "0"));

  // ---------------------------------------------------------------------------------------------------------- DW4
  const V1 = sql(visibility(FA, RA));
  ok("CP9-1 DW4 pass: the switch defaults off (employer_items_on false when not named)", sql(`select employer_items_on from platform_client_case_visibility where id = '${V1}'`) === "f"
    && sql(`select column_default from information_schema.columns where table_name = 'platform_client_case_visibility' and column_name = 'employer_items_on'`) === "false");
  ok("CP9-1 DW4 fail: a NULL switch is refused (off or on only)", refusedBySql(`update platform_client_case_visibility set employer_items_on = null where id = '${V1}'`, /null value in column "employer_items_on"/));
  ok("CP9-1 DW4 pass: staff switch it on", (sql(`update platform_client_case_visibility set employer_items_on = true where id = '${V1}'`), sql(`select employer_items_on from platform_client_case_visibility where id = '${V1}'`) === "t"));
  ok("CP9-1 DW4 fail: a switch on another firm's case, a second row for one case, or a moved case is refused",
    refusedBySql(visibility(FA, RB), /platform_client_case_visibility_case_fkey/) && refusedBySql(visibility(FA, RA), /platform_client_case_visibility_firm_id_case_id_key/)
    && refusedBySql(`update platform_client_case_visibility set case_id = '${RB}' where id = '${V1}'`, /platform_client_case_visibility_fixed/));
  sql(visibility(FB, RB)); sql(roster(FB, CB, RB));

  // ----------------------------------------------------------------------------------------- PF-12's wall, as xr_data
  const wallName = sql(`select pg_get_functiondef('platform_session_firm'::regproc)`).match(/current_setting\('([^']+)'/)?.[1] ?? "app.firm_id";
  const seen = (f: string | null, t: string) => sql(`begin; set local role xr_data; ${f ? `select set_config('${wallName}', '${f}', true);` : ""} select count(*) from ${t}; commit`).split("\n").filter((l) => /^\d+$/.test(l)).at(-1);
  const counts = (f: string | null) => TABLES.split(",").map((t) => seen(f, t)).join(",");
  ok("CP9-1 pass (PF-12): firm A's session sees its own rows only (visibility 1, roster 1, seats 5); firm B's its own (1, 1, 1)", counts(FA) === "1,1,5" && counts(FB) === "1,1,1", { A: counts(FA), B: counts(FB) });
  ok("CP9-1 fail (PF-12): with no firm the app's data role reads nothing", counts(null) === "0,0,0", counts(null));
  ok("CP9-1 fail (PF-12): under firm B, writing a firm A seat or roster file is refused by the wall",
    refusedBySql(`begin; set local role xr_data; select set_config('${wallName}', '${FB}', true); ${seat(FA, UA1, CA, KA1, "ADDITIONAL")}; commit`, /row-level security|firm/i)
    && refusedBySql(`begin; set local role xr_data; select set_config('${wallName}', '${FB}', true); ${roster(FA, CA, RA)}; commit`, /row-level security|firm/i));
  ok("CP9-1 pass (PF-12): under firm A's own session its trigger checks still read the company, contact and case (definer functions)",
    /^[0-9a-f-]{36}$/m.test(sql(`begin; set local role xr_data; select set_config('${wallName}', '${FA}', true); ${seat(FA, UA1, CA2, KA1b, "ADDITIONAL")}; ${roster(FA, CA, RA)}; commit`)));

  // ---------------------------------------------------------------------------------------------------------- DW5
  const stamp = OWN.slice(0, 14), before = ALL.slice(0, own);
  // Lead 68 on #6013: CS-98r's folder shares this stamp under another area (20261208160000_shared__…); the order is by
  // folder name and the two are independent, so a stamp shared with another area's folder is allowed; never renamed.
  const sameStamp = ALL.filter((x) => x.slice(0, 14) === stamp);
  ok("CP9-1 DW5 pass: the stamp is no earlier than every migration before it, and the folder is the only one of its area at that stamp",
    before.every((x) => x.slice(0, 14) <= stamp) && before.filter((x) => x.slice(0, 14) === stamp).every((x) => x !== OWN) && sameStamp.filter((x) => x.split("__")[0] === OWN.split("__")[0]).length === 1, { OWN, prev: before.at(-1), sameStamp });
  const RBK = join(MIG, OWN, "rollback.sql");
  ok("CP9-1 DW5 pass: the rollback names its own folder as found on disk (a re-stamp that leaves the old name fails here)", existsSync(RBK) && readFileSync(RBK, "utf8").includes(`'${OWN}'`));
  sql(`create table if not exists "_prisma_migrations" (migration_name text); insert into "_prisma_migrations" (migration_name) values ('${OWN}')`);
  const rolled = psqlFile(RBK, true);
  const left = sql(`select (select count(*) from pg_class where relname in ('platform_client_seat', 'platform_client_roster_file', 'platform_client_case_visibility')) + (select count(*) from pg_proc where proname like 'cp91_%') + (select count(*) from pg_type where typname like 'PlatClientSeat%')`);
  ok("CP9-1 DW5 pass: the rollback runs in one transaction, drops the three tables, the four functions and the three types, and clears its own row; PF-4p's tables stay",
    rolled && left === "0" && sql(`select count(*) from "_prisma_migrations" where migration_name = '${OWN}'`) === "0" && sql(`select count(*) from platform_client_account`) === "5", { rolled, left });
  ok("CP9-1 DW5 pass: after the rollback the migration applies again", psqlFile(join(MIG, OWN, "migration.sql")) && tablesIn(DB) === TABLES);
  ok("CP9-1 DW5 fail: applied twice it is refused (it is not silently re-run)", !psqlFile(join(MIG, OWN, "migration.sql"), true));
  const later = ALL.slice(own + 1);
  let laterOk = true;
  for (const d of later) laterOk = laterOk && psqlFile(join(MIG, d, "migration.sql"));
  ok(`CP9-1 DW5 pass (rev 16.7): the ${later.length} later migration(s) apply on top of it`, laterOk);
} catch (e) {
  ok("CP9-1: Part A ran to its end", false, String((e as { stderr?: unknown }).stderr ?? e).slice(0, 300));
} finally {
  try { execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]); } catch { /* left for the next run's drop */ }
}

// ---------------------------------------------------------------------------------------- Part B: DW6, the demo reset
try {
  const call = async (method: string, path: string, body?: unknown, actor = "user-A") => {
    const r = await fetch(`http://localhost:${PORT}/api${path}`, { method, headers: { "x-actor": actor, "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
    return { status: r.status, body: await r.json().catch(() => null) };
  };
  const R0 = await call("POST", "/demo/reset", { confirm: "RESET" });
  ok("CP9-1 DW6 pass: demo reset passes (2xx) on the copy before any seat exists", R0.status < 300, R0.body);
  const L = await call("POST", "/demo/load", { sample: "configured" });
  ok("CP9-1 DW6 setup: the configured checkpoint loads on the isolated copy (it opens the Sample family case)", L.status < 300, L.body?.detail ?? L.body);
  ok("CP9-1 DW6 pass: the copy's database has the three tables", tablesIn(COPY) === TABLES, tablesIn(COPY));
  const firm = sqlIn(COPY, `select id from platform_firm where key = 'sample-firm'`);
  const kase = sqlIn(COPY, `select id from runtime_case where firm_id = '${firm}' and reference = 'SAMPLE-VV-FAMILY-1'`);
  const [P, C, K, U] = [randomUUID(), randomUUID(), randomUUID(), randomUUID()];
  // The Sample firm's company, contact and account as the owner (other areas' rows); then this row's three as the firm.
  sqlIn(COPY, `set session_replication_role = replica;
    insert into fo_sales_setup (firm_id) values ('${firm}') on conflict do nothing;
    insert into fo_person (id, firm_id, given_names, family_name, email, created_by, updated_at) values ('${P}', '${firm}', 'Employer', 'Contact', 'cp91.${process.pid}@example.test', 'seed:cp91', now());
    insert into fo_company (id, firm_id, operating_name, normalised_name, created_by, updated_at) values ('${C}', '${firm}', 'Sample Employer (CP9-1)', 'sample employer (cp9-1)', 'seed:cp91', now());
    insert into fo_company_contact (id, firm_id, company_id, person_id, role, created_by) values ('${K}', '${firm}', '${C}', '${P}', 'PRIMARY', 'seed:cp91');
    insert into platform_client_account (id, firm_id, person_id, email, status) values ('${U}', '${firm}', '${P}', 'cp91.${process.pid}@example.test', 'ACTIVE');`);
  const wallName = sqlIn(COPY, `select pg_get_functiondef('platform_session_firm'::regproc)`).match(/current_setting\('([^']+)'/)?.[1] ?? "app.firm_id";
  sqlIn(COPY, `begin; set local role xr_data; select set_config('${wallName}', '${firm}', true);
    insert into platform_client_seat (id, firm_id, account_id, fo_company_id, fo_company_contact_id, kind, created_by) values (gen_random_uuid(), '${firm}', '${U}', '${C}', '${K}', 'PRIMARY', 'staff:cp91');
    insert into platform_client_roster_file (id, firm_id, fo_company_id, case_id, created_by) values (gen_random_uuid(), '${firm}', '${C}', '${kase}', 'staff:cp91');
    insert into platform_client_case_visibility (id, firm_id, case_id, updated_by) values (gen_random_uuid(), '${firm}', '${kase}', 'staff:cp91'); commit`);
  ok("CP9-1 DW6 setup: a seat, a roster file and a switch on a Sample case are written as the Sample firm", !!kase && sqlIn(COPY, `select (select count(*) from platform_client_seat where account_id = '${U}') || ',' || (select count(*) from platform_client_roster_file where fo_company_id = '${C}') || ',' || (select count(*) from platform_client_case_visibility where case_id = '${kase}')`) === "1,1,1");
  const R = await call("POST", "/demo/reset", { confirm: "RESET" });
  ok("CP9-1 DW6 pass: demo reset passes (2xx) with the new tables holding rows; the tables stay and the seat is kept (seats are never deleted)",
    R.status < 300 && tablesIn(COPY) === TABLES && sqlIn(COPY, `select count(*) from platform_client_seat where account_id = '${U}'`) === "1", { status: R.status, body: R.body });
  const L2 = await call("POST", "/demo/load", { sample: "configured" });
  ok("CP9-1 DW6 pass: the configured checkpoint loads again after the reset", L2.status < 300, L2.body?.detail ?? L2.body);
} catch (e) {
  ok("CP9-1 DW6: Part B ran to its end (the isolated copy is running on the port given)", false, String((e as { stderr?: unknown }).stderr ?? e).slice(0, 300));
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
