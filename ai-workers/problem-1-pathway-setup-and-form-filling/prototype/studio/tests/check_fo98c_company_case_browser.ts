// FO-98c (R1.98 clause 2 as narrowed by P-916, "employer and contacts carry onto the case"; QA-905; concept
// product/screens/fo-4-sales/addendum-fo-98c.md r2): a case for a won company, walked in a browser on an isolated copy
// (its own database and port, never :4400), with the API and the database read underneath. Each C line has a pass and
// the case that must fail:
//   C1 a COMPANY client's page lists its live contacts, one line per person with each role (a person with two roles is
//      one line) / a PERSON client's page shows no Contacts section; an ended contact is not listed;
//   C2 the card's Program select lists the startable programs that are not of a Corporate pathway / never the Corporate
//      LMIA program; "Choose a program." with none chosen, nothing sent; with no program released the card says so;
//   C3 the Principal applicant select lists the contacts with none chosen first / never the company's name;
//      "Choose the principal applicant." with none chosen; a company with no live contact: the card says to add one and
//      the button is off;
//   C4 the opened case's header names the company as its client (employer) with its contacts / a PERSON client's case
//      shows no employer line;
//   C5 the API refuses, each 422 with nothing written: a person who is not a contact, an ended contact, a typed principal
//      name, a Corporate program, no contact, and a contact on a PERSON client's offer / a live contact opens (201); the
//      offer read gives a company no principal name and no Corporate program;
//   C6 axe clean (WCAG 2.2 A/AA) on the client page and the case page; no sideways scroll at 375 and 1440 px.
// Sample rows only; US$0, no model call; live AI off. Run from prototype/ (HEADED=1 opens a visible browser):
//   zsh studio/tools/isolated.sh fo98c 4562 start PLATFORM_IDENTITY=local PROSPECT_WON_POLL_MS=500 && tsx studio/tests/check_fo98c_company_case_browser.ts 4562 xr_studio_fo98c
import "reflect-metadata";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { createRequire } from "node:module";
import { chromium, type Browser, type Page } from "playwright";
import { seedSampleFirmsFrontOffice } from "../api/src/front-office/firm-seed.ts";
import { seedSampleFirms } from "../api/src/platform/seed-sample-firms.ts";
import { client, recorder } from "./runtime/api.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
import caseDetails from "./lib/case-details.cjs"; // PL-22-K5: the client line is in the case's Details
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const [PORT, DBNAME] = [Number(process.argv[2] ?? 4562), process.argv[3] ?? "xr_studio_fo98c"];
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`;
const POLL = Number(process.env.PROSPECT_WON_POLL_MS) || 500;
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => rawSql(q).split("\n").map((l) => l.trim()).find((l) => l && !/^(BEGIN|COMMIT|ROLLBACK|INSERT \d+ \d+|UPDATE \d+|DELETE \d+)$/.test(l)) ?? "";
const run = Date.now().toString(36);
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });
type Ans = { status: number; body: any; text: string };   // eslint-disable-line @typescript-eslint/no-explicit-any -- API answers are read loosely, as in the other checks
const api = async (t: string | null, method: string, path: string, body?: unknown, actor?: string): Promise<Ans> => {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { "content-type": "application/json", ...(t ? { authorization: `Bearer ${t}` } : {}), ...(actor ? { "x-actor": actor } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await r.text(); let j: unknown = null; try { j = JSON.parse(text); } catch { /* not JSON */ }
  return { status: r.status, body: j, text };
};
const LMIA_WORKER = "With an LMIA – inside Canada", CORPORATE_LMIA = "High-wage position";

// ------------------------------------------------------------------------------------------------ setup (Sample)
await seedSampleFirms(db);
const fo = await seedSampleFirmsFrontOffice(db);
const A = sql(`select id from platform_firm where key = 'sample-firm'`);
const comboId = (label: string) => sql(`select coalesce((select c.id::text from combination c where c.label = '${label}' and c.retired_at is null and exists (select 1 from config_release r where r.combination_id = c.id) limit 1), '')`);
if (!comboId(LMIA_WORKER)) await api(null, "POST", "/demo/load", { sample: "configured" }, "user-A");
const WORKER = comboId(LMIA_WORKER), VV = comboId("Visitor visa");
// The configured Sample releases no Corporate program: the Corporate LMIA combination (unreleased) is used for BR-3's refusal,
// and the list's filter is proven by marking the worker program's own Pathway Corporate for a moment (C2 fail, below).
const CORP = sql(`select coalesce((select id::text from combination where label = '${CORPORATE_LMIA}' and retired_at is null limit 1), '')`);
const PATHWAY = sql(`with recursive up as (select p.id, p.workspace_id, p.parent_node_key, p.node_kind::text as kind, 0 as d from combination x join program_def p on p.id = x.program_def_id where x.id = '${WORKER}'
  union all select p.id, p.workspace_id, p.parent_node_key, p.node_kind::text, up.d + 1 from program_def p join up on p.workspace_id = up.workspace_id and p.program_node_key = up.parent_node_key where up.d < 32)
  select coalesce((select id::text from up where kind = 'PATHWAY' order by d limit 1), '')`);
const R = sql(`select id from platform_staff where actor_id = 'user-R'`);
const signIn = async (firmKey: string, actorId: string): Promise<string> => {
  const r = await api(null, "POST", "/platform/session/local", { firmKey, actorId, secondStep: true });
  if (r.body?.token) return r.body.token as string;
  console.error(`STOP  local sign-in refused for ${actorId} (start the copy with PLATFORM_IDENTITY=local): ${r.text.slice(0, 300)}`); process.exit(2);
};
const TA = await signIn("sample-firm", "user-R");
ok("FO-98c setup: the Sample firm, its front office, the configured Sample (the worker's LMIA program released, the Corporate LMIA program on file) and the Owner signed in",
  !!A && fo.failed.length === 0 && !!WORKER && !!CORP && !!PATHWAY && !!VV && !!TA, { WORKER, CORP, PATHWAY, VV, failed: fo.failed });

let n = 0;
const lead = async (given: string, serviceCombo?: string) => {
  const p = sql(`insert into fo_person (id, firm_id, given_names, family_name, email, created_by, updated_at) values (gen_random_uuid(), '${A}', '${given}${run}', 'Sample', 'fo98c.${++n}.${run}@example.org', 'seed:fo98c', now()) returning id`);
  const service = serviceCombo ? (sql(`select coalesce((select id::text from fo_service where firm_id = '${A}' and combination_id = '${serviceCombo}' limit 1), '')`)
    || sql(`insert into fo_service (firm_id, label, combination_id, sort_order, created_by) values ('${A}', 'Sample service', '${serviceCombo}', 900, 'seed:fo98c') returning id`)) : null;
  return { person: p, lead: sql(`insert into fo_lead (id, firm_id, person_id, door, source, owner_staff_id, ${service ? "interested_in_service_id, " : ""}created_by, updated_at) values (gen_random_uuid(), '${A}', '${p}', 'MANUAL', 'Phone call', '${R}', ${service ? `'${service}', ` : ""}'seed:fo98c', now()) returning id`) };
};
const convert = async (prospectId: string) => {
  await api(TA, "POST", "/front-office/conflict-checks", { prospectId, requestId: crypto.randomUUID(), result: "NO_CONFLICT" });
  return api(TA, "POST", `/front-office/prospects/${prospectId}/convert`, {});
};
const clientOf = async (prospectId: string) => {
  for (let i = 0; i < 40; i++) { const id = sql(`select coalesce((select id::text from case_client where prospect_id = '${prospectId}'), '')`); if (id) return id; await new Promise((r) => setTimeout(r, POLL)); }
  return "";
};
/** A won company: its prospect engaged as Corporate (FO-2b's route), the lead's person its primary contact, plus `extra`. */
const wonCompany = async (name: string, extra: { given: string; role: string }[]) => {
  const l = await lead("Lena");
  const e = await api(TA, "POST", `/front-office/leads/${l.lead}/engage/corporate`, { companyName: `${name} ${run} Ltd`, newCompany: true });
  const co = sql(`select subject_company_id from fo_prospect where id = '${e.body?.id}'`);
  const people: Record<string, string> = { Lena: l.person };
  for (const x of extra) {
    const c = await api(TA, "POST", `/front-office/companies/${co}/contacts`, { role: x.role, givenNames: `${x.given}${run}`, familyName: "Sample", email: `fo98c.${x.given.toLowerCase()}.${++n}.${run}@example.org`, confirmedNew: true });
    people[x.given] = people[x.given] ?? sql(`select coalesce((select person_id::text from fo_company_contact c join fo_person p on p.id = c.person_id where c.company_id = '${co}' and p.given_names = '${x.given}${run}' limit 1), '')`);
    if (c.status >= 400 && !people[x.given]) throw new Error(`contact ${x.given}: ${c.status} ${c.text.slice(0, 200)}`);
  }
  await convert(String(e.body?.id));
  return { name: `${name} ${run} Ltd`, prospect: String(e.body?.id), company: co, client: await clientOf(String(e.body?.id)), people };
};
const casesOf = (clientId: string) => Number(sql(`select count(*) from runtime_case where client_id = '${clientId}'`));

const W = await wonCompany("Maple Foods", [{ given: "Omar", role: "HR" }, { given: "Ravi", role: "OTHER" }, { given: "Ella", role: "BILLING" }]);
// Omar also signs for the company (a second live row for one person), and Ella's only contact row is ended.
await api(TA, "POST", `/front-office/companies/${W.company}/contacts`, { role: "SIGNATORY", personId: W.people.Omar });
if (!sql(`select count(*) from fo_company_contact where company_id = '${W.company}' and person_id = '${W.people.Omar}' and role = 'SIGNATORY' and valid_to is null`).startsWith("1"))
  sql(`insert into fo_company_contact (firm_id, company_id, person_id, role, created_by) values ('${A}', '${W.company}', '${W.people.Omar}', 'SIGNATORY', 'seed:fo98c') returning id`);
sql(`update fo_company_contact set valid_to = now() where company_id = '${W.company}' and person_id = '${W.people.Ella}' returning id`);
const E = await wonCompany("Birch Tools", []);   // its only contact (the lead's person) is ended below: no live contact
sql(`update fo_company_contact set valid_to = now() where company_id = '${E.company}' returning id`);
const P = await (async () => { const l = await lead("Pia", VV); const e = await api(TA, "POST", `/front-office/leads/${l.lead}/engage`); await convert(String(e.body?.id)); return { client: await clientOf(String(e.body?.id)), person: l.person, name: `Pia${run} Sample` }; })();
ok("FO-98c setup: two won companies (one with Lena, Omar as HR and Signatory, Ravi as Other and Ella ended; one with no live contact) and a won person (Pia, the Visitor visa) are clients",
  !!W.client && !!W.people.Omar && !!W.people.Ravi && !!E.client && !!P.client, { W: W.client, E: E.client, P: P.client, people: W.people });

// Review r1 I1: a company whose contacts' names cannot name a principal applicant: one letter, and none at all (a person
// import may store no name). Rows written straight to the tables (FO-2b's route refuses both names).
const S = await wonCompany("Oak Mills", []);
const shortName = sql(`insert into fo_person (id, firm_id, given_names, created_by, updated_at) values (gen_random_uuid(), '${A}', 'Q', 'seed:fo98c', now()) returning id`);
const noName = sql(`insert into fo_person (id, firm_id, email, created_by, updated_at) values (gen_random_uuid(), '${A}', 'fo98c.noname.${run}@example.org', 'seed:fo98c', now()) returning id`);
// Break m4: a name that is one emoji, and one with a zero-width space (the opening's own rule refuses both).
const emojiName = sql(`insert into fo_person (id, firm_id, given_names, created_by, updated_at) values (gen_random_uuid(), '${A}', '😀', 'seed:fo98c', now()) returning id`);
const zwName = sql(`insert into fo_person (id, firm_id, given_names, created_by, updated_at) values (gen_random_uuid(), '${A}', E'Ann\\u200bSample', 'seed:fo98c', now()) returning id`);
for (const who of [shortName, noName, emojiName, zwName]) sql(`insert into fo_company_contact (firm_id, company_id, person_id, role, created_by) values ('${A}', '${S.company}', '${who}', 'OTHER', 'seed:fo98c') returning id`);

// ------------------------------------------------------------------------------------------------ C5 the API, first
const off = await api(TA, "GET", `/runtime/clients/${W.client}/offer`);
const progIds = ((off.body?.offer?.company?.programs ?? []) as { id: string }[]).map((x) => x.id);
ok("FO-98c C5 pass: the company's offer gives no principal name, its contacts, and programs with the worker's LMIA program",
  off.status === 200 && off.body?.offer?.principalName === null && (off.body?.offer?.company?.contacts ?? []).length === 3 && progIds.includes(WORKER), [off.status, off.text.slice(0, 300)]);
ok("FO-98c C5 fail: the company's offer never lists the Corporate LMIA program", !progIds.includes(CORP), progIds);
const person = await api(TA, "GET", `/runtime/clients/${P.client}/offer`);
ok("FO-98c C5 fail: a person client's offer has no company part and pre-fills the person's name", person.status === 200 && person.body?.offer && !("company" in person.body.offer) && person.body.offer.principalName === P.name, person.text.slice(0, 200));
// C2 fail: the worker program's Pathway marked Corporate for a moment: the offer leaves it out and the opening refuses it.
// Its name key is set aside too (one Corporate "Temporary residence" Pathway already exists: program_def_parent_type_name_key).
const [was, wasKey] = sql(`select coalesce(client_type::text, '') || '|' || coalesce(name_key, '') from program_def where id = '${PATHWAY}'`).split("|");
sql(`update program_def set client_type = 'CORPORATE', name_key = name_key || '-fo98c' where id = '${PATHWAY}' returning id`);
try {
  const o2 = await api(TA, "GET", `/runtime/clients/${W.client}/offer`);
  ok("FO-98c C2 fail: a startable program whose Pathway is Corporate is left out of the company's offer (the filter, not the release)", o2.status === 200 && !((o2.body?.offer?.company?.programs ?? []) as { id: string }[]).some((x) => x.id === WORKER), o2.text.slice(0, 300));
  const r2 = await api(TA, "POST", `/runtime/clients/${W.client}/open-case`, { clientActor: "user-P", combinationId: WORKER, principalContactId: W.people.Ravi });
  ok("FO-98c C5 fail: that program is refused 422 PROGRAM_NOT_OFFERED, nothing opened", r2.status === 422 && r2.body?.code === "PROGRAM_NOT_OFFERED" && casesOf(W.client) === 0, [r2.status, r2.text.slice(0, 200)]);
} finally { sql(`update program_def set client_type = ${was ? `'${was}'` : "null"}, name_key = ${wasKey ? `'${wasKey}'` : "null"} where id = '${PATHWAY}' returning id`); }
const open = (clientId: string, body: Record<string, unknown>) => api(TA, "POST", `/runtime/clients/${clientId}/open-case`, { clientActor: "user-P", ...body });
const refusals: [string, string, Record<string, unknown>, string][] = [
  ["a person who is not one of the company's contacts (Pia)", W.client, { combinationId: WORKER, principalContactId: P.person }, "PRINCIPAL_NOT_A_CONTACT"],
  ["an ended contact (Ella)", W.client, { combinationId: WORKER, principalContactId: W.people.Ella }, "PRINCIPAL_NOT_A_CONTACT"],
  ["no contact chosen", W.client, { combinationId: WORKER }, "PRINCIPAL_NOT_A_CONTACT"],
  ["a typed principal name (the company's)", W.client, { combinationId: WORKER, principal: { displayName: W.name } }, "PRINCIPAL_FROM_CONTACTS"],
  ["the Corporate LMIA program", W.client, { combinationId: CORP, principalContactId: W.people.Ravi }, "PROGRAM_NOT_OFFERED"],
  ["no program", W.client, { principalContactId: W.people.Ravi }, "PROGRAM_REQUIRED"],
  ["a contact on a person client's offer", P.client, { principalContactId: W.people.Ravi }, "PRINCIPAL_CONTACT_NOT_HERE"],
  ["a contact whose name is one letter (Q)", S.client, { combinationId: WORKER, principalContactId: shortName }, "PRINCIPAL_NAME_TOO_SHORT"],
  ["a contact with no name on file", S.client, { combinationId: WORKER, principalContactId: noName }, "PRINCIPAL_NAME_TOO_SHORT"],
  ["a contact whose name is one emoji", S.client, { combinationId: WORKER, principalContactId: emojiName }, "PRINCIPAL_NAME_TOO_SHORT"],
  ["a contact whose name holds a zero-width space", S.client, { combinationId: WORKER, principalContactId: zwName }, "PRINCIPAL_NAME_TOO_SHORT"],
];
for (const [what, cl, body, code] of refusals) {
  const r = await open(cl, body);
  ok(`FO-98c C5 fail: ${what} is refused 422 ${code}, nothing opened`, r.status === 422 && r.body?.code === code && casesOf(cl) === 0, [r.status, r.text.slice(0, 220)]);
}

// ------------------------------------------------------------------------------------------------ the browser
const browser: Browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1", slowMo: process.env.HEADED === "1" ? 200 : 0 }));
const errs: string[] = [];
const tab = async (token: string, actor = "user-O") => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "light", reducedMotion: "reduce" });
  await ctx.addInitScript((x) => { sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: x.token, expiresAt: Date.now() + 3_600_000 })); localStorage.setItem("xr-actor", x.actor); }, { token, actor });
  const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(e.message)); return p;
};
const text = async (p: Page, sel = "main") => (await p.locator(sel).innerText().catch(() => "")).replace(/\s+/g, " ");
const axe = async (p: Page, what: string) => { const v = (await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations; ok(`FO-98c C6 axe: ${what}: no WCAG 2.2 A/AA violation`, v.length === 0, v.map((x) => `${x.id}: ${x.nodes.length}`)); };
const fits = async (p: Page, what: string) => { const out: boolean[] = []; for (const width of [375, 1440]) { await p.setViewportSize({ width, height: 900 }); await p.waitForTimeout(300); out.push(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)); } await p.setViewportSize({ width: 1440, height: 900 }); ok(`FO-98c C6: ${what}: no sideways scroll at 375 and 1440 px`, out.every(Boolean), out); };

try {
  const p = await tab(TA);
  // C1
  await p.goto(`${BASE}/clients/${W.client}`);
  await p.locator("[data-offer-card]").waitFor({ timeout: 15_000 });
  const lines = await p.locator("[data-client-contact]").allInnerTexts();
  const omar = lines.find((l) => l.includes(`Omar${run}`)) ?? "";
  ok("FO-98c C1 pass: the company client's page lists Lena (Primary contact) first, then Omar once with HR and Signatory, and Ravi (Other)",
    lines.length === 3 && lines[0].includes(`Lena${run}`) && lines[0].includes("Primary contact") && omar.includes("HR") && omar.includes("Signatory") && lines.some((l) => l.includes(`Ravi${run}`) && l.includes("Other")), lines);
  ok("FO-98c C1 fail: the ended contact (Ella) is not listed", !lines.some((l) => l.includes(`Ella${run}`)), lines);
  // C2, C3 on the card
  const prog = p.locator("[data-offer-program-select]"), who = p.locator("[data-offer-principal-select]");
  const progs = await prog.locator("option").allInnerTexts(), whos = await who.locator("option").allInnerTexts();
  ok("FO-98c C2 pass: the Program select starts at \"Choose a program\" and lists the worker's LMIA program", progs[0] === "Choose a program" && progs.includes(LMIA_WORKER) && (await prog.inputValue()) === "", progs);
  ok("FO-98c C2 fail: the Program select never lists the Corporate LMIA program", !progs.includes(CORPORATE_LMIA), progs);
  ok("FO-98c C3 pass: the Principal applicant select starts at \"Choose the principal applicant\", none chosen, and lists the three contacts", whos[0] === "Choose the principal applicant" && whos.length === 4 && (await who.inputValue()) === "", whos);
  ok("FO-98c C3 fail: the company's name is never offered as principal applicant", !whos.some((o) => o.includes(W.name)) && !(await text(p, "[data-offer-card]")).includes(`Principal applicant ${W.name}`), whos);
  await p.locator("[data-open-case]").click();
  ok("FO-98c C2 fail: Open the case with no program says \"Choose a program.\" at the field and sends nothing", (await p.locator("[data-offer-program-error]").innerText().catch(() => "")) === "Choose a program." && casesOf(W.client) === 0);
  await prog.selectOption({ label: LMIA_WORKER });
  await p.locator("[data-open-case]").click();
  ok("FO-98c C3 fail: Open the case with no principal says \"Choose the principal applicant.\" at the field and sends nothing", (await p.locator("[data-offer-principal-error]").innerText().catch(() => "")) === "Choose the principal applicant." && casesOf(W.client) === 0);
  await axe(p, "the company client's page with its contacts and the card");
  await fits(p, "the company client's page");
  // C4: opened
  await who.selectOption({ value: W.people.Ravi });
  await p.locator("[data-open-case]").click();
  await p.waitForURL(/\/cases\/[0-9a-f-]{36}/, { timeout: 20_000 }).catch(() => undefined);
  await caseDetails.openCaseDetails(p);
  await p.locator("[data-case-employer]").waitFor({ timeout: 15_000 }).catch(() => undefined);
  const line = await text(p, "[data-case-client-line]");
  ok("FO-98c C5 pass + C4 pass: a live contact (Ravi) opens one case; its header names the company as client (employer) with Lena, Omar and Ravi, not Ella",
    casesOf(W.client) === 1 && line.startsWith(`Client: ${W.name} (employer)`) && [`Lena${run}`, `Omar${run}`, `Ravi${run}`].every((x) => line.includes(x)) && !line.includes(`Ella${run}`), line);
  const principal = sql(`select s.label from runtime_case k join case_participant c on c.case_id = k.id join answer_subject s on s.id = c.subject_id where k.client_id = '${W.client}' and c.role = 'principal'`);
  ok("FO-98c C4 pass (underneath): the case's principal applicant is Ravi, a person, never the company", principal === `Ravi${run} Sample`, principal);
  await axe(p, "the company's case page header");
  // C3 fail: a company with no live contact
  await p.goto(`${BASE}/clients/${E.client}`);
  await p.locator("[data-offer-card]").waitFor({ timeout: 15_000 });
  ok("FO-98c C3 fail: a company with no live contact: the card says to add one first and Open the case is off",
    (await text(p, "[data-offer-no-contact]")) === "Add a contact on the prospect page first." && await p.locator("[data-open-case]").isDisabled() && (await p.locator("[data-no-contacts]").count()) === 1);
  // Review r1 I1 on screen: the nameless and one-letter contacts are listed but cannot be chosen
  await p.goto(`${BASE}/clients/${S.client}`);
  await p.locator("[data-offer-card]").waitFor({ timeout: 15_000 });
  const shortOpts = await p.locator("[data-offer-contact-short]").allInnerTexts();
  ok("FO-98c C3 fail: a contact with no name shows as \"(no name)\", and it and the one-letter contact are listed but cannot be chosen as principal applicant",
    (await text(p, "[data-client-contacts]")).includes("(no name)") && shortOpts.length === 4 && await p.locator("[data-offer-contact-short]").first().isDisabled() && shortOpts.some((o) => o.startsWith("(no name)")), shortOpts);
  // Break m2: a case of a company with five contacts names the first three and links to the rest (Lena opens it).
  const s5 = await open(S.client, { combinationId: WORKER, principalContactId: S.people.Lena });
  await p.goto(`${BASE}/cases/${s5.body?.id}`); await caseDetails.openCaseDetails(p);
  await p.locator("[data-case-employer]").waitFor({ timeout: 15_000 }).catch(() => undefined);
  ok("FO-98c C4 pass (break m2): a company with five contacts: the case header names three and links \"and 2 more\" to the client page",
    s5.status === 201 && (await text(p, "[data-case-employer-more]")) === "and 2 more" && (await p.locator("[data-case-employer-more]").getAttribute("href")) === `/clients/${S.client}`, [s5.status, await text(p, "[data-case-client-line]")]);
  // C1 fail + C4 fail: a person client
  await p.goto(`${BASE}/clients/${P.client}`);
  await p.locator("[data-offer-card]").waitFor({ timeout: 15_000 });
  ok("FO-98c C1 fail: a person client's page shows no Contacts section and no program or contact select",
    (await p.locator("[data-client-contacts]").count()) === 0 && (await p.locator("[data-offer-program-select], [data-offer-principal-select]").count()) === 0);
  await p.locator("[data-open-case]").click();
  await p.waitForURL(/\/cases\/[0-9a-f-]{36}/, { timeout: 20_000 }).catch(() => undefined);
  await caseDetails.openCaseDetails(p);
  await p.locator("[data-case-client-line]").waitFor({ timeout: 15_000 }).catch(() => undefined);
  ok("FO-98c C4 fail: a person client's case shows no employer line (its Client line is the person's, as before)",
    casesOf(P.client) === 1 && (await p.locator("[data-case-employer]").count()) === 0 && (await text(p, "[data-case-client-line]")).includes(P.name));
  // C2 fail: nothing released a case can open on (every combination retired for a moment, then restored)
  const B2 = await wonCompany("Cedar Works", [{ given: "Noor", role: "OTHER" }]);
  const retired = sql(`with r as (update combination set retired_at = now() where retired_at is null returning id) select coalesce(string_agg(id::text, ','), '') from r`);
  try {
    await p.goto(`${BASE}/clients/${B2.client}`);
    await p.locator("[data-offer-card]").waitFor({ timeout: 15_000 });
    ok("FO-98c C2 fail: with no program released, the card says so and offers no button",
      (await text(p, "[data-offer-blocked]")) === "No program can open a case yet. Ask whoever sets up programs to release one." && (await p.locator("[data-open-case]").count()) === 0);
  } finally { if (retired) sql(`update combination set retired_at = null where id in (${retired.split(",").map((x) => `'${x}'`).join(",")}) returning id`); }
  await p.close();
  ok("FO-98c: no script error on any page", errs.length === 0, errs.slice(0, 3));
} finally {
  await browser.close().catch(() => undefined);
  await db.$disconnect().catch(() => undefined);
}
process.exit(summary() ? 1 : 0);
