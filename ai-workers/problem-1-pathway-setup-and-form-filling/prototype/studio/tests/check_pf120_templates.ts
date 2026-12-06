// PF-120 part 1 (R1.120; BACKLOG row PF-120; SA-5-48, -49, -50, -4, -21, -22, -24, -25, -61): ExpatReady's own templates,
// schema and runtime. Each "Done when" bullet of part 1 with a pass and a fail:
//   T1 a catalogue entry missing a required fact is refused, naming it (and a full one is accepted);
//   T2 a feature-only template is listed for a firm with the feature and not for one without;
//   T3 a draft is never visible to a firm or used by a send; Publish makes it the version sent; the old one reads Superseded;
//   T4 each SA-5-25 refusal (unknown field, field not allowed in the channel, no English body, a must-keep field missing,
//      an ExpatReady email published by a Content publisher) is a 4xx with the reason; a clean publish passes;
//   T5 rollback writes a new version with a reason; an ExpatReady email's rollback by a non-Owner is refused;
//   T6 a firm route cannot edit, reset or switch off an ExpatReady email (403) and can read it;
//   T7 a new ExpatReady email version is used by the next send at once.
//   T8 (part 3a, SA-5-78) "Send me a test" reaches only the caller's own address as a platform account email (no firm's
//      outbox row), "[Test]" in the subject, one ALLOWED line; a body naming an address is refused 422 and nothing is sent;
//      no test-send key → 403; a draft that Publish would refuse is refused in the same words; nothing saved → 409.
// Plus the keys' seed (Lead's ruling on Question 2), who may, the database's rules and walls, and the migration's rollback.
// One process: scratch databases, a small Nest app of PF-4's and PF-4s's own classes and this feature, PF-19b's real
// send path. No model call (US$0).
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/check_pf120_templates.ts
import "reflect-metadata";
import { Module } from "@nestjs/common";
import { APP_GUARD, APP_INTERCEPTOR, NestFactory } from "@nestjs/core";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fakeAlerts } from "../ports/alert.ts";
import { fakeJobs } from "../ports/jobs.ts";
import { FakeClock } from "../ports/clock.ts";
const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations"), SCHEMA = join(STUDIO, "prisma", "schema");
const NEW = "20261205213010_shared__pf120_templates";
const BIN = ["/opt/homebrew/opt/postgresql@18/bin", "/usr/lib/postgresql/18/bin"].find((b) => existsSync(join(b, "psql"))) ?? "";
const PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_pf120_${process.pid}`, EMPTY = `xr_studio_pf120_empty_${process.pid}`;
const WORK = join(STUDIO, "var", `pf120-${process.pid}`);
const urlOf = (db: string, user = "xr_studio") => `postgresql://${user}@127.0.0.1:54329/${db}`;
const psqlFile = (db: string, f: string, single = false) => execFileSync(join(BIN, "psql"), [urlOf(db), "-X", "-v", "ON_ERROR_STOP=1", "-q", ...(single ? ["-1"] : []), "-f", f], { stdio: ["ignore", "ignore", "pipe"] });
const sqlOn = (db: string, q: string, user = "xr_studio") => execFileSync(join(BIN, "psql"), [urlOf(db, user), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const sql = (q: string, user = "xr_studio") => sqlOn(DB, q, user);
const refusedBySql = (q: string, like: RegExp, user = "xr_studio") => { try { sql(q, user); return false; } catch (e) { return like.test(String((e as { stderr?: unknown }).stderr ?? e)); } };

type Version = { channel: string; language: string; version: number; state: string; subject: string | null; body: string; note: string | null; rollbackOf: number | null; publisher: string | null; author: string | null };
type Body = { code?: string; detail?: string; sentTo?: string; sent?: "draft" | number; subject?: string; token?: string; draft?: string; version?: number; state?: string; superseded?: number | null; rollbackOf?: number; readOnly?: boolean; canEdit?: boolean;
  fields?: Record<string, string | undefined>; templates?: { key: string; readOnly?: boolean; published?: { version: number }[]; drafts?: unknown[] }[];
  versions?: Version[]; drafts?: { state: string; body: string }[]; wording?: { version: number; subject: string | null; body: string }[] };
type Res = { status: number; body: Body };
let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 900)}` : ""}`); };
const call = async (base: string, method: string, path: string, o: { token?: string; body?: unknown } = {}): Promise<Res> => {
  const headers: Record<string, string> = { "content-type": "application/json", "user-agent": "pf120-check/1" };
  if (o.token) headers.authorization = `Bearer ${o.token}`;
  const r = await fetch(`${base}${path}`, { method, headers, body: o.body === undefined ? undefined : JSON.stringify(o.body) });
  const text = await r.text(); let body: Body = { detail: text }; try { body = JSON.parse(text) as Body; } catch { /* text */ }
  return { status: r.status, body };
};

