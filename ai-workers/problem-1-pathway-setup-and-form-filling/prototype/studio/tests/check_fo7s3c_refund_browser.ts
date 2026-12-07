// FO-7s3b part 1c (R1.58; concept screens/fo-7s-money/concept-trust.md (e) "Refund to client…"; AG-6-23, AG-6-60 r1-r4;
// P-603): "Refund to client…" on a client's Money page, the one caller of FO-7t part 2's POST …/trust/refunds. Browsers on an
// isolated copy, the database read underneath. Each line names a pass and, where it can, a fail:
//   R1 offered per currency to a holder of agent/refund:create while the client holds money; fail: a Case Officer (no key)
//      gets no button (and the route a 403); a client holding nothing gets none;
//   R2 a refund of CAD 100.00 before a case: the toast says what is still held, the ledger says "Refunded to client", one
//      REFUND_TO_CLIENT entry with its reason, reference, method and date, and the ledger's entries sum to the balance;
//   R3 every field is required (where, amount, method, reference, reason; a date not later than today): refused on the
//      panel with focus on the first field in error (review I1), and nothing is written;
//   R4 over what the place holds: refused on the panel; two browsers each refund CAD 400.00 from CAD 500.00: one
//      succeeds, the other sees "Only CAD 100.00 is available." and the database holds one refund;
//   R5 the same reference twice asks "… Record anyway?"; nothing is written until confirmed, then one more;
//   R6 a cheque not yet cleared asks "… Refund anyway?"; a changed amount is asked again (the answer was for the old one);
//   R7 "Someone else" needs a name and a reason ("Refunding to someone other than the payer"), and records them;
//   R8 money on a case and before a case are two places: a refund from the case writes the case's entry, never the other's;
//   R9 an unknown outcome (the answer lost after the server wrote it) says "could not confirm", never "not refunded";
//   R11 (breaker M1) a case chosen and then emptied by another session stays chosen ("no longer holds money"); nothing is
//      refunded from the money before a case; R12 (breaker m1) the server's limit is for its place only; R13 (breaker m2) the
//      client's own name under "Someone else" is refused;
//   R10 (P-603) the client's Money page has no way out of trust but "Refund to client…" (no Transfer, Withdraw, Move out,
//      Adjust, Edit balance; "Move to a case" stays in trust);
//   K keyboard (Tab to the button, Enter opens, Escape closes and focus returns), axe-core 0 serious with the panel open,
//     375/1024/1440 px with no sideways scroll.
// Sample firm and Sample figures only; re-runnable (each run makes its own clients; the firm's trust answer is put back).
// US$0, no model call; live AI off. Run from prototype/:
//   zsh studio/tools/isolated.sh fo7s3c 4756 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_fo7s3c_refund_browser.ts 4756 xr_studio_fo7s3c
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { chromium, type Browser, type Page } from "playwright";
import { seedSampleFirmsFrontOffice } from "../api/src/front-office/firm-seed.ts";
import { firmDay } from "../api/src/client-money/invoices/facts.ts";
import { client, recorder } from "./runtime/api.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
import { repoPath } from "../engine/repo-paths.ts"; // clean-up stage 5: paths outside the studio through packages/repo-paths
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const [PORT, DBNAME] = [Number(process.argv[2] ?? 4756), process.argv[3] ?? "xr_studio_fo7s3c"];
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`;
const SHOTS = repoPath("product", "screens", "fo-7s-money", "build"); mkdirSync(SHOTS, { recursive: true });
const { ok, summary } = recorder();
const { sql: rawSql, call } = client(PORT, DBNAME);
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
await seedSampleFirmsFrontOffice(db);
const A = sql(`select id from platform_firm where key = 'sample-firm'`), run = Date.now().toString(36).slice(-5);
// today is the firm's day, as the panel's limit (the summary's today: firmDay in the firm's zone), never the UTC day:
// between 00:00 UTC and the firm's midnight the two differ by one (main-always-works fix, 4 Dec)
const today = await firmDay(db, A, new Date()), tomorrow = new Date(Date.parse(`${today}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
await db.$disconnect();
if (sql(`select count(*) from money_payment_settings where firm_id = '${A}'`) === "0") sql(`insert into money_payment_settings (firm_id, updated_by, updated_at) values ('${A}', 'seed:FO-7s3b-c', now())`);
const [answerBefore, byBefore, atBefore] = sql(`select trust_answer || '|' || coalesce(trust_answered_by, '') || '|' || coalesce(trust_answered_at::text, '') from money_payment_settings where firm_id = '${A}'`).split("|");
const TOWNER = await signIn("sample-firm", "user-R");
const staffOf = (actor: string) => sql(`select id from platform_staff where actor_id = '${actor}' and firm_id = '${A}'`);
const role = await api(TOWNER, "PATCH", `/platform/staff/${staffOf("user-T")}/roles`, { roles: ["BILLING_FINANCE"], reason: "FO-7s3b part 1c check: a Billing person" });
const TBILL = await signIn("sample-firm", "user-T");
const meT = await api(TBILL, "GET", "/platform/me");
const person = (n: string) => sql(`insert into fo_person (id, firm_id, given_names, family_name, email, created_by, updated_at) values (gen_random_uuid(), '${A}', 'Client${n}${run}', 'Sample', 'fo7s3bc.${run}.${n.toLowerCase()}@example.org', 'seed:FO-7s3b-c', now()) returning id`);
const PB = person("B"), PU = person("U"), PD = person("D"), PE = person("E"), PS = person("S"), PL = person("L"), PZ = person("Z");
// Client M is the client of a real case (P9 needs money on a case): Demo › Load the configured checkpoint when not yet
// loaded, then firm A's case officer opens a case, whose case client is born linked to its own person (as the ledger check).
const released = () => sql(`select count(*) from config_release r join combination c on c.id = r.combination_id where c.combination_key = 'vv.single' and r.status = 'RELEASED'`) !== "0";
if (!released()) await call("POST", "/demo/load", { sample: "configured" }, "user-A");
const opened = await call("POST", "/runtime/cases", { combinationId: sql(`select id from combination where combination_key = 'vv.single'`), reference: `S3BC-${run}-M`, clientActor: "user-P", principal: { displayName: `ClientM${run} Sample` }, representative: "user-R", caseOfficers: ["user-O"] }, "user-O");
const CASEM = (opened.body as { id?: string } | null)?.id ?? "";
const PM = CASEM ? sql(`select coalesce((select c.fo_person_id::text from runtime_case k join case_client c on c.id = k.client_id and c.firm_id = k.firm_id where k.id = '${CASEM}'), '')`) : "";
let pn = 0;
// C5 (CS-MV1): a party is visible when it is the subject of a prospect the person may see: the Billing person's and the Owner's
const prospect = (who: string, owner: string) => sql(`set session_replication_role = replica; insert into fo_prospect (id, firm_id, number, lead_id, type, stage_id, subject_person_id, subject_company_id, primary_contact_person_id, owner_staff_id, created_by, updated_at)
    values (gen_random_uuid(), '${A}', 'P-${String(10000 + ((Date.now() + 7919 * ++pn) % 89999))}', gen_random_uuid(), 'INDIVIDUAL', gen_random_uuid(), '${who}', null, '${who}', '${staffOf(owner)}', 'seed:FO-7s3b-c', now())`);
