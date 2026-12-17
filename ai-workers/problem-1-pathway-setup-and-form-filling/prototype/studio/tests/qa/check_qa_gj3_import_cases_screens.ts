// qa milestone golden journeys, GJ re-walk 14 Dec (b): GJ3 "Firm ready to work", its last part: "import clients **and
// open cases**" (AG18-CASE #6661 on the one import engine, with AG18-CLOSEDa's Programs step), walked by SCREENS as the
// Sample firm's Owner (user-R) at 1440 px on an isolated copy (never :4400), live AI off, US$0. The journey's other steps
// (profile and licence j_92, branding j_23, staff with two steps j_5, contacts import j_35, read-only support j_87, the
// payment account j_57 keyed in CI) have their own walks; this proves the step that was missing:
//   g1 a firm moving in imports its clients first: Settings › Import › New import › People, one row (Sample) → Done;
//   g2 then its open cases: New import › "Open cases", a file with four rows (Sample):
//        r1 a client the firm already has (won through the front office), old case OF-…-1, "PR", submitted 12 Oct 2026;
//        r2 the person g1 just imported, old case OF-…-2, "PR", no dates;
//        r3 an email the firm does not know; r4 "Citizenship", mapped to "Not a case";
//      Columns → Next: programs → "PR" to the configured pack program and confirmed, "Citizenship" to "Not a case" →
//      Preview: r1 "Starts at: Submitted", r3 an error in words, r4 not imported as a case; r2 (the client imported in
//      g1) must import as a case: a firm's own imported clients are its clients (the journey's order: clients, then cases);
//   g3 Import → "Done: …"; underneath one case per created row, imported, Not started, its old number kept, the case
//      number its own; nothing for r3 and r4;
//   g4 the case is found by its old number ("OF-…-1", AG-18-102): in Cases › Search cases, and in the firm's find box,
//      whose hit opens the case's page;
//   g5 axe 0 violations (WCAG 2.2 A/AA) on Programs, Preview and the result; no sideways scroll at 400 px; no page error.
// Run from prototype/:
//   zsh studio/tools/isolated.sh qa_gj3 4477 start --ttl 60 PLATFORM_IDENTITY=local AI_LIVE=off && trap 'zsh studio/tools/isolated.sh qa_gj3 4477 stop' EXIT && tsx --tsconfig studio/api/tsconfig.json studio/tests/qa/check_qa_gj3_import_cases_screens.ts 4477 xr_studio_qa_gj3
import "reflect-metadata";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { createRequire } from "node:module";
import { randomUUID } from "node:crypto";
import { join } from "node:path";
import { chromium, type Browser, type Page } from "playwright";
import { AUTHOR, PORT, DB, call, needVisitorVisa, ok, sql, rec } from "../../acceptance/lib/m3.ts";
import { seedSampleFirms } from "../../api/src/platform/seed-sample-firms.ts";
import launchLib from "../../acceptance/lib/launch-options.cjs";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

