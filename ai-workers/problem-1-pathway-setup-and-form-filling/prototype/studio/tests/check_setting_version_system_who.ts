// STAGING-SAMPLE-DOMAIN commit 1 (Lead 4, 15 Dec): migration 20261215230100_shared__setting_version_system_who lets the
// platform settings registry (PF-115, plat_setting_version) take a `system:<task>` "who", as the other platform tables
// do, and changes nothing else. Each line with a pass and a fail, measured right after this migration (applied up to and
// including it, then the rest), and again after its rollback.sql:
//   * before it, a system: version is refused; after it, accepted (version N+1, by the database's own order);
//   * staff: still accepted; seed: still only on version 1; an unknown word (ourstaff:, task:) or an empty one refused;
//   * a system: version still cannot overwrite a version: an insert of a taken or skipped number, an UPDATE (of its own
//     row or another), a DELETE and a TRUNCATE are each refused, and every stored version stays as it was;
//   * rollback.sql puts the old check back (system: refused again) and is itself refused while a system: version exists.
// Scratch databases only; no model call (US$0).
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/check_setting_version_system_who.ts
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { recorder } from "./runtime/api.ts";

const { ok, summary } = recorder();
const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations");
const NAME = "20261215230100_shared__setting_version_system_who";
const BIN = ["/opt/homebrew/opt/postgresql@18/bin", "/usr/lib/postgresql/18/bin"].find((b) => existsSync(join(b, "psql"))) ?? "";
const PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_sysWho_${process.pid}`.toLowerCase(), DB2 = `${DB}_rb`;
const urlOf = (db: string) => `postgresql://xr_studio@127.0.0.1:54329/${db}`;
const fileOn = (db: string, f: string) => execFileSync(join(BIN, "psql"), [urlOf(db), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-1", "-f", f], { stdio: ["ignore", "ignore", "pipe"] });
const sqlOn = (db: string, q: string) => execFileSync(join(BIN, "psql"), [urlOf(db), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const refusedOn = (db: string, q: string, like: RegExp) => { try { sqlOn(db, q); return false; } catch (e) { return like.test(String((e as { stderr?: unknown }).stderr ?? e)); } };
const KEY = "staff.approved_email_domains";
const newest = (db: string) => Number(sqlOn(db, `select max(version) from plat_setting_version where key = '${KEY}'`));
const ins = (version: number | string, by: string, value = `["expatready.com", "expatready.example.com"]`) =>
  `insert into plat_setting_version (id, key, version, value, changed_by, changed_by_name, reason) values (gen_random_uuid(), '${KEY}', ${version}, '${value}', '${by}', 'Sample', 'Sample: STAGING-SAMPLE-DOMAIN check')`;
const snapshot = (db: string) => sqlOn(db, `select string_agg(key || '|' || version || '|' || value::text || '|' || changed_by || '|' || reason, E'\\n' order by key, version) from plat_setting_version`);
const facts = /plat_setting_version_facts_set/, kept = /plat_setting_version_kept/, next = /plat_setting_version_next|duplicate key/;
const all = readdirSync(MIG).filter((x) => /^\d{14}_/.test(x)).sort();
// review N2: the check's own text, as the database keeps it
const checkDef = (db: string) => sqlOn(db, "select pg_get_constraintdef(oid) from pg_constraint where conname = 'plat_setting_version_facts_set'");
const fresh = (db: string) => { execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", db]); execFileSync(join(BIN, "createdb"), [...PG, db]); };

try {
  if (!all.includes(NAME)) throw new Error(`${NAME} is not in prisma/migrations`);
  fresh(DB);
  for (const d of all.filter((x) => x < NAME)) fileOn(DB, join(MIG, d, "migration.sql"));
  // ---------------------------------------------------------------- before: the registry refuses a system: word
  ok("before the migration: a system: version is refused by plat_setting_version_facts_set", refusedOn(DB, ins(newest(DB) + 1, "system:staging-content-staff"), facts));
  const defBefore = checkDef(DB);
  fileOn(DB, join(MIG, NAME, "migration.sql"));
  const defAfter = checkDef(DB);
  ok("the check is the same text with only `system` added to the who words (pg_get_constraintdef, word for word)",
    defBefore.includes("(staff|seed):") && defAfter === defBefore.replace("(staff|seed):", "(staff|seed|system):") && defAfter !== defBefore, { defBefore, defAfter });
  // ---------------------------------------------------------------- right after it (the later migrations not yet applied)
  const v1 = newest(DB);
  sqlOn(DB, ins(v1 + 1, "system:staging-content-staff"));
  ok("pass: a system: version is accepted as the next version", newest(DB) === v1 + 1
    && sqlOn(DB, `select changed_by from plat_setting_version where key = '${KEY}' and version = ${v1 + 1}`) === "system:staging-content-staff");
  sqlOn(DB, ins(v1 + 2, "staff:4b1c2f0e-0000-4000-8000-000000000001", `["expatready.com"]`));
  ok("pass: staff: is still accepted", newest(DB) === v1 + 2);
  ok("fail: seed: is still refused on any version but 1", refusedOn(DB, ins(v1 + 3, "seed:pf115"), /only a go-live version/));
  ok("fail: an unknown word (ourstaff:, task:), an empty name or a bad character is still refused",
    ["ourstaff:x", "task:staging-content-staff", "system:", "staff:", "system:-x", "system:a b"].every((by) => refusedOn(DB, ins(v1 + 3, by), facts)));
  const before = snapshot(DB);
  ok("fail: a system: version cannot take a version that exists (insert of a taken number)", refusedOn(DB, ins(v1, "system:staging-content-staff"), next));
  ok("fail: a system: version cannot skip a number", refusedOn(DB, ins(v1 + 5, "system:staging-content-staff"), next));
  ok("fail: a system: version is never changed (UPDATE of its own row refused, write-once)",
    refusedOn(DB, `update plat_setting_version set value = '["evil.example.com"]' where key = '${KEY}' and changed_by like 'system:%'`, kept));
  ok("fail: a system: word cannot be written over another version (UPDATE of changed_by or value refused)",
    refusedOn(DB, `update plat_setting_version set changed_by = 'system:staging-content-staff', value = '["evil.example.com"]' where key = '${KEY}' and version = 1`, kept));
  ok("fail: DELETE and TRUNCATE are still refused", refusedOn(DB, `delete from plat_setting_version where changed_by like 'system:%'`, kept) && refusedOn(DB, "truncate plat_setting_version", kept));
  ok("every stored version stays as it was", snapshot(DB) === before, { before, after: snapshot(DB) });
  // ---------------------------------------------------------------- the later migrations still apply on top
  for (const d of all.filter((x) => x > NAME)) fileOn(DB, join(MIG, d, "migration.sql"));
  ok("the later migrations apply after it", true);
  // ---------------------------------------------------------------- rollback.sql
  const rollback = join(MIG, NAME, "rollback.sql");
  sqlOn(DB, "create table if not exists _prisma_migrations (migration_name text)");
  ok("fail: rollback.sql is refused while a system: version exists (versions are never deleted)", (() => { try { fileOn(DB, rollback); return false; } catch (e) { return facts.test(String((e as { stderr?: unknown }).stderr ?? e)); } })());
  fresh(DB2);
  for (const d of all.filter((x) => x <= NAME)) fileOn(DB2, join(MIG, d, "migration.sql"));   // up to and including its own migration
  sqlOn(DB2, "create table if not exists _prisma_migrations (migration_name text)");
  // own-migration: ok (DB2 holds migrations up to and including NAME only, and the read is this table's own check)
  const defMigrated = checkDef(DB2);
  fileOn(DB2, rollback);
  // own-migration: ok (DB2 holds migrations up to and including NAME only, and the read is this table's own check)
  ok("rollback.sql puts PF-115's check back word for word (pg_get_constraintdef)", checkDef(DB2) === defMigrated.replace("(staff|seed|system):", "(staff|seed):") && checkDef(DB2) !== defMigrated, { rolledBack: checkDef(DB2) });
  ok("rollback.sql (no system: version) puts the old check back: system: refused, staff: accepted",
    refusedOn(DB2, ins(newest(DB2) + 1, "system:staging-content-staff"), facts) && (sqlOn(DB2, ins(newest(DB2) + 1, "staff:x")), true));
} finally {
  for (const d of [DB, DB2]) try { execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", d]); } catch { /* left for the cluster's sweep */ }
}
process.exit(summary() ? 1 : 0);
