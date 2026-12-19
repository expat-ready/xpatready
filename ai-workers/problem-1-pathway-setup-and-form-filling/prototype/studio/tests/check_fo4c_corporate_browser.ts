// FO-4c (concept fo-4-sales addendum-fo-4c S1-S3; AG-2-52, -53, -75, -77, -79; QA-604): the Corporate screens in a real
// browser against FO-2b's real routes on an isolated copy (no fake API). Each a pass and a fail:
//   C1  Engage as Corporate with no company name is said at the field and makes nothing; with a name it makes a CORPORATE
//       prospect and opens its page;
//   C2  a company name already on file is answered with the company match (nothing made until the person chooses);
//       "Use this company" engages onto that company (no second company row);
//   C3  the Corporate prospect page shows the company and its contacts; an INDIVIDUAL prospect shows no company panel;
//   C4  Add contact: no role is said at the field and saves nothing; Primary is off while the company has one; a person
//       already on file is offered ("Use this person"), and the pick links that person with the role;
//   C5  the Pipeline switch: the Corporate board lists the company and the Individual board does not; the address keeps
//       `type=CORPORATE` across Board and List, and the List reads the Corporate prospects;
//   C5b a saved view on the Corporate Board stays on the Corporate pipeline when saved and when applied (review r1
//       Important); the Individual board's Views menu does not list it; Back on a Corporate prospect opens the Corporate board;
//   C6  axe clean (WCAG 2.2 AA) with the Engage panel and the Add contact panel open; no sideways scroll at 375 px.
// Sample rows only; US$0, no model call. Usage, from prototype/:
//   zsh studio/tools/isolated.sh screens_fo4c 4543 start PLATFORM_IDENTITY=local && tsx studio/tests/check_fo4c_corporate_browser.ts 4543 xr_studio_screens_fo4c
import "reflect-metadata";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { createRequire } from "node:module";
import { chromium, type Page } from "playwright";
import { seedSampleFirmsFrontOffice } from "../api/src/front-office/firm-seed.ts";
import { platformAuditWorkspaceId } from "../api/src/platform/audit/audit-event.ts";
import { seedSampleFirms } from "../api/src/platform/seed-sample-firms.ts";
import { EVERYONE_SEES_ALL, writeSetting } from "../api/src/platform/settings.ts";
import { client, recorder } from "./runtime/api.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
import shell from "./lib/shell.cjs"; // UI-SHELL-TESTS: the shell's moving parts, read in one place
const { goBack } = shell;
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const PORT = Number(process.argv[2] ?? 4543), DBNAME = process.argv[3] ?? "xr_studio_screens_fo4c", BASE = `http://localhost:${PORT}`;
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => rawSql(q).split("\n").map((l) => l.trim()).find((l) => l && !/^(INSERT \d+ \d+|UPDATE \d+)$/.test(l)) ?? "";
const run = Date.now().toString(36);
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });
await seedSampleFirms(db); await seedSampleFirmsFrontOffice(db);
const A = sql(`select id from platform_firm where key = 'sample-firm'`);
await writeSetting(db, { firmId: A, key: EVERYONE_SEES_ALL.key, value: true, by: "seed:FO-4c-test", workspaceId: await platformAuditWorkspaceId(db as never), reason: "FO-4c" });
const email = sql(`select email from platform_staff where actor_id = 'user-R'`);   // firm A's Owner
const si = await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: "sample-firm", email, secondStep: true }) });
const tok = ((await si.json()) as { token?: string }).token;
if (!tok) { console.error("STOP  local sign-in refused (start the copy with PLATFORM_IDENTITY=local)"); process.exit(2); }
const api = async (method: string, path: string, body?: unknown) => {
  const r = await fetch(`${BASE}/api/front-office${path}`, { method, headers: { authorization: `Bearer ${tok}`, "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
  const t = await r.text(); let b: any = null; try { b = JSON.parse(t); } catch { /* not JSON */ }   // eslint-disable-line @typescript-eslint/no-explicit-any -- read loosely, as the journeys do
  return { status: r.status, body: b };
};
let n = 0;
const lead = async (given: string) => {
  const r = await api("POST", "/leads", { requestId: crypto.randomUUID(), givenNames: `${given}${run}`, familyName: "Sample", email: `fo4c.${++n}.${run}@example.com`, source: "Phone call" });
  return { id: String(r.body?.id), name: `${given}${run} Sample` };
};
const prospectsOf = (leadId: string) => sql(`select count(*) from fo_prospect where lead_id = '${leadId}'`);
const browser = await chromium.launch(launchLib.chromiumOptions());
const errors: string[] = [];
async function page(width = 1440): Promise<Page> {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: "light", reducedMotion: "reduce" }), p = await ctx.newPage();
  await ctx.addInitScript((x) => sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: x, expiresAt: Date.now() + 3_600_000 })), tok);
  p.on("pageerror", (e) => errors.push(String(e))); return p;
}
const axe = async (p: Page) => (await new AxeBuilder({ page: p }).withTags(TAGS).analyze()).violations.map((v) => `${v.id}: ${v.nodes.length}`);
const openEngage = async (p: Page, l: { id: string; name: string }) => {
  await p.goto(`${BASE}/front-office/leads/${l.id}`);
  await p.getByRole("heading", { level: 1, name: l.name }).waitFor({ timeout: 30_000 });
  await p.getByRole("button", { name: "Engage", exact: true }).click();
  await p.getByRole("radio", { name: /Corporate/ }).check();
};
const dialog = (p: Page) => p.getByRole("dialog");