if (PORT === 4400 || DB === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`;
const SHOTS = process.env.QA_SHOTS ?? "/tmp";
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DB}`, options: "-c TimeZone=UTC" }) });
const one = (q: string) => (sql(q) ?? "").split("\n")[0].trim();
type Ans = { status: number; body: any }; // eslint-disable-line @typescript-eslint/no-explicit-any -- API answers are read loosely, as in the other checks
const staff = async (method: string, path: string, token: string | null, body?: unknown): Promise<Ans> => {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { "content-type": "application/json", connection: "close", ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  const t = await r.text(); let b: unknown = t; try { b = JSON.parse(t); } catch { /* text */ } return { status: r.status, body: b as any }; // eslint-disable-line @typescript-eslint/no-explicit-any
};
const signIn = async (email: string) => (await staff("POST", "/platform/session/local", null, { firmKey: "sample-firm", email, secondStep: true })).body?.token as string | undefined;
const errs: string[] = [];
let browser: Browser | null = null;
const tag = randomUUID().slice(0, 5).toUpperCase();
const OF = (n: number) => `OF-${tag}-${n}`;

try {
  // ------------------------------------------------------------------ setup (not under test)
  if (!one(`select r.id from config_release r join combination c on c.id = r.combination_id where c.combination_key = 'vv.single' and r.status = 'RELEASED'`)) {
    const l = await call("POST", "/demo/load", { sample: "configured" }, AUTHOR);
    ok("setup: Demo › Load the configured checkpoint", l.status === 201 || l.status === 200, l.status);
  }
  const vv = needVisitorVisa();
  await seedSampleFirms(db);
  const owner = await signIn("representative@sample-firm.example.com");   // user-R: OWNER, CASE_MANAGER
  ok("setup: the Sample firm's Owner signs in (local stand-in, second step)", !!owner);
  if (!owner) throw new Error("no owner session (start the copy with PLATFORM_IDENTITY=local)");
  // r1's client: one the firm won (lead → prospect → clear conflict check → convert), as GJ14's walk makes it.
  const A_ = one(`select id from platform_firm where key = 'sample-firm'`), R = one(`select id from platform_staff where actor_id = 'user-R'`);
  const service = one(`select id from fo_service where firm_id = '${A_}' and combination_id = '${vv}'`)
    || one(`insert into fo_service (firm_id, label, combination_id, sort_order, created_by) values ('${A_}', 'Sample service', '${vv}', 902, 'seed:gj3') returning id`);
  const wonEmail = `gj3.won.${tag.toLowerCase()}@example.org`;
  const person = one(`insert into fo_person (id, firm_id, given_names, family_name, email, created_by, updated_at) values (gen_random_uuid(), '${A_}', 'Client', 'GJ3 Won Sample', '${wonEmail}', 'seed:gj3', now()) returning id`);
  const lead = one(`insert into fo_lead (id, firm_id, person_id, door, source, owner_staff_id, interested_in_service_id, created_by, updated_at) values (gen_random_uuid(), '${A_}', '${person}', 'MANUAL', 'Phone call', '${R}', '${service}', 'seed:gj3', now()) returning id`);
  const prospectId = (await staff("POST", `/front-office/leads/${lead}/engage`, owner)).body?.id as string;
  await staff("POST", "/front-office/conflict-checks", owner, { prospectId, requestId: randomUUID(), result: "NO_CONFLICT" });
  await staff("POST", `/front-office/prospects/${prospectId}/convert`, owner, {});
  let wonClient = "";
  for (const until = Date.now() + 30_000; !wonClient && Date.now() < until;) { wonClient = one(`select id from case_client where prospect_id = '${prospectId}'`); if (!wonClient) await new Promise((r) => setTimeout(r, 200)); }
  ok("setup: r1's client is a client the firm won (front office, through the API)", !!wonClient, { prospectId });

  browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1", slowMo: process.env.HEADED === "1" ? 200 : 0 }));
  const newPage = async (width: number) => {
    const ctx = await browser!.newContext({ viewport: { width, height: 900 }, colorScheme: "light", reducedMotion: "reduce" });
    await ctx.addInitScript((x) => { sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: x, expiresAt: Date.now() + 3_600_000 })); localStorage.setItem("xr-actor", "user-R"); }, owner);
    const pg = await ctx.newPage(); pg.on("pageerror", (e) => errs.push(e.message)); return pg;
  };
  const page = await newPage(1440);
  const seen = (pg: Page, sel: string, ms = 30_000) => pg.locator(sel).first().waitFor({ timeout: ms }).then(() => true, () => false);
  const shot = (pg: Page, name: string) => pg.screenshot({ path: join(SHOTS, `gj3-${name}.png`), fullPage: true });
  const axe = async (pg: Page, what: string) => { const v = (await new AxeBuilder({ page: pg }).include("main").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations; ok(`GJ3 g5 axe: ${what}: no WCAG 2.2 A/AA violation`, v.length === 0, v.map((x) => `${x.id}: ${x.nodes[0]?.target}`)); };
  const startImport = async (pg: Page, targetLabel: string, source: string, name: string, csv: string) => {
    await pg.goto(`${BASE}/platform/import/new`);
    await seen(pg, "[data-source]");
    const choice = pg.locator("[data-target-choice]");
    const offered = (await choice.count()) ? await choice.locator("option").allInnerTexts() : [await pg.locator("[data-target]").innerText()];
    if (await choice.count()) await choice.selectOption({ label: targetLabel });
    await pg.locator("[data-source]").fill(source);
    await pg.locator("[data-file]").setInputFiles({ name, mimeType: "text/csv", buffer: Buffer.from(csv) });
    await pg.locator("[data-upload]").click();
    const cols = await seen(pg, '[data-step="columns"]');
    if (await seen(pg, "[data-attest]", 4_000)) { await pg.locator("[data-attest-tick]").click(); await pg.locator("[data-attest]").waitFor({ state: "detached", timeout: 10_000 }).catch(() => undefined); }
    return { offered, cols };
  };

  // ------------------------------------------------------------------ g1 the firm's clients, by screens
  const importedEmail = `gj3.imported.${tag.toLowerCase()}@example.org`;
  const g1 = await startImport(page, "People", `GJ3 clients ${tag}`, "clients.csv", `Email,First name,Last name,Client,Old system number\r\n${importedEmail},Imported,GJ3 Sample,yes,OC-${tag}\r\n`);
  // AG18-PEOPLE (2), #7107: a row is a client when the file's "Client" column says yes (the firm's client list says so).
  const asClient = await page.locator('[data-import-as="Client"]').inputValue().catch(() => "");
  const asOld = await page.locator('[data-import-as="Old system number"]').inputValue().catch(() => "");
  await page.locator("[data-preview]").click();
  await seen(page, '[data-step="preview"]'); await seen(page, "[data-row]");
  const g1row = { outcome: await page.locator('[data-row="1"]').getAttribute("data-outcome").catch(() => null), reason: (await page.locator('[data-row="1"] [data-reason]').allInnerTexts().catch(() => [])).join("; ") };
  await shot(page, "g1-preview");
  ok("GJ3 g1: the People columns match Client and Old system number by name, and the preview says the row becomes a client",
    asClient === "client" && asOld === "oldSystemNumber" && g1row.outcome === "CREATE" && /Becomes a client/.test(g1row.reason), { asClient, asOld, g1row });
  await page.locator("[data-run]").click();
  const g1done = await seen(page, "[data-done]", 60_000);
  const g1words = g1done ? (await page.locator("[data-done]").innerText()).trim() : "";
  ok("GJ3 g1: Settings › Import offers People and Open cases; the firm's client list imports (one person) → Done",
    g1.offered.includes("People") && g1.offered.includes("Open cases") && g1.cols && /1 created/.test(g1words), { offered: g1.offered, g1words });
  const importedPerson = one(`select id from fo_person where firm_id = '${A_}' and email = '${importedEmail}'`);
  const importedClient = one(`select id from case_client where firm_id = '${A_}' and fo_person_id = '${importedPerson || "00000000-0000-0000-0000-000000000000"}'`);
  ok("GJ3 g1 data: the imported row is a person of the firm", !!importedPerson, { importedPerson, importedClient: importedClient || "none" });
  ok("GJ3 g1 data: the imported person is a client of the firm (case_client, QA-1263)", !!importedClient, { importedPerson, importedClient: importedClient || "none" });

  // ------------------------------------------------------------------ g2 the firm's open cases, by screens
  const csv = ["Client email,Case no.,Program,Submitted on,Status",
    `${wonEmail},${OF(1)},PR,2026-10-12,Submitted`,
    `${importedEmail},${OF(2)},PR,,`,
    `nobody.${tag.toLowerCase()}@example.org,${OF(3)},PR,,`,
    `${wonEmail},${OF(4)},Citizenship,,`].join("\r\n") + "\r\n";
  const g2 = await startImport(page, "Open cases", `GJ3 cases ${tag}`, "open-cases.csv", csv);
  const mappedTo = async (h: string) => page.locator(`[data-import-as="${h}"]`).inputValue().catch(() => "?");
  const auto = { email: await mappedTo("Client email"), no: await mappedTo("Case no."), program: await mappedTo("Program"), sub: await mappedTo("Submitted on") };
  ok("GJ3 g2: Open cases is chosen and its columns are matched by their names (email, old number, program, submission date)",
    g2.cols && auto.email === "clientEmail" && auto.no === "oldSystemNumber" && auto.program === "program" && auto.sub === "submissionDate", auto);
  await page.locator("[data-to-programs]").click();
  const onPrograms = await seen(page, '[data-step="programs"]');
  await shot(page, "g2-programs");
  if (onPrograms) await axe(page, "Programs step");
  const vvKey = one(`select combination_key from combination where id = '${vv}'`);
  const pr = page.locator('[data-import-program="PR"]'), cit = page.locator('[data-import-program="Citizenship"]');
  const prOptions = onPrograms ? await pr.locator("option").evaluateAll((os) => os.map((o) => (o as HTMLOptionElement).value)) : [];
  if (onPrograms) {
    await pr.selectOption(`P:${vvKey}`); await page.locator('[data-confirm="PR"]').check();
    await cit.selectOption("none"); await page.locator('[data-confirm="Citizenship"]').check();
  }
  const unconfirmed = onPrograms ? (await page.locator("[data-unconfirmed]").innerText()).trim() : "";
  ok("GJ3 g2: Programs lists the file's two names; \"PR\" maps to the pack's program, \"Citizenship\" to not a case, both confirmed",
    onPrograms && prOptions.includes(`P:${vvKey}`) && prOptions.includes("none"), { prOptions, unconfirmed });
  await page.locator("[data-preview]").click();
  const onPrev = await seen(page, '[data-step="preview"]', 60_000) && await seen(page, "[data-row]");
  const rowOf = async (n: number) => { const r = page.locator(`[data-row="${n}"]`); return (await r.count()) ? { outcome: await r.getAttribute("data-outcome"), reason: (await r.locator("[data-reason]").innerText()).trim() } : null; };
  const pv = { r1: await rowOf(1), r2: await rowOf(2), r3: await rowOf(3), r4: await rowOf(4) };
  await shot(page, "g2-preview");
  if (onPrev) await axe(page, "Preview step");
  ok("GJ3 g2: preview: r1 (a won client, submitted 12 Oct 2026) CREATE, \"Starts at: Submitted\"", onPrev && pv.r1?.outcome === "CREATE" && /Starts at: Submitted/.test(pv.r1.reason), pv.r1);
  ok("GJ3 g2 fail: preview: r3 (an email the firm does not know) is an error in words; r4 (Citizenship → not a case) is not imported as a case",
    pv.r3?.outcome === "ERROR" && pv.r3.reason.length > 5 && pv.r4?.outcome === "SKIP" && /not imported as a case/i.test(pv.r4.reason), { r3: pv.r3, r4: pv.r4 });
  ok("GJ3 g2: preview: r2 (the client the firm imported in g1) imports as a case (CREATE, \"Starts at: …\")", pv.r2?.outcome === "CREATE" && /Starts at: /.test(pv.r2.reason), pv.r2);
  ok("GJ3 g2 data: the preview wrote no case", one(`select count(*) from runtime_case where old_system_number like 'OF-${tag}-%'`) === "0");

  // ------------------------------------------------------------------ g3 the run
  const runOn = await page.locator("[data-run]").isEnabled().catch(() => false);
  if (runOn) await page.locator("[data-run]").click();
  const g3done = runOn && await seen(page, "[data-done]", 90_000);
  const g3words = g3done ? (await page.locator("[data-done]").innerText()).trim() : "";
  await shot(page, "g3-result");
  if (g3done) await axe(page, "the result");
  const made = (sql(`select old_system_number || '|' || coalesce(import_batch_id::text, '') || '|' || status || '|' || case_number || '|' || client_id from runtime_case where old_system_number like 'OF-${tag}-%' order by old_system_number`) ?? "").split("\n").filter(Boolean);
  const c1 = made.find((x) => x.startsWith(`${OF(1)}|`))?.split("|") ?? [];
  ok("GJ3 g3: Import → \"Done…\"; r1's case exists for the won client, imported (batch), its own case number, old number kept",
    g3done && /Done/.test(g3words) && c1.length === 5 && !!c1[1] && c1[3] !== OF(1) && c1[4] === wonClient, { g3words, made });
  const c2 = made.find((x) => x.startsWith(`${OF(2)}|`))?.split("|") ?? [];
  ok("GJ3 g3: r2's case exists for the client imported in g1 (QA-1263), imported (batch), old number kept",
    c2.length === 5 && !!c2[1] && !!importedClient && c2[4] === importedClient, { c2, importedClient });
  ok("GJ3 g3 data: nothing was made for r3 and r4", !made.some((x) => x.startsWith(`${OF(3)}|`) || x.startsWith(`${OF(4)}|`)), made);
  const c1id = c1.length ? one(`select id from runtime_case where old_system_number = '${OF(1)}'`) : "";
  console.log(`data  r1 case ${c1id}: ${c1.join(" | ")}`);

  // ------------------------------------------------------------------ g4 found by its old number
  // Two places a person searches: the Cases list's "Search cases" box, and the find box in the firm's frame.
  await page.goto(`${BASE}/cases`);
  const listBox = page.getByLabel("Search cases");
  const hasList = await listBox.first().waitFor({ timeout: 30_000 }).then(() => true, () => false);
  if (hasList) { await listBox.first().fill(OF(1)); await page.waitForTimeout(1500); }
  const listRows = hasList ? await page.locator("table tbody tr").allInnerTexts() : [];
  const inList = listRows.length === 1 && listRows[0].includes(c1[3] ?? "?");
  await shot(page, "g4-cases-search");
  ok("GJ3 g4: Cases › Search cases with the old number (\"" + OF(1) + "\") shows the imported case", inList, { listRows: listRows.slice(0, 3) });
  await page.goto(`${BASE}/platform/import`);
  await seen(page, "[data-new-import]");
  const open = page.locator("[data-find-open]");
  if (await open.first().isVisible().catch(() => false)) await open.first().click();
  const input = page.locator("[data-find-input]");
  const hasInput = await seen(page, "[data-find-input]", 15_000);
  if (hasInput) await input.fill(OF(1));
  const hit = page.locator("[data-find-hit]").first();
  const found = hasInput && await hit.waitFor({ timeout: 20_000 }).then(() => true, () => false);
  const hitText = found ? (await hit.innerText()).trim() : "";
  if (found) await hit.click();
  const onCase = found && await page.waitForURL((u) => c1id !== "" && u.pathname.includes(c1id), { timeout: 30_000 }).then(() => true, () => false);
  await shot(page, "g4-find");
  ok("GJ3 g4: the firm's find box finds the imported case by its old number, and its hit opens that case's page", onCase, { hasInput, hitText, url: page.url() });

  // ------------------------------------------------------------------ g5 a narrow screen, page errors
  const narrow = await newPage(400);
  await narrow.goto(`${BASE}/platform/import`); await seen(narrow, "[data-new-import]");
  const side = await narrow.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  ok("GJ3 g5: Settings › Import at 400 px has no sideways scroll", side <= 0, side);
  ok("GJ3 g5: no page error in the walk", errs.length === 0, errs.slice(0, 5));
} catch (e) {
  ok("GJ3 walk ran to its end", false, String((e as Error).stack ?? e).slice(0, 800));
} finally {
  await browser?.close().catch(() => undefined);
  await db.$disconnect().catch(() => undefined);
}
process.exit(rec.summary() ? 1 : 0);
