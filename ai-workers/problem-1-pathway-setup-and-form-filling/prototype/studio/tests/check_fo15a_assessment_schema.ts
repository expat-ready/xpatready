// FO-15a (R1.106 AS-1, R1.107 AS-2; BACKLOG row FO-15a; AG-3-1, AG-3-2, AG-3-25, AG-3-33, AG-3-34): the lead's facts and
// frozen assessments, data side. Each Done-when rule with a passing and a failing case:
//   DW1 updating fo_assessment.result is refused by the trigger (the app's own update in its firm too)
//   DW2 deleting an assessment is refused (and truncate)
//   DW3 an override with an empty or blank reason is refused by the check
//   DW4 an override pointing at another firm's assessment is refused by the composite key (a fact or an assessment
//       naming another firm's person too)
//   DW5 a second fact for the same person, role and key is refused (the upsert path is FO-15b's)
//   DW6 the migration re-stamps cleanly (P-600 (d)): found on disk by name, stamped later than every migration before it
//       and unique; its rollback runs in one transaction and clears its own row; the migration then applies again
//   plus: a RERUN without a reason is refused; overrides and reviews are insert-only; PF-12's wall hides firm B's rows.
// Rev 16.7: measured right after its own migration (every migration up to and including it, the checks, then the rest);
// never assumes it is the newest. One scratch database, no app, no model call (US$0).
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/check_fo15a_assessment_schema.ts
import "reflect-metadata";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations");
const BIN = ["/opt/homebrew/opt/postgresql@18/bin", "/usr/lib/postgresql/18/bin"].find((b) => existsSync(join(b, "psql"))) ?? "";
const PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_fo15a_scratch_${process.pid}`;
const urlOf = (db: string) => `postgresql://xr_studio@127.0.0.1:54329/${db}`;
const sql = (q: string) => execFileSync(join(BIN, "psql"), [urlOf(DB), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const refusedBySql = (q: string, like: RegExp) => { try { sql(q); return false; } catch (e) { return like.test(String((e as { stderr?: unknown }).stderr ?? e)); } };
const psqlFile = (f: string, one = false) => { try { execFileSync(join(BIN, "psql"), [urlOf(DB), "-X", "-v", "ON_ERROR_STOP=1", "-q", ...(one ? ["-1"] : []), "-f", f], { stdio: ["ignore", "ignore", "pipe"] }); return true; } catch { return false; } };

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 600)}` : ""}`); };

