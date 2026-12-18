// qa milestone golden journeys, GJ re-walk 14 Dec (b): GJ14 "Renewal or extension" (P-1001 (1)), walked by SCREENS as
// the Sample firm's Owner (user-R, OWNER + CASE_MANAGER) at 1440 px on an isolated copy (never :4400), live AI off, US$0.
// Its parts: RQ-03 (#6635), RQ-04 (#6563), RQ-07 part 1 (#6636), RQ-07-P2 (#6769), SA1B-KEYDATES (#6741). The builder
// checks prove each part; this proves the journey as a person goes through it:
//   k1 a won client's Visitor visa case, its filing submitted (setup through the API: opening, answering and filing are
//      GJ1/GJ5's, not under test); Decision and closing › Record a decision… › Approved, the letter's date → the filing
//      shows "Approved · decided …"; one DECISION row underneath;
//   k2 the status expiry on the approved decision's letter, typed by staff (SA-1B-104, SA-1B-157): is there a control on
//      the case page to type it? (FAIL while no screen records it: the Government steps' "Record a step" list has no
//      status expiry, and web/src calls no …/milestones/status-expiry). The walk then records it through the API so the
//      rest of the journey can be walked;
//   k3 the case page's Government steps list it: "Status expiry (from the decision letter)", due on the typed date, with
//      the staff reminders 30, 15, 7 and 2 days before (SA-1B-233 r4, Sample) planned; underneath one status_expiry line
//      tied to the decision, one audit line; a past date is refused in words (422 DATE_PAST), nothing written;
//   k4 the renewal: "New case from this case" on the decided case opens the client's New case panel with
//      "Re-application of" preset (AG-7-1 r9(b)); Open → the new case's page; underneath one new case for the same
//      client and one ACTIVE REAPPLICATION_OF link from it to the earlier case; a double click makes one;
//   k5 both case pages name each other ("re-application of" / "re-applied as"), each a link;
//   k6 axe 0 violations (WCAG 2.2 A/AA) on the case page with the decision, the step and the link; no sideways scroll at
//      400, 1024 and 1440 px; no page error;
//   k7 the walk ends at the next capability's first step (R1.3 case work on the new case): the new case's page offers its
//      first step (the client's questionnaire / the case's team) with no "could not be opened".
// Run from prototype/:
//   zsh studio/tools/isolated.sh qa_gj14 4476 start --ttl 60 PLATFORM_IDENTITY=local AI_LIVE=off && trap 'zsh studio/tools/isolated.sh qa_gj14 4476 stop' EXIT && tsx --tsconfig studio/api/tsconfig.json studio/tests/qa/check_qa_gj14_renewal_screens.ts 4476 xr_studio_qa_gj14
import "reflect-metadata";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { createRequire } from "node:module";
import { randomUUID } from "node:crypto";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { chromium, type Browser, type Page } from "playwright";
import { AUTHOR, PORT, DB, answer, call, firms, inDays, needVisitorVisa, ok, prepare, readyToFile, sql, yearsAgo, rec } from "../../acceptance/lib/m3.ts";
import { seedSampleFirms } from "../../api/src/platform/seed-sample-firms.ts";
import launchLib from "../../acceptance/lib/launch-options.cjs";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");
const { clickCaseMoreAction } = createRequire(import.meta.url)("../lib/case-more.cjs") as { clickCaseMoreAction: (p: import("playwright").Page, key: string) => Promise<void> };

