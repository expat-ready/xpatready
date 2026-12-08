// PF-22s part 4 (R1.95; concept screens/PF-22s/concept-draft.md §3 BR-1..10 and §6, approved by Lead 14 on #3862, 4 Dec, with
// required fields WARN): My account → Custom fields and the shared record panel, walked in a browser on an isolated copy (its own
// database and port, never :4400), with the API and the database read underneath. Each rule has a pass and a fail:
//   BR-1  an Owner adds a required "Choose one" field on the screen; fail: a Case Manager reads "Only an Owner or Admin…", no Add,
//         POST 403; and a second field with the same label (another case) is refused on the label, nothing added;
//   BR-2  choices: none → "Add at least one choice.", one twice → "“Maple Law” is already a choice."; pass: two distinct ones save;
//   BR-3  the type of an unused field changes; fail: with a value the type is locked with the count, PATCH type → 409 TYPE_FROZEN;
//   BR-4  a new choice is added to a field in use; fail: the used choice cannot be removed (off, "Used on 1 prospect"), 409;
//   BR-5  an unused field archives at once, with Undo; fail: a field in use asks first, the confirm names "1 prospect", Keep changes nothing;
//   BR-6  archived: gone from the record panel, value kept; Un-archive shows the value again;
//   BR-7  at 49 fields Add is on; at 50 it is off with the reason;
//   BR-8  "2500.50" saves in a Number; fail: "abc" is said at the field as the person leaves it and Save sends nothing;
//   BR-9  WARN (Lead 14): Save with the required field blank saves the rest, says "Saved. 1 required field is still empty." and
//         marks it "Required, not filled in"; fail (judge): once filled the mark and the warning are gone; and a stale save
//         (someone saved meanwhile) shows their value under the field ("Now saved: …"), a second Save keeps mine and theirs;
//   BR-10 an editor sees Edit fields; fail: a Read-only person sees the values and no Edit; another firm's Owner gets 404;
//   axe-core (WCAG 2.2 A/AA) on Settings, the field panel and the record panel; 375, 1024 and 1440 px with no sideways scroll;
//   review and break round 1: focus stays on a moved field's arrows; a tiny number never blocks a later save; a field archived
//   while the panel is open leaves it with words and the rest saves.
// Sample firms and Sample values only (a run tag in every name). US$0, no model call; live AI off. Screenshots (deviceScaleFactor 1)
// in product/screens/PF-22s/screenshots/ (git-ignored). Run from prototype/:
//   zsh studio/tools/isolated.sh pf22s 4482 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_pf22s_custom_fields_browser.ts 4482 xr_studio_pf22s
// (the form run-suites.sh reads; it starts and stops the copy itself. By hand, stop it after: isolated.sh pf22s 4482 stop)
import "reflect-metadata";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { chromium, type Page } from "playwright";
import { seedSampleFirmsFrontOffice } from "../api/src/front-office/firm-seed.ts";
import { seedSampleFirms } from "../api/src/platform/seed-sample-firms.ts";
import { platformAuditWorkspaceId } from "../api/src/platform/audit/audit-event.ts";
import { EVERYONE_SEES_ALL, writeSetting } from "../api/src/platform/settings.ts";
import { ACCOUNT_SECTIONS, visibleSections } from "../web/src/modules/platform/account-sections.ts";
import { savedLine, valueText, draftIssue, draftValue, toDraft } from "../web/src/modules/platform/custom-fields/contract.ts";
import { client, recorder } from "./runtime/api.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
import { answerConfirm } from "./lib/confirm-dialog.ts";   // IR-15: the app's own confirm dialog
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const [PORT, DBNAME] = [Number(process.argv[2] ?? 4482), process.argv[3] ?? "xr_studio_pf22s"];
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`, STUDIO = join(import.meta.dirname, "..");
const SHOTS = join(STUDIO, "..", "..", "product", "screens", "PF-22s", "screenshots"); mkdirSync(SHOTS, { recursive: true });
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => (rawSql(q) ?? "").split("\n").map((l) => l.trim()).find((l) => l && !/^(BEGIN|COMMIT|ROLLBACK|INSERT \d+ \d+|UPDATE \d+|DELETE \d+)$/.test(l)) ?? "";
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });
type Ans = { status: number; body: any; text: string };   // eslint-disable-line @typescript-eslint/no-explicit-any -- API answers are read loosely, as in the other checks
const api = async (t: string, method: string, path: string, body?: unknown): Promise<Ans> => {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { authorization: `Bearer ${t}`, ...(body !== undefined ? { "content-type": "application/json" } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await r.text(); let b: unknown = null; try { b = JSON.parse(text); } catch { /* not JSON */ }
  return { status: r.status, body: b, text };
};
const run = `${Date.now().toString(36)}${randomUUID().slice(0, 4)}`;
const CF = "/platform/custom-fields";
const browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
const errs: string[] = [];
let failed = 0;
const pages: Page[] = [];
const axe = async (p: Page) => (await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations;
const ids = (v: { id: string }[]) => v.map((x) => x.id);
const shot = (p: Page, name: string) => p.screenshot({ path: join(SHOTS, `${name}.png`), fullPage: true }).catch(() => undefined);
const noSideways = (p: Page) => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
const settle = (p: Page, ms = 400) => p.waitForTimeout(ms);

try {
  // ------------------------------------------------------------------------------------------------ pure helpers (Node)
  ok("PF-22s contract: the save line says how many required fields are still empty (\"Saved.\", \"Saved. 1 required field is still empty.\", \"… 2 required fields are …\")",
    savedLine(0) === "Saved." && savedLine(1) === "Saved. 1 required field is still empty." && savedLine(2) === "Saved. 2 required fields are still empty.");
  ok("PF-22s contract: values read in words (a date as 15 Dec 2026, yes / no, a list joined) and a wrong number is the port's own words",
    valueText("DATE", "2026-12-15") === "15 Dec 2026" && valueText("CHECKBOX", true) === "Yes" && valueText("MULTI_SELECT", ["A", "B"]) === "A, B"
      && draftIssue({ type: "NUMBER", options: [], label: "Budget" }, "abc") === "Type a number, for example 2500 or 2500.50." && draftIssue({ type: "NUMBER", options: [], label: "Budget" }, "2500.50") === null);
  const NUM = { type: "NUMBER" as const, options: [], label: "Budget" };
  ok("PF-22s contract (break M1, review round 2 nit 2): a stored number goes back into the box in plain digits and reads back as itself (0.0000001, 1e-21, -2500.5, 1e14); fail: String() would give \"1e-7\"",
    [1e-7, 1e-21, -2500.5, 1e14].every((n) => draftValue(NUM, toDraft("NUMBER", n)) === n) && toDraft("NUMBER", 1e-7) === "0.0000001" && String(1e-7) === "1e-7");
  const menu = (keys: string[]) => visibleSections(ACCOUNT_SECTIONS, keys).some((s) => s.path === "/platform/custom-fields");
  ok("PF-22s BR-1: My account lists Custom fields for agent/custom-field:manage; fail: not without it", menu(["agent/custom-field:manage"]) && !menu(["agent/prospect:list"]));

  // ------------------------------------------------------------------------------------------------ setup (Sample)
  await seedSampleFirms(db);
  const fo = await seedSampleFirmsFrontOffice(db);
  const A = sql(`select id from platform_firm where key = 'sample-firm'`);
  await writeSetting(db, { firmId: A, key: EVERYONE_SEES_ALL.key, value: true, by: "system:test", workspaceId: await platformAuditWorkspaceId(db as never) });
  const emailOf = (actor: string) => sql(`select email from platform_staff where actor_id = '${actor}'`);
  const signIn = async (firmKey: string, email: string) => {
    const r = await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey, email, secondStep: true }) });
    const b = (await r.json()) as { token?: string; detail?: string }; if (b.token) return b.token;
    console.error(`STOP  local sign-in refused for ${email} (start the copy with PLATFORM_IDENTITY=local): ${b.detail}`); process.exit(2);
  };
  const readerEmail = `pf22s.reader.${run}@example.com`;
  const readerId = (await db.platformStaff.create({ data: { firmId: A, email: readerEmail, displayName: `Reader ${run} (Sample)`, actorId: `pf22s-reader-${run}`, status: "ACTIVE" } })).id;
  await db.platformRoleGrant.create({ data: { firmId: A, staffId: readerId, role: "READ_ONLY", grantedBy: "seed:pf22s" } });
  const ownerB = sql(`select s.email from platform_staff s join platform_role_grant g on g.staff_id = s.id join platform_firm f on f.id = s.firm_id where f.key = 'sample-solo' and g.role = 'OWNER' limit 1`);
  const T_ID = sql(`select id from platform_staff where actor_id = 'user-T'`);
  const tok = { R: await signIn("sample-firm", emailOf("user-R")), T: await signIn("sample-firm", emailOf("user-T")), reader: await signIn("sample-firm", readerEmail), B: await signIn("sample-solo", ownerB) };
  const prospect = (given: string) => {
    const pid = sql(`insert into fo_person (id, firm_id, given_names, family_name, email, created_by, updated_at) values (gen_random_uuid(), '${A}', '${given}${run}', 'Sample', 'pf22s.${given.toLowerCase()}.${run}@example.com', 'seed:pf22s', now()) returning id`);
    const lid = sql(`insert into fo_lead (id, firm_id, person_id, door, source, owner_staff_id, state, engaged_at, engaged_by, created_by, updated_at) values (gen_random_uuid(), '${A}', '${pid}', 'MANUAL', 'WEBSITE', '${T_ID}', 'ENGAGED', now(), 'seed:pf22s', 'seed:pf22s', now()) returning id`);
    const id = sql(`insert into fo_prospect (id, firm_id, lead_id, type, stage_id, subject_person_id, primary_contact_person_id, owner_staff_id, created_by, updated_at)
      select gen_random_uuid(), '${A}', '${lid}', 'INDIVIDUAL', (select id from fo_stage where firm_id = '${A}' and pipeline = 'INDIVIDUAL' and key = 'ENGAGED'), '${pid}', '${pid}', '${T_ID}', 'seed:pf22s', now() returning id`);
    sql(`insert into fo_stage_move (firm_id, prospect_id, to_stage_id, cause, by_actor) select firm_id, id, stage_id, 'PERSON', 'seed:pf22s' from fo_prospect where id = '${id}'`);
    return { id, lead: lid, person: pid };
  };
  const ana = prospect("Ana");
  ok("PF-22s setup: the Sample firms, the Owner, a Case Manager, a Read-only person and firm B's Owner signed in; one prospect", fo.failed.length === 0 && !!ana.id && !!readerId && !!tok.B);

  const pageAs = async (t: string, width = 1440): Promise<Page> => {
    const ctx = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: "light", reducedMotion: "reduce" });
    await ctx.addInitScript((x) => sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: x, expiresAt: Date.now() + 3_600_000 })), t);
    const p = await ctx.newPage(); pages.push(p);
    p.on("pageerror", (e) => errs.push(`${e.message}`));
    return p;
  };
  const owner = await pageAs(tok.R), agent = await pageAs(tok.T);
  const field = (label: string) => sql(`select coalesce((select id::text || '|' || key || '|' || type::text || '|' || required::text || '|' || coalesce(archived_at::text, '') || '|' || options::text from plat_custom_field where firm_id = '${A}' and label = '${label}' and archived_at is null), '')`);
  const fields = (label: string) => sql(`select count(*) from plat_custom_field where firm_id = '${A}' and lower(label) = lower('${label}')`);
  const openSettings = async (p: Page, q = "") => { await p.goto(`${BASE}/platform/custom-fields${q}`); await p.locator("h1", { hasText: "Custom fields" }).waitFor(); await p.locator("[data-cf-loading]").waitFor({ state: "detached", timeout: 15_000 }).catch(() => undefined); await settle(p); };
  const panel = (p: Page) => p.getByRole("dialog").last();

  // ------------------------------------------------------------------------------- BR-1: add (Owner) / refused (Agent)
  const REF = `Referral partner ${run}`;
  await openSettings(owner);
  const emptyShown = await owner.locator("[data-cf-empty]").isVisible();
  const v0 = await axe(owner); await shot(owner, "01-settings-empty-1440");
  await owner.locator("[data-cf-add]").click();
  const pnl = panel(owner);
  await pnl.getByLabel("Label", { exact: true }).fill(REF);
  await pnl.getByLabel("Type", { exact: true }).selectOption({ label: "Choose one" });
  // BR-2 fail first: no choice, then a repeated one.
  await pnl.locator("[data-cf-field-save]").click(); await settle(owner, 200);
  const noChoice = (await pnl.locator("#cf-choices-note").innerText()).trim();
  await pnl.getByLabel("Choice 1", { exact: true }).fill("Maple Law");
  await pnl.locator("[data-cf-add-choice]").click();
  await pnl.getByLabel("Choice 2", { exact: true }).fill("maple law ");
  await pnl.locator("[data-cf-field-save]").click(); await settle(owner, 200);
  const twice = (await pnl.locator("#cf-choices-note").innerText()).trim();
  ok("PF-22s BR-2 fail: a \"Choose one\" with no choice says \"Add at least one choice.\"; the same choice twice says it is already a choice; nothing added",
    noChoice === "Add at least one choice." && /“Maple Law” is already a choice\.|already a choice/.test(twice) && fields(REF) === "0", { noChoice, twice });
  await pnl.getByLabel("Choice 2", { exact: true }).fill("Northgate Legal");
  await pnl.getByLabel("Required", { exact: true }).check();
  const previewHas = (await pnl.locator("[data-cf-preview]").innerText()).includes(`${REF} (required)`) && await pnl.locator("[data-cf-preview] select option", { hasText: "Northgate Legal" }).count() === 1;
  const vPanel = await axe(owner); await shot(owner, "02-add-panel-1440");
  await pnl.locator("[data-cf-field-save]").click();
  await owner.locator(`[data-cf-row="${REF}"]`).waitFor({ timeout: 10_000 });
  const ref = field(REF).split("|");
  ok("PF-22s BR-1 pass: on Settings › Custom fields (empty state first) the Owner adds the required \"Choose one\" field with two choices; the preview shows it as staff will; the list and the database hold it",
    emptyShown && previewHas && ref[2] === "SELECT" && ref[3] === "true" && /Maple Law.*Northgate Legal/.test(ref[5] ?? "") && v0.length === 0 && vPanel.length === 0, { ref, v0: ids(v0), vPanel: ids(vPanel) });
  ok("PF-22s BR-2 pass: two distinct choices saved in order", (ref[5] ?? "") === `["Maple Law", "Northgate Legal"]`, ref[5]);
  // Duplicate label (another case, spaces around) refused on the label.
  await owner.locator("[data-cf-add]").click();
  await panel(owner).getByLabel("Label", { exact: true }).fill(`  ${REF.toUpperCase()} `);
  await panel(owner).locator("[data-cf-field-save]").click(); await settle(owner, 300);
  const dupWords = await panel(owner).getByLabel("Label", { exact: true }).evaluate((el) => document.getElementById(el.getAttribute("aria-describedby") ?? "")?.textContent ?? "");
  const dupApi = await api(tok.R, "POST", CF, { kind: "fo_prospect", label: REF.toLowerCase(), type: "TEXT" });
  ok("PF-22s BR-1 fail (duplicate): a second field with the same label in another case is refused on the label (screen and 422), nothing added",
    /is already a field here/.test(dupWords) && dupApi.status === 422 && /already a field here/.test(dupApi.text) && fields(REF) === "1", { dupWords, dupApi: dupApi.status });
  await panel(owner).locator("[data-cf-field-close]").click();
  await answerConfirm(owner, true);   // "Discard your changes to this field?" (IR-15: the app's own dialog)
  await owner.getByRole("dialog").waitFor({ state: "detached", timeout: 10_000 });
  const agentPost = await api(tok.T, "POST", CF, { kind: "fo_prospect", label: `Budget ${run}`, type: "NUMBER" });
  await openSettings(agent);
  ok("PF-22s BR-1 fail: the Case Manager (no agent/custom-field:manage) reads \"Only an Owner or Admin…\", is offered no Add, and POST is 403",
    /Only an Owner or Admin can manage the firm's custom fields\./.test(await agent.locator("main").innerText()) && await agent.locator("[data-cf-add]").count() === 0 && agentPost.status === 403, agentPost.status);

  // ------------------------------------------------------------------------------- more fields through the route (Sample)
  const BUD = `Budget ${run}`, NOTE = `Note ${run}`;
  const bud = await api(tok.R, "POST", CF, { kind: "fo_prospect", label: BUD, type: "NUMBER", helpText: "In Canadian dollars." });
  const note = await api(tok.R, "POST", CF, { kind: "fo_prospect", label: NOTE, type: "TEXT" });
  ok("PF-22s setup: Budget (Number) and Note (Short text) added for prospects", bud.status === 201 && note.status === 201, [bud.status, note.status]);

  // ------------------------------------------------------------------------------- BR-8, BR-9: the record panel (Agent)
  const openProspect = async (p: Page) => { await p.goto(`${BASE}/front-office/prospects/${ana.id}`); await p.locator("[data-cf-section]").waitFor({ timeout: 15_000 }); await settle(p); };
  await openProspect(agent);
  const markBefore = await agent.locator(`[data-cf-row="${ref[1]}"] [data-cf-required-missing]`).innerText().catch(() => "");
  await agent.locator('[data-cf-group="fo_prospect"] [data-cf-edit]').click();
  const ed = panel(agent);
  await ed.getByLabel(BUD, { exact: true }).fill("abc");
  await ed.getByLabel(NOTE, { exact: true }).focus();   // leaves Budget
  await settle(agent, 200);
  const noteId = await ed.getByLabel(BUD, { exact: true }).getAttribute("aria-describedby");
  const atField = noteId ? (await ed.locator(`[id="${noteId}"]`).innerText().catch(() => "")).trim() : "";
  let puts = 0; agent.on("request", (r) => { if (r.method() === "PUT" && r.url().includes("/custom-fields/values/")) puts++; });
  await ed.locator("[data-cf-save]").click(); await settle(agent, 300);
  const summaryWords = await ed.locator("[data-cf-problem]").innerText().catch(() => "");
  const kept = await ed.getByLabel(BUD, { exact: true }).inputValue();
  const v8 = await axe(agent); await shot(agent, "03-record-panel-error-1440");
  ok("PF-22s BR-8 fail: \"abc\" in a Number is said at the field as the person leaves it (\"Type a number, for example 2500 or 2500.50.\") and again in the summary on Save; nothing is sent, the typed text is kept",
    atField === "Type a number, for example 2500 or 2500.50." && /One field needs a change\. Nothing was saved\./.test(summaryWords) && puts === 0 && kept === "abc" && sql(`select count(*) from plat_custom_value where entity_id = '${ana.id}'`) === "0" && v8.length === 0, { atField, summaryWords, puts, v: ids(v8) });
  await ed.getByLabel(BUD, { exact: true }).fill("2500.50");
  await ed.locator("[data-cf-save]").click();
  await agent.locator("[data-cf-saved]", { hasText: "Saved." }).first().waitFor({ timeout: 10_000 });
  const line = (await agent.locator('[data-cf-group="fo_prospect"] [data-cf-saved]').innerText()).trim();
  const markAfter = await agent.locator(`[data-cf-row="${ref[1]}"] [data-cf-required-missing]`).innerText().catch(() => "");
  const budShown = (await agent.locator(`[data-cf-value="${bud.body.key}"]`).innerText()).trim();
  const vRec = await axe(agent); await shot(agent, "04-record-saved-warn-1440");
  ok("PF-22s BR-8 pass: \"2500.50\" saves in Budget and reads 2,500.5", sql(`select value::text from plat_custom_value where entity_id = '${ana.id}' and field_id = '${bud.body.id}'`) === "2500.5" && budShown === "2,500.5", budShown);
  ok("PF-22s BR-9 pass (WARN, Lead 14): Save with the required field blank saves the rest, the panel closes, the line says \"Saved. 1 required field is still empty.\" and the field stays marked \"Required, not filled in\" (as before the save)",
    line === "Saved. 1 required field is still empty." && markBefore === "Required, not filled in" && markAfter === "Required, not filled in" && await agent.getByRole("dialog").count() === 0 && vRec.length === 0, { line, markBefore, markAfter, v: ids(vRec) });

  // ------------------------------------------------------------------------------- BR-9 stale: someone saved meanwhile
  await agent.locator('[data-cf-group="fo_prospect"] [data-cf-edit]').click();
  const ed2 = panel(agent);
  const cur = await api(tok.R, "GET", `${CF}/values/fo_prospect/${ana.id}`);
  const theirs = await api(tok.R, "PUT", `${CF}/values/fo_prospect/${ana.id}`, { version: cur.body.version, values: { [bud.body.key]: 3000 } });
  await ed2.getByLabel(`${REF} (required)`, { exact: true }).selectOption({ label: "Maple Law" });
  await ed2.locator("[data-cf-save]").click();
  await ed2.locator("[data-cf-stale]").waitFor({ timeout: 10_000 });
  const nowLine = (await ed2.locator(`[data-cf-now="${bud.body.key}"]`).innerText().catch(() => "")).trim();
  const mineKept = await ed2.getByLabel(`${REF} (required)`, { exact: true }).inputValue(), budNow = await ed2.getByLabel(BUD, { exact: true }).inputValue();
  const vStale = await axe(agent); await shot(agent, "05-record-stale-1440");
  ok("PF-22s BR-9 fail (stale save): someone saved Budget 3000 after the panel opened; Save is refused (409) and shows their value under the field (\"Now saved: 3,000.\"), keeping mine; nothing of mine saved yet",
    theirs.status === 200 && nowLine === "Now saved: 3,000." && mineKept === "Maple Law" && budNow === "3000" && !sql(`select value::text from plat_custom_value where entity_id = '${ana.id}' and field_id = '${ref[0]}'`) && vStale.length === 0, { nowLine, mineKept, budNow, v: ids(vStale) });
  await ed2.locator("[data-cf-save]").click();
  await agent.getByRole("dialog").waitFor({ state: "detached", timeout: 10_000 });
  const line2 = (await agent.locator('[data-cf-group="fo_prospect"] [data-cf-saved]').innerText()).trim();
  const markGone = await agent.locator(`[data-cf-row="${ref[1]}"] [data-cf-required-missing]`).count();
  ok("PF-22s BR-9 pass (stale save): the second Save keeps mine and theirs (Maple Law, 3000); the line is \"Saved.\"; fail of the warn judge: with the required field filled there is no mark and no warning",
    sql(`select value #>> '{}' from plat_custom_value where entity_id = '${ana.id}' and field_id = '${ref[0]}'`) === "Maple Law" && sql(`select value::text from plat_custom_value where entity_id = '${ana.id}' and field_id = '${bud.body.id}'`) === "3000" && line2 === "Saved." && markGone === 0, { line2, markGone });

  // ------------------------------------------------------------------------------- BR-10: who sees Edit; another firm
  const reader = await pageAs(tok.reader);
  await openProspect(reader);
  const readerSees = (await reader.locator("[data-cf-section]").innerText()).includes("Maple Law"), readerEdit = await reader.locator("[data-cf-edit]").count();
  const otherFirm = await api(tok.B, "GET", `${CF}/values/fo_prospect/${ana.id}`);
  ok("PF-22s BR-10 pass: the Case Manager (an editor) is offered Edit fields", await agent.locator('[data-cf-group="fo_prospect"] [data-cf-edit]').count() === 1);
  ok("PF-22s BR-10 fail: a Read-only person reads the values and is offered no Edit fields; another firm's Owner gets 404 on the values", readerSees && readerEdit === 0 && otherFirm.status === 404, { readerSees, readerEdit, otherFirm: otherFirm.status });
  await reader.context().close();
  // The lead page shows the person's own fields (none yet: no section drawn).
  await agent.goto(`${BASE}/front-office/leads/${ana.lead}`); await agent.locator("h1").first().waitFor(); await settle(agent, 800);
  const leadEmpty = await agent.locator("[data-cf-section]").count();
  const pf = await api(tok.R, "POST", CF, { kind: "fo_person", label: `Passport country ${run}`, type: "TEXT" });
  await agent.reload(); await agent.locator("[data-cf-section]").waitFor({ timeout: 10_000 });
  // Copilot on #4876 (EXPERIENCE §4): while a record's fields load, the section says so, then shows the fields.
  await agent.route("**/api/platform/custom-fields/values/**", async (r) => { await new Promise((ok) => setTimeout(ok, 1500)); await r.continue(); });
  await agent.goto(`${BASE}/front-office/prospects/${ana.id}`);
  const loadingShown = await agent.locator("[data-cf-section-loading]").waitFor({ timeout: 5_000 }).then(() => true, () => false);
  const loadingText = loadingShown ? await agent.locator("[data-cf-section-loading]").innerText() : "";
  await agent.locator("[data-cf-section]").waitFor({ timeout: 15_000 }); await agent.unrouteAll({ behavior: "wait" });
  ok("PF-22s record panel: a slow read shows \"Loading the custom fields…\" in the section, then the fields", loadingShown && loadingText.includes("Loading the custom fields") && await agent.locator("[data-cf-section-loading]").count() === 0, { loadingShown, loadingText });
  ok("PF-22s record panel: the lead page draws no section while people have no fields, and the person's field once one exists", leadEmpty === 0 && pf.status === 201 && (await agent.locator("[data-cf-section]").innerText()).includes(`Passport country ${run}`));

  // ------------------------------------------------------------------------------- BR-3, BR-4: frozen type, choice in use
  await openSettings(owner);
  await owner.getByRole("button", { name: `Edit ${NOTE}` }).click();
  await panel(owner).getByLabel("Type", { exact: true }).selectOption({ label: "Long text" });
  await panel(owner).locator("[data-cf-field-save]").click();
  await owner.getByRole("dialog").waitFor({ state: "detached", timeout: 10_000 });
  ok("PF-22s BR-3 pass: the type of an unused field (Note) changes on the screen", field(NOTE).split("|")[2] === "LONG_TEXT", field(NOTE));
  await owner.getByRole("button", { name: `Edit ${REF}` }).click();
  const ep = panel(owner);
  const typeOff = await ep.getByLabel("Type", { exact: true }).isDisabled();
  const lockedWords = (await ep.locator("[data-cf-type-locked]").innerText().catch(() => "")).trim();
  const typeApi = await api(tok.R, "PATCH", `${CF}/${ref[0]}`, { type: "TEXT" });
  ok("PF-22s BR-3 fail: with a value the type is locked and says why with the count; PATCH type → 409 TYPE_FROZEN",
    typeOff && lockedWords === "The type cannot change: 1 prospect has a value. To use another type, archive this field and add a new one." && typeApi.status === 409 && typeApi.body?.code === "TYPE_FROZEN", { lockedWords, typeApi: typeApi.status });
  const mapleOff = await ep.getByLabel("Choice 1", { exact: true }).isDisabled(), removeOff = await ep.getByRole("button", { name: "Remove choice 1: Maple Law" }).isDisabled();
  const inUseWords = (await ep.locator("[data-cf-choice-in-use]").first().innerText().catch(() => "")).trim();
  const removeApi = await api(tok.R, "PATCH", `${CF}/${ref[0]}`, { options: ["Northgate Legal"] });
  ok("PF-22s BR-4 fail: the choice in use (Maple Law) cannot be removed or renamed: its box and Remove are off with \"Used on 1 prospect, so it cannot be removed.\"; PATCH → 409 OPTION_IN_USE",
    mapleOff && removeOff && inUseWords === "Used on 1 prospect, so it cannot be removed." && removeApi.status === 409 && removeApi.body?.code === "OPTION_IN_USE", { inUseWords, removeApi: removeApi.status });
  await ep.locator("[data-cf-add-choice]").click();
  await ep.getByLabel("Choice 3", { exact: true }).fill("Harbour Law");
  await ep.locator("[data-cf-field-save]").click();
  await owner.getByRole("dialog").waitFor({ state: "detached", timeout: 10_000 });
  ok("PF-22s BR-4 pass: a new choice is added to the field in use", /Harbour Law/.test(field(REF)), field(REF));

  // ------------------------------------------------------------------------------- order (Move up / down)
  const orderOf = () => sql(`select string_agg(label, ' > ' order by position) from plat_custom_field where firm_id = '${A}' and entity_kind = 'fo_prospect' and archived_at is null`);
  await owner.getByRole("button", { name: `Move up: ${NOTE}` }).focus(); await owner.keyboard.press("Enter"); await settle(owner, 1200);
  const focusAfterMove = await owner.evaluate(() => document.activeElement?.getAttribute("aria-label") ?? document.activeElement?.tagName ?? "");
  ok("PF-22s order: Move up by keyboard puts Note above Budget (the list and the database) and focus stays on Note's arrows (review round 1 Important 1, break M2)",
    orderOf() === `${REF} > ${NOTE} > ${BUD}` && /^Move (up|down): Note /.test(focusAfterMove), { order: orderOf(), focusAfterMove });

  // ------------------------------------------------------------------------------- BR-5, BR-6: archive and un-archive
  await owner.getByRole("button", { name: `Edit ${NOTE}` }).click();
  await panel(owner).locator("[data-cf-archive]").click();
  await settle(owner, 800);
  const noteArchived = !!sql(`select archived_at from plat_custom_field where firm_id = '${A}' and label = '${NOTE}'`) && await owner.getByRole("dialog").count() === 0;
  const undoShown = await owner.locator("[data-cf-undo]").isVisible(), focusAfterArchive = await owner.evaluate(() => document.activeElement?.tagName ?? "");
  ok("PF-22s BR-5 pass: a field with no value (Note) archives at once, without a confirm, says so with Undo, and focus goes to the heading", noteArchived && undoShown && focusAfterArchive === "H1", { undoShown, focusAfterArchive });
  // Copilot on #4876: an Undo that fails keeps Undo on the page, so it can be tried again.
  await owner.route("**/api/platform/custom-fields/*", (r) => r.request().method() === "PATCH"
    ? r.fulfill({ status: 409, contentType: "application/problem+json", body: JSON.stringify({ code: "STALE_VERSION", title: "Someone changed this field after you opened it.", detail: "Someone changed this field after you opened it." }) })
    : r.continue(), { times: 1 });
  await owner.locator("[data-cf-undo]").click(); await settle(owner, 1200);
  const undoKept = await owner.locator("[data-cf-undo]").isVisible(), stillArchived = !!sql(`select archived_at from plat_custom_field where firm_id = '${A}' and label = '${NOTE}'`);
  ok("PF-22s BR-5 fail (Undo refused): the field stays archived, Undo stays on the page and the problem shows", undoKept && stillArchived && (await owner.locator("[data-cf-page-problem]").innerText()).includes("Someone changed"), { undoKept, stillArchived });
  await owner.locator("[data-cf-undo]").click(); await settle(owner, 1200);
  ok("PF-22s BR-5 pass (Undo, review round 1 Important 2): Undo brings Note back in its place", !sql(`select archived_at from plat_custom_field where firm_id = '${A}' and label = '${NOTE}'`) && orderOf() === `${REF} > ${NOTE} > ${BUD}` && await owner.locator("[data-cf-undo]").count() === 0, orderOf());
  await owner.getByRole("button", { name: `Edit ${REF}` }).click();
  await panel(owner).locator("[data-cf-archive]").click();
  const conf = owner.getByRole("dialog", { name: `Archive “${REF}”?` });
  await conf.waitFor({ timeout: 10_000 });
  const confWords = (await conf.locator("[data-cf-archive-count]").innerText()).trim();
  const vConf = await axe(owner); await shot(owner, "06-archive-confirm-1440");
  await conf.locator("[data-cf-keep]").click(); await settle(owner, 300);
  const stillActive = field(REF) !== "";
  ok("PF-22s BR-5 fail: a field in use asks first; the confirm names \"1 prospect has a value in this field…\"; Keep the field changes nothing",
    confWords === "1 prospect has a value in this field. The values are kept but hidden from prospects and filters. You can un-archive it at any time." && stillActive && vConf.length === 0, { confWords, v: ids(vConf) });
  await owner.getByRole("button", { name: `Edit ${REF}` }).click();
  await panel(owner).locator("[data-cf-archive]").click();
  await owner.getByRole("dialog", { name: `Archive “${REF}”?` }).locator("[data-cf-archive-confirm]").click();
  await settle(owner, 1000);
  ok("PF-22s BR-5 pass: Archive field archives it; the value is kept", field(REF) === "" && sql(`select count(*) from plat_custom_value where field_id = '${ref[0]}'`) === "1");
  await openProspect(agent);
  const goneFromPanel = !(await agent.locator("[data-cf-section]").innerText()).includes(REF);
  await owner.locator("[data-cf-show-archived]").click();
  const vArch = await axe(owner); await shot(owner, "07-archived-1440");
  await owner.getByRole("button", { name: `Un-archive ${REF}` }).click(); await settle(owner, 1000);
  await openProspect(agent);
  const back = (await agent.locator(`[data-cf-value="${ref[1]}"]`).innerText().catch(() => "")).trim();
  ok("PF-22s BR-6 fail: the archived field is gone from the record panel", goneFromPanel);
  ok("PF-22s BR-6 pass: Un-archive (under Show archived) shows the kept value again on the prospect", back === "Maple Law" && vArch.length === 0, { back, v: ids(vArch) });

  // ------------------------------------------------------------------------------- BR-7: the limit (companies)
  for (let i = 0; i < 49; i++) await api(tok.R, "POST", CF, { kind: "fo_company", label: `Company field ${i} ${run}`, type: "TEXT" });
  await openSettings(owner, "?kind=fo_company");
  const at49 = await owner.locator("[data-cf-add]").isEnabled();
  await api(tok.R, "POST", CF, { kind: "fo_company", label: `Company field 49 ${run}`, type: "TEXT" });
  await openSettings(owner, "?kind=fo_company");
  const at50 = await owner.locator("[data-cf-add]").isDisabled(), limitWords = (await owner.locator("[data-cf-limit]").innerText().catch(() => "")).trim();
  ok("PF-22s BR-7 pass: with 49 company fields Add is on", at49);
  ok("PF-22s BR-7 fail: at 50 Add is off and says \"Your firm has 50 company fields, the most allowed. Archive one to add another.\"", at50 && limitWords === "Your firm has 50 company fields, the most allowed. Archive one to add another.", limitWords);

  // ------------------------------------------------------------------------------- break M1: a tiny number never blocks a later save
  await openProspect(agent);
  await agent.locator('[data-cf-group="fo_prospect"] [data-cf-edit]').click();
  await panel(agent).getByLabel(BUD, { exact: true }).fill("0.0000001");
  await panel(agent).locator("[data-cf-save]").click(); await agent.getByRole("dialog").waitFor({ state: "detached", timeout: 10_000 });
  await agent.locator('[data-cf-group="fo_prospect"] [data-cf-edit]').click();
  const tinyBox = await panel(agent).getByLabel(BUD, { exact: true }).inputValue();
  await panel(agent).getByLabel(NOTE, { exact: true }).fill("Called twice");
  await panel(agent).locator("[data-cf-save]").click(); await agent.getByRole("dialog").waitFor({ state: "detached", timeout: 10_000 });
  ok("PF-22s break M1: 0.0000001 saved in Budget reads back as 0.0000001 (never 1e-7) and a later save of another field goes through",
    tinyBox === "0.0000001" && sql(`select value #>> '{}' from plat_custom_value where entity_id = '${ana.id}' and field_id = '${note.body.id}'`) === "Called twice", tinyBox);
  // ------------------------------------------------------------------------------- break m1: a field archived while the panel is open
  await agent.locator('[data-cf-group="fo_prospect"] [data-cf-edit]').click();
  const noteV = await api(tok.R, "GET", `${CF}?kind=fo_prospect`);
  const noteDef = noteV.body.fields.find((f: { id: string }) => f.id === note.body.id);
  const arch = await api(tok.R, "PATCH", `${CF}/${note.body.id}`, { archived: true, confirm: true, version: noteDef?.version });
  await panel(agent).getByLabel(NOTE, { exact: true }).fill("Third call");
  await panel(agent).getByLabel(BUD, { exact: true }).fill("5");
  await panel(agent).locator("[data-cf-save]").click(); await settle(agent, 1200);
  const archWords = await panel(agent).locator("[data-cf-problem]").innerText().catch(() => "");
  const noteGone = await panel(agent).getByLabel(NOTE, { exact: true }).count() === 0;
  await panel(agent).locator("[data-cf-save]").click(); await agent.getByRole("dialog").waitFor({ state: "detached", timeout: 10_000 });
  ok("PF-22s break m1: a field archived while the panel is open leaves the panel with words; the person's other change then saves",
    arch.status === 200 && /archived while you edited/.test(archWords) && noteGone && sql(`select value::text from plat_custom_value where entity_id = '${ana.id}' and field_id = '${bud.body.id}'`) === "5", { arch: arch.status, archWords, noteGone });

  // ------------------------------------------------------------------------------- sizes: 1024 px, no sideways scroll
  const small = await pageAs(tok.R, 1024);
  await openSettings(small); const s1 = await noSideways(small); await shot(small, "08-settings-1024");
  await small.goto(`${BASE}/front-office/prospects/${ana.id}`); await small.locator("[data-cf-section]").waitFor(); const s2 = await noSideways(small); const vs = await axe(small); await shot(small, "09-record-1024");
  ok("PF-22s sizes: Settings and the record panel at 1024 px have no sideways scroll and no WCAG violation", s1 && s2 && vs.length === 0, ids(vs));
  await small.context().close();
  const bo = prospect("Bo");
  const phone = await pageAs(tok.T, 375);
  await phone.goto(`${BASE}/front-office/prospects/${bo.id}`); await phone.locator("[data-cf-required-missing]").first().waitFor({ timeout: 15_000 });
  const s3 = await noSideways(phone); await shot(phone, "10-record-375");
  ok("PF-22s sizes (break M3): at 375 px the record with a blank required field shows the whole mark and no sideways scroll", s3 && (await phone.locator("[data-cf-required-missing]").first().innerText()) === "Required, not filled in");
  await phone.context().close();
  ok("PF-22s: no page error in any tab", errs.length === 0, errs);
} catch (e) {
  failed++; for (const [i, p] of pages.entries()) await shot(p, `zz-stopped-${i}`).catch(() => undefined);
  console.log(`FAIL  PF-22s: the check stopped: ${(e as Error).stack?.split("\n").filter((l) => !l.includes("node_modules")).join(" | ").slice(0, 1500)}`);
} finally {
  await browser.close(); await db.$disconnect();
}
process.exit(summary() + failed ? 1 : 0);
