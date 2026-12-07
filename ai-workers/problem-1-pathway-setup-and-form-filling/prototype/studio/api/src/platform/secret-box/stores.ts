// PF-8s part 1 (R1.15; SA-8-1, SA-8-3, SA-8-4, AG-16-18): where the app keeps sealed values, and the checks that keep
// that list true. Pure functions over text and one read-only database reader; no network, no AWS, never a value.
//  * STORES: every (table, column) holding a SecretBoxPort sealed value. A new store (FO-3s1's calendar tokens,
//    PF-19mc's mailbox tokens, FO-3v's Zoom tokens) adds one line here and a migration CHECK admitting only
//    `sb1.v<n>.` or `fake1.v<n>.` values; registryFindings and sealedCheckFindings fail otherwise (tests/check_pf8s_sealed_stores.ts).
//  * sealedStoreReport: per store, counts by format only (sb1 by key version, fake1, other, empty); a row id only for an
//    "other" row; across firms through the narrow count function COUNT_FN, never xr_staff_bypass. Run on AWS by
//    tools/sealed-store-report.ts (PF-8s part 2's S7); sealedStoreVerdict judges it.
//  * secretSources: every secret-shaped setting the app's code reads, with where it comes from in the cloud.
//  * environTripwire: deploy/RUNBOOK-secrets.md §1's known limit (a child process can read the parent's starting
//    environment from /proc/<pid>/environ) stays closed while no child-process file reader is in the image.

/** A store of sealed values: its table, its sealed column, its row id column, and the row that made it. */
export type SealedStore = { table: string; column: string; id: string; row: string };
export const STORES: readonly SealedStore[] = Object.freeze([
  { table: "msg_mailbox", column: "credential", id: "id", row: "PF-19m" },
  { table: "fo_calendar_connection", column: "token_credential", id: "id", row: "FO-3s1" },
  { table: "fo_whatsapp_account", column: "credential", id: "id", row: "FO-11" },
]);

/** Secret-shaped settings the code reads outside the loader (config/settings.ts) and not injected by service.ts, each with
 *  its source in the cloud (APP_DATABASE_URL, firm-scope.ts, is injected, so it is resolved from service.ts). */
export const DIRECT_READS: Readonly<Record<string, string>> = Object.freeze({
  CASE_PREVIEW_LINK_KEY: "not set in the cloud task: a random key made per process at start (case-preview-links.ts)",
  FO_FILES_LINK_KEY: "not set in the cloud task: a random key made per process at start (front-office/files.ts)",
  FO_FORM_STAMP_KEY: "not set in the cloud task: a random key made per process at start (front-office/sales/public.ts)",
  STRIPE_TEST_SECRET_KEY: "the engineer's own shell, for the Stripe test-account setup command only (billing/stripe-setup.ts); never in the cloud task",
  STUDIO_WORKSPACE_KEY: "not a secret: the demo workspace's name (core.ts WORKSPACE_KEY); unset in the cloud task",
});

const words = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, "");
/** A column name that says credential, secret, password, api key, access token or refresh token, and is not a hash. */
export function credentialShaped(field: string): boolean {
  const w = words(field);
  if (/(hash|sha256)$/.test(w) || w === "publictoken") return false;
  return /credential|secret|password|apikey|accesstoken|refreshtoken/.test(w);
}

export type SchemaColumn = { model: string; table: string; field: string; column: string; type: string };
/** Every scalar field of every model in the given .prisma texts, with its database table and column names. */
export function schemaColumns(prismaTexts: string[]): SchemaColumn[] {
  const out: SchemaColumn[] = [];
  for (const text of prismaTexts) {
    for (const m of text.replace(/\/\/.*$/gm, "").matchAll(/^model\s+(\w+)\s*\{([\s\S]*?)^\}/gm)) {
      const [, model, body] = m as unknown as [string, string, string];
      const table = /@@map\("([^"]+)"\)/.exec(body)?.[1] ?? model;
      for (const f of body.matchAll(/^\s+([A-Za-z_]\w*)\s+([A-Za-z_]\w*)(\[\])?\??([^\n]*)$/gm)) {
        const [, field, type, list, rest] = f as unknown as [string, string, string, string | undefined, string];
        if (list) continue;
        out.push({ model, table, field, column: /@map\("([^"]+)"\)/.exec(rest)?.[1] ?? field, type });
      }
    }
  }
  return out;
}

