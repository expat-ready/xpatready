// FO-7s3r part 1 (R1.60 j_60 W4; FO-7s3a's brief, "Missing routes" (1); AG-6-60 §8, AG-6-61, AG-6-62; screens/R1.60/rules.md
// R9; Lead 3's "total due = amount + estimated tax", 7269055139 on #3681; C5 as ruled by Lead B on #1878): a client's trust
// requests, `GET /api/front-office/money/trust/requests?party=<kind>:<id>&case=&status=&pageSize=&after=`, key
// agent/invoice:show, newest first, one cursor, at most 50 a page, each item with its status in the API's words, amount,
// estimated tax, total due, paid, purpose and the retainer version it came from. Through the app's own wiring (the trust
// feature, PF-4's guard, local sign-in), on a request prepared by a real Signed offline (FO-5) and requests made through
// the route. Each line a pass and a fail. One scratch database (every migration, the Sample seeds), dropped at the end.
// Fake mail, no network, no model call (US$0). Figures and names Sample (Ontario 13 %).
//   tsx --tsconfig api/tsconfig.json tests/check_fo7s3r_trust_request_list.ts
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
const DB = `xr_studio_fo7s3r_${process.pid}`, URL_ = `postgresql://xr_studio@127.0.0.1:54329/${DB}`;
const WORK = join(STUDIO, "var", `fo7s3r-check-${process.pid}`);

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 600)}` : ""}`); };
const sql = (q: string) => execFileSync(join(BIN, "psql"), [URL_, "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8" }).trim();
const pdf = (s: string) => { const b = Buffer.from(`%PDF-1.4\n% ${s}\n%%EOF\n`); return { bytes: new Uint8Array(b), size: b.length }; };
type Item = { id: string; number: string | null; status: string; amountMinor: number; currency: string; estimatedTaxMinor: number | null; totalMinor: number; paidMinor: number; purpose: string; retainerVersionId: string | null; caseId: string | null; createdAt: string };
type Page = { items: Item[]; pageSize: number; next: string | null };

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
  const { TrustRequestList, REQUEST_STATUSES: API_STATUSES } = await import("../api/src/client-money/trust/list.ts");
  const { RequestList, REQUEST_STATUSES: WEB_STATUSES } = await import("../web/src/modules/client-money/trust/requests/contract.ts");
  const { auditEvent, platformAuditWorkspaceId } = await import("../api/src/platform/audit/audit-event.ts");
  const { dutiesOf } = await import("../api/src/platform/identity/keys.ts");
  const { LocalFiles } = await import("../api/src/front-office/files.ts");
  const { buildDocx } = await import("../api/src/front-office/retainers/docx.ts");
  const { Retainers } = await import("../api/src/front-office/retainers/service.ts");
  const { Leads } = await import("../api/src/front-office/sales/leads.ts");
  const { Prospects } = await import("../api/src/front-office/sales/prospects.ts");
  const { ConsentStore } = await import("../api/src/platform/messages/consent/consent-store.ts");
  const { EVERYONE_SEES_ALL, writeSetting } = await import("../api/src/platform/settings.ts");
  const { withFirm } = await import("../api/src/platform/firm-scope.ts");
  const { clearingConflicts } = await import("./lib/conflict-clear.ts");
  type StaffContext = import("../api/src/platform/identity/keys.ts").StaffContext;
  const clock = new (class extends PlatformClock { override now() { return Date.now(); } })();
  const local = new LocalIdentity("fo7s3r-check-signing-key-0123456789abcdef", () => clock.now());
  const providers = [Db, { provide: APP_GUARD, useClass: ConfigReadGuard }, { provide: PlatformClock, useValue: clock }, { provide: IDENTITY_PORT, useValue: local }, PlatformIdentity, PlatformGuard,
    { provide: APP_GUARD, useExisting: PlatformGuard }, { provide: APP_INTERCEPTOR, useClass: FirmWallsInterceptor }, { provide: MAIL_PORT, useValue: fakeMail() }, ...trust.providers];
  @Module({ controllers: [PlatformIdentityController, ...trust.controllers] as never[], providers: providers as never[] }) class TestApp {}
  const nest = await NestFactory.create(TestApp, { logger: false }); await nest.listen(0, "127.0.0.1"); app = nest;
  const base = `http://127.0.0.1:${(nest.getHttpServer().address() as { port: number }).port}`;
  const call = async (token: string, method: string, path: string, body?: unknown) => {
    const r = await fetch(`${base}/api/front-office/money/trust${path}`, { method, headers: { "content-type": "application/json", authorization: `Bearer ${token}` }, body: body === undefined ? undefined : JSON.stringify(body) });
    const t = await r.text(); let b: unknown = t; try { b = JSON.parse(t); } catch { /* text */ } return { status: r.status, body: b as any };   // eslint-disable-line @typescript-eslint/no-explicit-any -- API answers are read loosely, as in the other checks
  };
  const signIn = async (actorId: string, firmKey: string) => {
    const r = await fetch(`${base}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey, actorId, secondStep: true }) });
    const b = await r.json() as { token?: string }; if (!b.token) throw new Error(JSON.stringify(b)); return b.token;
  };
  const list = (token: string, q: string) => call(token, "GET", `/requests?${q}`);

  await seedSampleFirms(db);
  ok("FO-7s3r setup: the Sample firms have their pipelines", (await seedSampleFirmsFrontOffice(db)).failed.length === 0);
  const A = sql(`select id from platform_firm where key = 'sample-firm'`), B = sql(`select id from platform_firm where key = 'sample-solo'`);
  const ctxOf = (actorId: string, firmKey: string): StaffContext => {
    const [id, firmId] = sql(`select id || '|' || firm_id from platform_staff where actor_id = '${actorId}'`).split("|");
    const roles = sql(`select string_agg(role::text, ',') from platform_role_grant where staff_id = '${id}'`).split(",");
    const keys = sql(`select string_agg(distinct permission_key, ',') from platform_role_permission where role::text = any(string_to_array('${roles.join(",")}', ','))`).split(",");
    return { staffId: id, firmId, firmKey, roles, keys, duties: dutiesOf(new Set(keys)), authTime: 0, via: "local" };
  };
  const R = ctxOf("user-R", "sample-firm");
  await writeSetting(db, { firmId: A, key: EVERYONE_SEES_ALL.key, value: true, by: "system:test", workspaceId: await platformAuditWorkspaceId(db as never) });
  for (const f of [A, B]) sql(`insert into money_payment_settings (firm_id, updated_by, updated_at) values ('${f}', 'seed:FO-7s3r', now())`);
  sql(`update money_payment_settings set tax_registered = true, tax_number = '123456789RT0001', trust_details = 'Trust account (Sample FO-7s3r): transit 00011, institution 001, account 1234567' where firm_id = '${A}';
       update platform_firm set business_address = coalesce(business_address, '{}'::jsonb) || '{"province_state": "ON"}'::jsonb where id = '${A}'`);
  // user-R: firm A's Owner; user-S: firm B's Owner; user-O: firm A's Case Officer (its role loses agent/invoice:show below, in this scratch database only).
  const tR = await signIn("user-R", "sample-firm"), tS = await signIn("user-S", "sample-solo");
  ok("FO-7s3r setup: firm A's Owner answers trust YES through the route", (await call(tR, "PUT", "/answer", { answer: "YES" })).status === 200);
  ok("FO-7s3r setup: firm B's Owner answers trust YES through the route", (await call(tS, "PUT", "/answer", { answer: "YES" })).status === 200);

  // Ada's deposit request is prepared by a real Signed offline (FO-5); the trust feature armed the listener.
  const files = new LocalFiles(join(WORK, "files"));
  const svc = new Retainers(db, files, { now: () => Date.now() });
  clearingConflicts(db, { retainers: Retainers.prototype, prospects: Prospects.prototype });
  const salesPorts = { audit: auditEvent, consent: new ConsentStore(auditEvent), publicOrigin: "http://localhost:4400" };
  const leads = new Leads(db, salesPorts), pros = new Prospects(db, salesPorts);
  const tpl = await svc.uploadTemplate(R, { name: "FO-7s3r retainer (Sample)" }, { bytes: buildDocx(["Client {client.name}", "{#fees}", "{label}: {amount}", "{/fees}"]), size: 1000 });
  let n = 0;
  /** A new lead engaged as a prospect: its person is in the Owner's money view (C5's party half is the prospects' subjects). */
  const person = async (given: string) => { const l = await lead(given); await pros.engage(R, l.id); return l; };
  const lead = async (given: string) => (await leads.add(R, { requestId: randomUUID(), givenNames: given, familyName: "Sample", email: `${given.toLowerCase()}${++n}@example.com`, source: "Phone call" })) as { id: string; person: { id: string } };
  const ada = await lead("Ada");
  const rid = (await svc.draft(R, (await pros.engage(R, ada.id)).id, { templateId: tpl.id, fees: [{ label: "Deposit on signing", amountMinor: 100000, when: "ON_SIGNING" }] })).id;
  await svc.send(R, rid, { expectedVersion: 1 });
  await withFirm(A, () => svc.signedOffline(R, rid, { expectedVersion: "1", reason: "Signed at the office" }, pdf("fo7s3r Ada")));
  const [prepId, versionId] = sql(`select coalesce(string_agg(q.id::text || '|' || v.id::text, ','), '|') from money_trust_request q join fo_retainer_version v on v.id = q.retainer_version_id where v.retainer_id = '${rid}'`).split("|");
  ok("FO-7s3r setup: Ada's paper signature prepared one deposit request (CAD 1,000.00 + 130.00 estimated tax)", !!prepId && sql(`select amount_minor || ':' || estimated_tax_minor from money_trust_request where id = '${prepId}'`) === "100000:13000");
  // Two later requests through the route: one sent (the trust details are filled), one cancelled.
  const sentReq = await call(tR, "POST", "/requests", { personId: ada.person.id, amountMinor: 50000, currency: "CAD", purpose: "Second deposit (Sample)" });
  const cancelReq = await call(tR, "POST", "/requests", { personId: ada.person.id, amountMinor: 20000, currency: "CAD", purpose: "Third deposit (Sample)" });
  const cancelled = await call(tR, "POST", `/requests/${cancelReq.body?.id}/cancel`, { reason: "Asked twice (Sample)" });
  ok("FO-7s3r setup: two more requests for Ada through the route, one Sent and one Cancelled", sentReq.status === 201 && /^DR-\d+$/.test(sentReq.body?.number ?? "") && cancelled.status === 200, { sentReq, cancelled });
  const ben = await person("Ben");
  const benReq = await call(tR, "POST", "/requests", { personId: ben.person.id, amountMinor: 30000, currency: "CAD", purpose: "Ben's deposit (Sample)" });
  ok("FO-7s3r setup: one request for Ben through the route", benReq.status === 201, benReq);

  // ------------------------------------------------------------- 1: a client's requests, newest first, in the API's words
  const adaList = await list(tR, `party=person:${ada.person.id}`);
  const items = (adaList.body?.items ?? []) as Item[], prep = items.find((i) => i.id === prepId);
  ok("FO-7s3r 1 pass: Ada's list answers 200 newest first: Cancelled, Sent, Prepared",
    adaList.status === 200 && items.map((i) => i.status).join(",") === "Cancelled,Sent,Prepared" && items.map((i) => i.id).join(",") === [cancelReq.body?.id, sentReq.body?.id, prepId].join(","), adaList.body);
  ok("FO-7s3r 1 pass: the Prepared request has no number, amount 1,000.00, estimated tax 130.00, total due 1,130.00, nothing paid, and its retainer version",
    prep?.number === null && prep.amountMinor === 100000 && prep.estimatedTaxMinor === 13000 && prep.totalMinor === 113000 && prep.paidMinor === 0 && prep.retainerVersionId === versionId && prep.currency === "CAD", prep);
  const sentItem = items.find((i) => i.id === sentReq.body?.id);
  ok("FO-7s3r 1 pass: a request with no estimated tax has total due = its amount, and its DR- number", sentItem?.estimatedTaxMinor === null && sentItem.totalMinor === 50000 && sentItem.number === sentReq.body?.number, sentItem);
  ok("FO-7s3r 1 pass: the answer parses with the web contract's RequestList", RequestList.safeParse(adaList.body).success, RequestList.safeParse(adaList.body).error?.issues);
  ok("FO-7s3r 1 fail: Ben's request is never in Ada's list (and Ada's never in Ben's)",
    !items.some((i) => i.id === benReq.body?.id) && !((await list(tR, `party=person:${ben.person.id}`)).body?.items as Item[] ?? []).some((i) => i.id === prepId), items.map((i) => i.id));
  const onlyPrep = await list(tR, `party=person:${ada.person.id}&status=Prepared`);
  ok("FO-7s3r 1 pass: status=Prepared lists only the prepared one", onlyPrep.status === 200 && (onlyPrep.body?.items as Item[]).map((i) => i.id).join(",") === prepId, onlyPrep.body);
  const partPaid = await list(tR, `party=person:${ada.person.id}&status=Part%20paid`);
  ok("FO-7s3r 1 pass: status=\"Part paid\" is one of the six words (none here: an empty page)", partPaid.status === 200 && (partPaid.body?.items as Item[]).length === 0, partPaid);

  ok("FO-7s3r 1 pass (review part 1 round 3, Nit 2): the API's six status words and the web contract's are the same list, in the same order",
    JSON.stringify(API_STATUSES) === JSON.stringify(WEB_STATUSES), { api: API_STATUSES, web: WEB_STATUSES });

  // ------------------------------------------------------------- 2: C5 and firm walls
  const unseen = new TrustRequestList(db, async () => ({ cases: [], parties: [ben.person.id] }));
  const outside = await withFirm(A, () => unseen.list(R, { party: `person:${ada.person.id}` }));
  ok("FO-7s3r 2 fail (C5): a reader whose money view does not hold Ada gets an empty list, never another client's request", outside.items.length === 0, outside);
  const inside = await withFirm(A, () => new TrustRequestList(db, async () => ({ cases: [], parties: [ada.person.id] })).list(R, { party: `person:${ada.person.id}` }));
  ok("FO-7s3r 2 pass (C5): with Ada in the same reader's view, her three requests", inside.items.length === 3 && !inside.items.some((i: Item) => i.id === benReq.body?.id), inside.items.length);
  const firmB = await list(tS, `party=person:${ada.person.id}`);
  ok("FO-7s3r 2 fail (PF-12): firm B's Owner naming firm A's client is a 404, and no item leaks", firmB.status === 404 && !JSON.stringify(firmB.body).includes(prepId), firmB);

  // ------------------------------------------------------------- 3: the key
  // Review part 1 round 3 (fresh reviewer, Important 1): the route's key is the read key, not the write key. A Case
  // Officer holds agent/invoice:show and never agent/payment:record, so their 200 fails if the route asks the write key.
  const coKeys = sql(`select string_agg(permission_key, ',' order by permission_key) from platform_role_permission where role::text = 'CASE_OFFICER' and permission_key in ('agent/invoice:show', 'agent/payment:record')`);
  const tO1 = await signIn("user-O", "sample-firm");
  const withKey = await list(tO1, `party=person:${ada.person.id}`);
  ok("FO-7s3r 3 pass: a Case Officer, who holds agent/invoice:show and not agent/payment:record, is answered 200 (the read key, never the write key)",
    coKeys === "agent/invoice:show" && withKey.status === 200 && Array.isArray(withKey.body?.items), { coKeys, status: withKey.status });
  sql(`delete from platform_role_permission where role::text = 'CASE_OFFICER' and permission_key = 'agent/invoice:show'`);
  const tO = await signIn("user-O", "sample-firm");
  const noKey = await list(tO, `party=person:${ada.person.id}`);
  ok("FO-7s3r 3 fail: a reader without agent/invoice:show is refused 403, with no item", noKey.status === 403 && !JSON.stringify(noKey.body).includes(prepId), noKey);
  ok("FO-7s3r 3 pass: the Owner, who holds it, is answered 200", adaList.status === 200);

  // ------------------------------------------------------------- 4: the cursor across 51 requests
  const cara = await person("Cara");
  const dan = await lead("Dan");   // a lead never engaged: no prospect, so outside the Owner's money view
  sql(`insert into money_trust_request (firm_id, person_id, amount_minor, currency, purpose, created_by, updated_at) values ('${A}', '${dan.person.id}', 1000, 'CAD', 'Dan (Sample)', 'seed:FO-7s3r', now())`);
  const danList = await list(tR, `party=person:${dan.person.id}`);
  ok("FO-7s3r 2 fail (C5, the real adapter): Dan, a lead who is no prospect and has no case, is outside the Owner's money view: an empty page, not his request", danList.status === 200 && danList.body?.items?.length === 0, danList.body);
  // 51 unsent requests, some sharing one created_at (the tie is broken by id), written straight to the table.
  sql(`insert into money_trust_request (firm_id, person_id, amount_minor, currency, purpose, created_by, created_at, updated_at)
       select '${A}', '${cara.person.id}', 1000 + g, 'CAD', 'Sample request ' || g, 'seed:FO-7s3r', timestamptz '2026-11-01 00:00:00+00' + ((g / 3) * interval '1 minute'), now() from generate_series(1, 51) g`);
  const seen: string[] = [];
  let after: string | null = null, pages = 0, firstSize = 0;
  do {
    const p: { status: number; body: Page } = await list(tR, `party=person:${cara.person.id}${after ? `&after=${after}` : ""}`);
    if (p.status !== 200) { seen.push(`status ${p.status}`); break; }
    if (!pages) firstSize = p.body.items.length;
    seen.push(...p.body.items.map((i) => i.id)); after = p.body.next; pages++;
  } while (after && pages < 5);
  const all = sql(`select string_agg(id::text, ',' order by created_at desc, id desc) from money_trust_request where person_id = '${cara.person.id}'`).split(",");
  ok("FO-7s3r 4 pass: 51 requests page as 50 then 1, newest first, without a repeat or a gap", pages === 2 && firstSize === 50 && seen.join(",") === all.join(",") && new Set(seen).size === 51, { pages, firstSize, n: seen.length });
  const small: string[] = []; after = null; pages = 0;
  do { const p: { status: number; body: Page } = await list(tR, `party=person:${cara.person.id}&pageSize=20${after ? `&after=${after}` : ""}`); small.push(...p.body.items.map((i) => i.id)); after = p.body.next; pages++; } while (after && pages < 6);
  ok("FO-7s3r 4 pass: pageSize=20 pages 20, 20, 11 with the same order", pages === 3 && small.join(",") === all.join(","), { pages, n: small.length });
  const big = await list(tR, `party=person:${cara.person.id}&pageSize=51`), bad = await list(tR, `party=person:${cara.person.id}&after=not-a-cursor`);
  ok("FO-7s3r 4 fail: pageSize=51 is a 422 naming pageSize (at most 50 a page), and a made-up cursor a 422 naming after",
    big.status === 422 && JSON.stringify(big.body).includes("pageSize") && bad.status === 422 && JSON.stringify(bad.body).includes("after"), { big: big.body, bad: bad.body });

  // ------------------------------------------------------------- 5: the filters' words
  const bogus = await list(tR, `party=person:${ada.person.id}&status=Overdue`);
  ok("FO-7s3r 5 fail: a status outside the six words is a 422 naming status", bogus.status === 422 && JSON.stringify(bogus.body).includes("status"), bogus.body);
  const noParty = await list(tR, ""), badParty = await list(tR, `party=lead:${ada.person.id}`), badCase = await list(tR, `party=person:${ada.person.id}&case=nope`);
  ok("FO-7s3r 5 fail: no party, a party of another kind, or a case that is not an id: 422 naming the field",
    noParty.status === 422 && JSON.stringify(noParty.body).includes("party") && badParty.status === 422 && JSON.stringify(badParty.body).includes("party") && badCase.status === 422 && JSON.stringify(badCase.body).includes("case"), { noParty: noParty.body, badParty: badParty.body, badCase: badCase.body });
  const caseless = await list(tR, `party=person:${ada.person.id}&case=${randomUUID()}`);
  ok("FO-7s3r 5 pass: case=<id> keeps the requests on that case only (Ada's have none: an empty page)", caseless.status === 200 && (caseless.body?.items as Item[]).length === 0, caseless.body);

  // ------------------------------------------------------------- 5b: the guards (review part 1 round 1, Nit 2)
  const twice = await list(tR, `party=person:${ada.person.id}&party=person:${ben.person.id}`);
  ok("FO-7s3r 5 fail: party given twice is a 422 naming party (never the first or the last silently)", twice.status === 422 && JSON.stringify(twice.body).includes("party"), twice.body);
  const off = await call(tR, "PUT", "/answer", { answer: "NO" });
  const whileOff = await list(tR, `party=person:${ada.person.id}`);
  const on = await call(tR, "PUT", "/answer", { answer: "YES" });
  const whileOn = await list(tR, `party=person:${ada.person.id}`);
  ok("FO-7s3r 2 fail (AG-6-59 r4): while trust does not show (No, nothing held) the list is a 404, as every trust read / Yes again: 200",
    off.status === 200 && whileOff.status === 404 && on.status === 200 && whileOn.status === 200, { off: off.status, whileOff, on: on.status, whileOn: whileOn.status });

  const longName = `x${"y".repeat(500)}`, unknown = await list(tR, `party=person:${ada.person.id}&${longName}=1`);
  ok("FO-7s3r 5 fail (break part 1 Minor 2): an unknown parameter is a 422 naming it, cut to 40 characters, never echoed in full",
    unknown.status === 422 && JSON.stringify(unknown.body).includes("xyyy") && !JSON.stringify(unknown.body).includes(longName.slice(0, 60)), unknown.body);
  // #4804 (PF-28 (a)): the query reaches the strict zod schema, so a key given twice is a 422 naming it.
  const given2 = await list(tR, `party=person:${ada.person.id}&status=Sent&status=Paid`);
  ok("FO-7s3r 5 fail (PF-28): a filter given twice is a 422 naming it (the strict query schema)", given2.status === 422 && Object.hasOwn(given2.body?.fields ?? {}, "status"), given2.body);

  // ------------------------------------------------------------- 6: every status word as the one-request read says it (review part 1 round 1, Important 1)
  const deposit = async (rid: string, amountMinor: number, key: string) => call(tR, "POST", "/deposits", { personId: ada.person.id, trustRequestId: rid, method: "E_TRANSFER", amountMinor, currency: "CAD", reference: `FO-7s3r ${key}`, idempotencyKey: `fo7s3r-${key}-${process.pid}` });
  const sendPrep = await call(tR, "POST", `/requests/${prepId}/send`, {});
  const d1 = await deposit(sentReq.body?.id, 20000, "part"), d2 = await deposit(prepId, 100000, "amount-only");
  sql(`update money_payment_settings set trust_details = null where firm_id = '${A}'`);
  const waitReq = await call(tR, "POST", "/requests", { personId: ada.person.id, amountMinor: 40000, currency: "CAD", purpose: "Saved unsent (Sample)" });
  sql(`update money_payment_settings set trust_details = 'Trust account (Sample FO-7s3r): transit 00011, institution 001, account 1234567' where firm_id = '${A}'`);
  ok("FO-7s3r 6 setup: the prepared request sent; 200.00 paid on the 500.00 request; exactly 1,000.00 (the amount, not the tax) paid on the 1,130.00 one; one request saved unsent",
    sendPrep.status === 200 && [d1, d2].every((d) => d.status === 201) && waitReq.status === 201 && waitReq.body?.number === null, { sendPrep: sendPrep.status, d1: d1.body, d2: d2.body, waitReq: waitReq.body });
  const statusOf = async () => { const l = ((await list(tR, `party=person:${ada.person.id}`)).body?.items ?? []) as Item[]; return Promise.all(l.map(async (i) => ({ id: i.id, list: i.status, read: (await call(tR, "GET", `/requests/${i.id}`)).body?.status, paid: i.paidMinor, total: i.totalMinor }))); };
  const s1 = await statusOf(), of1 = (id: string) => s1.find((x) => x.id === id);
  ok("FO-7s3r 6 pass: Waiting, Sent-then-Part paid, tax-inclusive Part paid and Cancelled: each listed status is the one-request read's",
    s1.length === 4 && s1.every((x) => x.list === x.read) && of1(waitReq.body?.id)?.list === "Waiting" && of1(sentReq.body?.id)?.list === "Part paid" && of1(prepId)?.list === "Part paid" && of1(cancelReq.body?.id)?.list === "Cancelled", s1);
  ok("FO-7s3r 6 fail: paying exactly the amount of a request with estimated tax is not Paid (total due is 1,130.00, paid 1,000.00)", of1(prepId)?.list === "Part paid" && of1(prepId)?.paid === 100000 && of1(prepId)?.total === 113000, of1(prepId));
  const d3 = await deposit(prepId, 13000, "tax"), d4 = await deposit(sentReq.body?.id, 30000, "rest");
  const s2 = await statusOf(), of2 = (id: string) => s2.find((x) => x.id === id);
  ok("FO-7s3r 6 pass: with the estimated tax paid too, and the rest of the 500.00, both read Paid, as the read says",
    d3.status === 201 && d4.status === 201 && s2.every((x) => x.list === x.read) && of2(prepId)?.list === "Paid" && of2(sentReq.body?.id)?.list === "Paid", s2);
  const pp = await list(tR, `party=person:${ada.person.id}&status=Part%20paid`), paidF = await list(tR, `party=person:${ada.person.id}&status=Paid`), waitF = await list(tR, `party=person:${ada.person.id}&status=Waiting`);
  ok("FO-7s3r 6 pass: the Paid filter lists exactly the two paid requests, Waiting the unsent one, and Part paid none now",
    (paidF.body?.items as Item[]).map((i) => i.id).sort().join(",") === [prepId, sentReq.body?.id].sort().join(",") && (waitF.body?.items as Item[]).map((i) => i.id).join(",") === waitReq.body?.id && (pp.body?.items as Item[]).length === 0, { paid: paidF.body, wait: waitF.body, pp: pp.body });
} catch (e) {
  fail++;
  console.log(`FAIL  FO-7s3r: the check stopped — ${String((e as Error)?.stack ?? e).slice(0, 1500)}`);
} finally {
  await app?.close().catch(() => undefined);
  await db.$disconnect();
  try { execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]); } catch { /* the prune tool drops it */ }
  rmSync(WORK, { recursive: true, force: true });
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
