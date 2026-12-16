// Bulk Minor lane A (api), 16 Dec (the founder's ask: bulk PRs so the open-bug count moves). One section per qa/BUGS.md
// row this PR fixes; each section fails on origin/main 4cb1d34531 and passes with its fix. The pure sections run first
// (stand-in database and files, no server); the API sections run on an isolated copy. Sample rows only, live AI off, US$0.
// The sign-in rows (QA-832, QA-840) are in tests/check_pf4bs_sign_in.ts, beside the door's own checks.
// Run from prototype/:
//   zsh studio/tools/isolated.sh bma 4481 start --ttl 30 AI_LIVE=off PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local && tsx --tsconfig studio/api/tsconfig.json studio/tests/check_bulk_minor_api_a.ts 4481 xr_studio_bma
import "reflect-metadata";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { join } from "node:path";
import { LocalFiles } from "../api/src/front-office/files.ts";
import { auditEvent } from "../api/src/platform/audit/audit-event.ts";
import { localEmail } from "../api/src/platform/messages/channels/email/local.ts";
import { ConsentStore } from "../api/src/platform/messages/consent/consent-store.ts";
import { channelsOf } from "../api/src/platform/messages/send/channels.ts";
import { Messages } from "../api/src/platform/messages/send/messages.ts";
import { fakeAlerts } from "../ports/alert.ts";
import { FakeClock } from "../ports/clock.ts";
import { fakeJobs } from "../ports/jobs.ts";
import { client, recorder } from "./runtime/api.ts";
import { MoneyExports } from "../api/src/client-money/reports/exports.ts";
import { Retainers } from "../api/src/front-office/retainers/service.ts";
import { refusals as catalogueRefusals } from "../api/src/platform/messages/platform-templates/catalogue.ts";
import { DraftBody } from "../api/src/platform/messages/platform-templates/service.ts";
import { KINDS } from "../api/src/platform/messages/templates/registry.ts";
import { PublishBody, TemplatesService } from "../api/src/platform/messages/templates/templates.ts";

const [PORT, DBNAME] = [Number(process.argv[2] ?? 4481), process.argv[3] ?? "xr_studio_bma"];
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const { ok, summary } = recorder();
const { sql } = client(PORT, DBNAME);
const BASE = `http://localhost:${PORT}`;
type Ans = { status: number; body: any };   // eslint-disable-line @typescript-eslint/no-explicit-any -- answers are read loosely, as in the other API checks
const api = async (token: string | null, method: string, path: string, body?: unknown, actor?: string): Promise<Ans> => {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}), ...(actor ? { "x-actor": actor } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await r.text(); let j: unknown = text; try { j = JSON.parse(text); } catch { /* not JSON */ }
  return { status: r.status, body: j };
};
const signIn = async (actorId: string, firmKey = "sample-firm") => (await api(null, "POST", "/platform/session/local", { firmKey, actorId, secondStep: true })).body?.token as string;

// ------------------------------------------------------------------------------------------------ QA-541 (pure)
// The retainer's merge value client.phone: a number still marked "Fix number" (phone_readable false) is left out.
{
  const fakeDb = {
    platformFirm: { findUniqueOrThrow: async () => ({ operatingName: "Sample Firm" }) },
    platformStaff: { findFirst: async () => null },
  };
  const r = Object.assign(Object.create(Retainers.prototype), { db: fakeDb, clock: { now: () => new Date("2026-12-16T10:00:00Z").getTime() } }) as Retainers;
  const merge = (phone: string | null, phoneReadable: boolean) => (r as unknown as { mergeValues: (...a: unknown[]) => Promise<Record<string, unknown>> }).mergeValues(
    "00000000-0000-4000-8000-000000000001", { id: "p1", type: "INDIVIDUAL", subjectPerson: { id: "s1", givenNames: "Client", familyName: "A", email: "a@example.com", phone, phoneReadable }, subjectCompany: null },
    null, "rep", 1, []);
  const bad = await merge("12", false), good = await merge("+1 416 555 0100", true);
  ok("QA-541 fail: an unreadable phone (\"Fix number\") is not merged into the agreement (client.phone null)", bad["client.phone"] === null, bad["client.phone"]);
  ok("QA-541 pass: a readable phone is merged as kept", good["client.phone"] === "+1 416 555 0100", good["client.phone"]);
}

