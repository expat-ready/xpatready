// RQ-07 part 2 (BACKLOG RQ-07-P2, R1.3; AG-7-53 r2, r4, r5, r6; AG-7-1 r9(b); P-492 (2)): the case page's links and
// "New case from this case", walked like a person at 1440 px on an isolated copy (never :4400). The Done when's browser
// lines, each a pass and a fail:
//   W1 "New case from this case" on an open case presets "related"; on a withdrawn case "re-application of" (AG-7-1 r9(b));
//      the panel opens on the client's page with the link shown, staff may change the kind; Open → the new case's page,
//      one new case and one ACTIVE link from it to the source.
//   W2 the badge shows on both cases, each naming the other's number and the kind, a link to the other case (pass); a user
//      who may open only the new case sees the source's number as plain text, no link, no End control and no "New case
//      from this case" (they hold agent/case:create but not agent/case:edit) (fail of the access check).
//   W3 End link (confirm in place) → the link is under "Earlier links" with its date and the badge no longer shows it;
//      Keep it changes nothing (fail).
//   W4 axe-core clean on the case page at 1440 px (WCAG 2.2 A/AA), the badge, the earlier links and the confirm; no page error.
//   presetKind's rule read as a pure function: a decided filing presets "re-application of" too (the walk proves the
//      withdrawn and the open case; deciding a filing needs a submitted one, which this Sample copy has not).
// The same stand-in role as the API check (BILLING_FINANCE on this copy only, put back at the end). Sample rows only; US$0,
// no model call; live AI off. Run from prototype/ (HEADED=1 opens a visible browser):
//   zsh studio/tools/isolated.sh rt_rq07b 4741 start PLATFORM_IDENTITY=local PROSPECT_WON_POLL_MS=500 && tsx studio/tests/check_case_rq07b_links_page_browser.ts 4741 xr_studio_rt_rq07b
import "reflect-metadata";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium, type Browser, type Page } from "playwright";
import { seedSampleFirmsFrontOffice } from "../api/src/front-office/firm-seed.ts";
import { seedSampleFirms } from "../api/src/platform/seed-sample-firms.ts";
import { client, recorder } from "./runtime/api.ts";
import { presetKind } from "../web/src/runtime/case-links-rule.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");
const { clickCaseMoreAction, caseMoreItems } = createRequire(import.meta.url)("./lib/case-more.cjs") as { clickCaseMoreAction: (p: import("playwright").Page, key: string) => Promise<void>; caseMoreItems: (p: import("playwright").Page) => Promise<string[]> };

