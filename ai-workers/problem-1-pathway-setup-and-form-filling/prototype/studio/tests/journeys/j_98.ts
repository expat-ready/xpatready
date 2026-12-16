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
// Parts: FO-2b (#2019, the corporate API: engage, contacts, board, read) and FO-8 (#2255) are on main; the screen steps
// but W4 (Convert to client on the prospect page, which works for a corporate prospect on main) needs QA-604's missing part, the Corporate screens ("FO-4c's" in lead-page.tsx:6, pipeline-page.tsx:6,
// prospect-page.tsx:101), which has NO BACKLOG row: a Lead's row is needed (each failing label says "FO-4c (no BACKLOG
// row, QA-604)"). Where a screen is missing, the step's data is made through FO-2b's route instead (said as "stand-in"),
// so each later step is scored on its own part.
// Sample values only (a run tag in every name); US$0, no model call, no live mail. Run from prototype/ (HEADED=1 opens a
// visible browser):
//   zsh studio/tools/isolated.sh j98 4478 start --ttl 30 PLATFORM_IDENTITY=local && trap 'zsh studio/tools/isolated.sh j98 4478 stop' EXIT && npx tsx --tsconfig studio/api/tsconfig.json studio/tests/journeys/j_98.ts j98 4478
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
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "light", reducedMotion: "reduce" });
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
  await ctx.close();
} finally {
  await browser.close().catch(() => undefined);
  await db.$disconnect().catch(() => undefined);
}
process.exit(summary() ? 1 : 0);