/** The registry guard over the schema text: every credential-shaped String column is registered, and every registered
 *  store is a String column. Each finding names the table and column, never a value. Empty means it holds. Whether each
 *  store's CHECK really admits only sealed values is proven on a migrated database (sealedCheckFindings), not by
 *  reading SQL text: a dropped and re-added column, a schema-qualified ALTER or a loosened pattern all show there. */
export function registryFindings(input: { schemas: string[]; stores?: readonly SealedStore[] }): string[] {
  const stores = input.stores ?? STORES, cols = schemaColumns(input.schemas), out: string[] = [];
  const key = (t: string, c: string) => `${t}.${c}`, registered = new Set(stores.map((s) => key(s.table, s.column)));
  for (const c of cols) if (c.type === "String" && credentialShaped(c.field) && !registered.has(key(c.table, c.column)))
    out.push(`${key(c.table, c.column)} (${c.model}.${c.field}) looks like a credential but is not in the sealed-store registry (STORES): seal its values and register it`);
  for (const s of stores) {
    const col = cols.find((c) => c.table === s.table && c.column === s.column);
    if (!col) out.push(`${key(s.table, s.column)} is in STORES but no such String column is in the schema`);
    else if (col.type !== "String") out.push(`${key(s.table, s.column)} is in STORES but is ${col.type}, not String`);
  }
  return out;
}

/** Values every sealed-only CHECK refuses, and the two shapes it admits (made per call; none is a real credential). */
const PLAIN = ["plain-access-token", "sk_test_0123456789abcdef", "xsb1.v1.AAAAAAAAAAAAAAAAAAAAAAAA", "SB1.v1.AAAAAAAAAAAAAAAAAAAAAAAA", "FAKE1.v1.AAAA", "%", "sb1.v1", "fake1.v0.AAAA", " sb1.v1.AAAAAAAAAAAAAAAAAAAAAAAA"];
/** Proven on a migrated database: each store's column has at least one CHECK over that column alone which refuses every
 *  PLAIN value (SQLSTATE 23514) and admits a sb1.v<n> and a fake1.v<n> value of the real box's exact shape. Each CHECK
 *  is copied onto a one-column temporary table, so no other column's rule can refuse a value for it. Runs in the
 *  caller's transaction when inTransaction, else in its own, rolled back; writes nothing that stays. */
export async function sealedCheckFindings(db: Reader, stores: readonly SealedStore[] = STORES, opts: { inTransaction?: boolean } = {}): Promise<string[]> {
  const b = (n: number) => Buffer.from(Array.from({ length: n }, (_, i) => (i * 37 + 11) % 256)).toString("base64url");
  const SEALED = [`sb1.v2.${b(12)}.${b(16)}.${b(40)}`, `fake1.v1.${b(30)}`], out: string[] = [];
  if (!opts.inTransaction) await db.query("begin");
  try {
    for (const s of stores) {
      ident(s.table); const c = ident(s.column), name = `${s.table}.${s.column}`;
      const defs = (await db.query(`select pg_get_constraintdef(k.oid) as def from pg_constraint k join pg_attribute a on a.attrelid = k.conrelid and a.attname = '${s.column}'
        where k.conrelid = to_regclass('public.${s.table}') and k.contype = 'c' and k.conkey = array[a.attnum]`)).rows.map((r) => String(r.def));
      let proven = false;
      for (const [i, def] of defs.entries()) {
        const probe = ident(`pf8s_probe_${i}`);
        await db.query(`savepoint pf8s_probe; create temp table ${probe} (${c} text) on commit drop; alter table ${probe} add constraint pf8s_probe_check ${def}`);
        const admits = async (v: string) => { await db.query("savepoint pf8s_value"); try { await db.query(`insert into ${probe} values ('${v.replace(/'/g, "''")}')`); await db.query("release savepoint pf8s_value"); return true; } catch (e) { await db.query("rollback to savepoint pf8s_value"); if ((e as { code?: string }).code !== "23514") throw e; return false; } };
        let ok = true;
        for (const v of PLAIN) if (await admits(v)) { ok = false; break; }
        for (const v of SEALED) if (ok && !(await admits(v))) ok = false;
        await db.query("rollback to savepoint pf8s_probe");
        if (ok) { proven = true; break; }
      }
      if (!proven) out.push(`${name} has no CHECK in force (after every migration) that refuses unsealed values and admits only sb1.v<n>. or fake1.v<n>. values (${defs.length} check(s) on the column alone read)`);
    }
  } finally { if (!opts.inTransaction) await db.query("rollback"); }
  return out;
}

