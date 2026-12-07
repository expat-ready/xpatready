// qa R1.106 (7 Dec, main 00a09e699, after #5514 QA-899..902): what r1106_screens_walk.ts does not walk. Clause 1 "Answers
// give the scores from cited official rules (page, quote, date, P-170), each score with its parts": answers are typed on
// screen in the Assess sheet (opened from a missing answer's link), the run is repeated with a reason, and the score
// lines then show earned points; the "Sources of the points" fold-out shows each line's page, quote and date. Clause 2:
// the answered fact leaves "Missing answers". A non-number is refused on its field in words. Setup as r1106_screens_walk.ts.
//   zsh studio/tools/isolated.sh qa106w 4474 start --ttl 30 PLATFORM_IDENTITY=local && trap 'zsh studio/tools/isolated.sh qa106w 4474 stop' EXIT && tsx --tsconfig studio/api/tsconfig.json studio/tests/qa/r1106_answers_walk.ts qa106w 4474 <shots dir>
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
const rowsOf = (p: Page) => card(p).locator("[data-score-line]").evaluateAll((els) => els.map((e) => [e.getAttribute("data-score-line") ?? "", ...[...e.querySelectorAll("td")].map((td) => (td.textContent ?? "").trim())]));
try {
  const r = await pageAs(1440);
  await r.goto(`${BASE}/front-office/leads/${lead.id}`); await panel(r).waitFor({ timeout: 30_000 });
  await panel(r).locator("[data-loading]").waitFor({ state: "detached", timeout: 15_000 }).catch(() => undefined);
  // first run, nothing answered (as the screens walk)
  await panel(r).getByRole("button", { name: "Assess", exact: true }).click();
  let sheet = r.getByRole("dialog", { name: "Assess" }); await sheet.waitFor();
  await sheet.locator(`[data-program="Federal Skilled Worker Program"]`).check();
  await sheet.locator("[data-assess-run]").click();
  await sheet.waitFor({ state: "detached", timeout: 20_000 }).catch(() => undefined);
  await card(r).waitFor({ timeout: 20_000 });
  // W1 the sources fold-out: page, quote and date per score line
  for (const sm of await card(r).locator("[data-score-sources] summary").all()) await sm.click();
  const src = await card(r).locator("[data-score-source]").allInnerTexts();
  const quotes = await card(r).locator("[data-score-quote]").count();
  ok("A1 sources: every score line's source names its date read and quotes the official text", src.length > 0 && quotes === src.length && src.every((s) => /read \d{4}-\d{2}-\d{2}/.test(s)), { lines: src.length, quotes, without: src.filter((s) => !/read \d{4}-\d{2}-\d{2}/.test(s)) });
  const pageLinks = await card(r).locator("[data-score-sources] a[href*='canada.ca']").count();
  ok("A1 sources: the official page is linked (canada.ca)", pageLinks > 0, pageLinks);
  await shot(r, "a1-sources-open");
  // W2 a missing answer's link opens the sheet on that fact
  await card(r).locator(`[data-missing-link="person.age_years"]`).click();
  sheet = r.getByRole("dialog", { name: "Assess" }); await sheet.waitFor();
  const age = sheet.locator(`[data-fact="person.age_years"] input`).first();
  ok("A2 the missing answer 'age' opens the sheet with its field", await age.count() === 1, await age.count());
  // wrong input: letters in the age field, then Run: refused on the field in words, nothing stored
  const typeOf = await age.getAttribute("type");
  await age.fill("").catch(() => undefined); await age.focus(); await r.keyboard.type("abc");
  const before = sql(`select count(*) from fo_assessment`);
  const typedValue = await age.inputValue();
  const why = sheet.locator("[data-assess-reason]"); if (await why.count()) await why.fill("Client A gave their age (Sample).");
  if (typedValue !== "") { await sheet.locator("[data-assess-run]").click(); await r.waitForTimeout(1500); }
  const err = await sheet.locator(`[data-fact="person.age_years"] [data-fact-error], [data-fact="person.age_years"] [role=alert]`).allInnerTexts().catch(() => []);
  const after = sql(`select count(*) from fo_assessment`);
  const sheetAlerts = await sheet.locator("[role=alert], [data-fact-error], .text-text-danger").allInnerTexts();
  await shot(r, "a3-abc-after-run");
  const stillOpen = await sheet.isVisible();
  ok("A3 wrong input: letters in the age field are refused (kept out of a number field, or an error on the field) and nothing is stored", (typedValue === "" || (err.length > 0 && stillOpen)) && before === after, { type: typeOf, typedValue, err, sheetAlerts, stillOpen, before, after });
  if (!stillOpen) {
    const fsw = (await rowsOf(r)).find((x) => x[0] === "fsw.age");
    const asks = (await card(r).locator("[data-missing] li").allInnerTexts()).some((m) => /age in years/i.test(m));
    ok("A3b an unreadable age is never scored as an earned 0, and Missing answers still asks for the age", !!fsw && fsw[2] !== "0" && asks, { fswAge: fsw, missingStillAsksAge: asks });
    await shot(r, "a3-abc-card");
    await panel(r).getByRole("button", { name: "Assess", exact: true }).click(); sheet = r.getByRole("dialog", { name: "Assess" }); await sheet.waitFor();
    const fp = sheet.locator(`[data-program="Federal Skilled Worker Program"]`); if (!(await fp.isChecked())) await fp.check();
  }
  const age2 = sheet.locator(`[data-fact="person.age_years"] input`).first();
  await age2.fill("29");
  const ms = sheet.locator(`[data-facts-role="principal"] [data-fact="person.marital_status"] select, [data-facts-role="principal"] [data-fact="person.marital_status"] input`).first();
  let msOptions: string[] = [];
  if (await ms.count()) { if ((await ms.evaluate((e) => e.tagName)) === "SELECT") { msOptions = await ms.locator("option").allInnerTexts(); const v = msOptions.find((o) => /never married|single/i.test(o)); if (v) await ms.selectOption({ label: v }); } else await ms.fill("single"); }
  console.log("marital status options:", JSON.stringify(msOptions));
  for (const a of ["reading", "writing", "listening", "speaking"]) {
    const f = sheet.locator(`[data-facts-role="principal"] [data-fact="person.first_language.${a}"] input, [data-facts-role="principal"] [data-fact="person.first_language.${a}"] select`).first();
    if (await f.count()) { const tag = await f.evaluate((e) => e.tagName); if (tag === "SELECT") { const opts = await f.locator("option").allInnerTexts(); const v = opts.find((o) => /^9$|CLB 9/.test(o)) ?? opts[opts.length - 1]; await f.selectOption({ label: v }); } else await f.fill("9"); }
  }
  const reason = sheet.locator("[data-assess-reason]");
  if (await reason.count()) await reason.fill("Client A gave their age and English test results (Sample).");
  await shot(r, "a2-sheet-answered");
  await sheet.locator("[data-assess-run]").click();
  await sheet.waitFor({ state: "detached", timeout: 20_000 }).catch(() => undefined);
  await r.waitForTimeout(1500);
  await card(r).waitFor({ timeout: 20_000 });
  const rows = await rowsOf(r);
  const earned = rows.filter((x) => x[2] !== "—" && /^\d+$/.test(x[2]));
  const ageCrs = rows.find((x) => x[0] === "crs.age"), ageFsw = rows.find((x) => x[0] === "fsw.age");
  ok("A4 answers give the scores: the age lines earn points on screen (CRS and FSW)", !!ageCrs && /^\d+$/.test(ageCrs[2]) && !!ageFsw && /^\d+$/.test(ageFsw[2]), { ageCrs, ageFsw, earned: earned.length });
  const flRead = rows.filter((x) => /first_language.*reading|reading/.test(x[0]) && !/second|spouse/.test(x[0]));
  ok("A4 the first official language reading lines earn points", flRead.length > 0 && flRead.every((x) => /^\d+$/.test(x[2])), flRead);
  const totals = await card(r).locator("[data-score-total] td:nth-child(2)").allInnerTexts();
  ok("A5 a grid with earned and missing points does not read as a final total (partial marked, or '—')", totals.every((t) => !/^\d+$/.test(t.trim())), totals);
  const missing = await card(r).locator("[data-missing] li").allInnerTexts();
  ok("A6 an answered fact leaves Missing answers (age)", !missing.some((m) => /age in years/i.test(m)) && missing.length > 0, { n: missing.length });
  // the run underneath: stored as entered
  const stored = sql(`select count(*) from fo_assessment`);
  ok("A7 underneath: two runs stored (fo_assessment: the first and the re-run)", Number(stored) >= 2, stored);
  await shot(r, "a4-card-scored");
  ok("no page error", errors.length === 0, errors.slice(0, 3));
} finally { await browser.close(); await db.$disconnect(); }
process.exit(summary() ? 1 : 0);
