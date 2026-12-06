// J-121 (map row 121, R1.121: firm capability switches, Escalation and At-risk marks), qa's gate A walk by screens,
// written by the qa lane when PF-121's last part (#4928) merged (5 Dec). On an isolated copy (own database and port,
// never :4400). Done when (CAPABILITIES R1.121): "A firm Owner or Admin turns Escalation and at-risk marks on or off;
// with a switch off the feature is hidden and refused by the API; other roles cannot change it".
//   W0 setup (Sample): the configured checkpoint, an at-risk case (a step due 3 days ago, swept once) by the API.
//   W1 (clause 1): the Owner opens Settings › Advanced, turns At-risk marks off and Escalation off, then both on again,
//      each by its switch; each change one audit line with the actor and before and after.
//   W2 (clause 2): with At-risk marks off the case list offers no At-risk filter and marks no row, and the API refuses the
//      at-risk list (409 FEATURE_OFF); Escalation off: the switch is stored and audited (what it hides waits on AG-11).
//   W3 (clause 3): a Case Officer sees both switches read-only; the same change through the API is 403, no audit line.
//   W4 next capability's first step: with At-risk marks on again the case list's At-risk filter lists the case, and its
//      case page opens with the mark.
// Sample rows only; US$0, no model call, live AI off. Run from prototype/:
//   zsh studio/tools/isolated.sh j121 4474 start --ttl 30 AI_LIVE=off PLATFORM_IDENTITY=local && trap 'zsh studio/tools/isolated.sh j121 4474 stop' EXIT && tsx studio/tests/journeys/j_121.ts j121 4474
import "reflect-metadata";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { chromium, type Page } from "playwright";
import { seedSampleFirms } from "../../api/src/platform/seed-sample-firms.ts";
import { AtRiskMarks } from "../../api/src/case-deadlines/at-risk.ts";
import { FakeClock, systemClock } from "../../ports/clock.ts";
import { fakeJobs } from "../../ports/jobs.ts";
import { client, recorder } from "../runtime/api.ts";
import launchLib from "../../acceptance/lib/launch-options.cjs";

