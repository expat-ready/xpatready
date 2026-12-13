// RQ-03 (BACKLOG RQ-03; design/rq-rows-shape-2026-11-24.md §3 "RQ-03"; AG-7-78 r3, AG-7-1 r1(b), r10): a staff member
// opens a second case for a client the firm already has, from the client page (POST /api/runtime/clients/:id/cases,
// agent/case:create; GET .../new-case for what it offers). On an isolated copy (its own database and port, never :4400),
// the database read underneath. Each line has a pass and a fail:
//   A1 a won client whose "Open a case?" offer is still open → 409 OFFER_OPEN, nothing opened; once its first case is
//      opened from the offer, New case opens a second one (201), with `case.opened` (prospect_id null), one audit line
//      naming the conflict check it relied on, and the opening's own case number.
//   A2 the conflict check is kept (FO-13c gate.ts clearanceOfParty): a client whose party has no check → 409
//      CONFLICT_CHECK_REQUIRED and no case row; a changed email since the check → 409 CONFLICT_CHECK_STALE. Mutation: drop
//      the clearance call in open-for-client.ts and the REQUIRED line fails.
//   A3 another firm's client → 404 on both routes, no case row.
//   A4 the plan limit holds (PLAN_LIMIT_REACHED, nothing written); A5 a double click with one key makes one case (also two
//      at once); A6 the body's rules (an unknown field 400, a typed principal who is not the client 422, a contact for a
//      person 422, no staff session 401).
//   B1 the browser at 1440: New case on the client page, keyboard only (Tab, Enter, arrow keys), an empty Open refused on
//      the panel with nothing sent, then the case opens and the page moves to it; axe clean at 375, 1024 and 1440.
//   P1 a production configuration (the same copy restarted, as check_qa621_persona_door_production.ts): the new routes
//      ask for a staff session (401) and write nothing; the door passes `staff:<id>` to createCase, the production
//      guard's one way through (a sweep of runtime.ts). A real staff sign-in in production needs Cognito, which no copy
//      has: the signed-in opening itself is A1 on the local copy.
// It restarts its copy in production last (P1), so it runs on its own copy (the copy's name is its database's, less xr_studio_).
// Sample rows only; US$0, no model call; live AI off. Run from prototype/ (HEADED=1 opens a visible browser):
//   zsh studio/tools/isolated.sh rt_rq03 4693 start PLATFORM_IDENTITY=local PROSPECT_WON_POLL_MS=500 && tsx studio/tests/check_case_rq03_second_case.ts 4693 xr_studio_rt_rq03
import "reflect-metadata";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { execFileSync } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { mkdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium, type Browser, type Page } from "playwright";
import { seedSampleFirmsFrontOffice } from "../api/src/front-office/firm-seed.ts";
import { seedSampleFirms } from "../api/src/platform/seed-sample-firms.ts";
import { client, recorder } from "./runtime/api.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const [PORT, DBNAME] = [Number(process.argv[2] ?? 4693), process.argv[3] ?? "xr_studio_rt_rq03"];
const NAME = DBNAME.replace(/^xr_studio_/, "");   // isolated.sh names the copy's database xr_studio_<name>
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`, STUDIO = join(import.meta.dirname, "..");
const SHOTS = join(STUDIO, "..", "..", "product", "screens", "RQ-03", "screenshots"); mkdirSync(SHOTS, { recursive: true });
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

// ------------------------------------------------------------------------------------------------ setup (Sample)
await seedSampleFirms(db);
const fo = await seedSampleFirmsFrontOffice(db);
const A = sql(`select id from platform_firm where key = 'sample-firm'`);
const vv = () => sql(`select c.id from combination c where c.combination_key = 'vv.single' and exists (select 1 from config_release r where r.combination_id = c.id)`);
if (!vv()) await api(null, "POST", "/demo/load", { sample: "configured" }, "user-A");
const VV = vv();
const service = sql(`select id from fo_service where firm_id = '${A}' and combination_id = '${VV}'`)
  || sql(`insert into fo_service (firm_id, label, combination_id, sort_order, created_by) values ('${A}', 'Sample service', '${VV}', 900, 'seed:rq03') returning id`);
ok("RQ-03 setup: the Sample firm, its front office, a released Visitor visa and a service on it are on the copy", !!A && fo.failed.length === 0 && !!VV && !!service, fo.failed);
const R = sql(`select id from platform_staff where actor_id = 'user-R'`);
const signIn = async (firmKey: string, actorId: string): Promise<string> => {
  const r = await api(null, "POST", "/platform/session/local", { firmKey, actorId, secondStep: true });
  if (r.body?.token) return r.body.token as string;
  console.error(`STOP  local sign-in refused for ${actorId} (start the copy with PLATFORM_IDENTITY=local): ${r.text.slice(0, 300)}`); process.exit(2);
};
const TA = await signIn("sample-firm", "user-R");
const TB = await signIn("sample-solo", "user-S");
let n = 0;
/** A won client of firm A: a Sample lead on the Visitor visa service, engaged, conflict-checked and converted; its client
 *  appears by itself (the app's poll). */
const wonClient = async (given: string) => {
  const email = `rq03.${++n}.${run}@example.org`;
  const p = sql(`insert into fo_person (id, firm_id, given_names, family_name, email, created_by, updated_at) values (gen_random_uuid(), '${A}', '${given}', 'Sample', '${email}', 'seed:rq03', now()) returning id`);
  const lead = sql(`insert into fo_lead (id, firm_id, person_id, door, source, owner_staff_id, interested_in_service_id, created_by, updated_at) values (gen_random_uuid(), '${A}', '${p}', 'MANUAL', 'Phone call', '${R}', '${service}', 'seed:rq03', now()) returning id`);
  const prospectId = (await api(TA, "POST", `/front-office/leads/${lead}/engage`)).body?.id as string;
  const cc = await api(TA, "POST", "/front-office/conflict-checks", { prospectId, requestId: randomUUID(), result: "NO_CONFLICT" });
  const cv = await api(TA, "POST", `/front-office/prospects/${prospectId}/convert`, {});
  if (cc.status !== 201 || cv.status !== 200) throw new Error(`win ${given}: ${cc.status} ${cv.status} ${cv.text.slice(0, 200)}`);
  const until = Date.now() + 40 * POLL;
  for (;;) {
    const c = sql(`select id from case_client where prospect_id = '${prospectId}'`);
    if (c) return { id: c, person: p, email, prospectId };
    if (Date.now() > until) throw new Error(`no client for ${given}`);
    await new Promise((res) => setTimeout(res, 100));
  }
};
const casesOf = (clientId: string) => Number(sql(`select count(*) from runtime_case where client_id = '${clientId}'`));
const allCases = () => Number(sql(`select count(*) from runtime_case`));
const body = (extra: Record<string, unknown> = {}) => ({ combinationId: VV, clientActor: "user-P", idempotencyKey: randomUUID(), ...extra });
const newCase = (t: string | null, clientId: string, b: unknown) => api(t, "POST", `/runtime/clients/${clientId}/cases`, b);

// ------------------------------------------------------------------------------------------------ A: the API
const first = await wonClient("Rhea");
const c0 = allCases();
const early = await newCase(TA, first.id, body());
ok("RQ-03 A1 fail: while the won client's \"Open a case?\" offer is open, New case is refused 409 OFFER_OPEN (pointing to open-case) and opens nothing",
  early.status === 409 && early.body?.code === "OFFER_OPEN" && String(early.body?.openCase ?? "").endsWith(`/clients/${first.id}/open-case`) && allCases() === c0, [early.status, early.body]);
const fromOffer = await api(TA, "POST", `/runtime/clients/${first.id}/open-case`, { clientActor: "user-P" });
ok("RQ-03 setup: the first case opens from the offer (FO-8), as before", fromOffer.status === 201 && casesOf(first.id) === 1, [fromOffer.status, fromOffer.text.slice(0, 200)]);
const opts = await api(TA, "GET", `/runtime/clients/${first.id}/new-case`);
ok("RQ-03 A1 pass: GET new-case offers the startable programs (the Visitor visa among them, no Corporate one) and pre-fills the client's own name as principal",
  opts.status === 200 && opts.body?.programs?.some((x: { id: string }) => x.id === VV) && opts.body?.principalName === "Rhea Sample" && opts.body?.contacts === null
  && !opts.body.programs.some((x: { id: string }) => sql(`select case_client_kind_of('${x.id}')`) === "COMPANY"), opts.text.slice(0, 300));
const K = randomUUID();
const second = await newCase(TA, first.id, body({ idempotencyKey: K }));
const secondId = String(second.body?.id ?? "");
const ev = sql(`select payload::text from module_event where type = 'case.opened' and subject_id = '${secondId}'`);
const line = sql(`select detail::text from audit_event where action = 'case.opened' and case_id = '${secondId}'`);
const checkId = sql(`select k.id from fo_conflict_check k where k.person_id = '${first.person}' order by checked_at desc limit 1`);
ok("RQ-03 A1 pass: New case opens the client's second case (201): the same client, a new case number, the principal is the client, opened by the signed-in staff member",
  second.status === 201 && casesOf(first.id) === 2 && sql(`select client_id from runtime_case where id = '${secondId}'`) === first.id && /^C-\d{4}-\d{5}$/.test(String(second.body?.case_number ?? ""))
  && sql(`select s.label from case_participant p join answer_subject s on s.id = p.subject_id where p.case_id = '${secondId}' and p.role = 'principal'`) === "Rhea Sample"
  && sql(`select count(*) from audit_event where entity = 'case' and entity_key = '${secondId}' and action = 'opened' and actor = 'staff:${R}'`) === "1", [second.status, second.text.slice(0, 300)]);
ok("RQ-03 A1 pass: case.opened is written in the opening's transaction with prospect_id null, and one audit line names the conflict check relied on",
  !!ev && JSON.parse(ev).prospect_id === null && JSON.parse(ev).client_id === first.id && JSON.parse(ev).client_type === "INDIVIDUAL" && !!line && JSON.parse(line).conflictCheckId === checkId, { ev, line, checkId });

// A5: a double click with one key makes one case; two at once with one new key make one.
const again = await newCase(TA, first.id, body({ idempotencyKey: K }));
ok("RQ-03 A5 pass: the same request sent again with its key answers the same case (created false), no third case", again.status < 300 && again.body?.id === secondId && again.body?.created === false && casesOf(first.id) === 2, [again.status, again.body?.id, again.body?.created]);
const K2 = randomUUID(), b2 = body({ idempotencyKey: K2 });
const twin = await Promise.all([newCase(TA, first.id, b2), newCase(TA, first.id, b2)]);
ok("RQ-03 A5 pass: two clicks at once with one key make one case (both answer it)", twin.every((r) => r.status < 300) && twin[0].body?.id === twin[1].body?.id && casesOf(first.id) === 3, twin.map((r) => [r.status, r.body?.id, r.body?.code]));
const reused = await newCase(TA, first.id, { ...b2, reference: "Another request" });
ok("RQ-03 A5 fail: the key reused for a different request is refused 409, nothing opened", reused.status === 409 && casesOf(first.id) === 3, [reused.status, reused.body?.detail]);

// A2: the conflict check is kept.
const local = await api(null, "POST", "/runtime/cases", { combinationId: VV, clientActor: "user-P", principal: { displayName: `Una Checked ${run}` }, idempotencyKey: randomUUID() }, "user-O");
const unchecked = String(sql(`select client_id from runtime_case where id = '${local.body?.id}'`));
const linked = () => sql(`select fo_person_id from case_client where id = '${unchecked}'`);
for (let i = 0; i < 100 && !linked(); i++) await new Promise((res) => setTimeout(res, 100));
const u0 = allCases();
const noCheck = await newCase(TA, unchecked, body());
ok("RQ-03 A2 fail: a client whose party has no conflict check → 409 CONFLICT_CHECK_REQUIRED and no case row (Mutation: drop the clearance call)",
  local.status === 201 && !!linked() && noCheck.status === 409 && noCheck.body?.code === "CONFLICT_CHECK_REQUIRED" && allCases() === u0 && casesOf(unchecked) === 1, [local.status, linked(), noCheck.status, noCheck.body?.code]);
sql(`update fo_person set email = 'changed.${run}@example.org' where id = '${first.person}'`);
const stale = await newCase(TA, first.id, body());
ok("RQ-03 A2 fail: the client's email changed after the check → 409 CONFLICT_CHECK_STALE, nothing opened (a new check is needed)", stale.status === 409 && stale.body?.code === "CONFLICT_CHECK_STALE" && casesOf(first.id) === 3, [stale.status, stale.body?.code]);
sql(`update fo_person set email = '${first.email}' where id = '${first.person}'`);
const back = await newCase(TA, first.id, body());
ok("RQ-03 A2 pass: with the email as checked, the latest clearing check suffices again (201)", back.status === 201 && casesOf(first.id) === 4, [back.status, back.body?.code]);

// A7 (review r1 I1): an undone Convert closes this door too, as it closes the offer's.
const undone = await wonClient("Uma");
const undo = await api(TA, "POST", `/front-office/prospects/${undone.prospectId}/undo-convert`, { reason: "Converted by mistake (Sample)" });
const wd0 = allCases();
const withdrawn = await newCase(TA, undone.id, body());
ok("RQ-03 A7 fail (review r1 I1): a client whose Convert was undone (offer WITHDRAWN) → 409 OFFER_WITHDRAWN in the offer door's words, no case row",
  undo.status === 200 && withdrawn.status === 409 && withdrawn.body?.code === "OFFER_WITHDRAWN" && /Convert to client was undone/.test(String(withdrawn.body?.detail)) && allCases() === wd0 && casesOf(undone.id) === 0, [undo.status, undo.text.slice(0, 200), withdrawn.status, withdrawn.body?.code]);

// Break m1: a retry whose key already opened a case answers that case, even after the client's email changed.
sql(`update fo_person set email = 'changed2.${run}@example.org' where id = '${first.person}'`);
const retried = await newCase(TA, first.id, body({ idempotencyKey: K }));
sql(`update fo_person set email = '${first.email}' where id = '${first.person}'`);
ok("RQ-03 A5 pass (break m1): a retry with the key of an opened case answers that case (created false), never \"a new check is needed\"", retried.status < 300 && retried.body?.id === secondId && retried.body?.created === false && casesOf(first.id) === 4, [retried.status, retried.body?.code]);

// Break M2: a person client and a Corporate program, refused by this door itself.
const corp = sql(`select c.id from combination c where case_client_kind_of(c.id) = 'COMPANY' and c.retired_at is null and exists (select 1 from config_release r where r.combination_id = c.id) limit 1`);
if (corp) {
  const k0 = allCases();
  const kind = await newCase(TA, first.id, body({ combinationId: corp }));
  ok("RQ-03 A6 fail (break M2): a person client on a Corporate program → 409 CLIENT_KIND_MISMATCH, nothing opened", kind.status === 409 && kind.body?.code === "CLIENT_KIND_MISMATCH" && allCases() === k0, [kind.status, kind.body?.code]);
} else ok("RQ-03 A6 (break M2): no released Corporate program on this copy, so the person-on-Corporate refusal is proved by reading the door (the line names it)", /!company && corporate\)[\s\S]{0,200}CLIENT_KIND_MISMATCH/.test(readFileSync(join(STUDIO, "api", "src", "case-clients", "open-for-client.ts"), "utf8")));

// Break M3: a potential conflict found after the win needs a new engagement's consent (refused until the tech lead rules).
const pot = await wonClient("Pia");
await api(TA, "POST", `/runtime/clients/${pot.id}/open-case`, { clientActor: "user-P" });
const potCheck = await api(TA, "POST", "/front-office/conflict-checks", { prospectId: pot.prospectId, requestId: randomUUID(), result: "POTENTIAL_CONFLICT", disclosureText: "Sample disclosure: the firm acts for a related party." });
const pc0 = casesOf(pot.id);
const potential = await newCase(TA, pot.id, body());
ok("RQ-03 A2 fail (break M3): the client's latest check found a potential conflict → 409 CONFLICT_CONSENT_NEEDED, no case (Unconfirmed: no counsel; a question for the tech lead)",
  potCheck.status === 201 && potential.status === 409 && potential.body?.code === "CONFLICT_CONSENT_NEEDED" && casesOf(pot.id) === pc0, [potCheck.status, potCheck.text.slice(0, 160), potential.status, potential.body?.code]);

// A3: another firm's client.
const b0 = allCases();
const other = await newCase(TB, first.id, body());
const otherOpts = await api(TB, "GET", `/runtime/clients/${first.id}/new-case`);
ok("RQ-03 A3 fail: another firm's staff → 404 on New case and on its options, no case row, nothing of the client in the answer",
  other.status === 404 && otherOpts.status === 404 && allCases() === b0 && !other.text.includes("Rhea") && !otherOpts.text.includes("Rhea"), [other.status, otherOpts.status]);
const madeUp = await newCase(TA, randomUUID(), body());
ok("RQ-03 A3 fail: an id that is no client → 404, the same answer", madeUp.status === 404 && allCases() === b0, madeUp.status);

// A4: the plan limit holds.
const planCode = sql(`select plan_code from platform_entitlement_limit('sample-firm', 'ACTIVE_INDIVIDUAL_CASES', now(), now())`);
const planId = sql(`select id from platform_plan where code = '${planCode}'`);
const was = sql(`select coalesce(limit_value::text, 'null') from platform_plan_limit where plan_id = '${planId}' and metric = 'ACTIVE_INDIVIDUAL_CASES'`);
try {
  sql(`update platform_plan_limit set limit_value = 0 where plan_id = '${planId}' and metric = 'ACTIVE_INDIVIDUAL_CASES'`);
  const p0 = allCases(), n0 = sql(`select count(*) from module_event where type = 'case.opened'`);
  const limited = await newCase(TA, first.id, body());
  ok("RQ-03 A4 fail: at the plan's limit New case is refused 409 PLAN_LIMIT_REACHED, with no case, no case.opened and no audit line written",
    !!planId && was !== "" && limited.status === 409 && limited.body?.code === "PLAN_LIMIT_REACHED" && allCases() === p0 && sql(`select count(*) from module_event where type = 'case.opened'`) === n0, [planCode, was, limited.status, limited.body?.code]);
} finally { sql(`update platform_plan_limit set limit_value = ${was || "null"} where plan_id = '${planId}' and metric = 'ACTIVE_INDIVIDUAL_CASES'`); }

// A6: the body's rules.
const unknown = await newCase(TA, first.id, body({ clientId: first.id }));
const notClient = await newCase(TA, first.id, body({ principal: { displayName: "Someone Else" } }));
const contactHere = await newCase(TA, first.id, body({ principalContactId: randomUUID() }));
ok("RQ-03 A6 fail: a field the body does not take is refused 400 by name; a typed principal who is not the client 422 PRINCIPAL_NOT_CLIENT; a contact for a person 422; nothing opened",
  unknown.status === 400 && /clientId/.test(unknown.text) && notClient.status === 422 && notClient.body?.code === "PRINCIPAL_NOT_CLIENT" && contactHere.status === 422 && contactHere.body?.code === "PRINCIPAL_CONTACT_NOT_HERE" && casesOf(first.id) === 4,
  [unknown.status, notClient.status, notClient.body?.code, contactHere.status]);
const noKey = await api(null, "POST", `/runtime/clients/${first.id}/cases`, body(), "user-O");
ok("RQ-03 A6 fail: the simulated person alone is not a staff session (401), nothing opened", noKey.status === 401 && casesOf(first.id) === 4, noKey.status);

// ------------------------------------------------------------------------------------------------ B: the browser
const browser: Browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1", slowMo: process.env.HEADED === "1" ? 200 : 0 }));
const errs: string[] = [];
const tab = async (token: string, width = 1440) => {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: "light", reducedMotion: "reduce" });
  await ctx.addInitScript((x) => { sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: x.token, expiresAt: Date.now() + 3_600_000 })); localStorage.setItem("xr-actor", "user-O"); }, { token });
  const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(e.message)); return p;
};
const shot = (p: Page, name: string) => p.screenshot({ path: join(SHOTS, `rq03-${name}.png`), fullPage: true });
const axe = async (p: Page, what: string) => { const v = (await new AxeBuilder({ page: p }).include("[data-client-page]").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations; ok(`RQ-03 B1 axe: ${what}: no WCAG 2.2 A/AA violation`, v.length === 0, v.map((x) => `${x.id}: ${x.nodes[0]?.target}`)); };
const focused = (p: Page) => p.evaluate(() => { const el = document.activeElement as HTMLElement | null; if (!el) return null; for (const a of ["data-new-case", "data-new-case-program", "data-new-case-open", "data-new-case-cancel"]) if (el.hasAttribute(a)) return a; return el.id === "new-case" ? "heading" : el.tagName; });
const tabTo = async (p: Page, want: string, max = 80) => { for (let i = 0; i < max; i++) { if ((await focused(p)) === want) return; await p.keyboard.press("Tab"); } throw new Error(`${want} not reached by Tab`); };
const openClient = async (p: Page, id: string) => { await p.goto(`${BASE}/clients/${id}`); await p.locator("[data-client-page]").waitFor({ timeout: 60_000 }); await p.locator("[data-new-case]").waitFor({ timeout: 30_000 }); };
try {
  const page = await tab(TA);
  const sent: unknown[] = [];
  page.on("request", (r) => { if (r.method() === "POST" && /\/runtime\/clients\/[^/]+\/cases$/.test(r.url())) sent.push(r.postDataJSON()); });
  await openClient(page, first.id);
  await page.locator("h1").click();
  await tabTo(page, "data-new-case"); await page.keyboard.press("Enter");
  await page.locator("[data-new-case-program]").waitFor({ timeout: 30_000 });
  ok("RQ-03 B1 pass: New case is reached by Tab and opens the panel by Enter, the focus on its heading (\"New case for Rhea Sample\"), the principal the client",
    (await focused(page)) === "heading" && (await page.locator("#new-case").innerText()) === "New case for Rhea Sample" && (await page.locator("[data-new-case-principal]").innerText()) === "Rhea Sample", await focused(page));
  await axe(page, "the client page with the New case panel (1440)"); await shot(page, "panel-1440");
  await tabTo(page, "data-new-case-open"); await page.keyboard.press("Enter");
  const err = page.locator("[data-new-case-error=program]"); await err.waitFor({ timeout: 10_000 });
  ok("RQ-03 B1 fail: Open with no program sends nothing and opens nothing; \"Choose a program.\" shows as an alert and the focus goes to the program",
    sent.length === 0 && casesOf(first.id) === 4 && (await err.getAttribute("role")) === "alert" && (await err.innerText()) === "Choose a program." && (await focused(page)) === "data-new-case-program", [sent.length, await focused(page)]);
  await axe(page, "the panel with its error"); await shot(page, "panel-error");
  const label = sql(`select label from combination where id = '${VV}'`);
  for (let i = 0; i < 40 && (await page.locator("[data-new-case-program]").inputValue()) !== VV; i++) await page.keyboard.press("ArrowDown");
  ok("RQ-03 B1 pass: the program is chosen by arrow keys", (await page.locator("[data-new-case-program]").inputValue()) === VV, label);
  await tabTo(page, "data-new-case-open"); await page.keyboard.press("Enter");
  await page.waitForURL(/\/cases\/[0-9a-f-]{36}/, { timeout: 60_000 });
  const opened = page.url().split("/cases/")[1]?.slice(0, 36) ?? "";
  ok("RQ-03 B1 pass: Open (Enter) opens one case for the client, with the panel's one key, and the page moves to it",
    casesOf(first.id) === 5 && sent.length === 1 && sql(`select client_id from runtime_case where id = '${opened}'`) === first.id && sql(`select idempotency_key from runtime_case where id = '${opened}'`) === (sent[0] as { idempotencyKey?: string }).idempotencyKey, [casesOf(first.id), sent.length, opened]);
  // Reflow: the panel at 375 and 1024, axe clean.
  for (const w of [375, 1024]) {
    const p = await tab(TA, w);
    await openClient(p, first.id); await p.locator("[data-new-case]").click(); await p.locator("[data-new-case-program]").waitFor({ timeout: 30_000 });
    const over = await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    ok(`RQ-03 B1 pass: at ${w} px the panel fits (no sideways scroll)`, !over);
    await axe(p, `the New case panel (${w})`); await shot(p, `panel-${w}`);
    await p.context().close();
  }
  // A client with an open offer shows no New case button (the offer card opens its first case).
  const fresh = await wonClient("Ivo");
  await page.goto(`${BASE}/clients/${fresh.id}`); await page.locator("[data-offer-card]").waitFor({ timeout: 60_000 });
  ok("RQ-03 B1 fail: while the offer is open the page shows the offer card and no New case button", (await page.locator("[data-new-case]").count()) === 0);
  await page.goto(`${BASE}/clients/${undone.id}`); await page.locator("[data-offer-gone=WITHDRAWN]").waitFor({ timeout: 60_000 });
  ok("RQ-03 B1 fail (review r1 I1): an undone Convert shows its notice and no New case button", (await page.locator("[data-new-case]").count()) === 0);
  await openClient(page, first.id); await page.locator("[data-new-case]").click(); await page.locator("[data-new-case-cancel]").waitFor({ timeout: 30_000 });
  await page.locator("[data-new-case-cancel]").focus(); await page.keyboard.press("Enter");
  await page.locator("[data-new-case-panel]").waitFor({ state: "detached", timeout: 10_000 });
  ok("RQ-03 B1 pass (review r1 N1): Cancel by Enter closes the panel and puts the focus back on New case", (await focused(page)) === "data-new-case", await focused(page));
  ok("RQ-03 B1 pass: no page error in the walk", errs.length === 0, errs);
} finally { await browser.close(); }

// ------------------------------------------------------------------------------------------------ P: production
const runtimeSrc = readFileSync(join(STUDIO, "api", "src", "runtime.ts"), "utf8");
ok("RQ-03 P1 pass: openCaseForClient passes the signed-in staff member's actor word (staff:<id>) to createCase, the production guard's one way through",
  /async openCaseForClient\(ctx: StaffContext[\s\S]{0,700}?this\.createCase\(actor, b, inTx, `staff:\$\{ctx\.staffId\}`\)/.test(runtimeSrc)
  && /@Post\("clients\/:id\/cases"\) @PermissionKeys\("agent\/case:create"\)/.test(runtimeSrc));
const rand = (k: number) => randomBytes(k).toString("hex").slice(0, k);
const production = Object.entries({
  PLATFORM_ENVIRONMENT: "production", PLATFORM_COGNITO_USER_POOL_ID: `ca-central-1_${rand(9)}`, PLATFORM_COGNITO_CLIENT_ID: rand(26),
  PLATFORM_STRIPE_SECRET_KEY: ["sk", "test", rand(32)].join("_"), PLATFORM_STRIPE_WEBHOOK_SECRET: ["whsec", rand(32)].join("_"),
  PLATFORM_SES_REGION: "ca-central-1", PLATFORM_SES_SENDER: "no-reply@sample.example", PLATFORM_BOLDSIGN_API_KEY: rand(40),
  PLATFORM_ZOOM_CLIENT_ID: rand(22), PLATFORM_ZOOM_CLIENT_SECRET: rand(32), PLATFORM_ZOOM_WEBHOOK_SECRET_TOKEN: rand(22),
  PLATFORM_SECRET_BOX_KEYS: `1:${randomBytes(32).toString("base64")}`, PLATFORM_SECRET_BOX_KEY_VERSION: "1", PLATFORM_FILES: "local",
}).map(([k, v]) => `${k}=${v}`);
const ready = async () => { for (let i = 0; i < 90; i++) { const s = await fetch(`${BASE}/api/health/ready`, { signal: AbortSignal.timeout(5_000) }).then((r) => r.status, () => 0); if (s === 200) return true; await new Promise((r) => setTimeout(r, 1_000)); } return false; };
execFileSync("zsh", [join(STUDIO, "tools", "isolated.sh"), NAME, String(PORT), "restart", "--ttl", "20", ...production], { cwd: STUDIO, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], timeout: 300_000 });
ok("RQ-03 P1 setup: the same copy restarts with PLATFORM_ENVIRONMENT=production and answers /api/health/ready", await ready());
const pr0 = allCases();
const prodNew = await newCase(TA, first.id, body());
const prodOpts = await api(TA, "GET", `/runtime/clients/${first.id}/new-case`);
const persona = await newCase(null, first.id, body());
ok("RQ-03 P1 fail: in production a local stand-in session is no staff session: New case and its options answer 401 and nothing is written", prodNew.status === 401 && prodOpts.status === 401 && persona.status === 401 && allCases() === pr0, [prodNew.status, prodOpts.status, persona.status]);

await db.$disconnect();
process.exit(summary() ? 1 : 0);
