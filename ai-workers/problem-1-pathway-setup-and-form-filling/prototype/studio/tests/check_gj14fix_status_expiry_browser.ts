// GJ14-FIX (QA-1210, QA-1211; Lead 1's row on #7051): the status expiry typed from an approved decision's letter, recorded
// by SCREENS on the case page's Government steps ("Add status expiry…"), on a decision recorded by screens a moment ago
// (a microsecond recorded_at: QA-1210's case). The Sample firm's Owner at 1440 px on an isolated copy (never :4400), live
// AI off, US$0. Setup as check_qa_gj14_renewal_screens.ts (a won client's Visitor visa case filed through the API, the
// decision by the dialog). Then, each with what is underneath:
//   e1 the approved filing offers "Add status expiry…"; empty → words at the date, nothing written; a past date → 422
//      DATE_PAST in plain words at the date, nothing written; axe 0 on the open dialog;
//   e2 another staff member records one meanwhile → 409 STATUS_EXPIRY_EXISTS in plain words in the dialog, nothing more
//      written; after closing, the offer is gone (one open per filing);
//   e3 that step cancelled (API) → the offer is back; a double click on "Add the status expiry" makes ONE step tied to the
//      decision, four calendar-day reminders; the offer is gone; focus returns; no page error; no sideways scroll at 400.
// Run from prototype/:
//   zsh studio/tools/isolated.sh gj14fix 4477 start PLATFORM_IDENTITY=local AI_LIVE=off && tsx studio/tests/check_gj14fix_status_expiry_browser.ts 4477 xr_studio_gj14fix
import "reflect-metadata";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { createRequire } from "node:module";
import { randomUUID } from "node:crypto";
import { join } from "node:path";
import { chromium, type Browser, type Page } from "playwright";
import { AUTHOR, PORT, DB, answer, call, firms, inDays, needVisitorVisa, ok, prepare, readyToFile, sql, yearsAgo, rec } from "../acceptance/lib/m3.ts";
import { seedSampleFirms } from "../api/src/platform/seed-sample-firms.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

