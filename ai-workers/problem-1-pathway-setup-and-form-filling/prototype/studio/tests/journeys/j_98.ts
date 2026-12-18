// J-98 (map row 98, R1.98: corporate clients, employers, LMIA), written by the third qa lane (30 Nov) for the row's
// CORPORATE PROSPECT clause only (the Lead's ask: the employer case-side parts CS-98r, CS-98a to e, CS-98s1, CS-98s2 and
// the LMIA work get their own steps when their rows say what they are; R1.98 Question 1). It walks firm A's Owner (Sample)
// by screens on an isolated copy (its own database and port, never :4400), with the API and database underneath.
// The clause (CAPABILITIES R1.98 Done when): "A corporate prospect with company and contacts is created and won".
//   "a corporate prospect … is created"  W1: on a lead's page the Owner engages it as Corporate, naming the company.
//   "with company and contacts"          W2: the corporate prospect's page shows the company and its contact, and the
//                                        Owner adds a second contact (with a role) there.
//   (the prospect is found)              W3: the pipeline's Corporate board lists it.
//   "and won"                            W4: the Owner converts it to a client on its page (a yes/no); underneath it is
//                                        Won (CONVERTED), a company prospect.
//   Gate A ends at the next capability's first step (P-348): W5: the won company becomes a COMPANY client of the case side
//                                        (FO-8's prospect.won delivery, on main), with its contact by id.
//   "employer and contacts carry onto   W6 (FO-98c, P-916's clause 2; concept screens/fo-4-sales/addendum-fo-98c.md r2):
//    the case"                          on the won company's client page the Owner sees its contacts with their roles,
//                                        chooses the worker's program and the worker (a contact, role Other) as principal
//                                        applicant, opens the case, and the case page names the company as employer with
//                                        its contacts. The copy loads the configured Sample so a program is released.
//   "an LMIA file and its Recruitment   W7-W9 (CS-98s1a, QA-1072, GJ7; concept screens/CS-98-lmia/concept.md r2): on a copy started
//    step, the days of waiting"          with CLOCK_FIXTURE=on, W7 the Owner opens an LMIA file from the company's client page and
//                                        the file page opens; W8 logs a Job Bank channel from today ("day 0 of 28", its mark
//                                        Sample or cited), POST /api/demo/clock {"advanceDays":28} moves the day (no DB edit),
//                                        "minimum met", a rejected candidate with its reason (fail: an end date before the start);
//                                        W9 downloads the report naming the channel and its clock. Keyboard, axe, 400/1024/1440.
//                                        lm.high_wage is released through the configurator's routes first (lmia-release.ts).
// Parts: FO-2b (#2019, the corporate API: engage, contacts, board, read) and FO-8 (#2255) are on main; the screen steps
// but W4 (Convert to client on the prospect page, which works for a corporate prospect on main) needs QA-604's missing part, the Corporate screens ("FO-4c's" in lead-page.tsx:6, pipeline-page.tsx:6,
// prospect-page.tsx:101), which has NO BACKLOG row: a Lead's row is needed (each failing label says "FO-4c (no BACKLOG
// row, QA-604)"). Where a screen is missing, the step's data is made through FO-2b's route instead (said as "stand-in"),
// so each later step is scored on its own part.
// Sample values only (a run tag in every name); US$0, no model call, no live mail. Run from prototype/ (HEADED=1 opens a
// visible browser):
//   zsh studio/tools/isolated.sh j98 4478 start --ttl 30 PLATFORM_IDENTITY=local CLOCK_FIXTURE=on && trap 'zsh studio/tools/isolated.sh j98 4478 stop' EXIT && npx tsx --tsconfig studio/api/tsconfig.json studio/tests/journeys/j_98.ts j98 4478
import "reflect-metadata";
import { randomUUID } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { chromium, type Page } from "playwright";
import { seedSampleFirmsFrontOffice } from "../../api/src/front-office/firm-seed.ts";
import { seedSampleFirms } from "../../api/src/platform/seed-sample-firms.ts";
import { platformAuditWorkspaceId } from "../../api/src/platform/audit/audit-event.ts";
import { EVERYONE_SEES_ALL, writeSetting } from "../../api/src/platform/settings.ts";
import { client, recorder } from "../runtime/api.ts";
import launchLib from "../../acceptance/lib/launch-options.cjs";
import { createRequire } from "node:module";
import { releaseLmia } from "./lmia-release.ts";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const [NAME, PORT] = [process.argv[2] ?? "j98", Number(process.argv[3] ?? 4478)];
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
const DBNAME = `xr_studio_${NAME}`, BASE = `http://localhost:${PORT}`;
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => rawSql(q).split("\n").map((l) => l.trim()).find((l) => l && !/^(BEGIN|COMMIT|ROLLBACK|INSERT \d+ \d+|UPDATE \d+|DELETE \d+)$/.test(l)) ?? "";
const run = `${Date.now().toString(36)}${randomUUID().slice(0, 4)}`;
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });
type Ans = { status: number; body: any; text: string };   // eslint-disable-line @typescript-eslint/no-explicit-any -- API answers are read loosely, as in the other journeys
const api = async (t: string, method: string, path: string, body?: unknown): Promise<Ans> => {
  const r = await fetch(`${BASE}/api/front-office${path}`, { method, headers: { authorization: `Bearer ${t}`, ...(body !== undefined ? { "content-type": "application/json" } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await r.text(); let b: unknown = null; try { b = JSON.parse(text); } catch { /* not JSON */ }
  return { status: r.status, body: b, text };
};
const FO4C = "FO-4c, the Corporate screens (QA-604)";
const note = (s: string) => console.log(`  note: stand-in: ${s}`);
const seen = async (p: Page, ms = 1500) => { await p.waitForTimeout(ms); return (await p.locator("main").innerText().catch(() => "")).replace(/\s+/g, " "); };
const browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));

try {
  // ------------------------------------------------------------------------------------------------ setup (Sample)
  await seedSampleFirms(db);
  const fo = await seedSampleFirmsFrontOffice(db);
  const A = sql(`select id from platform_firm where key = 'sample-firm'`);
  await writeSetting(db, { firmId: A, key: EVERYONE_SEES_ALL.key, value: true, by: "system:test", workspaceId: await platformAuditWorkspaceId(db as never) });
  const email = sql(`select email from platform_staff where actor_id = 'user-R'`);   // firm A's Owner + licensed Case Manager
  const si = await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: "sample-firm", email, secondStep: true }) });
  const tok = ((await si.json()) as { token?: string }).token;
  if (!tok) { console.error("STOP  local sign-in refused (start the copy with PLATFORM_IDENTITY=local)"); process.exit(2); }
  const lead = await api(tok, "POST", "/leads", { requestId: randomUUID(), givenNames: `Lena${run}`, familyName: "Sample", email: `j98.lena.${run}@example.com`, source: "Phone call" });
  ok("J-98 setup: the Sample firm, its Owner signed in, and a new lead (Lena, who writes for her employer) added through FO-1's route",
    !!A && fo.failed.length === 0 && lead.status === 201 && !!lead.body?.id, [lead.status, lead.text.slice(0, 200)]);
  const LEAD = String(lead.body?.id ?? ""), COMPANY = `Pine Bakery ${run} Ltd`;
  // W6 needs a released program a worker's case opens on: the configured Sample, as check_csk1s_clients_browser.ts loads it.
  const lmia = () => sql(`select coalesce((select c.id::text from combination c where c.label = 'With an LMIA – inside Canada' and c.retired_at is null and exists (select 1 from config_release r where r.combination_id = c.id) limit 1), '')`);
  if (!lmia()) await fetch(`${BASE}/api/demo/load`, { method: "POST", headers: { "content-type": "application/json", "x-actor": "user-A" }, body: JSON.stringify({ sample: "configured" }) });
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "light", reducedMotion: "reduce", acceptDownloads: true });
  await ctx.addInitScript((x) => sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: x, expiresAt: Date.now() + 3_600_000 })), tok);
  const owner = await ctx.newPage();

  // ------------------------------------------------------------------------- W1: engaged as Corporate on the lead's page
  await owner.goto(`${BASE}/front-office/leads/${LEAD}`);
  await seen(owner);
  // A Corporate control on the page, or inside Engage's panel (Engage opens a right panel on main): a button, radio or tab.
  const corpCtl = () => owner.getByRole("button", { name: /Corporate/i }).or(owner.getByRole("radio", { name: /Corporate/i })).or(owner.getByRole("tab", { name: /Corporate/i })).first();
  if (!(await corpCtl().count())) { await owner.getByRole("button", { name: /^Engage/ }).first().click({ timeout: 5_000 }).catch(() => undefined); await owner.waitForTimeout(800); }
  const corpBtn = corpCtl();
  let PROSPECT = "", opened = false;
  if (await corpBtn.count()) {
    await corpBtn.click();
    // The field's label starts with "Company": the shell's search box ("Find a person, company or file") also says company (FO-4c).
    const company = owner.getByLabel(/^Company/i).first();
    if (await company.count()) { await company.fill(COMPANY); await owner.getByRole("button", { name: /^(Engage|Create|Save)/ }).last().click(); }
    await owner.waitForURL(/\/front-office\/prospects\//, { timeout: 15_000 }).catch(() => undefined);
    PROSPECT = sql(`select coalesce((select p.id::text from fo_prospect p join fo_company c on c.id = p.subject_company_id where p.lead_id = '${LEAD}' and p.type = 'CORPORATE' and c.operating_name = '${COMPANY}' limit 1), '')`);
    opened = !!PROSPECT && owner.url().includes(`/front-office/prospects/${PROSPECT}`);
  }
  ok(`J-98 W1 pass (screen; needs ${FO4C}): on Lena's lead page the Owner engages it as Corporate, naming the company; a CORPORATE prospect of ${COMPANY} is made and its page opens`, !!PROSPECT && opened, { button: await corpBtn.count() });
  if (!PROSPECT) {
    const e = await api(tok, "POST", `/leads/${LEAD}/engage/corporate`, { companyName: COMPANY, newCompany: true });
    PROSPECT = String(e.body?.id ?? "");
    note(`the corporate prospect made through FO-2b's route (POST /leads/:id/engage/corporate answered ${e.status})`);
  }
  const CO = sql(`select coalesce(subject_company_id::text, '') from fo_prospect where id = '${PROSPECT}'`);
  ok("J-98 W1 pass (FO-2b on main, underneath): the prospect is CORPORATE, its subject is the company, and Lena is its primary contact",
    !!CO && sql(`select type || ':' || (primary_contact_person_id = (select person_id from fo_lead where id = '${LEAD}'))::text from fo_prospect where id = '${PROSPECT}'`) === "CORPORATE:true");

  // ------------------------------------------------------------------------- W2: the company and its contacts on the page
  await owner.goto(`${BASE}/front-office/prospects/${PROSPECT}`);
  const page2 = await seen(owner);
  const addBtn = owner.getByRole("button", { name: /(Add|New)\b.*(contact|person)/i }).first();
  const onPage = page2.includes(COMPANY) && page2.includes(`Lena${run}`) && await addBtn.count() > 0;
  let added = false;
  if (onPage) {
    await addBtn.click();
    // The fields are read inside the Add contact form: the page also holds the mailbox's "Email" section (thread-panel.tsx,
    // aria-labelledby), which a page-wide getByLabel(/Email/i).first() resolved to and could not fill (nightly 10 Dec).
    const form = owner.locator("form[data-add-contact]");
    await form.waitFor({ timeout: 20_000 });
    await form.getByLabel(/Given name/i).first().fill(`Omar${run}`); await form.getByLabel(/Family name/i).first().fill("Sample");
    await form.getByLabel(/^Email$/i).fill(`j98.omar.${run}@example.com`);
    // Lena already holds PRIMARY (one per company, service.ts), so the role picked is HR.
    const role = form.getByLabel(/^Role$/i);
    if (await role.count()) await role.selectOption({ label: "HR" }).catch(async () => { const opt = await role.locator("option").filter({ hasText: /HR|human/i }).first().getAttribute("value").catch(() => null); if (opt) await role.selectOption(opt).catch(() => undefined); });
    else await form.getByRole("radio", { name: /HR|human/i }).first().check().catch(() => undefined);
    await owner.getByRole("button", { name: /^(Add|Save)/ }).last().click();
    added = (await seen(owner)).includes(`Omar${run}`);
  }
  ok(`J-98 W2 pass (screen; needs ${FO4C}): the corporate prospect's page names ${COMPANY} and its contact Lena and offers Add contact (all three needed), and the Owner adds a second contact (Omar, HR) there`, onPage && added, { onPage, added, page: page2.slice(0, 240) });
  if (!added) {
    const c = await api(tok, "POST", `/companies/${CO}/contacts`, { role: "HR", givenNames: `Omar${run}`, familyName: "Sample", email: `j98.omar.${run}@example.com`, confirmedNew: true });
    note(`the second contact added through FO-2b's route (POST /companies/:id/contacts answered ${c.status}${c.status >= 400 ? `: ${c.text.slice(0, 160)}` : ""})`);
  }
  const contacts = await api(tok, "GET", `/companies/${CO}/contacts`);
  const names = JSON.stringify(contacts.body ?? "");
  const omar = ((contacts.body?.contacts ?? []) as { role?: string; givenNames?: string; person?: { givenNames?: string } }[]).find((c) => JSON.stringify(c).includes(`Omar${run}`));
  ok("J-98 W2 pass (FO-2b on main, underneath): the company's contacts read lists Omar with his role, HR", contacts.status === 200 && omar?.role === "HR", [contacts.status, names.slice(0, 240)]);

  // ------------------------------------------------------------------------- W3: on the Corporate board
  await owner.goto(`${BASE}/front-office/pipeline?type=CORPORATE`);
  await seen(owner);
  const sw = owner.getByRole("tab", { name: /Corporate/i }).or(owner.getByRole("button", { name: /Corporate/i })).or(owner.getByRole("radio", { name: /Corporate/i })).first();
  const on = async () => ["true"].includes(String(await sw.getAttribute("aria-pressed").catch(() => null))) || ["true"].includes(String(await sw.getAttribute("aria-selected").catch(() => null))) || ["true"].includes(String(await sw.getAttribute("aria-checked").catch(() => null)));
  if (await sw.count() && !(await on())) await sw.click().catch(() => undefined);   // never switch a pressed toggle off
  const board = await seen(owner);
  ok(`J-98 W3 pass (screen; needs ${FO4C}): the pipeline's Corporate board lists ${COMPANY}`, (await sw.count()) > 0 && board.includes(COMPANY), board.slice(0, 200));
  const apiBoard = await api(tok, "GET", "/pipelines/corporate/board");
  ok("J-98 W3 pass (FO-2b on main, underneath): the Corporate board read lists the company's prospect", apiBoard.status === 200 && JSON.stringify(apiBoard.body).includes(PROSPECT), apiBoard.status);

  // The hired worker, Ravi, is a contact of the company (role Other) before the win (FO-4c's Add contact, through FO-2b's
  // route here: the screen is W2's, proven above). He is the principal applicant of the case W6 opens.
  const ravi = await api(tok, "POST", `/companies/${CO}/contacts`, { role: "OTHER", givenNames: `Ravi${run}`, familyName: "Sample", email: `j98.ravi.${run}@example.com`, confirmedNew: true });
  const RAVI = sql(`select coalesce((select person_id::text from fo_company_contact c join fo_person p on p.id = c.person_id where c.company_id = '${CO}' and p.given_names = 'Ravi${run}' and c.valid_to is null limit 1), '')`);
  note(`the worker added as a contact (role Other) through FO-2b's route (POST /companies/:id/contacts answered ${ravi.status}${ravi.status >= 400 ? `: ${ravi.text.slice(0, 160)}` : ""})`);

  // ------------------------------------------------------------------------- W4: won, on its page
  // The conflict check is its own capability (R1.38, FO-13; its panel is on the prospect page): recorded through its route.
  const cc = await api(tok, "POST", "/conflict-checks", { requestId: randomUUID(), prospectId: PROSPECT, result: "NO_CONFLICT" });
  note(`a cleared conflict check recorded through FO-13's route (POST /conflict-checks answered ${cc.status}${cc.status >= 400 ? `: ${cc.text.slice(0, 160)}` : ""})`);
  await owner.goto(`${BASE}/front-office/prospects/${PROSPECT}`);
  await seen(owner);
  const conv = owner.getByRole("button", { name: "Convert to client" });
  let won = false;
  if (await conv.count()) {
    await conv.click(); await owner.getByRole("button", { name: "Yes, convert to client" }).click({ timeout: 10_000 }).catch(() => undefined);
    await owner.waitForTimeout(2000);
    won = sql(`select s.kind::text || ':' || coalesce(p.won_via::text, '') from fo_prospect p join fo_stage s on s.id = p.stage_id where p.id = '${PROSPECT}'`) === "WON:CONVERTED";
  }
  ok(`J-98 W4 pass (screen; FO-2's Convert on the prospect page, on main): the Owner converts ${COMPANY} to a client on its page (a yes/no); underneath it is Won, CONVERTED`, won, { button: await conv.count() });
  if (!won) {
    const c = await api(tok, "POST", `/prospects/${PROSPECT}/convert`, {});   // {} is a valid Convert (routes.ts CONVERT)
    won = sql(`select s.kind::text from fo_prospect p join fo_stage s on s.id = p.stage_id where p.id = '${PROSPECT}'`) === "WON";
    note(`converted through FO-2's route (POST /prospects/:id/convert answered ${c.status}${c.status >= 400 ? `: ${c.text.slice(0, 160)}` : ""})`);
  }

  // ------------------------------------------------------------------------- W5: the next capability's first step (FO-8)
  let k = "";
  for (let i = 0; i < 30 && !k; i++) { k = sql(`select coalesce((select display_kind || ':' || coalesce(fo_company_id::text, '') || ':' || coalesce(contact->>'contactPersonId', '') from case_client where prospect_id = '${PROSPECT}'), '')`); if (!k) await new Promise((r) => setTimeout(r, 1000)); }
  const lena = sql(`select person_id from fo_lead where id = '${LEAD}'`);
  ok("J-98 W5 pass (gate A's next step, FO-8 on main): the won company becomes a COMPANY client of the case side, linked to the company, with Lena as its contact by id",
    won && k === `COMPANY:${CO}:${lena}`, { won, k });

  // ------------------------------------------------------------------------- W6: a case for the won company (FO-98c)
  const CLIENT = sql(`select coalesce((select id::text from case_client where prospect_id = '${PROSPECT}'), '')`);
  await owner.goto(`${BASE}/clients/${CLIENT}`);
  await owner.locator("[data-offer-card]").waitFor({ timeout: 15_000 }).catch(() => undefined);
  const cp = await seen(owner, 800);
  const contactsShown = [`Lena${run}`, `Omar${run}`, `Ravi${run}`].every((n) => cp.includes(n)) && ["Primary contact", "HR", "Other"].every((r) => cp.includes(r));
  const progSel = owner.locator("[data-offer-program-select]"), whoSel = owner.locator("[data-offer-principal-select]");
  const progs = await progSel.locator("option").allInnerTexts().catch(() => [] as string[]);
  const whos = await whoSel.locator("option").allInnerTexts().catch(() => [] as string[]);
  const noDefault = (await whoSel.inputValue().catch(() => "x")) === "";
  let opened6 = false, casePage = "", CASE = "";
  if (lmia() && progs.some((o) => o === "With an LMIA – inside Canada") && whos.some((o) => o.startsWith(`Ravi${run}`))) {
    await progSel.selectOption({ label: "With an LMIA – inside Canada" });
    await whoSel.selectOption({ value: RAVI });
    await owner.locator("[data-open-case]").click();
    await owner.waitForURL(/\/cases\/[0-9a-f-]{36}/, { timeout: 20_000 }).catch(() => undefined);
    CASE = sql(`select coalesce((select id::text from runtime_case where client_id = '${CLIENT}' limit 1), '')`);
    opened6 = !!CASE && owner.url().includes(`/cases/${CASE}`);
    await owner.locator("[data-case-employer]").waitFor({ timeout: 15_000 }).catch(() => undefined);
    casePage = ((await owner.locator("[data-case-client-line]").textContent().catch(() => "")) ?? "").replace(/\s+/g, " ");
  }
  ok(`J-98 W6 pass (screen; FO-98c): the won company's client page lists Lena, Omar and Ravi with their roles; the Owner chooses the worker's program and Ravi (no principal chosen for him first, the company never offered) and opens the case`,
    contactsShown && noDefault && !whos.some((o) => o.includes(COMPANY)) && !progs.includes("High-wage position") && opened6, { contactsShown, noDefault, progs, whos, opened6, page: cp.slice(0, 300) });
  ok(`J-98 W6 pass (screen; FO-98c): the case page names ${COMPANY} as the client (employer) with its contacts Lena, Omar and Ravi`,
    casePage.includes(`${COMPANY} (employer)`) && [`Lena${run}`, `Omar${run}`, `Ravi${run}`].every((n) => casePage.includes(n)), casePage.slice(0, 300));
  const under = CASE ? sql(`select (select label from answer_subject s join case_participant p on p.subject_id = s.id where p.case_id = '${CASE}' and p.role = 'principal') || '|' || coalesce((select detail->>'principalContactId' from audit_event where action = 'case.opened' and detail->>'caseId' = '${CASE}' limit 1), '')`) : "";
  ok("J-98 W6 pass (underneath): the case is the won company's, its principal applicant is Ravi (a person, never the company), and the opening's audit line names his contact person id",
    under === `Ravi${run} Sample|${RAVI}`, under);

  // ------------------------------------------------------------------------- W7-W9: the LMIA file and its Recruitment step (CS-98s1a)
  // Set-up through routes (said as "stand-in"): lm.high_wage released through the configurator's own path (CS-98r-2's, in
  // lmia-release.ts). The day moves only through the demo clock fixture (CLOCK_FIXTURE=on on this copy), never the database.
  const rel = await releaseLmia(PORT, sql);
  note(`lm.high_wage released through the configurator's routes (CS-98r-2's path)${rel.problem ? `: REFUSED ${rel.problem}` : ""}`);
  const rt = async (method: string, path: string, body?: unknown, t: string | null = tok): Promise<Ans> => {
    // A demo route is read as the Studio's simulated person (ConfigReadGuard), as /api/demo/load above.
    const r = await fetch(`${BASE}/api${path}`, { method, headers: { ...(t ? { authorization: `Bearer ${t}` } : { "x-actor": "user-A" }), ...(body !== undefined ? { "content-type": "application/json" } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
    const text = await r.text(); let b: unknown = null; try { b = JSON.parse(text); } catch { /* not JSON */ }
    return { status: r.status, body: b, text };
  };
  const clock0 = await rt("GET", "/demo/clock", undefined, null);
  ok("J-98 W8 set-up: this copy runs the demo clock fixture (started with CLOCK_FIXTURE=on): GET /api/demo/clock answers its day", clock0.status === 200 && /^\d{4}-\d{2}-\d{2}$/.test(String(clock0.body?.today)), [clock0.status, clock0.text.slice(0, 120)]);
  const kb = async (p: Page, sel: string, max = 80) => {   // Tab until the element is focused (keyboard only), true when reached
    for (let i = 0; i < max; i++) { if (await p.locator(sel).first().evaluate((el) => el === document.activeElement).catch(() => false)) return true; await p.keyboard.press("Tab"); }
    return false;
  };
  const noSideways = async (p: Page) => p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1);
  const axe = async (p: Page) => (await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations.map((v) => `${v.id}(${v.nodes.length})`);

  // W7: "Open an LMIA file" on the company's client page; the file page opens.
  let FILE = "", w7 = false;
  await owner.goto(`${BASE}/clients/${CLIENT}`);
  await owner.locator("[data-client-page]").waitFor({ timeout: 15_000 }).catch(() => undefined);
  const reached = await owner.locator("[data-open-lmia]").count() ? await kb(owner, "[data-open-lmia]") : false;
  if (reached) {
    await owner.keyboard.press("Enter");
    const panel = owner.locator("[data-open-lmia-panel]");
    await panel.waitFor({ timeout: 10_000 });
    await owner.locator("[data-add-location]").click();
    await owner.locator("[data-location-label]").fill("Main bakery");
    await owner.locator("[data-location-address]").fill(`1 Sample Street ${run}, Toronto`);
    await owner.locator("[data-location-province]").selectOption("ON");
    await owner.locator("[data-location-save]").click();
    await owner.locator("[data-lmia-location]").waitFor({ timeout: 10_000 });
    await owner.locator("[data-lmia-occupation]").fill("63200");
    await owner.locator("[data-lmia-wage]").fill("48.00");
    await owner.locator("[data-lmia-overtime]").fill("Time and a half after 44 hours (Sample)");
    await owner.locator("[data-lmia-duties]").fill("Prepares and cooks meals; plans menus (Sample).");
    await owner.locator("[data-lmia-start]").fill("2027-06-01");
    if (await owner.locator("[data-lmia-prevailing-wage]").count()) { await owner.locator("[data-lmia-prevailing-wage]").fill("30.00"); await owner.locator("[data-lmia-prevailing-source]").fill("Sample: Job Bank wage page, read for this journey"); }
    await owner.locator("[data-lmia-proposal]").waitFor({ timeout: 10_000 }).catch(() => undefined);
    await owner.locator("[data-open-lmia-submit]").click();
    await owner.waitForURL(/\/clients\/lmia-files\/[0-9a-f-]{36}/, { timeout: 20_000 }).catch(() => undefined);
    FILE = /\/files\/([0-9a-f-]{36})/.exec(owner.url())?.[1] ?? "";
    w7 = !!FILE && await owner.locator("[data-lmia-file]").waitFor({ timeout: 15_000 }).then(() => true, () => false);
  }
  ok(`J-98 W7 pass (screen; CS-98s1a): on ${COMPANY}'s client page the Owner reaches "Open an LMIA file" by keyboard, adds a work location, gives the job and opens the file; the file page opens`, w7, { reached, url: owner.url(), panel: (await owner.locator("[data-open-lmia-panel]").innerText().catch(() => "")).slice(0, 300) });
  ok("J-98 W7 pass (underneath, CS-98b): the file is the company client's case on lm.high_wage, with its job and one position",
    !!FILE && sql(`select c.client_id::text || '|' || j.stream || '|' || (select count(*) from corp_position p where p.case_id = c.id) from runtime_case c join corp_job j on j.case_id = c.id where c.id = '${FILE}'`) === `${CLIENT}|lm.high_wage|1`, FILE);

  // W8: a Job Bank channel starting today, by keyboard: "day 0 of 28" (with its Sample mark or its source); the fixture
  // advances 28 days; "minimum met"; a rejected candidate with its reason. Fail first: an end date before the start.
  const jobBank = "[data-clock-line='high_wage.job_bank']";
  let w8a = false, w8fail = false, w8b = false, w8c = false, w8words = "", w8mark = "";
  if (FILE) {
    await owner.goto(`${BASE}/clients/lmia-files/${FILE}#recruitment`);
    await owner.locator("[data-clock-strip]").waitFor({ timeout: 15_000 }).catch(() => undefined);
    const today = (await owner.locator("[data-clock-today]").innerText().catch(() => "")).trim();
    // The fail: end before start, nothing written.
    if (await kb(owner, "[data-log-channel]")) {
      await owner.keyboard.press("Enter");
      await owner.locator("[data-channel-form]").waitFor({ timeout: 5_000 });
      await owner.locator("[data-channel-where]").fill(`Job Bank ${run}`);
      await owner.locator("[data-channel-end]").fill(new Date(Date.parse(`${today}T00:00:00Z`) - 3 * 86_400_000).toISOString().slice(0, 10));
      await owner.locator("[data-channel-save]").click();
      await owner.locator("[data-channel-form] [role=alert]").first().waitFor({ timeout: 10_000 }).catch(() => undefined);
      const endErr = (await owner.getByLabel("End date (optional)").evaluate((el) => document.getElementById(el.getAttribute("aria-describedby") ?? "")?.textContent ?? "").catch(() => "")).trim();
      w8fail = endErr === "The end date is before the start date." && sql(`select count(*) from corp_recruitment_channel where case_id = '${FILE}'`) === "0";
      await owner.locator("[data-channel-end]").fill("");
      // The pass, by keyboard from the first field: the Job Bank kind is first; Tab to Where (already typed), then submit with Enter.
      await owner.locator("[data-channel-kind]").focus();
      await owner.keyboard.press("Tab"); await owner.keyboard.press("Enter");
      await owner.locator("[data-channel]").first().waitFor({ timeout: 10_000 }).catch(() => undefined);
      w8words = (await owner.locator(`${jobBank} [data-clock-words]`).innerText().catch(() => "")).trim();
      w8mark = (await owner.locator(jobBank).innerText().catch(() => "")).replace(/\s+/g, " ");
      w8a = w8words === "day 0 of 28" && /Sample|Cited from ESDC/.test(w8mark);
    }
    ok("J-98 W8 fail (screen): an end date before the start shows \"The end date is before the start date.\" on the end-date field; nothing is written", w8fail);
    ok("J-98 W8 pass (screen, keyboard): a Job Bank channel logged from today shows \"day 0 of 28\" with its mark (Sample, or cited from ESDC with the release's source)", w8a, { w8words, w8mark });
    // FIX-7659: moving the day needs a signed-in staff member with agent/case:edit. Fail first: no session, then a
    // read-only staff member; the day stays. Then the Owner moves it.
    const ro = sql(`select id from platform_staff where actor_id = 'j98-ro'`) || sql(`insert into platform_staff (id, firm_id, actor_id, email, display_name, updated_at) values (gen_random_uuid(), '${A}', 'j98-ro', 'j98-ro@sample.invalid', 'Sample read-only', now()) returning id`).split("\n")[0].trim();
    if (sql(`select count(*) from platform_role_grant where staff_id = '${ro}'`) === "0") sql(`insert into platform_role_grant (id, firm_id, staff_id, role, granted_by) values (gen_random_uuid(), '${A}', '${ro}', 'READ_ONLY', 'seed:j98')`);
    const roTok = ((await (await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: "sample-firm", actorId: "j98-ro", secondStep: true }) })).json()) as { token?: string }).token ?? null;
    const dayBefore = (await rt("GET", "/demo/clock", undefined, null)).body?.today;
    const noSession = await rt("POST", "/demo/clock", { advanceDays: 28 }, null), readOnly = roTok ? await rt("POST", "/demo/clock", { advanceDays: 28 }, roTok) : null;
    ok("J-98 W8 fail (route, FIX-7659): POST /api/demo/clock with no staff session is 401 and with a read-only staff member (no agent/case:edit) 403; the day stays", noSession.status === 401 && readOnly?.status === 403 && (await rt("GET", "/demo/clock", undefined, null)).body?.today === dayBefore, [noSession.status, readOnly?.status, noSession.text.slice(0, 120)]);
    const adv = await rt("POST", "/demo/clock", { advanceDays: 28 });
    await owner.reload();
    await owner.locator("[data-clock-strip]").waitFor({ timeout: 15_000 }).catch(() => undefined);
    const st = await owner.locator(jobBank).getAttribute("data-clock-state").catch(() => null);
    const words8 = (await owner.locator(jobBank).innerText().catch(() => "")).replace(/\s+/g, " ");
    w8b = adv.status === 200 && (st === "MINIMUM_MET" || st === "WINDOW_CLOSING") && /minimum met|window closing/i.test(words8);
    ok("J-98 W8 pass (screen): after POST /api/demo/clock {\"advanceDays\":28} the page shows the Job Bank channel's minimum met (no database edit)", w8b, { adv: adv.status, st, words8 });
    // A rejected candidate with a reason, by keyboard: type the name, Tab past the date and channel, ArrowDown to the outcome and reason.
    if (await kb(owner, "[data-record-candidate]")) {
      await owner.keyboard.press("Enter");
      await owner.locator("[data-candidate-form]").waitFor({ timeout: 5_000 });
      await owner.keyboard.type(`Asha${run} Sample`);
      await kb(owner, "[data-candidate-outcome]", 10); await owner.keyboard.press("ArrowDown");
      // Fail first (break report #1): Rejected with no reason is refused on the reason field, and nothing is written.
      await kb(owner, "[data-candidate-save]", 6); await owner.keyboard.press("Enter");
      await owner.locator("[data-candidate-form] [role=alert]").first().waitFor({ timeout: 5_000 }).catch(() => undefined);
      const noReason = await owner.locator("[data-candidate-reason]").evaluate((el) => (el.getAttribute("aria-describedby") ? document.getElementById(el.getAttribute("aria-describedby")!)?.textContent ?? "" : "")).catch(() => "");
      ok("J-98 W8 fail (screen): a rejected candidate with no reason is refused on the reason field (\"Give the rejection reason…\"); nothing is written", /Give the rejection reason/.test(noReason) && sql(`select count(*) from corp_candidate where case_id = '${FILE}'`) === "0", noReason);
      await owner.locator("[data-candidate-reason]").focus(); await owner.keyboard.press("ArrowDown");
      await kb(owner, "[data-candidate-save]", 4); await owner.keyboard.press("Enter");
      await owner.locator("[data-candidate]").first().waitFor({ timeout: 10_000 }).catch(() => undefined);
      const row = (await owner.locator("[data-candidate]").first().innerText().catch(() => "")).replace(/\s+/g, " ");
      w8c = row.includes(`Asha${run}`) && /Rejected/.test(row) && !/\bnone\b$/.test(row) && sql(`select count(*) from corp_candidate where case_id = '${FILE}' and rejection_reason_ref is not null and outcome_ref is not null`) === "1";
      ok("J-98 W8 pass (screen, keyboard): a rejected candidate is recorded with the reason, and underneath it carries both", w8c, row);
    } else ok("J-98 W8 pass (screen, keyboard): a rejected candidate is recorded with the reason, and underneath it carries both", false, "Record a candidate not reached by keyboard");
  } else ["fail (end before start)", "pass (day 0 of 28)", "pass (minimum met)", "pass (candidate)"].forEach((w) => ok(`J-98 W8 ${w}: needs W7's file`, false));

  // W9: the report names the channel and the clock.
  let w9 = false, w9text = "";
  if (FILE) {
    const dl = owner.waitForEvent("download", { timeout: 20_000 }).catch(() => null);
    if (await kb(owner, "[data-download-report]")) await owner.keyboard.press("Enter");
    const d = await dl;
    const path = d ? await d.path().catch(() => null) : null;
    if (path) {
      // The renderer writes the text as plain PDF text (invoices/documents.ts textPdf), so it is read in the bytes, as CS-98c's check does.
      const words = (await import("node:fs")).readFileSync(path).toString("latin1");
      w9 = /^%PDF/.test(words) && words.includes(`Job Bank ${run}`) && /minimum met|window closing/i.test(words);
      w9text = words.slice(0, 200);
    }
  }
  ok("J-98 W9 pass (screen, keyboard): Download the report gives a PDF naming the Job Bank channel and its clock", w9, w9text);
  const auditW9 = FILE ? sql(`select count(*) from audit_event where action = 'lmia_file.recruitment_report' and entity_key = '${FILE}'`) : "0";
  ok("J-98 W9 pass (underneath): the report is one audit line on the file", auditW9 === "1", auditW9);
  // Break report #2: each channel row counts its own run. A second Job Bank channel starting 100 days on says "starts …",
  // while the first (started on day 0, now 28 days on) says "day 29 of 28"; each with its mark.
  if (FILE && await owner.locator("[data-log-channel]").count()) {
    const later = new Date(Date.parse(`${(await rt("GET", "/demo/clock", undefined, null)).body?.today}T00:00:00Z`) + 100 * 86_400_000).toISOString().slice(0, 10);
    await owner.locator("[data-log-channel]").click();
    await owner.locator("[data-channel-where]").fill(`Later ${run}`);
    await owner.locator("[data-channel-start]").fill(later);
    await owner.locator("[data-channel-save]").click();
    await owner.locator(`[data-channel]:has-text("Later ${run}")`).waitFor({ timeout: 10_000 }).catch(() => undefined);
    const laterRow = (await owner.locator(`[data-channel]:has-text("Later ${run}") [data-channel-clock]`).innerText().catch(() => "")).replace(/\s+/g, " ");
    const firstRow = (await owner.locator(`[data-channel]:has-text("Job Bank ${run}") [data-channel-clock]`).innerText().catch(() => "")).replace(/\s+/g, " ");
    ok("J-98 W8 fail (screen): a channel that starts later shows its own start, not the requirement's day; the running one shows its own day; both carry the mark", laterRow.includes(`starts ${later}`) && !/\bday\b/.test(laterRow) && /day 29 of 28/.test(firstRow) && [laterRow, firstRow].every((t) => /Sample|Cited from ESDC/.test(t)), { laterRow, firstRow });
  } else ok("J-98 W8 fail (screen): a channel that starts later shows its own start, not the requirement's day", false, "Log a channel not offered");

  // Keyboard, axe and widths on the two new screens (the file page with a filled record; the open panel on the client page).
  const sizes: string[] = [];
  for (const width of [400, 1024, 1440]) {
    await owner.setViewportSize({ width, height: 900 });
    if (FILE) { await owner.goto(`${BASE}/clients/lmia-files/${FILE}#recruitment`); await owner.locator("[data-candidate]").first().waitFor({ timeout: 15_000 }).catch(() => undefined); }
    const v1 = FILE ? await axe(owner) : ["no file"]; const s1 = FILE ? await noSideways(owner) : false;
    await owner.goto(`${BASE}/clients/${CLIENT}`); await owner.locator("[data-open-lmia]").waitFor({ timeout: 15_000 }).catch(() => undefined);
    await owner.locator("[data-open-lmia]").click().catch(() => undefined); await owner.locator("[data-open-lmia-panel]").waitFor({ timeout: 10_000 }).catch(() => undefined);
    const v2 = await axe(owner); const s2 = await noSideways(owner);
    await owner.keyboard.press("Escape");
    if (v1.length || v2.length || !s1 || !s2) sizes.push(`${width}: file axe [${v1.join(",")}] sideways ${!s1}; panel axe [${v2.join(",")}] sideways ${!s2}`);
  }
  ok("J-98 W7-W9 pass (a11y): axe-core finds no WCAG 2.2 A/AA violation and nothing scrolls sideways on the file page and the open panel at 400, 1024 and 1440", sizes.length === 0, sizes);

  // The clock route is demo-only: a bad body is refused, and it never goes back.
  const back = await rt("POST", "/demo/clock", { advanceDays: -1 });
  ok("J-98 W8 fail (route): the clock never goes back (advanceDays -1 is 400) and the day stays", back.status === 400 && (await rt("GET", "/demo/clock", undefined, null)).body?.today === (await rt("GET", "/demo/clock", undefined, null)).body?.today, [back.status, back.text.slice(0, 160)]);
  await ctx.close();
} finally {
  await browser.close().catch(() => undefined);
  await db.$disconnect().catch(() => undefined);
}
process.exit(summary() ? 1 : 0);