const NAME = process.argv[2] ?? "j121", PORT = Number(process.argv[3] ?? 4474), DBNAME = `xr_studio_${NAME}`, BASE = `http://localhost:${PORT}`;
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
const { ok, summary } = recorder();
const { sql: rawSql, until } = client(PORT, DBNAME);
const sql = (q: string) => (rawSql(q) ?? "").split("\n")[0].trim();
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });
type Ans = { status: number; body: any; text: string };   // eslint-disable-line @typescript-eslint/no-explicit-any -- answers read loosely, as the other journeys
const api = async (t: string | null, method: string, path: string, body?: unknown, actor?: string): Promise<Ans> => {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { "content-type": "application/json", ...(t ? { authorization: `Bearer ${t}` } : {}), ...(actor ? { "x-actor": actor } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await r.text(); let j: unknown = null; try { j = JSON.parse(text); } catch { /* not JSON */ }
  return { status: r.status, body: j, text };
};
const stop = (why: string) => { console.error(`STOP  ${why}`); process.exit(2); };
const run = Date.now().toString(36);
const today = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
const plus = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

// ------------------------------------------------------------------------------------------------ W0 setup (Sample)
await until(async () => (await api(null, "GET", "/health").catch(() => ({ status: 0 }))).status === 200, 90_000);
await seedSampleFirms(db);
const vv = () => sql(`select c.id from combination c where c.combination_key = 'vv.single' and exists (select 1 from config_release r where r.combination_id = c.id)`);
if (!vv()) await api(null, "POST", "/demo/load", { sample: "configured" }, "user-A");
const VV = vv() || stop("no released vv.single after Load the configured checkpoint"), A = sql(`select id from platform_firm where key = 'sample-firm'`);
const signIn = async (actorId: string) => (await api(null, "POST", "/platform/session/local", { firmKey: "sample-firm", actorId, secondStep: true })).body?.token as string ?? stop(`sign-in refused for ${actorId}`);
const TR = await signIn("user-R"), TO = await signIn("user-O");   // the Owner, a Case Officer
const REF = `J121-${run}`;
const kase = (await api(null, "POST", "/runtime/cases", { combinationId: VV, reference: REF, clientActor: "user-P", principal: { displayName: `Sample Client ${REF}` }, representative: "user-R", caseOfficers: ["user-O"] }, "user-O")).body;
const step = await api(TR, "POST", `/runtime/cases/${kase?.id}/milestones`, { milestoneKey: "biometrics", occurredOn: plus(today, -20), dueOn: plus(today, -3), reference: `R-${run}` });
for (const s of (await api(TR, "GET", "/platform/firm-switches")).body?.switches ?? []) if (!s.on) await api(TR, "PUT", `/platform/firm-switches/${s.name}`, { on: true });
await new AtRiskMarks({ db, jobs: fakeJobs(new FakeClock()), clock: systemClock }).sweep();
const marks = () => Number(sql(`select count(*) from case_at_risk where case_id = '${kase?.id}'`));
ok("J-121 W0 setup: the configured checkpoint, an at-risk case (a step due 3 days ago, swept: one mark), both switches on", !!kase?.id && step.status < 300 && marks() === 1, { step: step.text.slice(0, 200), marks: marks() });
const audit = (key: string) => Number(sql(`select count(*) from audit_event where action = 'platform.setting.change' and entity_key = '${A}:${key}'`));
const last = (key: string) => JSON.parse(sql(`select json_build_object('actor', actor, 'from', detail -> 'from', 'to', detail -> 'to') from audit_event where action = 'platform.setting.change' and entity_key = '${A}:${key}' order by at desc limit 1`) || "null");
const A0 = { risk: audit("case.at_risk_marks"), esc: audit("case.escalation") };

const browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
const errs: string[] = [];
const tab = async (token: string, actor: string) => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, colorScheme: "light", reducedMotion: "reduce" });
  await ctx.addInitScript((x) => { sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: x.token, expiresAt: Date.now() + 3_600_000 })); localStorage.setItem("xr-actor", x.actor); }, { token, actor });
  const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(e.message)); return p;
};
const control = (p: Page, name: string) => p.locator(`[data-firm-switch="${name}"] [data-firm-switch-control]`);
const flip = async (p: Page, name: string, to: boolean) => {
  await control(p, name).click();
  return p.waitForFunction(([n, v]) => document.querySelector(`[data-firm-switch="${n}"] [data-firm-switch-control]`)?.getAttribute("aria-checked") === v, [name, String(to)] as const, { timeout: 15_000 }).then(() => true, () => false);
};
const listOpen = async (p: Page) => { await p.goto(`${BASE}/cases`); await p.locator("[data-case-row]").first().waitFor({ timeout: 60_000 }); await p.waitForTimeout(800); };