// ------------------------------------------------------------------------------------------------ QA-759 (pure)
// The message limit counts characters a person counts: 9,999 letters and one emoji (two UTF-16 units) is 10,000.
{
  const atLimit = `${"a".repeat(9_999)}\u{1F341}`, over = `${"a".repeat(10_000)}\u{1F341}`;
  const entry = { kind: "AUTOMATIC", fields: {}, mustKeep: [] };
  const sys = (b: string) => catalogueRefusals(entry, "EMAIL", "en", "A subject", b, true).filter((r) => r.field === "body");
  ok("QA-759 pass (system catalogue): 9,999 letters + one emoji publishes (no body refusal)", sys(atLimit).length === 0, sys(atLimit));
  ok("QA-759 fail (system catalogue): 10,000 letters + one emoji is refused on the body, naming 10001 characters", sys(over).length === 1 && /10001 characters; at most 10000/.test(sys(over)[0].reason), sys(over));
  const draft = (b: string) => DraftBody.safeParse({ channel: "EMAIL", language: "en", subject: "s", body: b });
  const dAt = draft(atLimit), dOver = draft(over);
  ok("QA-759 pass (system draft): the draft takes 9,999 letters + one emoji", dAt.success, dAt.success ? "ok" : dAt.error.issues);
  ok("QA-759 fail (system draft): 10,000 letters + one emoji is refused on body", !dOver.success && dOver.error.issues.some((i) => i.path[0] === "body"), dOver.success ? "accepted" : dOver.error.issues.map((i) => i.path));
  const firm = (b: string) => (Object.create(TemplatesService.prototype) as { refusals: (k: unknown, s: string, b: string) => Record<string, string> }).refusals(KINDS[0], "Following up", b);
  const pAt = PublishBody.safeParse({ subject: "s", body: atLimit, baseVersion: 0 });
  ok("QA-759 pass (firm template): 9,999 letters + one emoji passes the publish body and its refusals", pAt.success && !firm(atLimit).body, { parse: pAt.success, refusal: firm(atLimit).body });
  ok("QA-759 fail (firm template): 10,001 letters is still refused on its field, naming the limit", /10001 characters; at most 10000/.test(firm("a".repeat(10_001)).body ?? ""), firm("a".repeat(10_001)).body);
}

// ------------------------------------------------------------------------------------------------ QA-914 (pure)
// A money export's worker retried after its audit line and before done.json writes no second money_export.created line.
{
  const F = "00000000-0000-4000-8000-0000000000f1", ID = "00000000-0000-4000-8000-0000000000e1";
  const store = new Map<string, Uint8Array>(), lines: { action: string; entityKey: string }[] = [];
  let failDone = true;
  const files = {
    get: async (_f: string, k: string) => (store.has(k) ? { bytes: store.get(k)!, mediaType: "application/json" } : null),
    exists: async (_f: string, k: string) => store.has(k),
    put: async (_f: string, k: string, bytes: Uint8Array) => { if (k.endsWith("done.json") && failDone) { failDone = false; throw new Error("a crash before done.json (stand-in)"); } store.set(k, bytes); return { sha256: "x", size: bytes.length }; },
  };
  const tx = {
    $queryRaw: async () => [], $executeRaw: async () => 0,
    auditEvent: { findFirst: async (q: { where: { action: string; entityKey: string } }) => lines.find((l) => l.action === q.where.action && l.entityKey === q.where.entityKey) ?? null },
  };
  const db = { $transaction: async (fn: (t: typeof tx) => unknown) => fn(tx) };
  const audit = { record: async (_t: unknown, e: { action: string; entityKey: string }) => { lines.push({ action: e.action, entityKey: e.entityKey }); } };
  const x = new MoneyExports({ db, files, jobs: null, audit, clock: { now: () => new Date("2026-12-16T10:00:00Z") } } as unknown as ConstructorParameters<typeof MoneyExports>[0]);
  store.set(`money-exports/${ID}/request.json`, new TextEncoder().encode(JSON.stringify({ from: "2026-12-01", to: "2026-12-15", zone: "America/Toronto", kinds: ["INVOICES"], by: "staff:s1", at: "2026-12-16T09:00:00.000Z" })));
  let first = "";
  try { await x.run({ firmId: F, payload: { exportId: ID } }); } catch (e) { first = e instanceof Error ? e.message : String(e); }
  await x.run({ firmId: F, payload: { exportId: ID } });
  const created = lines.filter((l) => l.action === "money_export.created" && l.entityKey === ID).length;
  ok("QA-914 fail: a retry after the audit line and before done.json writes one money_export.created line in all (not two)", /crash/.test(first) && created === 1 && [...store.keys()].some((k) => k.endsWith("done.json")), { first, created, keys: [...store.keys()] });
}

