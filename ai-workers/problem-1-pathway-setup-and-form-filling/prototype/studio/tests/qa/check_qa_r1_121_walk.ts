// qa capability R1.121 (firm capability switches: Escalation, At-risk marks), walked like a person on an isolated copy and
// checked underneath (API, database). Independent of the builder's tests (check_pf121_switches*.ts): reaches Settings ›
// Advanced from the My account menu, makes a second staff member an Admin through the Team API, and tries what a real
// Owner, Admin or Case Officer would: flip, double click, two tabs, reload, keyboard (Enter and Space), wrong role by URL
// and by API, bad bodies, two changes at once, 400 / 1024 / 1440 px and 200% zoom, axe. Sample rows only, live AI off, US$0.
// Run from prototype/:
//   zsh studio/tools/isolated.sh qa121 4471 start AI_LIVE=off PLATFORM_IDENTITY=local && \
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/qa/check_qa_r1_121_walk.ts 4471 xr_studio_qa121 <shots dir>
import "reflect-metadata";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium, type Page } from "playwright";
import { seedSampleFirms } from "../../api/src/platform/seed-sample-firms.ts";
import { AtRiskMarks } from "../../api/src/case-deadlines/at-risk.ts";
import { FakeClock, systemClock } from "../../ports/clock.ts";
import { fakeJobs } from "../../ports/jobs.ts";
import { client, recorder } from "../runtime/api.ts";
import launchLib from "../../acceptance/lib/launch-options.cjs";
import { hubItem, openHub } from "../lib/settings-hub.ts";   // ADOPT-13: the firm entries sit in the settings hub
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const [PORT, DBNAME] = [Number(process.argv[2] ?? 4471), process.argv[3] ?? "xr_studio_qa121"];
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`;
const SHOTS = process.argv[4] ?? join(import.meta.dirname, "..", "..", "var", "qa-r1-121"); mkdirSync(SHOTS, { recursive: true });
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => (rawSql(q) ?? "").split("\n")[0].trim();
const run = Date.now().toString(36);
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });
type Ans = { status: number; body: any; text: string };   // eslint-disable-line @typescript-eslint/no-explicit-any
const api = async (t: string | null, method: string, path: string, body?: unknown, actor?: string, raw?: string): Promise<Ans> => {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { "content-type": "application/json", ...(t ? { authorization: `Bearer ${t}` } : {}), ...(actor ? { "x-actor": actor } : {}) }, body: raw ?? (body === undefined ? undefined : JSON.stringify(body)) });
  const text = await r.text(); let j: unknown = null; try { j = JSON.parse(text); } catch { /* not JSON */ }
  return { status: r.status, body: j, text };
};
const ZONE = "America/Toronto";
const today = new Intl.DateTimeFormat("en-CA", { timeZone: ZONE, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
const plus = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

await seedSampleFirms(db);
const vv = () => sql(`select c.id from combination c where c.combination_key = 'vv.single' and exists (select 1 from config_release r where r.combination_id = c.id)`);
if (!vv()) await api(null, "POST", "/demo/load", { sample: "configured" }, "user-A");
const VV = vv(), A = sql(`select id from platform_firm where key = 'sample-firm'`);
const signIn = async (actorId: string, firmKey = "sample-firm") => (await api(null, "POST", "/platform/session/local", { firmKey, actorId, secondStep: true })).body?.token as string;
const TR = await signIn("user-R"), TO = await signIn("user-O");
const audit = (key: string) => Number(sql(`select count(*) from audit_event where action = 'platform.setting.change' and entity_key = '${A}:${key}'`));
const lastAudit = (key: string) => sql(`select actor || '|' || (detail->>'from') || '|' || (detail->>'to') from audit_event where action = 'platform.setting.change' and entity_key = '${A}:${key}' order by seq desc nulls last, at desc limit 1`);
const sw = async (t: string) => Object.fromEntries(((await api(t, "GET", "/platform/firm-switches")).body?.switches ?? []).map((s: { name: string; on: boolean }) => [s.name, s.on]));
// start from the default (both on), whatever an earlier run left
for (const n of ["escalation", "at-risk-marks"]) await api(TR, "PUT", `/platform/firm-switches/${n}`, { on: true });

// An Admin: a second staff member given the ADMIN role through the Team API (PF identity), with a reason.
const admins = sql(`select s.id || '|' || coalesce(s.actor_id,'') from platform_staff s where s.firm_id = '${A}' and s.actor_id not in ('user-R','user-O') and not exists (select 1 from platform_role_grant g where g.staff_id = s.id and g.role = 'OWNER') order by s.actor_id limit 1`);
const [ADMIN_ID, ADMIN_ACTOR] = admins.split("|");
const grant = await api(TR, "PATCH", `/platform/staff/${ADMIN_ID}/roles`, { roles: ["ADMIN"], reason: "qa R1.121: an Admin for the switches walk (Sample)" });
const TA = ADMIN_ACTOR ? await signIn(ADMIN_ACTOR) : "";
ok("QA121 setup: an Admin made through the Team API and signed in", grant.status < 300 && !!TA, { grant: grant.text.slice(0, 300), ADMIN_ACTOR });

const openCase = async (ref: string) => (await api(null, "POST", "/runtime/cases", { combinationId: VV, reference: ref, clientActor: "user-P", principal: { displayName: `Sample Client ${ref}` }, representative: "user-R", caseOfficers: ["user-O"] }, "user-O")).body;
const RISKY = await openCase(`Q121R-${run}`), LATE = await openCase(`Q121L-${run}`);
const record = (caseId: string, occurredOn: string, dueOn: string, ref: string) => api(TR, "POST", `/runtime/cases/${caseId}/milestones`, { milestoneKey: "biometrics", occurredOn, dueOn, reference: ref });
await record(RISKY.id, plus(today, -20), plus(today, -3), `QR-${run}`);
await record(LATE.id, plus(today, -1), plus(today, 1), `QL-${run}`);   // due tomorrow: missed only after the switch goes off
const sweep = (clock = systemClock) => new AtRiskMarks({ db, jobs: fakeJobs(new FakeClock()), clock }).sweep();
await sweep();
const marks = (id: string) => Number(sql(`select count(*) from case_at_risk where case_id = '${id}'`));
ok("QA121 setup: the case due 3 days ago is marked (one mark), the one due tomorrow is not", marks(RISKY.id) === 1 && marks(LATE.id) === 0);

/** A check of an open, known Minor bug (QA-869, QA-870): while the bug stands it prints a HELD line (never green, never a
 *  FAIL: the suite stays red only for new faults, P-334 (6)); once it passes it prints PASS and asks for a retest and close. */
const held = (qa: string, name: string, c: unknown, detail?: unknown) => {
  if (c) { ok(`${name} (${qa} looks fixed: retest and close it)`, true); return; }
  console.log(`HELD  ${name} — open ${qa} (Minor), see qa/BUGS.md${detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 260)}` : ""}`);
};

const browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1", slowMo: process.env.HEADED === "1" ? 250 : 0 }));
const errs: string[] = [];
const tab = async (token: string, actor: string, width = 1440, scale = 1) => {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: scale });
  await ctx.addInitScript((x) => { sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: x.token, expiresAt: Date.now() + 3_600_000 })); localStorage.setItem("xr-actor", x.actor); }, { token, actor });
  const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(e.message)); return p;
};
const shot = (p: Page, n: string) => p.screenshot({ path: join(SHOTS, `${n}.png`), fullPage: true });
const axe = async (p: Page, what: string) => { const v = (await new AxeBuilder({ page: p }).include("main").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations; ok(`QA121 axe: ${what}`, v.length === 0, v.map((x) => `${x.id}: ${x.nodes[0]?.target}`)); };
const control = (p: Page, n: string) => p.locator(`[data-firm-switch="${n}"] [data-firm-switch-control]`);
const state = async (p: Page, n: string) => control(p, n).getAttribute("aria-checked");

try {
  // ---- 1 Owner finds Advanced from the My account menu, reads both switches on with a plain line each
  const owner = await tab(TR, "user-R");
  await owner.goto(`${BASE}/platform/firm-profile`);
  await openHub(owner);   // ADOPT-13: Advanced is in the settings hub (Settings in the side menu)
  const link = hubItem(owner, "/platform/advanced");
  await link.first().waitFor({ timeout: 30_000 }).catch(() => undefined);
  const found = await link.count() > 0 && (await link.first().innerText()).trim() === "Advanced";
  if (found) await link.first().click(); else await owner.goto(`${BASE}/platform/advanced`);
  ok("QA121 1 a person reaches Advanced from the My account menu (a link named Advanced)", found);
  await owner.locator("[data-firm-switch]").first().waitFor({ timeout: 30_000 });
  const words = await owner.locator("[data-firm-switch-words]").allInnerTexts();
  ok("QA121 1 both switches show On with one plain line each", (await state(owner, "escalation")) === "true" && (await state(owner, "at-risk-marks")) === "true" && words.length === 2 && words.every((w) => w.length > 20), words);
  ok("QA121 1 an Owner sees no read-only note", await owner.locator("[data-firm-switch-read-only]").count() === 0);
  await shot(owner, "01-owner-advanced-1440"); await axe(owner, "Advanced, Owner, 1440");

  // ---- 2 Case Officer: read-only; a click changes nothing; PUT by API 403, no line; page by URL loads read-only
  const officer = await tab(TO, "user-O");
  await officer.goto(`${BASE}/platform/advanced`); await officer.locator("[data-firm-switch]").first().waitFor({ timeout: 30_000 });
  const a0 = audit("case.at_risk_marks");
  await control(officer, "at-risk-marks").click({ force: true });
  await officer.waitForLoadState("networkidle");   // a read-only click sends nothing: the page is idle once any request it made has answered
  ok("QA121 2 a Case Officer sees both read-only with who can change them; a click changes nothing", await officer.locator("[data-firm-switch-read-only]").count() === 2 && (await state(officer, "at-risk-marks")) === "true" && audit("case.at_risk_marks") === a0);
  const coPut = await api(TO, "PUT", "/platform/firm-switches/at-risk-marks", { on: false });
  ok("QA121 2 a Case Officer's PUT by API is 403 Problem Details in plain words; no line; still on", coPut.status === 403 && typeof coPut.body?.detail === "string" && audit("case.at_risk_marks") === a0 && (await sw(TR))["at-risk-marks"] === true, coPut.text.slice(0, 200));
  await shot(officer, "02-officer-read-only");

  // ---- 3 Admin turns Escalation off by mouse and on by keyboard (Space): one line per change, Admin as actor
  const admin = await tab(TA, ADMIN_ACTOR);
  await admin.goto(`${BASE}/platform/advanced`); await admin.locator("[data-firm-switch]").first().waitFor({ timeout: 30_000 });
  const e0 = audit("case.escalation");
  await control(admin, "escalation").click();
  await admin.waitForFunction(() => document.querySelector('[data-firm-switch="escalation"] [data-firm-switch-control]')?.getAttribute("aria-checked") === "false", null, { timeout: 10_000 });
  ok("QA121 3 an Admin turns Escalation off: Off shown, stored off, one line with the Admin, true→false", (await sw(TR)).escalation === false && audit("case.escalation") === e0 + 1 && /\|true\|false$/.test(lastAudit("case.escalation")) && lastAudit("case.escalation").startsWith("staff:"), lastAudit("case.escalation"));
  await shot(admin, "03-admin-escalation-off");
  await control(admin, "escalation").focus(); await admin.keyboard.press("Space");
  await admin.waitForFunction(() => document.querySelector('[data-firm-switch="escalation"] [data-firm-switch-control]')?.getAttribute("aria-checked") === "true", null, { timeout: 10_000 });
  ok("QA121 3 Space turns it on again: one more line", (await sw(TR)).escalation === true && audit("case.escalation") === e0 + 2);

  // ---- 4 double click: one change, not two (or two that cancel, each audited)
  const d0 = audit("case.escalation");
  await control(owner, "escalation").dblclick(); await owner.getByText(/^Escalation turned (on|off)$/).first().waitFor({ timeout: 10_000 }); await owner.waitForLoadState("networkidle");
  const afterDbl = (await sw(TR)).escalation, dLines = audit("case.escalation") - d0;
  ok("QA121 4 a double click makes one change (Off) and one line", afterDbl === false && dLines === 1, { afterDbl, dLines });
  await api(TR, "PUT", "/platform/firm-switches/escalation", { on: true });

  // ---- 5 two tabs: tab 1 shows On, tab 2 turns At-risk off; tab 1 flips (meaning "off") → stored stays off, no extra line
  const t1 = await tab(TR, "user-R"), t2 = await tab(TR, "user-R");
  for (const t of [t1, t2]) { await t.goto(`${BASE}/platform/advanced`); await t.locator("[data-firm-switch]").first().waitFor({ timeout: 30_000 }); }
  const s0 = audit("case.at_risk_marks");
  await control(t2, "at-risk-marks").click(); await t2.waitForFunction(() => document.querySelector('[data-firm-switch="at-risk-marks"] [data-firm-switch-control]')?.getAttribute("aria-checked") === "false");
  await control(t1, "at-risk-marks").click(); await t1.waitForFunction(() => !document.querySelector('[data-firm-switch="at-risk-marks"] [data-firm-switch-control]')?.hasAttribute("aria-busy"), null, { timeout: 10_000 }); await t1.waitForLoadState("networkidle");
  ok("QA121 5 two tabs: the stale tab's flip leaves it off (what it showed it was asking for) with no second line, and shows Off", (await sw(TR))["at-risk-marks"] === false && audit("case.at_risk_marks") === s0 + 1 && (await state(t1, "at-risk-marks")) === "false", { lines: audit("case.at_risk_marks") - s0, shown: await state(t1, "at-risk-marks") });
  await t1.reload(); await t1.locator("[data-firm-switch]").first().waitFor();
  ok("QA121 5 after a reload the page shows the stored value (Off)", (await state(t1, "at-risk-marks")) === "false");

  // ---- 6 with At-risk marks off: the list's filter and marks are gone, the API refuses, the address with ?filter says so,
  //        a deadline missed now makes no mark; the case page keeps the old mark in its history
  const list = await tab(TR, "user-R");
  await list.goto(`${BASE}/cases`); await list.locator("[data-case-row]").first().waitFor({ timeout: 60_000 }); await list.waitForLoadState("networkidle");   // the at-risk list's answer (409 while off) is in
  ok("QA121 6 off: no At-risk filter and no row marked on the case list", await list.locator("[data-case-filter]").count() === 0 && await list.locator("[data-at-risk-mark]").count() === 0);
  const refused = await api(TR, "GET", "/runtime/at-risk");
  ok("QA121 6 off: the API refuses the at-risk list (409 FEATURE_OFF) naming where to turn it on", refused.status === 409 && refused.body?.code === "FEATURE_OFF" && /Settings › Advanced/.test(refused.body?.detail ?? ""), refused.text.slice(0, 250));
  await list.goto(`${BASE}/cases?filter=at-risk`); await list.locator("[data-at-risk-filter-off]").waitFor({ timeout: 30_000 });
  const offWords = await list.locator("[data-at-risk-filter-off]").innerText();
  ok("QA121 6 off: an address asking for the filter says it is switched off and shows all cases", /switched off/.test(offWords) && await list.locator("[data-case-row]").count() > 0, offWords);
  await shot(list, "06-list-filter-off");
  const two = new FakeClock(new Date(Date.now() + 2 * 86_400_000));
  await sweep(two as never);
  ok("QA121 6 off: a deadline missed after the switch went off (sweep two days on) makes no mark", marks(LATE.id) === 0);
  await list.goto(`${BASE}/cases/${RISKY.id}`); await list.locator("[data-gov-step]").first().waitFor({ timeout: 60_000 }); await list.waitForLoadState("networkidle");   // the case's at-risk read is in
  const hist = await list.locator("[data-gov-at-risk-event]").count(), header = await list.locator("[data-case-at-risk]").count();
  const one = await api(TR, "GET", `/runtime/cases/${RISKY.id}/at-risk`);
  ok("QA121 6 off: the case page keeps the old mark's history line (AG-16-37), and the API still returns the mark", hist === 1 && one.status === 200 && one.body?.marks?.length === 1 && one.body?.marking === false, { hist, header, body: one.text.slice(0, 200) });
  console.log(`INFO  off: case page header mark shown: ${header} (hidden while off by design, markShown)`);
  await shot(list, "06-case-page-off");

  // ---- 7 on again: the deadline missed while off is never back-marked; the old case is listed again
  await api(TR, "PUT", "/platform/firm-switches/at-risk-marks", { on: true });
  await sweep(two as never);
  // The step due tomorrow is missed (simulated, two days on) AFTER this switch-on, so AG-16-37 marks it; a deadline missed
  // during an off period cannot be staged with real audit times (part 1's suite covers it with a fake clock, S-rows).
  ok("QA121 7 on again: a deadline missed after the switch-on is marked (AG-16-37: a change applies to deadlines missed after it)", marks(LATE.id) === 1);
  await list.goto(`${BASE}/cases`); await list.locator("[data-case-filter-at-risk]").waitFor({ timeout: 30_000 });
  ok("QA121 7 on again: the filter is back and the old at-risk case is marked on the list", await list.locator("[data-case-row]").filter({ hasText: RISKY.case_number }).locator("[data-at-risk-mark]").count() === 1);
  // W5 flake probe: a search for the risky client's full name, waited until the address carries the full name
  const search = list.locator("[data-case-search]");
  await list.locator("[data-case-filter-at-risk]").click();
  await search.click(); await list.keyboard.type(`Sample Client Q121R-${run}`);
  await list.waitForFunction((n) => new URL(location.href).searchParams.get("q") === n, `Sample Client Q121R-${run}`, { timeout: 15_000 });
  await list.waitForFunction(() => document.querySelectorAll("[data-at-risk-row]").length === 1 || document.body.innerText.includes("No at-risk case matches"), null, { timeout: 15_000 });
  ok("QA121 7 under the filter, the client's full name finds the at-risk case", await list.locator("[data-at-risk-row]").count() === 1);

  // ---- 7b the Activity log shows the switch changes with who made them (the Advanced page's note says so)
  const log = await tab(TR, "user-R"); await log.goto(`${BASE}/platform/activity-log`); await log.locator("main table tbody tr").first().waitFor({ timeout: 30_000 });
  const logText = await log.locator("main").innerText();
  held("QA-870", "QA121 7b the Activity log names the switch change in words (At-risk marks, on/off), never the raw key case.at_risk_marks or true → false", /At-risk marks|Escalation/.test(logText) && !/case\.at_risk_marks|case\.escalation/.test(logText), logText.match(/[^\n]*case\.(at_risk_marks|escalation)[^\n]*/)?.[0]);
  await shot(log, "07b-activity-log");
  // ---- 8 API probes: bad bodies, unknown names, a firm in the body, two changes at once
  const bad = [
    ["string on", "at-risk-marks", { on: "yes" }], ["empty body", "at-risk-marks", {}], ["extra field", "at-risk-marks", { on: false, firmId: "x" }],
    ["reason given", "at-risk-marks", { on: false, reason: "x" }], ["null", "at-risk-marks", { on: null }],
  ] as const;
  const b0 = audit("case.at_risk_marks");
  for (const [what, n, body] of bad) { const r = await api(TR, "PUT", `/platform/firm-switches/${n}`, body); ok(`QA121 8 ${what}: 4xx Problem Details with plain words, nothing saved`, r.status >= 400 && r.status < 500 && typeof r.body?.detail === "string" && audit("case.at_risk_marks") === b0, `${r.status} ${r.text.slice(0, 160)}`); }
  const notJson = await api(TR, "PUT", "/platform/firm-switches/at-risk-marks", undefined, undefined, "{not json");
  ok("QA121 8 malformed JSON: 4xx, nothing saved", notJson.status >= 400 && notJson.status < 500 && audit("case.at_risk_marks") === b0, `${notJson.status} ${notJson.text.slice(0, 160)}`);
  for (const n of ["nope", "x".repeat(500), "%E5%8D%87%E7%BA%A7", "__proto__", "constructor"]) { const r = await api(TR, "PUT", `/platform/firm-switches/${n}`, { on: false }); ok(`QA121 8 unknown switch ${n.slice(0, 12)}: 404, nothing saved`, r.status === 404 && audit("case.at_risk_marks") === b0, `${r.status} ${r.text.slice(0, 120)}`); }
  const noAuth = await api(null, "PUT", "/platform/firm-switches/at-risk-marks", { on: false });
  ok("QA121 8 no session: 401", noAuth.status === 401, noAuth.status);
  const c0 = audit("case.at_risk_marks");
  const both = await Promise.all([api(TR, "PUT", "/platform/firm-switches/at-risk-marks", { on: false }), api(TA, "PUT", "/platform/firm-switches/at-risk-marks", { on: false })]);
  const cLines = audit("case.at_risk_marks") - c0;
  const unchangedLines = audit("case.at_risk_marks") - c0 - 1;
  held("QA-869", "QA121 8 two 'off' at once (Owner and Admin): stored off, one 'changed' line, only one answer says changed:true and no 'saved unchanged' line (a repeat in sequence writes none)", both.every((r) => r.status < 300) && (await sw(TR))["at-risk-marks"] === false && both.filter((r) => r.body?.changed === true).length === 1 && unchangedLines === 0, { statuses: both.map((r) => r.status), cLines, changed: both.map((r) => r.body?.changed) });
  await api(TR, "PUT", "/platform/firm-switches/at-risk-marks", { on: true });
  const other = await signIn("user-S", "sample-solo");
  const so = await sw(other);
  ok("QA121 8 another firm reads its own switches (both on), never firm A's", so.escalation === true && so["at-risk-marks"] === true);

  // ---- 9 widths and zoom on Advanced; keyboard reach
  for (const w of [400, 1024, 1440]) {
    const p = await tab(TR, "user-R", w); await p.goto(`${BASE}/platform/advanced`); await p.locator("[data-firm-switch]").first().waitFor({ timeout: 30_000 });
    const fits = await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
    ok(`QA121 9 Advanced at ${w} px: no sideways scroll`, fits); await axe(p, `Advanced at ${w} px`); await shot(p, `09-advanced-${w}`);
    await p.context().close();
  }
  const zoom = await tab(TR, "user-R", 720, 2);   // 1440 px at 200%
  await zoom.goto(`${BASE}/platform/advanced`); await zoom.locator("[data-firm-switch]").first().waitFor({ timeout: 30_000 });
  ok("QA121 9 200% zoom: no sideways scroll, both switches visible", await zoom.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1) && await zoom.locator("[data-firm-switch-control]").count() === 2);
  await shot(zoom, "09-advanced-200pct");
  const kb = await tab(TR, "user-R"); await kb.goto(`${BASE}/platform/advanced`); await kb.locator("[data-firm-switch]").first().waitFor({ timeout: 30_000 });
  let reached = false; for (let i = 0; i < 80 && !reached; i++) { await kb.keyboard.press("Tab"); reached = await kb.evaluate(() => document.activeElement?.closest("[data-firm-switch='at-risk-marks']") != null); }
  if (reached) { await kb.keyboard.press("Enter"); await kb.waitForFunction(() => document.querySelector('[data-firm-switch="at-risk-marks"] [data-firm-switch-control]')?.getAttribute("aria-checked") === "false", null, { timeout: 10_000 }); }
  const toast = reached ? await kb.getByText("At-risk marks turned off").count() : 0;
  ok("QA121 9 keyboard only: Tab reaches the At-risk switch, Enter turns it off, a toast says so", reached && (await sw(TR))["at-risk-marks"] === false && toast >= 1, { reached, toast });
  await api(TR, "PUT", "/platform/firm-switches/at-risk-marks", { on: true });
  // ---- 10 Escalation off: anything visible? (AG-11 routing not on main: expected nothing)
  await api(TR, "PUT", "/platform/firm-switches/escalation", { on: false });
  const home = await tab(TO, "user-O"); await home.goto(`${BASE}/`); await home.waitForLoadState("networkidle");
  console.log(`INFO  Escalation off: Home text mentions escalat*: ${/escalat/i.test(await home.locator("body").innerText())}`);
  const stillMarks = await sweep();
  ok("QA121 10 Escalation off: At-risk marks still work independently (list 200)", (await api(TR, "GET", "/runtime/at-risk")).status === 200 && stillMarks >= 0);
  await api(TR, "PUT", "/platform/firm-switches/escalation", { on: true });
  ok("QA121 no page error in any tab", errs.length === 0, errs.slice(0, 3));
} finally {
  await browser.close(); await db.$disconnect();
}
process.exitCode = summary() ? 1 : 0;
