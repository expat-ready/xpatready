// CORP-NAV (R1.80; BACKLOG row CORP-NAV; founder P-1040): the two-plan test. One firm workspace; the Corporate section and
// the employer page exist only when the firm's plan allows corporate cases (the plan's ACTIVE_CORPORATE_CASES limit is
// not 0). The Sample firm is moved onto this check's own two Sample plans in turn (and put back at the end), and walked
// as its Owner in a browser at 1440 px, each rule with a pass and a fail:
//   Z  plan with corporate 0: the server says the module is off; the staff menu has no Corporate section (wide and
//      narrow); /corporate/employers and an employer's own address show the not-found body with the address asked; the
//      reads answer 404; a worker's case names no employer.
//   N  plan with corporate on (10): the menu shows Corporate › Employers between "Clients and cases" and "Firm"; the
//      Employers page lists the employer with 2 workers' cases; the employer page lists exactly the two linked worker
//      cases (one by a CASE_LINKED position, one by a WORKER_PERMIT link; a case named by both is listed once) and its
//      filing; each worker case names the employer with a link back to the employer page; a case no file names shows
//      no employer; a person client's id and another firm's staff get 404; a Case officer without agent/case:view.all
//      sees a case that is not theirs by its number only.
//   U  Unlimited (null) counts as on; a firm with no live plan as off (Node, the API).
//   keyboard: Tab reaches Employers and Enter opens it; axe-core: 0 serious or critical on both pages; no sideways scroll
//   at 375; recording mode: the Corporate section stays, the Demo group goes.
// Sample firm, Sample people and Sample plans only; US$0, no model call; live AI off. The employer's file is seeded in
// SQL (CS-98b's route writes a job; no route links a position yet), the two worker cases are opened through the app.
// Screenshots (deviceScaleFactor 1, git-ignored) in product/screens/CORP-NAV/screenshots/. Run from prototype/:
//   zsh studio/tools/isolated.sh corpnav 4442 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_corp_nav_browser.ts 4442 xr_studio_corpnav
import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium, type Browser, type Locator, type Page } from "playwright";
import { client, recorder } from "./runtime/api.ts";
import { CORPORATE_MENU, WORK_MENU, menuPaths, workMenu } from "../web/src/modules/platform/home/release-one-menu.ts";
import { groupOf, navSections, placeCrumb } from "../web/src/modules/platform/nav-config.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
import shell from "./lib/shell.cjs"; // UI-SHELL-TESTS: the shell's moving parts, read in one place
const { staffMenu, openPhoneMenu } = shell;
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const [PORT, DBNAME] = [Number(process.argv[2] ?? 4442), process.argv[3] ?? "xr_studio_corpnav"];
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`, STUDIO = join(import.meta.dirname, "..");
const SHOTS = join(STUDIO, "..", "..", "product", "screens", "CORP-NAV", "screenshots"); mkdirSync(SHOTS, { recursive: true });
const { call, sql } = client(PORT, DBNAME);
const { ok, summary } = recorder();

// ------------------------------------------------------------------------------------------------ the menu rule in Node
// BASICS-SWEEP-ROLES R-1: a keyed Work entry (Web form, the Firm group's) shows only to its key's holder: the person here holds them.
const groups = (corporate: boolean) => navSections(WORK_MENU.flatMap((l) => (l.key ? [l.key] : [])), [], workMenu(corporate)).map((s) => s.group.id);
ok("CORP-NAV menu pass: with the module on, the Work list gains the Corporate group, after Clients and cases", JSON.stringify(groups(true)) === JSON.stringify(["work", "clients", "corporate", "firm"]), groups(true));
ok("CORP-NAV menu fail: with the module off there is no Corporate group and the list is today's Work list unchanged", !groups(false).includes("corporate") && workMenu(false) === WORK_MENU && CORPORATE_MENU.every((l) => !WORK_MENU.some((w) => w.to === l.to)), groups(false));
ok("CORP-NAV menu: the Employers address is one the route check reads, and its crumb trail starts \"Corporate\" (an employer's page too)",
  menuPaths().includes("/corporate/employers") && groupOf("/corporate/employers")?.label === "Corporate" && JSON.stringify(placeCrumb("/corporate/employers/abc")) === JSON.stringify({ label: "Corporate", to: "/corporate/employers" }));

// ------------------------------------------------------------------------------------------------ the copy
type Ans = { status: number; body: any; text: string };   // eslint-disable-line @typescript-eslint/no-explicit-any -- API answers are read loosely, as in the other checks
const api = async (t: string | null, method: string, path: string, body?: unknown): Promise<Ans> => {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { "content-type": "application/json", ...(t ? { authorization: `Bearer ${t}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await r.text(); let j: unknown = null; try { j = JSON.parse(text); } catch { /* not JSON */ }
  return { status: r.status, body: j, text };
};
const signIn = async (firmKey: string, actorId: string): Promise<string> => {
  const r = await api(null, "POST", "/platform/session/local", { firmKey, actorId, secondStep: true });
  if (!r.body?.token) { console.error(`STOP  local sign-in refused for ${actorId} (start the copy with PLATFORM_IDENTITY=local): ${r.text.slice(0, 300)}`); process.exit(2); }
  return r.body.token as string;
};