/** Packages that would run a child process reading files (and so could read /proc/<parent>/environ). */
export const CHILD_READERS = ["python3", "poppler-utils", "qpdf", "ghostscript", "libreoffice"] as const;
/** The tripwire for RUNBOOK-secrets.md §1's known limit: an empty list while the image installs no child-process file
 *  reader, or while secrets no longer arrive as environment values (service.ts injects none by fromSecretsManager). */
export function environTripwire(dockerfile: string, serviceTs: string): string[] {
  if (!/ecs\.Secret\.fromSecretsManager\(/.test(serviceTs)) return [];
  const runs = dockerfile.replace(/^\s*#.*$/gm, "").replace(/\\\r?\n/g, " ").split("\n").filter((l) => /^\s*RUN\b/i.test(l)).join("\n");
  const installs = [...runs.matchAll(/\b(?:apt-get|apt|apk)\s+(?:-\S+\s+)*(?:install|add)\b([^&;|\n]*)/g)].flatMap((m) => m[1]!.split(/\s+/));
  const base = [...dockerfile.matchAll(/^\s*FROM\s+(\S+)/gim)].map((m) => m[1]!);
  const hit = CHILD_READERS.filter((p) => installs.some((w) => w === p || /^[=.:-]/.test(w.slice(p.length)) && w.startsWith(p)) || base.some((b) => (b.split("/").pop() ?? b).startsWith(p.replace(/3$/, ""))));
  return hit.map((p) => `Dockerfile installs ${p} while secrets still arrive as environment values: a child process could read /proc/<parent pid>/environ (deploy/RUNBOOK-secrets.md §1, known limit). Take one of its two ways out first: the app fetches its secrets from Secrets Manager at start with the task's role, or untrusted-file readers run as another user or in their own task`);
}

const SECRET_NAME = /(KEY|SECRET|TOKEN|PASSWORD|PASSWD|PASS|PWD|CREDENTIAL)S?(_[A-Z0-9]+)?$|DATABASE_URL$/;
/** Names injected into the service container from Secrets Manager, read from service.ts: setting -> secret name. */
export function serviceSecretNames(serviceTs: string): Map<string, string> {
  const vars = new Map<string, string>();
  for (const m of serviceTs.matchAll(/const\s+(\w+)\s*=\s*secret\("([A-Z0-9_]+)"\)/g)) vars.set(m[1]!, m[2]!);
  for (const m of serviceTs.matchAll(/const\s+(\w+)\s*=\s*new\s+sm\.Secret\([^]*?secretName:\s*`xr\/\$\{stage\}\/([A-Z0-9_]+)`/g)) vars.set(m[1]!, m[2]!);
  const list = /SERVICE_SECRETS\s*=\s*\[([^\]]*)\]/.exec(serviceTs)?.[1] ?? "";
  const app = /const\s+appSecrets[^=]*=\s*\{([^}]*)\}/.exec(serviceTs)?.[1] ?? "", out = new Map<string, string>();
  if (/\.\.\.Object\.fromEntries\(SERVICE_SECRETS\.map\(\(n\) => \[n, secret\(n\)\]\)\)/.test(app)) for (const m of list.matchAll(/"([A-Z0-9_]+)"/g)) out.set(m[1]!, m[1]!);
  for (const m of app.matchAll(/\b([A-Z][A-Z0-9_]+):\s*(\w+)/g)) if (vars.has(m[2]!)) out.set(m[1]!, vars.get(m[2]!)!);
  return out;
}
export type SecretSource = { name: string; source: string };
/** Every secret-shaped setting the code reads (the loader's secret settings, plus `process.env.NAME` / `env.NAME` reads in
 *  the given code texts), each with its source; a finding for a name with none. Dynamic reads (process.env[n]) are the
 *  loader's own and FILES_SETTINGS', both read by name lists, not here. */
export function secretSources(input: { settings: readonly { name: string; secret?: boolean; optional?: boolean }[]; serviceTs: string; code: string[]; direct?: Readonly<Record<string, string>> }): { sources: SecretSource[]; findings: string[] } {
  const direct = input.direct ?? DIRECT_READS, injected = serviceSecretNames(input.serviceTs), findings: string[] = [];
  const read = new Set<string>();
  for (const t of input.code) {
    for (const m of t.matchAll(/\b(?:process\.)?env(?:\.|\[["'])([A-Z][A-Z0-9_]+)/g)) if (SECRET_NAME.test(m[1]!)) read.add(m[1]!);
    for (const m of t.matchAll(/\{([^{}]*)\}\s*=\s*process\.env\b/g)) for (const n of m[1]!.matchAll(/\b([A-Z][A-Z0-9_]+)\b/g)) if (SECRET_NAME.test(n[1]!)) read.add(n[1]!);
  }
  const loader = input.settings.filter((s) => s.secret);
  const names = [...new Set([...loader.map((s) => s.name), ...read])].sort();
  const sources = names.map((name) => {
    const sm = injected.get(name), setting = loader.find((s) => s.name === name);
    if (sm) return { name, source: `AWS Secrets Manager xr/<stage>/${sm}, injected into the service task (deploy/cdk/lib/service.ts)` };
    if (direct[name]) return { name, source: direct[name] };
    if (setting?.optional) return { name, source: "not set in the cloud task: optional, the app starts without it (config/settings.ts)" };
    findings.push(`${name} is read by the code but has no source: neither injected from Secrets Manager (service.ts) nor listed in DIRECT_READS (stores.ts)`);
    return { name, source: "none" };
  });
  return { sources, findings };
}

/** A single database connection (pg.Client): the report runs in one read-only transaction on it. */
export type Reader = { query: (sql: string) => Promise<{ rows: Record<string, unknown>[] }> };
export type StoreCount = { store: string; rows: number; sb1: Record<string, number>; fake1: number; other: number; empty: number; otherRows: string[] } | { store: string; blind: string };
const ident = (s: string) => { if (!/^[a-z_][a-z0-9_]*$/.test(s)) throw new Error(`not a plain identifier: ${s}`); return `"${s}"`; };
const SB1 = String.raw`^sb1\.v([1-9][0-9]{0,5})\.`, FAKE1 = String.raw`^fake1\.v[1-9][0-9]{0,5}\.`;

/** The narrow count function (migration 20261205120000_shared__pf8s_sealed_store_counts): owned by xr_wall_reader, so
 *  it sees every firm's rows; EXECUTE for the migration role only. */
export const COUNT_FN = "platform_sealed_store_counts";
/** Counts by format, per store; never a value. Reads every firm's rows through COUNT_FN where this reader may run it (the
 *  database's owner on Amazon RDS: neither superuser nor BYPASSRLS, and under FORCE row-level security); else directly as a
 *  superuser, a BYPASSRLS role, or the table's owner without FORCE. Never by becoming xr_staff_bypass (PF-8s part 3, the
 *  5 Dec CloudShell run's S7, Lead 28). Otherwise the store says it is blind, never a silent zero. */
export async function sealedStoreReport(db: Reader, stores: readonly SealedStore[] = STORES): Promise<{ report: "sealed-store"; stores: StoreCount[] }> {
  await db.query("begin transaction read only");
  try {
    const [me] = (await db.query(`select r.rolsuper or r.rolbypassrls as all_rows,
      coalesce(has_function_privilege(current_user, to_regprocedure('public.${COUNT_FN}(text)'), 'EXECUTE'), false) as can_count
      from pg_roles r where r.rolname = current_user`)).rows;
    const allRows = Boolean(me?.all_rows), canCount = Boolean(me?.can_count), out: StoreCount[] = [];
    for (const s of stores) {
      const t = ident(s.table), c = ident(s.column), id = ident(s.id), name = `${s.table}.${s.column}`;
      const [rel] = (await db.query(`select c.relrowsecurity as rls, c.relforcerowsecurity as force, pg_get_userbyid(c.relowner) = current_user as owner
        from pg_class c where c.oid = to_regclass('public.${s.table}')`)).rows;
      if (!rel) { out.push({ store: name, blind: "the table does not exist in this database" }); continue; }
      const r: StoreCount = { store: name, rows: 0, sb1: {}, fake1: 0, other: 0, empty: 0, otherRows: [] };
      const add = (k: string, n: number) => { r.rows += n; if (k.startsWith("sb1:")) r.sb1[k.slice(4)] = n; else r[k as "fake1" | "other" | "empty"] = n; };
      if (canCount) { // the store name is a registry literal, checked as plain identifiers above
        for (const x of (await db.query(`select kind, n, other_ids from public.${COUNT_FN}('${s.table}.${s.column}')`)).rows as { kind: string; n: number; other_ids: string[] | null }[]) {
          add(x.kind, x.n); if (x.kind === "other") r.otherRows = (x.other_ids ?? []).map(String);
        }
        out.push(r); continue;
      }
      if (rel.rls && !allRows && (rel.force || !rel.owner)) { out.push({ store: name, blind: `row-level security hides other firms' rows from this reader, and it may not run ${COUNT_FN}` }); continue; }
      const rows = (await db.query(`select case when ${c} is null or ${c} = '' then 'empty' when ${c} ~ '${SB1}' then 'sb1:' || substring(${c} from '${SB1}')
        when ${c} ~ '${FAKE1}' then 'fake1' else 'other' end as k, count(*)::int as n from ${t} group by 1`)).rows;
      for (const { k, n } of rows as { k: string; n: number }[]) add(k, n);
      if (r.other) r.otherRows = (await db.query(`select ${id}::text as id from ${t} where not (${c} is null or ${c} = '' or ${c} ~ '${SB1}' or ${c} ~ '${FAKE1}') order by 1 limit 20`)).rows.map((x) => String(x.id));
      out.push(r);
    }
    return { report: "sealed-store", stores: out };
  } finally { await db.query("rollback"); }
}

/** PASS or FAIL lines for a report (PF-8s part 2's S7): in production no fake1 and no other value, every sb1 version in the
 *  key ring; a blind store fails; no rows at all is said so, never a bare PASS. */
export function sealedStoreVerdict(report: { stores: StoreCount[] }, opts: { production: boolean; ring: number[] }): string[] {
  const lines: string[] = [];
  let total = 0;
  for (const s of report.stores) {
    if ("blind" in s) { lines.push(`FAIL: ${s.store} could not be counted: ${s.blind}`); continue; }
    total += s.rows;
    const bad = Object.keys(s.sb1).filter((v) => !opts.ring.includes(Number(v)));
    if (bad.length) lines.push(`FAIL: ${s.store} holds values sealed with key version ${bad.join(", ")}, not in the key ring`);
    if (opts.production && s.fake1) lines.push(`FAIL: ${s.store} holds ${s.fake1} fake1 value(s): the test sealer's, never in production`);
    if (s.other) lines.push(`FAIL: ${s.store} holds ${s.other} value(s) that are not sealed (rows ${s.otherRows.join(", ")})`);
  }
  if (lines.length) return lines;
  return [total ? `PASS: ${total} sealed value(s) in ${report.stores.length} store(s), each on a key version in the ring${opts.production ? ", none fake1" : ""}` : `PASS: no sealed value stored yet (0 rows in ${report.stores.length} stores)`];
}