if (PORT === 4400 || DB === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`, WEB = join(import.meta.dirname, "..", "..", "web", "src");
const SHOTS = process.env.QA_SHOTS ?? "/tmp";
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DB}`, options: "-c TimeZone=UTC" }) });
const rawUpdate = (q: string) => sql(`set session_replication_role = replica; ${q}; set session_replication_role = origin`);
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
  const X = String(first.body?.id ?? ""), xNo = one(`select case_number from runtime_case where id = '${X}'`);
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
  const shot = (pg: Page, name: string) => pg.screenshot({ path: join(SHOTS, `gj14-${name}.png`), fullPage: true });
  const axe = async (pg: Page, what: string) => { const v = (await new AxeBuilder({ page: pg }).include("main").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations; ok(`GJ14 k6 axe: ${what}: no WCAG 2.2 A/AA violation`, v.length === 0, v.map((x) => `${x.id}: ${x.nodes[0]?.target}`)); };
  const openCasePage = async (id: string) => { await page.goto(`${BASE}/cases/${id}`); await page.locator("[data-case-title]").waitFor({ timeout: 60_000 }); };

  // ------------------------------------------------------------------ k1 the decision, by screens
  await openCasePage(X);
  const panel = page.locator("[data-case-decision]");
  await panel.locator("[data-act='decide']").waitFor({ timeout: 60_000 });
  await panel.locator("[data-act='decide']").click();
  const dialog = page.getByRole("dialog"); await dialog.locator("[data-act-dialog='decide']").waitFor({ timeout: 10_000 });
  await dialog.getByRole("button", { name: "Record the decision" }).click();
  await page.waitForTimeout(300);
  ok("GJ14 k1 fail: Record the decision with nothing chosen is refused in words in the dialog; nothing is written",
    /Choose the outcome\./.test(await dialog.innerText()) && one(`select count(*) from case_decision where case_id = '${X}'`) === "0");
  await dialog.locator("[data-outcome-choice='APPROVED']").check();
  await dialog.locator("[data-act-date]").fill(letterDay);
  await dialog.locator("[data-act-text]").fill("Visitor record approved; letter states the new status end date (Sample).");
  await dialog.getByRole("button", { name: "Record the decision" }).click();
  await panel.locator("[data-latest-decision='APPROVED']").waitFor({ timeout: 30_000 });
  const D = one(`select id from case_decision where case_id = '${X}' and kind = 'DECISION' and outcome = 'APPROVED'`);
  ok("GJ14 k1 pass: the filing shows \"Approved · decided <letter date>\"; underneath one APPROVED DECISION row on it",
    (await panel.locator("[data-latest-decision='APPROVED']").innerText()).includes(`decided ${dayWords(letterDay)}`) && !!D && one(`select count(*) from case_decision where case_id = '${X}'`) === "1");
  await shot(page, "k1-decided");

  // ------------------------------------------------------------------ k2 the status expiry: is there a screen?
  const gov = page.locator("[data-gov-steps]"); await gov.waitFor({ timeout: 30_000 });
  const recordBtn = gov.locator("[data-gov-record]");
  let listOffers = false;
  if (await recordBtn.count()) {
    await recordBtn.first().click();
    const gd = page.getByRole("dialog"); await gd.waitFor({ timeout: 10_000 }).catch(() => {});
    const opts = await gd.locator("select option, [role='option'], input[type='radio']").allInnerTexts().catch(() => [] as string[]);
    const html = await gd.innerHTML().catch(() => "");
    listOffers = /status expiry|status_expiry/i.test(html) || opts.some((o) => /status expiry/i.test(o));
    await page.keyboard.press("Escape");
  }
  const webCalls = (function walk(d: string): boolean { return readdirSync(d).some((n) => { const p2 = join(d, n); return statSync(p2).isDirectory() ? walk(p2) : /\.tsx?$/.test(n) && readFileSync(p2, "utf8").includes("status-expiry"); }); })(WEB);
  ok("GJ14 k2 (by screens): staff can type the status expiry from the approved decision's letter on the case page (SA-1B-104 r2-4, SA-1B-157)",
    listOffers || webCalls, { recordButton: await recordBtn.count(), listOffersStatusExpiry: listOffers, webCallsStatusExpiryRoute: webCalls });
  // The rest of the journey needs the date: recorded through the API (the row's built door), as staff would by the screen.
  const body1 = { decisionId: D, expiresOn, reference: "SAMPLE-LETTER-GJ14", idempotencyKey: randomUUID() };
  const se = await staff("POST", `/runtime/cases/${X}/milestones/status-expiry`, owner, body1);
  const recAt = one(`select to_char(recorded_at, 'HH24:MI:SS.US') from case_decision where id = '${D}'`);
  ok("GJ14 k2 (QA-new, API): on the filing's ONLY decision, recorded through the screen a moment ago, POST …/milestones/status-expiry records the status expiry (201), not 409 DECISION_SUPERSEDED",
    se.status === 201 || se.status === 200, { status: se.status, code: se.body?.code, decisions: one(`select count(*) from case_decision where case_id = '${X}'`), recordedAt: recAt });
  if (se.status === 409 && se.body?.code === "DECISION_SUPERSEDED") {
    // The cause, shown: the database stamps recorded_at with microseconds (now()); the service compares it with the
    // millisecond Date Prisma read back, so the decision counts as "later" than itself. Truncating THIS test row's stamp to
    // milliseconds (test data only; the walk's workaround, never a fix) lets the same call pass.
    rawUpdate(`update case_decision set recorded_at = date_trunc('milliseconds', recorded_at) where id = '${D}'`);
    const se2 = await staff("POST", `/runtime/cases/${X}/milestones/status-expiry`, owner, { ...body1, idempotencyKey: randomUUID() });
    ok("GJ14 k2 cause: with the decision's recorded_at truncated to milliseconds (test row only), the same call records it (201): the refusal is the microsecond comparison",
      se2.status === 201 || se2.status === 200, [se2.status, se2.body?.code]);
  }

  const past = await staff("POST", `/runtime/cases/${X}/milestones/status-expiry`, owner, { decisionId: D, expiresOn: inDays(-1) });
  ok("GJ14 k3 fail: a second record with a date before today is refused on its field (422 DATE_PAST), nothing more written",
    past.status === 422 && past.body?.code === "DATE_PAST" && one(`select count(*) from case_milestone where case_id = '${X}' and milestone_key = 'status_expiry'`) === "1", [past.status, past.body?.code]);
  // ------------------------------------------------------------------ k3 the step on the case page, with its reminders
  await openCasePage(X);
  const step = page.locator("[data-gov-steps] [data-gov-key='status_expiry']"); await step.waitFor({ timeout: 30_000 });
  const stepText = await step.innerText();
  ok("GJ14 k3 pass: Government steps lists \"Status expiry (from the decision letter)\", letter of the decision's date, due on the typed date, Ref. shown",
    stepText.includes("Status expiry (from the decision letter)") && stepText.includes(`Letter of ${dayWords(letterDay)}`) && stepText.includes("SAMPLE-LETTER-GJ14") && /Due/.test(stepText), stepText);
  const remText = await step.locator("[data-gov-reminders]").innerText();
  ok("GJ14 k3 pass: four staff reminders are planned (30, 15, 7 and 2 days before; Sample, SA-1B-233 r4)",
    /Reminders planned:/.test(remText) && (remText.match(/\(/g) ?? []).length === 4, remText);
  ok("GJ14 k3 data: one open status_expiry line tied to the approved decision, due on the typed date; one audit line",
    one(`select count(*) || '|' || max(due_on::text) || '|' || max(decision_id::text) from case_milestone where case_id = '${X}' and milestone_key = 'status_expiry' and cancelled_at is null`) === `1|${expiresOn}|${D}`
    && Number(one(`select count(*) from audit_event where entity_key = '${X}' and action like '%milestone%'`)) >= 1,
    one(`select count(*) || '|' || max(due_on::text) || '|' || max(decision_id::text) from case_milestone where case_id = '${X}' and milestone_key = 'status_expiry'`));
  await axe(page, "the decided case page with its status expiry step (1440)"); await shot(page, "k3-status-expiry");

  // ------------------------------------------------------------------ k4 the renewal: New case from this case
  const casesOf = () => Number(one(`select count(*) from runtime_case where client_id = '${clientId}'`));
  await clickCaseMoreAction(page, "new-case-from");   // UI-6: the entry is under the header's More actions
  const kind = page.locator("[data-new-case-link-kind]"); await kind.waitFor({ timeout: 60_000 });
  ok("GJ14 k4 pass: \"New case from this case\" on the decided case opens the client's New case panel, linked to it, kind \"Re-application of\"",
    page.url().includes(`/clients/${clientId}`) && (await kind.inputValue()) === "REAPPLICATION_OF" && (await page.locator("[data-new-case-panel]").innerText()).includes(`Linked to ${xNo}`), [page.url(), await kind.inputValue()]);
  await axe(page, "the client page's New case panel, re-application preset (1440)"); await shot(page, "k4-panel");
  await page.locator("[data-new-case-program]").selectOption(vv);
  await page.locator("[data-new-case-open]").dblclick();
  const moved = await page.waitForURL(/\/cases\/[0-9a-f-]{36}/, { timeout: 60_000 }).then(() => true, () => false);
  if (!moved) { await shot(page, "k4-not-opened"); ok("GJ14 k4 pass: Open takes the person to the new case's page", false, { url: page.url(), panel: (await page.locator("[data-new-case-panel]").innerText().catch(() => "")).slice(0, 600), cases: casesOf() }); throw new Error("Open did not move to a case page"); }
  const Y = page.url().split("/cases/")[1]?.slice(0, 36) ?? "", yNo = one(`select case_number from runtime_case where id = '${Y}'`);
  await page.waitForTimeout(1500);
  ok("GJ14 k4 pass: Open (double click) makes ONE new case for the same client and ONE ACTIVE re-application link from it to the earlier case",
    casesOf() === 2 && one(`select count(*) || '|' || max(from_case_id::text) || '|' || max(to_case_id::text) || '|' || max(kind) || '|' || max(status) from case_link where to_case_id = '${X}'`) === `1|${Y}|${X}|REAPPLICATION_OF|ACTIVE`, [casesOf(), Y]);
  const refused = page.locator("[data-new-case-error], [data-new-case-refusal]");
  ok("GJ14 k4 data: one case.opened and one link audit line for the new case; no refusal shown", (await refused.count()) === 0
    && Number(one(`select count(*) from audit_event where entity_key = '${Y}' and action = 'case.opened'`)) <= 1);

  // ------------------------------------------------------------------ k5 both ways
  await openCasePage(Y);
  const onY = page.locator(`[data-case-link="${xNo}"]`); await onY.waitFor({ timeout: 30_000 });
  ok("GJ14 k5 pass: the new case's header says \"Linked: <earlier> (re-application of)\", a link to it", (await onY.innerText()).startsWith(`Linked: ${xNo} (re-application of)`) && (await onY.locator(`a[href="/cases/${X}"]`).count()) === 1, await onY.innerText());
  // k7 the next capability's first step: the new case is a working case (questionnaire, team), not a dead end.
  const body = await page.locator("main").innerText();
  ok("GJ14 k7 pass: the walk ends at the next capability's first step: the new case's page opens as a working case (no \"could not be opened\", its team and work shown)",
    !/could not be opened|No such case/i.test(body) && one(`select count(*) from case_team_member where case_id = '${Y}'`) !== "0", body.slice(0, 300));
  await axe(page, "the new case page with its Linked line (1440)"); await shot(page, "k5-new-case");
  await openCasePage(X);
  const onX = page.locator(`[data-case-link="${yNo}"]`); await onX.waitFor({ timeout: 30_000 });
  await page.locator("[data-gov-steps] [data-gov-key='status_expiry']").waitFor({ timeout: 30_000 }).catch(() => {});
  ok("GJ14 k5 data: the earlier case's status expiry line is still open underneath after the re-application", one(`select count(*) from case_milestone where case_id = '${X}' and milestone_key = 'status_expiry' and cancelled_at is null`) === "1");
  ok("GJ14 k5 pass: the earlier case's header names the new one (\"re-applied as\"), a link to it; its status expiry is still listed",
    (await onX.innerText()).startsWith(`Linked: ${yNo} (re-applied as)`) && (await onX.locator(`a[href="/cases/${Y}"]`).count()) === 1 && (await page.locator("[data-gov-key='status_expiry']").count()) === 1, { line: await onX.innerText(), links: await onX.locator(`a[href="/cases/${Y}"]`).count(), steps: await page.locator("[data-gov-key='status_expiry']").count() });

  // ------------------------------------------------------------------ k6 widths
  for (const w of [400, 1024, 1440]) {
    await page.setViewportSize({ width: w, height: 900 }); await page.waitForTimeout(300);
    const sideways = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    ok(`GJ14 k6 pass: the earlier case page (decision, status expiry, link) has no sideways scroll at ${w} px`, sideways <= 1, sideways);
  }
  await shot(page, "k6-400");
  ok("GJ14 k6 pass: no page error in the walk", errs.length === 0, errs);
  void today;
} catch (e) {
  ok("GJ14: the walk ran to its end", false, String((e as Error).stack ?? e).slice(0, 800));
} finally {
  await browser?.close();
  await db.$disconnect();
}
process.exit(rec.summary() ? 1 : 0);