for (const d of [DB, EMPTY]) { execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", d]); execFileSync(join(BIN, "createdb"), [...PG, d]); }
const all = readdirSync(MIG).filter((x) => /^\d{14}_/.test(x)).sort();
for (const d of all) psqlFile(DB, join(MIG, d, "migration.sql"));
process.env.DATABASE_URL = urlOf(DB);
for (const k of Object.keys(process.env)) if (/^PLATFORM_/.test(k)) delete process.env[k];
process.env.PLATFORM_ENVIRONMENT = "local";
const { ConfigReadGuard, Db } = await import("../api/src/core.ts");
const { seedSampleFirms } = await import("../api/src/platform/seed-sample-firms.ts");
const { wallUnscopedQueries } = await import("../api/src/platform/firm-scope.ts");
const { FirmWallsInterceptor } = await import("../api/src/features/platform-firm-walls.ts");
const { PlatformClock } = await import("../api/src/platform/identity/port.ts");
const { LocalIdentity } = await import("../api/src/platform/identity/local.ts");
const { IDENTITY_PORT, PlatformIdentity } = await import("../api/src/platform/identity/service.ts");
const { PlatformGuard } = await import("../api/src/platform/identity/guard.ts");
const { PlatformIdentityController } = await import("../api/src/platform/identity/routes.ts");
const { requestMiddleware } = await import("../api/src/platform/observability/hook.ts");
const { SystemLocalIdentity } = await import("../api/src/platform/system-identity/local.ts");
const { SYSTEM_IDENTITY_PORT, SystemIdentity } = await import("../api/src/platform/system-identity/service.ts");
const { SystemGuard, SystemPlaneWall } = await import("../api/src/platform/system-identity/guard.ts");
const { SystemIdentityController } = await import("../api/src/platform/system-identity/routes.ts");
const { localEmail } = await import("../api/src/platform/messages/channels/email/local.ts");
const { ConsentStore } = await import("../api/src/platform/messages/consent/consent-store.ts");
const { auditEvent } = await import("../api/src/platform/audit/audit-event.ts");
const { channelsOf } = await import("../api/src/platform/messages/send/channels.ts");
const { Messages } = await import("../api/src/platform/messages/send/messages.ts");
const { MessagesMail } = await import("../api/src/platform/messages/send/mail.ts");
const { TEMPLATE_TEST_MAIL } = await import("../api/src/platform/messages/platform-templates/test-send.ts");
const { LocalFiles } = await import("../api/src/front-office/files.ts");
const feature = (await import("../api/src/features/platform-global-templates.ts")).default;
const { FIRM_TEMPLATE_FEATURES, NoFirmFeatures } = await import("../api/src/platform/messages/platform-templates/firm.ts");
const owner = new PrismaClient({ adapter: new PrismaPg({ connectionString: urlOf(DB), options: "-c TimeZone=UTC" }) });
wallUnscopedQueries();
const apps: { close(): Promise<void> }[] = [];
try {
  // ------------------------------------------------------------------------------------------- the test app
  const clock = new (class extends PlatformClock { t = Date.parse("2026-12-05T10:00:00Z"); override now() { return this.t; } })();
  const firmLocal = new LocalIdentity("pf120-firm-standin-key-0123456789abcdef", () => clock.now());
  const systemLocal = new SystemLocalIdentity("pf120-system-standin-key-0123456789ab", () => clock.now());
  // The features port's stand-in for R1.121: the Sample firm has "video_meetings", the solo firm has none.
  const has = new Map<string, Set<string>>();
  const features = { has: async (firmId: string, f: string) => has.get(firmId)?.has(f) ?? false };
  // Part 3a: the test's mail is PF-19p's platform account mail over PF-19b's real send path (the app binds MESSAGES_MAIL).
  const testFiles = new LocalFiles(join(WORK, "files"));
  const testJobs = fakeJobs(new FakeClock(new Date()));
  const testMessages = new Messages({ db: owner as never, consent: new ConsentStore(auditEvent, new FakeClock(new Date())), files: testFiles, jobs: testJobs, alerts: () => fakeAlerts(), channels: channelsOf([["EMAIL", localEmail]]) });
  const testMail = new MessagesMail({ db: owner as never, messages: testMessages as never, files: testFiles });
  @Module({ controllers: [PlatformIdentityController, SystemIdentityController, ...feature.controllers] as never[],
    providers: [Db, { provide: APP_GUARD, useClass: ConfigReadGuard }, { provide: PlatformClock, useValue: clock }, { provide: IDENTITY_PORT, useValue: firmLocal }, PlatformIdentity, PlatformGuard, { provide: APP_GUARD, useExisting: PlatformGuard },
      { provide: SYSTEM_IDENTITY_PORT, useValue: systemLocal }, SystemIdentity, SystemPlaneWall, SystemGuard, { provide: APP_GUARD, useExisting: SystemGuard },
      { provide: APP_INTERCEPTOR, useClass: FirmWallsInterceptor }, ...feature.providers.filter((p) => !(typeof p === "object" && p !== null && "provide" in p && p.provide === FIRM_TEMPLATE_FEATURES)),
      { provide: FIRM_TEMPLATE_FEATURES, useValue: features }, { provide: TEMPLATE_TEST_MAIL, useValue: testMail }] as never[] }) class TestApp {}
  const app = await NestFactory.create(TestApp, { logger: false });
  app.use(requestMiddleware());
  await app.listen(0, "127.0.0.1"); apps.push(app);
  const base = `http://127.0.0.1:${(app.getHttpServer().address() as { port: number }).port}`;
  await seedSampleFirms(owner);
  const A = sql(`select id from platform_firm where key = 'sample-firm'`);
  has.set(A, new Set(["video_meetings"]));
  const staff = async (name: string, roles: string[]) => (await owner.platSystemStaff.create({ data: { email: `${name.toLowerCase()}.pf120@expatready.example`, displayName: `Sample ${name}`, grants: { create: roles.map((roleCode) => ({ roleCode })) } } })).id;
  const OWNER = await staff("Owner", ["platform-owner"]), PUB = await staff("Publisher", ["platform-content-publisher"]), SUPPORT = await staff("Support", ["platform-support"]);
  const tokenOf = async (id: string) => { const email = (await owner.platSystemStaff.findUniqueOrThrow({ where: { id } })).email; const r = await call(base, "POST", "/api/system/session/local", { body: { email, secondStep: true } }); if (r.status !== 200) throw new Error(JSON.stringify(r.body)); return r.body.token as string; };
  const firmToken = async (firmKey: string, actorId: string) => (await call(base, "POST", "/api/platform/session/local", { body: { firmKey, actorId, secondStep: true } })).body.token as string;
  const ownerT = await tokenOf(OWNER), pubT = await tokenOf(PUB), supportT = await tokenOf(SUPPORT);
  const firmA = await firmToken("sample-firm", "user-R"), firmB = await firmToken("sample-solo", "user-S");
  const T = "/api/system/templates";
  const versionsOf = (key: string, channel = "EMAIL", language = "en") => sql(`select coalesce(string_agg(v.version::text, ',' order by v.version), '') from msg_template_version v join msg_template t on t.id = v.template_id where t.firm_id is null and t.key = '${key}' and t.channel = '${channel}' and t.language = '${language}'`);
  const lines = (outcome: string, route: string, staffId?: string) => Number(sql(`select count(*) from plat_system_audit where outcome = '${outcome}' and route = '${route}'${staffId ? ` and staff_id = '${staffId}'` : ""}`));

  // PF-19b's real send path, as a firm's module calls it (in the firm's transaction).
  const messages = new Messages({ db: owner as never, consent: new ConsentStore(auditEvent, new FakeClock(new Date())), files: new LocalFiles(join(WORK, "files")), jobs: fakeJobs(new FakeClock(new Date())), alerts: () => fakeAlerts(), channels: channelsOf([["EMAIL", localEmail]]) });
  let sends = 0;
  const send = async (templateKey: string, values: Record<string, string>) => {
    const key = `pf120-check:${++sends}`;
    try {
      const r = await owner.$transaction((tx) => messages.send(tx as never, { firmId: A, channel: "EMAIL", class: "TRANSACTIONAL", address: "owner.pf120@sample-firm.example.com", content: { templateKey, language: "en", values }, idempotencyKey: key }));
      return { outboxId: r.outboxId, version: Number(sql(`select v.version from msg_outbox o join msg_template_version v on v.id = o.template_version_id where o.id = '${r.outboxId}'`)), error: null as string | null };
    } catch (e) { return { outboxId: null, version: 0, error: String((e as Error).message ?? e) }; }
  };

  // ------------------------------------------------------------------------------------------- the keys' seed
  const holders = (k: string) => sql(`select string_agg(role_code, ',' order by role_code) from plat_system_role_permission where permission_key = '${k}'`);
  const six = ["list", "read", "create", "edit", "publish", "test-send"].map((k) => `system/template:${k}`);
  ok("PF-120 pass/fail (Question 2, the Lead's ruling P-628): after the migration the Platform Owner and the Content publisher hold each of the six system/template keys, and no other role holds any",
    six.every((k) => holders(k) === "platform-content-publisher,platform-owner") && sql(`select count(*) from plat_system_role_permission where permission_key like 'system/template:%'`) === "12",
    Object.fromEntries(six.map((k) => [k, holders(k)])));

  // ------------------------------------------------------------------------- T1: the catalogue entry (SA-5-48)
  const email = { key: "platform.pf120_check.notice", name: "Sample ExpatReady notice", kind: "EXPATREADY_EMAIL", owningModule: "platform", recipient: "Firm Owner", priority: "MUST", release: "R1",
    channels: ["EMAIL"], defaultPurpose: "TRANSACTIONAL", fields: { firm_name: ["EMAIL"], sign_in_link: ["EMAIL"] }, mustKeep: ["sign_in_link"] };
  const missing = await call(base, "POST", T, { token: ownerT, body: { ...email, recipient: undefined, release: undefined } });
  const noClass = await call(base, "POST", T, { token: ownerT, body: { ...email, key: "platform.pf120_check.auto", kind: "AUTOMATIC", mustKeep: undefined } });
  ok("PF-120 T1 fail (SA-5-48): a catalogue entry without its recipient and release → 422 naming both; an automatic message without its firing class → 422 naming firingClass; no entry is written, each refusal one REFUSED line",
    missing.status === 422 && typeof missing.body.fields?.recipient === "string" && typeof missing.body.fields?.release === "string"
    && noClass.status === 422 && /firing class/.test(noClass.body.fields?.firingClass ?? "") && sql(`select count(*) from plat_template_catalogue`) === "0"
    && lines("REFUSED", T, OWNER) === 2, { missing: missing.body, noClass: noClass.body });
  const created = await call(base, "POST", T, { token: ownerT, body: email });
  const library = { key: "sales.pf120_check.welcome", name: "Sample welcome", kind: "LIBRARY", owningModule: "sales", recipient: "Lead", priority: "GOOD", release: "R1", channels: ["EMAIL", "WHATSAPP"],
    defaultPurpose: "SERVICE", fields: { lead_first_name: ["EMAIL", "WHATSAPP"], booking_link: ["EMAIL"] } };
  const createdLib = await call(base, "POST", T, { token: pubT, body: library });
  const auto = await call(base, "POST", T, { token: pubT, body: { ...library, key: "sales.pf120_check.video", kind: "AUTOMATIC", firingClass: 1, featureOnly: "video_meetings", channels: ["EMAIL"], fields: { lead_first_name: ["EMAIL"] } } });
  const again = await call(base, "POST", T, { token: ownerT, body: email });
  ok("PF-120 T1 pass (SA-5-48): full entries are accepted (an ExpatReady email with its must-keep field, a library starter, an automatic message with its firing class and feature), each with every fact stored and one ALLOWED line; the same key again → 409",
    created.status === 201 && createdLib.status === 201 && auto.status === 201 && again.status === 409 && again.body.code === "KEY_TAKEN"
    && sql(`select kind || '|' || owning_module || '|' || recipient || '|' || priority || '|' || release || '|' || array_to_string(channels, ',') || '|' || default_purpose || '|' || coalesce(firing_class::text, '-') || '|' || array_to_string(must_keep, ',') || '|' || created_by from plat_template_catalogue where key = '${email.key}'`)
      === `EXPATREADY_EMAIL|platform|Firm Owner|MUST|R1|EMAIL|TRANSACTIONAL|-|sign_in_link|staff:${OWNER}`
    && sql(`select firing_class || '|' || feature_only from plat_template_catalogue where key = 'sales.pf120_check.video'`) === "1|video_meetings" && lines("ALLOWED", T) === 3,
    { created, createdLib, auto, again });

  // ---------------------------------------------------------------------- T2: feature-only templates (SA-5-49)
  const listA = await call(base, "GET", "/api/platform/global-templates", { token: firmA }), listB = await call(base, "GET", "/api/platform/global-templates", { token: firmB });
  const readB = await call(base, "GET", "/api/platform/global-templates/sales.pf120_check.video", { token: firmB });
  const keysOf = (r: Res) => (r.body.templates ?? []).map((t) => t.key).join(",");
  ok("PF-120 T2 pass/fail (SA-5-49): the video template is listed for the firm with the feature and not for the one without (its read there is 404); templates needing no feature are listed for both",
    listA.status === 200 && keysOf(listA) === `${email.key},sales.pf120_check.video,${library.key}` && listB.status === 200 && keysOf(listB) === `${email.key},${library.key}` && readB.status === 404,
    { a: keysOf(listA), b: keysOf(listB), readB: readB.status });
  const bound: { has(firmId: string, feature: string): Promise<boolean> } = new NoFirmFeatures();   // as the port is called
  const closed = await bound.has(A, "video_meetings");
  ok("PF-120 T2 fail (fail closed until R1.121): the bound adapter answers no for every firm and feature", closed === false);

  // -------------------------------------------------------- T3 and T7: drafts, publish, Superseded, the next send
  const E = `${T}/${email.key}`, words1 = { channel: "EMAIL", language: "en", subject: "Your firm {{ firm_name }}", body: "Version one. Sign in: {{ sign_in_link }}" };
  const draft1 = await call(base, "PUT", `${E}/draft`, { token: ownerT, body: words1 });
  const firmSeesDraft = await call(base, "GET", `/api/platform/global-templates/${email.key}`, { token: firmA });
  const sentNone = await send(email.key, { firm_name: "Maple", sign_in_link: "https://example.test/x" });
  const firmDraftRows = sql(`begin; select set_config('app.firm_id', '${A}', true); select count(*) from plat_template_draft; commit`, "xr_app").split("\n").filter((l) => /^\d+$/.test(l));
  ok("PF-120 T3 fail (SA-5-4, SA-5-21): a draft is never a firm's to see or a send's to use: the firm's read shows no wording, the send is refused (no template), and a firm's session reads no draft row though one exists",
    draft1.status === 200 && draft1.body.state === "Draft" && firmSeesDraft.status === 200 && firmSeesDraft.body.wording?.length === 0 && firmSeesDraft.body.readOnly === true
    && /no email template/.test(sentNone.error ?? "") && sql(`select count(*) from plat_template_draft`) === "1" && firmDraftRows.join() === "0", { draft1, firmSeesDraft: firmSeesDraft.body, sentNone, firmDraftRows });
  const pub1 = await call(base, "POST", `${E}/publish`, { token: ownerT, body: { channel: "EMAIL", language: "en", note: "Sample: first wording", expectedVersion: 0, draft: draft1.body.draft } });
  const draftsAfterPublish = sql(`select count(*) from plat_template_draft where key = '${email.key}'`);
  const sent1 = await send(email.key, { firm_name: "Maple", sign_in_link: "https://example.test/x" });
  const draft2 = await call(base, "PUT", `${E}/draft`, { token: ownerT, body: { ...words1, body: "Version two. Sign in: {{ sign_in_link }}" } });
  const sentWhileDraft = await send(email.key, { firm_name: "Maple", sign_in_link: "https://example.test/x" });
  const firmWhileDraft = await call(base, "GET", `/api/platform/global-templates/${email.key}`, { token: firmA });
  ok("PF-120 T3 pass (SA-5-21): Publish makes the draft version 1 and the next send uses it; a new draft on top changes nothing a firm reads or a send uses (still version 1); the draft is gone once published",
    pub1.status === 200 && pub1.body.version === 1 && draftsAfterPublish === "0" && sent1.version === 1 && draft2.status === 200 && sentWhileDraft.version === 1 && firmWhileDraft.body.wording?.[0]?.body === "Version one. Sign in: {{ sign_in_link }}",
    { pub1: pub1.body, draftsAfterPublish, sent1, sentWhileDraft, firmWhileDraft: firmWhileDraft.body.wording });
  const pub2 = await call(base, "POST", `${E}/publish`, { token: ownerT, body: { channel: "EMAIL", language: "en", note: "Sample: second wording", expectedVersion: 1, draft: draft2.body.draft } });
  const sent2 = await send(email.key, { firm_name: "Maple", sign_in_link: "https://example.test/x" });
  const opened = await call(base, "GET", E, { token: ownerT });
  const states = (opened.body.versions ?? []).map((v) => `${v.version}:${v.state}`).join(",");
  ok("PF-120 T3 pass (SA-5-22) and T7 pass (SA-5-61): publishing version 2 makes it Published and version 1 Superseded; the very next send uses version 2, with no notice",
    pub2.status === 200 && pub2.body.version === 2 && pub2.body.superseded === 1 && states === "2:Published,1:Superseded" && sent2.version === 2 && versionsOf(email.key) === "1,2", { pub2: pub2.body, states, sent2 });
  ok("PF-120 T7 fail: the send before version 2 was published used version 1, not the newer draft", sentWhileDraft.version === 1 && sent2.version !== sentWhileDraft.version);
  const note2 = sql(`select n.author || '|' || n.author_name || '|' || n.publisher || '|' || n.note || '|' || (n.at is not null) from plat_template_version_note n join msg_template_version v on v.id = n.version_id where n.key = '${email.key}' and v.version = 2`);
  ok("PF-120 pass (SA-5-24): each version keeps its author, publisher, time and change note beside it; the version row itself stays write-once",
    note2 === `staff:${OWNER}|Sample Owner|staff:${OWNER}|Sample: second wording|true` && refusedBySql(`update msg_template_version set body = 'x' where firm_id is null`, /write|never|refused|insufficient/i), note2);
  const stale = await call(base, "PUT", `${E}/draft`, { token: ownerT, body: words1 }).then((d) => call(base, "POST", `${E}/publish`, { token: ownerT, body: { channel: "EMAIL", language: "en", note: "Sample", expectedVersion: 1, draft: d.body.draft } }));
  ok("PF-120 fail (STANDARDS §1 optimistic concurrency): a publish on the version the publisher saw before someone else's → 409 STALE_VERSION, nothing published", stale.status === 409 && stale.body.code === "STALE_VERSION" && versionsOf(email.key) === "1,2", stale.body);

  // -------------------------------------------------------------------------------- T4: SA-5-25's refusals
  const L = `${T}/${library.key}`;
  const tryPublish = async (path: string, token: string, words: Record<string, unknown>, expectedVersion: number, language = "en", channel = "EMAIL") => {
    const d = await call(base, "PUT", `${path}/draft`, { token, body: { channel, language, ...words } });
    if (d.status !== 200) return d;
    return call(base, "POST", `${path}/publish`, { token, body: { channel, language, note: "Sample", expectedVersion, draft: d.body.draft } });
  };
  const r = {
    unknown: await tryPublish(L, pubT, { subject: "Hello", body: "Dear {{ lead_first_name }}, {{ passport_number }}" }, 0),
    channel: await tryPublish(L, pubT, { body: "Hi {{ lead_first_name }}, book here: {{ booking_link }}" }, 0, "en", "WHATSAPP"),
    english: await tryPublish(L, pubT, { subject: "Hello", body: "   " }, 0),
    french: await tryPublish(L, pubT, { subject: "Bonjour", body: "Bonjour {{ lead_first_name }}" }, 0, "fr"),
    mustKeep: await tryPublish(E, ownerT, { subject: "Your firm", body: "No link any more." }, 2),
    publisher: await tryPublish(E, pubT, { subject: "Your firm", body: "Sign in: {{ sign_in_link }}" }, 2),
  };
  const has422 = (x: Res, code: string, field: string, words: RegExp) => x.status === 422 && x.body.code === code && words.test(x.body.fields?.[field] ?? "");
  ok("PF-120 T4 fail (SA-5-25): an unknown field (named), a field not allowed in WhatsApp (named), no English body, French with no English body, an ExpatReady email missing its must-keep field (named) → 422 each with the reason; an ExpatReady email published by a Content publisher → 403 PLATFORM_OWNER_ONLY; no version is written by any",
    has422(r.unknown, "UNKNOWN_FIELD", "body", /\{\{ passport_number \}\} is not a field/) && has422(r.channel, "FIELD_NOT_IN_CHANNEL", "body", /\{\{ booking_link \}\} is not allowed in WhatsApp/)
    && has422(r.english, "NO_ENGLISH_BODY", "body", /English body is missing/) && has422(r.french, "NO_ENGLISH_BODY", "body", /no English body/)
    && has422(r.mustKeep, "MUST_KEEP_MISSING", "body", /must keep \{\{ sign_in_link \}\}/)
    && r.publisher.status === 403 && r.publisher.body.code === "PLATFORM_OWNER_ONLY" && /Platform Owner/.test(r.publisher.body.detail ?? "")
    && versionsOf(library.key) === "" && versionsOf(library.key, "WHATSAPP") === "" && versionsOf(email.key) === "1,2",
    Object.fromEntries(Object.entries(r).map(([k, x]) => [k, [x.status, x.body.code, x.body.fields ?? x.body.detail]])));
  const clean = await tryPublish(L, pubT, { subject: "Welcome", body: "Dear {{ lead_first_name }}, book here: {{ booking_link }}" }, 0);
  const cleanWa = await tryPublish(L, pubT, { body: "Hi {{ lead_first_name }}" }, 0, "en", "WHATSAPP");
  const cleanOwner = await tryPublish(E, ownerT, { subject: "Your firm {{ firm_name }}", body: "Version three. Sign in: {{ sign_in_link }}" }, 2);
  ok("PF-120 T4 pass (SA-5-25): a clean library starter is published by the Content publisher (email and WhatsApp), and a clean ExpatReady email by the Platform Owner",
    clean.status === 200 && clean.body.version === 1 && cleanWa.status === 200 && cleanOwner.status === 200 && cleanOwner.body.version === 3 && versionsOf(email.key) === "1,2,3",
    { clean: clean.body, cleanWa: cleanWa.body, cleanOwner: cleanOwner.body });
  const frenchNow = await tryPublish(L, pubT, { subject: "Bonjour", body: "Bonjour {{ lead_first_name }}" }, 0, "fr");
  ok("PF-120 T4 pass: once the English body is published, the French version publishes", frenchNow.status === 200 && frenchNow.body.version === 1, frenchNow.body);

  // ------------------------------------------------------- review and break round 1 (each finding's fail test)
  // M1 / I1: publish publishes the draft the publisher read, on the version it was written on.
  const mine = await call(base, "PUT", `${L}/draft`, { token: pubT, body: { channel: "EMAIL", language: "en", subject: "Mine", body: "Mine {{ lead_first_name }}" } });
  const theirs = await call(base, "PUT", `${L}/draft`, { token: ownerT, body: { channel: "EMAIL", language: "en", subject: "Theirs", body: "Theirs {{ lead_first_name }}" } });
  const changed = await call(base, "POST", `${L}/publish`, { token: pubT, body: { channel: "EMAIL", language: "en", note: "Sample", expectedVersion: 1, draft: mine.body.draft } });
  const noToken = await call(base, "POST", `${L}/publish`, { token: pubT, body: { channel: "EMAIL", language: "en", note: "Sample", expectedVersion: 1 } });
  ok("PF-120 fail (review I1, break M1): a publish whose draft another person saved after it was read → 409 DRAFT_CHANGED naming them; without the draft token → 422; nothing published",
    mine.status === 200 && theirs.status === 200 && changed.status === 409 && changed.body.code === "DRAFT_CHANGED" && /Sample Owner/.test(changed.body.detail ?? "")
    && noToken.status === 422 && typeof noToken.body.fields?.draft === "string" && versionsOf(library.key) === "1", { changed: changed.body, noToken: noToken.body });
  const theirsPub = await call(base, "POST", `${L}/publish`, { token: pubT, body: { channel: "EMAIL", language: "en", note: "Sample", expectedVersion: 1, draft: theirs.body.draft } });
  ok("PF-120 pass (review I1): the same publish with the token of the draft as it is now publishes that wording", theirsPub.status === 200 && theirsPub.body.version === 2
    && sql(`select v.subject from msg_template_version v join msg_template t on t.id = v.template_id where t.key = '${library.key}' and t.channel = 'EMAIL' and t.language = 'en' and v.version = 2`) === "Theirs", theirsPub.body);
  const old = await call(base, "PUT", `${L}/draft`, { token: pubT, body: { channel: "EMAIL", language: "en", subject: "Old", body: "Old {{ lead_first_name }}" } });
  const libBack = await call(base, "POST", `${L}/rollback`, { token: pubT, body: { channel: "EMAIL", language: "en", version: 1, expectedVersion: 2, reason: "Sample: back" } });
  const outdated = await call(base, "POST", `${L}/publish`, { token: pubT, body: { channel: "EMAIL", language: "en", note: "Sample", expectedVersion: 3, draft: old.body.draft } });
  ok("PF-120 fail (break M1): a draft written on version 2, published after a rollback made version 3 → 409 DRAFT_OUTDATED; the rollback's version stays the one sent",
    libBack.status === 200 && libBack.body.version === 3 && outdated.status === 409 && outdated.body.code === "DRAFT_OUTDATED" && versionsOf(library.key) === "1,2,3", { libBack: libBack.body, outdated: outdated.body });
  // B1: a key the platform already sends under cannot be catalogued (a Content publisher would otherwise rewrite it).
  sql(`insert into msg_template (id, firm_id, owner, key, kind, channel, language, updated_at) values (gen_random_uuid(), null, 'PLATFORM', 'platform.pf120_check.incident', 'platform', 'EMAIL', 'en', now())`);
  const hijack = await call(base, "POST", T, { token: pubT, body: { ...library, key: "platform.pf120_check.incident" } });
  ok("PF-120 fail (break B1): cataloguing a key the platform already sends wording under → 409 PLATFORM_WORDING_EXISTS, no entry, no draft or version possible",
    hijack.status === 409 && hijack.body.code === "PLATFORM_WORDING_EXISTS" && sql(`select count(*) from plat_template_catalogue where key = 'platform.pf120_check.incident'`) === "0", hijack.body);
  // m1: two creates of one key at once: one 201, the rest 409, never a 500.
  const race = await Promise.all(Array.from({ length: 6 }, () => call(base, "POST", T, { token: pubT, body: { ...library, key: "sales.pf120_check.race" } })));
  ok("PF-120 fail (break m1): six creates of one key at once → one 201 and five 409 KEY_TAKEN, no 500",
    race.filter((x) => x.status === 201).length === 1 && race.filter((x) => x.status === 409 && x.body.code === "KEY_TAKEN").length === 5, race.map((x) => [x.status, x.body.code]));
  // m2, m3, m5: names a JavaScript object already has, control characters, an ExpatReady email without email.
  const bad = {
    proto: await call(base, "POST", T, { token: ownerT, body: { ...library, key: "sales.pf120_check.m2a", fields: JSON.parse('{"__proto__": ["EMAIL"], "lead_first_name": ["EMAIL"]}') } }),
    ctor: await call(base, "POST", T, { token: ownerT, body: { ...email, key: "platform.pf120_check.m2b", mustKeep: ["constructor"] } }),
    nulName: await call(base, "POST", T, { token: ownerT, body: { ...library, key: "sales.pf120_check.m3", name: "Sample\u0000x" } }),
    nulBody: await call(base, "PUT", `${L}/draft`, { token: pubT, body: { channel: "EMAIL", language: "en", subject: "x", body: "Hi\u0000 {{ lead_first_name }}" } }),
    waOnly: await call(base, "POST", T, { token: ownerT, body: { ...email, key: "platform.pf120_check.m5", channels: ["WHATSAPP"], fields: { firm_name: ["WHATSAPP"], sign_in_link: ["WHATSAPP"] } } }),
  };
  const fresh = await call(base, "PUT", `${L}/draft`, { token: pubT, body: { channel: "EMAIL", language: "en", subject: "Fresh", body: "Fresh {{ lead_first_name }}" } });
  const notes = await Promise.all(["\u200b", " \u200b\u2028 ", "\u0000\u00ad"].map((note) => call(base, "POST", `${L}/publish`, { token: pubT, body: { channel: "EMAIL", language: "en", note, expectedVersion: 3, draft: fresh.body.draft } })));
  ok("PF-120 fail (break m2, m3, m4, m5): a field named __proto__ or constructor, a NUL in a name or draft body, a note of invisible or control characters only, an ExpatReady email without the email channel → 422 each, never 500; nothing written",
    Object.values(bad).every((x) => x.status === 422) && notes.every((x) => x.status === 422 && typeof x.body.fields?.note === "string")
    && sql(`select count(*) from plat_template_catalogue where key like '%pf120_check.m%'`) === "0" && versionsOf(library.key) === "1,2,3",
    { bad: Object.fromEntries(Object.entries(bad).map(([k, x]) => [k, [x.status, x.body.code, x.body.fields ?? x.body.detail]])), notes: notes.map((x) => [x.status, x.body.fields]) });

  // ----------------------------------------------------------------------------------------- T5: rollback
  const rbPub = await call(base, "POST", `${E}/rollback`, { token: pubT, body: { channel: "EMAIL", language: "en", version: 1, expectedVersion: 3, reason: "Sample: back to the first wording" } });
  const rbNoReason = await call(base, "POST", `${E}/rollback`, { token: ownerT, body: { channel: "EMAIL", language: "en", version: 1, expectedVersion: 3 } });
  const rbNone = await call(base, "POST", `${E}/rollback`, { token: ownerT, body: { channel: "EMAIL", language: "en", version: 9, expectedVersion: 3, reason: "Sample" } });
  ok("PF-120 T5 fail (SA-5-24): an ExpatReady email's rollback by a Content publisher → 403 PLATFORM_OWNER_ONLY; without a reason → 422 naming reason; to a version that does not exist → 404; nothing published",
    rbPub.status === 403 && rbPub.body.code === "PLATFORM_OWNER_ONLY" && rbNoReason.status === 422 && typeof rbNoReason.body.fields?.reason === "string" && rbNone.status === 404 && versionsOf(email.key) === "1,2,3",
    { rbPub: rbPub.body, rbNoReason: rbNoReason.body, rbNone: rbNone.body });
  const rb = await call(base, "POST", `${E}/rollback`, { token: ownerT, body: { channel: "EMAIL", language: "en", version: 1, expectedVersion: 3, reason: "Sample: back to the first wording" } });
  const sentRb = await send(email.key, { firm_name: "Maple", sign_in_link: "https://example.test/x" });
  const v4 = sql(`select v.body || '|' || n.rollback_of || '|' || n.note from msg_template_version v join msg_template t on t.id = v.template_id join plat_template_version_note n on n.version_id = v.id where t.key = '${email.key}' and v.version = 4`);
  const libRb = await call(base, "POST", `${L}/rollback`, { token: pubT, body: { channel: "EMAIL", language: "en", version: 3, expectedVersion: 3, reason: "Sample" } });
  ok("PF-120 T5 pass (SA-5-24): the Platform Owner's rollback writes version 4 holding version 1's wording, the reason and rollback_of 1 (versions 1-3 unchanged), and the next send uses it; rolling back to the published version → 409 SAME_VERSION",
    rb.status === 200 && rb.body.version === 4 && rb.body.rollbackOf === 1 && v4 === "Version one. Sign in: {{ sign_in_link }}|1|Sample: back to the first wording" && sentRb.version === 4
    && versionsOf(email.key) === "1,2,3,4" && libRb.status === 409 && libRb.body.code === "SAME_VERSION", { rb: rb.body, v4, sentRb, libRb: libRb.body });

  // ------------------------------------------------------------------- T6: the firm's read-only view (SA-5-50)
  const firmCalls = await Promise.all([["PUT", ""], ["POST", "/reset"], ["POST", "/switch-off"]].map(([m, p]) => call(base, m, `/api/platform/global-templates/${email.key}${p}`, { token: firmA })));
  const firmRead = await call(base, "GET", `/api/platform/global-templates/${email.key}`, { token: firmA });
  const firmLib = await call(base, "PUT", `/api/platform/global-templates/${library.key}`, { token: firmA });
  ok("PF-120 T6 fail (SA-5-50): a firm Owner's edit, reset and switch-off of an ExpatReady email → 403 EXPATREADY_OWNED each, in words",
    firmCalls.every((x) => x.status === 403 && x.body.code === "EXPATREADY_OWNED" && /ExpatReady-owned email/.test(x.body.detail ?? "")), firmCalls.map((x) => [x.status, x.body.code]));
  ok("PF-120 T6 pass (SA-5-50, SA-5-4): the firm reads the ExpatReady email read-only (readOnly, no edit) with only its published wording, version 4; a library starter is not refused as ExpatReady-owned (409: change it in the firm's templates)",
    firmRead.status === 200 && firmRead.body.readOnly === true && firmRead.body.canEdit === false && firmRead.body.wording?.length === 1 && firmRead.body.wording?.[0]?.version === 4 && firmLib.status === 409 && firmLib.body.code === "USE_FIRM_TEMPLATES",
    { firmRead: firmRead.body, firmLib: firmLib.body });
  const firmCopy = refusedBySql(`insert into msg_template (id, firm_id, owner, key, kind, channel, language, updated_at) values (gen_random_uuid(), '${A}', 'FIRM', '${email.key}', 'x', 'EMAIL', 'en', now())`, /ExpatReady-owned email/);
  sql(`insert into msg_template (id, firm_id, owner, key, kind, channel, language, updated_at) values (gen_random_uuid(), '${A}', 'FIRM', 'sales.pf120_check.own', 'library', 'EMAIL', 'en', now())`);
  const becomeOwned = await call(base, "POST", T, { token: ownerT, body: { ...email, key: "sales.pf120_check.own" } });
  ok("PF-120 T6 fail (SA-5-50, database): a firm's own template of an ExpatReady email's key is refused; a key a firm already has its own template of cannot become an ExpatReady email (409 FIRM_COPY_EXISTS); another key's firm template is allowed",
    firmCopy && becomeOwned.status === 409 && becomeOwned.body.code === "FIRM_COPY_EXISTS", { firmCopy, becomeOwned: becomeOwned.body });
  // break m6: the catalogue's insert, still uncommitted, holds the key's lock: a firm copy made meanwhile waits for it, then is refused.
  const raceKey = "platform.pf120_check.raced";
  const racer = owner.$transaction(async (tx) => {
    await tx.$executeRawUnsafe(`insert into plat_template_catalogue (key, name, kind, owning_module, recipient, priority, release, channels, default_purpose, fields, must_keep, created_by, created_by_name) values ('${raceKey}', 'Sample', 'EXPATREADY_EMAIL', 'platform', 'Firm Owner', 'MUST', 'R1', '{EMAIL}', 'TRANSACTIONAL', '{}', '{}', 'staff:${OWNER}', 'Sample Owner')`);
    await new Promise((res) => setTimeout(res, 1500));
  });
  await new Promise((res) => setTimeout(res, 300));
  const copyWhile = await new Promise<{ status: number | null; stderr: string }>((res) => {   // not spawnSync: the holding transaction must go on
    const c = spawn(join(BIN, "psql"), [urlOf(DB), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-c", `insert into msg_template (id, firm_id, owner, key, kind, channel, language, updated_at) values (gen_random_uuid(), '${A}', 'FIRM', '${raceKey}', 'x', 'EMAIL', 'en', now())`], { timeout: 10_000 });
    let stderr = ""; c.stderr.on("data", (d) => { stderr += String(d); }); c.on("close", (status) => res({ status, stderr }));
  });
  await racer;
  ok("PF-120 fail (break m6): a firm's copy inserted while an ExpatReady email of its key is being catalogued waits for it and is refused; no firm copy exists",
    copyWhile.status !== 0 && /ExpatReady-owned email/.test(copyWhile.stderr) && sql(`select count(*) from msg_template where key = '${raceKey}' and firm_id is not null`) === "0", copyWhile.stderr);

  // ------------------------------------------------------------- T8: "Send me a test" (part 3a, SA-5-78, P-916)
  const TS = "/api/system/templates/:key/test-send", tKey = "sales.pf120_check.test", TT = `${T}/${tKey}`;
  const created8 = await call(base, "POST", T, { token: pubT, body: { ...library, key: tKey, name: "Sample test welcome", fields: { lead_first_name: ["EMAIL", "WHATSAPP"] } } });
  const pubEmail = `publisher.pf120@expatready.example`;
  const outbox = (where: string) => Number(sql(`select count(*) from msg_outbox where ${where}`));
  const firmRows0 = outbox("firm_id is not null"), mine0 = outbox(`address = '${pubEmail}'`);
  const nothing = await call(base, "POST", `${TT}/test-send`, { token: pubT, body: { channel: "EMAIL", language: "en" } });
  ok("PF-120 T8 fail: a test with no saved draft and nothing published → 409 NOTHING_TO_SEND, one REFUSED line, nothing sent",
    created8.status === 201 && nothing.status === 409 && nothing.body.code === "NOTHING_TO_SEND" && lines("REFUSED", TS, PUB) === 1 && outbox(`address = '${pubEmail}'`) === mine0, { created8: created8.body, nothing: nothing.body });
  const d8 = await call(base, "PUT", `${TT}/draft`, { token: pubT, body: { channel: "EMAIL", language: "en", subject: "Hello {{ lead_first_name }}", body: "Hi {{ lead_first_name }}, welcome." } });
  const sent8 = await call(base, "POST", `${TT}/test-send`, { token: pubT, body: { channel: "EMAIL", language: "en" } });
  const row8 = sql(`select concat_ws('|', audience, coalesce(firm_id::text, '-'), state, class) from msg_outbox where address = '${pubEmail}' order by created_at desc limit 1`);
  const id8 = sql(`select id from msg_outbox where address = '${pubEmail}' order by created_at desc limit 1`);
  const job8 = testJobs.jobs.filter((j) => (j.payload as { outboxId?: string }).outboxId === id8);
  ok("PF-120 T8 pass: \"Send me a test\" sends the saved draft to the caller's own address only, \"[Test]\" with Sample values, as a platform account email (no firm), dispatched after the commit (one platform send job, no firm); one ALLOWED line; no firm's outbox row; the line holds neither the wording nor the address",
    d8.status === 200 && sent8.status === 200 && sent8.body.sentTo === pubEmail && sent8.body.sent === "draft" && sent8.body.state === "QUEUED" && sent8.body.subject === "[Test] Hello Sample lead_first_name"
    && outbox(`address = '${pubEmail}'`) === mine0 + 1 && row8 === "PLATFORM_ACCOUNT|-|QUEUED|TRANSACTIONAL" && job8.length === 1 && (job8[0].payload as { platform?: boolean }).platform === true && lines("ALLOWED", TS, PUB) === 1 && outbox("firm_id is not null") === firmRows0
    && sql(`select count(*) from plat_system_audit where route = '${TS}' and (target::text like '%${pubEmail}%' or target::text like '%welcome%')`) === "0", { d8: d8.body, sent8: sent8.body, row8, jobs: job8.length });
  const typed = await call(base, "POST", `${TT}/test-send`, { token: pubT, body: { channel: "EMAIL", language: "en", to: "someone.else@example.com" } });
  const noKey = await call(base, "POST", `${TT}/test-send`, { token: supportT, body: { channel: "EMAIL", language: "en" } });
  const unknownKey = await call(base, "POST", `${T}/sales.pf120_check.none/test-send`, { token: pubT, body: { to: "x" } });
  ok("PF-120 T8 fail: a body naming an address is refused 422 (nothing sent to it); no test-send key (Support) → 403 with one REFUSED line; an unknown key → 404 before the body; still one email to the caller",
    typed.status === 422 && outbox(`address = 'someone.else@example.com'`) === 0 && noKey.status === 403 && lines("REFUSED", TS, SUPPORT) === 1 && unknownKey.status === 404 && unknownKey.body.code === "NOT_FOUND"
    && outbox(`address = '${pubEmail}'`) === mine0 + 1, { typed: typed.body, noKey: [noKey.status, noKey.body.code], unknownKey: unknownKey.body });
  await call(base, "PUT", `${TT}/draft`, { token: pubT, body: { channel: "EMAIL", language: "en", subject: "Hello", body: "Hi {{ passport_number }}" } });
  const bad8 = await call(base, "POST", `${TT}/test-send`, { token: pubT, body: { channel: "EMAIL", language: "en" } });
  await call(base, "PUT", `${TT}/draft`, { token: pubT, body: { channel: "WHATSAPP", language: "en", body: "Hi {{ lead_first_name }}" } });
  const wa8 = await call(base, "POST", `${TT}/test-send`, { token: pubT, body: { channel: "WHATSAPP", language: "en" } });
  ok("PF-120 T8 fail/pass: a draft Publish would refuse is refused for a test in the same words (422 UNKNOWN_FIELD, nothing sent); a WhatsApp template's test goes to the caller by email, labelled",
    bad8.status === 422 && bad8.body.code === "UNKNOWN_FIELD" && /\{\{ passport_number \}\} is not a field/.test(bad8.body.fields?.body ?? "")
    && wa8.status === 200 && wa8.body.subject === "[Test] WhatsApp: Sample test welcome" && outbox(`address = '${pubEmail}'`) === mine0 + 2, { bad8: bad8.body, wa8: wa8.body });

  // Review r1 I1: after Publish there is no draft, so a test sends the newest published version.
  await call(base, "PUT", `${TT}/draft`, { token: pubT, body: { channel: "EMAIL", language: "en", subject: "Published {{ lead_first_name }}", body: "Hi {{ lead_first_name }}, v1." } });
  const tok8 = (await call(base, "GET", TT, { token: pubT })).body as { drafts?: { channel: string; language: string; draft: string }[] };
  const pub8 = await call(base, "POST", `${TT}/publish`, { token: pubT, body: { channel: "EMAIL", language: "en", note: "Sample", expectedVersion: 0, draft: tok8.drafts?.find((d) => d.channel === "EMAIL" && d.language === "en")?.draft } });
  const fromVersion = await call(base, "POST", `${TT}/test-send`, { token: pubT, body: { channel: "EMAIL", language: "en" } });
  // Breaker r1 M1: French with no published English is refused for a test as Publish refuses it.
  await call(base, "PUT", `${TT}/draft`, { token: pubT, body: { channel: "WHATSAPP", language: "fr", body: "Bonjour {{ lead_first_name }}" } });
  const frNoEn = await call(base, "POST", `${TT}/test-send`, { token: pubT, body: { channel: "WHATSAPP", language: "fr" } });
  // Breaker r1 m2: a subject over 200 characters once filled is refused, never cut without a word.
  await call(base, "PUT", `${TT}/draft`, { token: pubT, body: { channel: "EMAIL", language: "en", subject: `${"a".repeat(185)} {{ lead_first_name }}`, body: "Hi" } });
  const long8 = await call(base, "POST", `${TT}/test-send`, { token: pubT, body: { channel: "EMAIL", language: "en" } });
  ok("PF-120 T8 pass/fail: with no draft a test sends the newest published version (its number and wording); French with no published English is refused 422 NO_ENGLISH_BODY as Publish refuses it; a filled subject over 200 characters is refused 422",
    pub8.status === 200 && fromVersion.status === 200 && fromVersion.body.sent === 1 && fromVersion.body.subject === "[Test] Published Sample lead_first_name"
    && frNoEn.status === 422 && frNoEn.body.code === "NO_ENGLISH_BODY" && long8.status === 422 && /at most 200/.test(long8.body.fields?.subject ?? "") && outbox(`address = '${pubEmail}'`) === mine0 + 3,
    { pub8: pub8.body, fromVersion: fromVersion.body, frNoEn: frNoEn.body, long8: long8.body });

  // Review r2 Nit 1, breaker r2 m1: the limit counts as the real send counts (string length), so 89 emoji (178, saved at 199) and a
  // Sample field fill past 200 and are refused, though they are fewer than 200 characters to the eye.
  const emojiDraft = await call(base, "PUT", `${TT}/draft`, { token: pubT, body: { channel: "EMAIL", language: "en", subject: `${"\u{1F600}".repeat(89)} {{ lead_first_name }}`, body: "Hi" } });
  const emoji8 = await call(base, "POST", `${TT}/test-send`, { token: pubT, body: { channel: "EMAIL", language: "en" } });
  // Breaker r2 m2: the cut for "[Test] " keeps an accent with its letter (e + combining acute is one character).
  const accentDraft = await call(base, "PUT", `${TT}/draft`, { token: pubT, body: { channel: "EMAIL", language: "en", subject: `${"a".repeat(192)}e\u0301b`, body: "Hi" } });
  const accent8 = await call(base, "POST", `${TT}/test-send`, { token: pubT, body: { channel: "EMAIL", language: "en" } });
  // Review r2 Nit 2: with two published versions a test sends the newest (2), not the first.
  await call(base, "PUT", `${TT}/draft`, { token: pubT, body: { channel: "EMAIL", language: "en", subject: "Second {{ lead_first_name }}", body: "Hi {{ lead_first_name }}, v2." } });
  const tok8b = (await call(base, "GET", TT, { token: pubT })).body as { drafts?: { channel: string; language: string; draft: string }[] };
  const pub8b = await call(base, "POST", `${TT}/publish`, { token: pubT, body: { channel: "EMAIL", language: "en", note: "Sample", expectedVersion: 1, draft: tok8b.drafts?.find((d) => d.channel === "EMAIL" && d.language === "en")?.draft } });
  const fromV2 = await call(base, "POST", `${TT}/test-send`, { token: pubT, body: { channel: "EMAIL", language: "en" } });
  ok("PF-120 T8 fail/pass: a filled subject over 200 as the real send counts it (emoji) is refused 422; the cut for \"[Test]\" never splits a letter from its accent and stays within 200; with versions 1 and 2 published a test sends version 2",
    emojiDraft.status === 200 && accentDraft.status === 200 && emoji8.status === 422 && /is 201 characters/.test(emoji8.body.fields?.subject ?? "") && /at most 200/.test(emoji8.body.fields?.subject ?? "")
    && accent8.status === 200 && accent8.body.subject === `[Test] ${"a".repeat(192)}` && (accent8.body.subject?.length ?? 999) <= 200
    && pub8b.status === 200 && fromV2.status === 200 && fromV2.body.sent === 2 && fromV2.body.subject === "[Test] Second Sample lead_first_name"
    && outbox(`address = '${pubEmail}'`) === mine0 + 5,
    { emojiDraft: emojiDraft.status, accentDraft: accentDraft.status, emoji8: emoji8.body, accent8: [accent8.status, accent8.body.subject?.length, accent8.body.subject?.slice(-4)], pub8b: pub8b.body, fromV2: fromV2.body });

  // ------------------------------------------------------------------------------------------- who may
  const sup = await Promise.all([["GET", T], ["POST", `${E}/publish`]].map(([m, p]) => call(base, m, p, { token: supportT, body: m === "GET" ? undefined : { channel: "EMAIL", language: "en", note: "x", expectedVersion: 4 } })));
  const firmOnSystem = await call(base, "GET", T, { token: firmA });
  const pubList = await call(base, "GET", T, { token: pubT });
  ok("PF-120 fail/pass (keys): Support (no template key) → 403 on the list and on publish; a firm's token → 403 on our console's routes; the Content publisher lists the catalogue",
    sup.every((x) => x.status === 403) && firmOnSystem.status === 403 && pubList.status === 200 && pubList.body.templates?.length === 6, { sup: sup.map((x) => [x.status, x.body.code]), firm: firmOnSystem.status, pub: pubList.status });
  // The Platform Owner role ends: the next change is refused at once (the keys are read again under the change).
  sql(`update plat_system_role_grant set ended_at = now() where staff_id = '${OWNER}'`);
  const ended = await call(base, "PUT", `${E}/draft`, { token: ownerT, body: words1 });
  ok("PF-120 fail: a staff member whose role ended since sign-in is refused (403 MISSING_PERMISSION) and audited", ended.status === 403 && ended.body.code === "MISSING_PERMISSION" && lines("REFUSED", "/api/system/templates/:key/draft", OWNER) >= 1, ended.body);

  // ------------------------------------------------------------------------------- the database's own rules
  const v1Id = sql(`select v.id from msg_template_version v join msg_template t on t.id = v.template_id where t.key = '${library.key}' and t.channel = 'EMAIL' and t.language = 'en' and v.version = 1`);
  const eV = sql(`select v.id from msg_template_version v join msg_template t on t.id = v.template_id where t.key = '${email.key}' and v.version = 1`);
  ok("PF-120 fail (database): a catalogue entry and a note are never changed or deleted; a note on an ExpatReady email's version naming a non-Owner publisher is refused; a draft in a channel the entry does not have is refused; a firm's session cannot write the catalogue",
    refusedBySql(`update plat_template_catalogue set name = 'x'`, /never changed/) && refusedBySql(`delete from plat_template_version_note`, /never changed/)
    && refusedBySql(`insert into plat_template_version_note (version_id, key, author, author_name, publisher, publisher_name, note) values ('${eV}', '${email.key}', 'staff:${PUB}', 'P', 'staff:${PUB}', 'P', 'x')`, /Platform Owner/)
    && refusedBySql(`insert into plat_template_draft (id, key, channel, language, body, base_version, author, author_name) values (gen_random_uuid(), '${email.key}', 'WHATSAPP', 'en', 'x', 0, 'staff:${PUB}', 'P')`, /not a channel/)
    && refusedBySql(`begin; select set_config('app.firm_id', '${A}', true); insert into plat_template_catalogue (key, name, kind, owning_module, recipient, priority, release, channels, default_purpose, fields, created_by, created_by_name) values ('x.y', 'x', 'LIBRARY', 'x', 'x', 'GOOD', 'R1', '{EMAIL}', 'SERVICE', '{}', 'staff:x', 'x'); commit`, /row-level security/, "xr_app")
    && v1Id.length === 36);

  // ------------------------------------------------------------------------------ the migration and its rollback
  const prior = all.filter((d) => d < NEW);
  ok(`PF-120: the migration has its own stamp, after every one before it (newest before: ${prior.at(-1)})`, all.includes(NEW) && all.filter((d) => d.slice(0, 14) === NEW.slice(0, 14)).length === 1);
  for (const d of prior) psqlFile(EMPTY, join(MIG, d, "migration.sql"));
  sqlOn(EMPTY, `create table if not exists "_prisma_migrations" ("migration_name" text)`);
  const shape = () => sqlOn(EMPTY, `select count(*) from pg_class c where c.relname like 'plat_template_%' and c.relkind = 'r' and c.relforcerowsecurity`)
    + "/" + sqlOn(EMPTY, `select count(*) from pg_proc where proname like 'plat_template_%'`) + "/" + sqlOn(EMPTY, `select count(*) from plat_system_role_permission where permission_key like 'system/template:%'`)
    + "/" + sqlOn(EMPTY, `select count(*) from pg_trigger where tgname = 'pf120_no_firm_copy'`);
  const before = shape();
  psqlFile(EMPTY, join(MIG, NEW, "migration.sql"));
  const applied = shape();
  psqlFile(EMPTY, join(MIG, NEW, "rollback.sql"), true);
  const rolled = shape();
  psqlFile(EMPTY, join(MIG, NEW, "migration.sql"));
  const reapplied = shape();
  ok("PF-120 pass/fail: the migration applies (three forced tables, five functions, twelve key grants, the msg_template trigger), its rollback removes all of it in one transaction, and it applies again",
    before === "0/0/0/0" && applied === "3/5/12/1" && rolled === "0/0/0/0" && reapplied === "3/5/12/1", { before, applied, rolled, reapplied });
  for (const d of all.filter((x) => x > NEW)) psqlFile(EMPTY, join(MIG, d, "migration.sql"));
  sqlOn(EMPTY, `drop table "_prisma_migrations"`);
  mkdirSync(WORK, { recursive: true });
  const cfg = join(WORK, "prisma.config.ts");
  writeFileSync(cfg, `import { defineConfig } from "prisma/config";\nexport default defineConfig({ schema: ${JSON.stringify(SCHEMA)}, migrations: { path: ${JSON.stringify(MIG)} }, datasource: { url: ${JSON.stringify(urlOf(EMPTY))} } });\n`);
  const diff = spawnSync(join(STUDIO, "node_modules", ".bin", "prisma"), ["migrate", "diff", "--config", cfg, "--from-config-datasource", "--to-schema", SCHEMA, "--exit-code"], { cwd: STUDIO, encoding: "utf8" });
  ok("PF-120 pass: prisma migrate diff between the fully migrated database and the schema is empty", diff.status === 0, `${diff.stdout}${diff.stderr}`.slice(0, 800));
} catch (e) {
  fail++; console.log(`FAIL  unexpected error — ${String((e as Error)?.stack ?? e).slice(0, 1500)}`);
} finally {
  for (const a of apps) await a.close().catch(() => undefined);
  await owner.$disconnect().catch(() => undefined);
  rmSync(WORK, { recursive: true, force: true });
  for (const d of [DB, EMPTY]) { try { execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", d]); } catch { /* left for the cleanup tool */ } }
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