await api(null, "GET", "/platform/me");   // the app seeds the Sample firms at start; this only waits for it
const comboId = (key: string) => sql(`select c.id from combination c where c.combination_key='${key}' and exists (select 1 from config_release r where r.combination_id=c.id)`);
if (!comboId("vv.single")) { const l = await call("POST", "/demo/load", { sample: "configured" }, "user-A"); if (l.status >= 300) { console.error("STOP  the configured checkpoint did not load", l.status); process.exit(2); } }
const VV = comboId("vv.single");
const FA = sql(`select id from platform_firm where key = 'sample-firm'`), FB = sql(`select id from platform_firm where key = 'sample-solo'`);
const SUB = sql(`select id from platform_subscription where firm_id = '${FA}' and status <> 'ENDED'`), OLD_PLAN = SUB ? sql(`select plan_id from platform_subscription where id = '${SUB}'`) : "";
const SUB_B = sql(`select id from platform_subscription where firm_id = '${FB}' and status <> 'ENDED'`), OLD_PLAN_B = SUB_B ? sql(`select plan_id from platform_subscription where id = '${SUB_B}'`) : "";
if (!VV || !FA || !FB || !SUB || !SUB_B) { console.error("STOP  the copy lacks the Sample firms, their live subscriptions or the configured checkpoint", { VV, FA, FB, SUB, SUB_B }); process.exit(2); }

// The check's own Sample plans: corporate 0, corporate 10, corporate Unlimited (null).
const tag = Date.now().toString(36), ZERO = randomUUID(), TEN = randomUUID(), FREE = randomUUID();
const plan = (id: string, code: string, name: string, corporate: number | null) => `insert into platform_plan (id, code, name, seats_limit) values ('${id}', '${code}-${tag}', '${name}', 50);
  insert into platform_plan_limit (plan_id, metric, limit_value) values ('${id}', 'ACTIVE_INDIVIDUAL_CASES', 50), ('${id}', 'ACTIVE_CORPORATE_CASES', ${corporate === null ? "null" : corporate}), ('${id}', 'STORAGE_MB', null);`;
sql(`${plan(ZERO, "corpnav-zero", "Sample Individuals", 0)} ${plan(TEN, "corpnav-ten", "Sample Corporate", 10)} ${plan(FREE, "corpnav-free", "Sample Corporate Unlimited", null)}`);
const onPlan = (planId: string, sub = SUB) => sql(`update platform_subscription set plan_id = '${planId}' where id = '${sub}'`);
onPlan(TEN); onPlan(TEN, SUB_B);

