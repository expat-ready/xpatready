// qa R1.106 (6 Dec, main b8eb29a41): the FO-15s Assessment panel on a lead and on a prospect, by screens only, on AS-1c's
// real cited Express Entry (FSW) release (no route mocked: FO-15s's own check put a Sample grid in at the browser's
// edge). Done when (CAPABILITIES R1.106): "Answers give the scores from cited official rules (page, quote, date,
// P-170), each score with its parts; a missing answer says what is needed".
//   S1 lead: Assess → choose the FSW program → Run with nothing answered → a card with the FSW and CRS score tables
//      (factor, points, maximum, total), a missing point "—" never 0, "Missing answers" naming each in words.
//   S2 the score lines name their factor in words (not a data key) and carry their source (page, quote, date) on screen.
//   S3 the rules fold-out names the official page and the date read.
//   S4 prospect: the lead engaged, its prospect page shows the same card.
//   QA-899 (S2 keys), QA-900 (S2 source, S3 quote), QA-901 (S1 words), QA-902 (S1 total 0) fail today.
//   S5 400, 1024, 1440: no sideways scroll; axe-core (WCAG 2.2 AA) serious or critical none on the card.
// Setup through the routes (AS-1c's tests/runtime/setup_express_entry.ts, as j_106). US$0, live AI off. Run from prototype/:
//   zsh studio/tools/isolated.sh qa106s 4474 start --ttl 30 PLATFORM_IDENTITY=local && trap 'zsh studio/tools/isolated.sh qa106s 4474 stop' EXIT && tsx --tsconfig studio/api/tsconfig.json studio/tests/qa/r1106_screens_walk.ts qa106s 4474 <shots dir>
import "reflect-metadata";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium, type Page } from "playwright";
import { seedSampleFirmsFrontOffice } from "../../api/src/front-office/firm-seed.ts";
import { seedSampleFirms } from "../../api/src/platform/seed-sample-firms.ts";
import { client, recorder } from "../runtime/api.ts";
import { loadExpressEntry } from "../runtime/setup_express_entry.ts";
import launchLib from "../../acceptance/lib/launch-options.cjs";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const NAME = process.argv[2] ?? "qa106s", PORT = Number(process.argv[3] ?? 4474), DBNAME = `xr_studio_${NAME}`, BASE = `http://localhost:${PORT}`;
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
const SHOTS = process.argv[4] ?? join(import.meta.dirname, "..", "..", "var", `qa106-shots-${NAME}`); mkdirSync(SHOTS, { recursive: true });
const { ok, summary } = recorder();
const { call, sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => rawSql(q).split("\n")[0].trim();
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });
const six = await fetch(`${BASE}/api/demo/reset-to-six`, { method: "POST", headers: { "content-type": "application/json", "x-actor": "user-A" }, body: JSON.stringify({ confirm: "RESET" }) });
await seedSampleFirms(db); await seedSampleFirmsFrontOffice(db);
ok("setup: Reset to the six, the Sample firms", six.status < 300, six.status);
{ const r = await loadExpressEntry(call, rawSql); ok("setup: Express Entry (FSW) loaded and released through the routes", !r.problems.length, r.problems); }
const owner = sql(`select email from platform_staff where actor_id = 'user-R'`);
const token = (await (await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: "sample-firm", email: owner, secondStep: true }) })).json() as { token: string }).token;
const H = { "content-type": "application/json", authorization: `Bearer ${token}` };
const lead = await (await fetch(`${BASE}/api/front-office/leads`, { method: "POST", headers: H, body: JSON.stringify({ requestId: crypto.randomUUID(), givenNames: "Client", familyName: "A", email: `client.a.${Date.now()}@example.com`, source: "Phone call (Sample)" }) })).json() as { id: string };
ok("setup: the Owner adds a lead (Client A) through the route", !!lead.id, lead);

