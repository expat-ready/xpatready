// PF-26 part 2 (R1.34; AG-2-93 rules 1-3, 5, 7, 8, 10, 11; SA-11-36, SA-11-40; shape product/screens/PF-26/shape.md): one
// person's data as one export, over the routes, on a scratch database with PF-12's walls, PF-4's guard, fake jobs and files
// on a fake clock. Each line a pass and a fail: who may (the key, can see the person: a lead, view.all, the case scope;
// none of those → 404); one person record (merged records in, a family member never, a merged-away record 404); the
// reason; 503 until every required module registered; the job (READY, or FAILED naming the module, no file; a write in
// the read-only build fails it); the requester-only download (others 404, expired 410); expiry deletes the file unless a
// legal hold covers the person; the audit lines (who, the person, no content, no reason text); the walls; the front
// office's person exporter keeps the exporter rules (exporterCases). No model call (US$0).
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/check_pf26_person_export.ts
import "reflect-metadata";
import { Module } from "@nestjs/common";
import { APP_GUARD, NestFactory } from "@nestjs/core";
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { FakeClock } from "../ports/clock.ts";
import { exporterCases } from "../ports/contracts/person-export-port.contract.ts";
import { fakeFiles } from "../ports/files.ts";
import { fakeJobs } from "../ports/jobs.ts";
import type { PersonExporter } from "../ports/person-export.ts";

const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations");
const BIN = ["/opt/homebrew/opt/postgresql@18/bin", "/usr/lib/postgresql/18/bin"].find((b) => existsSync(join(b, "psql"))) ?? "";
const PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_pf26_${process.pid}`;
const urlOf = (db: string, user = "xr_studio") => `postgresql://${user}@127.0.0.1:54329/${db}`;
const sql = (q: string, user = "xr_studio") => execFileSync(join(BIN, "psql"), [urlOf(DB, user), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const refused = (q: string, like: RegExp, user = "xr_studio") => { try { sql(q, user); return false; } catch (e) { return like.test(String((e as { stderr?: unknown }).stderr ?? e)); } };

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { c ? pass++ : fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 700)}` : ""}`); };

execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", DB]); execFileSync(join(BIN, "createdb"), [...PG, DB]);
for (const d of readdirSync(MIG).filter((x) => /^\d{14}_/.test(x)).sort()) execFileSync(join(BIN, "psql"), [urlOf(DB), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-f", join(MIG, d, "migration.sql")], { stdio: ["ignore", "ignore", "pipe"] });
process.env.DATABASE_URL = urlOf(DB);
for (const k of ["PLATFORM_IDENTITY", "PLATFORM_ENVIRONMENT", "PLATFORM_SAMPLE_SEED", "PLATFORM_LOCAL_SECRET"]) delete process.env[k];
process.env.PLATFORM_ENVIRONMENT = "local";

const { ConfigReadGuard, Db } = await import("../api/src/core.ts");
const { seedSampleFirms } = await import("../api/src/platform/seed-sample-firms.ts");
const { PlatformClock } = await import("../api/src/platform/identity/port.ts");
const { LocalIdentity } = await import("../api/src/platform/identity/local.ts");
const { IDENTITY_PORT, PlatformIdentity } = await import("../api/src/platform/identity/service.ts");
const { PlatformGuard } = await import("../api/src/platform/identity/guard.ts");
const { PlatformIdentityController } = await import("../api/src/platform/identity/routes.ts");
const { auditEvent } = await import("../api/src/platform/audit/audit-event.ts");
const { withFirm } = await import("../api/src/platform/firm-scope.ts");
const { PgLegalHolds } = await import("../api/src/platform/register/holds/adapter.ts");
const { PersonExportRegistry } = await import("../api/src/platform/person-export/registry.ts");
const { PersonExportController } = await import("../api/src/platform/person-export/routes.ts");
const { PersonExports, canSee, lineageOf, LINEAGE_MAX, PERSON_EXPORT_KEY, exportFileName } = await import("../api/src/platform/person-export/service.ts");
const { personRecordExporter } = await import("../api/src/front-office/person-export/person.ts");
const { salesExporter } = await import("../api/src/front-office/person-export/sales.ts");
const { messagesExporter } = await import("../api/src/platform/person-export/messages.ts");
const feature = (await import("../api/src/features/platform-person-export.ts")).default;
const foFeature = (await import("../api/src/features/front-office-person-export.ts")).default;

const fc = new FakeClock("2026-11-25T05:00:00Z"), jobs = fakeJobs(fc), files = fakeFiles();
const clock = new (class extends PlatformClock { override now() { return fc.now().getTime(); } })();
const local = new LocalIdentity("pf26-check-signing-key-0123456789abcdef", () => clock.now());
type Res = { status: number; body: any; bytes?: Uint8Array; headers?: Headers };
let app: { close(): Promise<void> } | null = null;
try {
  await seedSampleFirms(new (await import("@prisma/client")).PrismaClient({ adapter: new (await import("@prisma/adapter-pg")).PrismaPg({ connectionString: urlOf(DB) }) }));
  const FIRM_A = sql(`select id from platform_firm where key = 'sample-firm'`), FIRM_B = sql(`select id from platform_firm where key = 'sample-solo'`);
  const staff = (actor: string) => sql(`select id from platform_staff where actor_id = '${actor}'`);
  const [R, O, T] = ["user-R", "user-O", "user-T"].map(staff);   // R Owner + Case Manager, O Case Officer (no key), T Case Manager
  for (const f of [FIRM_A, FIRM_B]) sql(`insert into fo_sales_setup (firm_id) values ('${f}') on conflict do nothing`);
  const person = (firm: string, given: string) => sql(`insert into fo_person (firm_id, given_names, family_name, language, created_by, updated_at) values ('${firm}', '${given}', 'Sample', 'fr', 'seed:pf26', now()) returning id`).split("\n")[0];
  const lead = (firm: string, p: string, owner: string | null) => sql(`insert into fo_lead (firm_id, person_id, door, source, owner_staff_id, created_by, updated_at) values ('${firm}', '${p}', 'MANUAL', 'Sample', ${owner ? `'${owner}'` : "null"}, 'seed:pf26', now()) returning id`).split("\n")[0];
  const CLIENT_B = person(FIRM_A, "ClientB"), MERGED = person(FIRM_A, "ClientBOld"), FAMILY = person(FIRM_A, "FamilyMember"), NO_LEAD = person(FIRM_A, "NoLead"), OTHER = person(FIRM_B, "OtherFirm");
  sql(`update fo_person set merged_into_id = '${CLIENT_B}', merged_at = now() where id = '${MERGED}'`);
  lead(FIRM_A, CLIENT_B, R); lead(FIRM_A, FAMILY, R);
  const setEveryone = (on: boolean) => sql(`insert into platform_firm_setting (firm_id, key, value, changed_by) values ('${FIRM_A}', 'platform.everyone_sees_all', '${on}', 'seed:pf26') on conflict (firm_id, key) do update set value = excluded.value`);

  // The registry: the front office's real person exporter, and stand-ins for the case side and client money (part 4 makes
  // them real) that mark what they were asked; `failing` makes the money stand-in throw, `writing` makes it write.
  const flags = { failing: false, writing: false, asked: [] as string[] };
  const caseSide: PersonExporter<never> = { module: "case-side", declares: ["cases"], async sections(_tx, s) { flags.asked.push(s.records.join("+")); const mid = inject.midBuild; inject.midBuild = null; mid?.(); return [{ name: "cases", title: "Cases", items: [] }]; } };
  const money: PersonExporter<any> = { module: "client-money", declares: ["invoices"], async sections(tx, s) {
    if (flags.failing) throw new Error(`invoice of ${s.personId} unreadable`);
    if (flags.writing) await tx.$executeRawUnsafe(`update fo_person set language = 'en' where id = '${s.personId}'`);
    return [{ name: "invoices", title: "Invoices", items: [{ number: "INV-1", deleted: true }] }]; } };
  let theDb: never;
  const holds = { on: false, real: new PgLegalHolds(), isHeld(tx: never, f: string, q: never) { return this.on ? Promise.resolve({ held: true as const, holds: [] }) : this.real.isHeld(tx, f, q); } };
  const registry = new PersonExportRegistry();
  // Failures injected once (review M3, break M1/M3, review m3): the "ready" line, a file delete, the queueing.
  const inject = { readyLine: false, deleteOnce: false, enqueueOnce: false, scheduleOnce: false, midBuild: null as null | (() => void) }, puts: string[] = [], schedules: { key: string; queued: boolean }[] = [];
  const wAudit = { record: (tx: never, e: { action: string }) => { if (inject.readyLine && e.action === "platform.person_export.ready") { inject.readyLine = false; throw new Error("audit down"); } return (auditEvent as any).record(tx, e); } };
  const wFiles = { ...files, put: async (f: string, k: string, b: Uint8Array, t: string) => { puts.push(k); return files.put(f, k, b, t); }, get: files.get.bind(files), exists: files.exists.bind(files),
    delete: async (f: string, k: string) => { if (inject.deleteOnce) { inject.deleteOnce = false; throw new Error("store down"); } return files.delete(f, k); } } as typeof files;
  const wJobs = { ...jobs, enqueue: async (...a: Parameters<typeof jobs.enqueue>) => { if (inject.enqueueOnce) { inject.enqueueOnce = false; throw new Error("queue down"); } return jobs.enqueue(...a); },
    schedule: async (...a: Parameters<typeof jobs.schedule>) => { if (inject.scheduleOnce) { inject.scheduleOnce = false; throw new Error("queue down"); } const r = await jobs.schedule(...a); schedules.push({ key: a[3].key, queued: r.queued }); return r; }, handle: jobs.handle.bind(jobs), recurring: jobs.recurring.bind(jobs) } as typeof jobs;
  const providers = [Db, { provide: APP_GUARD, useClass: ConfigReadGuard }, { provide: PlatformClock, useValue: clock }, { provide: IDENTITY_PORT, useValue: local }, PlatformIdentity, PlatformGuard,
    { provide: APP_GUARD, useExisting: PlatformGuard },
    { provide: PersonExports, useFactory: (db: never) => { theDb = db; return new PersonExports({ db, port: registry, files: wFiles, jobs: wJobs, audit: wAudit as never, holds: holds as never, now: () => fc.now() }); }, inject: [Db] }];
  @Module({ controllers: [PlatformIdentityController, PersonExportController] as never[], providers: providers as never[] }) class TestApp {}
  const nest = await NestFactory.create(TestApp, { logger: false }); await nest.listen(0, "127.0.0.1"); app = nest;
  const svc = nest.get(PersonExports); await svc.register(wJobs);
  const base = `http://127.0.0.1:${(nest.getHttpServer().address() as { port: number }).port}`;
  const call = async (method: string, path: string, token?: string, body?: unknown): Promise<Res> => {
    const r = await fetch(`${base}${path}`, { method, headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
    const buf = new Uint8Array(await r.arrayBuffer()), text = new TextDecoder().decode(buf); let parsed: any = text; try { parsed = JSON.parse(text); } catch { /* bytes */ }
    return { status: r.status, body: parsed, bytes: buf, headers: r.headers };
  };
  const signIn = async (actorId: string, firmKey = "sample-firm") => { const r = await call("POST", "/api/platform/session/local", undefined, { firmKey, actorId, secondStep: true }); if (r.status !== 200) throw new Error(JSON.stringify(r.body)); return r.body.token as string; };
  let [tR, tO, tT, tS] = [await signIn("user-R"), await signIn("user-O"), await signIn("user-T"), await signIn("user-S", "sample-solo")];
  const P = (id: string) => `/api/front-office/people/${id}/exports`;
  const ask = (t: string, id: string, reason: unknown = "Client B asked for a copy of their data (Sample)") => call("POST", P(id), t, { reason });
  const rows = () => Number(sql(`select count(*) from platform_person_export`));
  const lines = (action: string) => sql(`select coalesce(json_agg(json_build_object('actor', actor, 'detail', detail, 'summary', summary) order by at), '[]') from audit_event where action = '${action}'`);

  const onlyMessages = new PersonExportRegistry();
  ((feature.providers?.[2] as any)?.useFactory)?.(onlyMessages);
  ok("setup: the feature files register the registry, the controller and the service; the front office registers its person exporter; the platform registers its messages exporter (part 3b-1)",
    feature.controllers?.[0] === PersonExportController && feature.providers?.length === 3 && foFeature.providers?.length === 1
    && onlyMessages.exporters().map((e) => e.module).join() === "platform.messages", onlyMessages.exporters().map((e) => e.module));

  // ------------------------------------------------------------------- switched off until whole (review m7)
  registry.register(personRecordExporter);
  const early = await ask(tT, CLIENT_B), earlyAllowed = await call("GET", `${P(CLIENT_B)}/allowed`, tT);
  ok("PF-26 fail (shape, review m7): with the case side and client money not registered, a request answers 503 NOT_AVAILABLE_YET and the action is not offered; no row made",
    early.status === 503 && early.body.code === "NOT_AVAILABLE_YET" && earlyAllowed.status === 503 && rows() === 0, [early.body, earlyAllowed.body]);
  const stub = (module: string): PersonExporter<never> => ({ module, declares: ["items"], sections: async () => [{ name: "items", title: module, items: [] }] });
  registry.register(salesExporter as never); registry.register(stub("front-office.services") as never); registry.register(messagesExporter as never);
  registry.register(stub("case-side.extra") as never);   // a wildcard look-alike opens nothing
  const notYet = await ask(tT, CLIENT_B);
  ok("PF-26 fail (review round 2): every module but case-side and client-money registered (and a case-side.extra look-alike) → still 503", notYet.status === 503 && rows() === 0, notYet.body);
  registry.register(caseSide as never); registry.register(money as never);

  // ------------------------------------------------------------------- who may (rules 1, 2)
  const first = await ask(tT, CLIENT_B), allowed = await call("GET", `${P(CLIENT_B)}/allowed`, tT);
  const again = await ask(tT, CLIENT_B, "Pressed twice (Sample)");
  ok("PF-26 pass (AG-2-93 rules 1, 2): a Case Manager who sees the person (everyone sees all) asks: 201 QUEUED with the reason; the action is offered",
    first.status === 201 && first.body.state === "QUEUED" && /asked for a copy/.test(first.body.reason) && allowed.status === 200 && again.body.id === first.body.id && rows() === 1, [first.body, allowed.body]);
  const noKey = await Promise.all([ask(tO, CLIENT_B), call("GET", `${P(CLIENT_B)}/allowed`, tO), call("GET", P(CLIENT_B), tO), ask("", CLIENT_B)]);
  ok("PF-26 fail (AG-2-93 rule 1): a Case Officer (no agent/data-export:request) asking, asking whether it is offered, or listing → 403; no session → 401; no row made",
    noKey.map((r) => r.status).join() === "403,403,403,401" && rows() === 1, noKey.map((r) => [r.status, r.body.code]));
  setEveryone(false);
  const ownNot = await Promise.all([ask(tT, CLIENT_B), ask(tT, NO_LEAD), call("GET", `${P(CLIENT_B)}/allowed`, tT)]), ownYes = await ask(tR, CLIENT_B);
  ok("PF-26 pass/fail (AG-2-93 rule 2, AG02-D12): with everyone-sees-all off, the Case Manager who owns none of Client B's leads → 404 (as reading it would), a person with no lead, prospect or client file → 404; the lead's owner asks → 201",
    ownNot.every((r) => r.status === 404 && r.body.code === "NOT_FOUND") && ownYes.status === 201 && rows() === 2, [ownNot.map((r) => r.status), ownYes.status]);
  setEveryone(true);
  const noLeadAll = await ask(tT, NO_LEAD);
  ok("PF-26 pass (AG02-D12): a person with no lead, prospect or client file is exported by a holder of view.all with everyone-sees-all on", noLeadAll.status === 201, noLeadAll.body);
  // The case scope (CS-S1's rule): a viewer with view.own only sees a person whose case they own the file of.
  const ownCtx = (staffId: string) => ({ staffId, firmId: FIRM_A, firmKey: "sample-firm", roles: [], keys: [PERSON_EXPORT_KEY, "agent/prospect:view.own", "agent/case:view.own"], duties: [], authTime: 0, via: "local" as const });
  const W = sql(`select id from workspace limit 1`) || sql(`insert into workspace (id, name) values (gen_random_uuid(), 'pf26') returning id`).split("\n")[0];
  const CC = sql(`set session_replication_role = replica; insert into case_client (id, workspace_id, firm_key, firm_id, client_number, display_name, display_kind, fo_person_id, file_owner, created_by) values (gen_random_uuid(), '${W}', 'sample-firm', '${FIRM_A}', 9001, 'NoLead Sample', 'PERSON', '${NO_LEAD}', '${T}', 'seed:pf26') returning id`).split("\n").filter(Boolean).pop()!;
  sql(`set session_replication_role = replica; insert into runtime_case (id, workspace_id, combination_id, client_actor_id, created_by, case_number, firm_key, firm_id, client_id) values (gen_random_uuid(), '${W}', gen_random_uuid(), 'user-P', 'user-O', 'C-2026-09001', 'sample-firm', '${FIRM_A}', '${CC}')`);
  const db = nest.get(Db) as never as import("@prisma/client").PrismaClient;
  const seesCase = await withFirm(FIRM_A, () => canSee(db, ownCtx(T), [NO_LEAD])), notCase = await withFirm(FIRM_A, () => canSee(db, ownCtx(O), [NO_LEAD]));
  ok("PF-26 pass/fail (AG-2-93 rule 2, AG-7-88): with view.own only, the file owner of the person's case sees the person; another staff member does not", seesCase === true && notCase === false, { seesCase, notCase });

  // ------------------------------------------------------------------- one person record (rule 3, SA-11-40)
  const lin = await withFirm(FIRM_A, () => lineageOf(db, FIRM_A, CLIENT_B)), gone = await ask(tT, MERGED), otherFirm = await ask(tT, OTHER), crossFirm = await ask(tS, CLIENT_B);
  ok("PF-26 pass/fail (AG-2-93 rule 3): Client B's records are Client B then the record merged into it; the merged-away record, another firm's person, and another firm's staff asking for Client B → 404",
    lin?.join() === [CLIENT_B, MERGED].join() && [gone, otherFirm, crossFirm].every((r) => r.status === 404), [lin, gone.status, otherFirm.status, crossFirm.status]);

  // ------------------------------------------------------------------- the reason ("who and why")
  const bad = await Promise.all([ask(tT, CLIENT_B, ""), ask(tT, CLIENT_B, "   "), ask(tT, CLIENT_B, "x".repeat(301)), ask(tT, CLIENT_B, "a‮b"), call("POST", P(CLIENT_B), tT, {}), call("POST", P(CLIENT_B), tT, { reason: "ok", extra: 1 })]);
  ok("PF-26 fail (shape question (a)): an empty, blank, 301-character, direction-mark or missing reason, or an extra field → 422 naming reason; no row made",
    bad.every((r) => r.status === 422) && bad.slice(0, 5).every((r) => typeof r.body.fields?.reason === "string") && rows() === 3, bad.map((r) => [r.status, r.body]));
  const odd = await Promise.all(["Client asked by email\nfor a copy", "tab\there", "\u200b\u200b", "ok\u061cok", "ok\u2060ok", "ok\u{E0041}ok", "ok\u2028ok", "ok\ufeffok", "ok\ud800ok", "...!!!"].map((r) => ask(tT, CLIENT_B, r)));
  ok("PF-26 fail (review M1, break m1): a reason with a line break or tab, only zero-width characters, U+061C, a word joiner, a tag character, a line separator, a byte-order mark, a lone surrogate, or no letter or digit → 422 naming reason, never 500; no row made",
    odd.every((r) => r.status === 422 && typeof r.body.fields?.reason === "string") && rows() === 3, odd.map((r) => [r.status, r.body.fields]));
  const scripts = ["طلب العميل نسخة", "ग्राहक ने प्रति मांगी", "客户要求复制数据", "Ο πελάτης ζήτησε αντίγραφο", "مشتری می\u200cخواهد نسخه"];
  const nonLatin: Res[] = []; for (const r of scripts) { nonLatin.push(await ask(tR, NO_LEAD, r)); await jobs.runDue(); }
  ok("PF-26 pass (review R2-M1, break R2-M2, R2-m1): a reason written in Arabic, Hindi, Chinese, Greek, or Persian with a zero-width non-joiner is accepted by the app and the table (on this cluster's C locale)",
    nonLatin.every((r) => r.status === 201), nonLatin.map((r) => [r.status, r.body.code]));
  ok("PF-26 fail (database, review M1): the table refuses the same reasons (a line break, U+061C, a zero-width-only reason, no letter or digit)",
    [`E'a\\nb'`, `E'ok\\u061cok'`, `E'\\u200b'`, `'...!!!'`].every((lit) => refused(`insert into platform_person_export (id, firm_id, person_id, requested_by, reason) values (gen_random_uuid(), '${FIRM_A}', '${CLIENT_B}', '${T}', ${lit})`, /platform_person_export_facts/)));
  ok("PF-26 fail (database): a reason over 300 characters or a control character is refused by the table's check too",
    refused(`insert into platform_person_export (id, firm_id, person_id, requested_by, reason) values (gen_random_uuid(), '${FIRM_A}', '${CLIENT_B}', '${T}', repeat('x', 301))`, /platform_person_export_facts/)
    && refused(`insert into platform_person_export (id, firm_id, person_id, requested_by, reason) values (gen_random_uuid(), '${FIRM_A}', '${CLIENT_B}', '${T}', E'a\\x01b')`, /platform_person_export_facts/));

  // ------------------------------------------------------------------- the job and the package (rules 5, 8, 10, 11)
  await jobs.runDue();
  const done = await call("GET", `${P(CLIENT_B)}/${first.body.id}`, tT);
  // The file name's day is the firm's (review round 9, Important 1): a zone whose day always differs from the UTC day of
  // this row (UTC+14 from 10:00 UTC, else UTC-11), set for the download, so the old UTC slice cannot pass. Unset after.
  const madeAt = new Date(done.body.createdAt), ZONE = madeAt.getUTCHours() >= 10 ? "Pacific/Kiritimati" : "Pacific/Pago_Pago";
  sql(`insert into platform_firm_setting (firm_id, key, value, changed_by) values ('${FIRM_A}', 'platform.time_zone', '"${ZONE}"', 'seed:pf26') on conflict (firm_id, key) do update set value = excluded.value`);
  const got = await call("GET", `${P(CLIENT_B)}/${first.body.id}/download`, tT);
  sql(`delete from platform_firm_setting where firm_id = '${FIRM_A}' and key = 'platform.time_zone'`);
  const pkg = got.status === 200 ? JSON.parse(new TextDecoder().decode(got.bytes)) : null;
  const persons = pkg?.modules.find((m: any) => m.module === "front-office.person")?.sections[0].items ?? [];
  ok("PF-26 pass (AG-2-93 rules 3, 5, 8, 10, 11; SA-11-40): the job makes it READY; the requester downloads one JSON file holding every module, Client B and the merged record, unmasked, the person's language, the deleted invoice marked, no family member",
    done.body.state === "READY" && got.status === 200 && /application\/json/.test(got.headers?.get("content-type") ?? "") && got.headers?.get("x-export-sha256") === done.body.sha256 && got.headers?.get("cache-control") === "no-store"
      && pkg.modules.map((m: any) => m.module).join() === "front-office.person,front-office.sales,front-office.services,platform.messages,case-side.extra,case-side,client-money" && persons.map((p: any) => p.recordId).join() === [CLIENT_B, MERGED].join()
      && pkg.masked === false && pkg.language === "fr" && pkg.modules[6].sections[0].items[0].deleted === true && !JSON.stringify(pkg).includes("FamilyMember") && flags.asked[0] === [CLIENT_B, MERGED].join("+"), { done: done.body, pkg });
  const others = await Promise.all([call("GET", `${P(CLIENT_B)}/${first.body.id}/download`, tR), call("GET", `${P(CLIENT_B)}/${first.body.id}`, tR), call("GET", `${P(CLIENT_B)}/${first.body.id}/download`, tS), call("GET", `${P(NO_LEAD)}/${first.body.id}/download`, tT)]);
  const list = await call("GET", P(CLIENT_B), tR);
  // The file's date is the firm's day in its own zone, never the UTC day (LR-138's utc-day-check, fast on #3733): an export
  // made at 03:00 UTC on 1 Dec is still 30 Nov in Toronto.
  ok("PF-26 pass/fail (file name): the download's file name carries the firm's local date (03:00 UTC 1 Dec is 2026-11-30 in America/Toronto, 2026-12-01 in Asia/Kolkata), and the route sends the firm's day (a zone whose day differs from the UTC day)",
    exportFileName("America/Toronto", new Date("2026-12-01T03:00:00Z")) === "person-data-2026-11-30.json" && exportFileName("Asia/Kolkata", new Date("2026-12-01T03:00:00Z")) === "person-data-2026-12-01.json"
      && got.headers?.get("content-disposition") === `attachment; filename="${exportFileName(ZONE, madeAt)}"` && exportFileName(ZONE, madeAt) !== `person-data-${madeAt.toISOString().slice(0, 10)}.json`, { name: got.headers?.get("content-disposition"), zone: ZONE, madeAt });
  ok("PF-26 fail (AG-2-93 §10: only the requester downloads): the Owner (another staff member), another firm's staff, and the requester through another person's path → 404; the Owner's list shows only the Owner's own export",
    others.every((r) => r.status === 404) && list.status === 200 && list.body.items.every((i: any) => i.id !== first.body.id), [others.map((r) => r.status), list.body]);
  flags.failing = true; const f1 = await ask(tT, CLIENT_B); await jobs.runDue(); flags.failing = false;
  flags.writing = true; const f2 = await ask(tT, CLIENT_B); await jobs.runDue(); flags.writing = false;
  const [v1, v2] = [await call("GET", `${P(CLIENT_B)}/${f1.body.id}`, tT), await call("GET", `${P(CLIENT_B)}/${f2.body.id}`, tT)], dl1 = await call("GET", `${P(CLIENT_B)}/${f1.body.id}/download`, tT);
  const failedLines = lines("platform.person_export.failed");
  ok("PF-26 fail (AG-2-93 Failure state; shape m9 read-only): a module that throws, and a module that writes inside the build, each end FAILED naming the module, no file stored; the download answers 409 \"Export failed\"; the failure line holds no message",
    v1.body.state === "FAILED" && v2.body.state === "FAILED" && sql(`select failed_module from platform_person_export where id = '${f1.body.id}'`) === "client-money" && sql(`select file_key is null from platform_person_export where id in ('${f1.body.id}', '${f2.body.id}') group by 1`) === "t"
      && sql(`select language from fo_person where id = '${CLIENT_B}'`) === "fr" && dl1.status === 409 && dl1.body.title === "Export failed" && !failedLines.includes("unreadable"), [v1.body, v2.body, dl1.body]);

  // ------------------------------------------------------------------- the audit lines (rule 7)
  const asked = JSON.parse(lines("platform.person_export.requested")), ready = JSON.parse(lines("platform.person_export.ready")), dl = JSON.parse(lines("platform.person_export.downloaded"));
  ok("PF-26 pass (AG-2-93 rule 7): the request, the ready file and the download each write a line naming who (staff:<id> or the job), the person's id and, for the file, its hash; none holds the reason text, a name or the package's content",
    asked[0]?.actor === `staff:${T}` && asked[0].detail.personId === CLIENT_B && ready[0]?.detail.sha256 === done.body.sha256 && dl[0]?.actor === `staff:${T}` && dl[0].detail.sha256 === done.body.sha256
      && ![asked, ready, dl].some((l) => /asked for a copy|ClientB|Sample"|INV-1/.test(JSON.stringify(l))), { asked, ready, dl });

  // ------------------------------------------------------------------- a build whose result is not recorded (review M3, break M1)
  inject.readyLine = true; const orphan = await ask(tT, FAMILY), putsBefore = puts.length; await jobs.runDue();
  const firstAttempt = puts[putsBefore];
  const stillQueued = sql(`select state from platform_person_export where id = '${orphan.body.id}'`);
  await withFirm(FIRM_A, () => svc.build(orphan.body.id, FIRM_A));   // the runner's retry
  const retryKey = sql(`select file_key from platform_person_export where id = '${orphan.body.id}'`);
  ok("PF-26 fail/pass (review M3, break M1): when the ready line fails, the row stays QUEUED and that attempt's file is deleted, never left; the retry stores its own file and ends READY",
    orphan.status === 201 && stillQueued === "QUEUED" && !!firstAttempt && !(await files.exists(FIRM_A, firstAttempt)) && retryKey !== firstAttempt && (await files.exists(FIRM_A, retryKey))
      && sql(`select state from platform_person_export where id = '${orphan.body.id}'`) === "READY", { firstAttempt, retryKey, stillQueued });

  // ------------------------------------------------------------------- queueing fails (review m3); a double click (review m4)
  inject.enqueueOnce = true; const nq = await ask(tT, NO_LEAD);
  ok("PF-26 fail (review m3): when the build cannot be queued, the request answers 503 \"Export failed\" and its row is FAILED \"(queue)\", never QUEUED forever",
    nq.status === 503 && sql(`select count(*) from platform_person_export where state = 'QUEUED'`) === "0" && sql(`select count(*) from platform_person_export where failed_module = '(queue)'`) === "1", nq.body);
  const d1 = await ask(tT, NO_LEAD), d2 = await ask(tT, NO_LEAD, "A second click (Sample)"); await jobs.runDue();
  ok("PF-26 pass (review m4): a second request while the first is still being prepared answers the same export (one row, one file)", d1.body.id === d2.body.id && sql(`select count(*) from platform_person_export where id = '${d1.body.id}'`) === "1", [d1.body, d2.body]);

  // ------------------------------------------------------------------- a client file with no case (review m1); a long lineage (review m2)
  const FILE_ONLY = person(FIRM_A, "FileOnly");
  sql(`set session_replication_role = replica; insert into case_client (id, workspace_id, firm_key, firm_id, client_number, display_name, display_kind, fo_person_id, file_owner, created_by) values (gen_random_uuid(), '${W}', 'sample-firm', '${FIRM_A}', 9002, 'FileOnly Sample', 'PERSON', '${FILE_ONLY}', '${T}', 'seed:pf26')`);
  const fileOwner = await withFirm(FIRM_A, () => canSee(db, ownCtx(T), [FILE_ONLY])), notOwner = await withFirm(FIRM_A, () => canSee(db, ownCtx(O), [FILE_ONLY]));
  ok("PF-26 pass/fail (review m1; AG-2-93 rule 2, AG-7-88): with view.own only, the owner of the person's client file with no case sees the person; another staff member does not", fileOwner === true && notOwner === false, { fileOwner, notOwner });
  const LONG = person(FIRM_A, "LongChain");
  sql(`do $$ declare prev uuid := '${LONG}'; nid uuid; begin for i in 1..${LINEAGE_MAX} loop insert into fo_person (firm_id, given_names, family_name, created_by, updated_at, merged_into_id, merged_at) values ('${FIRM_A}', 'Old', 'Sample', 'seed:pf26', now(), prev, now()) returning id into nid; prev := nid; end loop; end $$`);
  const long = await ask(tT, LONG);
  ok(`PF-26 fail (review m2): a person with more than ${LINEAGE_MAX} merged records answers 409 LINEAGE_TOO_LONG, never a shortened package`, long.status === 409 && long.body.code === "LINEAGE_TOO_LONG", long.body);

  // ------------------------------------------------------------------- a build that never finished (break R2-M1)
  const deadId = sql(`insert into platform_person_export (id, firm_id, person_id, requested_by, reason, created_at) values (gen_random_uuid(), '${FIRM_A}', '${FILE_ONLY}', '${R}', 'Lost build (Sample)', '${new Date(fc.now().getTime() - 3_600_000).toISOString()}') returning id`).split("\n")[0];
  const fresh = await ask(tR, FILE_ONLY, "Asked again (Sample)"); await jobs.runDue();
  ok("PF-26 fail/pass (break R2-M1): a request QUEUED for over 30 minutes is closed FAILED \"(stale)\" with its line, and a new request starts a new export that becomes READY",
    fresh.status === 201 && fresh.body.id !== deadId && sql(`select state || ':' || failed_module from platform_person_export where id = '${deadId}'`) === "FAILED:(stale)"
      && sql(`select state from platform_person_export where id = '${fresh.body.id}'`) === "READY" && sql(`select count(*) from audit_event where action = 'platform.person_export.failed' and entity_key = '${deadId}'`) === "1", fresh.body);
  // An early expiry run, and a schedule lost after READY (break R2-M3; review R2-m1, R2-m2).
  await withFirm(FIRM_A, () => svc.expire(fresh.body.id, FIRM_A));
  const earlyRun = schedules[schedules.length - 1];
  inject.scheduleOnce = true; const lost = await ask(tR, CLIENT_B, "Schedule lost (Sample)"); await jobs.runDue();
  const lostKeyBefore = schedules.filter((x) => x.key.startsWith(`person-export:${lost.body.id}:expire`)).length;
  await withFirm(FIRM_A, () => svc.build(lost.body.id, FIRM_A));   // the runner's retry of the failed build job
  const lostAfter = schedules.filter((x) => x.key.startsWith(`person-export:${lost.body.id}:expire`));
  ok("PF-26 pass (break R2-M3; review R2-m1, R2-m2): an early expiry run queues its own check for the expiry time; when the schedule fails after READY, the build's retry queues it",
    earlyRun?.queued === true && earlyRun.key.startsWith(`person-export:${fresh.body.id}:expire:`) && earlyRun.key.split(":").length > 4
      && sql(`select state from platform_person_export where id = '${lost.body.id}'`) === "READY" && lostKeyBefore === 0 && lostAfter.length === 1 && lostAfter[0].queued, { earlyRun, lostAfter });

  // ------------------------------------------------------------------- expiry (Sample 7 days) and the legal hold (review M2, break M2, M3)
  holds.on = true;   // before the clock moves: advancing runs the due expiry jobs
  await fc.advance({ days: 7 });
  [tR, tT] = [await signIn("user-R"), await signIn("user-T")];   // a session ends long before 7 days
  const expiredRead = await call("GET", `${P(CLIENT_B)}/${ownYes.body.id}/download`, tR);
  const keptKey = sql(`select file_key from platform_person_export where id = '${ownYes.body.id}'`), firstKey = sql(`select file_key from platform_person_export where id = '${first.body.id}'`);
  ok("PF-26 pass/fail (shape; SA-11 BR-7): after 7 days the download answers 410 \"This download has expired\"; while a hold covers the person the files are kept (READY, one \"kept\" line each, checked again daily)",
    expiredRead.status === 410 && expiredRead.body.title === "This download has expired" && sql(`select string_agg(distinct state::text, ',') from platform_person_export where id in ('${ownYes.body.id}', '${first.body.id}')`) === "READY"
      && (await files.exists(FIRM_A, keptKey)) && (await files.exists(FIRM_A, firstKey)) && sql(`select count(*) from audit_event where action = 'platform.person_export.kept' and entity_key = '${first.body.id}'`) === "1", [expiredRead.body, keptKey]);
  await fc.advance({ days: 1, minutes: 1 });   // still held: checked again, still kept, no second line
  const stillKept = sql(`select count(*) from audit_event where action = 'platform.person_export.kept' and entity_key = '${first.body.id}'`) === "1" && (await files.exists(FIRM_A, firstKey));
  holds.on = false; await fc.advance({ days: 1, minutes: 1 });   // the hold released: the next daily check deletes
  ok("PF-26 pass (review M2, break M2): once the hold is released, the next daily check marks them EXPIRED and deletes the files",
    stillKept && sql(`select string_agg(distinct state::text, ',') from platform_person_export where id in ('${ownYes.body.id}', '${first.body.id}')`) === "EXPIRED" && !(await files.exists(FIRM_A, keptKey)) && !(await files.exists(FIRM_A, firstKey)));
  [tR, tT] = [await signIn("user-R"), await signIn("user-T")];
  const n2 = await call("POST", P(NO_LEAD), tT, { reason: "Second copy (Sample)" }); await jobs.runDue();
  inject.deleteOnce = true; await fc.advance({ days: 7, minutes: 1 });
  const k2 = sql(`select file_key from platform_person_export where id = '${n2.body.id}'`), afterFailedDelete = await files.exists(FIRM_A, k2);
  await withFirm(FIRM_A, () => svc.expire(n2.body.id, FIRM_A));   // the runner's retry
  [tR, tT] = [await signIn("user-R"), await signIn("user-T")];
  ok("PF-26 fail/pass (break M3): a delete that fails leaves the row EXPIRED with its file; the job's retry deletes the file",
    n2.status === 201 && sql(`select state from platform_person_export where id = '${n2.body.id}'`) === "EXPIRED" && afterFailedDelete && !(await files.exists(FIRM_A, k2)), k2);

  // #3733 round 6 F3: an erasure (or any change to the person's identity) committed while the build reads must not leave a
  // READY copy of the old words. The build's snapshot cannot see it; the finish step locks the records and compares.
  const nameBefore = sql(`select family_name from fo_person where id = '${CLIENT_B}'`);
  inject.midBuild = () => sql(`update fo_person set family_name = 'Erased person 1' where id = '${CLIENT_B}'`);
  const mid = await ask(tT, CLIENT_B, "Mid-build change (Sample)"); const putsMid = puts.length; await jobs.runDue();
  const midRow = sql(`select state || '|' || coalesce(failed_module, '') || '|' || coalesce(file_key, '') from platform_person_export where id = '${mid.body.id}'`);
  const midFile = puts.length > putsMid ? await files.exists(FIRM_A, puts[puts.length - 1]) : null;
  sql(`update fo_person set family_name = '${nameBefore}' where id = '${CLIENT_B}'`);
  ok("PF-26 fail (#3733 round 6 F3): the person's identity changed (an erasure) while the build read → FAILED \"(changed)\", no READY row, and the attempt's file deleted",
    mid.status === 201 && midRow === "FAILED|(changed)|" && midFile === false, { midRow, midFile, puts: puts.length - putsMid });

  // ------------------------------------------------------------------- the table's rules and walls
  const id1 = first.body.id;
  ok("PF-26 fail (database): who, for whom and why never change; EXPIRED never goes back; a request is never deleted; a READY row needs its file facts",
    refused(`update platform_person_export set reason = 'changed' where id = '${id1}'`, /never change/) && refused(`update platform_person_export set state = 'READY' where id = '${id1}'`, /forward only/)
    && refused(`delete from platform_person_export where id = '${id1}'`, /never deleted/) && refused(`truncate platform_person_export`, /never deleted/)
    && refused(`insert into platform_person_export (id, firm_id, person_id, requested_by, reason, state, finished_at) values (gen_random_uuid(), '${FIRM_A}', '${CLIENT_B}', '${T}', 'x', 'READY', now())`, /platform_person_export_facts/));
  const asApp = (firm: string, q: string) => sql(`begin; select set_config('app.firm_id', '${firm}', true); ${q}; commit`, "xr_app").split("\n").filter((l) => /^\d+$/.test(l)).pop();
  ok("PF-12 walls: as the app, firm B sees none of firm A's exports and firm A sees its own", asApp(FIRM_B, `select count(*) from platform_person_export`) === "0" && Number(asApp(FIRM_A, `select count(*) from platform_person_export`)) > 0);

  // ------------------------------------------------------------------- the front office's person exporter keeps the rules
  for (const c of exporterCases(async () => ({
    exporter: personRecordExporter as never,
    run: (firm, fn) => withFirm(firm, () => (db as any).$transaction((tx: never) => fn(tx))) as never,
    async seed() {
      const k = crypto.randomUUID().slice(0, 8), me = person(FIRM_A, `Own${k}`), old = person(FIRM_A, `Merged${k}`), fam = person(FIRM_A, `Family${k}`), there = person(FIRM_B, `Elsewhere${k}`);
      sql(`update fo_person set merged_into_id = '${me}', merged_at = now() where id = '${old}'`); void there;
      return { subject: { firmId: FIRM_A, personId: me, records: [me, old] }, marker: `Own${k}`, deletedMarker: null, mergedMarker: `Merged${k}`, familyMarker: `Family${k}`, otherFirmMarker: `Elsewhere${k}` };
    },
  }))) { try { await c.run(); ok(`PF-26 exporterCases front-office.person: ${c.name}`, true); } catch (e) { ok(`PF-26 exporterCases front-office.person: ${c.name}`, false, String((e as Error).message)); } }

  // ------------------------------------------------------------------- part 3a: the front office's sales sections keep the rules
  // Each table of the section gets one row carrying the marker: the person's own, an earlier record merged into them (its
  // rows written before the merge, as the merge leaves them), a family member's and the same person in firm B.
  // The Sample front office (stages for a prospect), seeded only here, after part 2's checks.
  await (await import("../api/src/front-office/firm-seed.ts")).seedSampleFirmsFrontOffice(new (await import("@prisma/client")).PrismaClient({ adapter: new (await import("@prisma/adapter-pg")).PrismaPg({ connectionString: urlOf(DB) }) }));
  sql(`insert into fo_service (firm_id, label, sort_order, created_by) select '${FIRM_A}', 'Study permit (Sample)', 1, 'seed:pf26' where not exists (select 1 from fo_service where firm_id = '${FIRM_A}')`);
  const salesRows = (firm: string, p: string, m: string, withProspect: boolean) => {
    const l = sql(`insert into fo_lead (firm_id, person_id, door, source, source_detail, state, engaged_at, engaged_by, created_by, updated_at) values ('${firm}', '${p}', 'MANUAL', 'Sample', '${m} lead', 'ENGAGED', now(), 'seed:pf26', 'seed:pf26', now()) returning id`).split("\n")[0];
    sql(`insert into fo_note (firm_id, person_id, lead_id, visibility, text, by_actor) values ('${firm}', '${p}', '${l}', 'INTERNAL', '${m} note', 'seed:pf26')`);
    sql(`insert into fo_call (firm_id, person_id, lead_id, direction, outcome, seconds, started_at, notes, by_actor) values ('${firm}', '${p}', '${l}', 'OUT', 'CONNECTED', 60, now(), '${m} call', 'seed:pf26')`);
    const co = crypto.randomUUID();
    sql(`insert into fo_company (id, firm_id, operating_name, normalised_name, created_by, updated_at) values ('${co}', '${firm}', '${m} company', lower('${m} company'), 'seed:pf26', now())`);
    sql(`insert into fo_company_contact (firm_id, company_id, person_id, role, created_by) values ('${firm}', '${co}', '${p}', 'HR', 'seed:pf26')`);
    sql(`insert into plat_task (firm_id, host_type, host_id, title, created_by) values ('${firm}', 'fo_person', '${p}', '${m} task', 'seed:pf26')`);
    if (withProspect) try {
      // Review round 1, I1: every state the section claims — a closed lead with its reason, and a lost, a won and a
      // company prospect (reached through the person as its contact), each on its own engaged lead; one stage move.
      const st = (pipe: string, kind: string) => `(select id from fo_stage where firm_id = '${firm}' and pipeline = '${pipe}' and kind = '${kind}' order by sort_order limit 1)`;
      const rs = (kind: string) => `(select id from fo_reason where firm_id = '${firm}' and kind = '${kind}' order by sort_order limit 1)`;
      const eng = (what: string) => sql(`insert into fo_lead (firm_id, person_id, door, source, source_detail, state, engaged_at, engaged_by, interested_in_service_id, created_by, updated_at) values ('${firm}', '${p}', 'MANUAL', 'Sample', '${m} ${what}', 'ENGAGED', now(), 'seed:pf26', (select id from fo_service where firm_id = '${firm}' order by sort_order limit 1), 'seed:pf26', now()) returning id`).split("\n")[0];
      sql(`insert into fo_lead (firm_id, person_id, door, source, source_detail, state, close_reason_id, close_reason_kind, closed_at, closed_by, created_by, updated_at) values ('${firm}', '${p}', 'MANUAL', 'Sample', '${m} closed lead', 'CLOSED', ${rs("LEAD_CLOSE")}, 'LEAD_CLOSE', now(), 'seed:pf26', 'seed:pf26', now())`);
      const open = sql(`insert into fo_prospect (firm_id, lead_id, type, stage_id, subject_person_id, primary_contact_person_id, lost_note, currency, created_by, updated_at)
        values ('${firm}', '${l}', 'INDIVIDUAL', ${st("INDIVIDUAL", "ACTIVE")}, '${p}', '${p}', '${m} prospect', 'CAD', 'seed:pf26', now()) returning id`).split("\n")[0];
      sql(`insert into fo_stage_move (firm_id, prospect_id, to_stage_id, cause, by_actor) select firm_id, id, stage_id, 'PERSON', 'seed:pf26' from fo_prospect where id = '${open}'`);
      sql(`insert into fo_prospect (firm_id, lead_id, type, stage_id, subject_person_id, primary_contact_person_id, lost_reason_id, lost_reason_kind, lost_note, currency, created_by, updated_at)
        values ('${firm}', '${eng("lead of a lost prospect")}', 'INDIVIDUAL', ${st("INDIVIDUAL", "LOST")}, '${p}', '${p}', ${rs("PROSPECT_LOST")}, 'PROSPECT_LOST', '${m} lost prospect', 'CAD', 'seed:pf26', now())`);
      sql(`insert into fo_prospect (firm_id, lead_id, type, stage_id, subject_person_id, primary_contact_person_id, won_via, won_at, currency, created_by, updated_at)
        values ('${firm}', '${eng("lead of a won prospect")}', 'INDIVIDUAL', ${st("INDIVIDUAL", "WON")}, '${p}', '${p}', 'SIGNED_OFFLINE', now(), 'CAD', 'seed:pf26', now())`);
      sql(`insert into fo_prospect (firm_id, lead_id, type, stage_id, subject_company_id, primary_contact_person_id, lost_note, currency, created_by, updated_at)
        values ('${firm}', '${eng("lead of a company prospect")}', 'CORPORATE', ${st("CORPORATE", "ACTIVE")}, '${co}', '${p}', '${m} company prospect', 'CAD', 'seed:pf26', now())`);
    } catch (e) { throw new Error(`prospect seed: ${String((e as { stderr?: unknown }).stderr ?? e)}`); }
    return l;
  };
  let salesSeen = "", salesWords = false, salesWordsSeen: any = null;
  for (const c of exporterCases(async () => ({
    exporter: salesExporter as never,
    run: (firm, fn) => withFirm(firm, () => (db as any).$transaction((tx: never) => fn(tx))) as never,
    async seed() {
      const k = crypto.randomUUID().slice(0, 8), me = person(FIRM_A, `P${k}`), old = person(FIRM_A, `Q${k}`), fam = person(FIRM_A, `F${k}`), there = person(FIRM_B, `E${k}`);
      const myLead = salesRows(FIRM_A, me, `Own${k}`, true); salesRows(FIRM_A, old, `Merged${k}`, true); salesRows(FIRM_A, fam, `Family${k}`, true); salesRows(FIRM_B, there, `Elsewhere${k}`, false);
      sql(`update fo_lead set possible_match_person_id = '${fam}' where id = '${myLead}'`);
      sql(`update fo_person set merged_into_id = '${me}', merged_at = now() where id = '${old}'`);
      const out = await withFirm(FIRM_A, () => (db as any).$transaction((tx: never) => salesExporter.sections(tx, { firmId: FIRM_A, personId: me, records: [me, old] })));
      salesSeen = JSON.stringify(out.map((x: any) => [x.name, x.items.length]));
      const sec = (n: string) => out.find((x: any) => x.name === n)?.items ?? [];
      const kinds = sec("prospects").map((x: any) => x.stage?.kind).sort().join();
      salesWordsSeen = { kinds, lost: sec("prospects").find((x: any) => x.stage?.kind === "LOST")?.lostReason, closed: sec("leads").find((x: any) => x.state === "CLOSED")?.closeReason, service: sec("leads").find((x: any) => x.interestedInServiceId)?.interestedInService, move: sec("prospect-moves")[0] };
      salesWords = kinds === "ACTIVE,ACTIVE,ACTIVE,ACTIVE,LOST,LOST,WON,WON" && sec("prospects").every((x: any) => x.stage?.key && x.stage?.label)
        && !!salesWordsSeen.lost?.label && !!salesWordsSeen.closed?.label && !!salesWordsSeen.service?.label && !!salesWordsSeen.move?.toStage?.label;
      return { subject: { firmId: FIRM_A, personId: me, records: [me, old] }, marker: `Own${k}`, deletedMarker: null, mergedMarker: `Merged${k}`, familyMarker: `Family${k}`, otherFirmMarker: `Elsewhere${k}` };
    },
  }))) { try { await c.run(); ok(`PF-26 exporterCases front-office.sales: ${c.name}`, true); } catch (e) { ok(`PF-26 exporterCases front-office.sales: ${c.name}`, false, String((e as Error).message)); } }
  ok("PF-26 pass (part 3a, AG-2-93 rules 3-4): each sales section holds the person's and the merged record's rows (leads 5 each: one closed, four engaged; prospects 4 each: open, lost, won, company; one move each), the possible-match flag on their own lead (1), never the family member's",
    salesSeen === JSON.stringify([["leads", 10], ["prospects", 8], ["prospect-moves", 2], ["calls", 2], ["notes", 2], ["possible-matches", 1], ["company-links", 2], ["tasks", 2]]), salesSeen);
  ok("PF-26 pass (part 3a, review round 1 I2; AG-2-93 rules 4-5): the words travel with the ids — each prospect names its stage (key, label, kind: open, LOST, WON), the lost one its reason, the closed lead its close reason, a lead the service it was interested in, a move its stages",
    salesWords, salesWordsSeen);

  // ------------------------------------------------------------------- part 3b-1: the platform's messages sections keep the rules
  // Each table gets one row carrying the marker (lower case: addresses are): the person's own, an earlier record merged
  // into them, a family member's and the same person in firm B. Plus rows that must never come in: a STAFF-subject outbox
  // row with the person's id, and an email filed to the family member's lead.
  const msgFirm = (firm: string) => {
    sql(`insert into msg_firm (firm_id) values ('${firm}') on conflict do nothing`);
    sql(`insert into msg_consent_wording (id, firm_id, channel, purpose, locale, version, text, text_hash, published_by) select gen_random_uuid(), '${firm}', 'EMAIL', 'MARKETING', 'en', 1, 'You may send me news by email (Sample wording)', encode(sha256(convert_to('You may send me news by email (Sample wording)', 'UTF8')), 'hex'), 'seed:pf26' where not exists (select 1 from msg_consent_wording where firm_id = '${firm}' and channel = 'EMAIL' and purpose = 'MARKETING' and locale = 'en' and version = 1)`);
    sql(`insert into msg_mailbox (id, firm_id, provider, address, connected_by, updated_at) select gen_random_uuid(), '${firm}', 'GOOGLE', 'info@pf26-firm.example', 'seed:pf26', now() where not exists (select 1 from msg_mailbox where firm_id = '${firm}' and address = 'info@pf26-firm.example')`);
    return { wording: sql(`select id from msg_consent_wording where firm_id = '${firm}' and channel = 'EMAIL' and purpose = 'MARKETING' and locale = 'en' and version = 1`), mailbox: sql(`select id from msg_mailbox where firm_id = '${firm}' and address = 'info@pf26-firm.example'`) };
  };
  let seededPhones = 0;
  const msgRows = (firm: string, p: string, m: string) => {
    const { wording, mailbox } = msgFirm(firm), l = lead(firm, p, null), addr = `${m}@client.example`;
    sql(`update fo_person set email = '${addr}' where id = '${p}'`);
    sql(`insert into msg_consent (id, firm_id, subject_kind, subject_id, channel, purpose, wording_id, basis, source, source_ref, recorded_kind, recorded_by, given_at) values (gen_random_uuid(), '${firm}', 'FO_PERSON', '${p}', 'EMAIL', 'MARKETING', '${wording}', 'EXPRESS', 'STAFF_RECORDED', '${m} consent', 'USER', 'seed:pf26', now())`);
    sql(`insert into msg_consent_withdrawal (id, firm_id, subject_kind, subject_id, channel, purpose, via, withdrawn_by, withdrawn_at) values (gen_random_uuid(), '${firm}', 'FO_PERSON', '${p}', 'EMAIL', 'MARKETING', 'STAFF', 'seed:${m}', now())`);
    const out = sql(`insert into msg_outbox (id, firm_id, subject_kind, subject_id, channel, address, rendered_hash, class, state, updated_at) values (gen_random_uuid(), '${firm}', 'FO_PERSON', '${p}', 'EMAIL', '${addr}', repeat('a', 64), 'TRANSACTIONAL', 'DELIVERED', now()) returning id`).split("\n")[0];
    sql(`insert into msg_event (id, firm_id, outbox_id, kind, occurred_at) values (gen_random_uuid(), '${firm}', '${out}', 'DELIVERED', now())`);
    const email = (kind: string, id: string, n: number) => sql(`insert into msg_email (id, firm_id, mailbox_id, direction, provider_message_id, thread_key, from_address, to_addresses, subject, sent_at, body_file_key, filed_kind, filed_id, filed_by, filed_at) values (gen_random_uuid(), '${firm}', '${mailbox}', 'INBOUND', '${m}-${n}', '${m}', '${addr}', array['info@pf26-firm.example'], '${m} email ${n}', now(), '${firm}/mail/${m}-${n}', '${kind}', '${id}', 'STAFF', now())`);
    // Review round 1, I1: one email and one address link filed to each of the record, its lead and its prospect, and a
    // WhatsApp suppression on its phone. The kind words differ from the exporter's on purpose (I2: matched by id alone).
    sql(`update fo_lead set state = 'ENGAGED', engaged_at = now(), engaged_by = 'seed:pf26' where id = '${l}'`);
    const pr = sql(`insert into fo_prospect (firm_id, lead_id, type, stage_id, subject_person_id, primary_contact_person_id, currency, created_by, updated_at)
      values ('${firm}', '${l}', 'INDIVIDUAL', (select id from fo_stage where firm_id = '${firm}' and pipeline = 'INDIVIDUAL' and kind = 'ACTIVE' order by sort_order limit 1), '${p}', '${p}', 'CAD', 'seed:pf26', now()) returning id`).split("\n")[0];
    email("fo-person", p, 1); email("fo-lead", l, 2); email("prospect", pr, 3);
    // PF-26u: one unfiled email from the record's own address, with its Unmatched entry (the exporter's rules hold for the
    // new section too: the family member's and firm B's never come in).
    const loose = sql(`insert into msg_email (id, firm_id, mailbox_id, direction, provider_message_id, thread_key, from_address, to_addresses, subject, sent_at) values (gen_random_uuid(), '${firm}', '${mailbox}', 'INBOUND', '${m}-unfiled', '${m}-unfiled', '${addr}', array['info@pf26-firm.example'], '${m} unfiled', now()) returning id`).split("\n")[0];
    sql(`insert into msg_unmatched (id, firm_id, email_id, suggestions) values (gen_random_uuid(), '${firm}', '${loose}', jsonb_build_array(jsonb_build_object('kind', 'fo-person', 'id', '${p}')))`);
    const link = (kind: string, id: string, n: number) => sql(`insert into msg_address_link (id, firm_id, address, record_kind, record_id, created_by) values (gen_random_uuid(), '${firm}', '${m}.alt${n}@client.example', '${kind}', '${id}', 'seed:pf26')`);
    link("fo-person", p, 1); link("lead", l, 2); link("fo-prospect", pr, 3);
    // Merge batch #4790, shard (10): a random one of 10,000 numbers met an earlier seed's in the same firm (the WhatsApp
    // suppression's unique (firm, channel, address) refused it). One number per seeded person, never twice in a run.
    const phone = `+1416555${String(++seededPhones).padStart(4, "0")}`;
    sql(`update fo_person set phone = '${phone}' where id = '${p}'`);
    sql(`insert into msg_suppression (id, firm_id, channel, address, reason, note, created_by) values (gen_random_uuid(), '${firm}', 'EMAIL', '${addr}', 'HARD_BOUNCE', '${m} bounce', 'seed:pf26')`);
    // Review round 2, R2-I1: an address linked to the person's record is theirs: its suppression comes in.
    sql(`insert into msg_suppression (id, firm_id, channel, address, reason, note, created_by) values (gen_random_uuid(), '${firm}', 'EMAIL', '${m}.alt1@client.example', 'UNSUBSCRIBE', '${m} linked', 'seed:pf26')`);
    sql(`insert into msg_suppression (id, firm_id, channel, address, reason, note, created_by) select gen_random_uuid(), '${firm}', 'WHATSAPP', phone_e164, 'STOP', '${m} stop', 'seed:pf26' from fo_person where id = '${p}' and phone_e164 is not null`);
    return l;
  };
  let msgSeen = "", msgWording: unknown = null;
  for (const c of exporterCases(async () => ({
    exporter: messagesExporter as never,
    run: (firm, fn) => withFirm(firm, () => (db as any).$transaction((tx: never) => fn(tx))) as never,
    async seed() {
      const k = crypto.randomUUID().slice(0, 8), me = person(FIRM_A, `M${k}`), old = person(FIRM_A, `N${k}`), fam = person(FIRM_A, `G${k}`), there = person(FIRM_B, `H${k}`);
      msgRows(FIRM_A, me, `own${k}`); msgRows(FIRM_A, old, `merged${k}`); msgRows(FIRM_A, fam, `family${k}`); msgRows(FIRM_B, there, `elsewhere${k}`);
      // Break round 1, B1: a company prospect is shared. The person and the family member are both contacts of one company;
      // its prospect's mail from the family member's address (and their linked address) never comes in, the person's own
      // does, and stays theirs after the primary contact moves to the family member.
      const co = crypto.randomUUID(), { mailbox } = msgFirm(FIRM_A);
      sql(`insert into fo_company (id, firm_id, operating_name, normalised_name, created_by, updated_at) values ('${co}', '${FIRM_A}', 'Acme ${k}', 'acme ${k}', 'seed:pf26', now())`);
      for (const who of [me, fam]) sql(`insert into fo_company_contact (firm_id, company_id, person_id, role, created_by) values ('${FIRM_A}', '${co}', '${who}', 'HR', 'seed:pf26')`);
      const coLead = sql(`insert into fo_lead (firm_id, person_id, door, source, state, engaged_at, engaged_by, created_by, updated_at) values ('${FIRM_A}', '${me}', 'MANUAL', 'Sample', 'ENGAGED', now(), 'seed:pf26', 'seed:pf26', now()) returning id`).split("\n")[0];
      const corp = sql(`insert into fo_prospect (firm_id, lead_id, type, stage_id, subject_company_id, primary_contact_person_id, currency, created_by, updated_at)
        values ('${FIRM_A}', '${coLead}', 'CORPORATE', (select id from fo_stage where firm_id = '${FIRM_A}' and pipeline = 'CORPORATE' and kind = 'ACTIVE' order by sort_order limit 1), '${co}', '${me}', 'CAD', 'seed:pf26', now()) returning id`).split("\n")[0];
      // R2-I1: the person's linked address (own…alt1, linked to their record) makes the mail theirs too.
      for (const [from, n] of [[`own${k}@client.example`, 8], [`family${k}@client.example`, 9], [`own${k}.alt1@client.example`, 10]] as const)
        sql(`insert into msg_email (id, firm_id, mailbox_id, direction, provider_message_id, thread_key, from_address, to_addresses, subject, sent_at, filed_kind, filed_id, filed_by, filed_at) values (gen_random_uuid(), '${FIRM_A}', '${mailbox}', 'INBOUND', 'corp-${k}-${n}', 'corp-${k}', '${from}', array['info@pf26-firm.example'], 'company mail ${n}', now(), 'fo-prospect', '${corp}', 'STAFF', now())`);
      sql(`insert into msg_address_link (id, firm_id, address, record_kind, record_id, created_by) values (gen_random_uuid(), '${FIRM_A}', 'family${k}.corp@client.example', 'fo-prospect', '${corp}', 'seed:pf26')`);
      // Fresh review I1: the firm's mail to the person (outbound, in to), the person only in cc, and a link of their own address.
      sql(`insert into msg_email (id, firm_id, mailbox_id, direction, provider_message_id, thread_key, from_address, to_addresses, subject, sent_at, filed_kind, filed_id, filed_by, filed_at) values (gen_random_uuid(), '${FIRM_A}', '${mailbox}', 'OUTBOUND', 'corp-${k}-11', 'corp-${k}', 'info@pf26-firm.example', array['own${k}@client.example'], 'company mail 11', now(), 'fo-prospect', '${corp}', 'STAFF', now())`);
      sql(`insert into msg_email (id, firm_id, mailbox_id, direction, provider_message_id, thread_key, from_address, to_addresses, cc_addresses, subject, sent_at, filed_kind, filed_id, filed_by, filed_at) values (gen_random_uuid(), '${FIRM_A}', '${mailbox}', 'OUTBOUND', 'corp-${k}-12', 'corp-${k}', 'info@pf26-firm.example', array['someone@acme.example'], array['own${k}@client.example'], 'company mail 12', now(), 'fo-prospect', '${corp}', 'STAFF', now())`);
      sql(`insert into msg_address_link (id, firm_id, address, record_kind, record_id, created_by) values (gen_random_uuid(), '${FIRM_A}', 'own${k}@client.example', 'fo-prospect', '${corp}', 'seed:pf26')`);
      sql(`update fo_prospect set primary_contact_person_id = '${fam}' where id = '${corp}'`);
      // Same id, other subject kind: a staff member's message never comes in as this person's.
      sql(`insert into msg_outbox (id, firm_id, subject_kind, subject_id, channel, address, rendered_hash, class, updated_at) values (gen_random_uuid(), '${FIRM_A}', 'STAFF', '${me}', 'EMAIL', 'family${k}.staff@client.example', repeat('b', 64), 'TRANSACTIONAL', now())`);
      sql(`update fo_person set merged_into_id = '${me}', merged_at = now() where id = '${old}'`);
      const out = await withFirm(FIRM_A, () => (db as any).$transaction((tx: never) => messagesExporter.sections(tx, { firmId: FIRM_A, personId: me, records: [me, old] })));
      msgSeen = JSON.stringify(out.map((x: any) => [x.name, x.items.length]));
      const consents = out.find((x: any) => x.name === "consents")?.items ?? [], msgs = out.find((x: any) => x.name === "messages")?.items ?? [];
      msgWording = { wording: consents.map((x: any) => x.wording?.text), events: msgs.map((x: any) => x.events?.map((e: any) => e.kind).join()) };
      return { subject: { firmId: FIRM_A, personId: me, records: [me, old] }, marker: `own${k}`, deletedMarker: null, mergedMarker: `merged${k}`, familyMarker: `family${k}`, otherFirmMarker: `elsewhere${k}` };
    },
  }))) { try { await c.run(); ok(`PF-26 exporterCases platform.messages: ${c.name}`, true); } catch (e) { ok(`PF-26 exporterCases platform.messages: ${c.name}`, false, String((e as Error).message)); } }
  {
    const dup = sql(`select count(phone_e164) - count(distinct phone_e164) from fo_person where firm_id = '${FIRM_A}' and phone_e164 is not null`), n = sql(`select count(*) from msg_suppression where channel = 'WHATSAPP' and created_by = 'seed:pf26'`);
    ok("PF-26 seed (merge batch #4790, shard (10)): every person the messages cases seeded has a phone of their own, so each WhatsApp suppression is made, never refused as a duplicate", dup === "0" && Number(n) === seededPhones && seededPhones >= 6, { dup, suppressions: n, seededPhones });
  }
  ok("PF-26 pass (part 3b-1, AG-2-93 rules 3-4): each messages section holds the person's and the merged record's rows (consents, withdrawals, messages, an email and an address link filed to each of the record, its lead and its prospect, whatever the kind word; suppressions on their email and their WhatsApp number; on a shared company prospect only the mail from, to or copying their own address (a linked one included) and the link of their own address, whoever is primary contact; the suppression on a linked address; PF-26u: the merged record's unfiled email in, the person's own left out and counted, as their address is also linked to the shared company prospect, limit (a)), never the family member's, never a STAFF-subject row with the same id",
    msgSeen === JSON.stringify([["consents", 2], ["consent-withdrawals", 2], ["messages", 2], ["emails", 10], ["address-links", 7], ["suppressions", 6], ["unfiled-emails", 1], ["unfiled-emails-not-included", 1]]), msgSeen);
  ok("PF-26 pass (part 3b-1, AG-2-83 rule 3 evidence; AG-2-93 rule 5): each consent carries the words the person agreed to; each message its delivery events",
    JSON.stringify(msgWording) === JSON.stringify({ wording: ["You may send me news by email (Sample wording)", "You may send me news by email (Sample wording)"], events: ["DELIVERED", "DELIVERED"] }), msgWording);

  // ------------------------------------------------------------------- PF-26u: unfiled mail that carries the person's own address
  // AG-2-93 rules 4, 5, 9; SA-11-40 rule 1; AG-10-12; AG-10-69 rule 4. Each line a pass and a fail, read through the exporter
  // in firm A's scope (the walled app), seeded as the owner.
  {
    const { mailbox } = msgFirm(FIRM_A), mailboxB = msgFirm(FIRM_B).mailbox;
    const personal = sql(`insert into msg_mailbox (id, firm_id, owner_staff_id, provider, address, connected_by, updated_at) values (gen_random_uuid(), '${FIRM_A}', '${T}', 'GOOGLE', 'staff.pf26u@pf26-firm.example', 'seed:pf26u', now()) returning id`).split("\n")[0];
    let u = 0;
    const unfiled = (firm: string, box: string, from: string, to: string[] = ["info@pf26-firm.example"], cc: string[] = []) => sql(`insert into msg_email (id, firm_id, mailbox_id, direction, provider_message_id, thread_key, from_address, to_addresses, cc_addresses, subject, sent_at)
      values (gen_random_uuid(), '${firm}', '${box}', 'INBOUND', 'pf26u-${++u}', 'pf26u-${u}', '${from}', array[${to.map((t) => `'${t}'`).join(",")}]::text[], array[${cc.map((t) => `'${t}'`).join(",")}]::text[], 'pf26u mail ${u}', now()) returning id`).split("\n")[0];
    const suggest = (email: string, id: string) => sql(`insert into msg_unmatched (id, firm_id, email_id, suggestions) values (gen_random_uuid(), '${FIRM_A}', '${email}', jsonb_build_array(jsonb_build_object('kind', 'fo-person', 'id', '${id}')))`);
    const withEmail = (firm: string, given: string, email: string) => { const id = person(firm, given); sql(`update fo_person set email = '${email}' where id = '${id}'`); return id; };
    const me = withEmail(FIRM_A, "Unf", "u.pf26u@client.example"), old = withEmail(FIRM_A, "UnfOld", "u.old.pf26u@client.example"), fam = withEmail(FIRM_A, "UnfFam", "u.fam.pf26u@client.example");
    withEmail(FIRM_B, "UnfThere", "u.pf26u@client.example");
    sql(`update fo_person set merged_into_id = '${me}', merged_at = now() where id = '${old}'`);
    const myLead = lead(FIRM_A, me, null), otherP = person(FIRM_A, "UnfOther"), otherLead = lead(FIRM_A, otherP, null);
    sql(`update fo_lead set state = 'ENGAGED', engaged_at = now(), engaged_by = 'seed:pf26u' where id = '${otherLead}'`);
    const otherPros = sql(`insert into fo_prospect (firm_id, lead_id, type, stage_id, subject_person_id, primary_contact_person_id, currency, created_by, updated_at)
      values ('${FIRM_A}', '${otherLead}', 'INDIVIDUAL', (select id from fo_stage where firm_id = '${FIRM_A}' and pipeline = 'INDIVIDUAL' and kind = 'ACTIVE' order by sort_order limit 1), '${otherP}', '${otherP}', 'CAD', 'seed:pf26u', now()) returning id`).split("\n")[0];
    sql(`insert into msg_address_link (id, firm_id, address, record_kind, record_id, created_by) values (gen_random_uuid(), '${FIRM_A}', 'u.lead.pf26u@client.example', 'fo-lead', '${myLead}', 'seed:pf26u'), (gen_random_uuid(), '${FIRM_A}', 'u.otherpros.pf26u@client.example', 'fo-prospect', '${otherPros}', 'seed:pf26u')`);
    const e = {
      own: unfiled(FIRM_A, mailbox, "u.pf26u@client.example"), fam: unfiled(FIRM_A, mailbox, "u.fam.pf26u@client.example"),
      to: unfiled(FIRM_A, mailbox, "info@pf26-firm.example", ["u.pf26u@client.example"]), cc: unfiled(FIRM_A, mailbox, "info@pf26-firm.example", ["someone.pf26u@client.example"], ["u.pf26u@client.example"]),
      others: unfiled(FIRM_A, mailbox, "info@pf26-firm.example", ["someone.pf26u@client.example"], ["u.fam.pf26u@client.example"]),
      linked: unfiled(FIRM_A, mailbox, "u.lead.pf26u@client.example"), otherLinked: unfiled(FIRM_A, mailbox, "u.otherpros.pf26u@client.example"),
      merged: unfiled(FIRM_A, mailbox, "u.old.pf26u@client.example"), suggested: unfiled(FIRM_A, mailbox, "stranger.pf26u@client.example"),
      personal: unfiled(FIRM_A, personal, "u.pf26u@client.example"), famPersonal: unfiled(FIRM_A, personal, "u.fam.pf26u@client.example"), firmB: unfiled(FIRM_B, mailboxB, "u.pf26u@client.example"),
    };
    suggest(e.own, me); suggest(e.suggested, me);
    const read = async (personId: string, records: string[]) => {
      const out = await withFirm(FIRM_A, () => (db as any).$transaction((tx: never) => messagesExporter.sections(tx, { firmId: FIRM_A, personId, records })));
      const of = (name: string) => out.find((x: any) => x.name === name)?.items as any[] | undefined;
      return { all: out, ids: (of("unfiled-emails") ?? []).map((i) => i.id as string), items: of("unfiled-emails"), note: of("unfiled-emails-not-included") };
    };
    const mine = await read(me, [me, old]);
    const has = (id: string) => mine.ids.includes(id);
    const ownItem = mine.items?.find((i) => i.id === e.own);
    ok("PF-26u pass (own address): an unfiled email in the firm mailbox from the person's recorded address is in unfiled-emails, with every stored column, its mailbox address and its Unmatched entry",
      has(e.own) && ownItem?.mailboxAddress === "info@pf26-firm.example" && ownItem?.unmatched?.state === "OPEN" && JSON.stringify(ownItem?.unmatched?.suggestions).includes(me) && "providerMessageId" in ownItem && "subject" in ownItem, ownItem);
    ok("PF-26u fail (own address): one from a family member's address is not in", !has(e.fam));
    ok("PF-26u pass (to and cc): an unfiled email sent to the person, and one cc'ing them, are in", has(e.to) && has(e.cc));
    ok("PF-26u fail (to and cc): one to and cc others only is not in", !has(e.others));
    ok("PF-26u pass (linked address): an unfiled email from an address linked to the person's lead is in", has(e.linked));
    ok("PF-26u fail (linked address): one from an address linked to another person's prospect is not in", !has(e.otherLinked));
    ok("PF-26u pass (merged): an unfiled email from a merged record's address is in", has(e.merged));
    ok("PF-26u fail (firm): firm B's unfiled email from the same address is never in firm A's package", !has(e.firmB));
    ok("PF-26u fail (suggestion only, b): an Unmatched row suggesting the person, on an email with none of their addresses, is not in", !has(e.suggested));
    // P-913 (PIPEDA Sch. 1 4.1, 4.9.1; OPC access bulletin): every message about the person in ANY connected mailbox; the
    // former limit (c), a staff member's own mailbox replaced by a count, is dropped.
    const personalItem = mine.items?.find((i) => i.id === e.personal);
    ok("PF-26u pass (P-913, any mailbox): an unfiled email from the person's address in a staff member's own mailbox is in unfiled-emails, with that mailbox's address, and nothing is counted as left out",
      has(e.personal) && personalItem?.mailboxAddress === "staff.pf26u@pf26-firm.example" && mine.note?.length === 0, { personalItem, note: mine.note });
    ok("PF-26u fail (P-913, any mailbox): a family member's email in the same staff mailbox is not in (the mailbox brings no one else's mail)",
      !has(e.famPersonal));
    ok("PF-26u pass (exactly these): unfiled-emails holds the own, to, cc, linked, merged and staff-mailbox emails and nothing else", mine.ids.length === 6 && [e.own, e.to, e.cc, e.linked, e.merged, e.personal].every(has), mine.ids);

    // Break round 1 m2 (SA-11-40): the Unmatched entry keeps only suggestions naming the person's own ids.
    const guessed = unfiled(FIRM_A, mailbox, "u.pf26u@client.example");
    sql(`insert into msg_unmatched (id, firm_id, email_id, suggestions) values (gen_random_uuid(), '${FIRM_A}', '${guessed}', jsonb_build_array(jsonb_build_object('kind', 'fo-person', 'id', '${me}', 'label', 'Unf Sample'), jsonb_build_object('kind', 'fo-person', 'id', '${fam}', 'label', 'UnfFam Sample', 'reason', 'same household as ${me}')))`);
    const g = (await read(me, [me, old])).items?.find((i) => i.id === guessed);
    ok("PF-26u pass and fail (break m2, round 2 N4; SA-11-40): an Unmatched entry's suggestions keep the one naming the person and drop the one naming a family member, even when its other words mention the person's id",
      JSON.stringify(g?.unmatched?.suggestions).includes(me) && !JSON.stringify(g?.unmatched?.suggestions).includes(fam) && !JSON.stringify(g).includes("UnfFam"), g?.unmatched);
    // Break round 1 M1: a person record carrying the firm's own mailbox address, or a staff member's address, is never sent
    // other people's unfiled mail to it.
    const boxP = withEmail(FIRM_A, "UnfBox", "info@pf26-firm.example"), pBox = await read(boxP, [boxP]);
    ok("PF-26u fail (break M1): a person record carrying the firm mailbox's own address gets none of the unfiled mail to that mailbox; the note counts it",
      pBox.ids.length === 0 && (pBox.note?.[0]?.count ?? 0) > 0 && !JSON.stringify(pBox.note).includes("@"), { ids: pBox.ids.length, note: pBox.note });
    const staffMail = sql(`select email from platform_staff where id = '${T}'`), staffP = withEmail(FIRM_A, "UnfStaff", staffMail);
    const toStaff = unfiled(FIRM_A, mailbox, "stranger2.pf26u@client.example", ["info@pf26-firm.example"], [staffMail]), pStaff = await read(staffP, [staffP]);
    ok("PF-26u fail (break M1): a person record carrying a staff member's work address gets no stranger's unfiled email that cc's it; the note counts it",
      !pStaff.ids.includes(toStaff) && pStaff.note?.[0]?.count === 1, pStaff);
    ok("PF-26u pass (break m3; P-913 the count with the reason): the note's words agree with a count of 1 and name the reason", pStaff.note?.[0]?.note?.startsWith("1 unfiled email carries only addresses someone else also uses") === true && pStaff.note?.[0]?.reason === "shared-address", pStaff.note);

    // (a) shared address: on a spouse's record too; the email is in neither package, each note says 1 with no address named.
    const me2 = withEmail(FIRM_A, "UnfHome", "home.pf26u@client.example"), spouse = withEmail(FIRM_A, "UnfSpouse", "home.pf26u@client.example");
    const home = unfiled(FIRM_A, mailbox, "home.pf26u@client.example");
    const [p1, p2] = [await read(me2, [me2]), await read(spouse, [spouse])];
    ok("PF-26u fail (shared address, a): the person's address is also on a spouse's record: the unfiled email from it is in neither package",
      !p1.ids.includes(home) && !p2.ids.includes(home), { p1: p1.ids, p2: p2.ids });
    ok("PF-26u pass (shared address, a): each package's note line says 1, with no address and no other record named",
      [p1, p2].every((x) => x.note?.length === 1 && x.note[0].count === 1 && !JSON.stringify(x.note).includes("@") && !JSON.stringify(x.note).includes(me2) && !JSON.stringify(x.note).includes(spouse)), [p1.note, p2.note]);
    // A role address linked to another person's record is shared too.
    const me4 = withEmail(FIRM_A, "UnfRole", "hr.pf26u@client.example");
    sql(`insert into msg_address_link (id, firm_id, address, record_kind, record_id, created_by) values (gen_random_uuid(), '${FIRM_A}', 'hr.pf26u@client.example', 'fo-person', '${otherP}', 'seed:pf26u')`);
    const hr = unfiled(FIRM_A, mailbox, "hr.pf26u@client.example"), p4 = await read(me4, [me4]);
    ok("PF-26u fail (shared address, a): an address also linked to another person's record (a role address) brings no unfiled email in; the note says 1", !p4.ids.includes(hr) && p4.note?.[0]?.count === 1, p4);
    // Lineage is not sharing: an address held by the person and a record merged into them.
    const me3 = withEmail(FIRM_A, "UnfLine", "line.pf26u@client.example"), old3 = withEmail(FIRM_A, "UnfLineOld", "line.pf26u@client.example");
    sql(`update fo_person set merged_into_id = '${me3}', merged_at = now() where id = '${old3}'`);
    const line = unfiled(FIRM_A, mailbox, "line.pf26u@client.example"), p3 = await read(me3, [me3, old3]);
    ok("PF-26u pass (shared address, a): an address held on a record merged into the person is not shared (lineage): its email is in, the note empty", p3.ids.includes(line) && p3.note?.length === 0, p3);

    // Rule 4: a person with no unfiled mail gets the two sections, empty, still declared.
    const none = withEmail(FIRM_A, "UnfNone", "none.pf26u@client.example"), p5 = await read(none, [none]);
    ok("PF-26u pass (rule 4): a person with no unfiled mail gets an empty unfiled-emails section and an empty note section, both declared",
      p5.items?.length === 0 && p5.note?.length === 0 && messagesExporter.declares.includes("unfiled-emails") && messagesExporter.declares.includes("unfiled-emails-not-included"), p5.all.map((x: any) => x.name));
  }
} finally {
  await app?.close();
  try { execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]); } catch { /* left for the sweep */ }
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
