// CORP-FILTERS (R1.80, P-1040): the "All / Individuals / Corporate" filter on the Clients list and the Cases list, walked
// in a real browser on an isolated copy (its own database and port, never :4400), with the API and the database read
// underneath. Each DW line has a pass and its stand-in that must fail:
//   DW1 Clients: each filter value shows its own clients and the count line follows it (Individuals: Persons, never a
//       Company; Corporate: Companies, never a Person), as the database counts them on the Sample firm;
//   DW2 Cases: Corporate shows the employer's file, a company's case and both linked worker cases (one by an LMIA
//       position, one by a WORKER_PERMIT case link), never an individual case; Individuals the reverse;
//   DW3 the choice is kept in the address: a click writes ?kind=, a linked address opens filtered with its choice
//       pressed, All drops it; the search and the filter hold together;
//   DW4 a firm whose plan has no corporate cases (limit 0) sees no filter on either list, and an address asking for one
//       shows every row and loses its ?kind=; back on a plan with corporate the filter shows again;
//   DW5 the API refuses a kind it does not know, on both lists, in words;
//   DW6 (breaker M1) the chosen filter keeps the keyboard's focus while the list reloads;
//   DW7 (breaker M2, m1) At risk under a kind lists that kind's at-risk cases only, asked for by id (`ids`) in one
//       request, and the At-risk button counts what its list shows.
// Keyboard on the filter; axe clean (WCAG 2.2 A/AA); 1440 and 375 px with no sideways scroll. Sample rows only; the
// plan this check makes is put back at the end. US$0, no model call; live AI off. Run from prototype/:
//   zsh studio/tools/isolated.sh screens_corpf 4446 start PLATFORM_IDENTITY=local && tsx studio/tests/check_corp_filters_browser.ts 4446 xr_studio_screens_corpf
import "reflect-metadata";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium, type Page } from "playwright";
import { call, firms, openCase, PORT, DB, run, sql as trySql, yearsAgo } from "../acceptance/lib/m3.ts";
import { AtRiskMarks } from "../api/src/case-deadlines/at-risk.ts";
import { FakeClock, systemClock } from "../ports/clock.ts";
import { fakeJobs } from "../ports/jobs.ts";
import { client, recorder } from "./runtime/api.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";