const ALL = readdirSync(MIG).filter((x) => /^\d{14}_/.test(x)).sort();
const OWN = ALL.find((x) => /^\d{14}_[a-z-]+__fo15a_assessment_record$/.test(x)) ?? "";
execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", DB]); execFileSync(join(BIN, "createdb"), [...PG, DB]);
const own = ALL.indexOf(OWN);
for (const d of own < 0 ? ALL : ALL.slice(0, own + 1)) execFileSync(join(BIN, "psql"), [urlOf(DB), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-f", join(MIG, d, "migration.sql")], { stdio: ["ignore", "ignore", "pipe"] });
process.env.DATABASE_URL = urlOf(DB);
for (const k of Object.keys(process.env)) if (/^PLATFORM_/.test(k)) delete process.env[k];
process.env.PLATFORM_ENVIRONMENT = "local";

try {
  ok("FO-15a setup: its migration folder is on disk (<stamp>_<area>__fo15a_assessment_record)", own >= 0, { found: OWN || "none" });
  const tables = sql(`select coalesce(string_agg(table_name, ',' order by table_name), '') from information_schema.tables where table_schema = 'public' and table_name like 'fo_assessment%'`);
  ok("FO-15a setup: the four tables exist right after its own migration", tables === "fo_assessment,fo_assessment_fact,fo_assessment_override,fo_assessment_review", tables);
  if (own < 0) throw new Error("no FO-15a migration: nothing more to check");

  const { seedSampleFirms } = await import("../api/src/platform/seed-sample-firms.ts");
  const { PrismaPg } = await import("@prisma/adapter-pg");
  const { PrismaClient } = await import("@prisma/client");
  const owner = new PrismaClient({ adapter: new PrismaPg({ connectionString: urlOf(DB), options: "-c TimeZone=UTC" }) });
  await seedSampleFirms(owner);
  await owner.$disconnect();
  const FA = sql(`select id from platform_firm where key = 'sample-firm'`), FB = sql(`select id from platform_firm where key = 'sample-solo'`);
  const person = (firmId: string, id = randomUUID()) => {
    sql(`set session_replication_role = replica; insert into fo_person (id, firm_id, given_names, family_name, created_by, updated_at) values ('${id}', '${firmId}', 'Client', 'Sample', 'seed:fo15a', now())`);
    return id;
  };
  const PA = person(FA), PB = person(FB);
  const HASH = "a".repeat(64);
  const assess = (firm: string, p: string, run = "MANUAL", reason: string | null = null, id = randomUUID()) =>
    `insert into fo_assessment (id, firm_id, person_id, release_id, content_hash, result, disclaimer_text, disclaimer_locale, run_type, reason, created_by)
     values ('${id}', '${firm}', '${p}', '${randomUUID()}', '${HASH}', '{"programs":[{"program":"Sample","outcome":"POSSIBLY_ELIGIBLE"}]}', 'Sample disclaimer: not legal advice.', 'en', '${run}', ${reason === null ? "null" : `'${reason}'`}, 'staff:user-R')`;
  const AA = randomUUID(), AB = randomUUID();
  sql(assess(FA, PA, "MANUAL", null, AA)); sql(assess(FB, PB, "MANUAL", null, AB));
  const count = (t: string, w = "true") => Number(sql(`select count(*) from ${t} where ${w}`));
  ok("FO-15a pass: a MANUAL assessment of the firm's own person is stored, its time the database's", count("fo_assessment") === 2 && sql(`select created_at > now() - interval '1 minute' from fo_assessment where id = '${AA}'`) === "t");

  // DW1
  ok("FO-15a DW1 fail: updating fo_assessment.result is refused by the trigger", refusedBySql(`update fo_assessment set result = '{}' where id = '${AA}'`, /fo_assessment: written once, never changed or removed \(UPDATE refused\)/));
  const asData = (q: string) => `begin; set local role xr_data; select set_config('app.firm_id', '${FA}', true); ${q}; commit`;
  ok("FO-15a DW1 fail (review nit 1): the app's data role updating, deleting or truncating its own firm's assessment is refused (the grants are revoked)",
    refusedBySql(asData(`update fo_assessment set result = '{}' where id = '${AA}'`), /permission denied/) && refusedBySql(asData(`delete from fo_assessment where id = '${AA}'`), /permission denied/) && refusedBySql(asData("truncate fo_assessment cascade"), /permission denied/));
  ok("FO-15a DW1 pass: the result is unchanged", sql(`select result->'programs'->0->>'outcome' from fo_assessment where id = '${AA}'`) === "POSSIBLY_ELIGIBLE");
  // DW2
  ok("FO-15a DW2 fail: deleting an assessment is refused", refusedBySql(`delete from fo_assessment where id = '${AA}'`, /DELETE refused/));
  ok("FO-15a DW2 fail: truncating is refused", refusedBySql(`truncate fo_assessment cascade`, /TRUNCATE refused/));
  ok("FO-15a DW2 pass: both assessments are still there", count("fo_assessment") === 2);
  ok("FO-15a pass (AG-3-1): a re-run is a new row beside the first", (sql(assess(FA, PA, "RERUN", "New answers from the client (Sample)")), count("fo_assessment", `person_id = '${PA}'`) === 2));
  ok("FO-15a fail (AG-3-25): a RERUN without a reason, or with a blank one, is refused", refusedBySql(assess(FA, PA, "RERUN"), /fo_assessment_rerun_reason/) && refusedBySql(assess(FA, PA, "RERUN", "  "), /fo_assessment_rerun_reason/));
  // Breaker F1, F6 on 271a475: a reason of only tabs, line breaks or invisible Unicode spaces is blank too; so is an empty one on a manual run.
  const BLANKS = ["E'\\t\\n'", "U&'\\00A0\\3000'", "U&'\\200B'", "E'\\t\\r\\n'", "''",
    // Review round 2 (nit 1): soft hyphen, combining grapheme joiner, Hangul fillers, direction isolates, a variation selector, a tag space.
    "U&'\\00AD\\034F\\115F\\3164'", "U&'\\2066\\2069\\FE0F'", "U&'\\+0E0020'"];
  const withReason = (run: string, r: string) => assess(FA, PA, run, "X").replace("'X'", r);
  ok("FO-15a fail (breaker F1): a RERUN whose reason is only tabs, line breaks, no-break, ideographic or zero-width spaces is refused", BLANKS.every((r) => refusedBySql(withReason("RERUN", r), /fo_assessment_rerun_reason|fo_assessment_shape/)), BLANKS.filter((r) => !refusedBySql(withReason("RERUN", r), /fo_assessment_/)));
  ok("FO-15a fail (breaker F6): a MANUAL run with an empty or blank reason is refused (no reason is null)", refusedBySql(withReason("MANUAL", "''"), /fo_assessment_shape/) && refusedBySql(withReason("MANUAL", "E'\\t'"), /fo_assessment_shape/));
  ok("FO-15a fail (breaker F1): a disclaimer of only line breaks and tabs is refused", refusedBySql(assess(FA, PA).replace("'Sample disclaimer: not legal advice.'", "E'\\n\\t'"), /fo_assessment_shape/));
  ok("FO-15a pass (breaker F1): a reason with words around spaces is accepted", (sql(withReason("RERUN", "E'\\tNew answers\\n'")), count("fo_assessment", `person_id = '${PA}'`) === 3));
  ok("FO-15a fail (breaker F4): a result over 1 MB is refused", refusedBySql(assess(FA, PA).replace(`'{"programs":[{"program":"Sample","outcome":"POSSIBLY_ELIGIBLE"}]}'`, "jsonb_build_object('b', repeat('x', 1100000))"), /fo_assessment_shape/));
  // EligibilityPort's ids are strings (ports/eligibility.port.ts: release_id and content_hash, 1-200 characters); its fake
  // names releases "sample-release-visit-1" with hash "sample-hash-visit-1" (FO-15b stores what the port returns).
  const fakeRun = (rid: string, hash: string) => assess(FA, PA).replace(/'[0-9a-f-]{36}', 'a{64}'/, `'${rid}', '${hash}'`);
  ok("FO-15a pass (FO-15b's port): a run with the port fake's release id and hash is stored as given", (sql(fakeRun("sample-release-visit-1", "sample-hash-visit-1")), sql(`select release_id || ' ' || content_hash from fo_assessment where release_id = 'sample-release-visit-1'`) === "sample-release-visit-1 sample-hash-visit-1"));
  ok("FO-15a fail: a blank release id or hash, or one over 200 characters, is refused", refusedBySql(fakeRun(" ", "h"), /fo_assessment_shape/) && refusedBySql(fakeRun("r", ""), /fo_assessment_shape/) && refusedBySql(fakeRun("r".repeat(201), "h"), /fo_assessment_shape/) && refusedBySql(fakeRun("r", "h".repeat(201)), /fo_assessment_shape|too long/));

  // DW3, DW4
  const override = (firm: string, aid: string, reason: string) => `insert into fo_assessment_override (firm_id, assessment_id, program, from_outcome, consultant_label, reason, by)
     values ('${firm}', '${aid}', 'Sample program', 'POSSIBLY_ELIGIBLE', 'Likely eligible (consultant)', '${reason}', 'staff:user-R')`;
  ok("FO-15a DW3 pass: an override with a reason is stored beside the engine result", (sql(override(FA, AA, "Reviewed the documents of the client (Sample)")), count("fo_assessment_override", `assessment_id = '${AA}'`) === 1));
  ok("FO-15a DW3 fail: an override with an empty reason is refused by the check", refusedBySql(override(FA, AA, ""), /fo_assessment_override_reason/));
  ok("FO-15a DW3 fail: an override with a blank reason is refused by the check", refusedBySql(override(FA, AA, "   "), /fo_assessment_override_reason/));
  ok("FO-15a DW3 fail (breaker F1): an override whose reason is only tabs, line breaks or invisible spaces is refused by the check", BLANKS.every((r) => refusedBySql(override(FA, AA, "X").replace("'X'", r), /fo_assessment_override_reason/)));
  ok("FO-15a DW4 fail: an override pointing at another firm's assessment is refused by the composite key", refusedBySql(override(FA, AB, "A reason"), /fo_assessment_override_firm_id_assessment_id_fkey/));
  ok("FO-15a DW4 pass: firm B overrides its own assessment", (sql(override(FB, AB, "A reason")), count("fo_assessment_override", `assessment_id = '${AB}'`) === 1));
  ok("FO-15a DW4 fail: an assessment naming another firm's person is refused", refusedBySql(assess(FA, PB), /fo_assessment_firm_id_person_id_fkey/));
  ok("FO-15a DW4 fail: an assessment naming another firm's prospect is refused", refusedBySql(assess(FA, PA).replace("(id, firm_id,", "(prospect_id, id, firm_id,").replace("values (", `values ('${randomUUID()}', `), /fo_assessment_firm_id_prospect_id_fkey/));
  ok("FO-15a fail: an override is insert-only", refusedBySql(`update fo_assessment_override set reason = 'changed' where assessment_id = '${AA}'`, /UPDATE refused/) && refusedBySql(`delete from fo_assessment_override`, /DELETE refused/));
  const review = (firm: string, aid: string) => `insert into fo_assessment_review (firm_id, assessment_id, reviewer, note) values ('${firm}', '${aid}', 'staff:user-R', 'Checked (Sample)')`;
  ok("FO-15a pass (AG-3-34): a review names its reviewer and time", (sql(review(FA, AA)), sql(`select reviewer || ' ' || (at is not null) from fo_assessment_review where assessment_id = '${AA}'`) === "staff:user-R true"));
  ok("FO-15a fail: a review of another firm's assessment is refused; a review is insert-only", refusedBySql(review(FA, AB), /fo_assessment_review_firm_id_assessment_id_fkey/) && refusedBySql(`delete from fo_assessment_review`, /DELETE refused/));

  // DW5
  const fact = (firm: string, p: string, role: string, key: string, v = "30") => `insert into fo_assessment_fact (firm_id, person_id, role, key, value, set_by) values ('${firm}', '${p}', '${role}', '${key}', '${v}', 'staff:user-R')`;
  sql(fact(FA, PA, "PRINCIPAL", "age"));
  ok("FO-15a DW5 fail: a second fact for the same person, role and key is refused", refusedBySql(fact(FA, PA, "PRINCIPAL", "age", "31"), /fo_assessment_fact_firm_id_person_id_role_key_key/));
  ok("FO-15a DW5 pass: the spouse's fact of the same key, and another key, are accepted", (sql(fact(FA, PA, "SPOUSE", "age")), sql(fact(FA, PA, "PRINCIPAL", "language.english.clb")), count("fo_assessment_fact", `person_id = '${PA}'`) === 3));
  ok("FO-15a DW5 pass (AG-3-2): a fact is the person's own answer, edited in place", (sql(`update fo_assessment_fact set value = '31' where person_id = '${PA}' and role = 'PRINCIPAL' and key = 'age'`), sql(`select value from fo_assessment_fact where person_id = '${PA}' and role = 'PRINCIPAL' and key = 'age'`) === "31"));
  sql(`insert into fo_assessment_fact (firm_id, person_id, role, key, value, set_by, set_at) values ('${FA}', '${PA}', 'PRINCIPAL', 'education.level', '"Sample"', 'staff:user-R', '1990-01-01')`);
  ok("FO-15a fail (breaker F2): a fact's time is the database's: a backdated insert is stamped now", sql(`select set_at > now() - interval '1 minute' from fo_assessment_fact where key = 'education.level'`) === "t");
  sql(`update fo_assessment_fact set value = '"Sample 2"', set_at = '1980-01-01' where key = 'education.level'`);
  ok("FO-15a fail (breaker F2): an edited answer gets the time of its edit, never a backdated one", sql(`select set_at > now() - interval '1 minute' from fo_assessment_fact where key = 'education.level'`) === "t");
  ok("FO-15a fail (breaker F4): a fact value over 20,000 bytes is refused", refusedBySql(fact(FA, PA, "PRINCIPAL", "big").replace("'30'", "to_jsonb(repeat('x', 30000))"), /fo_assessment_fact_shape/));
  sql(`delete from fo_assessment_fact where key = 'education.level'`);
  ok("FO-15a DW4 fail: a fact naming another firm's person is refused", refusedBySql(fact(FA, PB, "PRINCIPAL", "age"), /fo_assessment_fact_firm_id_person_id_fkey/));
  ok("FO-15a fail: a fact key that is not a canonical key is refused", refusedBySql(fact(FA, PA, "PRINCIPAL", "Age of client"), /fo_assessment_fact_shape/));

  // PF-12's wall: the app's data role sees only its session's firm.
  const wallName = sql(`select pg_get_functiondef('platform_session_firm'::regproc)`).match(/current_setting\('([^']+)'/)?.[1] ?? "app.firm_id";
  const seen = (firm: string | null, t: string) => sql(`begin; set local role xr_data; ${firm ? `select set_config('${wallName}', '${firm}', true);` : ""} select count(*) from ${t}; commit`).split("\n").filter((l) => /^\d+$/.test(l)).at(-1);
  ok("FO-15a pass (PF-12): firm A's session sees only firm A's assessments and facts", seen(FA, "fo_assessment") === "4" && seen(FA, "fo_assessment_fact") === "3" && seen(FB, "fo_assessment") === "1", { a: seen(FA, "fo_assessment"), facts: seen(FA, "fo_assessment_fact"), b: seen(FB, "fo_assessment") });
  ok("FO-15a fail (PF-12): with no firm the app's data role reads nothing", seen(null, "fo_assessment") === "0" && seen(null, "fo_assessment_override") === "0");

  // DW6: the stamp and the rollback (P-600 (d), rev 16.7).
  const stamp = OWN.slice(0, 14), before = ALL.slice(0, own);
  ok("FO-15a DW6 pass: the stamp is later than every migration before it and unique", before.every((x) => x.slice(0, 14) < stamp) && ALL.filter((x) => x.slice(0, 14) === stamp).length === 1, { OWN, prev: before.at(-1) });
  const RB = join(MIG, OWN, "rollback.sql");
  ok("FO-15a DW6 pass: the rollback names its own folder as found on disk (a re-stamp that leaves the old name fails here)", existsSync(RB) && readFileSync(RB, "utf8").includes(`'${OWN}'`));
  sql(`create table if not exists "_prisma_migrations" (migration_name text); insert into "_prisma_migrations" (migration_name) values ('${OWN}')`);
  const rolled = psqlFile(RB, true);
  const left = sql(`select (select count(*) from pg_class where relname like 'fo_assessment%' and relkind = 'r') + (select count(*) from pg_proc where proname in ('fo_assessment_stamp', 'fo_assessment_kept')) + (select count(*) from pg_type where typname in ('FoAssessmentRole', 'FoAssessmentRunType', 'FoAssessmentOutcome'))`);
  ok("FO-15a DW6 pass: the rollback runs in one transaction, drops the four tables, both functions and the three types, and clears its own row",
    rolled && left === "0" && sql(`select count(*) from "_prisma_migrations" where migration_name = '${OWN}'`) === "0", { rolled, left });
  ok("FO-15a DW6 pass: after the rollback the migration applies again", psqlFile(join(MIG, OWN, "migration.sql")) && count("information_schema.tables", "table_name like 'fo_assessment%'") === 4);
  ok("FO-15a DW6 fail: applied twice it is refused (it is not silently re-run)", !psqlFile(join(MIG, OWN, "migration.sql"), true));
  // Rev 16.7: the later migrations apply on top of this one.
  const later = ALL.slice(own + 1);
  let laterOk = true;
  for (const d of later) laterOk = laterOk && psqlFile(join(MIG, d, "migration.sql"));
  ok(`FO-15a pass (rev 16.7): the ${later.length} later migration(s) apply on top of it`, laterOk);
} catch (e) {
  ok("FO-15a: the suite ran to its end", false, String((e as { stderr?: unknown }).stderr ?? e).slice(0, 300));
} finally {
  try { execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]); } catch { /* left for the next run's drop */ }
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
