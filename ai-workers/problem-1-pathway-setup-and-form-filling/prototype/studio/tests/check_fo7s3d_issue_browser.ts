// FO-7s3b part 1d (R1.58; concept screens/fo-7s-money/concept-invoices.md (b) "Issue dialog", concept-trust.md (e); AG-6-68 r2,
// r3, r5; AG-6-46; AG-6-71 r3; P-603; Lead 5 and Lead 6, 3 Dec): the invoice detail's "Issue invoice…" and its one Issue
// dialog, with the "Pay CAD X from trust now" tick, unticked by default. Browsers on an isolated copy, the database read
// underneath. Each line has a pass and a fail:
//   I1 a draft offers "Issue invoice…" to a holder of agent/invoice:issue; a Case Officer gets no button (and the route a
//      403); an issued invoice offers none;
//   I2 Issue with nothing changed: one INV- number, due on the firm's usual terms, the toast "INV-… issued · due …"; no
//      trust entry; Issue disabled on the first click (one number for two clicks);
//   I3 the tick: Client B holds CAD 1,130.00 for a CAD 500.00 draft: "Pay CAD 500.00 from trust now" shown, **unticked**;
//      issued unticked, nothing moves; ticked, one withdrawal of CAD 500.00 and "Paid from trust: CAD 500.00 · Balance due:
//      CAD 0.00";
//   I4 a lowered amount (CAD 20.00) withdraws CAD 20.00; over the limit is refused on the dialog and nothing is issued;
//   I5 another session empties the money after the dialog opened: "Only CAD 0.00 is available. The invoice was not
//      issued." and the invoice is still a draft, no number taken;
//   I6 a cheque not yet cleared asks "… Issue anyway?"; nothing is issued until "Issue anyway"; a changed amount is asked
//      about again;
//   I7 "Due on receipt" sends today's date; a past date says "This date has passed; the invoice shows overdue.";
//   I8 a client with no trust money gets no tick (I3 is its pass). Trust No with money still held keeps trust showing
//      (FO-7t: that money must still leave by its two ways), so it is not a no-tick case;
//   I9 no answer: "We could not confirm whether this invoice was issued", never "Not issued";
//   K keyboard (Tab to the button, Enter opens, Escape closes and focus returns), axe-core 0 serious with the dialog open,
//     375/1024/1440 px with no sideways scroll.
// Sample firm and Sample figures only; re-runnable (each run makes its own clients; the firm's trust answer is put back).
// US$0, no model call; live AI off. Run from prototype/:
//   zsh studio/tools/isolated.sh fo7s3d 4758 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_fo7s3d_issue_browser.ts 4758 xr_studio_fo7s3d
import { createRequire } from "node:module";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { chromium, type Browser, type Page } from "playwright";
import { seedSampleFirmsFrontOffice } from "../api/src/front-office/firm-seed.ts";
import { client, recorder } from "./runtime/api.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const [PORT, DBNAME] = [Number(process.argv[2] ?? 4758), process.argv[3] ?? "xr_studio_fo7s3d"];
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`;
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => (rawSql(q) ?? "").split("\n")[0].trim();
type Ans = { status: number; body: any; text: string };   // eslint-disable-line @typescript-eslint/no-explicit-any -- API answers are read loosely, as in the other checks
const api = async (t: string | null, method: string, path: string, body?: unknown): Promise<Ans> => {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { "content-type": "application/json", ...(t ? { authorization: `Bearer ${t}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await r.text(); let j: unknown = null; try { j = JSON.parse(text); } catch { /* not JSON */ }
  return { status: r.status, body: j, text };
};
const signIn = async (firmKey: string, actorId: string): Promise<string> => {
  const r = await api(null, "POST", "/platform/session/local", { firmKey, actorId, secondStep: true });
  if (r.body?.token) return r.body.token as string;
  console.error(`STOP  local sign-in refused for ${actorId} (start the copy with PLATFORM_IDENTITY=local): ${r.text.slice(0, 300)}`); process.exit(2);
};
const M = "/front-office/money";