try {
  // ------------------------------------------------------------------------------------------ W1 + W2 the Owner switches off
  const owner = await tab(TR, "user-R");
  await owner.goto(`${BASE}/platform/advanced`);
  await control(owner, "at-risk-marks").waitFor({ timeout: 60_000 });
  const both = await owner.locator("[data-firm-switch-control]").evaluateAll((els) => els.map((e) => `${e.getAttribute("aria-checked")}/${e.getAttribute("aria-disabled") ?? "null"}`));
  ok("J-121 W1: the Owner opens Settings › Advanced: Escalation and At-risk marks, both on and changeable", both.length === 2 && both.every((s) => s.startsWith("true/") && !s.endsWith("/true")), both);
  const riskOff = await flip(owner, "at-risk-marks", false), escOff = await flip(owner, "escalation", false);
  const lr = last("case.at_risk_marks"), le = last("case.escalation");
  ok("J-121 W1 (clause 1): the Owner turns At-risk marks and Escalation off by their switches (no reason asked); each change one audit line with the actor, before on and after off",
    riskOff && escOff && audit("case.at_risk_marks") - A0.risk === 1 && audit("case.escalation") - A0.esc === 1 && lr?.from === true && lr?.to === false && le?.from === true && le?.to === false && /^staff:/.test(String(lr?.actor)), { riskOff, escOff, lr, le });
  const read = (await api(TR, "GET", "/platform/firm-switches")).body?.switches ?? [];
  ok("J-121 W1: the API reads both switches off", read.length === 2 && read.every((s: { on: boolean }) => s.on === false), read);

  await listOpen(owner);
  ok("J-121 W2 (clause 2): with At-risk marks off the case list offers no At-risk filter and marks no row",
    await owner.locator("[data-case-filter-at-risk]").count() === 0 && await owner.locator("[data-case-row] [data-at-risk-mark]").count() === 0);
  const refused = await api(TR, "GET", "/runtime/at-risk");
  ok("J-121 W2 (clause 2): with At-risk marks off the API refuses the at-risk list in words (409 FEATURE_OFF)", refused.status === 409 && JSON.stringify(refused.body).includes("FEATURE_OFF"), { status: refused.status, body: refused.text.slice(0, 200) });

  // ------------------------------------------------------------------------------------------ W3 other roles
  const officer = await tab(TO, "user-O");
  await officer.goto(`${BASE}/platform/advanced`);
  await control(officer, "at-risk-marks").waitFor({ timeout: 60_000 });
  const ro = await officer.locator("[data-firm-switch-control]").evaluateAll((els) => els.map((e) => e.getAttribute("aria-disabled")));
  await control(officer, "escalation").click({ force: true }).catch(() => undefined); await officer.waitForTimeout(500);
  ok("J-121 W3 (clause 3): a Case Officer sees both switches read-only; a click changes nothing", ro.length === 2 && ro.every((x) => x === "true") && await officer.locator("[data-firm-switch-read-only]").count() === 2 && audit("case.escalation") - A0.esc === 1, ro);
  const put = await api(TO, "PUT", "/platform/firm-switches/at-risk-marks", { on: true });
  ok("J-121 W3 (clause 3): the same change through the API with the Case Officer's session is 403 and writes no audit line", put.status === 403 && audit("case.at_risk_marks") - A0.risk === 1, put.status);

  // ------------------------------------------------------------------------------------------ W1 on again; W4 next step
  await owner.goto(`${BASE}/platform/advanced`); await control(owner, "at-risk-marks").waitFor({ timeout: 60_000 });
  const riskOn = await flip(owner, "at-risk-marks", true), escOn = await flip(owner, "escalation", true);
  ok("J-121 W1 (clause 1): the Owner turns both on again; one more audit line each (before off, after on)",
    riskOn && escOn && audit("case.at_risk_marks") - A0.risk === 2 && audit("case.escalation") - A0.esc === 2 && last("case.at_risk_marks")?.to === true && last("case.escalation")?.to === true);
  await listOpen(owner);
  await owner.locator("[data-case-filter-at-risk]").click();
  const listed = await owner.locator("[data-at-risk-row]").filter({ hasText: "At risk" }).first().waitFor({ timeout: 15_000 }).then(() => true, () => false);
  const rows = await owner.locator("[data-at-risk-row]").allInnerTexts();
  ok("J-121 W4 (next step): on again, the case list's At-risk filter is back and lists the at-risk case with its mark",
    listed && rows.some((t) => t.includes(String(kase.case_number))), rows.slice(0, 3));
  await owner.goto(`${BASE}/cases/${kase.id}`);
  const header = await owner.locator("[data-case-at-risk]").innerText({ timeout: 60_000 }).catch(() => "");
  ok("J-121 W4 (next step): the case page opens with the \"At risk\" mark in its header", header.includes("At risk"), header);
  ok("J-121: no page error during the walk", errs.length === 0, errs.slice(0, 5));
} finally {
  for (const s of (await api(TR, "GET", "/platform/firm-switches").catch(() => ({ body: null }))).body?.switches ?? []) if (!s.on) await api(TR, "PUT", `/platform/firm-switches/${s.name}`, { on: true }).catch(() => undefined);
  await browser.close();
  await db.$disconnect();
}
process.exit(summary() ? 1 : 0);