const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");
if (PORT === 4400 || DB === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const { ok, summary } = recorder();
const BASE = `http://localhost:${PORT}`, STUDIO = join(import.meta.dirname, "..");
const SHOTS = join(STUDIO, "..", "..", "product", "screens", "CORP-FILTERS", "screenshots"); mkdirSync(SHOTS, { recursive: true });
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const sql = (q: string) => (trySql(q) ?? "").split("\n")[0].trim();
/** A write: a refused statement stops the check with the database's own words, never a silent miss. */
const write = client(PORT, DB).sql;
const comboId = () => sql(`select c.id from combination c where c.combination_key='vv.single' and exists (select 1 from config_release r where r.combination_id=c.id)`);
if (!comboId()) { const l = await call("POST", "/demo/load", { sample: "configured" }, "user-A"); if (l.status >= 300) { console.error("STOP  the configured checkpoint did not load", l.status); process.exit(2); } }
const VV = comboId();
const f = await firms();
const officer = f.officer ?? "user-O";
const team = f.rep ? { representative: f.rep, caseOfficers: [officer] } : undefined;

// ------------------------------------------------------------------------------------------------ setup (Sample)
// Four cases opened through the API (each with its Person client): two stay individual, two become a worker's case.
const open = async (name: string) => openCase(VV, [{ role: "principal", name: `Sample ${name} ${run}`, dob: yearsAgo(30) }], team, `CORPF-${name}-${run}`);
const I1 = await open("Individual-One"), I2 = await open("Individual-Two"), W1 = await open("Worker-One"), W2 = await open("Worker-Two");
// A Person's case that holds an LMIA job (review round 1: the job part of the rule proved by a case of its own).
const J1 = await open("Job-Only");
const FA = sql(`select id from platform_firm where key = 'sample-firm'`), WS = sql(`select workspace_id from runtime_case where id = '${I1.id}'`);
const SUB = sql(`select id from platform_subscription where firm_id = '${FA}' and status <> 'ENDED'`), OLD_PLAN = sql(`select plan_id from platform_subscription where id = '${SUB}'`);
// The employer (a Company client) with its LMIA file E1, and a second company's case E2 with no LMIA file. Seeded in
// SQL as CP9-3's check does (CS-98b's route needs a corporate combination; the filter reads only these rows).
const CO1 = randomUUID(), CO2 = randomUUID(), E1 = randomUUID(), E2 = randomUUID(), LOC = randomUUID();
const num = Number(sql(`select coalesce(max(client_number), 0) from case_client where workspace_id = '${WS}' and firm_key = 'sample-firm'`));
const employer = `Sample Employer ${run}`, company2 = `Sample Company ${run}`;
const tag = String(Date.now() % 10_000).padStart(4, "0");   // a case number is C-<year>-<5 digits>
const caseRow = (id: string, client: string, n: string) => `insert into runtime_case (id, workspace_id, combination_id, client_actor_id, created_by, case_number, client_id, firm_key, firm_id, status) values ('${id}', '${WS}', '${VV}', 'user-P', 'seed:corpf', 'C-2099-${n}${tag}', '${client}', 'sample-firm', '${FA}', 'OPEN');`;
write(`set session_replication_role = replica;
  insert into case_client (id, workspace_id, firm_key, firm_id, client_number, display_name, display_kind, created_by, fo_link_pending) values
    ('${CO1}', '${WS}', 'sample-firm', '${FA}', ${num + 1}, '${employer}', 'COMPANY', 'seed:corpf', true), ('${CO2}', '${WS}', 'sample-firm', '${FA}', ${num + 2}, '${company2}', 'COMPANY', 'seed:corpf', true);
  ${caseRow(E1, CO1, "1")} ${caseRow(E2, CO2, "2")}
  insert into corp_employer_location (id, firm_id, client_id, label, address, province, created_by) values ('${LOC}', '${FA}', '${CO1}', 'Sample site', 'Sample address', 'ON', 'seed:corpf');
  insert into corp_job (firm_id, case_id, location_id, occupation_ref, hourly_wage_minor, wage_currency, hours_per_week, overtime_rule, duties, positions_requested, expected_start, duration_months, stream, current_step, created_by)
    values ('${FA}', '${E1}', '${LOC}', 'sample-occupation', 3000, 'CAD', 40, 'Sample', 'Sample duties', 2, current_date + 60, 12, 'sample-stream', 'WORKERS_PERMITS', 'seed:corpf'),
      ('${FA}', '${J1.id}', '${LOC}', 'sample-occupation', 3000, 'CAD', 40, 'Sample', 'Sample duties', 1, current_date + 60, 12, 'sample-stream', 'SET_UP', 'seed:corpf');
  insert into corp_position (firm_id, case_id, sequence, status, linked_case_id) values ('${FA}', '${E1}', 1, 'CASE_LINKED', '${W1.id}');
  insert into corp_case_link (firm_id, from_case_id, to_case_id, kind, created_by) values ('${FA}', '${E1}', '${W2.id}', 'WORKER_PERMIT', 'seed:corpf');
  set session_replication_role = origin;`);
const numberOf = (id: string) => sql(`select case_number from runtime_case where id = '${id}'`);
const N = { I1: numberOf(I1.id), I2: numberOf(I2.id), W1: numberOf(W1.id), W2: numberOf(W2.id), J1: numberOf(J1.id), E1: numberOf(E1), E2: numberOf(E2) };
const CORPORATE = [N.E1, N.E2, N.W1, N.W2, N.J1], INDIVIDUAL = [N.I1, N.I2];
// The database's own counts, by the rule's words (never by the API's filter).
const CORP_CASE = `(exists (select 1 from case_client k where k.id = c.client_id and k.display_kind = 'COMPANY') or exists (select 1 from corp_job j where j.case_id = c.id)
  or exists (select 1 from corp_position p where p.linked_case_id = c.id) or exists (select 1 from corp_case_link l where l.to_case_id = c.id and l.kind = 'WORKER_PERMIT'))`;
const caseCount = (kind: "all" | "individual" | "corporate") => Number(sql(`select count(*) from runtime_case c where c.firm_id = '${FA}' and ${kind === "all" ? "true" : kind === "corporate" ? CORP_CASE : `not ${CORP_CASE}`}`));
const clientCount = (kind: "all" | "individual" | "corporate") => Number(sql(`select count(*) from case_client where workspace_id = '${WS}' and firm_key = 'sample-firm' and ${kind === "all" ? "true" : kind === "corporate" ? "display_kind = 'COMPANY'" : "display_kind <> 'COMPANY'"}`));
const CASES = { all: caseCount("all"), individual: caseCount("individual"), corporate: caseCount("corporate") };
const CLIENTS = { all: clientCount("all"), individual: clientCount("individual"), corporate: clientCount("corporate") };
ok("CORP-FILTERS setup: the Sample firm holds 2 Company clients and 5 corporate cases (the LMIA file, a company's case, two linked worker cases, a Person's case holding an LMIA job) beside individual ones, all on one page",
  !!FA && !!SUB && !!OLD_PLAN && Object.values(N).every(Boolean) && CASES.corporate === 5 && CASES.individual >= 2 && CASES.all === CASES.individual + CASES.corporate && CASES.all <= 50
  && CLIENTS.corporate === 2 && CLIENTS.individual >= 5 && CLIENTS.all === CLIENTS.individual + CLIENTS.corporate && CLIENTS.all <= 50, { CASES, CLIENTS, N });

// The plans this check moves the Sample firm between: corporate on (5 cases) and corporate off (0). Put back at the end.
const PLAN_ON = randomUUID(), PLAN_OFF = randomUUID();
write(`insert into platform_plan (id, code, name, seats_limit) values ('${PLAN_ON}', 'corpf-on-${run}', 'Sample With Corporate', 50), ('${PLAN_OFF}', 'corpf-off-${run}', 'Sample Individual Only', 50);
  insert into platform_plan_limit (plan_id, metric, limit_value) values ('${PLAN_ON}', 'ACTIVE_INDIVIDUAL_CASES', null), ('${PLAN_ON}', 'ACTIVE_CORPORATE_CASES', 5), ('${PLAN_ON}', 'STORAGE_MB', null),
    ('${PLAN_OFF}', 'ACTIVE_INDIVIDUAL_CASES', null), ('${PLAN_OFF}', 'ACTIVE_CORPORATE_CASES', 0), ('${PLAN_OFF}', 'STORAGE_MB', null)`);
const plan = (id: string) => write(`update platform_subscription set plan_id = '${id}' where id = '${SUB}'`);

const email = sql(`select email from platform_staff where actor_id = '${officer}' limit 1`);
const session = await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: "sample-firm", email, secondStep: true }) });
const TOKEN = ((await session.json().catch(() => null)) as { token?: string } | null)?.token;
if (!TOKEN) { console.error("STOP  local sign-in refused (start the copy with PLATFORM_IDENTITY=local)"); process.exit(2); }
// DW7's at-risk cases: a government step due three days ago on one worker's case and on one individual case, swept.
const OWNER = ((await (await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: "sample-firm", actorId: "user-R", secondStep: true }) })).json().catch(() => null)) as { token?: string } | null)?.token;
const owner = async (method: string, path: string, body?: unknown) => { const r = await fetch(`${BASE}/api${path}`, { method, headers: { "content-type": "application/json", authorization: `Bearer ${OWNER}` }, body: body === undefined ? undefined : JSON.stringify(body) }); return { status: r.status, body: await r.json().catch(() => null) }; };
const switches = await owner("GET", "/platform/firm-switches");
if ((switches.body?.switches ?? []).some((x: { name: string; on: boolean }) => x.name === "at-risk-marks" && !x.on)) await owner("PUT", "/platform/firm-switches/at-risk-marks", { on: true });
const day = (n: number) => new Date(Date.now() + n * 86_400_000).toISOString().slice(0, 10);
const due = [await owner("POST", `/runtime/cases/${W1.id}/milestones`, { milestoneKey: "biometrics", occurredOn: day(-20), dueOn: day(-3), reference: `CORPF-W-${run}` }), await owner("POST", `/runtime/cases/${I1.id}/milestones`, { milestoneKey: "biometrics", occurredOn: day(-20), dueOn: day(-3), reference: `CORPF-I-${run}` })];
const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DB}`, options: "-c TimeZone=UTC" }) });
await new AtRiskMarks({ db: prisma, jobs: fakeJobs(new FakeClock()), clock: systemClock }).sweep();
await prisma.$disconnect();
const RISK = Number(sql(`select count(distinct case_id) from case_at_risk where firm_id = '${FA}'`));
ok("CORP-FILTERS setup (DW7): one worker's case and one individual case are at risk (a step due three days ago, swept)",
  due.every((d) => d.status < 300) && sql(`select count(*) from case_at_risk where case_id in ('${W1.id}', '${I1.id}')`) === "2", [due.map((d) => d.status), RISK]);
type Ans = { status: number; body: any };   // eslint-disable-line @typescript-eslint/no-explicit-any -- API answers are read loosely, as in the other checks
const staff = async (path: string): Promise<Ans> => { const r = await fetch(`${BASE}/api${path}`, { headers: { authorization: `Bearer ${TOKEN}` } }); return { status: r.status, body: await r.json().catch(() => null) }; };
const cases = (q = "") => call("GET", `/runtime/cases?take=100${q}`, undefined, officer);
const numbers = (a: Ans) => ((a.body?.cases ?? []) as { case_number: string }[]).map((c) => c.case_number);
const kinds = (a: Ans) => [...new Set(((a.body?.clients ?? []) as { display_kind: string }[]).map((c) => c.display_kind))].sort().join(",");

const b = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
let failed: number;
try {
  plan(PLAN_ON);
  // -------------------------------------------------------------------------------------------- the API underneath
  const [cAll, cInd, cCorp] = [await staff("/runtime/clients"), await staff("/runtime/clients?kind=individual"), await staff("/runtime/clients?kind=corporate")];
  ok("CORP-FILTERS DW1 pass (API): the client list's totals are the database's counts for All, Individuals and Corporate, and the plan offers the filter",
    cAll.body?.total === CLIENTS.all && cInd.body?.total === CLIENTS.individual && cCorp.body?.total === CLIENTS.corporate && cAll.body?.corporate_offered === true, [cAll.body?.total, cInd.body?.total, cCorp.body?.total, cAll.body?.corporate_offered]);
  ok("CORP-FILTERS DW1 fail (API): Individuals holds no Company and Corporate holds no Person", kinds(cInd) === "PERSON" && kinds(cCorp) === "COMPANY", [kinds(cInd), kinds(cCorp)]);
  const [kAll, kInd, kCorp] = [await cases(), await cases("&kind=individual"), await cases("&kind=corporate")];
  ok("CORP-FILTERS DW2 pass (API): Corporate is the LMIA file, the company's case, both linked worker cases and the job-only case; the counts are the database's",
    numbers(kCorp).length === CASES.corporate && CORPORATE.every((n) => numbers(kCorp).includes(n)) && numbers(kInd).length === CASES.individual && numbers(kAll).length === CASES.all && kAll.body?.corporate_offered === true, [numbers(kCorp), CASES]);
  ok("CORP-FILTERS DW2 fail (API): no individual case under Corporate, no corporate case under Individuals",
    INDIVIDUAL.every((n) => !numbers(kCorp).includes(n) && numbers(kInd).includes(n)) && CORPORATE.every((n) => !numbers(kInd).includes(n)), [numbers(kInd).length, numbers(kCorp).length]);
  const search = await cases(`&kind=corporate&q=${encodeURIComponent(`Worker-One ${run}`)}`), searchOff = await cases(`&kind=individual&q=${encodeURIComponent(`Worker-One ${run}`)}`);
  ok("CORP-FILTERS DW3 pass+fail (API): the search holds inside the filter (the worker's name finds its case under Corporate, nothing under Individuals)",
    numbers(search).join() === N.W1 && numbers(searchOff).length === 0, [numbers(search), numbers(searchOff)]);
  const byId = await cases(`&kind=corporate&ids=${W1.id},${I1.id}`), byIdAll = await cases(`&ids=${W1.id},${I1.id}`), badIds = await cases("&ids=not-an-id"), manyIds = await cases(`&ids=${Array.from({ length: 101 }, () => W1.id).join(",")}`);
  ok("CORP-FILTERS DW7 pass (API): ids keeps the named cases inside the kind (a worker's and an individual's case asked for: Corporate answers the worker's only; no kind, both)",
    numbers(byId).join() === N.W1 && numbers(byIdAll).length === 2 && [N.W1, N.I1].every((n) => numbers(byIdAll).includes(n)), [numbers(byId), numbers(byIdAll)]);
  ok("CORP-FILTERS DW7 fail (API): ids that are not case ids, or more than 100, are refused 400 in words", badIds.status === 400 && /case ids/.test(JSON.stringify(badIds.body)) && manyIds.status === 400, [badIds.status, manyIds.status]);
  const badCase = await cases("&kind=company"), badClient = await staff("/runtime/clients?kind=company"), twice = await cases("&kind=corporate&kind=individual");
  ok("CORP-FILTERS DW5 fail: a kind the lists do not know is refused 400 in words on both lists, and a kind given twice on the case list",
    badCase.status === 400 && /individual or corporate/.test(JSON.stringify(badCase.body)) && badClient.status === 400 && /individual or corporate/.test(JSON.stringify(badClient.body)) && twice.status === 400, [badCase.status, badClient.status, twice.status, badClient.body?.detail]);

  // -------------------------------------------------------------------------------------------- the browser
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "light", reducedMotion: "reduce" });
  // One sign-in for the browser and the API reads (a second sign-in of the same person would end the first).
  await ctx.addInitScript((x) => { sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: x.token, expiresAt: Date.now() + 3_600_000 })); localStorage.setItem("xr-actor", x.actor); }, { token: TOKEN, actor: officer });
  const p = await ctx.newPage();
  const errors: string[] = []; p.on("pageerror", (e) => errors.push(String(e)));
  const axe = async (name: string, page: Page = p) => {
    const r = await new AxeBuilder({ page }).include("main").withTags(TAGS).analyze();
    ok(`${name}: axe finds no WCAG A/AA violation`, r.violations.length === 0, r.violations.map((v) => `${v.id}: ${v.nodes[0]?.target?.join(" ")}`).join(" | ") || undefined);
  };
  const choice = (k: "all" | "individual" | "corporate") => p.locator(`[data-kind-filter-choice="${k}"]`);
  const pressed = async () => (await p.locator("[data-kind-filter] [aria-pressed=true]").allTextContents()).map((t) => t.trim()).join();
  const kindIn = () => new URL(p.url()).searchParams.get("kind");
  /** Waits until the list's count line reads `text` (the list redraws a moment after the address changes). */
  const count = async (sel: string, text: string) => { await p.locator(sel).filter({ hasText: new RegExp(`^${text}$`) }).waitFor({ timeout: 20_000 }); return (await p.locator(sel).innerText()).trim(); };
  const noSideScroll = () => p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);

  // 1. Clients.
  await p.goto(`${BASE}/clients`);
  await choice("all").waitFor({ timeout: 30_000 });
  const cLabels = (await p.locator("[data-kind-filter] button").allTextContents()).map((t) => t.trim());
  ok("CORP-FILTERS DW1: the Clients list offers All, Individuals and Corporate, All chosen, the address without a kind", cLabels.join("|") === "All|Individuals|Corporate" && (await pressed()) === "All" && kindIn() === null
    && (await p.getByRole("group", { name: "Client type" }).locator("span").first().innerText()) === "Client type", [cLabels, await pressed()]);
  ok("CORP-FILTERS DW1 pass: All counts every client", (await count("[data-client-count]", `${CLIENTS.all} of ${CLIENTS.all} clients shown`)).length > 0);
  await choice("corporate").click();
  const cCorpLine = await count("[data-client-count]", `${CLIENTS.corporate} of ${CLIENTS.corporate} corporate clients shown`);
  const cCorpKinds = [...new Set((await p.locator("[data-client-row] td:nth-child(3)").allTextContents()).map((t) => t.trim()))].join();
  ok("CORP-FILTERS DW1 pass: Corporate shows the two Companies, counted in the count line, and the address holds ?kind=corporate",
    !!cCorpLine && (await p.locator("[data-client-row]").count()) === 2 && (await p.locator("main").innerText()).includes(employer) && (await p.locator("main").innerText()).includes(company2) && kindIn() === "corporate" && (await pressed()) === "Corporate", [cCorpLine, kindIn()]);
  ok("CORP-FILTERS DW1 fail: no Person is listed under Corporate", cCorpKinds === "Company", cCorpKinds);
  await p.screenshot({ path: join(SHOTS, "01-clients-corporate-1440.png") });
  await axe("CORP-FILTERS Clients, Corporate chosen, at 1440 px");
  // Keyboard: the filter is reached and worked without a mouse.
  const focused = () => p.evaluate(() => document.activeElement?.getAttribute("data-kind-filter-choice") ?? document.activeElement?.tagName ?? "");
  const seen: string[] = [];
  await choice("individual").focus(); await p.keyboard.press("Enter");
  for (let i = 0; i < 8; i++) { seen.push(await focused()); await p.waitForTimeout(40); }   // while the list reloads
  const cIndLine = await count("[data-client-count]", `${CLIENTS.individual} of ${CLIENTS.individual} individual clients shown`);
  const cIndKinds = [...new Set((await p.locator("[data-client-row] td:nth-child(3)").allTextContents()).map((t) => t.trim()))].join();
  ok("CORP-FILTERS DW1 pass (keyboard): Enter on Individuals shows the Persons with their count, ?kind=individual", !!cIndLine && kindIn() === "individual" && (await pressed()) === "Individuals", [cIndLine, kindIn()]);
  ok("CORP-FILTERS DW6 pass (breaker M1): on Clients the chosen filter keeps the focus while the list reloads and after, and the filter never leaves the page",
    seen.every((x) => x === "individual") && (await focused()) === "individual", seen);
  ok("CORP-FILTERS DW1 fail: no Company is listed under Individuals", cIndKinds === "Person" && !(await p.locator("main").innerText()).includes(employer), cIndKinds);
  // The address round trip: a linked address opens filtered; All drops the kind; an unknown kind reads as All.
  await p.goto(`${BASE}/clients?kind=corporate`);
  ok("CORP-FILTERS DW3 pass: a linked Clients address (?kind=corporate) opens filtered with Corporate pressed",
    !!(await count("[data-client-count]", `${CLIENTS.corporate} of ${CLIENTS.corporate} corporate clients shown`)) && (await pressed()) === "Corporate" && kindIn() === "corporate");
  await p.reload();
  ok("CORP-FILTERS DW3 pass: a reload keeps the choice", !!(await count("[data-client-count]", `${CLIENTS.corporate} of ${CLIENTS.corporate} corporate clients shown`)) && (await pressed()) === "Corporate");
  await p.locator("[data-client-search]").fill(employer);
  const cSearch = await count("[data-client-count]", `1 of 1 corporate client shown for "${employer}"`);
  ok("CORP-FILTERS DW3 pass: a search under Corporate keeps both in the address", !!cSearch && kindIn() === "corporate" && new URL(p.url()).searchParams.get("q") === employer, p.url());
  await p.locator("[data-client-search]").fill(`Individual-One ${run}`);
  await p.locator("[data-clients-list]").getByText(`No corporate client matches "Individual-One ${run}"`).waitFor({ timeout: 20_000 });
  ok("CORP-FILTERS DW3 fail: a Person's name finds nothing under Corporate, said in words", (await p.locator("[data-client-row]").count()) === 0);
  await p.locator("[data-client-search]").fill("");
  await count("[data-client-count]", `${CLIENTS.corporate} of ${CLIENTS.corporate} corporate clients shown`);
  await choice("all").click();
  ok("CORP-FILTERS DW3 pass: All drops the kind from the address and counts every client", !!(await count("[data-client-count]", `${CLIENTS.all} of ${CLIENTS.all} clients shown`)) && kindIn() === null && !p.url().includes("kind"), p.url());
  await p.goto(`${BASE}/clients?kind=company`);
  ok("CORP-FILTERS DW3 fail: an address with a kind the filter does not know shows every client, All pressed", !!(await count("[data-client-count]", `${CLIENTS.all} of ${CLIENTS.all} clients shown`)) && (await pressed()) === "All");

  // 2. Cases.
  const rowsShown = async () => (await p.locator("tr[data-case-row]").evaluateAll((rs) => rs.map((r) => r.getAttribute("data-case-row") ?? "")));
  await p.goto(`${BASE}/cases`);
  await choice("all").waitFor({ timeout: 30_000 });
  const kLabels = (await p.locator("[data-kind-filter] button").allTextContents()).map((t) => t.trim());
  ok("CORP-FILTERS DW2: the Cases list offers All, Individuals and Corporate, All chosen", kLabels.join("|") === "All|Individuals|Corporate" && (await pressed()) === "All" && !!(await count("[data-case-count]", `${CASES.all} cases shown`))
    && (await p.getByRole("group", { name: "Case type" }).count()) === 1 && (await p.getByRole("group", { name: "Show" }).count()) === 1, kLabels);
  await choice("corporate").click();
  const kCorpLine = await count("[data-case-count]", `${CASES.corporate} corporate cases shown`), corpRows = await rowsShown();
  ok("CORP-FILTERS DW2 pass: Corporate shows the employer's file, the company's case, both linked worker cases and the job-only case, counted, ?kind=corporate",
    !!kCorpLine && corpRows.length === 5 && CORPORATE.every((n) => corpRows.includes(n)) && kindIn() === "corporate" && (await pressed()) === "Corporate", corpRows);
  ok("CORP-FILTERS DW2 fail: no individual case is listed under Corporate", INDIVIDUAL.every((n) => !corpRows.includes(n)), corpRows);
  await p.screenshot({ path: join(SHOTS, "02-cases-corporate-1440.png") });
  await axe("CORP-FILTERS Cases, Corporate chosen, at 1440 px");
  const seenCases: string[] = [];
  await choice("individual").focus(); await p.keyboard.press("Space");
  for (let i = 0; i < 8; i++) { seenCases.push(await focused()); await p.waitForTimeout(40); }
  const kIndLine = await count("[data-case-count]", `${CASES.individual} individual cases shown`), indRows = await rowsShown();
  ok("CORP-FILTERS DW2 pass (keyboard): Space on Individuals shows the individual cases, counted, ?kind=individual", !!kIndLine && indRows.length === CASES.individual && INDIVIDUAL.every((n) => indRows.includes(n)) && kindIn() === "individual", indRows.length);
  ok("CORP-FILTERS DW6 pass (breaker M1): on Cases the chosen filter keeps the focus while the list reloads and after", seenCases.every((x) => x === "individual") && (await focused()) === "individual", seenCases);
  ok("CORP-FILTERS DW2 fail: no employer's file or linked worker case is listed under Individuals", CORPORATE.every((n) => !indRows.includes(n)), indRows.length);
  await p.goto(`${BASE}/cases?kind=corporate&q=${encodeURIComponent(`Worker-Two ${run}`)}`);
  const linked = await count("[data-case-count]", `1 corporate case shown for "Worker-Two ${run}"`);
  ok("CORP-FILTERS DW3 pass: a linked Cases address with a kind and a search opens on exactly that case (the worker linked by a case link), Corporate pressed",
    !!linked && (await rowsShown()).join() === N.W2 && (await pressed()) === "Corporate" && (await p.locator("[data-case-search]").inputValue()) === `Worker-Two ${run}`, await rowsShown());
  await p.goto(`${BASE}/cases?kind=individual&q=${encodeURIComponent(`Worker-Two ${run}`)}`);
  await p.getByText(`No individual case matches "Worker-Two ${run}"`).waitFor({ timeout: 20_000 });
  ok("CORP-FILTERS DW3 fail: the same search under Individuals finds nothing, said in words", (await rowsShown()).length === 0);
  await p.goto(`${BASE}/cases?kind=corporate`); await count("[data-case-count]", `${CASES.corporate} corporate cases shown`);
  await choice("all").click();
  ok("CORP-FILTERS DW3 pass: All drops the kind from the Cases address and counts every case", !!(await count("[data-case-count]", `${CASES.all} cases shown`)) && kindIn() === null, p.url());
  // At risk under a kind (breaker M2, m1): the list and the button's count are that kind's at-risk cases.
  const riskRows = async () => p.locator("[data-at-risk-row]").evaluateAll((rs) => rs.map((r) => r.getAttribute("data-at-risk-row") ?? ""));
  const riskButton = async () => (await p.locator("[data-case-filter-at-risk]").innerText()).replace(/\s+/g, " ").trim();   // the count keeps its own room (m4)
  const idReads: string[] = [];
  p.on("request", (r) => { const u = new URL(r.url()); if (u.pathname === "/api/runtime/cases" && u.searchParams.has("ids")) idReads.push(u.search); });
  await p.goto(`${BASE}/cases?filter=at-risk&kind=corporate`);
  const riskCorp = await count("[data-at-risk-count]", "1 at-risk corporate case shown");
  await p.locator("[data-case-filter-at-risk]").filter({ hasText: "At risk (1)" }).waitFor({ timeout: 20_000 });
  ok("CORP-FILTERS DW7 pass: At risk under Corporate lists the worker's at-risk case only, and the At-risk button counts 1", !!riskCorp && (await riskRows()).join() === N.W1 && (await riskButton()) === "At risk (1)", [await riskRows(), await riskButton()]);
  ok("CORP-FILTERS DW7 fail: the individual at-risk case is not listed under Corporate, and the cases are asked for by id (no walk through the firm's cases)",
    !(await riskRows()).includes(N.I1) && idReads.length >= 1 && idReads.length <= 2 && idReads.every((u) => u.includes("kind=corporate")), idReads.length);
  await choice("all").click();
  await count("[data-at-risk-count]", `${RISK} at-risk cases shown`);
  await p.locator("[data-case-filter-at-risk]").filter({ hasText: `At risk (${RISK})` }).waitFor({ timeout: 20_000 });
  const allRisk = await riskRows();
  ok("CORP-FILTERS DW7 pass: with All chosen the At-risk list and its button count every kind's at-risk cases again", RISK >= 2 && [N.W1, N.I1].every((n) => allRisk.includes(n)) && (await riskButton()) === `At risk (${RISK})`, await riskButton());
  // 375 px: the filter wraps under the search; the page does not scroll sideways.
  await p.setViewportSize({ width: 375, height: 800 });
  await p.goto(`${BASE}/cases?kind=corporate`); await count("[data-case-count]", `${CASES.corporate} corporate cases shown`);
  const narrowCases = await noSideScroll();
  await p.screenshot({ path: join(SHOTS, "03-cases-corporate-375.png") });
  await p.goto(`${BASE}/clients?kind=corporate`); await count("[data-client-count]", `${CLIENTS.corporate} of ${CLIENTS.corporate} corporate clients shown`);
  ok("CORP-FILTERS: at 375 px neither list scrolls sideways with the filter shown", narrowCases && (await noSideScroll()) && (await choice("corporate").isVisible()));
  await p.setViewportSize({ width: 1440, height: 900 });

  // 3. A plan without corporate cases: no filter on either list; an address asking for one shows every row.
  plan(PLAN_OFF);
  const offClients = await staff("/runtime/clients"), offCases = await cases();
  const offKindClients = await staff("/runtime/clients?kind=corporate"), offKindCases = await cases("&kind=corporate");
  ok("CORP-FILTERS DW4 fail (API, breaker m2): on that plan a kind filters nothing: both lists answer every row, in one read",
    offKindClients.body?.total === CLIENTS.all && numbers(offKindCases).length === CASES.all && offKindCases.body?.corporate_offered === false, [offKindClients.body?.total, numbers(offKindCases).length]);
  ok("CORP-FILTERS DW4 fail (API): on a plan whose corporate case limit is 0 both lists say the filter is not offered", offClients.body?.corporate_offered === false && offCases.body?.corporate_offered === false, [offClients.status, offClients.body?.corporate_offered, offCases.body?.corporate_offered]);
  await p.goto(`${BASE}/clients`);
  const offClientLine = await count("[data-client-count]", `${CLIENTS.all} of ${CLIENTS.all} clients shown`);
  ok("CORP-FILTERS DW4 fail: on the plan without corporate the Clients list shows no filter and every client", !!offClientLine && (await p.locator("[data-kind-filter]").count()) === 0 && (await p.getByRole("button", { name: "Corporate" }).count()) === 0);
  await p.screenshot({ path: join(SHOTS, "04-clients-no-corporate-plan-1440.png") });
  await p.goto(`${BASE}/clients?kind=corporate`);
  ok("CORP-FILTERS DW4 fail: there, a Clients address asking for Corporate shows every client and loses its kind",
    !!(await count("[data-client-count]", `${CLIENTS.all} of ${CLIENTS.all} clients shown`)) && kindIn() === null && (await p.locator("[data-kind-filter]").count()) === 0, p.url());
  await p.goto(`${BASE}/cases`);
  ok("CORP-FILTERS DW4 fail: on the plan without corporate the Cases list shows no filter and every case", !!(await count("[data-case-count]", `${CASES.all} cases shown`)) && (await p.locator("[data-kind-filter]").count()) === 0);
  await p.goto(`${BASE}/cases?kind=individual`);
  ok("CORP-FILTERS DW4 fail: there, a Cases address asking for a kind shows every case and loses its kind",
    !!(await count("[data-case-count]", `${CASES.all} cases shown`)) && kindIn() === null && (await p.locator("[data-kind-filter]").count()) === 0, p.url());
  plan(PLAN_ON);
  await p.goto(`${BASE}/cases`);
  await choice("corporate").waitFor({ timeout: 30_000 });
  ok("CORP-FILTERS DW4 pass: back on a plan with corporate cases the filter is offered again", (await p.locator("[data-kind-filter]").count()) === 1);
  ok("CORP-FILTERS: the walk raised no page error", errors.length === 0, errors.slice(0, 3));
  failed = summary();
} finally {
  await b.close().catch(() => undefined);
  // Put back: the firm's own plan; this check's plans, links, LMIA file, company cases and clients go.
  trySql(`update platform_subscription set plan_id = '${OLD_PLAN}' where id = '${SUB}'; delete from platform_plan_limit where plan_id in ('${PLAN_ON}', '${PLAN_OFF}'); delete from platform_plan where id in ('${PLAN_ON}', '${PLAN_OFF}');
    set session_replication_role = replica; delete from corp_case_link where from_case_id = '${E1}'; delete from corp_position where case_id = '${E1}'; delete from corp_job where case_id in ('${E1}', '${J1.id}');
    delete from corp_employer_location where id = '${LOC}'; delete from runtime_case where id in ('${E1}', '${E2}'); delete from case_client where id in ('${CO1}', '${CO2}'); set session_replication_role = origin;`);
}
process.exit(failed ? 1 : 0);