// ------------------------------------------------------------------------------------------------ setup (Sample)
await api(null, "GET", "/platform/me");   // the app seeds the Sample firms at start; this only waits for it
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });
await seedSampleFirmsFrontOffice(db); await db.$disconnect();
const A = sql(`select id from platform_firm where key = 'sample-firm'`), run = Date.now().toString(36).slice(-5);
if (sql(`select count(*) from money_payment_settings where firm_id = '${A}'`) === "0") sql(`insert into money_payment_settings (firm_id, updated_by, updated_at) values ('${A}', 'seed:FO-7s3b-d', now())`);
const [answerBefore, byBefore, atBefore] = sql(`select trust_answer || '|' || coalesce(trust_answered_by, '') || '|' || coalesce(trust_answered_at::text, '') from money_payment_settings where firm_id = '${A}'`).split("|");
const TOWNER = await signIn("sample-firm", "user-R");
const staffOf = (actor: string) => sql(`select id from platform_staff where actor_id = '${actor}' and firm_id = '${A}'`);
const role = await api(TOWNER, "PATCH", `/platform/staff/${staffOf("user-T")}/roles`, { roles: ["BILLING_FINANCE"], reason: "FO-7s3b part 1d check: a Billing person" });
const TBILL = await signIn("sample-firm", "user-T"), TCO = await signIn("sample-firm", "user-O");
const person = (n: string) => sql(`insert into fo_person (id, firm_id, given_names, family_name, email, created_by, updated_at) values (gen_random_uuid(), '${A}', 'Client${n}${run}', 'Sample', 'fo7s3bd.${run}.${n.toLowerCase()}@example.org', 'seed:FO-7s3b-d', now()) returning id`);
const PB = person("B"), PN = person("N"), PE = person("E"), PU = person("U"), PV = person("V");
let pn = 0;
const prospect = (who: string, owner: string) => sql(`set session_replication_role = replica; insert into fo_prospect (id, firm_id, number, lead_id, type, stage_id, subject_person_id, subject_company_id, primary_contact_person_id, owner_staff_id, created_by, updated_at)
    values (gen_random_uuid(), '${A}', 'P-${String(10000 + ((Date.now() + 7919 * ++pn) % 89999))}', gen_random_uuid(), 'INDIVIDUAL', gen_random_uuid(), '${who}', null, '${who}', '${staffOf(owner)}', 'seed:FO-7s3b-d', now())`);
for (const who of [PB, PN, PE, PU, PV]) { prospect(who, "user-T"); prospect(who, "user-R"); prospect(who, "user-O"); }
const yes = await api(TOWNER, "PUT", `${M}/trust/answer`, { answer: "YES" });
const dep = (who: string, amountMinor: number, method: string, n: string) =>
  api(TOWNER, "POST", `${M}/trust/deposits`, { personId: who, amountMinor, currency: "CAD", method, reference: `S3BD-${run}-${n}`, idempotencyKey: `s3bd-${run}-${n}` });
const draft = async (who: string, unitMinor: number) => {
  const d = await api(TOWNER, "POST", `${M}/invoices`, { personId: who, currency: "CAD" });
  await api(TOWNER, "POST", `${M}/invoices/${d.body?.id}/lines`, { kind: "FEE", description: "Professional fee (Sample)", unitMinor, ratePpm: 0 });
  return d.body?.id as string;
};
const d1 = await dep(PB, 113000, "E_TRANSFER", "b1"), de = await dep(PE, 30000, "E_TRANSFER", "e1"), du = await dep(PU, 40000, "CHEQUE", "u1"), dv = await dep(PV, 40000, "CHEQUE", "v1");
const numberOf = (inv: string) => sql(`select coalesce(number, '') from money_invoice where id = '${inv}'`);
const dueOf = (inv: string) => sql(`select coalesce(to_char(due_date, 'YYYY-MM-DD'), '') from money_invoice where id = '${inv}'`);
const withdrawals = (inv: string) => sql(`select count(*) || ' ' || coalesce(sum(-amount_minor), 0) from money_trust_entry where invoice_id = '${inv}' and kind = 'WITHDRAWAL_TO_INVOICE'`);
const today = sql(`select to_char(now() at time zone 'UTC', 'YYYY-MM-DD')`);
ok("R1.58 FO-7s3b-1d setup: trust Yes; a Billing person; Client B holds CAD 1,130.00, Client E CAD 300.00, Clients U and V a CAD 400.00 cheque each",
  role.status === 200 && yes.status === 200 && [d1, de, du, dv].every((d) => d.status === 201), { role: role.status, yes: yes.status, d: [d1, de, du, dv].map((d) => d.status) });

