// CORP-HIDE-RETAIL (R1.80; founder P-1121, FILM-2-FIRM): the firm switch "We also work for employers", on by default.
// Off hides the five corporate places; on shows them. Walked in a real browser on an isolated copy (its own database and
// port, never :4400), with the API and the database read underneath. Each line has a pass and a fail:
//   H1 on (the default): all five show, at 1440 and 390 px: the menu's Corporate › Employers, the Cases and Clients
//      "Case type" / "Client type" filter, Pipeline's Individual / Corporate switch, a lead's "Engage as: Corporate" and
//      Reports' client type;
//   H2 off: none of the five, at 1440 and 390 px; the server's own answers say so (GET /api/runtime/corporate,
//      corporate_offered on both lists, GET /api/platform/corporate-work offered) and the change wrote one audit line;
//   H3 off is refused (409 CORPORATE_ON_FILE), in words naming what is on file, with a company client on file, and with
//      a corporate prospect on file; the switch stays on and no audit line is written;
//   H4 staff without agent/firm-capability:manage (a Case Officer) get 403 and nothing changes; they still read it;
//   H5 another firm is unaffected: its switch stays on and its Corporate menu still answers on; no line for it;
//   H6 (break M1-M3) nothing that exists is hidden and it is no permission: with the switch off, a company client or a
//      corporate prospect made afterwards (the API, an Engage panel opened before) shows the menus again, and the
//      employer reads answer 200, never 404, whatever the switch;
//   H7 (review I2) Sales / Intake (no agent/case:show) sees Pipeline's Corporate switch and Engage as Corporate when on,
//      neither when off (the same server answer, read from /api/platform/corporate-work);
//   H8 (break m1) while hidden, an old address is ignored: Pipeline's ?type=CORPORATE is dropped (Individual), Reports'
//      clientType=CORPORATE is never sent;
//   H9 (break m3) Settings › Advanced says so when the switch cannot be read, never a silent gap;
//   H3b (Lead 21) a lost corporate prospect is named as lost, and a closed corporate case also keeps the switch on.
// Sample rows only; the rows this check adds are removed at the end and the switch is put back on. US$0, no model call;
// live AI off. Run from prototype/:
//   zsh studio/tools/isolated.sh runtime_corphide 4461 start PLATFORM_IDENTITY=local && tsx studio/tests/check_corp_hide_retail.ts 4461 xr_studio_runtime_corphide
import "reflect-metadata";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { chromium, type Page } from "playwright";
import { seedSampleFirmsFrontOffice } from "../api/src/front-office/firm-seed.ts";
import { seedSampleFirms } from "../api/src/platform/seed-sample-firms.ts";
import { client, recorder } from "./runtime/api.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
import shell from "./lib/shell.cjs";