for (const who of [PB, PU, PD, PE, PS, PL, PZ, PM]) { prospect(who, "user-T"); prospect(who, "user-R"); }
const yes = await api(TOWNER, "PUT", `${M}/trust/answer`, { answer: "YES" });
const dep = (who: string, amountMinor: number, method: string, n: string, caseId?: string) =>
  api(TOWNER, "POST", `${M}/trust/deposits`, { personId: who, ...(caseId ? { caseId } : {}), amountMinor, currency: "CAD", method, reference: `S3BC-${run}-${n}`, idempotencyKey: `s3bc-${run}-${n}` });
const d1 = await dep(PB, 113000, "E_TRANSFER", "b1"), du = await dep(PU, 40000, "CHEQUE", "u1"), dd = await dep(PD, 50000, "E_TRANSFER", "d1"), de = await dep(PE, 50000, "E_TRANSFER", "e1");
const ds = await dep(PS, 50000, "E_TRANSFER", "s1"), dl = await dep(PL, 50000, "E_TRANSFER", "l1");
const dk = await dep(PM, 30000, "E_TRANSFER", "m1", CASEM), dm = await dep(PM, 50000, "E_TRANSFER", "m2");
// the breaker's M1 and m1 (break-report-fo7s3b-p1c.md): Client K holds CAD 300.00 on a second case and CAD 500.00 before one
const openedK = await call("POST", "/runtime/cases", { combinationId: sql(`select id from combination where combination_key = 'vv.single'`), reference: `S3BC-${run}-K`, clientActor: "user-P", principal: { displayName: `ClientK${run} Sample` }, representative: "user-R", caseOfficers: ["user-O"] }, "user-O");
const CASEK = (openedK.body as { id?: string } | null)?.id ?? "";
const PK = CASEK ? sql(`select coalesce((select c.fo_person_id::text from runtime_case k join case_client c on c.id = k.client_id and c.firm_id = k.firm_id where k.id = '${CASEK}'), '')`) : "";
if (PK) { prospect(PK, "user-T"); prospect(PK, "user-R"); }
const dk2 = PK ? await dep(PK, 30000, "E_TRANSFER", "k1", CASEK) : { status: 0 }, dk3 = PK ? await dep(PK, 50000, "E_TRANSFER", "k2") : { status: 0 };
ok("R1.58 FO-7s3b-1c setup (breaker M1, m1): Client K holds CAD 300.00 on a case and CAD 500.00 before one", !!CASEK && !!PK && dk2.status === 201 && dk3.status === 201, { CASEK, PK, dk2: dk2.status, dk3: dk3.status });
const TCO = await signIn("sample-firm", "user-O"), meO = await api(TCO, "GET", "/platform/me");
const refunds = (p: string) => sql(`select count(*) || ' ' || coalesce(sum(-amount_minor), 0) from money_trust_entry where person_id = '${p}' and kind = 'REFUND_TO_CLIENT'`);
const balance = (p: string) => sql(`select coalesce(sum(amount_minor), 0) from money_trust_entry where person_id = '${p}' and currency = 'CAD'`);
ok("R1.58 FO-7s3b-1c setup: trust Yes; the Billing person holds agent/refund:create and the Case Officer doesn't; Client B CAD 1,130.00, Client U a CAD 400.00 cheque, Client M CAD 300.00 on a case and CAD 500.00 before one",
  role.status === 200 && yes.status === 200 && (meT.body?.keys ?? []).includes("agent/refund:create") && !(meO.body?.keys ?? []).includes("agent/refund:create")
    && [d1, du, dd, de, ds, dl, dk, dm].every((d) => d.status === 201) && !!CASEM && !!PM,
  { role: role.status, yes: yes.status, keysT: meT.body?.keys, keysO: meO.body?.keys, deps: [d1, du, dd, de, ds, dl, dk, dm].map((d) => [d.status, d.body?.detail]), CASEM, PM });
