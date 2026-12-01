// R1.60 part a2 (product/screens/R1.60/rules.md R7, R9-R11, R17, B5, B9, cases 8-11 and 16; breaker a1 r7 M1; AG-6-61
// §5.4-§5.6, §5.11, §6, §8; P-829): a person acts on a deposit request a signed retainer PREPARED. Send numbers it and
// emails the client the amount with its estimated tax and the trust details (no card, no pay link, never an invoice),
// refused while the trust details are empty and while the retainer version is no longer signed; Edit amount while
// PREPARED only; Don't send cancels it with a reason and no number. Through the app's own routes and keys (the trust
// feature as the app wires it, PF-4's guard, local sign-in), on requests prepared by a real Signed offline (FO-5, the
// listener armed by the feature). R17 runs on gap G5's fake (no "Marked signed by mistake" on main); the port's fake and
// its adapter pass one contract here. Each case a pass and a fail. One scratch database (every migration, the Sample
// seeds), dropped at the end. Fake mail, no network, no model call (US$0). Figures Sample (Ontario 13 %).
// Legal reading (a deposit is money held in trust): Unconfirmed: no counsel. Tax: Sample; Unconfirmed: no accountant.
//   tsx --tsconfig api/tsconfig.json tests/check_r160_deposit_send.ts
import "reflect-metadata";
import { Module } from "@nestjs/common";
import { APP_GUARD, APP_INTERCEPTOR, NestFactory } from "@nestjs/core";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { readdirSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { fakeMail } from "../ports/mail.ts";
import { runContract } from "../ports/contracts/contract.ts";
import { retainerVersionSignedPortContract, type RetainerVersionSignedHarness } from "../ports/contracts/retainer-version-signed-port.contract.ts";
import { fakeRetainerVersionSigned, type RetainerSigned } from "../ports/retainer-signed.ts";

const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations");
const BIN = "/opt/homebrew/opt/postgresql@18/bin", PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_r160a2_${process.pid}`, URL_ = `postgresql://xr_studio@127.0.0.1:54329/${DB}`;
const WORK = join(STUDIO, "var", `r160a2-check-${process.pid}`);

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail, (_k, v) => (typeof v === "bigint" ? String(v) : v)).slice(0, 500)}` : ""}`); };
const sql = (q: string) => execFileSync(join(BIN, "psql"), [URL_, "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8" }).trim();
const count = (t: string, where = "true") => Number(sql(`select count(*) from ${t} where ${where}`));
async function refusal(fn: () => Promise<unknown>): Promise<{ status: number; body: Record<string, unknown> } | null> {
  try { await fn(); return null; } catch (e) {
    const x = e as { getStatus?: () => number; getResponse?: () => unknown };
    return x.getStatus ? { status: x.getStatus(), body: x.getResponse!() as Record<string, unknown> } : { status: 0, body: { error: String(e) } };
  }
}
const pdf = (s: string) => { const b = Buffer.from(`%PDF-1.4\n% ${s}\n%%EOF\n`); return { bytes: new Uint8Array(b), size: b.length }; };
type Res = { status: number; body: any };   // eslint-disable-line @typescript-eslint/no-explicit-any -- API answers are read loosely, as in the other checks

execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", DB]);
execFileSync(join(BIN, "createdb"), [...PG, DB]);
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: URL_, options: "-c TimeZone=UTC" }) });
let app: { close(): Promise<void> } | null = null;
const mail = fakeMail();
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
  const feature = (await import("../api/src/features/client-money-trust.ts")).default;
  const { TrustMoney, NO_LONGER_SIGNED } = await import("../api/src/client-money/trust/service.ts");
  const { TrustDocuments } = await import("../api/src/client-money/trust/documents.ts");
  const { prepareDepositOnSigning } = await import("../api/src/client-money/trust/on-signed.ts");
  const { pgRetainerVersionSigned } = await import("../api/src/front-office/retainers/signed-read.ts");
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
  const local = new LocalIdentity("r160a2-check-signing-key-0123456789abcdef", () => clock.now());
  const providers = [Db, { provide: APP_GUARD, useClass: ConfigReadGuard }, { provide: PlatformClock, useValue: clock }, { provide: IDENTITY_PORT, useValue: local }, PlatformIdentity, PlatformGuard,
    { provide: APP_GUARD, useExisting: PlatformGuard }, { provide: APP_INTERCEPTOR, useClass: FirmWallsInterceptor }, { provide: MAIL_PORT, useValue: mail }, ...feature.providers];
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
  ok("R1.60 a2 setup: the Sample firms have their pipelines", (await seedSampleFirmsFrontOffice(db)).failed.length === 0);
  const A = sql(`select id from platform_firm where key = 'sample-firm'`), B = sql(`select id from platform_firm where key = 'sample-solo'`);
  const ctxOf = (actorId: string, firmKey: string): StaffContext => {
    const [id, firmId] = sql(`select id || '|' || firm_id from platform_staff where actor_id = '${actorId}'`).split("|");
    const roles = sql(`select string_agg(role::text, ',') from platform_role_grant where staff_id = '${id}'`).split(",");
    const keys = sql(`select string_agg(distinct permission_key, ',') from platform_role_permission where role::text = any(string_to_array('${roles.join(",")}', ','))`).split(",");
    return { staffId: id, firmId, firmKey, roles, keys, duties: dutiesOf(new Set(keys)), authTime: 0, via: "local" };
  };
  const R = ctxOf("user-R", "sample-firm");
  await writeSetting(db, { firmId: A, key: EVERYONE_SEES_ALL.key, value: true, by: "system:test", workspaceId: await platformAuditWorkspaceId(db as never) });
  for (const f of [A, B]) sql(`insert into money_payment_settings (firm_id, updated_by, updated_at) values ('${f}', 'seed:R1.60', now())`);
  sql(`update money_payment_settings set tax_registered = true, tax_number = '123456789RT0001', trust_details = null where firm_id = '${A}';
       update platform_firm set business_address = coalesce(business_address, '{}'::jsonb) || '{"province_state": "ON"}'::jsonb where id = '${A}'`);
  // user-R: firm A's Owner (agent/payment:record); user-T a Case Manager and user-O a Case Officer (neither holds it); user-S: firm B's Owner.
  const tR = await signIn("user-R", "sample-firm"), tT = await signIn("user-T", "sample-firm"), tO = await signIn("user-O", "sample-firm"), tS = await signIn("user-S", "sample-solo");
  const yes = await call(tR, "PUT", "/answer", { answer: "YES" });
  ok("R1.60 a2 setup: firm A's Owner answers trust YES through the route; the trust details block is empty", yes.status === 200 && sql(`select coalesce(trust_details, '-') from money_payment_settings where firm_id = '${A}'`) === "-");

  // Requests are prepared by a real Signed offline (FO-5); the feature armed the listener when the app started.
  const files = new LocalFiles(join(WORK, "files"));
  const svc = new Retainers(db, files, { now: () => Date.now() });
  clearingConflicts(db, { retainers: Retainers.prototype, prospects: Prospects.prototype });
  const salesPorts = { audit: auditEvent, consent: new ConsentStore(auditEvent), publicOrigin: "http://localhost:4400" };
  const leads = new Leads(db, salesPorts), pros = new Prospects(db, salesPorts);
  const tpl = await svc.uploadTemplate(R, { name: "R1.60 a2 retainer (Sample)" }, { bytes: buildDocx(["Client {client.name}", "{#fees}", "{label}: {amount}", "{/fees}"]), size: 1000 });
  let n = 0;
  const DEPOSIT = [{ label: "Deposit on signing", amountMinor: 100000, when: "ON_SIGNING" }, { label: "On filing", amountMinor: 50000, when: "WHEN_SUBMITTED" }];
  /** A new prospect's retainer (first row Deposit on signing CAD 1,000.00), signed on paper: its prepared request. */
  const prepared = async (given: string, twice = false) => {
    const l = (await leads.add(R, { requestId: randomUUID(), givenNames: given, familyName: "Sample", email: `${given.toLowerCase()}${++n}@example.com`, source: "Phone call" })) as { id: string; person: { id: string } };
    const p = { id: (await pros.engage(R, l.id)).id, personId: l.person.id, email: `${given.toLowerCase()}${n}@example.com` };
    const rid = (await svc.draft(R, p.id, { templateId: tpl.id, fees: DEPOSIT })).id;
    if (twice) await svc.edit(R, rid, { expectedStatus: "DRAFT", expectedVersion: 1, fees: DEPOSIT });   // version 2 replaces version 1 before sending
    await svc.send(R, rid, { expectedVersion: twice ? 2 : 1 });
    await svc.signedOffline(R, rid, { expectedVersion: twice ? "2" : "1", reason: "Signed at the office" }, pdf(`r160a2 ${given}`));
    const [qid, version] = sql(`select coalesce(string_agg(q.id::text || '|' || v.id::text, ','), '') from money_trust_request q join fo_retainer_version v on v.id = q.retainer_version_id where v.retainer_id = '${rid}'`).split("|");
    return { ...p, rid, qid, version };
  };
  const stateOf = (q: string) => sql(`select coalesce(number, 'none') || ':' || (prepared_at is not null)::text || ':' || (sent_at is not null)::text || ':' || (cancelled_at is not null)::text || ':' || amount_minor || ':' || coalesce(estimated_tax_minor::text, '-') from money_trust_request where id = '${q}'`);
  const audits = (q: string, action: string) => count("audit_event", `entity_key = '${q}' and action = '${action}'`);
  const invoices0 = count("money_invoice");
  const mailTo = (to: string) => mail.sent.filter((m) => m.to === to.toLowerCase());

  const ada = await prepared("Ada");
  ok("R1.60 a2 setup: Ada's paper signature prepared one request: CAD 1,000.00 + 130.00 estimated tax, PREPARED, no number", !!ada.qid && stateOf(ada.qid) === "none:true:false:false:100000:13000", stateOf(ada.qid));

  // ------------------------------------------------------------- case 8: Send (R7, B5, B9)
  const s0 = await call(tR, "POST", `/requests/${ada.qid}/send`);
  ok("R1.60 a2 case 8 fail (R7, B7): with the trust details empty, Send is refused 409 \"Add your trust payment details\"; the request stays PREPARED with no number, no email, no sent audit line",
    s0.status === 409 && s0.body?.code === "NO_TRUST_DETAILS" && /Add your trust payment details/.test(s0.body?.detail ?? "") && stateOf(ada.qid) === "none:true:false:false:100000:13000" && mailTo(ada.email).length === 0 && audits(ada.qid, "trust_money.request_sent") === 0, s0);
  sql(`update money_payment_settings set trust_details = 'Trust account (Sample R1.60): transit 00011, institution 001, account 1234567' where firm_id = '${A}'`);
  const s1 = await call(tR, "POST", `/requests/${ada.qid}/send`);
  const num = sql(`select coalesce(number, '') from money_trust_request where id = '${ada.qid}'`), m = mailTo(ada.email)[0];
  const body = m ? `${m.subject}\n${m.text}\n${m.html ?? ""}` : "";
  ok("R1.60 a2 case 8 pass (B5): with the details filled, Send answers 200 Sent with the database's DR- number, CAD 1,000.00 + 130.00 = 1,130.00, and one sent audit line",
    s1.status === 200 && s1.body?.status === "Sent" && /^DR-\d+$/.test(num) && s1.body?.number === num && s1.body?.totalMinor === 113000 && s1.body?.email === "SENT" && stateOf(ada.qid) === `${num}:true:true:false:100000:13000` && audits(ada.qid, "trust_money.request_sent") === 1, s1);
  ok("R1.60 a2 case 8 pass (AG-6-61 §5.5): Ada's one email holds the number, CAD 1,130.00 with CAD 130.00 estimated tax, and the trust details; its purpose once (break a2 m4)",
    mailTo(ada.email).length === 1 && body.includes(num) && /signed retainer \(Deposit on signing\)\./.test(body) && !/Deposit on signing: Deposit on signing/.test(body) && /CAD 1,130\.00/.test(body) && /CAD 130\.00 estimated tax/.test(body) && body.includes("transit 00011") && m?.templateKey === "client_money.deposit_request", body.slice(0, 600));
  const read1 = await call(tR, "GET", `/requests/${ada.qid}`);
  ok("R1.60 a2 case 8 fail (B9, P-829): neither the email nor the request read offers a card or a pay link (no \"card\", no link, no attachment)",
    !/\bcard\b/i.test(body) && !/https?:\/\//.test(body) && !/pay link/i.test(body) && !(m?.attachments?.length) && !/card|payLink/i.test(JSON.stringify(read1.body)), { body: body.slice(0, 400), read: read1.body });
  ok("R1.60 a2 case 8 pass: the read says Sent, with its number, estimated tax and total", read1.status === 200 && read1.body?.status === "Sent" && read1.body?.number === num && read1.body?.estimatedTaxMinor === 13000 && read1.body?.totalMinor === 113000, read1.body);
  const s2 = await call(tR, "POST", `/requests/${ada.qid}/send`);
  ok("R1.60 a2 case 8 fail: Send again is refused 409 ALREADY_SENT; the number stays, no second email", s2.status === 409 && s2.body?.code === "ALREADY_SENT" && stateOf(ada.qid).startsWith(`${num}:`) && mailTo(ada.email).length === 1, s2);
  ok("R1.60 a2 case 8 pass (R1, R15): Send writes no invoice", count("money_invoice") === invoices0);

  // ------------------------------------------------------------- case 9: who may act (R9)
  const ben = await prepared("Ben");
  const keyless = [await call(tT, "POST", `/requests/${ben.qid}/send`), await call(tO, "POST", `/requests/${ben.qid}/send`), await call(tT, "PATCH", `/requests/${ben.qid}`, { amountMinor: 1, estimatedTaxMinor: 0 }),
    await call(tO, "PATCH", `/requests/${ben.qid}`, { amountMinor: 1, estimatedTaxMinor: 0 }), await call(tT, "POST", `/requests/${ben.qid}/cancel`, { reason: "Not mine (Sample)" }), await call(tO, "POST", `/requests/${ben.qid}/cancel`, { reason: "Not mine (Sample)" })];
  ok("R1.60 a2 case 9 fail (R9, AG-6-61 §8): a Case Manager and a Case Officer (no agent/payment:record) are refused Send, Edit amount and Don't send, 403 each; Ben's request is untouched",
    keyless.every((r) => r.status === 403) && stateOf(ben.qid) === "none:true:false:false:100000:13000", keyless.map((r) => r.status));
  const firmB = [await call(tS, "GET", `/requests/${ben.qid}`), await call(tS, "POST", `/requests/${ben.qid}/send`), await call(tS, "PATCH", `/requests/${ben.qid}`, { amountMinor: 1, estimatedTaxMinor: 0 }), await call(tS, "POST", `/requests/${ben.qid}/cancel`, { reason: "Other firm (Sample)" })];
  ok("R1.60 a2 case 9 fail (PF-12): firm B's Owner reads, sends, edits and cancels firm A's request as not found (404 each); nothing changes", firmB.every((r) => r.status === 404) && stateOf(ben.qid) === "none:true:false:false:100000:13000", firmB.map((r) => r.status));
  const unseen = new TrustMoney(db, auditEvent, { now: () => new Date() }, null, async () => ({ cases: [], parties: [] }), new TrustDocuments(), pgRetainerVersionSigned);
  const c5 = [await refusal(() => unseen.send(R, ben.qid)), await refusal(() => unseen.editAmount(R, ben.qid, { amountMinor: 1, estimatedTaxMinor: 0 })), await refusal(() => unseen.cancel(R, ben.qid, { reason: "Unseen (Sample)" }))];
  ok("R1.60 a2 case 9 fail (R9, C5): a caller whose money scope does not hold Ben is answered 404 for Send, Edit amount and Don't send, as the read; nothing changes",
    c5.every((r) => r?.status === 404) && stateOf(ben.qid) === "none:true:false:false:100000:13000", c5.map((r) => r?.status));
  const benSeen = new TrustMoney(db, auditEvent, { now: () => new Date() }, null, async () => ({ cases: [], parties: [ben.personId] }), new TrustDocuments(), pgRetainerVersionSigned);
  const benEdit = await benSeen.editAmount(R, ben.qid, { amountMinor: 100500, estimatedTaxMinor: 13065 });
  ok("R1.60 a2 case 9 pass (R9): the same caller with Ben in their scope edits it (the scope, not the role, decides)", benEdit.changed === true && stateOf(ben.qid) === "none:true:false:false:100500:13065", stateOf(ben.qid));

  // ------------------------------------------------------------- case 10: Edit amount (R10)
  const e1 = await call(tR, "PATCH", `/requests/${ben.qid}`, { amountMinor: 120000, estimatedTaxMinor: 15600, currency: "CAD" });
  const editLine = sql(`select (detail->>'amountMinor_before') || ':' || (detail->>'estimatedTaxMinor_before') || ' => ' || (detail->>'amountMinor_after') || ':' || (detail->>'estimatedTaxMinor_after') from audit_event where entity_key = '${ben.qid}' and action = 'trust_money.request_amount_edited' order by at desc limit 1`);
  ok("R1.60 a2 case 10 pass (R10): Edit amount while PREPARED stores CAD 1,200.00 + 156.00, still PREPARED with no number, with one before-and-after audit line",
    e1.status === 200 && e1.body?.status === "Prepared" && e1.body?.totalMinor === 135600 && stateOf(ben.qid) === "none:true:false:false:120000:15600" && audits(ben.qid, "trust_money.request_amount_edited") === 2
      && editLine === "100500:13065 => 120000:15600", { e1, editLine });
  const same = await call(tR, "PATCH", `/requests/${ben.qid}`, { amountMinor: 120000, estimatedTaxMinor: 15600 });
  ok("R1.60 a2 case 10 pass: the same figures again change nothing and write no audit line", same.status === 200 && same.body?.changed === false && audits(ben.qid, "trust_money.request_amount_edited") === 2, same.body);
  const badEdits = [await call(tR, "PATCH", `/requests/${ben.qid}`, { amountMinor: 0, estimatedTaxMinor: 0 }), await call(tR, "PATCH", `/requests/${ben.qid}`, { amountMinor: 1000, estimatedTaxMinor: -1 }),
    await call(tR, "PATCH", `/requests/${ben.qid}`, { amountMinor: 10.5, estimatedTaxMinor: 0 }), await call(tR, "PATCH", `/requests/${ben.qid}`, { amountMinor: 1000 }),
    await call(tR, "PATCH", `/requests/${ben.qid}`, { amountMinor: 1000, estimatedTaxMinor: 0, currency: "USD" }), await call(tR, "PATCH", `/requests/${ben.qid}`, { amountMinor: 1000, estimatedTaxMinor: 0, purpose: "x" }),
    await call(tR, "PATCH", `/requests/${ben.qid}`, { amountMinor: 2_000_000_000, estimatedTaxMinor: 2_000_000_000 })];
  ok("R1.60 a2 case 10 fail (R10): a zero amount, a negative tax, a fraction of a cent, a missing tax, another currency, an unknown field and a total past the most one request holds are each refused 422; nothing changes",
    badEdits.every((r) => r.status === 422) && stateOf(ben.qid) === "none:true:false:false:120000:15600", badEdits.map((r) => `${r.status} ${JSON.stringify(r.body).slice(0, 80)}`));
  const benSend = await call(tR, "POST", `/requests/${ben.qid}/send`);
  const benNum = sql(`select coalesce(number, '') from money_trust_request where id = '${ben.qid}'`);
  const e2 = await call(tR, "PATCH", `/requests/${ben.qid}`, { amountMinor: 90000, estimatedTaxMinor: 11700 });
  ok("R1.60 a2 case 10 fail (R10): once sent (with the edited figures, CAD 1,356.00 in the email), Edit amount is refused 409 ALREADY_SENT and the figures stay",
    benSend.status === 200 && /CAD 1,356\.00/.test(mailTo(ben.email)[0]?.text ?? "") && e2.status === 409 && e2.body?.code === "ALREADY_SENT" && stateOf(ben.qid) === `${benNum}:true:true:false:120000:15600`, { benSend: benSend.body, e2 });

  // ------------------------------------------------------------- case 11: Don't send (R11, B4)
  const cy = await prepared("Cy");
  const c0 = await call(tR, "POST", `/requests/${cy.qid}/cancel`, { reason: "" });
  ok("R1.60 a2 case 11 fail (R11): Don't send with an empty reason is refused 422 and the request stays PREPARED", c0.status === 422 && stateOf(cy.qid) === "none:true:false:false:100000:13000", c0);
  const c1 = await call(tR, "POST", `/requests/${cy.qid}/cancel`, { reason: "The client will pay at the first meeting (Sample)" });
  const dontLine = sql(`select summary || '|' || (detail->>'dontSend') from audit_event where entity_key = '${cy.qid}' and action = 'trust_money.request_cancelled'`);
  ok("R1.60 a2 case 11 pass (R11): Don't send with a reason cancels it: Cancelled, no number, the reason kept, one audit line saying Don't send",
    c1.status === 200 && c1.body?.status === "Cancelled" && c1.body?.number === null && stateOf(cy.qid) === "none:true:false:true:100000:13000" && sql(`select cancel_reason from money_trust_request where id = '${cy.qid}'`) === "The client will pay at the first meeting (Sample)"
      && /Don't send/.test(dontLine) && dontLine.endsWith("|true"), { c1: c1.body, dontLine });
  const afterCancel = [await call(tR, "POST", `/requests/${cy.qid}/send`), await call(tR, "PATCH", `/requests/${cy.qid}`, { amountMinor: 1000, estimatedTaxMinor: 0 })];
  ok("R1.60 a2 case 11 fail (rule 5): a request cancelled by Don't send never takes a number: Send and Edit amount are refused 409 CANCELLED", afterCancel.every((r) => r.status === 409 && r.body?.code === "CANCELLED") && stateOf(cy.qid) === "none:true:false:true:100000:13000", afterCancel.map((r) => r.body));
  const signed: RetainerSigned = { retainerId: cy.rid, retainerVersionId: cy.version, version: 1, kind: "RETAINER", via: "E_SIGNED", representativeStaffId: R.staffId, personId: cy.personId, companyId: null, prospectId: cy.id,
    actor: "system:signing-webhook", fees: DEPOSIT.map((f) => ({ label: f.label, amountMinor: String(f.amountMinor), currency: "CAD", when: f.when })) };
  const replay = await db.$transaction((tx) => prepareDepositOnSigning(tx, { audit: auditEvent, notifications: null }, A, signed));
  ok("R1.60 a2 case 11 pass (B4): a replay of the signing after Don't send writes nothing (the cancelled request keeps its version)", replay === null && count("money_trust_request", `retainer_version_id = '${cy.version}'`) === 1);
  const sentCancel = await call(tR, "POST", `/requests/${ada.qid}/cancel`, { reason: "Agreed with the client to wait (Sample)" });
  ok("R1.60 a2 case 11 pass (R11): a request sent and then cancelled by a person keeps its DR- number", sentCancel.status === 200 && sentCancel.body?.number === num && stateOf(ada.qid) === `${num}:true:true:true:100000:13000`, sentCancel.body);

  // ------------------------------------------------------------- case 16: a retainer undone after signing (R17, gap G5's fake)
  const dee = await prepared("Dee"), eve = await prepared("Eve");
  const g5 = fakeRetainerVersionSigned();
  g5.sign(A, dee.version); g5.sign(A, eve.version);
  const seeAll = async () => ({ cases: [] as string[], parties: [dee.personId, eve.personId] });
  const t16 = new TrustMoney(db, auditEvent, { now: () => new Date() }, mail, seeAll, new TrustDocuments(), g5);
  const eveSent = await t16.send(R, eve.qid);
  g5.unsign(A, dee.version); g5.unsign(A, eve.version);   // AG-05's undo, on the fake (it does not exist on main)
  ok("R1.60 a2 case 16 fail (R17, correction 3): undoing the retainers cancels nothing by itself: Dee's request is still PREPARED and Eve's sent one is untouched",
    stateOf(dee.qid) === "none:true:false:false:100000:13000" && stateOf(eve.qid) === `${eveSent.number}:true:true:false:100000:13000`, [stateOf(dee.qid), stateOf(eve.qid)]);
  const r16 = await refusal(() => t16.send(R, dee.qid));
  ok("R1.60 a2 case 16 fail (R17): Send of Dee's PREPARED request is refused 409 with \"This retainer is no longer signed …\", offering Cancel; nothing is sent",
    r16?.status === 409 && r16.body.code === "RETAINER_NOT_SIGNED" && String(r16.body.detail).startsWith(NO_LONGER_SIGNED) && JSON.stringify(r16.body.offer) === '["cancel"]' && stateOf(dee.qid) === "none:true:false:false:100000:13000" && mailTo(dee.email).length === 0, r16);
  const c16 = await t16.cancel(R, dee.qid, { reason: "The retainer was undone (Sample)" });
  ok("R1.60 a2 case 16 pass (R17): Cancel with a reason works on it: Cancelled, no number", c16.status === "Cancelled" && stateOf(dee.qid) === "none:true:false:true:100000:13000", c16);
  const fresh = await prepared("Fay");
  const r16b = await refusal(() => new TrustMoney(db, auditEvent, { now: () => new Date() }, null, async () => ({ cases: [], parties: [fresh.personId] })).send(R, fresh.qid));
  ok("R1.60 a2 case 16 fail (fail closed): with no signed-state reader bound, Send is refused 409 and nothing is sent", r16b?.status === 409 && r16b.body.code === "RETAINER_CHECK_UNAVAILABLE" && stateOf(fresh.qid).startsWith("none:true:false:false"), r16b);
  const fay = await call(tR, "POST", `/requests/${fresh.qid}/send`);
  ok("R1.60 a2 case 16 pass (the app's wiring): through the route, the real adapter answers Fay's retainer signed (Signed on paper), so Send goes through", fay.status === 200 && /^DR-/.test(String(fay.body?.number)), fay.body);

  // ------------------------------------------------------------- #3033's unsent request is not PREPARED (B6)
  const staff = new TrustMoney(db, auditEvent, { now: () => new Date() }, null, async () => ({ cases: [], parties: [ada.personId] }), new TrustDocuments(), pgRetainerVersionSigned);
  sql(`update money_payment_settings set trust_details = null where firm_id = '${A}'`);
  const waiting = await staff.createRequest(R, { personId: ada.personId, amountMinor: 20000, currency: "CAD", purpose: "Retainer top-up (Sample)" }) as { id: string };
  sql(`update money_payment_settings set trust_details = 'Trust account (Sample R1.60): transit 00011, institution 001, account 1234567' where firm_id = '${A}'`);
  const w = [await refusal(() => staff.send(R, waiting.id)), await refusal(() => staff.editAmount(R, waiting.id, { amountMinor: 100, estimatedTaxMinor: 0 }))];
  ok("R1.60 a2 B6 fail: Send and Edit amount on #3033's unsent request (not PREPARED) are refused 409 NOT_PREPARED; it stays unsent", w.every((r) => r?.status === 409 && r.body.code === "NOT_PREPARED") && stateOf(waiting.id) === "none:false:false:false:20000:-", w.map((r) => r?.body.code));

  // ------------------------------------------------------------- breaker a1 r7 M1: Paid counts the estimated tax
  const dep = (q: string, who: string, amountMinor: number, key: string) => call(tR, "POST", "/deposits", { personId: who, trustRequestId: q, method: "E_TRANSFER", amountMinor, currency: "CAD", idempotencyKey: key });
  const d1 = await dep(fresh.qid, fresh.personId, 100000, `r160a2-${process.pid}-1`), part = await call(tR, "GET", `/requests/${fresh.qid}`);
  ok("R1.60 a2 M1 fail: CAD 1,000.00 received on a CAD 1,000.00 + 130.00 request reads Part paid (the estimated tax is still due), never Paid", d1.status === 201 && part.body?.status === "Part paid" && !part.body?.extraNote, [d1.status, part.body]);
  const d2 = await dep(fresh.qid, fresh.personId, 13000, `r160a2-${process.pid}-2`), full = await call(tR, "GET", `/requests/${fresh.qid}`);
  ok("R1.60 a2 M1 pass: with CAD 130.00 more (1,130.00 in all) it reads Paid, with no \"more than requested\" note", d2.status === 201 && full.body?.status === "Paid" && full.body?.paidMinor === 113000 && !full.body?.extraNote, full.body);
  const d3 = await dep(fresh.qid, fresh.personId, 500, `r160a2-${process.pid}-3`), over = await call(tR, "GET", `/requests/${fresh.qid}`);
  ok("R1.60 a2 M1 pass: CAD 5.00 more reads \"CAD 5.00 more than requested\" (counted over amount + estimated tax)", d3.status === 201 && over.body?.extraNote === "CAD 5.00 more than requested", over.body);

  // ------------------------------------------------------------- trust answered No after preparing (review a2 Nit 2, break m3)
  const hal = await prepared("Hal");   // after the deposits above: trust answered No now still shows (money held), so the refusal is 409, not 404
  const no = await call(tR, "PUT", "/answer", { answer: "NO" });
  const off = [await call(tR, "POST", `/requests/${hal.qid}/send`), await call(tR, "PATCH", `/requests/${hal.qid}`, { amountMinor: 1000, estimatedTaxMinor: 0 })];
  ok("R1.60 a2 fail (review a2 Nit 2): with trust answered No (money still held), Send and Edit amount are both refused 409 TRUST_OFF; Hal's request is untouched",
    no.status === 200 && off.every((r) => r.status === 409 && r.body?.code === "TRUST_OFF") && stateOf(hal.qid) === "none:true:false:false:100000:13000", off.map((r) => r.body));
  const back = await call(tR, "PUT", "/answer", { answer: "YES" }), halEdit = await call(tR, "PATCH", `/requests/${hal.qid}`, { amountMinor: 1000, estimatedTaxMinor: 130 });
  ok("R1.60 a2 pass: trust answered Yes again, Edit amount on Hal's request works", back.status === 200 && halEdit.status === 200 && stateOf(hal.qid) === "none:true:false:false:1000:130", halEdit.body);

  // ------------------------------------------------------------- gap G5's port: one contract, fake and adapter
  const gus = await prepared("Gus", true), gusV1 = sql(`select id from fo_retainer_version where retainer_id = '${gus.rid}' and n = 1`);
  ok("R1.60 a2 G5 setup: Gus's retainer was signed as version 2 (version 1 replaced before sending), and its request names version 2",
    !!gusV1 && gusV1 !== gus.version && sql(`select n from fo_retainer_version where id = '${gus.version}'`) === "2", { gusV1, v: gus.version });
  const g5Fake = (): RetainerVersionSignedHarness => {
    const f = fakeRetainerVersionSigned(); f.sign(A, gus.version);
    return { port: f, firmId: A, otherFirmId: B, signedVersionId: gus.version, earlierVersionId: gusV1, inTransaction: (fn) => fn(undefined), unsign: async () => f.unsign(A, gus.version) };
  };
  const g5Pg = (): RetainerVersionSignedHarness => ({ port: pgRetainerVersionSigned, firmId: A, otherFirmId: B, signedVersionId: gus.version, earlierVersionId: gusV1,
    inTransaction: async (fn) => { let out: unknown; await db.$transaction(async (tx) => { out = await fn(tx); throw new Error("rollback"); }).catch((e) => { if ((e as Error).message !== "rollback") throw e; }); return out as never; },
    // AG-05's undo does not exist on main and fo_retainer refuses any change to a signed retainer, so the stand-in turns
    // that table's triggers off inside this transaction only; it is rolled back, and the last check below proves it.
    unsign: async (tx) => { await (tx as typeof db).$executeRawUnsafe("alter table fo_retainer disable trigger user"); await (tx as typeof db).$executeRaw`update fo_retainer set status = 'WITHDRAWN', withdrawn_reason = 'contract (Sample)', withdrawn_at = now(), withdrawn_by = 'system:r160a2-contract', offline_at = null, offline_reason = null, offline_by = null, offline_file_key = null, offline_file_sha256 = null where id = ${gus.rid}::uuid`; } });
  await runContract(retainerVersionSignedPortContract, "fakeRetainerVersionSigned", g5Fake, ok);
  await runContract(retainerVersionSignedPortContract, "pgRetainerVersionSigned", g5Pg, ok);
  const broken = await runContract(retainerVersionSignedPortContract, "alwaysSigned", (): RetainerVersionSignedHarness => ({ ...g5Pg(), port: { retainerVersionSigned: async () => true } }), null);
  ok("R1.60 a2 G5 fail: an adapter that always answers signed fails the contract", broken.failed.length >= 2, broken);
  const anyVersion: RetainerVersionSignedHarness["port"] = { async retainerVersionSigned(tx, firmId, v) {   // review a2 Nit 1: the status alone, not the version
    const [r] = await (tx as typeof db).$queryRaw<{ status: string }[]>`select r.status::text as status from fo_retainer_version x join fo_retainer r on r.firm_id = x.firm_id and r.id = x.retainer_id where x.firm_id = ${firmId}::uuid and x.id = ${v}::uuid`;
    return r?.status === "SIGNED" || r?.status === "SIGNED_OFFLINE"; } };
  const loose = await runContract(retainerVersionSignedPortContract, "statusOnly", (): RetainerVersionSignedHarness => ({ ...g5Pg(), port: anyVersion }), null);
  ok("R1.60 a2 G5 fail (review a2 Nit 1): an adapter that reads the retainer's status but not which version fails the contract's earlier-version case", loose.failed.includes("an earlier version of a signed retainer answers false (only the signed version is signed)"), loose);
  ok("R1.60 a2 G5: the retainer is still Signed on paper after the contract's rolled-back change", sql(`select status from fo_retainer where id = '${gus.rid}'`) === "SIGNED_OFFLINE");

  // ------------------------------------------------------------- no invoice anywhere, none in the code path
  ok("R1.60 a2 pass (R1): after every case, no money_invoice row beyond the ones before", count("money_invoice") === invoices0);
  const src = readFileSync(join(STUDIO, "api", "src", "client-money", "trust", "service.ts"), "utf8").replace(/^\s*\/\/.*$/gm, "");
  const sendSrc = src.slice(src.indexOf("async send("), src.indexOf("async deposit("));
  ok("R1.60 a2 pass (R1): Send's and Edit amount's code names no invoice table or service", sendSrc.length > 500 && !/money_invoice|moneyInvoice|InvoiceDrafts|InvoiceMoney|invoiceInScope/.test(sendSrc));
} catch (e) {
  fail++;
  console.log(`FAIL  R1.60 a2: the check stopped — ${String((e as Error)?.stack ?? e).slice(0, 1500)}`);
} finally {
  await app?.close().catch(() => undefined);
  await db.$disconnect();
  try { execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]); } catch { /* the prune tool drops it */ }
  rmSync(WORK, { recursive: true, force: true });
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