try {
  const p = await page();
  // ------------------------------------------------------------------------------------------------------- C1
  const l1 = await lead("Cora"), CO1 = `Maple Works ${run} Inc`;
  await openEngage(p, l1);
  ok("C6 axe: the Engage panel, Corporate chosen, is clean (WCAG 2.2 AA)", (await axe(p)).length === 0, await axe(p));
  await dialog(p).getByRole("button", { name: "Engage as Corporate" }).click();
  await p.waitForTimeout(600);
  ok("C1 fail: Engage as Corporate with no company name says so at the field, focus goes to it, and no prospect is made",
    (await dialog(p).getByText("Enter the company's name.").count()) === 1 && prospectsOf(l1.id) === "0" && await dialog(p).getByLabel("Company name").evaluate((e) => e === document.activeElement), prospectsOf(l1.id));
  await dialog(p).getByLabel("Company name").fill(CO1);
  await dialog(p).getByRole("button", { name: "Engage as Corporate" }).click();
  await p.waitForURL(/\/front-office\/prospects\//, { timeout: 15_000 });
  const P1 = sql(`select coalesce((select id::text from fo_prospect where lead_id = '${l1.id}' and type = 'CORPORATE'), '')`);
  ok("C1 pass: with a name, a CORPORATE prospect of the company is made and its page opens", !!P1 && p.url().endsWith(`/front-office/prospects/${P1}`), p.url());

  // ------------------------------------------------------------------------------------------------------- C3
  const box = p.locator("[data-company-contacts]");
  await box.getByText(l1.name).waitFor({ timeout: 10_000 });
  ok("C3 pass: the Corporate prospect page shows the company and its contact, the enquirer, as Primary contact",
    (await box.locator("[data-company-name]").innerText()) === CO1 && (await box.locator("[data-contact]").filter({ hasText: l1.name }).locator("[data-contact-role]").innerText()) === "Primary contact");
  const li = await lead("Ivan");
  const ip = await api("POST", `/leads/${li.id}/engage`);
  await p.goto(`${BASE}/front-office/prospects/${ip.body?.id}`);
  await p.getByRole("heading", { level: 1, name: li.name }).waitFor({ timeout: 30_000 });
  await p.waitForTimeout(800);
  ok("C3 fail: an Individual prospect's page shows no company and contacts panel and no Add contact",
    ip.status === 201 && (await p.locator("[data-company-contacts]").count()) === 0 && (await p.getByRole("button", { name: "Add contact" }).count()) === 0, ip.status);

  // ------------------------------------------------------------------------------------------------------- C2
  const l2 = await lead("Dana");
  await openEngage(p, l2);
  await dialog(p).getByLabel("Company name").fill(`maple works ${run}, inc.`);   // the same company, typed another way (AG-2-79 rule 3)
  await dialog(p).getByRole("button", { name: "Engage as Corporate" }).click();
  await dialog(p).locator("[data-company-match]").waitFor({ timeout: 10_000 });
  ok("C2 fail: a company name already on file is answered with the company match; nothing is made yet",
    (await dialog(p).locator("[data-company-offer]").filter({ hasText: CO1 }).count()) === 1 && prospectsOf(l2.id) === "0" && await dialog(p).getByRole("button", { name: "Engage as Corporate" }).isDisabled());
  await dialog(p).getByRole("button", { name: `Use this company: ${CO1}` }).click();
  await p.waitForURL(/\/front-office\/prospects\//, { timeout: 15_000 });
  const co = (pid: string) => sql(`select coalesce((select subject_company_id::text from fo_prospect where lead_id = '${pid}' and type = 'CORPORATE'), '')`);
  ok("C2 pass: Use this company engages onto the company on file (no second company of that name)",
    !!co(l2.id) && co(l2.id) === co(l1.id) && sql(`select count(*) from fo_company where operating_name ilike 'maple works ${run}%'`) === "1");

  // ------------------------------------------------------------------------------------------------------- C4
  await p.goto(`${BASE}/front-office/prospects/${P1}`);
  await p.getByRole("button", { name: "Add contact" }).click();
  const before = sql(`select count(*) from fo_company_contact where company_id = '${co(l1.id)}'`);
  ok("C4 Primary is off while the company has a primary contact", await dialog(p).getByLabel("Role").locator("option[value=PRIMARY]").isDisabled());
  await dialog(p).getByLabel("Given names").fill(`Omar${run}`); await dialog(p).getByLabel("Email").fill(`fo4c.omar.${run}@example.com`);
  ok("C6 axe: the Add contact panel is clean (WCAG 2.2 AA)", (await axe(p)).length === 0, await axe(p));
  await dialog(p).getByRole("button", { name: "Add contact" }).click();
  await p.waitForTimeout(600);
  ok("C4 fail: Add contact with no role says so at the field and saves nothing",
    (await dialog(p).getByText("Choose a role.").count()) === 1 && sql(`select count(*) from fo_company_contact where company_id = '${co(l1.id)}'`) === before);
  // A person already on file: Dana (the second lead's person) is offered by her email, though another given name is typed.
  await dialog(p).getByLabel("Given names").fill(`Bob${run}`); await dialog(p).getByLabel("Email").fill(`fo4c.3.${run}@example.com`);
  await dialog(p).getByLabel("Role").selectOption("SIGNATORY");
  await dialog(p).getByRole("button", { name: "Add contact" }).click();
  await dialog(p).locator("[data-known-person]").waitFor({ timeout: 10_000 });
  const offered = await dialog(p).getByRole("button", { name: "Use this person" }).count();
  await p.waitForTimeout(300);
  ok("C4 break m5: the keyboard lands on the known-person box when it shows", await dialog(p).locator("[data-known-person]").evaluate((e) => e === document.activeElement));
  if (offered) await dialog(p).getByRole("button", { name: "Use this person" }).click();
  await p.waitForTimeout(1200);
  ok("C4 break m2: the toast names the person linked (Dana), not the typed given name (Bob)",
    (await p.getByText(`Dana${run} Sample added to ${CO1} as Signatory.`).count()) === 1 && (await p.getByText(`Bob${run} added`).count()) === 0);
  ok("C4 break M1: after the panel closes, focus is back on Add contact (WCAG 2.4.3)", await p.evaluate(() => document.activeElement?.hasAttribute("data-add-contact-open") ?? false));
  await p.getByRole("button", { name: "Add contact" }).click(); await dialog(p).getByRole("button", { name: "Cancel" }).click(); await p.waitForTimeout(400);
  ok("C4 break M1: Cancel also returns focus to Add contact", await p.evaluate(() => document.activeElement?.hasAttribute("data-add-contact-open") ?? false));
  const dana = sql(`select person_id from fo_lead where id = '${l2.id}'`);
  ok("C4 pass: a person on file is offered, and Use this person links that person as Signatory (no new person)",
    offered === 1 && sql(`select count(*) from fo_company_contact where company_id = '${co(l1.id)}' and person_id = '${dana}' and role = 'SIGNATORY' and valid_to is null`) === "1"
      && (await p.locator("[data-company-contacts] [data-contact]").filter({ hasText: `Dana${run}` }).filter({ hasText: "Signatory" }).count()) === 1, offered);

  // ------------------------------------------------------------------------------------------------------- C5
  await p.goto(`${BASE}/front-office/pipeline`);
  await p.locator("[data-pipeline-switch]").waitFor({ timeout: 30_000 });
  await p.waitForTimeout(1000);
  const indiv = await p.locator("main").innerText();
  ok("C5 fail: the Individual board does not list the company", !indiv.includes(CO1) && indiv.includes(li.name), indiv.slice(0, 160));
  // UI-3a (#7789): the side menu's "Corporate" group heading is a button too; the Pipeline switch is the page's own.
  await p.locator("[data-pipeline-switch]").getByRole("button", { name: "Corporate", exact: true }).click();
  await p.locator("[data-board]").getByText(CO1).first().waitFor({ timeout: 10_000 });
  ok("C5 pass: the Corporate switch shows the Corporate board listing the company, and the address says type=CORPORATE",
    p.url().includes("type=CORPORATE") && (await p.locator("[data-board]").getByText(CO1).count()) >= 1 && !(await p.locator("[data-board]").innerText()).includes(li.name)
      && await p.locator("[data-pipeline-switch]").getByRole("button", { name: "Corporate", exact: true }).getAttribute("aria-pressed") === "true");
  await p.getByRole("button", { name: "List", exact: true }).click();
  await p.locator("[data-prospect-row]").first().waitFor({ timeout: 10_000 });
  ok("C5 pass: the List keeps the Corporate pipeline and lists the company's prospects",
    p.url().includes("type=CORPORATE") && p.url().includes("view=list") && (await p.locator("[data-prospect-row]").filter({ hasText: CO1 }).count()) === 2);
  // C5b: a saved view on the Corporate Board (sources only, so it stays on the Board).
  const views = async () => { await p.locator("[data-views-open]").first().click(); await p.locator("[data-views-pop]").waitFor(); await p.waitForFunction(() => !document.querySelector("[data-views-pop]")?.textContent?.includes("Loading your views")); };
  const VIEW = `Phone employers ${run}`;
  await p.goto(`${BASE}/front-office/pipeline?type=CORPORATE&source=Phone+call`);
  await p.locator("[data-board]").getByText(CO1).first().waitFor({ timeout: 15_000 });
  await views(); await p.locator("[data-save-view-open]").click();
  await p.locator("[data-view-name]").fill(VIEW); await p.locator("[data-save-view]").click(); await p.locator("[data-view-said]").waitFor({ timeout: 10_000 });
  await p.waitForTimeout(800);
  ok("C5b pass: saving a view on the Corporate Board stays on the Corporate board (type=CORPORATE kept, the company still listed, no \"not available\")",
    p.url().includes("type=CORPORATE") && p.url().includes("saved=") && (await p.locator("[data-board]").getByText(CO1).count()) >= 1 && !(await p.locator("main").innerText()).includes("not available"), p.url());
  await p.goto(`${BASE}/front-office/pipeline`);
  await p.locator("[data-board]").waitFor({ timeout: 15_000 });
  await views();
  ok("C5b fail: the Individual board's Views menu does not list the Corporate view", (await p.locator(`[data-view-row="${VIEW}"]`).count()) === 0);
  await p.keyboard.press("Escape");
  await p.goto(`${BASE}/front-office/pipeline?type=CORPORATE`);
  await p.locator("[data-board]").waitFor({ timeout: 15_000 });
  await views(); await p.locator(`[data-view-row="${VIEW}"] [data-apply-view]`).first().click();
  await p.locator("[data-views-open]", { hasText: VIEW }).waitFor({ timeout: 10_000 });
  await p.locator("[data-board]").getByText(CO1).first().waitFor({ timeout: 15_000 });
  ok("C5b pass: applying the Corporate view keeps the Corporate board", p.url().includes("type=CORPORATE") && p.url().includes("source=Phone") && (await p.locator("[data-board]").getByText(CO1).count()) >= 1, p.url());
  await p.goto(`${BASE}/front-office/prospects/${P1}`);
  await p.locator("[data-company-contacts]").waitFor({ timeout: 15_000 });
  await goBack(p);
  await p.locator("[data-pipeline-switch]").waitFor({ timeout: 15_000 });
  ok("C5b pass: Back on a Corporate prospect opens the Corporate board", p.url().includes("type=CORPORATE"), p.url());
  const narrow = await page(375);
  await narrow.goto(`${BASE}/front-office/pipeline?type=CORPORATE`);
  await narrow.locator("[data-pipeline-switch]").waitFor({ timeout: 30_000 });
  ok("C6 no sideways scroll on the Corporate pipeline at 375 px", await narrow.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  ok("no page errors in the browser", errors.length === 0, errors.slice(0, 3));
} finally {
  await browser.close().catch(() => undefined);
  await db.$disconnect().catch(() => undefined);
}
process.exit(summary() ? 1 : 0);