if (PORT === 4400 || DB === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`;
const SHOTS = process.env.QA_SHOTS ?? "/tmp";
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DB}`, options: "-c TimeZone=UTC" }) });
const one = (q: string) => (sql(q) ?? "").split("\n")[0].trim();
type Ans = { status: number; body: any }; // eslint-disable-line @typescript-eslint/no-explicit-any -- API answers are read loosely, as in the other checks
const staff = async (method: string, path: string, token: string | null, body?: unknown): Promise<Ans> => {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { "content-type": "application/json", connection: "close", ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  const t = await r.text(); let b: unknown = t; try { b = JSON.parse(t); } catch { /* text */ } return { status: r.status, body: b as any }; // eslint-disable-line @typescript-eslint/no-explicit-any
};
const signIn = async (email: string) => (await staff("POST", "/platform/session/local", null, { firmKey: "sample-firm", email, secondStep: true })).body?.token as string | undefined;
const errs: string[] = [];
let browser: Browser | null = null;
const today = inDays(0), letterDay = inDays(-3), expiresOn = inDays(400);
const dayWords = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

try {
  // ------------------------------------------------------------------ setup (not under test)
  if (!one(`select r.id from config_release r join combination c on c.id = r.combination_id where c.combination_key = 'vv.single' and r.status = 'RELEASED'`)) {
    const l = await call("POST", "/demo/load", { sample: "configured" }, AUTHOR);
    ok("setup: Demo › Load the configured checkpoint", l.status === 201 || l.status === 200, l.status);
  }
  const vv = needVisitorVisa();
  await seedSampleFirms(db);
  const owner = await signIn("representative@sample-firm.example.com");   // user-R: OWNER, CASE_MANAGER
  ok("setup: the Sample firm's Owner signs in (local stand-in, second step)", !!owner);
  if (!owner) throw new Error("no owner session (start the copy with PLATFORM_IDENTITY=local)");
  const f = await firms(), off = f.officer ?? "user-O";
  // A client the firm won (lead → prospect → clear conflict check → convert), as a returning client is: RQ-03's door
  // asks for the client's latest clearing check (FO-13c). Its first case is opened from the "Open a case?" offer.
  const A_ = one(`select id from platform_firm where key = 'sample-firm'`), R = one(`select id from platform_staff where actor_id = 'user-R'`);
  const service = one(`select id from fo_service where firm_id = '${A_}' and combination_id = '${vv}'`)
    || one(`insert into fo_service (firm_id, label, combination_id, sort_order, created_by) values ('${A_}', 'Sample service', '${vv}', 901, 'seed:gj14') returning id`);
  const person = one(`insert into fo_person (id, firm_id, given_names, family_name, email, created_by, updated_at) values (gen_random_uuid(), '${A_}', 'Client', 'GJ14 Sample', 'gj14.${randomUUID().slice(0, 6)}@example.org', 'seed:gj14', now()) returning id`);
  const lead = one(`insert into fo_lead (id, firm_id, person_id, door, source, owner_staff_id, interested_in_service_id, created_by, updated_at) values (gen_random_uuid(), '${A_}', '${person}', 'MANUAL', 'Phone call', '${R}', '${service}', 'seed:gj14', now()) returning id`);
  const prospectId = (await staff("POST", `/front-office/leads/${lead}/engage`, owner)).body?.id as string;
  const cc = await staff("POST", "/front-office/conflict-checks", owner, { prospectId, requestId: randomUUID(), result: "NO_CONFLICT" });
  const cv = await staff("POST", `/front-office/prospects/${prospectId}/convert`, owner, {});
  let clientId = "";
  for (const until = Date.now() + 30_000; !clientId && Date.now() < until;) { clientId = one(`select id from case_client where prospect_id = '${prospectId}'`); if (!clientId) await new Promise((r) => setTimeout(r, 200)); }
  const first = await staff("POST", `/runtime/clients/${clientId}/open-case`, owner, { clientActor: "user-P" });
  const X = String(first.body?.id ?? "");
  const P = one(`select subject_id from case_participant where case_id = '${X}' and role = 'principal'`) || String((first.body?.people ?? []).find((x: { role: string }) => x.role === "principal")?.subject_id ?? "");
  if (P) await answer(X, P, "person.date_of_birth", yearsAgo(41), off);
  ok("setup: a won client (clear conflict check) and its Visitor visa case from the offer (through the API; GJ1/GJ5 cover opening)", !!clientId && first.status === 201 && !!X && !!P, { cc: cc.status, cv: cv.status, first: first.status, X, P, body: JSON.stringify(first.body).slice(0, 300) });
  const ready = await readyToFile(X, f.rep);
  let p = (await prepare(X, off)).p;
  const fA = p?.filings[0]?.id, gA = p?.groups[0]?.id;
  const recd = await call("PATCH", `/runtime/groups/${gA}/record`, { version: p?.version, filings: [{ filing: fA, our_reference: "SAMPLE-GJ14-1", submitted_on: letterDay, application_number: "V300014001", fee_receipt: "SAMPLE-RECEIPT" }], ucis: [{ subject: P, uci: "1414-0001" }] }, off);
  p = (await prepare(X, off)).p;
  ok("setup: the filing reached Ready to file and is recorded as submitted (C8.2, through the API)", ready.length === 1 && recd.status === 200 && p?.filings[0]?.status === "submitted", [ready, recd.status, p?.filings[0]?.status]);

  browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1", slowMo: process.env.HEADED === "1" ? 200 : 0 }));
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "light", reducedMotion: "reduce" });
  await ctx.addInitScript((x) => { sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: x, expiresAt: Date.now() + 3_600_000 })); localStorage.setItem("xr-actor", "user-R"); }, owner);
  const page = await ctx.newPage(); page.on("pageerror", (e) => errs.push(e.message));
  const shot = (pg: Page, name: string) => pg.screenshot({ path: join(SHOTS, `gj14fix-${name}.png`), fullPage: true });
  const axe = async (pg: Page, what: string) => { const v = (await new AxeBuilder({ page: pg }).include("main").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations; ok(`GJ14-FIX axe: ${what}: no WCAG 2.2 A/AA violation`, v.length === 0, v.map((x) => `${x.id}: ${x.nodes[0]?.target}`)); };
  const openCasePage = async (id: string) => { await page.goto(`${BASE}/cases/${id}`); await page.locator("[data-case-title]").waitFor({ timeout: 60_000 }); };

  // ------------------------------------------------------------------ k1 the decision, by screens
  await openCasePage(X);
  await page.locator("[data-case-tab=submission]").click(); // UI-9: the decision is on Submission and fees
  const panel = page.locator("[data-case-decision]");
  await panel.locator("[data-act='decide']").waitFor({ timeout: 60_000 });
  await panel.locator("[data-act='decide']").click();
  const dialog = page.getByRole("dialog"); await dialog.locator("[data-act-dialog='decide']").waitFor({ timeout: 10_000 });
  await dialog.getByRole("button", { name: "Record the decision" }).click();
  await page.waitForTimeout(300);
  ok("GJ14-FIX setup: fail: Record the decision with nothing chosen is refused in words in the dialog; nothing is written",
    /Choose the outcome\./.test(await dialog.innerText()) && one(`select count(*) from case_decision where case_id = '${X}'`) === "0");
  await dialog.locator("[data-outcome-choice='APPROVED']").check();
  await dialog.locator("[data-act-date]").fill(letterDay);
  await dialog.locator("[data-act-text]").fill("Visitor record approved; letter states the new status end date (Sample).");
  await dialog.getByRole("button", { name: "Record the decision" }).click();
  await panel.locator("[data-latest-decision='APPROVED']").waitFor({ timeout: 30_000 });
  const D = one(`select id from case_decision where case_id = '${X}' and kind = 'DECISION' and outcome = 'APPROVED'`);
  ok("GJ14-FIX setup: pass: the filing shows \"Approved · decided <letter date>\"; underneath one APPROVED DECISION row on it",
    (await panel.locator("[data-latest-decision='APPROVED']").innerText()).includes(`decided ${dayWords(letterDay)}`) && !!D && one(`select count(*) from case_decision where case_id = '${X}'`) === "1");
  await shot(page, "k1-decided");

  // ------------------------------------------------------------------ e1 the act, and its refusals in words
  const steps = () => Number(one(`select count(*) from case_milestone where case_id = '${X}' and milestone_key = 'status_expiry'`));
  const openSteps = () => Number(one(`select count(*) from case_milestone where case_id = '${X}' and milestone_key = 'status_expiry' and cancelled_at is null`));
  const recAt = one(`select to_char(recorded_at, 'US') from case_decision where id = '${D}'`);
  await page.locator("[data-case-tab=overview]").click(); // UI-9: Government steps are on Overview
  const offer = page.locator(`[data-gov-steps] [data-gov-add-expiry="${D}"]`); await offer.waitFor({ timeout: 30_000 });
  ok("GJ14-FIX e1 pass: Government steps offers \"Add status expiry…\" on the approved decision (recorded by the dialog, recorded_at with microseconds)",
    (await offer.innerText()).includes("Add status expiry") && (await page.locator("[data-gov-expiry-offer]").count()) === 1, { recordedAtMicros: recAt });
  await offer.click();
  const ed = page.locator("[data-gov-dialog='expiry']"); await ed.waitFor({ timeout: 10_000 });
  await axe(page, "the Add status expiry dialog (1440)"); await shot(page, "e1-dialog");
  await ed.locator("[data-gov-expiry-send]").click(); await page.waitForTimeout(300);
  ok("GJ14-FIX e1 fail: Add with no date is refused at the date in words; nothing written",
    (await ed.innerText()).includes("Give the status end date from the letter.") && steps() === 0, await ed.innerText());
  // Two days back, not one: the API's "today" is the firm's (Toronto), up to a day behind UTC, so UTC's yesterday can
  // still be today there (it was, at 03:23 UTC on 15 Dec, and the date was rightly accepted).
  await ed.locator("[data-gov-field='expiresOn']").fill(inDays(-2));
  await ed.locator("[data-gov-expiry-send]").click();
  await ed.getByText("This date has already passed.").waitFor({ timeout: 15_000 }).catch(() => {});
  ok("GJ14-FIX e1 fail: a date before today is refused (422 DATE_PAST) in plain words at the date, the field marked; nothing written",
    (await ed.innerText()).includes("This date has already passed. A status that has ended gives no reminders: check the date on the letter.")
      && (await ed.locator("[data-gov-field='expiresOn'][aria-invalid='true']").count()) === 1 && steps() === 0, await ed.innerText());
  await shot(page, "e1-date-past");

  // ------------------------------------------------------------------ e2 one recorded meanwhile: 409 in words
  const other = await staff("POST", `/runtime/cases/${X}/milestones/status-expiry`, owner, { decisionId: D, expiresOn: inDays(300), idempotencyKey: randomUUID() });
  ok("GJ14-FIX e2 setup: the API records a status expiry on the app-recorded decision (QA-1210: 201, not 409 DECISION_SUPERSEDED)", other.status === 201, [other.status, other.body?.code]);
  await ed.locator("[data-gov-field='expiresOn']").fill(expiresOn);
  await ed.locator("[data-gov-expiry-send]").click();
  const refusal = ed.locator("[data-gov-refusal]"); await refusal.waitFor({ timeout: 15_000 }).catch(() => {});
  ok("GJ14-FIX e2 fail: one recorded meanwhile → 409 STATUS_EXPIRY_EXISTS in plain words in the dialog (\"Nothing was changed\"); still one step",
    (await refusal.count()) === 1 && (await refusal.innerText()).startsWith("This filing already has a status expiry.") && (await ed.innerText()).includes("Nothing was changed.") && steps() === 1,
    await ed.innerText().catch(() => ""));
  await shot(page, "e2-exists");
  await ed.getByRole("button", { name: "Back" }).click();
  const discard = page.getByRole("button", { name: /Discard|Yes/ }); if (await discard.count()) await discard.first().click();
  await page.locator("[data-gov-dialog='expiry']").waitFor({ state: "detached", timeout: 10_000 }).catch(() => {});
  await page.waitForTimeout(500);
  ok("GJ14-FIX e2 pass: with a status expiry open on the filing, the offer is gone and the step is listed", (await page.locator("[data-gov-expiry-offer]").count()) === 0
    && (await page.locator("[data-gov-steps] [data-gov-key='status_expiry'][data-gov-state='open']").count()) === 1);

  // ------------------------------------------------------------------ e3 cancelled, then added by the screen
  const cancel = await staff("POST", `/runtime/cases/${X}/milestones/${String(other.body?.id)}/cancel`, owner, { reason: "Typed from the wrong letter (Sample)." });
  await page.reload(); await page.locator("[data-case-title]").waitFor({ timeout: 60_000 });
  await offer.waitFor({ timeout: 30_000 });
  ok("GJ14-FIX e3 pass: once that step is cancelled, the offer is back (the cancelled line stays, shown as cancelled)", cancel.status === 200 && (await offer.count()) === 1
    && (await page.locator("[data-gov-steps] [data-gov-key='status_expiry'][data-gov-state='cancelled']").count()) === 1, cancel.status);
  await offer.click(); await ed.waitFor({ timeout: 10_000 });
  await ed.locator("[data-gov-field='expiresOn']").fill(expiresOn);
  await ed.locator("[data-gov-field='reference']").fill("SAMPLE-LETTER-GJ14FIX");
  await ed.locator("[data-gov-expiry-send]").dblclick();
  await page.locator("[data-gov-dialog='expiry']").waitFor({ state: "detached", timeout: 15_000 }).catch(() => {});
  const step = page.locator("[data-gov-steps] [data-gov-key='status_expiry'][data-gov-state='open']"); await step.waitFor({ timeout: 30_000 });
  const stepText = await step.innerText();
  ok("GJ14-FIX e3 pass: a double click on \"Add the status expiry\" makes ONE open step tied to the decision, due on the typed date; the toast says so",
    openSteps() === 1 && steps() === 2 && one(`select due_on::text || '|' || decision_id::text || '|' || reference from case_milestone where case_id = '${X}' and milestone_key = 'status_expiry' and cancelled_at is null`) === `${expiresOn}|${D}|SAMPLE-LETTER-GJ14FIX`
      && (await page.getByText(/Status expiry recorded, /).count()) >= 1, { open: openSteps(), all: steps() });
  ok("GJ14-FIX e3 pass: the case page lists it with the letter's date, the reference and four reminders (30, 15, 7, 2 days before; Sample)",
    stepText.includes("Status expiry (from the decision letter)") && stepText.includes(`Letter of ${dayWords(letterDay)}`) && stepText.includes("SAMPLE-LETTER-GJ14FIX")
      && ((await step.locator("[data-gov-reminders]").innerText()).match(/\(/g) ?? []).length === 4, stepText);
  ok("GJ14-FIX e3 pass: the offer is gone; focus is back in Government steps (its heading, as the opener left)", (await page.locator("[data-gov-expiry-offer]").count()) === 0
    && await page.evaluate(() => !!document.activeElement?.closest("[data-gov-steps]")));
  await axe(page, "the case page with the added status expiry (1440)"); await shot(page, "e3-added");
  await page.setViewportSize({ width: 400, height: 900 }); await page.waitForTimeout(300);
  ok("GJ14-FIX e3 pass: no sideways scroll at 400 px", await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth) <= 1);
  // ------------------------------------------------------------------ e4 corrected meanwhile: the offers follow (breaker M1)
  await page.setViewportSize({ width: 1440, height: 900 });
  const mine = one(`select id from case_milestone where case_id = '${X}' and milestone_key = 'status_expiry' and cancelled_at is null`);
  await staff("POST", `/runtime/cases/${X}/milestones/${mine}/cancel`, owner, { reason: "Checking a correction (Sample)." });
  await page.reload(); await page.locator("[data-case-title]").waitFor({ timeout: 60_000 }); await offer.waitFor({ timeout: 30_000 });
  // NIGHTLY-RED-1218 (nightly 18 Dec, run 50185395768 part 21): "today" is the browser's day when the dialog opens (the
  // dialog reads the device's date, milestones.tsx ExpiryDialog), not this script's UTC day at its start: the suite started
  // at 23:58:04 UTC on 17 Dec and reached e4 after midnight, so the dialog rightly said 2026-12-18 against the script's
  // 2026-12-17 (and on a Mac in IST the two differ every night before 05:30). Read just before and just after the
  // opening, so a midnight between them allows either day; min and max must still match one day exactly.
  const dayBefore = await page.evaluate(() => new Date().toLocaleDateString("en-CA"));
  await offer.click(); await ed.waitFor({ timeout: 10_000 });
  const dayAfter = await page.evaluate(() => new Date().toLocaleDateString("en-CA"));
  const [minAt, maxAt] = [await ed.locator("[data-gov-field='expiresOn']").getAttribute("min"), await ed.locator("[data-gov-field='expiresOn']").getAttribute("max")];
  ok("GJ14-FIX e4 pass: the date field offers from today to 10 years ahead (breaker m2)",
    [dayBefore, dayAfter].some((d) => minAt === d && maxAt === `${Number(d.slice(0, 4)) + 10}${d.slice(4)}`), { min: minAt, max: maxAt, dayBefore, dayAfter });
  const filing = one(`select filing_id from case_decision where id = '${D}'`), fid = one(`select firm_id from case_decision where id = '${D}'`);
  sql(`insert into case_decision (id, firm_id, case_id, filing_id, kind, outcome, decided_on, recorded_by) values (gen_random_uuid(), '${fid}', '${X}', '${filing}', 'DECISION', 'REFUSED', '${letterDay}', 'staff:seed-gj14fix')`);
  await ed.locator("[data-gov-field='expiresOn']").fill(expiresOn);
  await ed.locator("[data-gov-expiry-send]").click();
  await refusal.waitFor({ timeout: 15_000 }).catch(() => {});
  ok("GJ14-FIX e4 fail: the decision corrected to Refused meanwhile → 409 DECISION_SUPERSEDED in plain words; nothing written",
    (await refusal.innerText().catch(() => "")).startsWith("This decision was corrected since.") && openSteps() === 0, await ed.innerText().catch(() => ""));
  await ed.getByRole("button", { name: "Back" }).click();
  const discard2 = page.getByRole("button", { name: /Discard|Yes/ }); if (await discard2.count()) await discard2.first().click();
  await page.locator("[data-gov-dialog='expiry']").waitFor({ state: "detached", timeout: 10_000 }).catch(() => {});
  await page.locator("[data-gov-expiry-offer]").waitFor({ state: "detached", timeout: 15_000 }).catch(() => {});
  ok("GJ14-FIX e4 pass: without a reload, the offer is gone once the filing's latest decision is a refusal (breaker M1: the decisions read refreshes after a 409)",
    (await page.locator("[data-gov-expiry-offer]").count()) === 0);
  ok("GJ14-FIX: no page error in the walk", errs.length === 0, errs);
  void today;
} catch (e) {
  ok("GJ14-FIX: the walk ran to its end", false, String((e as Error).stack ?? e).slice(0, 800));
} finally {
  await browser?.close();
  await db.$disconnect();
}
process.exit(rec.summary() ? 1 : 0);