// Two worker cases and one unrelated case, opened through the app as the Case officer; then the employer and its file in SQL.
const firm = await call("GET", "/runtime/firm", undefined, "user-O");
const rep = (firm.body?.users ?? []).find((u: { duties: string[] }) => u.duties.includes("representative"))?.id;
const open = async (name: string) => {
  const r = await call("POST", "/runtime/cases", { combinationId: VV, clientActor: "user-P", principal: { displayName: name }, ...(rep ? { representative: rep, caseOfficers: ["user-O"] } : {}) }, "user-O");
  if (r.status !== 201 || !r.body?.id) { console.error("STOP  a Sample case did not open", r.status, JSON.stringify(r.body).slice(0, 300)); process.exit(2); }
  return { id: r.body.id as string, number: sql(`select case_number from runtime_case where id = '${r.body.id}'`), client: sql(`select client_id from runtime_case where id = '${r.body.id}'`) };
};
const W1 = await open("Sample Worker One"), W2 = await open("Sample Worker Two"), OTHER = await open("Sample Person Three");
const WS = sql(`select workspace_id from runtime_case where id = '${W1.id}'`);
const EMPLOYER = randomUUID(), FILE = randomUUID(), CMB = randomUUID(), LOC = randomUUID(), CO = randomUUID(), EMPLOYER_NAME = "Sample Employer Ltd", FILE_NUMBER = "C-2026-90001";
// Break m1, m6: a second employer with a 120-character name with no space, whose later filing names worker case two as well.
const EMPLOYER2 = randomUUID(), FILE2 = randomUUID(), LOC2 = randomUUID(), CO2 = randomUUID(), EMPLOYER2_NAME = `SampleSecondEmployer${"X".repeat(100)}`, FILE2_NUMBER = "C-2026-90002";
sql(`begin; set local session_replication_role = replica;
  insert into fo_company (id, firm_id, operating_name, normalised_name, created_by, updated_at) values ('${CO}', '${FA}', '${EMPLOYER_NAME}', 'sample employer ltd', 'seed:corpnav', now());
  insert into combination (id, workspace_id, program_def_id, combination_key, label, participants, created_by) values ('${CMB}', '${WS}', '${randomUUID()}', 'corpnav-${tag}', 'Sample employer filing', '[]', 'seed:corpnav');
  insert into case_client (id, workspace_id, firm_key, firm_id, client_number, display_name, display_kind, fo_company_id, created_by) values ('${EMPLOYER}', '${WS}', 'sample-firm', '${FA}', 90001, '${EMPLOYER_NAME}', 'COMPANY', '${CO}', 'seed:corpnav');
  insert into runtime_case (id, workspace_id, combination_id, client_actor_id, created_by, case_number, client_id, firm_key, firm_id, status) values ('${FILE}', '${WS}', '${CMB}', 'user-P', 'seed:corpnav', '${FILE_NUMBER}', '${EMPLOYER}', 'sample-firm', '${FA}', 'OPEN');
  insert into corp_employer_location (id, firm_id, client_id, label, address, province, created_by) values ('${LOC}', '${FA}', '${EMPLOYER}', 'Sample site', 'Sample address', 'ON', 'seed:corpnav');
  insert into corp_job (firm_id, case_id, location_id, occupation_ref, hourly_wage_minor, wage_currency, hours_per_week, overtime_rule, duties, positions_requested, expected_start, duration_months, stream, current_step, created_by)
    values ('${FA}', '${FILE}', '${LOC}', 'sample-occupation', 3000, 'CAD', 40, 'Sample', 'Sample duties', 3, current_date + 60, 12, 'sample-stream', 'WORKERS_PERMITS', 'seed:corpnav');
  insert into corp_position (firm_id, case_id, sequence, status, linked_case_id) values ('${FA}', '${FILE}', 1, 'CASE_LINKED', '${W1.id}'), ('${FA}', '${FILE}', 2, 'APPROVED', null), ('${FA}', '${FILE}', 3, 'REQUESTED', null);
  insert into corp_case_link (firm_id, from_case_id, to_case_id, kind, created_by) values ('${FA}', '${FILE}', '${W2.id}', 'WORKER_PERMIT', 'seed:corpnav'), ('${FA}', '${FILE}', '${W1.id}', 'WORKER_PERMIT', 'seed:corpnav'),
    ('${FA}', '${FILE}', '${OTHER.id}', 'STREAM_CHANGED', 'seed:corpnav');
  insert into fo_company (id, firm_id, operating_name, normalised_name, created_by, updated_at) values ('${CO2}', '${FA}', '${EMPLOYER2_NAME}', '${EMPLOYER2_NAME.toLowerCase()}', 'seed:corpnav', now());
  insert into case_client (id, workspace_id, firm_key, firm_id, client_number, display_name, display_kind, fo_company_id, created_by) values ('${EMPLOYER2}', '${WS}', 'sample-firm', '${FA}', 90002, '${EMPLOYER2_NAME}', 'COMPANY', '${CO2}', 'seed:corpnav');
  insert into runtime_case (id, workspace_id, combination_id, client_actor_id, created_by, case_number, client_id, firm_key, firm_id, status, created_at) values ('${FILE2}', '${WS}', '${CMB}', 'user-P', 'seed:corpnav', '${FILE2_NUMBER}', '${EMPLOYER2}', 'sample-firm', '${FA}', 'OPEN', now() + interval '1 minute');
  insert into corp_employer_location (id, firm_id, client_id, label, address, province, created_by) values ('${LOC2}', '${FA}', '${EMPLOYER2}', 'Sample site two', 'Sample address', 'ON', 'seed:corpnav');
  insert into corp_job (firm_id, case_id, location_id, occupation_ref, hourly_wage_minor, wage_currency, hours_per_week, overtime_rule, duties, positions_requested, expected_start, duration_months, stream, current_step, created_by)
    values ('${FA}', '${FILE2}', '${LOC2}', 'sample-occupation', 3000, 'CAD', 40, 'Sample', 'Sample duties', 1, current_date + 60, 12, 'sample-stream', 'WORKERS_PERMITS', 'seed:corpnav');
  insert into corp_case_link (firm_id, from_case_id, to_case_id, kind, created_by) values ('${FA}', '${FILE2}', '${W2.id}', 'WORKER_PERMIT', 'seed:corpnav');
  commit;`);