// ------------------------------------------------------------------------------------------------ QA-618 (API)
// A firm the seed left with no consent wording (seeded before FO-2 part 3b, or its wording write failed) can switch its web
// form on: the switch gives it the Sample wording, as the booking page does. The stand-in: the solo firm's marketing
// wording removed with the write-once trigger off for this one statement (as check_fo7q_reads.ts makes its stand-ins).
{
  const SOLO = sql(`select id from platform_firm where key = 'sample-solo'`);
  const wordings = () => Number(sql(`select count(*) from msg_consent_wording where firm_id = '${SOLO}' and channel = 'EMAIL' and purpose = 'MARKETING'`));
  sql(`begin; set local session_replication_role = replica; update fo_web_form set enabled = false, consent_wording_version_id = null where firm_id = '${SOLO}'; delete from msg_consent_wording where firm_id = '${SOLO}' and channel = 'EMAIL' and purpose = 'MARKETING'; commit;`);
  const before = wordings(), T = await signIn("user-S", "sample-solo");
  const forms = await api(T, "GET", "/front-office/web-forms");
  const f = (forms.body?.forms ?? forms.body ?? [])[0];
  const on = f ? await api(T, "PUT", `/front-office/web-forms/${f.id}/enabled`, { enabled: true, version: f.version }) : { status: 0, body: forms.body };
  ok("QA-618 stand-in: the solo firm has no marketing wording before the switch, and a web form", before === 0 && !!f, { before, forms: forms.status, body: forms.body });
  ok("QA-618 fail: switching the web form on with no wording yet answers 200 and the form is on (never 422 NO_CONSENT_WORDING)", on.status === 200 && on.body?.enabled === true, on);
  ok("QA-618 pass: the firm now has its one Sample wording, linked to the form", wordings() === 1 && sql(`select consent_wording_version_id is not null from fo_web_form where firm_id = '${SOLO}' and id = '${f?.id}'`) === "t", wordings());
}

// ------------------------------------------------------------------------------------------------ QA-869 (API)
// Two identical switch changes sent at the same moment: one answers changed: true, the other changed: false, one audit
// line (as a repeat sent one after the other). Five rounds, each from "on" to "off" with six requests at once.
{
  const A = sql(`select id from platform_firm where key = 'sample-firm'`), TR = await signIn("user-R");
  const lines = () => Number(sql(`select count(*) from audit_event where action = 'platform.setting.change' and entity_key = '${A}:case.at_risk_marks'`));
  const bad: unknown[] = [];
  for (let round = 0; round < 5; round++) {
    await api(TR, "PUT", "/platform/firm-switches/at-risk-marks", { on: true });
    const l0 = lines();
    const all = await Promise.all(Array.from({ length: 6 }, () => api(TR, "PUT", "/platform/firm-switches/at-risk-marks", { on: false })));
    const changed = all.filter((r) => r.body?.changed === true).length, added = lines() - l0;
    if (!(all.every((r) => r.status === 200) && changed === 1 && added === 1)) bad.push({ round, statuses: all.map((r) => r.status), changed, added });
  }
  await api(TR, "PUT", "/platform/firm-switches/at-risk-marks", { on: true });
  ok("QA-869 fail: six identical 'off' changes at once (5 rounds): one answers changed: true and one audit line is written, each round", bad.length === 0, bad);
}