const browser = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
const errors: string[] = [];
async function pageAs(width: number): Promise<Page> {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: "light", reducedMotion: "reduce" }), p = await ctx.newPage();
  await ctx.addInitScript((x) => sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: x, expiresAt: Date.now() + 3_600_000 })), token);
  p.on("pageerror", (e) => errors.push(String(e))); return p;
}
const panel = (p: Page) => p.locator("[data-assessment-panel]");
const card = (p: Page) => panel(p).locator("[data-assessment-card]").first();
const shot = (p: Page, n: string) => p.screenshot({ path: join(SHOTS, `${n}.png`), fullPage: true });
const KEYISH = /^[a-z_]+(\.[a-z_]+)+$/;   // a data key such as crs.age or person.first_language.reading
async function checkCard(p: Page, where: string) {
  const c = card(p);
  const grids = await c.locator("[data-score-grid]").evaluateAll((els) => els.map((e) => e.getAttribute("data-score-grid") ?? ""));
  ok(`S1 ${where}: the card shows the FSW and CRS score tables`, grids.some((g) => /fsw/i.test(g)) && grids.some((g) => /crs/i.test(g)), grids);
  const rows = await c.locator("[data-score-line]").evaluateAll((els) => els.map((e) => [...e.querySelectorAll("td")].map((td) => (td.textContent ?? "").trim())));
  ok(`S1 ${where}: each score with its parts (one line per factor: points, maximum) and a total`, rows.length > 0 && rows.every((r) => r.length === 3 && r[2] !== "") && (await c.locator("[data-score-total]").count()) === grids.length, { lines: rows.length });
  ok(`S1 ${where}: nothing answered, a missing point reads "—", never 0`, rows.some((r) => r[1] === "—") && !rows.some((r) => r[1] === "0"), rows.slice(0, 3));
  const totals = await c.locator("[data-score-total] td:nth-child(2)").allInnerTexts();
  ok(`S1 ${where}: a grid whose every point is missing never totals an earned 0 (QA-902)`, rows.every((r) => r[1] !== "—") || !totals.some((t) => t.trim() === "0"), totals);
  const missing = await c.locator("[data-missing] li").allInnerTexts();
  ok(`S1 ${where}: "Missing answers" names what is needed`, missing.length > 0, missing.slice(0, 4));
  ok(`S1 ${where}: each missing answer is named in words, not as a data key`, missing.every((m) => !KEYISH.test(m.replace(/^Answer:\s*/, "").replace(/\s*\(.*\)$/, "").trim())), missing.filter((m) => KEYISH.test(m.replace(/^Answer:\s*/, "").replace(/\s*\(.*\)$/, "").trim())).slice(0, 4));
  ok(`S2 ${where}: each score line names its factor in words, not as a data key`, rows.every((r) => !KEYISH.test(r[0])), rows.map((r) => r[0]).slice(0, 5));
  ok(`S2 ${where}: the score table names the grid in words, not as a data key`, (await c.locator("[data-score-grid] > p").allInnerTexts()).every((t) => !KEYISH.test(t.replace(/^Score:\s*/, ""))), await c.locator("[data-score-grid] > p").allInnerTexts());
  const gridText = (await c.locator("[data-score-grid]").allInnerTexts()).join(" ");
  ok(`S2 ${where}: the score lines carry their official source (page, quote or date) on screen`, /canada\.ca|source|read \d/i.test(gridText), gridText.slice(0, 160));
  await c.locator("[data-rules] summary").first().click().catch(() => undefined);
  const rules = await c.locator("[data-rule]").allInnerTexts();
  ok(`S3 ${where}: the rules name the official page and the date read`, rules.length > 0 && rules.every((r) => /canada\.ca/.test(r) && /read \d{4}-\d{2}-\d{2}|read \d/i.test(r)), rules.slice(0, 2));
  ok(`S3 ${where}: the rules show the official quote`, rules.some((r) => /“|"/.test(r)), rules.slice(0, 1));
}
try {
  const r = await pageAs(1440);
  await r.goto(`${BASE}/front-office/leads/${lead.id}`); await panel(r).waitFor({ timeout: 30_000 });
  await panel(r).locator("[data-loading]").waitFor({ state: "detached", timeout: 15_000 }).catch(() => undefined);
  await shot(r, "1-lead-before");
  await panel(r).getByRole("button", { name: "Assess", exact: true }).click();
  const sheet = r.getByRole("dialog", { name: "Assess" }); await sheet.waitFor();
  const names = await sheet.locator("[data-program]").evaluateAll((els) => els.map((e) => e.getAttribute("data-program")));
  ok("S1 lead: the Assess sheet offers the Federal Skilled Worker Program", names.some((n) => /federal skilled worker/i.test(n ?? "")), names);
  await sheet.locator(`[data-program="Federal Skilled Worker Program"]`).check();
  await shot(r, "2-lead-assess-sheet");
  await sheet.locator("[data-assess-run]").click();
  await sheet.waitFor({ state: "detached", timeout: 20_000 }).catch(() => undefined);
  await card(r).waitFor({ timeout: 20_000 });
  await shot(r, "3-lead-card");
  await checkCard(r, "lead");
  await shot(r, "4-lead-card-rules-open");
  await r.context().close();

  const eng = await fetch(`${BASE}/api/front-office/leads/${lead.id}/engage`, { method: "POST", headers: { authorization: `Bearer ${token}` } });
  const number = (await eng.json() as { number?: string }).number ?? "";
  const pros = sql(`select id from fo_prospect where number = '${number}'`);
  ok("setup: the lead engaged, a prospect made", eng.status < 300 && !!pros, { status: eng.status, number });
  for (const w of [1440, 1024, 400]) {
    const p = await pageAs(w);
    await p.goto(`${BASE}/front-office/prospects/${pros}`); await card(p).waitFor({ timeout: 30_000 });
    if (w === 1440) await checkCard(p, "prospect");
    const sideways = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    ok(`S5 prospect at ${w}px: no sideways scroll`, sideways <= 0, sideways);
    const a = await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).include("[data-assessment-panel]").analyze();
    const bad = a.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    ok(`S5 prospect at ${w}px: axe-core serious or critical none on the panel`, bad.length === 0, bad.map((v) => v.id));
    await shot(p, `5-prospect-${w}`);
    await p.context().close();
  }
  ok("no page error", errors.length === 0, errors.slice(0, 3));
} finally { await browser.close(); await db.$disconnect(); }
process.exit(summary() ? 1 : 0);
