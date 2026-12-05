// R1.60 part b (product/screens/R1.60/rules.md R12-R14, B4, R16, cases 12-14; gap G3; AG-6-61 §5.12-§5.14, AG05-D4(5),
// MS-D20(17), MS-D6; Lead 4 approved the shape on #3371, 25 Nov; Lead 14 started part b, 1 Dec):
// * R13: a retainer signed before the Owner answers trust Yes gets its deposit request when the Owner answers Yes (one
//   PREPARED request, Ask me first, a Needs you item, by the Owner), unless its deposit row is already billed or it already
//   has a request; Yes again writes none. Through the app's own route (PUT …/trust/answer, the trust feature as the app
//   wires it, PF-4's guard, local sign-in), on retainers signed by a real Signed offline (FO-5).
// * R12: ClientMoneyDepositPort.depositReceived: false for a PREPARED request, true after a trust deposit on it, false
//   again once that deposit is reversed, false for another firm; fake and adapter pass one contract.
// * R14: a signed amendment version with an "On signing" row prepares its own request, keyed by its own version.
// * G3: SignedRetainersPort's fake and adapter pass one contract.
// Each case a pass and a fail. One scratch database (every migration, the Sample seeds), dropped at the end. Fake mail,
// a fake NotificationPort, no network, no model call (US$0). Figures Sample (Ontario 13 %).
// Legal reading (a deposit is money held in trust): Unconfirmed: no counsel. Tax: Sample; Unconfirmed: no accountant.
//   tsx --tsconfig api/tsconfig.json tests/check_r160_deposit_catch_up.ts
import "reflect-metadata";
import { Module } from "@nestjs/common";
import { APP_GUARD, APP_INTERCEPTOR, NestFactory } from "@nestjs/core";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { readdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { fakeDepositReceived, type ClientMoneyDepositPort } from "../ports/client-money.ts";
import { runContract } from "../ports/contracts/contract.ts";
import { clientMoneyDepositPortContract, type ClientMoneyDepositHarness } from "../ports/contracts/client-money-deposit-port.contract.ts";
import { signedRetainersPortContract, type SignedRetainersHarness } from "../ports/contracts/signed-retainers-port.contract.ts";
import { fakeMail } from "../ports/mail.ts";
import { fakeNotifications, NOTIFICATION_KIND } from "../ports/notifications.ts";
import { fakeSignedRetainers, type RetainerSigned, type SignedOpen } from "../ports/retainer-signed.ts";

const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations");
const BIN = "/opt/homebrew/opt/postgresql@18/bin", PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_r160b_${process.pid}`, URL_ = `postgresql://xr_studio@127.0.0.1:54329/${DB}`;
const WORK = join(STUDIO, "var", `r160b-check-${process.pid}`);

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail, (_k, v) => (typeof v === "bigint" ? String(v) : v)).slice(0, 500)}` : ""}`); };
const sql = (q: string) => execFileSync(join(BIN, "psql"), [URL_, "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8" }).trim();
const count = (t: string, where = "true") => Number(sql(`select count(*) from ${t} where ${where}`));
const pdf = (s: string) => { const b = Buffer.from(`%PDF-1.4\n% ${s}\n%%EOF\n`); return { bytes: new Uint8Array(b), size: b.length }; };
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
type Res = { status: number; body: any };   // eslint-disable-line @typescript-eslint/no-explicit-any -- API answers are read loosely, as in the other checks

execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", DB]);
execFileSync(join(BIN, "createdb"), [...PG, DB]);
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: URL_, options: "-c TimeZone=UTC" }) });
let app: { close(): Promise<void> } | null = null;
const mail = fakeMail(), notes = fakeNotifications();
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
  const { NOTIFICATION_PORT } = await import("../api/src/platform/notifications/store.ts");
  const feature = (await import("../api/src/features/client-money-trust.ts")).default;
  const { TrustMoney } = await import("../api/src/client-money/trust/service.ts");
  const { TrustDocuments } = await import("../api/src/client-money/trust/documents.ts");
  const { prepareSignedBeforeYes } = await import("../api/src/client-money/trust/deposit-request.ts");
  const { ClientMoney } = await import("../api/src/client-money/port.ts");
  const { Reversals } = await import("../api/src/client-money/reversals/reverse.ts");
  const { pgRetainerVersionSigned, pgSignedRetainers } = await import("../api/src/front-office/retainers/signed-read.ts");
  const { retainerSigned } = await import("../api/src/front-office/retainers/signed-hooks.ts");
  const { auditEvent, platformAuditWorkspaceId } = await import("../api/src/platform/audit/audit-event.ts");
  const { dutiesOf } = await import("../api/src/platform/identity/keys.ts");
  const { LocalFiles } = await import("../api/src/front-office/files.ts");
  const { buildDocx } = await import("../api/src/front-office/retainers/docx.ts");
  const { Retainers } = await import("../api/src/front-office/retainers/service.ts");
  const { Leads } = await import("../api/src/front-office/sales/leads.ts");
  const { Prospects } = await import("../api/src/front-office/sales/prospects.ts");
  const { ConsentStore } = await import("../api/src/platform/messages/consent/consent-store.ts");
  const { EVERYONE_SEES_ALL, writeSetting } = await import("../api/src/platform/settings.ts");
  const { clearingConflicts } = await import("./lib/conflict-clear.ts");
  type StaffContext = import("../api/src/platform/identity/keys.ts").StaffContext;
  const clock = new (class extends PlatformClock { override now() { return Date.now(); } })();
  const local = new LocalIdentity("r160b-check-signing-key-0123456789abcdef", () => clock.now());
  const providers = [Db, { provide: APP_GUARD, useClass: ConfigReadGuard }, { provide: PlatformClock, useValue: clock }, { provide: IDENTITY_PORT, useValue: local }, PlatformIdentity, PlatformGuard,
    { provide: APP_GUARD, useExisting: PlatformGuard }, { provide: APP_INTERCEPTOR, useClass: FirmWallsInterceptor }, { provide: MAIL_PORT, useValue: mail }, { provide: NOTIFICATION_PORT, useValue: notes }, ...feature.providers];
  @Module({ controllers: [PlatformIdentityController, ...feature.controllers] as never[], providers: providers as never[] }) class TestApp {}
  const nest = await NestFactory.create(TestApp, { logger: false }); await nest.listen(0, "127.0.0.1"); app = nest;
  const base = `http://127.0.0.1:${(nest.getHttpServer().address() as { port: number }).port}`;
  const call = async (token: string | undefined, method: string, path: string, body?: unknown): Promise<Res> => {
    const r = await fetch(`${base}/api/front-office/money/trust${path}`, { method, headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
    const t = await r.text(); let b: unknown = t; try { b = JSON.parse(t); } catch { /* text */ } return { status: r.status, body: b };
  };
  const signIn = async (actorId: string, firmKey: string) => {
    const r = await fetch(`${base}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey, actorId, secondStep: true }) });
    const b = await r.json() as { token?: string }; if (!b.token) throw new Error(JSON.stringify(b)); return b.token;
  };

  await seedSampleFirms(db);
  ok("R1.60 b setup: the Sample firms have their pipelines", (await seedSampleFirmsFrontOffice(db)).failed.length === 0);
  const A = sql(`select id from platform_firm where key = 'sample-firm'`), B = sql(`select id from platform_firm where key = 'sample-solo'`);
  const ctxOf = (actorId: string, firmKey: string): StaffContext => {
    const [id, firmId] = sql(`select id || '|' || firm_id from platform_staff where actor_id = '${actorId}'`).split("|");
    const roles = sql(`select string_agg(role::text, ',') from platform_role_grant where staff_id = '${id}'`).split(",");
    const keys = sql(`select string_agg(distinct permission_key, ',') from platform_role_permission where role::text = any(string_to_array('${roles.join(",")}', ','))`).split(",");
    return { staffId: id, firmId, firmKey, roles, keys, duties: dutiesOf(new Set(keys)), authTime: 0, via: "local" };
  };
  const R = ctxOf("user-R", "sample-firm"), S = ctxOf("user-S", "sample-solo");
  const wsId = await platformAuditWorkspaceId(db as never);
  for (const f of [A, B]) await writeSetting(db, { firmId: f, key: EVERYONE_SEES_ALL.key, value: true, by: "system:test", workspaceId: wsId });
  for (const f of [A, B]) sql(`insert into money_payment_settings (firm_id, updated_by, updated_at) values ('${f}', 'seed:R1.60', now())`);
  sql(`update money_payment_settings set tax_registered = true, tax_number = '123456789RT0001' where firm_id = '${A}';
       update platform_firm set business_address = coalesce(business_address, '{}'::jsonb) || '{"province_state": "ON"}'::jsonb where id = '${A}'`);
  const tR = await signIn("user-R", "sample-firm"), tS = await signIn("user-S", "sample-solo"), tT = await signIn("user-T", "sample-firm");
  ok("R1.60 b setup: both firms' trust answers are UNANSWERED", sql(`select string_agg(trust_answer::text, ',') from money_payment_settings where firm_id in ('${A}', '${B}')`) === "UNANSWERED,UNANSWERED");

  // Retainers are signed by a real Signed offline (FO-5); the feature armed the signing listener when the app started.
  const files = new LocalFiles(join(WORK, "files"));
  const svc = new Retainers(db, files, { now: () => Date.now() });
  clearingConflicts(db, { retainers: Retainers.prototype, prospects: Prospects.prototype });
  const salesPorts = { audit: auditEvent, consent: new ConsentStore(auditEvent), publicOrigin: "http://localhost:4400" };
  const leads = new Leads(db, salesPorts), pros = new Prospects(db, salesPorts);
  const tpl = { [A]: await svc.uploadTemplate(R, { name: "R1.60 b retainer (Sample)" }, { bytes: buildDocx(["Client {client.name}", "{#fees}", "{label}: {amount}", "{/fees}"]), size: 1000 }),
    [B]: await svc.uploadTemplate(S, { name: "R1.60 b retainer, firm B (Sample)" }, { bytes: buildDocx(["Client {client.name}", "{#fees}", "{label}: {amount}", "{/fees}"]), size: 1000 }) };
  let n = 0;
  type Fee = { label: string; amountMinor: number | null; when: string };
  const DEPOSIT: Fee[] = [{ label: "Deposit on signing", amountMinor: 100000, when: "ON_SIGNING" }, { label: "On filing", amountMinor: 50000, when: "WHEN_SUBMITTED" }];
  /** A new prospect's retainer, sent, and (unless `sign` is false) signed on paper; its current version and first fee row. */
  const retainer = async (ctx: StaffContext, given: string, fees: Fee[] = DEPOSIT, sign = true) => {
    const l = (await leads.add(ctx, { requestId: randomUUID(), givenNames: given, familyName: "Sample", email: `${given.toLowerCase()}${++n}@example.com`, source: "Phone call" })) as { id: string; person: { id: string } };
    const p = { id: (await pros.engage(ctx, l.id)).id, personId: l.person.id };
    const rid = (await svc.draft(ctx, p.id, { templateId: tpl[ctx.firmId].id, fees })).id;
    await svc.send(ctx, rid, { expectedVersion: 1 });
    if (sign) await svc.signedOffline(ctx, rid, { expectedVersion: "1", reason: "Signed at the office" }, pdf(`r160b ${given}`));
    const version = sql(`select id from fo_retainer_version where retainer_id = '${rid}' and n = 1`);
    return { ...p, rid, version, depositRow: sql(`select id from fo_retainer_fee_row where version_id = '${version}' order by position limit 1`) };
  };
  const reqsOf = (version: string) => sql(`select coalesce(string_agg(id::text, ',' order by created_at), '') from money_trust_request where retainer_version_id = '${version}'`).split(",").filter(Boolean);
  const stateOf = (q: string) => sql(`select coalesce(number, 'none') || ':' || (prepared_at is not null)::text || ':' || (sent_at is not null)::text || ':' || (cancelled_at is not null)::text || ':' || amount_minor || ':' || coalesce(estimated_tax_minor::text, '-') from money_trust_request where id = '${q}'`);
  const invoices0 = count("money_invoice");

  // ------------------------------------------------------------- case 13: signed before trust Yes (R13)
  const ada = await retainer(R, "Ada"), bo = await retainer(R, "Bo"), cy = await retainer(R, "Cy", [{ label: "On filing", amountMinor: 50000, when: "WHEN_SUBMITTED" }]);
  const hal = await retainer(R, "Hal", DEPOSIT, false);   // sent, never signed
  ok("R1.60 case 13 setup: Ada's, Bo's and Cy's retainers are signed on paper while trust is UNANSWERED, and prepare nothing (part a1, B1)",
    [ada, bo, cy].every((x) => sql(`select status from fo_retainer where id = '${x.rid}'`) === "SIGNED_OFFLINE") && [ada, bo, cy, hal].every((x) => reqsOf(x.version).length === 0));
  // Bo's deposit row is billed by hand before trust is on (Bill this names it: a draft invoice line from the row, FO-7w1).
  const boInv = sql(`insert into money_invoice (firm_id, person_id, currency, created_by, due_date, updated_at) values ('${A}', '${bo.personId}', 'CAD', 'staff:${R.staffId}', current_date, now()) returning id`);
  sql(`insert into money_invoice_line (firm_id, invoice_id, position, kind, description, quantity, unit_amount_minor, amount_minor, tax_rate_ppm, tax_minor, currency, source_fee_row_id)
       values ('${A}', '${boInv}', 1, 'FEE', 'Deposit on signing', 1, 100000, 100000, 130000, 13000, 'CAD', '${bo.depositRow}')`);
  const notes0 = notes.sent().length;
  const yes = await call(tR, "PUT", "/answer", { answer: "YES" });
  const qa = reqsOf(ada.version);
  ok("R1.60 case 13 pass (R13, R4): the Owner answers Yes through the route; Ada's signed retainer gets one PREPARED request, CAD 1,000.00 + CAD 130.00 estimated tax, no DR- number",
    yes.status === 200 && yes.body?.answer === "YES" && yes.body?.depositRequestsPrepared === 1 && qa.length === 1 && stateOf(qa[0]) === "none:true:false:false:100000:13000", { yes: yes.body, qa, s: qa[0] && stateOf(qa[0]) });
  ok("R1.60 case 13 pass (R16): one trust_money.request_prepared line, by the Owner who answered, after the answer's own line in the same transaction",
    count("audit_event", `action = 'trust_money.request_prepared' and entity_key = '${qa[0]}' and actor = 'staff:${R.staffId}'`) === 1
      && sql(`select ((select trust_answered_at from money_payment_settings where firm_id = '${A}') = (select created_at from money_trust_request where id = '${qa[0]}')
          and (select max(at) from audit_event where action = 'trust_money.answered' and entity_key = '${A}') <= (select at from audit_event where entity_key = '${qa[0]}' and action = 'trust_money.request_prepared'))::text`) === "true",
    sql(`select string_agg(action || '@' || at::text, ' ; ') from audit_event where entity_key in ('${A}', '${qa[0]}')`));
  const items = notes.sent().slice(notes0).filter((x) => x.item.id === qa[0]);
  ok("R1.60 case 13 pass (R6, G1): one Needs you item to the file owner (the retainer's representative), on the request",
    items.length === 1 && items[0].kind === NOTIFICATION_KIND.DEPOSIT_REQUEST_PREPARED && items[0].item.kind === "trust-request" && items[0].staffId === sql(`select representative_staff_id from fo_retainer where id = '${ada.rid}'`), items);
  ok("R1.60 case 13 fail (R13 \"unpaid\"): Bo's deposit row, already on an invoice, gets no request (it is billed once, by Bill this)", reqsOf(bo.version).length === 0);
  ok("R1.60 case 13 fail (B1): Cy's retainer, whose first row is not On signing, and Hal's, sent but never signed, get none", reqsOf(cy.version).length === 0 && reqsOf(hal.version).length === 0);
  ok("R1.60 case 13 pass (R1): no invoice was written by the answer", count("money_invoice") === invoices0 + 1);
  const audits13 = count("audit_event", `action = 'trust_money.request_prepared'`);
  const again = await call(tR, "PUT", "/answer", { answer: "YES" });
  ok("R1.60 case 13 fail (B4): answering Yes again prepares none (no request, no audit line, no item, nothing said)",
    again.status === 200 && again.body?.depositRequestsPrepared === undefined && reqsOf(ada.version).length === 1 && count("audit_event", `action = 'trust_money.request_prepared'`) === audits13 && notes.sent().filter((x) => x.item.id === qa[0]).length === 1, again.body);
  // Don't send (a person cancels it with a reason), then No and Yes again: the cancelled request keeps its version (B4).
  const dont = await call(tR, "POST", `/requests/${qa[0]}/cancel`, { reason: "Client paid the deposit at the office (Sample)" });
  const no = await call(tR, "PUT", "/answer", { answer: "NO" }), yes2 = await call(tR, "PUT", "/answer", { answer: "YES" });
  ok("R1.60 case 13 fail (B4, R11): after Don't send, No and Yes again, Ada's version still holds its one cancelled request and none is prepared",
    dont.status === 200 && no.status === 200 && yes2.status === 200 && yes2.body?.depositRequestsPrepared === 0 && reqsOf(ada.version).length === 1 && stateOf(qa[0]).startsWith("none:true:false:true"), { dont: dont.status, yes2: yes2.body });
  const keyless = await call(tT, "PUT", "/answer", { answer: "YES" });
  ok("R1.60 case 13 fail: only the Owner answers (a Case Manager is refused 403), so only the Owner's answer prepares", keyless.status === 403, keyless);

  // Firm B: a retainer signed while trust was NO; the Owner then answers Yes.
  sql(`update money_payment_settings set trust_answer = 'NO', trust_answered_by = 'staff:${S.staffId}' where firm_id = '${B}'`);
  const eve = await retainer(S, "Eve"), ike = await retainer(S, "Ike");
  ok("R1.60 case 13 setup (firm B): Eve's and Ike's retainers are signed on paper while trust is NO, and prepare nothing", reqsOf(eve.version).length === 0 && reqsOf(ike.version).length === 0);
  // Break b M1: Ike is then merged into Eve (a merge moves no money and Ike has none, so it is allowed; the retainer keeps
  // naming Ike). The tombstone is written as FO-9b's merge writes it.
  sql(`update fo_person set merged_into_id = '${eve.personId}', merged_at = now() where id = '${ike.personId}'`);
  // Planted fail: a trust service without the catch-up (as before part b) answers Yes and prepares nothing for Eve.
  const bare = new TrustMoney(db, auditEvent, { now: () => new Date() }, null, async () => ({ cases: [], parties: [] }), new TrustDocuments(), pgRetainerVersionSigned);
  const bareYes = await bare.setAnswer(S, { answer: "YES" }) as Record<string, unknown>;
  ok("R1.60 case 13 fail (planted): without part b's catch-up, Yes leaves Eve with no request (the old \"a person makes it\")", bareYes.answer === "YES" && !("depositRequestsPrepared" in bareYes) && reqsOf(eve.version).length === 0, bareYes);
  sql(`update money_payment_settings set trust_answer = 'NO', trust_answered_by = 'staff:${S.staffId}' where firm_id = '${B}'`);
  const yesB = await call(tS, "PUT", "/answer", { answer: "YES" });
  ok("R1.60 case 13 pass (firm B, No → Yes): Eve's retainer, signed while trust was No, gets one PREPARED request (firm B not registered for tax: 0 estimated tax)",
    yesB.status === 200 && yesB.body?.depositRequestsPrepared === 1 && reqsOf(eve.version).length === 1 && stateOf(reqsOf(eve.version)[0]) === "none:true:false:false:100000:0", yesB.body);
  ok("R1.60 case 13 fail (break b M1, FO-9b part 2m): Ike's retainer, whose client was merged away, gets no request: it is held (one trust_money.request_held line naming PARTY_MERGED), and the answer says so",
    yesB.body?.depositRequestsHeld === 1 && reqsOf(ike.version).length === 0
      && count("audit_event", `action = 'trust_money.request_held' and entity_key = '${ike.version}' and detail->>'fault' = 'PARTY_MERGED'`) === 1, yesB.body);
  ok("R1.60 case 13 fail (walls): firm B's Yes prepared nothing at firm A, and firm A's none at firm B",
    count("money_trust_request", `firm_id = '${B}' and prepared_at is not null`) === 1 && count("money_trust_request", `firm_id = '${A}' and prepared_at is not null`) === 1);

  // One retainer that cannot be prepared never undoes the answer or another's request (each in its own savepoint).
  const fake = fakeSignedRetainers(), facts = (who: { personId: string; rid: string }, version: string): SignedOpen["signed"] =>
    ({ retainerId: who.rid, retainerVersionId: version, version: 1, kind: "RETAINER", via: "SIGNED_OFFLINE", representativeStaffId: R.staffId, personId: who.personId, companyId: null, prospectId: null,
      fees: DEPOSIT.map((f) => ({ label: f.label, amountMinor: String(f.amountMinor), currency: "CAD", when: f.when })) });
  const ghostV = randomUUID(), goodV = randomUUID(), ghostStaff = randomUUID();
  fake.add(A, { signed: { ...facts(ada, ghostV), representativeStaffId: ghostStaff }, depositRowId: randomUUID() });   // its Needs you item fails (a planted fault)
  fake.add(A, { signed: facts(ada, goodV), depositRowId: randomUUID() });
  const faulty = { async notify(_tx: unknown, to: { staffId: string }) { if (to.staffId === ghostStaff) throw new Error("planted notification fault"); } };
  const out = await db.$transaction((tx) => prepareSignedBeforeYes(tx, { audit: auditEvent, notifications: faulty as never, signed: fake }, A, `staff:${R.staffId}`));
  ok("R1.60 case 13 fail: a retainer whose request cannot be written is held (one trust_money.request_held line), and the next one is still prepared",
    out.held.length === 1 && out.held[0] === ghostV && out.prepared.length === 1 && reqsOf(goodV).length === 1 && reqsOf(ghostV).length === 0
      && count("audit_event", `action = 'trust_money.request_held' and entity_key = '${ghostV}'`) === 1, out);

  // A signing and a Yes at the same moment: the signing's listener waits for the answer's lock, then reads Yes.
  sql(`update money_payment_settings set trust_answer = 'NO', trust_answered_by = 'staff:${S.staffId}' where firm_id = '${B}'`);
  const fay = await retainer(S, "Fay", DEPOSIT, false);
  let committedAt = 0;
  const answering = db.$transaction(async (tx) => {
    await tx.$queryRaw`select 1 from money_payment_settings where firm_id = ${B}::uuid for update`;
    await tx.$executeRaw`update money_payment_settings set trust_answer = 'YES', trust_answered_by = 'staff:race' where firm_id = ${B}::uuid`;
    await sleep(800); committedAt = Date.now();
  }, { timeout: 10_000 });
  await sleep(100);
  const signing = svc.signedOffline(S, fay.rid, { expectedVersion: "1", reason: "Signed at the office" }, pdf("r160b Fay"));
  await Promise.all([answering, signing]);
  const qf = reqsOf(fay.version);
  ok("R1.60 case 13 pass (race): a paper signature while the Owner's Yes is being written waits for it, then prepares Fay's request (never missed by both)",
    qf.length === 1 && Number(sql(`select extract(epoch from at) * 1000 from audit_event where entity_key = '${qf[0]}' and action = 'trust_money.request_prepared'`)) >= committedAt - 50
      && Number(sql(`select extract(epoch from created_at) * 1000 from money_trust_request where id = '${qf[0]}'`)) < committedAt, { qf, committedAt });
  // The other order: a signing holding the share lock makes the Owner's answer wait until it commits.
  sql(`update money_payment_settings set trust_answer = 'NO', trust_answered_by = 'staff:${S.staffId}' where firm_id = '${B}'`);
  let releasedAt = 0;
  const holding = db.$transaction(async (tx) => { await tx.$queryRaw`select 1 from money_payment_settings where firm_id = ${B}::uuid for share`; await sleep(800); releasedAt = Date.now(); }, { timeout: 10_000 });
  await sleep(100);
  const [, after] = await Promise.all([holding, call(tS, "PUT", "/answer", { answer: "YES" }).then((r) => ({ r, at: Date.now() }))]);
  ok("R1.60 case 13 setup (race, the other order; review b Nit 1: a hand-held share lock, not a signing, so it shows the lock order only): the Owner's Yes waits for a transaction holding the answer's share lock",
    after.r.status === 200 && after.at >= releasedAt && releasedAt > 0, { status: after.r.status, at: after.at, releasedAt });

  // ------------------------------------------------------------- G3: SignedRetainersPort, fake and adapter, one contract
  const inTx: SignedRetainersHarness["inTransaction"] = async (fn) => { let o: unknown; await db.$transaction(async (tx) => { o = await fn(tx); throw new Error("rollback"); }).catch((e) => { if ((e as Error).message !== "rollback") throw e; }); return o as never; };
  const owing = { retainerId: ada.rid, versionId: ada.version, depositRowId: ada.depositRow, amountMinor: "100000" };
  const g3Pg = (): SignedRetainersHarness => ({ port: pgSignedRetainers, firmId: A, otherFirmId: B, owing, noDepositRetainerId: cy.rid, notSignedRetainerId: hal.rid, inTransaction: inTx });
  const g3Fake = (): SignedRetainersHarness => {
    const f = fakeSignedRetainers();
    f.add(A, { signed: facts(ada, ada.version), depositRowId: ada.depositRow });
    f.add(A, { signed: { ...facts(cy, cy.version), fees: [{ label: "On filing", amountMinor: "50000", currency: "CAD", when: "WHEN_SUBMITTED" }] }, depositRowId: cy.depositRow });
    return { port: f, firmId: A, otherFirmId: B, owing, noDepositRetainerId: cy.rid, notSignedRetainerId: hal.rid, inTransaction: (fn) => fn(undefined) };
  };
  await runContract(signedRetainersPortContract, "fakeSignedRetainers", g3Fake, ok);
  await runContract(signedRetainersPortContract, "pgSignedRetainers", g3Pg, ok);
  const everyRetainer: SignedRetainersHarness["port"] = { async signedUnrequested(tx, firmId) {   // planted: the status is not read
    const rows = await (tx as typeof db).$queryRaw<{ id: string; v: string }[]>`select r.id::text as id, v.id::text as v from fo_retainer r join fo_retainer_version v on v.retainer_id = r.id and v.n = r.current_version where r.firm_id = ${firmId}::uuid`;
    return rows.map((r) => ({ signed: { ...facts(ada, r.v), retainerId: r.id }, depositRowId: ada.depositRow })); } };
  const loose = await runContract(signedRetainersPortContract, "everyRetainer", (): SignedRetainersHarness => ({ ...g3Pg(), port: everyRetainer }), null);
  ok("R1.60 b G3 fail: an adapter that lists every retainer, signed or not, fails the contract", loose.failed.includes("a signed retainer with no deposit row, and one not signed, are not listed"), loose);

  // ------------------------------------------------------------- review b I-1, break b M2: no read per retainer
  /** A transaction that counts its raw statements. */
  // Review b r2 I-1: every statement counts, raw or through a model (findMany, create, ...): a model delegate is wrapped too.
  const counting = (tx: unknown) => {
    const c = { n: 0 };
    const wrap = (o: object): object => new Proxy(o, { get(t, k, r) {
      const v = Reflect.get(t, k, r);
      if (typeof v === "function") return (...a: unknown[]) => { c.n++; return (v as (...x: unknown[]) => unknown).apply(t, a); };
      return v !== null && typeof v === "object" && typeof k === "string" && !k.startsWith("_") ? wrap(v as object) : v;
    } });
    return { tx: wrap(tx as object), c };
  };
  const pgCalls = await inTx(async (tx) => { const k = counting(tx); const got = await pgSignedRetainers.signedUnrequested(k.tx as never, A); return { n: k.c.n, rows: got.length }; });
  ok("R1.60 b I-1 pass: the signed-retainer read is one statement for all of firm A's signed retainers, fee rows included", pgCalls.n === 1 && pgCalls.rows >= 2, pgCalls);
  const many = await inTx(async (tx) => {
    const t = tx as typeof db, big = fakeSignedRetainers();
    const vs = await t.$queryRaw<{ v: string }[]>`insert into money_trust_request (firm_id, person_id, amount_minor, currency, purpose, created_by, retainer_version_id, prepared_at, estimated_tax_minor, updated_at)
      select ${A}::uuid, ${ada.personId}::uuid, 100, 'CAD', 'Sample load (R1.60 b)', 'test:r160b', gen_random_uuid(), now(), 0, now() from generate_series(1, 300) returning retainer_version_id::text as v`;
    for (const x of vs) big.add(A, { signed: facts(ada, x.v), depositRowId: randomUUID() });
    const k = counting(tx); const out = await prepareSignedBeforeYes(k.tx as never, { audit: auditEvent, notifications: null, signed: big }, A, `staff:${R.staffId}`);
    return { n: k.c.n, prepared: out.prepared.length, held: out.held.length };
  });
  ok("R1.60 b I-1 pass (B4): a Yes over 300 signed retainers that already hold requests prepares none in one statement (no savepoint, no read per retainer)", many.n === 1 && many.prepared === 0 && many.held === 0, many);
  // Planted: round 1's adapter (a fee-row read per retainer through the model) is seen by the counter.
  const perRow = await inTx(async (tx) => { const k = counting(tx); await (k.tx as typeof db).foRetainerFeeRow.findMany({ where: { firmId: A }, take: 1 }); await (k.tx as typeof db).foRetainerFeeRow.findMany({ where: { firmId: A }, take: 1 }); return k.c.n; });
  ok("R1.60 b I-1 fail (planted, review b r2 I-1): reads through a model are counted too (two findMany calls count 2)", perRow === 2, perRow);
  // Break b M2, review b r2 I-1: a catch-up past Prisma's 5 s default still saves the answer (its own limit).
  sql(`update money_payment_settings set trust_answer = 'NO', trust_answered_by = 'staff:${S.staffId}' where firm_id = '${B}'`);
  const slowPort = { async signedUnrequested(tx: unknown) { await (tx as typeof db).$executeRaw`select pg_sleep(5.5)`; return []; } };
  const slowTrust = new TrustMoney(db, auditEvent, { now: () => new Date() }, null, async () => ({ cases: [], parties: [] }), new TrustDocuments(), pgRetainerVersionSigned, { audit: auditEvent, notifications: null, signed: slowPort });
  const slowYes = await slowTrust.setAnswer(S, { answer: "YES" }).catch((e) => ({ error: String(e) })) as Record<string, unknown>;
  ok("R1.60 b M2 pass: an Owner's Yes whose catch-up takes 5.5 s is saved (its transaction's own 60 s limit, not Prisma's 5 s)",
    slowYes.answer === "YES" && sql(`select trust_answer from money_payment_settings where firm_id = '${B}'`) === "YES", slowYes);
  // Review b r2 I-2: a signing during a long Yes keeps its signature; only the deposit request is held.
  sql(`update money_payment_settings set trust_answer = 'NO', trust_answered_by = 'staff:${S.staffId}' where firm_id = '${B}'`);
  const jo = await retainer(S, "Jo", DEPOSIT, false);
  const longYes = db.$transaction(async (tx) => {
    await tx.$queryRaw`select 1 from money_payment_settings where firm_id = ${B}::uuid for update`;
    await tx.$executeRaw`update money_payment_settings set trust_answer = 'YES', trust_answered_by = 'staff:slow-yes' where firm_id = ${B}::uuid`;
    await sleep(6500);
  }, { timeout: 20_000 });
  await sleep(200);
  const joSign = await svc.signedOffline(S, jo.rid, { expectedVersion: "1", reason: "Signed at the office" }, pdf("r160b Jo")).then(() => "saved", (e) => `refused: ${String((e as Error)?.message ?? e).slice(0, 200)}`);
  await longYes;
  ok("R1.60 b r2 I-2 pass: a paper signature made while a long Yes holds the trust answer (6.5 s) is saved: Signed on paper",
    joSign === "saved" && sql(`select status from fo_retainer where id = '${jo.rid}'`) === "SIGNED_OFFLINE", joSign);
  ok("R1.60 b r2 I-2 fail: its deposit request is not prepared but held: one retainer.signed_listener_held line, no request (a person makes it)",
    reqsOf(jo.version).length === 0 && count("audit_event", `action = 'retainer.signed_listener_held' and entity_key = '${jo.rid}'`) === 1);
  // Review b r2 Nit 3 (break b m1): a Bill this holding the retainer's lock while it writes the deposit row's line wins:
  // the catch-up waits for the lock, reads the line, and prepares nothing.
  const kim = { rid: randomUUID(), personId: ada.personId }, kimV = randomUUID(), kimRow = randomUUID(), kimPort = fakeSignedRetainers();
  kimPort.add(A, { signed: facts(kim, kimV), depositRowId: kimRow });
  const billing = db.$transaction(async (tx) => {
    await tx.$executeRaw`select pg_advisory_xact_lock(hashtextextended(${`money.bill-retainer:${kim.rid}`}, 0))`;
    const inv = await tx.$queryRaw<{ id: string }[]>`insert into money_invoice (firm_id, person_id, currency, created_by, due_date, updated_at) values (${A}::uuid, ${ada.personId}::uuid, 'CAD', 'test:r160b-kim', current_date, now()) returning id::text as id`;
    await tx.$executeRaw`insert into money_invoice_line (firm_id, invoice_id, position, kind, description, quantity, unit_amount_minor, amount_minor, tax_rate_ppm, tax_minor, currency, source_fee_row_id)
      values (${A}::uuid, ${inv[0].id}::uuid, 1, 'FEE', 'Deposit on signing', 1, 100000, 100000, 0, 0, 'CAD', ${kimRow}::uuid)`;
    await sleep(800);
  }, { timeout: 10_000 });
  await sleep(150);
  const kimOut = await db.$transaction((tx) => prepareSignedBeforeYes(tx, { audit: auditEvent, notifications: null, signed: kimPort }, A, `staff:${R.staffId}`), { timeout: 10_000 });
  await billing;
  ok("R1.60 b m1 fail (review b r2 Nit 3): a Bill this of the deposit row committing under the retainer's lock during the catch-up wins: billed, no request",
    kimOut.billed.length === 1 && kimOut.prepared.length === 0 && reqsOf(kimV).length === 0, kimOut);

  // ------------------------------------------------------------- case 12: depositReceived (R12)
  const real = new ClientMoney(db);
  ok("R1.60 case 12 pass: Eve's PREPARED request (nothing received) answers false", (await real.depositReceived(B, eve.version)) === false);
  sql(`update money_payment_settings set trust_details = 'Trust account (Sample R1.60): transit 00011, institution 001, account 1234567' where firm_id = '${B}'`);
  const qe = reqsOf(eve.version)[0];
  const sent = await call(tS, "POST", `/requests/${qe}/send`);
  const dep = await call(tS, "POST", "/deposits", { personId: eve.personId, trustRequestId: qe, method: "CHEQUE", amountMinor: 100000, currency: "CAD", reference: "CHQ-R160B-1", idempotencyKey: `r160b-${process.pid}-dep` });
  ok("R1.60 case 12 setup: Eve's request is sent (DR- number) and a cheque of CAD 1,000.00 is recorded on it", sent.status === 200 && /^DR-/.test(String(sent.body?.number ?? sql(`select number from money_trust_request where id = '${qe}'`))) && [200, 201].includes(dep.status), { sent: sent.body, dep: dep.body });
  ok("R1.60 case 12 pass (R12): after a trust deposit on it, depositReceived answers true (in any letter case)", (await real.depositReceived(B, eve.version)) === true && (await real.depositReceived(B.toUpperCase(), eve.version.toUpperCase())) === true);
  ok("R1.60 case 12 fail (R12): the same version asked as firm A answers false; a version with no request, false", (await real.depositReceived(A, eve.version)) === false && (await real.depositReceived(B, fay.version + "x")) === false && (await real.depositReceived(B, cy.version)) === false);
  // G-R12 contract, fake and adapter.
  const r12Pg = (): ClientMoneyDepositHarness => ({ port: real, firmId: B, otherFirmId: A, receivedVersionId: eve.version, preparedVersionId: fay.version });
  const r12Fake = (): ClientMoneyDepositHarness => ({ port: fakeDepositReceived([{ firmId: B, retainerVersionId: eve.version }]), firmId: B, otherFirmId: A, receivedVersionId: eve.version, preparedVersionId: fay.version });
  await runContract(clientMoneyDepositPortContract, "fakeDepositReceived", r12Fake, ok);
  await runContract(clientMoneyDepositPortContract, "ClientMoney", r12Pg, ok);
  const anyRequest: ClientMoneyDepositPort = { async depositReceived(firmId, v) {   // planted: a request is taken for money received
    return /^[0-9a-f-]{36}$/i.test(firmId) && /^[0-9a-f-]{36}$/i.test(v) && Number(sql(`select count(*) from money_trust_request where firm_id = '${firmId.toLowerCase()}' and retainer_version_id = '${v.toLowerCase()}'`)) > 0; } };
  const broken = await runContract(clientMoneyDepositPortContract, "anyRequest", (): ClientMoneyDepositHarness => ({ ...r12Pg(), port: anyRequest }), null);
  ok("R1.60 case 12 fail (planted): an adapter that answers true for any request fails the contract's PREPARED case", broken.failed.includes("a PREPARED request (nothing received) answers false"), broken);
  // The deposit is reversed (the cheque recorded by mistake): nothing is held on the request any more.
  const pid = sql(`select id from money_payment where trust_request_id = '${qe}'`);
  const reversals = new Reversals(db, auditEvent, async () => ({ cases: [], parties: [eve.personId] }));
  const plan = await reversals.preview(S, pid) as { hash: string };
  await reversals.reverse(S, pid, { reasonCode: "RECORDED_BY_MISTAKE", previewHash: plan.hash });
  ok("R1.60 case 12 fail (R12, P-634): once the deposit is reversed (recorded by mistake), depositReceived answers false again",
    (await real.depositReceived(B, eve.version)) === false && count("money_trust_entry", `kind = 'CORRECTION' and corrects_entry_id = (select id from money_trust_entry where payment_id = '${pid}')`) === 1);

  // ------------------------------------------------------------- case 14: a signed amendment's own "On signing" row (R14)
  // AG-05's amendment is not on main (a signed retainer refuses an edit), so the amendment's signed version is told to the
  // listeners as the signing paths tell any signed version (signed-hooks.ts retainerSigned): its own version id and rows.
  const gus = await retainer(R, "Gus"), qg1 = reqsOf(gus.version);
  const amendV = randomUUID();
  const amendment: RetainerSigned = { ...facts(gus, amendV), version: 2, actor: `staff:${R.staffId}`, fees: [{ label: "Deposit on signing (amendment)", amountMinor: "50000", currency: "CAD", when: "ON_SIGNING" }] };
  await db.$transaction((tx) => retainerSigned(tx, auditEvent, A, amendment));
  const qg2 = reqsOf(amendV);
  ok("R1.60 case 14 pass (R14): the signed amendment with an On signing row of CAD 500.00 prepares one PREPARED request keyed by the amendment's version (500.00 + 65.00 estimated tax)",
    qg1.length === 1 && qg2.length === 1 && qg2[0] !== qg1[0] && stateOf(qg2[0]) === "none:true:false:false:50000:6500", { qg1, qg2, s: qg2[0] && stateOf(qg2[0]) });
  ok("R1.60 case 14 pass (R14): the retainer's first request (its version 1) is unchanged", qg1.length === 1 && stateOf(qg1[0]) === "none:true:false:false:100000:13000");
  await db.$transaction((tx) => retainerSigned(tx, auditEvent, A, amendment));
  ok("R1.60 case 14 fail (B4): the same amendment version told again prepares none", reqsOf(amendV).length === 1);
  const amendNone = randomUUID();
  await db.$transaction((tx) => retainerSigned(tx, auditEvent, A, { ...amendment, retainerVersionId: amendNone, fees: [{ label: "On filing", amountMinor: "50000", currency: "CAD", when: "WHEN_SUBMITTED" }] }));
  ok("R1.60 case 14 fail (B1): an amendment whose first row is not On signing prepares none", reqsOf(amendNone).length === 0);

  ok("R1.60 b pass (R1): no invoice row beyond the two hand-made ones (Bo's and Kim's Bill this stand-ins)", count("money_invoice") === invoices0 + 2);
  ok("R1.60 b pass: nothing was held by the signing listener but Jo's (the long Yes)", count("audit_event", `action = 'retainer.signed_listener_held'`) === 1);
} catch (e) {
  fail++;
  console.log(`FAIL  R1.60 b: the check stopped — ${String((e as Error)?.stack ?? e).slice(0, 1500)}`);
} finally {
  await app?.close().catch(() => undefined);
  await db.$disconnect();
  try { execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]); } catch { /* the prune tool drops it */ }
  rmSync(WORK, { recursive: true, force: true });
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