const CASELABELK: string = ((await api(TBILL, "GET", `${M}/parties/person/${PK}/summary`)).body?.cases ?? []).find((c: { caseId: string | null }) => c.caseId === CASEK)?.caseLabel ?? "";
const CASELABEL: string = ((await api(TBILL, "GET", `${M}/parties/person/${PM}/summary`)).body?.cases ?? []).find((c: { caseId: string | null }) => c.caseId === CASEM)?.caseLabel ?? "";   // the summary's own label

// ------------------------------------------------------------------------------------------------ the browser
const browser: Browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
const errs: string[] = [];
const tab = async (token: string, width = 1440) => {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1, colorScheme: "light", reducedMotion: "reduce" });
  await ctx.addInitScript((t) => { sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: t, expiresAt: Date.now() + 3_600_000 })); }, token);
  const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(e.message));
  return p;
};
const moneyPage = async (p: Page, who: string) => { await p.goto(`${BASE}/money/parties/person/${who}`); await p.locator("[data-party-money], [data-party-missing], [data-party-error]").first().waitFor({ timeout: 60_000 }); await p.waitForTimeout(500); };
const btn = (p: Page) => p.locator("[data-refund-open]");
const panel = async (p: Page) => { await btn(p).first().click(); await p.locator("[data-refund-facts]").waitFor({ timeout: 30_000 }); };
const fill = async (p: Page, f: { where?: string; amount?: string; method?: string; on?: string; reference?: string; reason?: string }) => {
  if (f.where !== undefined) await p.locator("[data-refund-where]").selectOption(f.where);
  if (f.amount !== undefined) await p.locator("[data-refund-amount]").fill(f.amount);
  if (f.method !== undefined) await p.locator("[data-refund-method]").selectOption(f.method);
  if (f.on !== undefined) await p.locator("[data-refund-on]").fill(f.on);
  if (f.reference !== undefined) await p.locator("[data-refund-reference]").fill(f.reference);
  if (f.reason !== undefined) await p.locator("[data-refund-reason]").fill(f.reason);
};
const save = (p: Page) => p.locator("[data-refund-save]").click();
const full = (p: Page, amount: string, reference: string) => fill(p, { amount, method: "E_TRANSFER", reference, reason: "Case withdrawn (Sample)" });
const serious = async (p: Page, scope = "body") => (await p.waitForTimeout(300), await new AxeBuilder({ page: p }).include(scope).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations
  .filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes[0]?.target}`);
const sideways = (p: Page) => p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
const toast = async (p: Page, re: RegExp) => { await p.locator("[data-toaster]").filter({ hasText: re }).first().waitFor({ timeout: 30_000 }); return p.locator("[data-toaster]").innerText(); };
const OUT = /\b(transfer|withdraw|move out|adjust|edit balance)\b/i;
const focusOn = (p: Page, sel: string) => p.waitForFunction((q) => !!document.activeElement?.matches(q), sel, { timeout: 2_000 }).then(() => true, () => false);
const axeAll: string[] = [];

try {
  // ---------------------------------------------------------------------------------------------- R1: offered
  const pb = await tab(TBILL); await moneyPage(pb, PB);
  ok("R1.58 FO-7s3b-1c R1 pass: Client B's Money page offers \"Refund to client…\" under the CAD ledger", (await btn(pb).count()) === 1 && (await btn(pb).innerText()).trim() === "Refund to client…");
  const pz = await tab(TBILL); await moneyPage(pz, PZ); const zNone = await btn(pz).count(); await pz.context().close();
  const po = await tab(TCO); await moneyPage(po, PB); const oNone = await btn(po).count(); await po.context().close();
  const oApi = await api(TCO, "POST", `${M}/trust/refunds`, { personId: PB, currency: "CAD", amountMinor: 100, method: "CASH", reference: `S3BC-${run}-o`, reason: "x" });
  ok("R1.58 FO-7s3b-1c R1 fail: no button for Client Z (holds nothing) or for the Case Officer (no agent/refund:create; the route answers 403)", zNone === 0 && oNone === 0 && oApi.status === 403, { zNone, oNone, o: oApi.status });

  // ---------------------------------------------------------------------------------------------- R3: required fields
  await panel(pb);
  const facts = (await pb.locator("[data-refund-facts]").innerText()).replace(/\s+/g, " ").trim();
  ok("R1.58 FO-7s3b-1c R2 setup: the panel says \"Held for Client B before a case: CAD 1,130.00\"", facts === `Held for ClientB${run} Sample before a case: CAD 1,130.00`, facts);
  axeAll.push(...(await serious(pb, "[role=dialog]")).map((v) => `panel: ${v}`));
  await save(pb); const focus3 = await focusOn(pb, "[data-refund-amount]"); await pb.waitForTimeout(300);
  const errs3 = await pb.locator("#refund-CAD [role=alert], #refund-CAD [data-field-error], #refund-CAD .text-text-danger").allInnerTexts();
  const said3 = await pb.locator("#refund-CAD").innerText();
  await fill(pb, { amount: "10.00", method: "CASH", on: tomorrow, reference: `S3BC-${run}-b0`, reason: "x" }); await save(pb); await pb.waitForTimeout(300);
  const said3b = await pb.locator("#refund-CAD").innerText();
  ok("R1.58 FO-7s3b-1c R3 pass: an empty panel names each field (amount, method, reference, reason) with focus on the first (review I1), and a date after today is refused; nothing is written",
    /Enter an amount/.test(said3) && /Choose how the money was sent back/.test(said3) && /Enter the bank, cheque or transfer reference/.test(said3) && /Say why the money is refunded/.test(said3)
      && /can't be in the future/.test(said3b) && refunds(PB) === "0 0" && focus3, { focus3, errs3: errs3.length, said3: said3.slice(0, 400), said3b: said3b.slice(0, 300), r: refunds(PB) });

  // ---------------------------------------------------------------------------------------------- R4: over the limit (panel)
  await fill(pb, { on: today, amount: "1130.01" }); await save(pb); await pb.waitForTimeout(300);
  ok("R1.58 FO-7s3b-1c R4 fail: CAD 1,130.01 is refused on the panel (\"up to CAD 1,130.00\") and nothing is written", /up to CAD 1,130\.00/.test(await pb.locator("#refund-CAD").innerText()) && refunds(PB) === "0 0", refunds(PB));

  // ---------------------------------------------------------------------------------------------- R2: a refund
  await full(pb, "100.00", `S3BC-${run}-b1`); await save(pb);
  const t2 = await toast(pb, /Refunded CAD 100\.00 from trust/);
  await pb.waitForTimeout(800);
  const ledger = await pb.locator("[data-trust-section]").innerText();
  const [kind, reason, ref, method, on] = sql(`select kind || '|' || reason || '|' || refund_reference || '|' || refund_method || '|' || to_char(refunded_on, 'YYYY-MM-DD') from money_trust_entry where person_id = '${PB}' and kind = 'REFUND_TO_CLIENT'`).split("|");
  ok("R1.58 FO-7s3b-1c R2 pass: \"Refunded CAD 100.00 from trust to Client B. Still held before a case: CAD 1,030.00.\"; one REFUND_TO_CLIENT with its reason, reference, method and today's date",
    t2.includes(`Refunded CAD 100.00 from trust to ClientB${run} Sample. Still held before a case: CAD 1,030.00.`) && refunds(PB) === "1 10000" && kind === "REFUND_TO_CLIENT" && reason === "Case withdrawn (Sample)" && ref === `S3BC-${run}-b1` && method === "E_TRANSFER" && on === today,
    { t2: t2.slice(0, 200), r: refunds(PB), kind, reason, ref, method, on });
  ok("R1.58 FO-7s3b-1c R2 pass: the ledger says \"Refunded to client\" and its entries sum to the balance (CAD 1,030.00)", /Refunded to client/.test(ledger) && balance(PB) === "103000" && /CAD 1,030\.00/.test(ledger), { bal: balance(PB) });
  await pb.context().close();

  // ---------------------------------------------------------------------------------------------- R4: two browsers
  const [x1, x2] = [await tab(TBILL), await tab(TOWNER)];
  for (const [p, n] of [[x1, "d1x"], [x2, "d2x"]] as const) { await moneyPage(p, PD); await panel(p); await full(p, "400.00", `S3BC-${run}-${n}`); }
  await Promise.all([save(x1), save(x2)]);
  const end4 = await Promise.all([x1, x2].map((p) => Promise.race([toast(p, /Refunded CAD 400\.00/).then(() => "ok"), p.locator("[data-refund-problem]").waitFor({ timeout: 30_000 }).then(() => p.locator("[data-refund-problem]").innerText())])));
  ok("R1.58 FO-7s3b-1c R4 pass (two browsers, CAD 400.00 each from CAD 500.00): one succeeds, the other sees \"Only CAD 100.00 is available.\"; the database holds one refund",
    end4.filter((e) => e === "ok").length === 1 && end4.some((e) => e === "Only CAD 100.00 is available.") && refunds(PD) === "1 40000", { end4, r: refunds(PD) });
  const loser = end4[0] === "ok" ? x2 : x1;
  ok("R1.58 FO-7s3b-1c R4 pass: the loser's panel now says CAD 100.00 is held (the server's figure)", /CAD 100\.00/.test(await loser.locator("[data-refund-facts]").innerText()));
  await x1.context().close(); await x2.context().close();

  // ---------------------------------------------------------------------------------------------- R5: the same reference twice
  const p5 = await tab(TBILL); await moneyPage(p5, PE); await panel(p5); await full(p5, "50.00", `S3BC-${run}-e1`); await save(p5); await toast(p5, /Refunded CAD 50\.00/);
  await panel(p5); await full(p5, "60.00", `  s3bc-${run}-E1 `); await save(p5);
  await p5.locator('[data-refund-ask="DUPLICATE_REFERENCE"]').waitFor({ timeout: 30_000 });
  const ask5 = await p5.locator("[data-refund-ask-words]").innerText(), before5 = refunds(PE);
  const focus5 = await p5.waitForFunction(() => document.activeElement?.matches("[data-refund-ask]"), undefined, { timeout: 2_000 }).then(() => true, () => false);
  ok("R1.58 FO-7s3b-1c R5 fail: the same reference (any case or spacing) asks \"… already recorded for this client. Record anyway?\" with focus on it; nothing is written yet",
    /already recorded for this client\. Record anyway\?/.test(ask5) && before5 === "1 5000" && focus5, { ask5, before5, focus5 });
  await p5.locator("[data-refund-confirm]").click(); await toast(p5, /Refunded CAD 60\.00/);
  ok("R1.58 FO-7s3b-1c R5 pass: \"Record anyway\" records it once more (two refunds, CAD 110.00)", refunds(PE) === "2 11000", refunds(PE));
  await p5.context().close();

  // ---------------------------------------------------------------------------------------------- R6: a cheque not yet cleared
  const p6 = await tab(TBILL); await moneyPage(p6, PU); await panel(p6); await full(p6, "10.00", `S3BC-${run}-u1r`); await save(p6);
  await p6.locator('[data-refund-ask="UNCLEARED"]').waitFor({ timeout: 30_000 });
  const ask6 = await p6.locator("[data-refund-ask-words]").innerText();
  ok("R1.58 FO-7s3b-1c R6 fail: \"CAD 10.00 of this is a cheque not yet cleared. Refund anyway?\"; nothing is written", ask6.trim() === "CAD 10.00 of this is a cheque not yet cleared. Refund anyway?" && refunds(PU) === "0 0", ask6);
  await p6.route("**/api/front-office/money/trust/refunds", (r) => r.abort("connectionreset"));   // "Refund anyway" never reaches the server
  await p6.locator("[data-refund-confirm]").click(); await p6.locator("[data-refund-unsure]").waitFor({ timeout: 30_000 });
  await p6.unroute("**/api/front-office/money/trust/refunds");
  await fill(p6, { amount: "50.00" }); await save(p6);
  const end6 = await Promise.race([p6.locator('[data-refund-ask="UNCLEARED"]').waitFor({ timeout: 30_000 }).then(() => "asked"), toast(p6, /Refunded/).then(() => "refunded without asking")]);
  ok("R1.58 FO-7s3b-1c R6 pass: a new amount is asked about again (\"Refund anyway\" for CAD 10.00 never refunds CAD 50.00)", end6 === "asked" && refunds(PU) === "0 0", { end6, r: refunds(PU) });
  await p6.locator("[data-refund-confirm]").click(); await toast(p6, /Refunded CAD 50\.00/);
  ok("R1.58 FO-7s3b-1c R6 pass: \"Refund anyway\" for CAD 50.00 refunds it once", refunds(PU) === "1 5000", refunds(PU));
  await p6.context().close();

  // ---------------------------------------------------------------------------------------------- R7: someone else
  const p7 = await tab(TBILL); await moneyPage(p7, PS); await panel(p7); await full(p7, "20.00", `S3BC-${run}-s1`);
  await p7.locator('[data-refund-payee="other"]').check();
  const warn7 = await p7.locator("[data-refund-other]").innerText();
  await save(p7); const focus7 = await focusOn(p7, "[data-refund-payee-name]"); await p7.waitForTimeout(300);
  const said7 = await p7.locator("#refund-CAD").innerText();
  ok("R1.58 FO-7s3b-1c R7 fail: \"Someone else\" says \"Refunding to someone other than the payer\" and needs a name and a reason, with focus on the name (review I1); nothing is written",
    /Refunding to someone other than the payer/.test(warn7) && /Name the person or company/.test(said7) && /needs a reason/.test(said7) && refunds(PS) === "0 0" && focus7, { focus7, said7: said7.slice(0, 300) });
  await p7.locator("[data-refund-payee-name]").fill("Pine Bakery (Sample)"); await p7.locator("[data-refund-payee-reason]").fill("The employer paid the deposit (Sample)");
  await save(p7); const t7 = await toast(p7, /Refunded CAD 20\.00/);
  const pay7 = sql(`select payee_name || '|' || payee_reason from money_trust_entry where person_id = '${PS}' and kind = 'REFUND_TO_CLIENT'`);
  ok("R1.58 FO-7s3b-1c R7 pass: recorded to Pine Bakery with its reason, and the toast names Pine Bakery", pay7 === "Pine Bakery (Sample)|The employer paid the deposit (Sample)" && t7.includes("to Pine Bakery (Sample)"), { pay7, t7: t7.slice(0, 200) });
  await p7.context().close();

  // ---------------------------------------------------------------------------------------------- R8: case or before a case
  const p8 = await tab(TBILL); await moneyPage(p8, PM); await panel(p8);
  const opts8 = (await p8.locator("[data-refund-where] option").allInnerTexts()).map((t) => t.trim());
  await fill(p8, { where: CASEM }); await full(p8, "300.00", `S3BC-${run}-m1r`); await save(p8); await toast(p8, /Refunded CAD 300\.00/);
  const where8 = sql(`select coalesce(case_id::text, 'none') from money_trust_entry where person_id = '${PM}' and kind = 'REFUND_TO_CLIENT'`);
  await panel(p8); const opts8b = (await p8.locator("[data-refund-where] option").allInnerTexts()).map((t) => t.trim());
  await fill(p8, { amount: "500.01", method: "CASH", reference: `S3BC-${run}-m2r`, reason: "x" }); await save(p8); await p8.waitForTimeout(300);
  const said8 = await p8.locator("#refund-CAD").innerText();
  ok("R1.58 FO-7s3b-1c R8 pass: Client M's places are the case (CAD 300.00) and before a case (CAD 500.00); the case's CAD 300.00 is refunded from the case",
    opts8.includes(`${CASELABEL}: CAD 300.00`) && opts8.includes("Before a case: CAD 500.00") && where8 === CASEM, { opts8, where8, CASEM, CASELABEL });
  ok("R1.58 FO-7s3b-1c R8 fail: then only \"Before a case: CAD 500.00\" is offered, and CAD 500.01 is refused (the case's money is never counted twice); nothing more is written",
    opts8b.length === 1 && opts8b[0] === "Before a case: CAD 500.00" && /up to CAD 500\.00/.test(said8) && sql(`select count(*) from money_trust_entry where person_id = '${PM}' and kind = 'REFUND_TO_CLIENT'`) === "1", { opts8b, said8: said8.slice(0, 200) });
  await p8.keyboard.press("Escape"); await p8.context().close();

  // ---------------------------------------------------------------------------------------------- R11: a chosen place never switches by itself (breaker M1)
  const pkk = await tab(TBILL); await moneyPage(pkk, PK); await panel(pkk);
  await fill(pkk, { where: CASEK }); await fill(pkk, { amount: "100.00", method: "CASH", reason: "Case withdrawn (Sample)", reference: `S3BC-${run}-k\u200e1` });
  const gone = await api(TOWNER, "POST", `${M}/trust/refunds`, { personId: PK, caseId: CASEK, currency: "CAD", amountMinor: 30000, method: "CASH", reference: `S3BC-${run}-kapi`, reason: "Another session empties the case (Sample)" });
  await save(pkk); await pkk.locator("[data-refund-problem]").waitFor({ timeout: 30_000 }); await pkk.waitForTimeout(1500);   // a 422 on the hidden mark; the page's figures are read again
  await fill(pkk, { reference: `S3BC-${run}-k1` }); await save(pkk); await pkk.waitForTimeout(2500);
  const sel11 = await pkk.locator("[data-refund-where] option:checked").innerText(), before11 = sql(`select count(*) from money_trust_entry where person_id = '${PK}' and kind = 'REFUND_TO_CLIENT' and case_id is null`);
  ok("R1.58 FO-7s3b-1c R11 pass (breaker M1): the case chosen stays chosen after another session empties it: still the case, \"up to CAD 0.00\", and nothing is refunded from the money before a case",
    gone.status === 201 && sel11.startsWith(CASELABELK) && before11 === "0" && /no longer holds money/i.test(await pkk.locator("#refund-CAD").innerText()), { gone: gone.status, sel11, before11, CASELABELK });
  // ---------------------------------------------------------------------------------------------- R12: a limit is for its place (breaker m1)
  await fill(pkk, { where: "before" }); await pkk.waitForTimeout(300);
  const facts12 = (await pkk.locator("[data-refund-facts]").innerText()).replace(/\s+/g, " ").trim();
  await fill(pkk, { amount: "400.00", reference: `S3BC-${run}-k2` }); await save(pkk); const t12 = await toast(pkk, /Refunded CAD 400\.00/);
  ok("R1.58 FO-7s3b-1c R12 pass (breaker m1): switching to \"Before a case\" shows its own CAD 500.00, and CAD 400.00 from it is refunded there",
    facts12 === `Held for ClientK${run} Sample before a case: CAD 500.00` && t12.includes("Still held before a case: CAD 100.00.") && before11 === "0"
      && sql(`select count(*) || ' ' || coalesce(sum(-amount_minor), 0) from money_trust_entry where person_id = '${PK}' and kind = 'REFUND_TO_CLIENT' and case_id is null`) === "1 40000", { facts12, t12: t12.slice(0, 160) });
  await pkk.context().close();

  // ---------------------------------------------------------------------------------------------- R13: "Someone else" is never the client (breaker m2)
  const p13 = await tab(TBILL); await moneyPage(p13, PB); await panel(p13); await full(p13, "5.00", `S3BC-${run}-b13`);
  await p13.locator('[data-refund-payee="other"]').check(); await p13.locator("[data-refund-payee-name]").fill(`  clientb${run}   SAMPLE `); await p13.locator("[data-refund-payee-reason]").fill("Same person (Sample)");
  const r13 = refunds(PB); await save(p13); await p13.waitForTimeout(800);
  ok("R1.58 FO-7s3b-1c R13 pass (breaker m2): the client's own name under \"Someone else\" (any case or spacing) is refused on the panel, and nothing is written",
    /This is the client/.test(await p13.locator("#refund-CAD").innerText()) && refunds(PB) === r13, { r13, after: refunds(PB) });
  await p13.context().close();
  // R14 (Lead 5, 3 Dec): the route itself refuses the client's own name as "someone else" (the panel alone is no guard);
  // the same reading as the panel: NFKC, any run of spaces, outer spaces, any letter case.
  const body14 = (name: string, ref: string) => ({ personId: PB, currency: "CAD", amountMinor: 500, method: "E_TRANSFER", reference: `S3BC-${run}-${ref}`, reason: "Case withdrawn (Sample)", payee: { name, reason: "Same person (Sample)" } });
  const own14 = await api(TBILL, "POST", `${M}/trust/refunds`, body14(`  \uff23lientB${run}\u00a0  SAMPLE `, "b14a"));
  ok("R1.58 FO-7s3b-1c R14 fail: POST …/trust/refunds with the client's own name as the payee (any case, spacing or width; NFKC) is refused 422 on payee, and nothing is written",
    own14.status === 422 && JSON.stringify(own14.body?.errors ?? []).includes("payee") && /This is the client/.test(own14.text) && refunds(PB) === r13, { status: own14.status, text: own14.text.slice(0, 300), r: refunds(PB) });
  const other14 = await api(TBILL, "POST", `${M}/trust/refunds`, body14(`ClientB${run} Sample's employer`, "b14b"));
  ok("R1.58 FO-7s3b-1c R14 pass: another name close to the client's is recorded as the payee", other14.status === 201 && sql(`select payee_name from money_trust_entry where refund_reference = 'S3BC-${run}-b14b'`) === `ClientB${run} Sample's employer`,
    { status: other14.status, text: other14.text.slice(0, 200) });

  // ---------------------------------------------------------------------------------------------- R9: the answer is lost
  const p9 = await tab(TBILL); await moneyPage(p9, PL); await panel(p9); await full(p9, "10.00", `S3BC-${run}-l1r`);
  await p9.route("**/api/front-office/money/trust/refunds", async (route) => { await route.fetch(); await route.abort("connectionreset"); });
  await save(p9); await p9.locator("[data-refund-unsure], [data-refund-problem]").first().waitFor({ timeout: 30_000 });
  const said9 = await p9.locator("#refund-CAD").innerText();
  ok("R1.58 FO-7s3b-1c R9 pass: the refund reached the server and its answer was lost: the panel says it could not confirm, and the refund is in the database",
    (await p9.locator("[data-refund-unsure]").count()) === 1 && /could not confirm/.test(said9) && refunds(PL) === "1 1000", { said9: said9.slice(0, 300), r: refunds(PL) });
  ok("R1.58 FO-7s3b-1c R9 fail: it never says \"Not refunded\" when it may have been", !/not refunded/i.test(said9));
  await p9.unroute("**/api/front-office/money/trust/refunds"); await p9.context().close();

  // ---------------------------------------------------------------------------------------------- R10: no third way out (P-603)
  const p10 = await tab(TBILL); await moneyPage(p10, PM);
  const buttons = (await p10.locator("main button, main a[role=button]").allInnerTexts()).map((t) => t.trim());
  const outs = buttons.filter((b) => OUT.test(b)), ways = buttons.filter((b) => /refund|from trust/i.test(b));
  ok("R1.58 FO-7s3b-1c R10 pass (P-603): on the client's Money page the only way out of trust is \"Refund to client…\"", !outs.length && ways.length === 1 && ways[0] === "Refund to client…", { outs, ways });
  ok("R1.58 FO-7s3b-1c R10 fail: a planted \"Transfer to operating\" button is caught by the same scan", OUT.test("Transfer to operating"));
  await p10.context().close();

  // ---------------------------------------------------------------------------------------------- K: keyboard, widths, axe
  const pk = await tab(TBILL); await moneyPage(pk, PM);
  let reached = false;
  for (let i = 0; i < 120 && !reached; i++) { await pk.keyboard.press("Tab"); reached = await btn(pk).evaluate((el) => el === document.activeElement).catch(() => false); }
  await pk.keyboard.press("Enter"); await pk.locator("[data-refund-facts]").waitFor({ timeout: 30_000 });
  const inside = await pk.evaluate(() => !!document.activeElement?.closest("[role=dialog]"));
  await pk.keyboard.press("Escape"); await pk.locator("[data-refund-facts]").waitFor({ state: "detached", timeout: 10_000 });
  let back = false;
  for (let i = 0; i < 20 && !back; i++) { await pk.waitForTimeout(100); back = await btn(pk).evaluate((el) => el === document.activeElement); }
  ok("R1.58 FO-7s3b-1c K pass: Tab reaches \"Refund to client…\", Enter opens the panel with focus inside, Escape closes it and focus returns", reached && inside && back, { reached, inside, back });
  const wide: string[] = [];
  for (const w of [375, 1024, 1440]) {
    await pk.setViewportSize({ width: w, height: 900 }); await moneyPage(pk, PM); await panel(pk);
    await pk.locator('[data-refund-payee="other"]').check();
    if (await sideways(pk)) wide.push(`${w}`);
    const d = await pk.locator("[role=dialog]").evaluate((el) => el.scrollWidth > el.clientWidth + 1); if (d) wide.push(`${w} panel`);
    axeAll.push(...(await serious(pk)).map((v) => `${w}: ${v}`));
    if (w === 375) await pk.screenshot({ path: join(SHOTS, "fo7s3b-p1c-panel-375.png"), fullPage: true });
    await pk.keyboard.press("Escape");
  }
  ok("R1.58 FO-7s3b-1c K: no sideways scroll at 375, 1024 and 1440 px with the panel open (page and panel)", !wide.length, wide);
  ok("R1.58 FO-7s3b-1c K: axe-core finds 0 serious or critical issues (WCAG 2.2 A/AA) with the panel open", !axeAll.length, axeAll);
  ok("R1.58 FO-7s3b-1c K: no page error in the browser", !errs.length, errs);
} catch (e) {
  ok(`R1.58 FO-7s3b-1c: the walk ran to its end (${(e as Error).message.split("\n")[0]})`, false);
}
finally { if (answerBefore !== "YES") sql(`set session_replication_role = replica; update money_payment_settings set trust_answer = '${answerBefore}', trust_answered_by = ${byBefore ? `'${byBefore.replace(/'/g, "''")}'` : "null"}, trust_answered_at = ${atBefore ? `'${atBefore}'` : "null"} where firm_id = '${A}'`); await browser.close(); }
process.exit(summary() ? 1 : 0);