// ------------------------------------------------------------------------------------------------ QA-603 (API)
// The Messages box shows the From name a message went out with, not the firm's name today. A firm email to one of the
// firm's people is written through the product's Messages (into this copy's own file store, as j_48.ts DW6 does); the firm
// is renamed; the staff read still names the From it was written with. The name is put back at the end.
{
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });
  const name = DBNAME.replace(/^xr_studio_/, ""), files = new LocalFiles(join(import.meta.dirname, "..", "var", `isolated-${name}`, "front-office-files"));
  const clock = new FakeClock(new Date());
  const m = new Messages({ db, consent: new ConsentStore(auditEvent, clock), files, jobs: fakeJobs(clock), alerts: () => fakeAlerts(), channels: channelsOf([["EMAIL", localEmail]]), clock });
  const A = sql(`select id from platform_firm where key = 'sample-firm'`), was = sql(`select operating_name from platform_firm where id = '${A}'`);
  const TR = await signIn("user-R"), run = Date.now().toString(36);
  const lead = await api(TR, "POST", "/front-office/leads", { requestId: randomUUID(), source: "Phone call", givenNames: `Bma${run}`, familyName: "Sample", email: `bma.${run}@example.org`, confirmedNew: true });
  const person = sql(`select person_id from fo_lead where firm_id = '${A}' and id = '${lead.body?.id ?? randomUUID()}'`);
  let r: { outboxId: string } | null = null, read: Ans = { status: 0, body: null };
  try {
    r = person ? await db.$transaction((t) => m.send(t, { firmId: A, person: { kind: "FO_PERSON", id: person }, channel: "EMAIL", class: "TRANSACTIONAL", address: `bma.${Date.now()}@example.com`, content: { subject: "Your documents (Sample)", text: "Sample." }, idempotencyKey: randomUUID() })) as { outboxId: string } : null;
    sql(`update platform_firm set operating_name = 'Renamed Firm (Sample, QA-603)' where id = '${A}'`);
    read = await api(TR, "GET", `/platform/messages?subjectKind=FO_PERSON&subjectId=${person}`);
  } finally { sql(`update platform_firm set operating_name = '${was.replace(/'/g, "''")}' where id = '${A}'`); await db.$disconnect(); }
  const mine = (read.body?.messages ?? []).find((x: { id: string }) => x.id === r?.outboxId);
  ok("QA-603 fail: after the firm is renamed, the Messages read names the From the message was written with, not the new name", !!mine && mine.fromName !== "Renamed Firm (Sample, QA-603)" && typeof mine.fromName === "string" && mine.fromName.length > 0, { lead: lead.status, person, status: read.status, mine, was });
}

// ------------------------------------------------------------------------------------------------ QA-188 (API)
// GET /api/releases: a client gets 403; the case officer and the configuration author keep it.
{
  const as = async (actor: string) => (await api(null, "GET", "/releases", undefined, actor)).status;
  const [p, q, o, a] = [await as("user-P"), await as("user-Q"), await as("user-O"), await as("user-A")];
  ok("QA-188 fail: Client A and Client B get 403 on GET /api/releases (it names authors, submitters and approvers)", p === 403 && q === 403, { p, q });
  ok("QA-188 pass: the case officer and the configuration author still read it (200)", o === 200 && a === 200, { o, a });
}

const failed = summary();
console.log(`${failed ? "FAIL" : "PASS"}  bulk Minor lane A: ${failed} failed`);
process.exit(failed ? 1 : 0);