// ------------------------------------------------------------------------------------------------ the browser
const browser: Browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
const errs: string[] = [];
const tab = async (token: string, width = 1440, timezoneId?: string) => {
  const ctx = await browser.newContext({ ...(timezoneId ? { timezoneId } : {}), viewport: { width, height: 900 }, deviceScaleFactor: 1, colorScheme: "light", reducedMotion: "reduce" });
  await ctx.addInitScript((t) => { sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: t, expiresAt: Date.now() + 3_600_000 })); }, token);
  const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(e.message));
  return p;
};
const invoice = async (p: Page, id: string) => { await p.goto(`${BASE}/money/invoices/${id}`); await p.locator("[data-invoice-number], [data-invoice-missing], [data-invoice-error]").first().waitFor({ timeout: 60_000 }); };
const btn = (p: Page) => p.locator('[data-action="ISSUE"]');
const open = async (p: Page) => { await btn(p).click(); await p.locator("[data-issue-facts]").waitFor({ timeout: 30_000 }); };
const save = (p: Page) => p.locator("[data-issue-save]").click();
const closed = (p: Page) => p.locator("[data-issue-facts]").waitFor({ state: "detached", timeout: 30_000 });
const dialog = (p: Page) => p.locator("[role=dialog]").innerText();
const toast = async (p: Page, re: RegExp) => { await p.locator("[data-toaster]").filter({ hasText: re }).first().waitFor({ timeout: 30_000 }); return p.locator("[data-toaster]").innerText(); };
const serious = async (p: Page, scope = "body") => (await p.waitForTimeout(300), await new AxeBuilder({ page: p }).include(scope).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations
  .filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes[0]?.target}`);
const sideways = (p: Page) => p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
const axeAll: string[] = [];

try {
  // ---------------------------------------------------------------------------------------------- I1: who sees "Issue invoice…"
  const D1 = await draft(PN, 10000);
  const po = await tab(TCO); await invoice(po, D1); const oNone = await btn(po).count(); await po.context().close();
  const oApi = await api(TCO, "POST", `${M}/invoices/${D1}/issue`);
  const p1 = await tab(TBILL); await invoice(p1, D1); const bOne = await btn(p1).count();
  ok("R1.58 FO-7s3b-1d I1 pass: a Billing person sees \"Issue invoice…\" on a draft", bOne === 1, { bOne });
  ok("R1.58 FO-7s3b-1d I1 fail: a Case Officer gets no button, and the route answers 403 with nothing issued", oNone === 0 && oApi.status === 403 && numberOf(D1) === "", { oNone, oApi: oApi.status });
  // ---------------------------------------------------------------------------------------------- I8 (no money): no tick; I2: issue as it stands
  await open(p1);
  const noTick = await p1.locator("[data-issue-tick]").count();
  ok("R1.58 FO-7s3b-1d I8 fail: Client N holds no trust money: the dialog offers no tick", noTick === 0, { noTick });
  await p1.locator("[data-issue-save]").dblclick(); await closed(p1);
  const t2 = await toast(p1, /issued · due/);
  const n2 = numberOf(D1), due2 = dueOf(D1);
  ok("R1.58 FO-7s3b-1d I2 pass: Issue takes one INV- number, due on the firm's usual terms, and the toast says \"INV-… issued · due …\"",
    /^INV-/.test(n2) && due2 > today && t2.includes(`${n2} issued · due`) && withdrawals(D1) === "0 0", { n2, due2, today, t2: t2.slice(0, 200) });
  ok("R1.58 FO-7s3b-1d I2 fail: a double click issues once (one audit line), and an issued invoice offers no \"Issue invoice…\"",
    sql(`select count(*) from audit_event where entity_key = '${D1}' and action = 'invoice.issued'`) === "1" && (await btn(p1).count()) === 0, { n: sql(`select count(*) from audit_event where entity_key = '${D1}' and action = 'invoice.issued'`) });
  await p1.context().close();

  // ---------------------------------------------------------------------------------------------- I3: the tick, unticked by default
  const D3a = await draft(PB, 50000), D3b = await draft(PB, 50000);
  const p3 = await tab(TBILL); await invoice(p3, D3a); await open(p3);
  const label3 = await p3.locator("label").filter({ has: p3.locator("[data-issue-tick]") }).innerText(), ticked3 = await p3.locator("[data-issue-tick]").isChecked();
  ok("R1.58 FO-7s3b-1d I3 pass: Client B holds CAD 1,130.00: \"Pay CAD 500.00 from trust now\" is offered, unticked", label3.trim() === "Pay CAD 500.00 from trust now" && !ticked3, { label3, ticked3 });
  await save(p3); await closed(p3); await toast(p3, /issued · due/);
  ok("R1.58 FO-7s3b-1d I3 fail: issued with the tick left alone, nothing moves from trust", /^INV-/.test(numberOf(D3a)) && withdrawals(D3a) === "0 0", { n: numberOf(D3a), w: withdrawals(D3a) });
  await invoice(p3, D3b); await open(p3); await p3.locator("[data-issue-tick]").check(); await save(p3); await closed(p3);
  const t3 = await toast(p3, /Paid from trust/);
  ok("R1.58 FO-7s3b-1d I3 pass: ticked, one withdrawal of CAD 500.00 at issue, and \"Paid from trust: CAD 500.00 · Balance due: CAD 0.00\"",
    /^INV-/.test(numberOf(D3b)) && withdrawals(D3b) === "1 50000" && t3.includes("Paid from trust: CAD 500.00 · Balance due: CAD 0.00"), { w: withdrawals(D3b), t3: t3.slice(0, 300) });
  await p3.context().close();

  // ---------------------------------------------------------------------------------------------- I4: a lowered amount; over the limit
  const D4 = await draft(PB, 50000);
  const p4 = await tab(TBILL); await invoice(p4, D4); await open(p4); await p4.locator("[data-issue-tick]").check();
  await p4.locator("[data-issue-amount]").fill("500.01"); await save(p4); await p4.waitForTimeout(600);
  const said4 = await dialog(p4), focus4 = await p4.evaluate(() => document.activeElement?.hasAttribute("data-issue-amount") ?? false);
  ok("R1.58 FO-7s3b-1d I4 fail: CAD 500.01 is refused on the dialog (\"up to CAD 500.00\"), focus on the amount, and nothing is issued", /up to CAD 500\.00/.test(said4) && focus4 && numberOf(D4) === "", { focus4, n: numberOf(D4) });
  await p4.locator("[data-issue-amount]").fill("20.00"); await save(p4); await closed(p4); await toast(p4, /Paid from trust/);
  ok("R1.58 FO-7s3b-1d I4 pass: CAD 20.00 typed withdraws CAD 20.00", withdrawals(D4) === "1 2000", withdrawals(D4));
  await p4.context().close();

  // ---------------------------------------------------------------------------------------------- I5: emptied after the dialog opened
  const D5 = await draft(PE, 30000);
  const p5 = await tab(TBILL); await invoice(p5, D5); await open(p5); await p5.locator("[data-issue-tick]").check();
  const gone = await api(TOWNER, "POST", `${M}/trust/refunds`, { personId: PE, currency: "CAD", amountMinor: 30000, method: "CASH", reference: `S3BD-${run}-egone`, reason: "Another session refunds it (Sample)" });
  await save(p5); await p5.locator("[data-issue-problem]").waitFor({ timeout: 30_000 });
  const said5 = await p5.locator("[data-issue-problem]").innerText();
  ok("R1.58 FO-7s3b-1d I5 fail: the money went elsewhere first: \"Only CAD 0.00 is available. The invoice was not issued.\", still a draft, no number taken",
    gone.status === 201 && said5.trim() === "Only CAD 0.00 is available. The invoice was not issued." && numberOf(D5) === "" && withdrawals(D5) === "0 0", { gone: gone.status, said5, n: numberOf(D5) });
  const tick5 = await p5.locator("[data-issue-tick]").count(); await save(p5); await closed(p5);
  ok("R1.58 FO-7s3b-1d I5 pass: with nothing left the tick goes, and Issue then issues it with its number and no trust money", tick5 === 0 && /^INV-/.test(numberOf(D5)) && withdrawals(D5) === "0 0", { tick5, n: numberOf(D5) });
  await p5.context().close();

  // ---------------------------------------------------------------------------------------------- I6: an uncleared cheque asks first
  const D6 = await draft(PU, 30000);
  const p6 = await tab(TBILL); await invoice(p6, D6); await open(p6); await p6.locator("[data-issue-tick]").check();
  await p6.locator("[data-issue-amount]").fill("10.00"); await save(p6); await p6.locator("[data-issue-ask]").waitFor({ timeout: 30_000 });
  const ask6 = await p6.locator("[data-issue-ask-words]").innerText();
  ok("R1.58 FO-7s3b-1d I6 fail: \"CAD 10.00 of this is a cheque not yet cleared. Issue anyway?\"; nothing is issued", ask6.trim() === "CAD 10.00 of this is a cheque not yet cleared. Issue anyway?" && numberOf(D6) === "", { ask6, n: numberOf(D6) });
  await p6.locator("[data-issue-back]").click(); await p6.locator("[data-issue-amount]").fill("50.00"); await save(p6);
  await p6.locator("[data-issue-ask]").waitFor({ timeout: 30_000 });
  const ask6b = await p6.locator("[data-issue-ask-words]").innerText();
  ok("R1.58 FO-7s3b-1d I6 pass: a new amount is asked about again (\"Issue anyway\" for CAD 10.00 never moves CAD 50.00)", /CAD 50\.00 of this/.test(ask6b) && numberOf(D6) === "", { ask6b });
  await p6.locator("[data-issue-confirm]").click(); await closed(p6); await toast(p6, /Paid from trust/);
  ok("R1.58 FO-7s3b-1d I6 pass: \"Issue anyway\" issues it and moves CAD 50.00 once", /^INV-/.test(numberOf(D6)) && withdrawals(D6) === "1 5000", withdrawals(D6));
  await p6.context().close();
  // an answer given, then refused for another reason, never carries to a new amount (review of #4659 breaker m1's rule here)
  const D6b = await draft(PV, 30000);
  const p6b = await tab(TBILL); await invoice(p6b, D6b); await open(p6b); await p6b.locator("[data-issue-tick]").check();
  await p6b.locator("[data-issue-amount]").fill("50.00"); await save(p6b); await p6b.locator("[data-issue-ask]").waitFor({ timeout: 30_000 });
  const drain = await api(TOWNER, "POST", `${M}/trust/refunds`, { personId: PV, currency: "CAD", amountMinor: 38000, method: "CASH", reference: `S3BD-${run}-vgone`, reason: "Another session refunds most of it (Sample)", unclearedAcknowledged: true });
  await p6b.locator("[data-issue-confirm]").click(); await p6b.locator("[data-issue-problem]").waitFor({ timeout: 30_000 });
  await p6b.locator("[data-issue-amount]").fill("20.00"); await save(p6b); await p6b.waitForTimeout(1500);
  const asked6b = await p6b.locator("[data-issue-ask]").count();
  ok("R1.58 FO-7s3b-1d I6 fail: \"Issue anyway\" for CAD 50.00 refused (the money went elsewhere), a new CAD 20.00 is asked about again, never moved on the old answer",
    drain.status === 201 && asked6b === 1 && numberOf(D6b) === "" && withdrawals(D6b) === "0 0", { drain: drain.status, asked6b, n: numberOf(D6b), w: withdrawals(D6b) });
  await p6b.context().close();

  // ---------------------------------------------------------------------------------------------- I7: Due on receipt; a past date
  const D7 = await draft(PN, 10000);
  // Copilot (c), Claude Code Review, Lead 6: the day is the FIRM's (its zone, the clock port), never UTC's or the browser's.
  // The firm's zone is set to one whose calendar day differs from UTC's now (UTC-11 before 11:00 UTC, else UTC+14: near
  // midnight there), and the browser runs in the other one, so all three days disagree with at least one other.
  const firmZone = new Date().getUTCHours() < 11 ? "Pacific/Pago_Pago" : "Pacific/Kiritimati", browserZone = firmZone === "Pacific/Pago_Pago" ? "Pacific/Kiritimati" : "Pacific/Pago_Pago";
  const zoneBefore = sql(`select coalesce((select value::text from platform_firm_setting where firm_id = '${A}' and key = 'platform.time_zone'), '')`);
  sql(`set session_replication_role = replica; insert into platform_firm_setting (firm_id, key, value, changed_by) values ('${A}', 'platform.time_zone', '"${firmZone}"', 'seed:FO-7s3b-d') on conflict (firm_id, key) do update set value = excluded.value`);
  const firmToday = new Intl.DateTimeFormat("en-CA", { timeZone: firmZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
  const p7 = await tab(TBILL, 1440, browserZone); await invoice(p7, D7); await open(p7);
  await p7.locator("[data-issue-due]").fill("2020-01-15"); const past = await p7.locator("[data-issue-past]").count();
  ok("R1.58 FO-7s3b-1d I7 fail: a past date says \"This date has passed; the invoice shows overdue.\"", past === 1 && /This date has passed; the invoice shows overdue\./.test(await dialog(p7)), { past });
  await p7.locator("[data-issue-on-receipt]").click(); await save(p7); await closed(p7);
  ok("R1.58 FO-7s3b-1d I7 pass: \"Due on receipt\" issues it due the FIRM's today (its zone), not UTC's and not the browser's", dueOf(D7) === firmToday && firmToday !== today, { due: dueOf(D7), firmToday, utc: today, firmZone, browserZone });
  const both = await api(TBILL, "POST", `${M}/invoices/${await draft(PN, 10000)}/issue?dueOnReceipt=true&dueDate=${firmToday}`);
  ok("R1.58 FO-7s3b-1d I7 fail: \"Due on receipt\" and a date together are refused 422 on dueDate, nothing issued", both.status === 422 && JSON.stringify(both.body?.errors ?? []).includes("dueDate"), { status: both.status });
  // the past-date hint is the firm's day too: the firm's yesterday reads "passed", the firm's today does not
  const D7b = await draft(PN, 10000), yday = new Date(Date.parse(`${firmToday}T12:00:00Z`) - 86_400_000).toISOString().slice(0, 10);
  await invoice(p7, D7b); await open(p7); await p7.locator("[data-issue-due]").fill(yday); const pastY = await p7.locator("[data-issue-past]").count();
  await p7.locator("[data-issue-due]").fill(firmToday); const pastT = await p7.locator("[data-issue-past]").count();
  ok("R1.58 FO-7s3b-1d I7 pass: the past-date hint counts the firm's day (its yesterday has passed, its today has not)", pastY === 1 && pastT === 0, { pastY, pastT, yday, firmToday });
  // Lead 7 on #4739 (review I1): read back on the firm's day, the "Due on receipt" invoice is not Overdue anywhere staff look;
  // one issued due the firm's yesterday is (the fail half: the reads still say Overdue when it is so).
  const reads = async (inv: string) => {
    const det = await api(TBILL, "GET", `${M}/invoices/${inv}/detail`), one = await api(TBILL, "GET", `${M}/invoices/${inv}`), list = await api(TBILL, "GET", `${M}/invoices?overdue=true&partyKind=PERSON&partyId=${PN}&pageSize=50`);
    return { detail: det.body?.invoice?.statusWord as string | undefined, staff: one.body?.statusWord as string | undefined, inOverdueList: ((list.body?.items ?? []) as { id: string }[]).some((r) => r.id === inv), status: [det.status, one.status, list.status] };
  };
  // review round 2 (I1): the client's money summary ("Oldest overdue") counts the same day
  const oldest = async (who: string) => { const r = await api(TBILL, "GET", `${M}/parties/person/${who}/summary`); return { status: r.status, today: r.body?.today as string | undefined, days: (r.body?.totals as { currency: string; oldestOverdueDays: number | null }[] | undefined)?.find((t) => t.currency === "CAD")?.oldestOverdueDays };
  };
  const r7 = await reads(D7);
  // Lead 7, fresh review round 3 (I1): the invoice date is the firm's day too, so "Due on receipt" reads issued and due the same day
  const det7 = await api(TBILL, "GET", `${M}/invoices/${D7}/detail`), row7 = ((await api(TBILL, "GET", `${M}/invoices?partyKind=PERSON&partyId=${PN}&pageSize=50`)).body?.items ?? []).find((r: { id: string }) => r.id === D7) as { issuedOn?: string; dueDate?: string } | undefined;
  const from7 = ((await api(TBILL, "GET", `${M}/invoices?partyKind=PERSON&partyId=${PN}&issuedFrom=${firmToday}&issuedTo=${firmToday}&pageSize=50`)).body?.items ?? []).some((r: { id: string }) => r.id === D7);
  ok("R1.58 FO-7s3b-1d I7 pass (fresh review, round 3 I1): \"Due on receipt\" is issued and due on the firm's day: the detail and the list say the same date, and the issued-on filter finds it on that day",
    det7.body?.issuedOn === firmToday && det7.body?.invoice?.dueDate === firmToday && row7?.issuedOn === firmToday && row7?.dueDate === firmToday && from7, { detail: [det7.body?.issuedOn, det7.body?.invoice?.dueDate], row: row7, from7, firmToday, utc: today });
  const notUtc7 = ((await api(TBILL, "GET", `${M}/invoices?partyKind=PERSON&partyId=${PN}&issuedFrom=${today}&issuedTo=${today}&pageSize=50`)).body?.items ?? []).some((r: { id: string }) => r.id === D7);
  ok("R1.58 FO-7s3b-1d I7 fail (fresh review, round 3 I1): the issued-on filter on the UTC day (not the firm's) does not find it", !notUtc7 && firmToday !== today, { notUtc7 });
  ok("R1.58 FO-7s3b-1d I7 pass (Lead 7, review I1): read back on the firm's day, the \"Due on receipt\" invoice is not Overdue (detail, staff read, the overdue list)",
    r7.status.every((x) => x === 200) && !!r7.detail && r7.detail !== "Overdue" && r7.staff !== "Overdue" && !r7.inOverdueList, { r7, firmToday, utc: today });
  const PS = person("S"); prospect(PS, "user-T"); prospect(PS, "user-R"); prospect(PS, "user-O");
  const D7s = await draft(PS, 10000), rec7 = await api(TBILL, "POST", `${M}/invoices/${D7s}/issue?dueOnReceipt=true`), o7 = await oldest(PS);
  ok("R1.58 FO-7s3b-1d I7 pass (review round 2, I1): the client's money summary counts the firm's day: \"Due on receipt\" just issued is not overdue there either",
    rec7.status === 200 && o7.status === 200 && o7.today === firmToday && !o7.days, { rec: rec7.status, o7, firmToday, utc: today });
  const D7sl = await draft(PS, 10000), lateS = await api(TBILL, "POST", `${M}/invoices/${D7sl}/issue?dueDate=${yday}`), o7l = await oldest(PS);
  ok("R1.58 FO-7s3b-1d I7 fail (review round 2, I1): one due the firm's yesterday is 1 day overdue in the summary", lateS.status === 200 && o7l.days === 1, { late: lateS.status, o7l });
  const D7c = await draft(PN, 10000), late7 = await api(TBILL, "POST", `${M}/invoices/${D7c}/issue?dueDate=${yday}`), rc = await reads(D7c);
  ok("R1.58 FO-7s3b-1d I7 fail (Lead 7, review I1): one due the firm's yesterday reads Overdue in each of those reads", late7.status === 200 && rc.detail === "Overdue" && rc.staff === "Overdue" && rc.inOverdueList, { late: late7.status, rc });
  if (zoneBefore) sql(`set session_replication_role = replica; update platform_firm_setting set value = '${zoneBefore.replace(/'/g, "''")}'::jsonb where firm_id = '${A}' and key = 'platform.time_zone'`);
  else sql(`set session_replication_role = replica; delete from platform_firm_setting where firm_id = '${A}' and key = 'platform.time_zone'`);
  await p7.context().close();

  // ---------------------------------------------------------------------------------------------- I9: no answer
  const D9 = await draft(PN, 10000);
  const p9 = await tab(TBILL); await invoice(p9, D9); await open(p9);
  await p9.route("**/api/front-office/money/invoices/*/issue*", (r) => r.abort("connectionreset"));
  await save(p9); await p9.locator("[data-issue-unsure]").waitFor({ timeout: 30_000 });
  const said9 = await dialog(p9); await p9.unroute("**/api/front-office/money/invoices/*/issue*");
  ok("R1.58 FO-7s3b-1d I9 fail: no answer says \"We could not confirm whether this invoice was issued\", never \"Not issued\"",
    /could not confirm whether this invoice was issued/.test(said9) && !/Not issued/.test(said9), { said9: said9.slice(0, 300) });
  // Copilot (a), Lead 6: while the warning shows, Issue is off and Enter does nothing; (b): the read again keeps the dialog
  await p9.waitForTimeout(1500);
  const off9 = await p9.locator("[data-issue-save]").isDisabled().catch(() => true), still9 = await p9.locator("[data-issue-unsure]").count();
  await p9.locator("[data-issue-due]").press("Enter"); await p9.waitForTimeout(800);
  ok("R1.58 FO-7s3b-1d I9 fail (Copilot a, b): while \"could not confirm\" shows, Issue is off, Enter issues nothing, and the warning stays on screen after the invoice is read again",
    off9 && still9 === 1 && numberOf(D9) === "", { off9, still9, n: numberOf(D9) });
  // Lead 7 on #4739 (review I2, J9): Cancel and open again: the warning and the guard stay, and nothing is issued
  await p9.getByRole("button", { name: "Cancel" }).click(); await closed(p9); await open(p9); await p9.waitForTimeout(1500);
  const off9r = await p9.locator("[data-issue-save]").isDisabled().catch(() => true), still9r = await p9.locator("[data-issue-unsure]").count();
  await p9.locator("[data-issue-due]").press("Enter"); await p9.waitForTimeout(800);
  ok("R1.58 FO-7s3b-1d I9 fail (Lead 7, review I2, J9): no answer, Cancel, open again: \"could not confirm\" still shows, Issue is off and Enter issues nothing",
    off9r && still9r === 1 && numberOf(D9) === "", { off9r, still9r, n: numberOf(D9) });
  await p9.locator("[data-issue-check]").click(); await p9.locator("[data-issue-save]:not([disabled])").waitFor({ timeout: 30_000 });
  ok("R1.58 FO-7s3b-1d I9 pass: \"Check again\" reads it still a draft, and Issue is on again", (await p9.locator("[data-issue-unsure]").count()) === 0 && numberOf(D9) === "", numberOf(D9));
  await p9.context().close();
  // the answer lost after the server issued it: the dialog reads the invoice, says it was issued, and closes; one number
  const D9b = await draft(PN, 10000);
  const p9b = await tab(TBILL); await invoice(p9b, D9b); await open(p9b);
  await p9b.route("**/api/front-office/money/invoices/*/issue*", async (r) => { await r.fetch(); await r.abort("connectionreset"); });
  await save(p9b); await closed(p9b).catch(() => undefined);
  const t9b = await toast(p9b, /already issued/).catch(() => ""), n9b = numberOf(D9b);
  ok("R1.58 FO-7s3b-1d I9 pass (Copilot a, b): the answer lost after the server issued it: \"INV-… was already issued\" and the dialog closes; one number, one audit line",
    /^INV-/.test(n9b) && t9b.includes(`${n9b} was already issued`) && (await p9b.locator("[data-issue-facts]").count()) === 0
      && sql(`select count(*) from audit_event where entity_key = '${D9b}' and action = 'invoice.issued'`) === "1", { n9b, t9b: t9b.slice(0, 200) });
  await p9b.context().close();

  // Lead 7 on #4739 (review I2, J10): issued in another tab while this dialog is open: "INV-… was already issued", never "Not issued"
  const D10 = await draft(PN, 10000);
  const p10 = await tab(TBILL); await invoice(p10, D10); await open(p10);
  const other = await api(TBILL, "POST", `${M}/invoices/${D10}/issue`), n10 = numberOf(D10);
  let saidNot = false;
  const watch = setInterval(() => { void p10.locator("[role=dialog]").filter({ hasText: "Not issued" }).count().then((c) => { if (c) saidNot = true; }).catch(() => undefined); }, 50);
  await save(p10); const t10 = await toast(p10, /already issued/).catch(() => ""); await closed(p10).catch(() => undefined); clearInterval(watch);
  ok("R1.58 FO-7s3b-1d I9 pass (Lead 7, review I2, J10): issued in another tab first: \"INV-… was already issued. Nothing more was done.\" and the dialog closes, never \"Not issued\"",
    other.status === 200 && /^INV-/.test(n10) && t10.includes(`${n10} was already issued`) && !saidNot && (await p10.locator("[data-issue-facts]").count()) === 0
      && sql(`select count(*) from audit_event where entity_key = '${D10}' and action = 'invoice.issued'`) === "1", { other: other.status, n10, t10: t10.slice(0, 200), saidNot });
  await p10.context().close();

  // ---------------------------------------------------------------------------------------------- K: keyboard, widths, axe
  const DK = await draft(PB, 10000);
  const pk = await tab(TBILL); await invoice(pk, DK);
  let reached = false;
  for (let i = 0; i < 80 && !reached; i++) { await pk.keyboard.press("Tab"); reached = await btn(pk).evaluate((el) => el === document.activeElement).catch(() => false); }
  await pk.keyboard.press("Enter"); await pk.locator("[data-issue-facts]").waitFor({ timeout: 30_000 });
  const inside = await pk.evaluate(() => !!document.activeElement?.closest("[role=dialog]"));
  await pk.keyboard.press("Escape"); await closed(pk);
  let backed = false;
  for (let i = 0; i < 20 && !backed; i++) { await pk.waitForTimeout(100); backed = await btn(pk).evaluate((el) => el === document.activeElement); }
  ok("R1.58 FO-7s3b-1d K pass: Tab reaches \"Issue invoice…\", Enter opens the dialog with focus inside, Escape closes it and focus returns", reached && inside && backed, { reached, inside, backed });
  const wide: string[] = [];
  for (const w of [375, 1024, 1440]) {
    await pk.setViewportSize({ width: w, height: 900 }); await invoice(pk, DK); await open(pk); await pk.locator("[data-issue-tick]").check();
    if (await sideways(pk)) wide.push(`${w}`);
    axeAll.push(...(await serious(pk)).map((v) => `${w}: ${v}`));
    await pk.keyboard.press("Escape"); await closed(pk);
  }
  ok("R1.58 FO-7s3b-1d K: no sideways scroll at 375, 1024 and 1440 px with the dialog open", !wide.length, wide);
  ok("R1.58 FO-7s3b-1d K: axe-core finds 0 serious or critical issues (WCAG 2.2 A/AA) with the dialog open", !axeAll.length, axeAll);
  ok("R1.58 FO-7s3b-1d K: no page error in the browser", !errs.length, errs);
} catch (e) {
  ok(`R1.58 FO-7s3b-1d: the walk ran to its end (${(e as Error).message.split("\n")[0]})`, false);
}
finally { if (answerBefore !== "YES") sql(`set session_replication_role = replica; update money_payment_settings set trust_answer = '${answerBefore}', trust_answered_by = ${byBefore ? `'${byBefore.replace(/'/g, "''")}'` : "null"}, trust_answered_at = ${atBefore ? `'${atBefore}'` : "null"} where firm_id = '${A}'`); await browser.close(); }
process.exit(summary() ? 1 : 0);
