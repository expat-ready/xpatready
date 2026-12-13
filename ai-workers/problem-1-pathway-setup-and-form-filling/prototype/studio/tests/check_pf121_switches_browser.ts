// PF-121 part 2 (R1.121; AG-16-32, AG-16-29, AG-16-37, AG-16-57): Settings › Advanced (Escalation and At-risk marks),
// the case list's "At risk" mark and At-risk filter, the case page's mark and its history line, walked in a browser on an
// isolated copy (its own database and port, never :4400), with the API and the database read underneath. Each line of
// the row's "Done when" part 2 has a pass and a stand-in that must fail:
//   W1 an at-risk case shows "At risk" in words with an icon on the list (the filter offered and listing it) and on the
//      case page (header and its step), and the event in the step's history; fail: a case with no passed due date has no mark;
//   W2 a Case Officer sees both switches read-only on Settings › Advanced; fail: the same change through the API with that
//      session is 403 and writes no audit line (the server decides);
//   W3 an Owner turns At-risk marks off by keyboard: one audit line with before and after; the case list's filter is gone
//      and no row is marked; fail stand-in: before the change the filter was there; and with it off a deadline missed
//      after the change makes no mark (the sweep on a clock two days on), while the case page keeps the old mark;
//   W4 keyboard only; axe-core clean (WCAG 2.2 A/AA) on the whole page (main) of the Advanced page, the case list and
//      the case page, each at 1024 and 1440 px, with no sideways scroll;
//   W5 (review r1 I1, I3) a search under the filter uses the server's search (a client's name finds the at-risk case; a
//      name that is no at-risk case's finds none); one case's marks (GET /api/runtime/cases/:id/at-risk): firm A's Owner
//      reads them, another firm's Owner gets 404.
// Sample rows only; US$0, no model call; live AI off. Screenshots (deviceScaleFactor 1) in product/screens/PF-121/screenshots/.
// Run from prototype/:
//   zsh studio/tools/isolated.sh pf121b 4652 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_pf121_switches_browser.ts 4652 xr_studio_pf121b
import "reflect-metadata";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium, type Browser, type Locator, type Page } from "playwright";
import { seedSampleFirms } from "../api/src/platform/seed-sample-firms.ts";
import { AtRiskMarks } from "../api/src/case-deadlines/at-risk.ts";
import { FakeClock, systemClock } from "../ports/clock.ts";
import { fakeJobs } from "../ports/jobs.ts";
import { client, recorder } from "./runtime/api.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const [PORT, DBNAME] = [Number(process.argv[2] ?? 4652), process.argv[3] ?? "xr_studio_pf121b"];
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`, STUDIO = join(import.meta.dirname, "..");
const SHOTS = join(STUDIO, "..", "..", "product", "screens", "PF-121", "screenshots"); mkdirSync(SHOTS, { recursive: true });
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => (rawSql(q) ?? "").split("\n")[0].trim();
const run = Date.now().toString(36);
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });
type Ans = { status: number; body: any; text: string };   // eslint-disable-line @typescript-eslint/no-explicit-any -- API answers are read loosely, as in the other checks
const api = async (t: string | null, method: string, path: string, body?: unknown, actor?: string): Promise<Ans> => {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { "content-type": "application/json", ...(t ? { authorization: `Bearer ${t}` } : {}), ...(actor ? { "x-actor": actor } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await r.text(); let j: unknown = null; try { j = JSON.parse(text); } catch { /* not JSON */ }
  return { status: r.status, body: j, text };
};
const ZONE = "America/Toronto";
const today = new Intl.DateTimeFormat("en-CA", { timeZone: ZONE, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
const plus = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

// ------------------------------------------------------------------------------------------------ setup (Sample)
await seedSampleFirms(db);
const vv = () => sql(`select c.id from combination c where c.combination_key = 'vv.single' and exists (select 1 from config_release r where r.combination_id = c.id)`);
if (!vv()) await api(null, "POST", "/demo/load", { sample: "configured" }, "user-A");
const VV = vv(), A = sql(`select id from platform_firm where key = 'sample-firm'`);
const signIn = async (actorId: string, firmKey = "sample-firm"): Promise<string> => {
  const r = await api(null, "POST", "/platform/session/local", { firmKey, actorId, secondStep: true });
  if (r.body?.token) return r.body.token as string;
  console.error(`STOP  local sign-in refused for ${actorId} (start the copy with PLATFORM_IDENTITY=local): ${r.text.slice(0, 300)}`); process.exit(2);
};
const TR = await signIn("user-R"), TO = await signIn("user-O");   // the Owner (lead representative) and a Case Officer
const TS = await signIn("user-S", "sample-solo");   // another firm's Owner
const openCase = async (ref: string) => (await api(null, "POST", "/runtime/cases", { combinationId: VV, reference: ref, clientActor: "user-P", principal: { displayName: `Sample Client ${ref}` }, representative: "user-R", caseOfficers: ["user-O"] }, "user-O")).body;
const RISKY = await openCase(`PF121R-${run}`), CALM = await openCase(`PF121C-${run}`);
const record = (caseId: string, occurredOn: string, dueOn: string, ref: string) => api(TR, "POST", `/runtime/cases/${caseId}/milestones`, { milestoneKey: "biometrics", occurredOn, dueOn, reference: ref });
const passed = await record(RISKY.id, plus(today, -20), plus(today, -3), `R-${run}`);   // due three days ago: missed while the switch is on
const later = await record(CALM.id, plus(today, -1), plus(today, 30), `C-${run}`);
const sweep = (clock = systemClock) => new AtRiskMarks({ db, jobs: fakeJobs(new FakeClock()), clock }).sweep();
await sweep();
const marks = (caseId: string) => Number(sql(`select count(*) from case_at_risk where case_id = '${caseId}'`));
const events = (caseId: string) => Number(sql(`select count(*) from module_event where type = 'case.at_risk_marked' and subject_id = '${caseId}'`));
// A re-used copy that an earlier, stopped run left with At-risk marks off is put back on first (the row's default).
if ((await api(TR, "GET", "/platform/firm-switches")).body?.switches?.some((x: { name: string; on: boolean }) => x.name === "at-risk-marks" && !x.on)) await api(TR, "PUT", "/platform/firm-switches/at-risk-marks", { on: true });
/** The switch's audit lines since this run started (a copy re-used by a second run keeps the first run's lines). */
const auditAll = () => Number(sql(`select count(*) from audit_event where action = 'platform.setting.change' and entity_key = '${A}:case.at_risk_marks'`));
const AUDIT0 = auditAll(), auditLines = () => auditAll() - AUDIT0;
const atRiskStored = () => sql(`select coalesce((select value::text from platform_firm_setting where firm_id = '${A}' and key = 'case.at_risk_marks'), 'default')`);
ok("PF-121 W setup: the Sample firm, the Owner's and a Case Officer's sessions, an at-risk case (a step due 3 days ago, swept: one mark, one event) and a calm one",
  !!VV && !!A && !!RISKY?.id && !!CALM?.id && passed.status < 300 && later.status < 300 && marks(RISKY.id) === 1 && events(RISKY.id) === 1 && marks(CALM.id) === 0, { passed: passed.text.slice(0, 200), later: later.text.slice(0, 200), marks: marks(RISKY.id) });

// ------------------------------------------------------------------------------------------------ the browser
const browser: Browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1", slowMo: process.env.HEADED === "1" ? 200 : 0 }));
const errs: string[] = [];
const tab = async (token: string, actor: string) => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, colorScheme: "light", reducedMotion: "reduce" });
  await ctx.addInitScript((x) => { sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: x.token, expiresAt: Date.now() + 3_600_000 })); localStorage.setItem("xr-actor", x.actor); }, { token, actor });
  const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(e.message)); return p;
};
const axe = async (p: Page, what: string, include: string) => { const v = (await new AxeBuilder({ page: p }).include(include).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations; ok(`PF-121 W4 axe: ${what}: no WCAG 2.2 A/AA violation`, v.length === 0, v.map((x) => `${x.id}: ${x.nodes[0]?.target}`)); };
const reach = async (p: Page, target: Locator, max = 250) => {
  for (let i = 0; i < max; i++) { if (await target.evaluate((el) => el === document.activeElement).catch(() => false)) return; await p.keyboard.press("Tab"); }
  throw new Error("not reached by Tab");
};
const press = async (p: Page, target: Locator, key = "Enter") => { await reach(p, target); await p.keyboard.press(key); };
/** At 1024 and 1440 px: axe on the whole page (main) and no sideways scroll (review r1 I2: axe at both widths). */
const fits = async (p: Page, what: string, shot: string) => {
  const r: boolean[] = [];
  for (const width of [1024, 1440]) { await p.setViewportSize({ width, height: 900 }); await p.waitForTimeout(200); r.push(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)); await axe(p, `${what} at ${width} px`, "main"); await p.screenshot({ path: join(SHOTS, `pf121-${shot}-${width}.png`) }); }
  ok(`PF-121 W4: ${what}: no sideways page scroll at 1024 and 1440 px`, r.every(Boolean), r);
};
const row = (p: Page, ref: string) => p.locator("[data-case-row]").filter({ hasText: ref });
const listOpen = async (p: Page) => { await p.goto(`${BASE}/cases`); await p.locator("[data-case-row]").first().waitFor({ timeout: 60_000 }); };
const switchOf = (p: Page, name: string) => p.locator(`[data-firm-switch="${name}"]`);

let failed = 0;
try {
  // ---------------------------------------------------------------------------------------------- W1 the mark and the filter
  const owner = await tab(TR, "user-R");
  await listOpen(owner);
  await owner.locator("[data-case-filter]").waitFor({ timeout: 30_000 });
  const riskyRow = row(owner, `PF121R-${run}`), calmRow = row(owner, `PF121C-${run}`);
  await riskyRow.locator("[data-at-risk-mark]").waitFor({ timeout: 15_000 });
  ok("PF-121 W1 pass: on the case list the at-risk case shows \"At risk\" in words with an icon (an svg), not colour alone",
    (await riskyRow.locator("[data-at-risk-mark]").innerText()) === "At risk" && await riskyRow.locator("[data-at-risk-mark]").locator("xpath=..").locator("svg").count() === 1);
  ok("PF-121 W1 fail: the case with no passed due date has no mark", await calmRow.locator("[data-at-risk-mark]").count() === 0);
  await press(owner, owner.locator("[data-case-filter-at-risk]"));
  await owner.locator("[data-at-risk-row]").first().waitFor({ timeout: 15_000 });
  const filtered = await owner.locator("[data-at-risk-row]").allInnerTexts();
  ok("PF-121 W1 pass: the At-risk filter, by keyboard, lists the at-risk case with its mark and the due date that passed, and not the calm one",
    owner.url().includes("filter=at-risk") && await owner.locator("[data-case-filter-at-risk]").getAttribute("aria-pressed") === "true"
      && filtered.some((t) => t.includes(RISKY.case_number) && t.includes("At risk")) && !filtered.some((t) => t.includes(CALM.case_number)), filtered);
  await fits(owner, "the case list filtered to At risk", "list-at-risk");
  // W5: a search under the filter, by a client's name (the server's search rule), then a name of no at-risk case.
  const search = owner.locator("[data-case-search]");
  const byNameQ = `Sample Client PF121R-${run}`;
  await reach(owner, search); await owner.keyboard.type(byNameQ);
  // RETRY-FIX (R1.3): wait on the page's own ready signal for THIS search, the answer's data-at-risk-for naming the
  // whole name. The box writes ?q= 300 ms after typing stops, so a slow keystroke first applies a part of the name; the
  // old wait (any ?q= and one row) passed on that part's answer, the whole name's skeleton followed, and the rows read
  // [] (merge-batch first-try failures, 11 Dec). The address alone is not enough: it changes before the list redraws.
  const answered = (p: Page, want: string) => p.waitForFunction((w) => [...document.querySelectorAll("[data-at-risk-for]")].some((e) => e.getAttribute("data-at-risk-for") === w), want, { timeout: 15_000 });
  await answered(owner, byNameQ);   // the search applied (fails loudly)
  const byName = await owner.locator("[data-at-risk-row]").allInnerTexts();
  ok("PF-121 W5 pass: under the At-risk filter, a search by the client's name finds the at-risk case (the server's search: name, reference, number)",
    owner.url().includes("filter=at-risk") && byName.length === 1 && byName[0].includes(RISKY.case_number), byName);
  await search.fill(`Sample Client PF121C-${run}`);
  await answered(owner, `Sample Client PF121C-${run}`);
  ok("PF-121 W5 fail: the calm case's client's name finds no at-risk case", await owner.locator("[data-at-risk-row]").count() === 0 && await owner.getByText(`No at-risk case matches`).count() === 1);
  await search.fill(""); await owner.waitForTimeout(500);
  await press(owner, owner.locator("[data-case-filter-all]"));
  await owner.locator("[data-case-row]").first().waitFor();
  await fits(owner, "the case list with the mark", "list");

  await owner.goto(`${BASE}/cases/${RISKY.id}`);
  await owner.locator("[data-case-at-risk]").waitFor({ timeout: 60_000 });
  const event = owner.locator("[data-gov-at-risk-event]"); await event.waitFor({ timeout: 30_000 });
  ok("PF-121 W1 pass: the case page shows the mark in its header (words and icon) and on its step, and the step's history line names the event",
    (await owner.locator("[data-case-at-risk]").innerText()).includes("At risk") && await owner.locator("[data-case-at-risk] svg").count() === 1
      && await owner.locator("[data-gov-step] [data-at-risk-mark]").count() === 1 && /^Marked at risk on .+: the due date of .+ passed\.$/.test(await event.innerText()), await event.innerText());
  await fits(owner, "the at-risk case page (header mark, Government steps)", "case-page");
  const own = await api(TR, "GET", `/runtime/cases/${RISKY.id}/at-risk`), other = await api(TS, "GET", `/runtime/cases/${RISKY.id}/at-risk`);
  ok("PF-121 W5 pass: one case's marks: firm A's Owner reads its one mark, on a standing step, at risk now", own.status === 200 && own.body?.atRisk === true && own.body?.marks?.length === 1 && own.body.marks[0].standing === true, own.text.slice(0, 200));
  ok("PF-121 W5 fail: another firm's Owner gets 404 for that case's marks, and no mark is named", other.status === 404 && !other.text.includes(RISKY.id), { status: other.status, body: other.text.slice(0, 200) });
  await owner.goto(`${BASE}/cases/${CALM.id}`); await owner.locator("[data-gov-step]").first().waitFor({ timeout: 60_000 }); await owner.waitForTimeout(500);
  ok("PF-121 W1 fail: the calm case's page has no mark and no at-risk line", await owner.locator("[data-case-at-risk], [data-gov-at-risk-event], [data-at-risk-mark]").count() === 0);

  // ---------------------------------------------------------------------------------------------- W2 a Case Officer: read-only
  const officer = await tab(TO, "user-O");
  await officer.goto(`${BASE}/platform/advanced`);
  await switchOf(officer, "at-risk-marks").waitFor({ timeout: 60_000 });
  const ctrls = officer.locator("[data-firm-switch-control]");
  const states = await ctrls.evaluateAll((els) => els.map((e) => [e.getAttribute("aria-checked"), e.getAttribute("aria-disabled")].join("/")));
  await press(officer, switchOf(officer, "at-risk-marks").locator("[data-firm-switch-control]"), "Space"); await officer.waitForTimeout(500);
  ok("PF-121 W2 pass: a Case Officer sees both switches (on), each read-only with who can change it and its plain line; Space changes nothing",
    await ctrls.count() === 2 && states.every((s) => s === "true/true") && await officer.locator("[data-firm-switch-read-only]").count() === 2
      && (await officer.locator("[data-firm-switch-words]").allInnerTexts()).every((t) => t.length > 20) && auditLines() === 0 && atRiskStored() !== "false", { states, stored: atRiskStored() });
  const refused = await api(TO, "PUT", "/platform/firm-switches/at-risk-marks", { on: false });
  ok("PF-121 W2 fail: the same change through the API with the Case Officer's session is 403 and writes no audit line", refused.status === 403 && auditLines() === 0, refused.status);
  await fits(officer, "Settings › Advanced (read-only)", "advanced-officer");

  // ---------------------------------------------------------------------------------------------- W3 an Owner switches it off
  await owner.goto(`${BASE}/platform/advanced`);
  await switchOf(owner, "at-risk-marks").waitFor({ timeout: 60_000 });
  await fits(owner, "Settings › Advanced (Owner)", "advanced");
  const control = switchOf(owner, "at-risk-marks").locator("[data-firm-switch-control]");
  await press(owner, control, "Space");
  await owner.waitForFunction(() => document.querySelector('[data-firm-switch="at-risk-marks"] [data-firm-switch-control]')?.getAttribute("aria-checked") === "false", null, { timeout: 15_000 });
  const line = JSON.parse(sql(`select json_build_object('actor', actor, 'from', detail -> 'from', 'to', detail -> 'to') from audit_event where action = 'platform.setting.change' and entity_key = '${A}:case.at_risk_marks' order by at desc limit 1`) || "null");
  ok("PF-121 W3 pass: an Owner turns At-risk marks off by keyboard (no reason asked); one audit line with the actor, before on and after off; Escalation stays on",
    auditLines() === 1 && line?.from === true && line?.to === false && /^staff:/.test(String(line?.actor)) && await switchOf(owner, "escalation").locator("[data-firm-switch-control]").getAttribute("aria-checked") === "true", line);
  await owner.screenshot({ path: join(SHOTS, "pf121-advanced-off-1440.png") });

  await listOpen(owner); await owner.waitForTimeout(1_000);
  ok("PF-121 W3 pass: with At-risk marks off the case list offers no At-risk filter and marks no row (fail stand-in: before the change W1 found both)",
    await owner.locator("[data-case-filter]").count() === 0 && await owner.locator("[data-case-row] [data-at-risk-mark]").count() === 0);
  await owner.goto(`${BASE}/cases?filter=at-risk`); await owner.locator("[data-case-row]").first().waitFor({ timeout: 60_000 });
  await owner.locator("[data-at-risk-filter-off]").waitFor({ timeout: 15_000 });
  ok("PF-121 W3 (break m5): an old ?filter=at-risk address says the filter is switched off and shows the whole list, never an empty filter",
    await owner.locator("[data-at-risk-row]").count() === 0 && await owner.locator("[data-case-row]").count() > 0 && (await owner.locator("[data-at-risk-filter-off]").innerText()).includes("switched off"));
  const late = await record(CALM.id, today, today, `L-${run}`);
  const made = await sweep(new FakeClock(new Date(Date.now() + 2 * 86_400_000)));   // two days on: today's due date is missed after the change
  ok("PF-121 W3 fail: with it off, a deadline missed after the change makes no mark and no event", late.status < 300 && made === 0 && marks(CALM.id) === 0 && events(CALM.id) === 0, { late: late.status, made });
  await owner.goto(`${BASE}/cases/${RISKY.id}`); await owner.locator("[data-gov-at-risk-event]").waitFor({ timeout: 60_000 }); await owner.waitForTimeout(500);
  ok("PF-121 W3 (break m2, one rule with the list): with it off, the mark made before stays in its step's history line, and no \"At risk\" pill shows on the page, as on the list",
    marks(RISKY.id) === 1 && await owner.locator("[data-gov-at-risk-event]").count() === 1 && await owner.locator("[data-case-at-risk], [data-at-risk-mark]").count() === 0);

  // Back on, as found (the copy is shared by later checks).
  await owner.goto(`${BASE}/platform/advanced`); await press(owner, switchOf(owner, "at-risk-marks").locator("[data-firm-switch-control]"), "Enter");
  await owner.waitForFunction(() => document.querySelector('[data-firm-switch="at-risk-marks"] [data-firm-switch-control]')?.getAttribute("aria-checked") === "true", null, { timeout: 15_000 });
  ok("PF-121 W3: turned on again by keyboard (Enter), a second audit line", auditLines() === 2);

  // ---------------------------------------------------------------------------------------------- break M1: a cancel ends the mark
  await owner.goto(`${BASE}/cases/${RISKY.id}`); await owner.locator("[data-case-at-risk]").waitFor({ timeout: 60_000 });
  await press(owner, owner.locator("[data-gov-step] [data-gov-cancel]")); await owner.locator('[data-gov-dialog="cancel"]').waitFor();
  await owner.locator('[data-gov-dialog="cancel"] [data-gov-field="reason"]').focus(); await owner.keyboard.type("Typed the wrong due date (PF-121 walk)");
  await press(owner, owner.locator('[data-gov-dialog="cancel"] [data-gov-cancel-send]')); await owner.locator('[data-gov-dialog="cancel"]').waitFor({ state: "detached", timeout: 15_000 });
  await owner.locator('[data-gov-state="cancelled"]').waitFor();
  const gone = await owner.locator("[data-case-at-risk]").waitFor({ state: "detached", timeout: 10_000 }).then(() => true, () => false);
  ok("PF-121 break M1: cancelling the marked step by keyboard takes the header's \"At risk\" away at once, without a reload; the step keeps its history line",
    gone && await owner.locator("[data-gov-at-risk-event]").count() === 1 && marks(RISKY.id) === 1);
  ok("PF-121 W4: no page error in the walk", errs.length === 0, errs);
} catch (e) {
  failed++; console.error("FAIL  the walk stopped:", e);
} finally {
  await browser.close(); await db.$disconnect();
}
const f = summary();
process.exit(f || failed ? 1 : 0);