const [PORT, DBNAME] = [Number(process.argv[2] ?? 4741), process.argv[3] ?? "xr_studio_rt_rq07b"];
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`, STUDIO = join(import.meta.dirname, "..");
const SHOTS = join(STUDIO, "..", "..", "product", "screens", "RQ-07-P2", "screenshots"); mkdirSync(SHOTS, { recursive: true });
const POLL = Number(process.env.PROSPECT_WON_POLL_MS) || 500;
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => rawSql(q).split("\n")[0].trim();
const run = Date.now().toString(36);
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });
type Ans = { status: number; body: any; text: string };   // eslint-disable-line @typescript-eslint/no-explicit-any -- API answers are read loosely, as in the other checks
const api = async (t: string | null, method: string, path: string, body?: unknown, actor?: string): Promise<Ans> => {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { "content-type": "application/json", connection: "close", ...(t ? { authorization: `Bearer ${t}` } : {}), ...(actor ? { "x-actor": actor } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await r.text(); let j: unknown = null; try { j = JSON.parse(text); } catch { /* not JSON */ }
  return { status: r.status, body: j, text };
};

// ------------------------------------------------------------------------------------------------ presetKind (pure)
const view = (status: string, withdrawnAt: string | null, latest: unknown[]) => ({ case: { status, withdrawnAt }, filings: latest.map((l) => ({ latest: l })) }) as never;
ok("RQ-07-P2 preset pass: a case whose filing is decided presets \"re-application of\" (AG-7-1 r9(b)); so do a closed and a withdrawn case",
  presetKind(view("OPEN", null, [null, { outcome: "APPROVED" }])) === "REAPPLICATION_OF" && presetKind(view("CLOSED", null, [])) === "REAPPLICATION_OF" && presetKind(view("CLOSED", "2026-12-01T00:00:00Z", [null])) === "REAPPLICATION_OF");
ok("RQ-07-P2 preset fail: an open case with no decision presets \"related\" (P-492 (2)); so does a case not read yet",
  presetKind(view("OPEN", null, [null, null])) === "RELATED" && presetKind(undefined) === "RELATED");

// ------------------------------------------------------------------------------------------------ setup (Sample)
await seedSampleFirms(db);
const fo = await seedSampleFirmsFrontOffice(db);
const A = sql(`select id from platform_firm where key = 'sample-firm'`);
const vv = () => sql(`select c.id from combination c where c.combination_key = 'vv.single' and exists (select 1 from config_release r where r.combination_id = c.id)`);
if (!vv()) await api(null, "POST", "/demo/load", { sample: "configured" }, "user-A");
const VV = vv();
const service = sql(`select id from fo_service where firm_id = '${A}' and combination_id = '${VV}'`)
  || sql(`insert into fo_service (firm_id, label, combination_id, sort_order, created_by) values ('${A}', 'Sample service', '${VV}', 900, 'seed:rq07b') returning id`);
ok("RQ-07-P2 setup: the Sample firm, its front office, a released Visitor visa and a service on it are on the copy", !!A && fo.failed.length === 0 && !!VV && !!service, fo.failed);
const R = sql(`select id from platform_staff where actor_id = 'user-R'`);
const signIn = async (firmKey: string, actorId: string): Promise<string> => {
  const r = await api(null, "POST", "/platform/session/local", { firmKey, actorId, secondStep: true });
  if (r.body?.token) return r.body.token as string;
  console.error(`STOP  local sign-in refused for ${actorId} (start the copy with PLATFORM_IDENTITY=local): ${r.text.slice(0, 300)}`);
  if (typeof putBack === "function") putBack();   // the stand-in role's keys, as they were
  process.exit(2);
};
const ROLE = "BILLING_FINANCE";
const roleKeys = () => sql(`select string_agg(permission_key, ',' order by permission_key) from platform_role_permission where role = '${ROLE}'`);
const keysBefore = roleKeys();
const putBack = () => sql(`delete from platform_role_permission where role = '${ROLE}'; insert into platform_role_permission (role, permission_key) select '${ROLE}', unnest(string_to_array('${keysBefore}', ','))`);
sql(`delete from platform_role_permission where role = '${ROLE}' and permission_key = 'agent/case:view.all';
  insert into platform_role_permission (role, permission_key) values ('${ROLE}', 'agent/case:view.own'), ('${ROLE}', 'agent/case:create') on conflict do nothing`);
const limitedStaff = await db.platformStaff.create({ data: { firmId: A, actorId: `rq07bw-limited-${run}`, email: `rq07bw-limited-${run}@sample.invalid`, displayName: "Sample limited" } });
await db.platformRoleGrant.create({ data: { firmId: A, staffId: limitedStaff.id, role: ROLE as never, grantedBy: "seed:rq07b" } });
const TA = await signIn("sample-firm", "user-R"), TL = await signIn("sample-firm", limitedStaff.actorId!);
const email = `rq07bw.${run}@example.org`;
const person = sql(`insert into fo_person (id, firm_id, given_names, family_name, email, created_by, updated_at) values (gen_random_uuid(), '${A}', 'Rhea', 'Sample', '${email}', 'seed:rq07b', now()) returning id`);
const lead = sql(`insert into fo_lead (id, firm_id, person_id, door, source, owner_staff_id, interested_in_service_id, created_by, updated_at) values (gen_random_uuid(), '${A}', '${person}', 'MANUAL', 'Phone call', '${R}', '${service}', 'seed:rq07b', now()) returning id`);
const prospectId = (await api(TA, "POST", `/front-office/leads/${lead}/engage`)).body?.id as string;
await api(TA, "POST", "/front-office/conflict-checks", { prospectId, requestId: randomUUID(), result: "NO_CONFLICT" });
await api(TA, "POST", `/front-office/prospects/${prospectId}/convert`, {});
let clientId = "";
for (const until = Date.now() + 40 * POLL; !clientId && Date.now() < until;) { clientId = sql(`select id from case_client where prospect_id = '${prospectId}'`); if (!clientId) await new Promise((r) => setTimeout(r, 100)); }
const first = await api(TA, "POST", `/runtime/clients/${clientId}/open-case`, { clientActor: "user-P" });
const X = String(first.body?.id ?? ""), xNo = String(first.body?.case_number ?? "");
ok("RQ-07-P2 setup: a won Sample client and its first case (the source)", !!clientId && first.status === 201 && !!X, [first.status, first.text.slice(0, 200)]);
const casesOf = () => Number(sql(`select count(*) from runtime_case where client_id = '${clientId}'`));
const linksOf = (id: string) => Number(sql(`select count(*) from case_link where from_case_id = '${id}' or to_case_id = '${id}'`));

const browser: Browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1", slowMo: process.env.HEADED === "1" ? 200 : 0 }));
const errs: string[] = [];
const tab = async (token: string) => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "light", reducedMotion: "reduce" });
  await ctx.addInitScript((x) => { sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: x.token, expiresAt: Date.now() + 3_600_000 })); localStorage.setItem("xr-actor", "user-O"); }, { token });
  const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(e.message)); return p;
};
const shot = (p: Page, name: string) => p.screenshot({ path: join(SHOTS, `rq07b-${name}.png`), fullPage: true });
const axe = async (p: Page, what: string) => { const v = (await new AxeBuilder({ page: p }).include("main").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations; ok(`RQ-07-P2 W4 axe: ${what}: no WCAG 2.2 A/AA violation`, v.length === 0, v.map((x) => `${x.id}: ${x.nodes[0]?.target}`)); };
const openCase = async (p: Page, id: string) => { await p.goto(`${BASE}/cases/${id}`); await p.locator("[data-case-title]").waitFor({ timeout: 60_000 }); };
const fromButton = (p: Page) => ({ click: () => clickCaseMoreAction(p, "new-case-from") });   // UI-6: under the header's More actions

try {
  const page = await tab(TA);
  // W1: an open case presets "related".
  await openCase(page, X);
  await fromButton(page).click();
  await page.locator("[data-new-case-link-kind]").waitFor({ timeout: 60_000 });
  ok("RQ-07-P2 W1 fail (preset): on an open case \"New case from this case\" opens the client's New case panel, linked to the case, kind \"Related\"",
    page.url().includes(`/clients/${clientId}`) && (await page.locator("[data-new-case-link-kind]").inputValue()) === "RELATED" && (await page.locator("[data-new-case-panel]").innerText()).includes(`Linked to ${xNo}`), page.url());
  await page.locator("[data-new-case-cancel]").click();
  ok("RQ-07-P2 W1 pass: Cancel closes the panel and nothing is opened", (await page.locator("[data-new-case-panel]").count()) === 0 && casesOf() === 1 && linksOf(X) === 0);
  // Break F1: a hand-made address naming another number shows the server's number for the case the link goes to.
  await page.goto(`${BASE}/clients/${clientId}?newCaseFrom=${X}&kind=RELATED&fromNumber=C-9999-99999`);
  const kindLabel = page.locator(`label:has-text("Linked to ${xNo}")`); await kindLabel.waitFor({ timeout: 60_000 });
  ok("RQ-07-P2 W1 fail (break F1): an address with a made-up number still names the earlier case by its own number (read from the server), and the preset leaves the address",
    (await page.locator("[data-new-case-panel]").innerText()).includes(`Linked to ${xNo}`) && !(await page.locator("[data-new-case-panel]").innerText()).includes("C-9999-99999") && !page.url().includes("newCaseFrom"), page.url());
  await page.locator("[data-new-case-cancel]").click();
  // The source withdrawn → "re-application of".
  const wd = await api(TA, "POST", `/runtime/cases/${X}/withdraw`, { reason: "Client withdrew (Sample)", withdrawnOn: "2026-12-01" });
  ok("RQ-07-P2 setup: the source case is withdrawn (Sample)", wd.status < 300, [wd.status, wd.text.slice(0, 200)]);
  await openCase(page, X);
  await page.locator("[data-case-end-line]").waitFor({ timeout: 30_000 });
  await fromButton(page).click();
  await page.locator("[data-new-case-link-kind]").waitFor({ timeout: 60_000 });
  ok("RQ-07-P2 W1 pass (preset): on a withdrawn case the kind is preset \"Re-application of\"", (await page.locator("[data-new-case-link-kind]").inputValue()) === "REAPPLICATION_OF");
  await axe(page, "the client page's New case panel with its link (1440)"); await shot(page, "panel-linked-1440");
  await page.locator("[data-new-case-program]").selectOption(VV);
  await page.locator("[data-new-case-open]").click();
  await page.waitForURL(/\/cases\/[0-9a-f-]{36}/, { timeout: 60_000 });
  const Y = page.url().split("/cases/")[1]?.slice(0, 36) ?? "", yNo = sql(`select case_number from runtime_case where id = '${Y}'`);
  ok("RQ-07-P2 W1 pass: Open makes one new case for the same client and one ACTIVE re-application link from it to the source; the page moves to it",
    casesOf() === 2 && sql(`select from_case_id || '|' || to_case_id || '|' || kind || '|' || status from case_link where from_case_id = '${Y}'`) === `${Y}|${X}|REAPPLICATION_OF|ACTIVE`, [casesOf(), Y]);
  // Review r1 I-2: Back from the new case returns to the client page with no panel open (the preset left the address).
  await page.goBack();
  await page.locator("[data-client-page]").waitFor({ timeout: 60_000 });
  await page.locator("[data-new-case]").waitFor({ timeout: 30_000 });
  ok("RQ-07-P2 W1 fail (review r1 I-2): Back after Open shows the client page with no New case panel and no preset in the address; no second case",
    (await page.locator("[data-new-case-panel]").count()) === 0 && !page.url().includes("newCaseFrom") && casesOf() === 2 && linksOf(X) === 1, page.url());
  // W2: the badge both ways.
  await openCase(page, Y);
  const onY = page.locator(`[data-case-link="${xNo}"]`); await onY.waitFor({ timeout: 30_000 });
  ok("RQ-07-P2 W2 pass: the new case's header says \"Linked: <source> (re-application of)\", the number a link to the source",
    (await onY.innerText()).startsWith(`Linked: ${xNo} (re-application of)`) && (await onY.locator(`a[href="/cases/${X}"]`).count()) === 1);
  await axe(page, "the case page with its Linked line (1440)"); await shot(page, "badge-new-case");
  await openCase(page, X);
  const onX = page.locator(`[data-case-link="${yNo}"]`); await onX.waitFor({ timeout: 30_000 });
  ok("RQ-07-P2 W2 pass: the source's header names the new case the other way (\"re-applied as\"), a link to it",
    (await onX.innerText()).startsWith(`Linked: ${yNo} (re-applied as)`) && (await onX.locator(`a[href="/cases/${Y}"]`).count()) === 1);
  await shot(page, "badge-source");
  // The limited user: on the new case's team only, agent/case:create without agent/case:edit.
  sql(`select set_config('app.firm_id', '${A}', false); insert into case_team_member (id, firm_id, workspace_id, case_id, user_id, role, assigned_by) select gen_random_uuid(), '${A}', workspace_id, id, '${limitedStaff.id}', 'OFFICER', 'rq07b' from runtime_case where id = '${Y}'`);
  const lim = await tab(TL);
  await openCase(lim, Y);
  const limLine = lim.locator(`[data-case-link="${xNo}"]`); await limLine.waitFor({ timeout: 30_000 });
  await lim.waitForTimeout(500);   // let /platform/me answer before reading the controls it decides
  // UI-6 moved "New case from this case" into More actions, whose entries exist only while it is open: read them open.
  const limMore = await caseMoreItems(lim);
  ok("RQ-07-P2 W2 fail (access): a user who may open only the new case sees the source's number as plain text, with no link, no End control and no \"New case from this case\"",
    (await limLine.locator(`[data-case-link-number-only="${xNo}"]`).count()) === 1 && (await limLine.locator("a").count()) === 0
    && (await lim.locator("[data-case-link-end]").count()) === 0 && !limMore.includes("new-case-from") && !(await limLine.innerText()).includes("Rhea"), { limMore });
  await axe(lim, "the case page for a user who may not open the other case (1440)"); await shot(lim, "badge-number-only");
  await lim.context().close();
  // W3: End link, with Keep it first.
  await openCase(page, Y);
  await page.waitForTimeout(500);
  const fullMore = await caseMoreItems(page);
  ok("RQ-07-P2 W2 pass (control for the access line): on the same case, a user with case create and edit is offered \"New case from this case\" under More actions", fullMore.includes("new-case-from"), { fullMore });
  await page.locator(`[data-case-link="${xNo}"] [data-case-link-end]`).click();
  await page.locator("[data-case-link-end-no]").waitFor({ timeout: 10_000 });
  await axe(page, "the End link confirm (1440)"); await shot(page, "end-confirm");
  await page.locator("[data-case-link-end-no]").click();
  const backOnEnd = await page.evaluate(() => document.activeElement?.hasAttribute("data-case-link-end") ?? false);
  ok("RQ-07-P2 W3 fail: Keep it leaves the link ACTIVE and the badge as it was, the focus back on End link (review r1 N-3)", backOnEnd && sql(`select status from case_link where from_case_id = '${Y}'`) === "ACTIVE" && (await page.locator(`[data-case-link="${xNo}"]`).count()) === 1);
  await page.locator(`[data-case-link="${xNo}"] [data-case-link-end]`).click();
  await page.locator("[data-case-link-end-yes]").click();
  const earlier = page.locator("[data-case-links-earlier]"); await earlier.waitFor({ timeout: 30_000 });
  const onBox = await page.evaluate(() => document.activeElement?.hasAttribute("data-case-links") ?? false);
  ok("RQ-07-P2 W3 pass (review r1 N-3): after End it the focus is on the linked cases, never on the page body", onBox);
  await earlier.locator("summary").click();
  const endedLine = page.locator(`[data-case-link-ended="${xNo}"]`); await endedLine.waitFor({ timeout: 10_000 });
  const today = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  ok("RQ-07-P2 W3 pass: End it ends the link: the badge no longer shows it and \"Earlier links\" lists it with its end date in words",
    sql(`select status from case_link where from_case_id = '${Y}'`) === "ENDED" && (await page.locator(`[data-case-link="${xNo}"]`).count()) === 0
    && (await endedLine.innerText()).includes(`ended ${today}`) && !/\d{4}-\d{2}-\d{2}/.test(await endedLine.innerText()), await endedLine.innerText());
  await axe(page, "the case page with Earlier links open (1440)"); await shot(page, "earlier-links");
  ok("RQ-07-P2 W4 pass: no page error in the walk", errs.length === 0, errs);
} finally {
  await browser.close();
  putBack();
  ok("RQ-07-P2 teardown: the stand-in role's keys are put back as they were", roleKeys() === keysBefore);
  await db.$disconnect();
}
process.exit(summary() ? 1 : 0);