const PORT = Number(process.argv[2] ?? 0), DB = process.argv[3] ?? "";
if (!PORT || !DB || PORT === 4400 || DB === "xr_studio_demo") { console.log("usage: tsx check_corp_hide_retail.ts <port> <database> (never the demo on :4400)"); process.exit(2); }
const { ok, summary } = recorder();
const { staffMenu } = shell;
const BASE = `http://localhost:${PORT}`;
const sql = (q: string) => client(PORT, DB).sql(q).split("\n").map((l) => l.trim()).find((l) => l && !/^(INSERT|UPDATE|DELETE|SET) ?\d*( \d+)?$/.test(l)) ?? "";
const run = Date.now().toString(36);
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DB}`, options: "-c TimeZone=UTC" }) });
await seedSampleFirms(db); await seedSampleFirmsFrontOffice(db); await db.$disconnect();
const FA = sql(`select id from platform_firm where key = 'sample-firm'`), FS = sql(`select id from platform_firm where key = 'sample-solo'`);

type Ans = { status: number; body: any };   // eslint-disable-line @typescript-eslint/no-explicit-any -- API answers are read loosely, as in the other checks
const signIn = async (firmKey: string, actorId: string) => {
  const r = await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey, actorId, secondStep: true }) });
  const t = ((await r.json().catch(() => null)) as { token?: string } | null)?.token;
  if (!t) { console.error(`STOP  local sign-in refused for ${actorId} (start the copy with PLATFORM_IDENTITY=local)`); process.exit(2); }
  return t;
};
const api = async (token: string, method: string, path: string, body?: unknown): Promise<Ans> => {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
  return { status: r.status, body: await r.json().catch(() => null) };
};
const OWNER = await signIn("sample-firm", "user-R"), OFFICER = await signIn("sample-firm", "user-O"), SOLO = await signIn("sample-solo", "user-S");
const lines = () => Number(sql(`select count(*) from audit_event where firm_id = '${FA}' and action = 'platform.setting.change' and detail->>'key' = 'case_delivery.corporate_work'`));
const stored = (firm: string) => sql(`select value::text from platform_firm_setting where firm_id = '${firm}' and key = 'case_delivery.corporate_work'`);
const lead = (await api(OWNER, "POST", "/front-office/leads", { requestId: randomUUID(), givenNames: `Hide${run}`, familyName: "Sample", email: `corphide.${run}@example.com`, source: "Phone call" })).body?.id as string;
ok("CORP-HIDE-RETAIL setup: the Sample firm has a lead, and no company client, corporate prospect or corporate case of its own yet",
  !!lead && !!FA && !!FS && sql(`select count(*) from case_client where firm_id = '${FA}' and display_kind = 'COMPANY'`) === "0" && sql(`select count(*) from fo_prospect where firm_id = '${FA}' and type = 'CORPORATE'`) === "0", { lead });
await api(OWNER, "PUT", "/platform/corporate-work", { on: true });   // a rerun starts from on

const browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
const errs: string[] = [];
const tab = async (width: number): Promise<Page> => {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1, colorScheme: "light", reducedMotion: "reduce" });
  await ctx.addInitScript((t) => sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: t, expiresAt: Date.now() + 3_600_000 })), OWNER);
  const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(e.message)); return p;
};
/** The five places as the Owner sees them at one width: true where the corporate item shows. */
async function places(width: number) {
  const p = await tab(width), settle = async () => { await p.waitForLoadState("networkidle"); await p.waitForTimeout(300); };
  const menu = staffMenu(p, { narrow: width < 768 });
  // UI-4b (#7786): below 768 px the staff menu is the phone drawer's content; waitForStaffMenu opens it ("Open menu").
  await p.goto(`${BASE}/cases`); await shell.waitForStaffMenu(p, 60_000, { narrow: width < 768 }); await menu.locator("nav[data-nav-group]").first().waitFor({ timeout: 60_000 }); await settle();
  const menuOn = (await menu.locator('a[href="/corporate/employers"]').count()) > 0, casesOn = (await p.locator("[data-kind-filter]").count()) > 0;
  await p.goto(`${BASE}/clients`); await p.getByRole("heading", { level: 1 }).first().waitFor({ timeout: 60_000 }); await settle();
  const clientsOn = (await p.locator("[data-kind-filter]").count()) > 0;
  await p.goto(`${BASE}/front-office/pipeline`); await p.getByRole("heading", { level: 1, name: "Pipeline" }).waitFor({ timeout: 60_000 }); await settle();
  const pipelineOn = (await p.locator("[data-pipeline-switch]").count()) > 0;
  await p.goto(`${BASE}/front-office/leads/${lead}`); await p.getByRole("button", { name: "Engage", exact: true }).waitFor({ timeout: 60_000 }); await settle();
  await p.getByRole("button", { name: "Engage", exact: true }).click(); await p.locator("[data-engage-kind]").waitFor({ timeout: 30_000 });
  const engageOn = (await p.getByRole("radio", { name: /Corporate/ }).count()) > 0, individual = (await p.getByRole("radio", { name: /Individual/ }).count()) === 1;
  await p.goto(`${BASE}/platform/reports`); await p.locator("[data-report-filters]").waitFor({ timeout: 60_000 }); await settle();
  const reportsOn = (await p.locator("[data-report-client-type]").count()) > 0;
  const wide = await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  await p.context().close();
  return { menu: menuOn, cases: casesOn, clients: clientsOn, pipeline: pipelineOn, engage: engageOn, reports: reportsOn, individual, wide };
}
const five = (x: Awaited<ReturnType<typeof places>>) => [x.menu, x.cases && x.clients, x.pipeline, x.engage, x.reports];

process.exitCode = 1;
let ADDED_CLIENT = "", ADDED_PROSPECT = "";
const CLEANUP: string[] = [];
const STAFF_O = sql(`select id from platform_staff where actor_id = 'user-O'`), ROLE_O = sql(`select role from platform_role_grant where staff_id = '${STAFF_O}' and ended_at is null limit 1`);
try {
  // =========================================================================================================== H1 on
  const read0 = await api(OWNER, "GET", "/platform/corporate-work");
  const soloStart = sql(`select count(*) from audit_event where firm_id = '${FS}' and detail->>'key' = 'case_delivery.corporate_work'`);
  ok("CORP-HIDE-RETAIL H1 pass (default): the switch reads on, and corporate is offered; a firm that never set it reads on (the default)",
    read0.status === 200 && read0.body?.on === true && read0.body?.offered === true && read0.body?.label === "We also work for employers" && read0.body?.canChange === true
    && (stored(FS) !== "" || (await api(SOLO, "GET", "/platform/corporate-work")).body?.on === true), read0.body);
  for (const width of [1440, 390]) {
    const x = await places(width);
    ok(`CORP-HIDE-RETAIL H1 pass (${width} px): switched on, all five places show (menu, Cases and Clients filter, Pipeline switch, Engage as Corporate, Reports client type)`, five(x).every(Boolean), x);
    ok(`CORP-HIDE-RETAIL H1 fail (${width} px): switched on, no place is missing and the page has no sideways scroll`, !five(x).some((v) => !v) && !x.wide, x);
  }

  // =========================================================================================================== H4 403
  const before4 = lines();
  const denied = await api(OFFICER, "PUT", "/platform/corporate-work", { on: false }), seen = await api(OFFICER, "GET", "/platform/corporate-work");
  ok("CORP-HIDE-RETAIL H4 pass: a Case Officer (no agent/firm-capability:manage) is refused 403 turning it off", denied.status === 403, [denied.status, denied.body]);
  ok("CORP-HIDE-RETAIL H4 fail: the refusal changed nothing (still on, no audit line) and the Case Officer reads it as not changeable",
    stored(FA) !== "false" && lines() === before4 && seen.status === 200 && seen.body?.on === true && seen.body?.canChange === false, [stored(FA), lines() - before4, seen.body]);

  // =========================================================================================================== H2 off
  const before2 = lines();
  const off = await api(OWNER, "PUT", "/platform/corporate-work", { on: false }), again = await api(OWNER, "PUT", "/platform/corporate-work", { on: false });
  ok("CORP-HIDE-RETAIL H2 pass: the Owner turns it off (200, changed) with one audit line; the same value again changes nothing and writes none",
    off.status === 200 && off.body?.on === false && off.body?.offered === false && off.body?.changed === true && again.body?.changed === false && lines() === before2 + 1 && stored(FA) === "false", [off.status, off.body, again.body, lines() - before2]);
  const [mod, cl, cs] = [await api(OFFICER, "GET", "/runtime/corporate"), await api(OFFICER, "GET", "/runtime/clients"), await client(PORT, DB).call("GET", "/runtime/cases?take=1", undefined, "user-O")]   // the case list reads the persona, as CORP-FILTERS does;
  ok("CORP-HIDE-RETAIL H2 pass (API): the menu's read says off and neither list offers the corporate filter",
    mod.body?.on === false && cl.body?.corporate_offered === false && cs.body?.corporate_offered === false, [mod.body, cl.body?.corporate_offered, cs.status, cs.body?.corporate_offered]);
  for (const width of [1440, 390]) {
    const x = await places(width);
    ok(`CORP-HIDE-RETAIL H2 pass (${width} px): switched off, none of the five places shows`, five(x).every((v) => !v), x);
    ok(`CORP-HIDE-RETAIL H2 fail (${width} px): switched off, the individual work is still there (Engage as Individual) and the page has no sideways scroll`, x.individual && !x.wide, x);
  }

  // =========================================================================================================== H5 other firm
  const solo = await api(SOLO, "GET", "/platform/corporate-work"), soloMod = await api(SOLO, "GET", "/runtime/corporate");
  ok("CORP-HIDE-RETAIL H5 pass: another firm is unaffected: its switch still reads on and its Corporate menu read says on", solo.body?.on === true && solo.body?.offered === true && soloMod.body?.on === true, [solo.body, soloMod.body]);
  ok("CORP-HIDE-RETAIL H5 fail: the other firm got no audit line for the switch during this check and its value is not off (nothing crossed firms)",
    stored(FS) !== "false" && sql(`select count(*) from audit_event where firm_id = '${FS}' and detail->>'key' = 'case_delivery.corporate_work'`) === soloStart, [stored(FS), soloStart]);

  // =========================================================================================================== H3 refused
  await api(OWNER, "PUT", "/platform/corporate-work", { on: true });
  const WS = sql(`select id from workspace order by created_at limit 1`), num = Number(sql(`select coalesce(max(client_number), 0) from case_client where firm_id = '${FA}'`)) + 1;
  ADDED_CLIENT = randomUUID();
  sql(`set session_replication_role = replica; insert into case_client (id, workspace_id, firm_key, firm_id, client_number, display_name, display_kind, created_by, fo_link_pending) values ('${ADDED_CLIENT}', '${WS}', 'sample-firm', '${FA}', ${num}, 'Sample Employer ${run}', 'COMPANY', 'seed:corphide', true); set session_replication_role = origin;`);
  const before3 = lines(), held = await api(OWNER, "PUT", "/platform/corporate-work", { on: false });
  ok("CORP-HIDE-RETAIL H3 pass: with a company client on file, off is refused 409 CORPORATE_ON_FILE in words that name it",
    held.status === 409 && held.body?.code === "CORPORATE_ON_FILE" && /1 company client on file/.test(String(held.body?.detail)) && /nothing that exists is hidden/.test(String(held.body?.detail)), [held.status, held.body]);
  ok("CORP-HIDE-RETAIL H3 fail: the refusal changed nothing: still on, no audit line, the menu's read still on",
    stored(FA) === "true" && lines() === before3 && (await api(OFFICER, "GET", "/runtime/corporate")).body?.on === true, [stored(FA), lines() - before3]);
  sql(`set session_replication_role = replica; delete from case_client where id = '${ADDED_CLIENT}'; set session_replication_role = origin;`); ADDED_CLIENT = "";
  const eng = await api(OWNER, "POST", `/front-office/leads/${lead}/engage/corporate`, { companyName: `Sample Prospect Co ${run}`, newCompany: true });
  ADDED_PROSPECT = String(eng.body?.id ?? "");
  const heldP = await api(OWNER, "PUT", "/platform/corporate-work", { on: false });
  ok("CORP-HIDE-RETAIL H3 pass (prospect): with a corporate prospect on file (and no company client), off is refused in words naming the prospect",
    eng.status < 300 && heldP.status === 409 && /1 corporate prospect on file/.test(String(heldP.body?.detail)) && !/company client/.test(String(heldP.body?.detail)), [eng.status, heldP.status, heldP.body?.detail]);
  ok("CORP-HIDE-RETAIL H3 fail (prospect): still on after the refusal", stored(FA) === "true", stored(FA));
  sql(`set session_replication_role = replica; delete from fo_prospect where id = '${ADDED_PROSPECT}'; set session_replication_role = origin;`); ADDED_PROSPECT = "";

  // =========================================================================================================== H6 never hidden
  const off6 = await api(OWNER, "PUT", "/platform/corporate-work", { on: false });
  const empOff = await api(OFFICER, "GET", "/runtime/corporate/employers");
  ok("CORP-HIDE-RETAIL H6 pass (no permission): switched off with nothing on file, the employer list still answers 200 (the menu only is hidden)",
    off6.status === 200 && empOff.status === 200 && (await api(OFFICER, "GET", "/runtime/corporate")).body?.on === false, [off6.status, empOff.status]);
  const eng6 = await api(OWNER, "POST", `/front-office/leads/${lead}/engage/corporate`, { companyName: `Sample Late Co ${run}`, newCompany: true });
  ADDED_PROSPECT = String(eng6.body?.id ?? "");
  const [mod6, cl6, read6] = [await api(OFFICER, "GET", "/runtime/corporate"), await api(OFFICER, "GET", "/runtime/clients"), await api(OWNER, "GET", "/platform/corporate-work")];
  ok("CORP-HIDE-RETAIL H6 pass (never hidden): a corporate prospect made after the switch went off shows the menus and choices again",
    eng6.status < 300 && mod6.body?.on === true && cl6.body?.corporate_offered === true && read6.body?.on === false && read6.body?.offered === true, [eng6.status, mod6.body, cl6.body?.corporate_offered, read6.body?.offered]);
  const x6 = await places(1440);
  {
    const p = await tab(1440);
    await p.goto(`${BASE}/platform/advanced`); await p.locator("[data-corporate-work]").waitFor({ timeout: 60_000 });
    ok("CORP-HIDE-RETAIL H6 pass (Settings): the row reads Off and says the items are shown anyway while a record is on file (review r2 nit 1)",
      (await p.locator("[data-corporate-work-state]").innerText()) === "Off" && (await p.locator("[data-corporate-work-shown]").count()) === 1);
    ok("CORP-HIDE-RETAIL H6 fail (Settings): the firm switches still count their own two rows only", (await p.locator("[data-firm-switch]").count()) === 2);
    await p.context().close();
  }
  ok("CORP-HIDE-RETAIL H6 fail (never hidden): with that prospect on file and the switch still off, no corporate place is missing at 1440", five(x6).every(Boolean), x6);
  sql(`set session_replication_role = replica; delete from fo_prospect where id = '${ADDED_PROSPECT}'; set session_replication_role = origin;`); ADDED_PROSPECT = "";
  ADDED_CLIENT = randomUUID();
  sql(`set session_replication_role = replica; insert into case_client (id, workspace_id, firm_key, firm_id, client_number, display_name, display_kind, created_by, fo_link_pending) values ('${ADDED_CLIENT}', '${WS}', 'sample-firm', '${FA}', ${num + 1}, 'Sample Late Employer ${run}', 'COMPANY', 'seed:corphide', true); set session_replication_role = origin;`);
  const [emp6, one6] = [await api(OFFICER, "GET", "/runtime/corporate/employers"), await api(OFFICER, "GET", `/runtime/corporate/employers/${ADDED_CLIENT}`)];
  ok("CORP-HIDE-RETAIL H6 fail (no permission): a company client that arrives while the switch is off is listed and opens (200), never 404",
    emp6.status === 200 && JSON.stringify(emp6.body).includes(ADDED_CLIENT) && one6.status === 200 && (await api(OFFICER, "GET", "/runtime/corporate")).body?.on === true, [emp6.status, one6.status]);
  sql(`set session_replication_role = replica; delete from case_client where id = '${ADDED_CLIENT}'; set session_replication_role = origin;`); ADDED_CLIENT = "";
  await api(OWNER, "PUT", "/platform/corporate-work", { on: true });

  // =========================================================================================================== H3b lost, closed
  const eng3 = await api(OWNER, "POST", `/front-office/leads/${lead}/engage/corporate`, { companyName: `Sample Lost Co ${run}`, newCompany: true });
  const lostId = String(eng3.body?.id ?? "");
  CLEANUP.push(`delete from fo_prospect where id = '${lostId}'`);
  sql(`set session_replication_role = replica; update fo_prospect set (lost_reason_id, lost_reason_kind) = (select id, kind from fo_reason where firm_id = '${FA}' and kind = 'PROSPECT_LOST' limit 1) where id = '${lostId}'; set session_replication_role = origin;`);
  const heldL = await api(OWNER, "PUT", "/platform/corporate-work", { on: false });
  ok("CORP-HIDE-RETAIL H3b pass (lost): a lost corporate prospect is named as lost, with where to find it", heldL.status === 409 && /1 lost corporate prospect on file \(Pipeline › Corporate › List, Stage: Lost\)/.test(String(heldL.body?.detail)), [eng3.status, heldL.status, heldL.body?.detail]);
  ok("CORP-HIDE-RETAIL H3b fail (lost): it is not counted as an open prospect", heldL.body?.prospects === 0 && heldL.body?.lostProspects === 1, heldL.body);
  sql(`set session_replication_role = replica; delete from fo_prospect where id = '${lostId}'; set session_replication_role = origin;`);
  const KC = randomUUID();
  CLEANUP.push(`delete from corp_case_link where to_case_id = '${KC}'`, `delete from runtime_case where id = '${KC}'`);
  sql(`set session_replication_role = replica; insert into runtime_case (id, workspace_id, combination_id, client_actor_id, created_by, case_number, client_id, firm_key, firm_id, status, closed_at, close_outcome, closed_reason) values ('${KC}', '${WS}', '${randomUUID()}', 'user-P', 'seed:corphide', 'C-2099-7${String(Date.now() % 10_000).padStart(4, "0")}', '${randomUUID()}', 'sample-firm', '${FA}', 'CLOSED', now(), 'COMPLETED', 'Sample reason');
    insert into corp_case_link (firm_id, from_case_id, to_case_id, kind, created_by) values ('${FA}', '${randomUUID()}', '${KC}', 'WORKER_PERMIT', 'seed:corphide'); set session_replication_role = origin;`);
  const heldC = await api(OWNER, "PUT", "/platform/corporate-work", { on: false });
  ok("CORP-HIDE-RETAIL H3b pass (closed case): a closed worker case an LMIA file names keeps the switch on, in words", heldC.status === 409 && /1 corporate case on file/.test(String(heldC.body?.detail)), [heldC.status, heldC.body?.detail]);
  ok("CORP-HIDE-RETAIL H3b fail (closed case): still on, and the menu still shows", stored(FA) === "true" && (await api(OFFICER, "GET", "/runtime/corporate")).body?.on === true, stored(FA));
  sql(`set session_replication_role = replica; delete from corp_case_link where to_case_id = '${KC}'; delete from runtime_case where id = '${KC}'; set session_replication_role = origin;`);

  // =========================================================================================================== H7 Sales / Intake
  sql(`update platform_role_grant set role = 'SALES_INTAKE' where staff_id = '${STAFF_O}' and ended_at is null`);
  const SALES = await signIn("sample-firm", "user-O");
  const salesSees = async () => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
    await ctx.addInitScript((t) => sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: t, expiresAt: Date.now() + 3_600_000 })), SALES);
    const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(e.message));
    await p.goto(`${BASE}/front-office/pipeline`); await p.getByRole("heading", { level: 1, name: "Pipeline" }).waitFor({ timeout: 60_000 }); await p.waitForLoadState("networkidle"); await p.waitForTimeout(300);
    const pipe = (await p.locator("[data-pipeline-switch]").count()) > 0;
    await p.goto(`${BASE}/front-office/leads/${lead}`); await p.getByRole("button", { name: "Engage", exact: true }).waitFor({ timeout: 60_000 }); await p.waitForLoadState("networkidle");
    await p.getByRole("button", { name: "Engage", exact: true }).click(); await p.locator("[data-engage-kind]").waitFor({ timeout: 30_000 });
    const engage = (await p.getByRole("radio", { name: /Corporate/ }).count()) > 0;
    await ctx.close(); return { pipe, engage };
  };
  const keys = (await api(SALES, "GET", "/platform/me")).body?.keys as string[] | undefined;
  const sOn = await salesSees();
  ok("CORP-HIDE-RETAIL H7 pass: Sales / Intake (no agent/case:show) sees Pipeline's Corporate switch and Engage as Corporate while on", !!keys && !keys.includes("agent/case:show") && sOn.pipe && sOn.engage, { sOn, caseShow: keys?.includes("agent/case:show") });
  await api(OWNER, "PUT", "/platform/corporate-work", { on: false });
  const sOff = await salesSees();
  ok("CORP-HIDE-RETAIL H7 fail: Sales / Intake sees neither while off", !sOff.pipe && !sOff.engage, sOff);

  // =========================================================================================================== H8 old address
  {
    const p = await tab(1440), sent: string[] = [];
    p.on("request", (r) => { if (r.url().includes("/api/platform/reports/query")) sent.push(r.postData() ?? ""); });
    await p.goto(`${BASE}/front-office/pipeline?type=CORPORATE`); await p.getByRole("heading", { level: 1, name: "Pipeline" }).waitFor({ timeout: 60_000 });
    await p.waitForURL((u) => !u.searchParams.has("type"), { timeout: 30_000 }).catch(() => null); await p.waitForLoadState("networkidle");
    const url = new URL(p.url()), words = await p.locator("main").first().innerText();
    ok("CORP-HIDE-RETAIL H8 pass (Pipeline): while hidden, ?type=CORPORATE is dropped from the address and the Individual pipeline shows", !url.searchParams.has("type") && words.includes("Prospects you are working"), url.search);
    ok("CORP-HIDE-RETAIL H8 fail (Pipeline): no corporate pipeline words and no switch", !words.includes("Employers you are working") && (await p.locator("[data-pipeline-switch]").count()) === 0);
    await p.goto(`${BASE}/platform/reports?clientType=CORPORATE`); await p.locator("[data-report-filters]").waitFor({ timeout: 60_000 }); await p.waitForLoadState("networkidle"); await p.waitForTimeout(500);
    ok("CORP-HIDE-RETAIL H8 pass (Reports): while hidden, a clientType in the address is never sent with the report query", sent.length > 0 && sent.every((b) => !b.includes("CORPORATE")), sent.slice(-1));
    ok("CORP-HIDE-RETAIL H8 fail (Reports): and no Client type control shows", (await p.locator("[data-report-client-type]").count()) === 0);
    await p.context().close();
  }

  // =========================================================================================================== H9 failed read
  {
    const p = await tab(1440);
    await p.route("**/api/platform/corporate-work", (r) => r.fulfill({ status: 500, contentType: "application/json", body: "{}" }));
    await p.goto(`${BASE}/platform/advanced`); await p.locator("[data-firm-switch]").first().waitFor({ timeout: 60_000 });
    await p.locator("[data-corporate-work-error]").waitFor({ timeout: 30_000 }).catch(() => null);
    ok("CORP-HIDE-RETAIL H9 pass: when the switch cannot be read, Settings › Advanced says so in words", (await p.locator("[data-corporate-work-error]").count()) === 1);
    ok("CORP-HIDE-RETAIL H9 fail: the other switches still show (nothing silently gone)", (await p.locator("[data-firm-switch]").count()) === 2 && (await p.locator("[data-corporate-work]").count()) === 0);
    await p.context().close();
  }
  ok("CORP-HIDE-RETAIL pages: no page error in any walk", errs.length === 0, errs.slice(0, 5));
} finally {
  if (ADDED_CLIENT) sql(`set session_replication_role = replica; delete from case_client where id = '${ADDED_CLIENT}'; set session_replication_role = origin;`);
  if (ROLE_O) sql(`update platform_role_grant set role = '${ROLE_O}' where staff_id = '${STAFF_O}' and ended_at is null`);
  for (const q of CLEANUP) sql(`set session_replication_role = replica; ${q}; set session_replication_role = origin;`);
  if (ADDED_PROSPECT) sql(`set session_replication_role = replica; delete from fo_prospect where id = '${ADDED_PROSPECT}'; set session_replication_role = origin;`);
  await api(OWNER, "PUT", "/platform/corporate-work", { on: true }).catch(() => null);
  await browser.close();
}
process.exitCode = summary() === 0 ? 0 : 1;
