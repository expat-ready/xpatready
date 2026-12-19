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
//   H5 another firm is unaffected: its switch stays on (the default, no row) and its Corporate menu still answers on.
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
const lines = () => Number(sql(`select count(*) from audit_event where firm_id = '${FA}' and action = 'platform.setting.change' and detail->>'key' = 'corporate.work'`));
const stored = (firm: string) => sql(`select value::text from platform_firm_setting where firm_id = '${firm}' and key = 'corporate.work'`);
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
  await p.goto(`${BASE}/cases`); await menu.locator("nav[data-nav-group]").first().waitFor({ timeout: 60_000 }); await settle();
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
try {
  // =========================================================================================================== H1 on
  const read0 = await api(OWNER, "GET", "/platform/corporate-work");
  ok("CORP-HIDE-RETAIL H1 pass (default): the switch reads on for a firm that never set it, and corporate is offered",
    read0.status === 200 && read0.body?.on === true && read0.body?.offered === true && read0.body?.label === "We also work for employers" && read0.body?.canChange === true && stored(FS) === "", read0.body);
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
  ok("CORP-HIDE-RETAIL H5 fail: the other firm has no stored value and no audit line for the switch (nothing crossed firms)",
    stored(FS) === "" && sql(`select count(*) from audit_event where firm_id = '${FS}' and detail->>'key' = 'corporate.work'`) === "0", [stored(FS)]);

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
  ok("CORP-HIDE-RETAIL pages: no page error in any walk", errs.length === 0, errs.slice(0, 5));
} finally {
  if (ADDED_CLIENT) sql(`set session_replication_role = replica; delete from case_client where id = '${ADDED_CLIENT}'; set session_replication_role = origin;`);
  if (ADDED_PROSPECT) sql(`set session_replication_role = replica; delete from fo_prospect where id = '${ADDED_PROSPECT}'; set session_replication_role = origin;`);
  await api(OWNER, "PUT", "/platform/corporate-work", { on: true }).catch(() => null);
  await browser.close();
}
process.exitCode = summary() === 0 ? 0 : 1;