const browser: Browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
const errs: string[] = [];
const tab = async (token: string, width: number, recording = false) => {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1, colorScheme: "light", reducedMotion: "reduce" });
  await ctx.addInitScript(([t, rec]) => { sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: t, expiresAt: Date.now() + 3_600_000 })); if (rec) localStorage.setItem("xr-demo-recording", "on"); }, [token, recording] as const);
  const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(e.message)); return p;
};
const hrefs = (box: Locator) => box.locator("a").evaluateAll((as) => as.map((a) => new URL((a as HTMLAnchorElement).href).pathname));
const menuGroups = (box: Locator) => box.locator("nav[data-nav-group]").evaluateAll((ns) => ns.map((n) => n.getAttribute("data-nav-group")));
// UI-4b: below 768 px the menu is in the phone drawer: open it first (openPhoneMenu does nothing where the side column shows).
const menuReady = async (p: Page, box: Locator) => { await p.locator("[data-staff-menu]:visible, [data-menu-button]:visible").first().waitFor({ timeout: 60_000 }); await openPhoneMenu(p); await box.locator("nav[data-nav-group]").first().waitFor({ timeout: 60_000 }); await p.waitForLoadState("networkidle"); };
const serious = async (p: Page) => (await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id} (${v.nodes.length})`);
const path = (p: Page) => new URL(p.url()).pathname;
const E = `/runtime/corporate/employers`;

process.exitCode = 1;   // until the summary says every line passed
try {
  // ============================================================================================== Z: corporate 0
  onPlan(ZERO);
  const ownerZ = await signIn("sample-firm", "user-R");
  const z = { module: await api(ownerZ, "GET", "/runtime/corporate"), list: await api(ownerZ, "GET", E), one: await api(ownerZ, "GET", `${E}/${EMPLOYER}`), ofCase: await api(ownerZ, "GET", `/runtime/cases/${W1.id}/corporate-employer`) };
  ok("CORP-NAV Z pass: on a plan with corporate 0 the server says the module is off", z.module.status === 200 && z.module.body?.on === false, [z.module.status, z.module.body]);
  ok("CORP-NAV Z pass: the employers read and an employer's own read answer 404 NOT_FOUND, naming nothing", z.list.status === 404 && z.one.status === 404 && z.list.body?.code === "NOT_FOUND" && !z.one.text.includes(EMPLOYER_NAME), [z.list.status, z.one.status, z.one.text.slice(0, 200)]);
  ok("CORP-NAV Z pass: a worker's case names no employer while the module is off", z.ofCase.status === 200 && z.ofCase.body?.employer === null, [z.ofCase.status, z.ofCase.body]);
  for (const width of [1440, 375]) {
    const p = await tab(ownerZ, width);
    const box = staffMenu(p, { narrow: width < 768 });
    await p.goto(`${BASE}/home`); await menuReady(p, box);
    const g = await menuGroups(box), h = await hrefs(box);
    ok(`CORP-NAV Z pass (${width} px): the staff menu has no Corporate section and no Employers link`, !g.includes("corporate") && !h.some((x) => x.startsWith("/corporate")) && g.includes("clients") && !/Corporate|Employers/.test(await box.innerText()), { g, h: h.filter((x) => x.startsWith("/corporate")) });
    if (width === 1440) await p.screenshot({ path: join(SHOTS, "zero-home-1440.png") });
    await p.context().close();
  }
  {
    const p = await tab(ownerZ, 1440);
    for (const [what, address] of [["the Employers address", "/corporate/employers"], ["the employer's own address", `/corporate/employers/${EMPLOYER}`]] as const) {
      await p.goto(`${BASE}${address}`); await p.locator("[data-not-found]").waitFor({ timeout: 60_000 });
      const body = await p.locator("main, body").first().innerText();
      ok(`CORP-NAV Z pass: ${what} shows the not-found body with the address asked, inside the staff frame, and nothing of the employer`,
        (await p.locator("[data-not-found] h1").innerText()) === "Page not found" && (await p.locator("[data-not-found-address]").innerText()) === address && (await staffMenu(p).count()) === 1
        && !body.includes(EMPLOYER_NAME) && (await p.locator("[data-employers-page], [data-employer-page]").count()) === 0 && (await p.title()).startsWith("Page not found"), body.slice(0, 200));
    }
    await p.screenshot({ path: join(SHOTS, "zero-not-found-1440.png") });
    await p.goto(`${BASE}/cases/${W1.id}`); await p.locator('[data-case-section="overview"]').waitFor({ timeout: 90_000 }); await p.waitForLoadState("networkidle");
    ok("CORP-NAV Z pass: the worker's case page shows no employer line", (await p.locator("[data-case-employer]").count()) === 0 && !(await p.locator('[data-case-section="overview"]').innerText()).includes(EMPLOYER_NAME));
    await p.context().close();
  }

  // ============================================================================================== N: corporate on
  onPlan(TEN);
  const owner = await signIn("sample-firm", "user-R"), solo = await signIn("sample-solo", "user-S");
  const n = { module: await api(owner, "GET", "/runtime/corporate"), list: await api(owner, "GET", E), one: await api(owner, "GET", `${E}/${EMPLOYER}`) };
  ok("CORP-NAV Z fail / N pass: on a plan with corporate 10 the server says the module is on and the employers read answers", n.module.body?.on === true && n.list.status === 200 && n.one.status === 200, [n.module.body, n.list.status, n.one.status]);
  const row = (n.list.body?.employers ?? []).find((e: { id: string }) => e.id === EMPLOYER);
  ok("CORP-NAV N pass: the employers read lists the employer with 1 filing and 2 workers' cases (a case named by a position and by a link counts once)", row?.name === EMPLOYER_NAME && row?.filings === 1 && row?.worker_cases === 2 && row?.number === "CL-90001", row);
  const workers: { id: string | null; case_number: string; worker: string | null; can_open: boolean; filing: { case_number: string } }[] = n.one.body?.workers ?? [];
  ok("CORP-NAV N pass: the employer read lists exactly the two linked worker cases, each once, with the worker's name and the filing that names it",
    workers.length === 2 && JSON.stringify(workers.map((w) => w.id).sort()) === JSON.stringify([W1.id, W2.id].sort()) && workers.every((w) => w.can_open && w.filing.case_number === FILE_NUMBER)
    && workers.find((w) => w.id === W1.id)?.worker === "Sample Worker One" && workers.find((w) => w.id === W2.id)?.worker === "Sample Worker Two", workers);
  ok("CORP-NAV N fail: a case the file names only by another kind of link (stream changed) is not a worker's case; an approved position with no case lists nothing",
    !workers.some((w) => w.id === OTHER.id) && !n.one.text.includes(OTHER.number), workers.map((w) => w.case_number));
  const back = { w1: await api(owner, "GET", `/runtime/cases/${W1.id}/corporate-employer`), w2: await api(owner, "GET", `/runtime/cases/${W2.id}/corporate-employer`), other: await api(owner, "GET", `/runtime/cases/${OTHER.id}/corporate-employer`),
    file: await api(owner, "GET", `/runtime/cases/${FILE}/corporate-employer`) };
  ok("CORP-NAV N pass: each worker case names the employer (by the position, by the link)", back.w1.body?.employer?.id === EMPLOYER && back.w2.body?.employer?.id === EMPLOYER && back.w1.body?.employer?.name === EMPLOYER_NAME, [back.w1.body, back.w2.body]);
  const names = (r: Ans) => (r.body?.employers ?? []).map((e: { name: string }) => e.name);
  ok("CORP-NAV N pass (break m6): a case named by two employers' filings names both, the older filing's first", JSON.stringify(names(back.w2)) === JSON.stringify([EMPLOYER_NAME, EMPLOYER2_NAME]), names(back.w2));
  ok("CORP-NAV N fail (break m6): a case one employer's filing names lists that employer alone", JSON.stringify(names(back.w1)) === JSON.stringify([EMPLOYER_NAME]), names(back.w1));
  ok("CORP-NAV N fail: a case no file names as a worker's, and the employer's own filing, name no employer", back.other.status === 200 && back.other.body?.employer === null && back.file.body?.employer === null, [back.other.body, back.file.body]);
  const wrong = { person: await api(owner, "GET", `${E}/${W1.client}`), none: await api(owner, "GET", `${E}/${randomUUID()}`), bad: await api(owner, "GET", `${E}/not-an-id`), badCase: await api(owner, "GET", `/runtime/cases/${randomUUID()}/corporate-employer`),
    soloOne: await api(solo, "GET", `${E}/${EMPLOYER}`), soloCase: await api(solo, "GET", `/runtime/cases/${W1.id}/corporate-employer`), soloList: await api(solo, "GET", E), anon: await api(null, "GET", E), anonModule: await api(null, "GET", "/runtime/corporate") };
  ok("CORP-NAV N fail: a person client's id, an unknown id, a malformed id and an unknown case are 404", [wrong.person, wrong.none, wrong.bad, wrong.badCase].every((r) => r.status === 404 && r.body?.code === "NOT_FOUND"), [wrong.person.status, wrong.none.status, wrong.bad.status, wrong.badCase.status]);
  ok("CORP-NAV N fail: another firm's staff (corporate on too) get 404 for this firm's employer and case, and their own list does not hold it",
    wrong.soloOne.status === 404 && wrong.soloCase.status === 404 && wrong.soloList.status === 200 && !wrong.soloList.text.includes(EMPLOYER) && !wrong.soloList.text.includes(EMPLOYER_NAME), [wrong.soloOne.status, wrong.soloCase.status, wrong.soloList.status]);
  ok("CORP-NAV N fail: with no sign-in both reads are refused (401), never answered", wrong.anon.status === 401 && wrong.anonModule.status === 401, [wrong.anon.status, wrong.anonModule.status]);

  // Visibility (AG-7-88): the Case officer without agent/case:view.all sees a case that is not theirs by its number only.
  const role = sql(`select g.role from platform_role_grant g join platform_staff s on s.id = g.staff_id where s.firm_id = '${FA}' and s.actor_id = 'user-O' and g.ended_at is null limit 1`);
  const hadAll = sql(`select count(*) from platform_role_permission where role = '${role}' and permission_key = 'agent/case:view.all'`) === "1";
  sql(`delete from platform_role_permission where role = '${role}' and permission_key = 'agent/case:view.all'; delete from case_team_member where case_id = '${W2.id}'`);
  try {
    const narrow = await signIn("sample-firm", "user-O"), seen = await api(narrow, "GET", `${E}/${EMPLOYER}`);
    const mine = (seen.body?.workers ?? []).find((w: { case_number: string }) => w.case_number === W1.number), notMine = (seen.body?.workers ?? []).find((w: { case_number: string }) => w.case_number === W2.number);
    ok("CORP-NAV N pass (visibility): a Case officer who sees only their own cases gets their own worker case in full", seen.status === 200 && mine?.id === W1.id && mine?.can_open === true && mine?.worker === "Sample Worker One", [seen.status, mine]);
    ok("CORP-NAV N fail (visibility): a worker case that is not theirs is listed by its number only: no id, no name", !!notMine && notMine.id === null && notMine.can_open === false && notMine.worker === null && !seen.text.includes(W2.id) && !seen.text.includes("Sample Worker Two"), notMine);
    const refused = await api(narrow, "GET", `/runtime/cases/${W2.id}/corporate-employer`);
    ok("CORP-NAV N fail (visibility): the employer of a case they may not open is 404, as the case is", refused.status === 404, refused.status);
    const p = await tab(narrow, 1440);
    await p.goto(`${BASE}/corporate/employers/${EMPLOYER}`); await p.locator("[data-worker-case]").first().waitFor({ timeout: 60_000 });
    ok("CORP-NAV N fail (visibility, the page): the case that is not theirs is plain text saying so, never a link", (await p.locator(`[data-worker-case="${W2.number}"] a[data-case-link="${W2.number}"]`).count()) === 0
      && /not shared with you/.test(await p.locator(`[data-worker-case="${W2.number}"]`).innerText()) && (await p.locator(`[data-worker-case="${W1.number}"] a[data-case-link="${W1.number}"]`).count()) === 1);
    await p.context().close();
  } finally {
    if (hadAll) sql(`insert into platform_role_permission (role, permission_key) values ('${role}', 'agent/case:view.all') on conflict do nothing`);
  }

  // The walk, as the Owner at 1440 px: menu → Employers → the employer → a worker's case → back to the employer.
  const p = await tab(owner, 1440);
  await p.goto(`${BASE}/home`); await menuReady(p, staffMenu(p));
  await staffMenu(p).locator('nav[data-nav-group="corporate"]').waitFor({ timeout: 30_000 });
  const g = await menuGroups(staffMenu(p)), corp = staffMenu(p).locator('nav[data-nav-group="corporate"]');
  // UI-3a (concept §2.1 "Collapsible groups"): Corporate starts closed; open it with its header as a person does. My account
  // is the user menu's now, not a side-menu group.
  const corpToggle = corp.locator('[data-nav-group-toggle="closed"]');
  if (await corpToggle.count()) await corpToggle.first().click();
  ok("CORP-NAV N pass: the staff menu shows the Corporate section, after Clients and cases and before Firm, holding Employers once",
    JSON.stringify(g) === JSON.stringify(["work", "clients", "corporate", "firm"]) && (await corp.getAttribute("aria-label")) === "Corporate" && JSON.stringify(await hrefs(corp)) === JSON.stringify(["/corporate/employers"])
    && /^Corporate\s*Employers$/.test((await corp.innerText()).trim()), { g, text: await corp.innerText() });
  await p.screenshot({ path: join(SHOTS, "on-home-1440.png") });
  // Keyboard only: focus the entry before Employers, Tab, Enter.
  // UI-3a: the Corporate group's own open/close button now comes first, so Tab lands on it, then on Employers.
  await staffMenu(p).locator('nav[data-nav-group="clients"] a').last().focus(); await p.keyboard.press("Tab");
  const toggleFirst = await p.evaluate(() => !!document.activeElement?.closest('[data-nav-group="corporate"]') && document.activeElement?.hasAttribute("data-nav-group-toggle"));
  if (toggleFirst) await p.keyboard.press("Tab");
  const focused = await p.evaluate(() => (document.activeElement as HTMLAnchorElement | null)?.getAttribute("href"));
  await p.keyboard.press("Enter"); await p.locator("[data-employers-page] [data-employer-row]").first().waitFor({ timeout: 60_000 });
  ok("CORP-NAV N pass (keyboard): Tab from the last Clients and cases entry reaches Employers and Enter opens the page", toggleFirst && focused === "/corporate/employers" && path(p) === "/corporate/employers", [toggleFirst, focused, path(p)]);
  const line = p.locator(`[data-employer-row="${EMPLOYER}"]`);
  ok("CORP-NAV N pass: the Employers page has one h1 \"Employers\", the menu entry marked current, and the employer's row with its client code, 1 filing and 2 workers' cases",
    (await p.locator("h1").count()) === 1 && (await p.locator("h1").innerText()) === "Employers" && (await corp.locator('a[aria-current="page"]').count()) === 1
    && /Sample Employer Ltd\s+CL-90001\s+1\s+2/.test((await line.innerText()).replace(/\s+/g, " ")), await line.innerText());
  ok("CORP-NAV N (axe): the Employers page has no serious or critical finding", (await serious(p)).length === 0, await serious(p));
  await p.screenshot({ path: join(SHOTS, "on-employers-1440.png") });
  await line.locator("a").click(); await p.locator("[data-worker-case]").first().waitFor({ timeout: 60_000 });
  const rows = await p.locator("[data-worker-case]").evaluateAll((trs) => trs.map((t) => (t as HTMLElement).innerText.replace(/\s+/g, " ").trim()));
  ok("CORP-NAV N pass: the employer page lists the two linked worker cases (number, worker, state, the filing), and its one filing",
    path(p) === `/corporate/employers/${EMPLOYER}` && (await p.locator("h1").innerText()) === EMPLOYER_NAME && rows.length === 2
    && rows.some((r) => r === `${W1.number} Sample Worker One Open ${FILE_NUMBER}`) && rows.some((r) => r === `${W2.number} Sample Worker Two Open ${FILE_NUMBER}`)
    && (await p.locator("[data-employer-filing]").count()) === 1 && /2 workers' cases · 1 filing/.test(await p.locator("[data-employer-summary]").innerText()), rows);
  ok("CORP-NAV N fail: the unrelated case is not on the employer page", !(await p.locator("[data-employer-page]").innerText()).includes(OTHER.number));
  ok("CORP-NAV N (axe): the employer page has no serious or critical finding", (await serious(p)).length === 0, await serious(p));
  await p.screenshot({ path: join(SHOTS, "on-employer-1440.png") });
  for (const w of [W1, W2]) {
    await p.goto(`${BASE}/corporate/employers/${EMPLOYER}`); await p.locator(`a[data-case-link="${w.number}"]`).first().waitFor({ timeout: 60_000 });
    await p.locator(`[data-worker-case="${w.number}"] a[data-case-link="${w.number}"]`).click();
    const at = p.locator("[data-case-employer]"); await at.waitFor({ timeout: 90_000 });
    const onCase = path(p) === `/cases/${w.id}`, words = (await at.innerText()).replace(/\s+/g, " ").trim();
    const expected = w === W1 ? `Employer: ${EMPLOYER_NAME}` : `Employers: ${EMPLOYER_NAME}, ${EMPLOYER2_NAME}`;
    if (w === W1) await p.screenshot({ path: join(SHOTS, "on-worker-case-1440.png") });
    await at.locator("a").first().click(); await p.locator("[data-worker-case]").first().waitFor({ timeout: 60_000 });
    ok(`CORP-NAV N pass: worker case ${w.number} names its employer in one line ("${expected.slice(0, 60)}") and the link goes back to the employer page`, onCase && words === expected && path(p) === `/corporate/employers/${EMPLOYER}`, [onCase, words, path(p)]);
  }
  await p.goto(`${BASE}/cases/${OTHER.id}`); await p.locator('[data-case-section="overview"]').waitFor({ timeout: 90_000 }); await p.waitForLoadState("networkidle");
  ok("CORP-NAV N fail: a case no employer file names shows no employer line", (await p.locator("[data-case-employer]").count()) === 0);
  await p.goto(`${BASE}/corporate/employers/${W1.client}`); await p.locator("[data-not-found]").waitFor({ timeout: 60_000 });
  ok("CORP-NAV N fail: a person client's id at the employer address is Page not found, even with the module on", (await p.locator("[data-not-found] h1").innerText()) === "Page not found" && (await p.locator("[data-employer-page]").count()) === 0);
  await p.context().close();

  // 375 px and recording mode.
  const small = await tab(owner, 375);
  await small.goto(`${BASE}/corporate/employers/${EMPLOYER}`); await small.locator("[data-worker-case]").first().waitFor({ timeout: 60_000 }); await menuReady(small, staffMenu(small, { narrow: true }));
  ok("CORP-NAV N (375 px): the narrow menu has the Corporate row with Employers, and the employer page does not scroll sideways",
    (await menuGroups(staffMenu(small, { narrow: true }))).includes("corporate") && (await staffMenu(small, { narrow: true }).locator('nav[aria-label="Corporate sections"] a').count()) === 1
    && await small.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  await small.screenshot({ path: join(SHOTS, "on-employer-375.png") });
  // Break m1: the second employer's 120-character name with no space wraps; the page never scrolls sideways.
  for (const [width, tabOf] of [[375, small], [1440, await tab(owner, 1440)]] as const) {
    await tabOf.goto(`${BASE}/corporate/employers/${EMPLOYER2}`); await tabOf.locator(`[data-worker-case="${W2.number}"]`).waitFor({ timeout: 60_000 });
    ok(`CORP-NAV N (break m1, ${width} px): an employer with a 120-character name with no space: the heading wraps, the page does not scroll sideways, and it lists worker case two`,
      (await tabOf.locator("h1").innerText()) === EMPLOYER2_NAME && await tabOf.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1) && (await tabOf.locator("[data-worker-case]").count()) === 1);
    if (width === 1440) { await tabOf.screenshot({ path: join(SHOTS, "on-long-name-1440.png") }); await tabOf.context().close(); }
  }
  await small.context().close();
  const rec = await tab(owner, 1440, true);
  await rec.goto(`${BASE}/corporate/employers`); await rec.locator("[data-employer-row]").first().waitFor({ timeout: 60_000 }); await menuReady(rec, staffMenu(rec));
  const recText = await rec.locator("body").innerText();
  ok("CORP-NAV N (recording mode): the Corporate section stays, the Demo group is gone, and the page carries no demo chrome (no Simulated, Prototype, Stand-in or Acting as)",
    (await menuGroups(staffMenu(rec))).includes("corporate") && (await rec.locator('nav[aria-label="Demo"]').count()) === 0 && !/Simulated|Prototype|Stand-in|Acting as/.test(recText), recText.slice(0, 300));
  await rec.context().close();

  // ============================================================================================== U: Unlimited, and no live plan
  onPlan(FREE);
  const free = await api(owner, "GET", "/runtime/corporate");
  ok("CORP-NAV U pass: Unlimited corporate cases (no number) counts as on", free.body?.on === true, free.body);
  const status = sql(`select status from platform_subscription where id = '${SUB}'`);
  sql(`update platform_subscription set status = 'ENDED' where id = '${SUB}'`);
  try {
    const none = await api(owner, "GET", "/runtime/corporate"), noneList = await api(owner, "GET", E);
    ok("CORP-NAV U fail: a firm with no live plan has no corporate module (off; the employers read 404), or the server refuses the firm outright; never on", (none.status === 200 ? none.body?.on === false : none.status >= 400) && noneList.status >= 400, [none.status, none.body, noneList.status]);
  } finally { sql(`update platform_subscription set status = '${status}' where id = '${SUB}'`); }
  ok("CORP-NAV: no page error in any tab", errs.length === 0, errs.slice(0, 5));
  process.exitCode = summary() ? 1 : 0;
} finally {
  await browser.close();
  // Put the Sample firms back on their own plans and take the check's rows away.
  try {
    sql(`update platform_subscription set plan_id = '${OLD_PLAN}' where id = '${SUB}'; update platform_subscription set plan_id = '${OLD_PLAN_B}' where id = '${SUB_B}';
      set session_replication_role = replica;
      delete from corp_case_link where from_case_id in ('${FILE}', '${FILE2}'); delete from corp_position where case_id = '${FILE}'; delete from corp_job where case_id in ('${FILE}', '${FILE2}'); delete from corp_employer_location where id in ('${LOC}', '${LOC2}');
      delete from runtime_case where id in ('${FILE}', '${FILE2}'); delete from case_client where id in ('${EMPLOYER}', '${EMPLOYER2}'); delete from combination where id = '${CMB}'; delete from fo_company where id in ('${CO}', '${CO2}');
      set session_replication_role = origin;
      delete from platform_plan_limit where plan_id in ('${ZERO}', '${TEN}', '${FREE}'); delete from platform_plan where id in ('${ZERO}', '${TEN}', '${FREE}')`);
  } catch (e) { console.error("clean-up failed (the copy is dropped at stop):", String((e as Error).message).slice(0, 300)); }
}
process.exit();
