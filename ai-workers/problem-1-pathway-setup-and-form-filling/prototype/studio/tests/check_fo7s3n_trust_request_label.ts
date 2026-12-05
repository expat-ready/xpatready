// FO-7s3n part 1 (R1.60 j_60 W3b; screens/R1.60/rules.md R6, B10; C5 as ruled by Lead B on #1878; AG-6-61, AG-7-39 r10):
// the Needs you item `trust-request` (a deposit request prepared on signing, part a1) gets its words and its page in the
// person's notification list: "Deposit request for <the client>", with the DR- number once sent, linking to
// /money/trust/requests/<id>, only for a reader who may open the request by its own read (key, firm, C5). Through the
// app's own wiring (the trust feature and PF-18n's notifications, PF-4's guard, local sign-in), on requests prepared by a
// real Signed offline (FO-5). Each line a pass and a fail. One scratch database (every migration, the Sample seeds),
// dropped at the end. Fake mail, no network, no model call (US$0). Figures and names Sample.
//   tsx --tsconfig api/tsconfig.json tests/check_fo7s3n_trust_request_label.ts
import "reflect-metadata";
import { Module } from "@nestjs/common";
import { APP_GUARD, APP_INTERCEPTOR, NestFactory } from "@nestjs/core";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { readdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { fakeMail } from "../ports/mail.ts";

const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations");
const BIN = "/opt/homebrew/opt/postgresql@18/bin", PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_fo7s3n_${process.pid}`, URL_ = `postgresql://xr_studio@127.0.0.1:54329/${DB}`;
const WORK = join(STUDIO, "var", `fo7s3n-check-${process.pid}`);

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 500)}` : ""}`); };
const sql = (q: string) => execFileSync(join(BIN, "psql"), [URL_, "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8" }).trim();
const pdf = (s: string) => { const b = Buffer.from(`%PDF-1.4\n% ${s}\n%%EOF\n`); return { bytes: new Uint8Array(b), size: b.length }; };
type Item = { kind: string; item: { kind: string; id: string }; label: string | null; link: string | null };

execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", DB]);
execFileSync(join(BIN, "createdb"), [...PG, DB]);
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: URL_, options: "-c TimeZone=UTC" }) });
let app: { close(): Promise<void> } | null = null;
try {
  for (const d of readdirSync(MIG).filter((x) => /^\d{14}_/.test(x)).sort()) execFileSync(join(BIN, "psql"), [URL_, "-v", "ON_ERROR_STOP=1", "-q", "-f", join(MIG, d, "migration.sql")], { stdio: ["ignore", "ignore", "pipe"] });
  process.env.DATABASE_URL = URL_;
  for (const k of ["PLATFORM_IDENTITY", "PLATFORM_ENVIRONMENT", "PLATFORM_SAMPLE_SEED", "PLATFORM_LOCAL_SECRET", "APP_DATABASE_URL"]) delete process.env[k];
  const { ConfigReadGuard, Db } = await import("../api/src/core.ts");
  const { seedSampleFirms } = await import("../api/src/platform/seed-sample-firms.ts");
  const { seedSampleFirmsFrontOffice } = await import("../api/src/front-office/firm-seed.ts");
  const { PlatformClock } = await import("../api/src/platform/identity/port.ts");
  const { LocalIdentity } = await import("../api/src/platform/identity/local.ts");
  const { IDENTITY_PORT, PlatformIdentity } = await import("../api/src/platform/identity/service.ts");
  const { PlatformGuard } = await import("../api/src/platform/identity/guard.ts");
  const { PlatformIdentityController } = await import("../api/src/platform/identity/routes.ts");
  const { FirmWallsInterceptor } = await import("../api/src/features/platform-firm-walls.ts");
  const { MAIL_PORT } = await import("../api/src/platform/identity/session/mail.ts");
  const trust = (await import("../api/src/features/client-money-trust.ts")).default;
  const notifications = (await import("../api/src/features/platform-notifications.ts")).default;
  const { TrustReads } = await import("../api/src/client-money/trust/reads.ts");
  const { TrustRequestNotificationLabels } = await import("../api/src/client-money/trust/notification-labels.ts");
  const { NotificationLabels } = await import("../api/src/platform/notifications/labels.ts");
  const { MyNotifications } = await import("../api/src/platform/notifications/store.ts");
  const { OFFICE_CLOCK, OfficeClock } = await import("../api/src/platform/settings/offices/clock.ts");
  const { auditEvent, platformAuditWorkspaceId } = await import("../api/src/platform/audit/audit-event.ts");
  const { dutiesOf } = await import("../api/src/platform/identity/keys.ts");
  const { LocalFiles } = await import("../api/src/front-office/files.ts");
  const { buildDocx } = await import("../api/src/front-office/retainers/docx.ts");
  const { Retainers } = await import("../api/src/front-office/retainers/service.ts");
  const { Leads } = await import("../api/src/front-office/sales/leads.ts");
  const { Prospects } = await import("../api/src/front-office/sales/prospects.ts");
  const { ConsentStore } = await import("../api/src/platform/messages/consent/consent-store.ts");
  const { EVERYONE_SEES_ALL, writeSetting } = await import("../api/src/platform/settings.ts");
  const { whatOf } = await import("../web/src/modules/platform/notifications/contract.ts");
  const { clearingConflicts } = await import("./lib/conflict-clear.ts");
  const { withFirm } = await import("../api/src/platform/firm-scope.ts");
  type StaffContext = import("../api/src/platform/identity/keys.ts").StaffContext;
  const clock = new (class extends PlatformClock { override now() { return Date.now(); } })();
  const local = new LocalIdentity("fo7s3n-check-signing-key-0123456789abcdef", () => clock.now());
  const providers = [Db, { provide: APP_GUARD, useClass: ConfigReadGuard }, { provide: PlatformClock, useValue: clock }, { provide: IDENTITY_PORT, useValue: local }, PlatformIdentity, PlatformGuard,
    { provide: APP_GUARD, useExisting: PlatformGuard }, { provide: APP_INTERCEPTOR, useClass: FirmWallsInterceptor }, { provide: MAIL_PORT, useValue: fakeMail() }, { provide: OFFICE_CLOCK, useFactory: (d: InstanceType<typeof Db>) => new OfficeClock(d as never), inject: [Db] }, ...notifications.providers, ...trust.providers];
  @Module({ controllers: [PlatformIdentityController, ...notifications.controllers, ...trust.controllers] as never[], providers: providers as never[] }) class TestApp {}
  const nest = await NestFactory.create(TestApp, { logger: false }); await nest.listen(0, "127.0.0.1"); app = nest;
  const base = `http://127.0.0.1:${(nest.getHttpServer().address() as { port: number }).port}`;
  const call = async (token: string, method: string, path: string, body?: unknown) => {
    const r = await fetch(`${base}/api${path}`, { method, headers: { "content-type": "application/json", authorization: `Bearer ${token}` }, body: body === undefined ? undefined : JSON.stringify(body) });
    const t = await r.text(); let b: unknown = t; try { b = JSON.parse(t); } catch { /* text */ } return { status: r.status, body: b as any };   // eslint-disable-line @typescript-eslint/no-explicit-any -- API answers are read loosely, as in the other checks
  };
  const signIn = async (actorId: string, firmKey: string) => {
    const r = await fetch(`${base}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey, actorId, secondStep: true }) });
    const b = await r.json() as { token?: string }; if (!b.token) throw new Error(JSON.stringify(b)); return b.token;
  };
  const listOf = async (token: string): Promise<Item[]> => ((await call(token, "GET", "/platform/me/notifications/items?size=50")).body?.items ?? []) as Item[];

  await seedSampleFirms(db);
  ok("FO-7s3n setup: the Sample firms have their pipelines", (await seedSampleFirmsFrontOffice(db)).failed.length === 0);
  const A = sql(`select id from platform_firm where key = 'sample-firm'`), B = sql(`select id from platform_firm where key = 'sample-solo'`);
  const ctxOf = (actorId: string, firmKey: string): StaffContext => {
    const [id, firmId] = sql(`select id || '|' || firm_id from platform_staff where actor_id = '${actorId}'`).split("|");
    const roles = sql(`select string_agg(role::text, ',') from platform_role_grant where staff_id = '${id}'`).split(",");
    const keys = sql(`select string_agg(distinct permission_key, ',') from platform_role_permission where role::text = any(string_to_array('${roles.join(",")}', ','))`).split(",");
    return { staffId: id, firmId, firmKey, roles, keys, duties: dutiesOf(new Set(keys)), authTime: 0, via: "local" };
  };
  const R = ctxOf("user-R", "sample-firm"), S = ctxOf("user-S", "sample-solo");
  await writeSetting(db, { firmId: A, key: EVERYONE_SEES_ALL.key, value: true, by: "system:test", workspaceId: await platformAuditWorkspaceId(db as never) });
  for (const f of [A, B]) sql(`insert into money_payment_settings (firm_id, updated_by, updated_at) values ('${f}', 'seed:FO-7s3n', now())`);
  sql(`update money_payment_settings set tax_registered = true, tax_number = '123456789RT0001', trust_details = 'Trust account (Sample FO-7s3n): transit 00011, institution 001, account 1234567' where firm_id = '${A}';
       update platform_firm set business_address = coalesce(business_address, '{}'::jsonb) || '{"province_state": "ON"}'::jsonb where id = '${A}'`);
  // user-R: firm A's Owner; user-S: firm B's Owner.
  const tR = await signIn("user-R", "sample-firm"), tS = await signIn("user-S", "sample-solo");
  ok("FO-7s3n setup: firm A's Owner answers trust YES through the route", (await call(tR, "PUT", "/front-office/money/trust/answer", { answer: "YES" })).status === 200);

  // Requests are prepared by a real Signed offline (FO-5); the trust feature armed the listener, with PF-18n's port bound.
  const files = new LocalFiles(join(WORK, "files"));
  const svc = new Retainers(db, files, { now: () => Date.now() });
  clearingConflicts(db, { retainers: Retainers.prototype, prospects: Prospects.prototype });
  const salesPorts = { audit: auditEvent, consent: new ConsentStore(auditEvent), publicOrigin: "http://localhost:4400" };
  const leads = new Leads(db, salesPorts), pros = new Prospects(db, salesPorts);
  const tpl = await svc.uploadTemplate(R, { name: "FO-7s3n retainer (Sample)" }, { bytes: buildDocx(["Client {client.name}", "{#fees}", "{label}: {amount}", "{/fees}"]), size: 1000 });
  let n = 0;
  const prepared = async (given: string) => {
    const l = (await leads.add(R, { requestId: randomUUID(), givenNames: given, familyName: "Sample", email: `${given.toLowerCase()}${++n}@example.com`, source: "Phone call" })) as { id: string; person: { id: string } };
    const rid = (await svc.draft(R, (await pros.engage(R, l.id)).id, { templateId: tpl.id, fees: [{ label: "Deposit on signing", amountMinor: 100000, when: "ON_SIGNING" }] })).id;
    await svc.send(R, rid, { expectedVersion: 1 });
    await withFirm(A, () => svc.signedOffline(R, rid, { expectedVersion: "1", reason: "Signed at the office" }, pdf(`fo7s3n ${given}`)));   // in the firm's own scope, as a request runs it (the Needs you item is written there)
    const qid = sql(`select coalesce(string_agg(q.id::text, ','), '') from money_trust_request q join fo_retainer_version v on v.id = q.retainer_version_id where v.retainer_id = '${rid}'`);
    return { qid, personId: l.person.id, owner: sql(`select coalesce(string_agg(staff_id::text, ','), '') from msg_notification where item_kind = 'trust-request' and item_id = '${qid}'`) };
  };
  const ada = await prepared("Ada"), ben = await prepared("Ben");
  ok("FO-7s3n setup: Ada's and Ben's paper signatures each prepared one request and one trust-request item, to firm A's Owner", !!ada.qid && !!ben.qid && ada.owner === R.staffId && ben.owner === R.staffId, { ada, ben, R: R.staffId });

  // ------------------------------------------------------------- 1: the file owner sees the client's name and the page
  const mine = await listOf(tR), adaRow = mine.find((i) => i.item.kind === "trust-request" && i.item.id === ada.qid);
  ok("FO-7s3n 1 pass: the file owner's list carries Ada's trust-request row as \"Deposit request for Ada Sample\", linking to /money/trust/requests/<id>",
    adaRow?.kind === "deposit-request-prepared" && adaRow.label === "Deposit request for Ada Sample" && adaRow.link === `/money/trust/requests/${ada.qid}`, adaRow ?? mine);
  ok("FO-7s3n 1 pass: the label holds no amount and no email (AG-7-39 r10)", !!adaRow?.label && !/\d{3}|@|CAD/.test(adaRow.label), adaRow);
  const keyless = new NotificationLabels(); new TrustRequestNotificationLabels(db, nest.get(TrustReads), keyless).onModuleInit();
  const noKey = await withFirm(A, () => keyless.of({ ...R, keys: R.keys.filter((k) => k !== "agent/invoice:show") }, [{ kind: "trust-request", id: ada.qid }]));
  const withKey = await withFirm(A, () => keyless.of(R, [{ kind: "trust-request", id: ada.qid }]));
  ok("FO-7s3n 1 fail: the same reader without the request read's key (agent/invoice:show) gets no name and no link (with the key, in the same scope, it is named)", noKey.size === 0 && withKey.size === 1, { noKey: [...noKey], withKey: [...withKey] });

  // ------------------------------------------------------------- 2: outside the request's C5 view → label null, link null; the row stays
  const scoped = (s: { cases: string[]; parties: string[] }) => { const l = new NotificationLabels(); new TrustRequestNotificationLabels(db, new TrustReads(db, async () => s), l).onModuleInit(); return l; };
  const store = new MyNotifications(db);
  const listWith = async (l: InstanceType<typeof NotificationLabels>) => (await withFirm(A, () => store.list(A, R.staffId, { size: 50 }, (items) => l.of(R, items)))).items as Item[];
  const outside = (await listWith(scoped({ cases: [], parties: [ben.personId] }))).find((i) => i.item.id === ada.qid);
  ok("FO-7s3n 2 fail (C5): a staff member whose money view does not hold Ada gets label null, link null for her request, and the row stays",
    !!outside && outside.label === null && outside.link === null, outside);
  const inside = (await listWith(scoped({ cases: [], parties: [ada.personId] }))).find((i) => i.item.id === ada.qid);
  ok("FO-7s3n 2 pass (C5): the same reader with Ada in their view sees her name and the request's page (the view, not the role, decides)",
    inside?.label === "Deposit request for Ada Sample" && inside.link === `/money/trust/requests/${ada.qid}`, inside);

  // ------------------------------------------------------------- 3: firm B's reader is never given firm A's request
  const firmBLabels = await withFirm(B, () => nest.get(NotificationLabels).of(S, [{ kind: "trust-request", id: ada.qid }]));   // in the reader's own firm scope, as the route runs it
  const firmBList = await listOf(tS);
  ok("FO-7s3n 3 fail (PF-12): firm B's Owner asking for firm A's request id gets no label; firm B's own list holds no trust-request row",
    firmBLabels.size === 0 && !firmBList.some((i) => i.item.kind === "trust-request"), { labels: [...firmBLabels], list: firmBList });
  const firmALabels = await withFirm(A, () => nest.get(NotificationLabels).of(R, [{ kind: "trust-request", id: ada.qid }]));
  ok("FO-7s3n 3 pass: firm A's Owner asking for the same id is given it", firmALabels.get(`trust-request|${ada.qid}`)?.label === "Deposit request for Ada Sample", [...firmALabels]);

  // ------------------------------------------------------------- 4: a sent request shows its DR- number; a prepared one none
  const sent = await call(tR, "POST", `/front-office/money/trust/requests/${ada.qid}/send`, {});
  const num = sql(`select coalesce(number, '') from money_trust_request where id = '${ada.qid}'`);
  const after = await listOf(tR), adaSent = after.find((i) => i.item.id === ada.qid), benPrep = after.find((i) => i.item.id === ben.qid);
  ok("FO-7s3n 4 pass: once sent, Ada's row reads \"Deposit request for Ada Sample, DR-n\" with the database's number",
    sent.status === 200 && /^DR-\d+$/.test(num) && adaSent?.label === `Deposit request for Ada Sample, ${num}` && adaSent.link === `/money/trust/requests/${ada.qid}`, { sent: sent.status, num, adaSent });
  ok("FO-7s3n 4 fail: Ben's request, still prepared, carries no DR- number", benPrep?.label === "Deposit request for Ben Sample" && !/DR-/.test(benPrep.label), benPrep);

  // ------------------------------------------------------------- 5: a labeller that throws leaves the row unlabelled; the list answers
  const broken = new NotificationLabels(); broken.register("trust-request", async () => { throw new Error("boom (FO-7s3n check)"); });
  const brokenRows = await listWith(broken), adaBroken = brokenRows.find((i) => i.item.id === ada.qid);
  ok("FO-7s3n 5 fail: a trust-request labeller that throws leaves Ada's row with label null, link null", !!adaBroken && adaBroken.label === null && adaBroken.link === null, adaBroken);
  ok("FO-7s3n 5 pass: the list still answers every row (Ada's and Ben's)", brokenRows.some((i) => i.item.id === ben.qid) && brokenRows.length === after.length, brokenRows.length);
  let twice = "";
  try { new TrustRequestNotificationLabels(db, nest.get(TrustReads), nest.get(NotificationLabels)).onModuleInit(); } catch (e) { twice = String((e as Error).message); }
  ok("FO-7s3n 5 fail: the app registered one trust-request labeller at start-up; a second is refused (one module owns the kind)", /already has its labeller/.test(twice), twice);

  // ------------------------------------------------------------- 6: the bell's words for the kind
  ok("FO-7s3n 6 pass: the bell says \"A deposit request is waiting for you\" for deposit-request-prepared", whatOf("deposit-request-prepared") === "A deposit request is waiting for you");
  ok("FO-7s3n 6 fail: it never falls back to \"Something needs you\" for this kind (an unknown kind still does)", whatOf("deposit-request-prepared") !== "Something needs you" && whatOf("no-such-kind") === "Something needs you");
} catch (e) {
  fail++;
  console.log(`FAIL  FO-7s3n: the check stopped — ${String((e as Error)?.stack ?? e).slice(0, 1500)}`);
} finally {
  await app?.close().catch(() => undefined);
  await db.$disconnect();
  try { execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]); } catch { /* the prune tool drops it */ }
  rmSync(WORK, { recursive: true, force: true });
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
