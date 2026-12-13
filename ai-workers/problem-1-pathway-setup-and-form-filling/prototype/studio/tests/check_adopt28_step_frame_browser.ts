// ADOPT-28 (CR-893; R1.29 duplicates and merge, R1.35 import): the shared step frame (web/src/components/ui/step-frame.tsx)
// walked with the keyboard only on the duplicate merge dialog, on an isolated copy. Each rule has a pass and a fail:
//   S1  the step list marks exactly one step aria-current="step" (step 1 on open), and the live line is silent on open
//       (nothing announced before a move)
//   S2  Tab to Next, Enter: the dialog is on step 2, focus is on the heading "Step 2 of 3: What moves", and the polite
//       live line says "Step 2 of 3: What moves"; the list marks step 2, not step 1
//   S3  Enter again with focus on the heading moves nowhere (focus left the button that changes under the finger)
//   S4  Back by keyboard: step 1 again, heard as "Step 1 of 3: Choose what to keep"; Escape closes and nothing is merged
//   S6  the import page draws its steps through the same frame: New import marks "1. File" current; after an upload the
//       batch page marks "2. Columns" current and "1. File" no longer (review r1 Nit)
//   S5  at 375, 1024 and 1440 px: the step list fits the dialog with no sideways page scroll; axe on the dialog finds no
//       serious or critical issue on each step
// Sample rows only; US$0, no model call. Usage, from prototype/:
//   zsh studio/tools/isolated.sh screens_sf 4574 start PLATFORM_IDENTITY=local && tsx studio/tests/check_adopt28_step_frame_browser.ts 4574 xr_studio_screens_sf
import "reflect-metadata";
import { randomUUID } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { createRequire } from "node:module";
import { chromium, type Page } from "playwright";
import { seedSampleFirmsFrontOffice } from "../api/src/front-office/firm-seed.ts";
import { seedSampleFirms } from "../api/src/platform/seed-sample-firms.ts";
import { client, recorder } from "./runtime/api.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const PORT = Number(process.argv[2] ?? 4574), DBNAME = process.argv[3] ?? "xr_studio_screens_sf", BASE = `http://localhost:${PORT}`;
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => rawSql(q).split("\n")[0].trim();
const run = Date.now().toString(36).replace(/[0-9]/g, (d) => "abcdefghij"[Number(d)]);
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });
await seedSampleFirms(db); await seedSampleFirmsFrontOffice(db); await db.$disconnect();
const A = sql(`select id from platform_firm where key = 'sample-firm'`);
const R = sql(`select email from platform_staff where actor_id = 'user-R'`);   // the Owner (agent/prospect:merge)
const r0 = await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: "sample-firm", email: R, secondStep: true }) });
const tR = ((await r0.json()) as { token?: string }).token;
if (!tR) { console.error("STOP  local sign-in refused (start the copy with PLATFORM_IDENTITY=local)"); process.exit(2); }
async function person(given: string, family: string): Promise<string> {
  const tag = `${given.toLowerCase()}.${family.toLowerCase()}.${run}@example.org`;
  const r = await fetch(`${BASE}/api/front-office/leads`, { method: "POST", headers: { authorization: `Bearer ${tR}`, "content-type": "application/json" },
    body: JSON.stringify({ requestId: randomUUID(), givenNames: `${given}${run}`, familyName: family, email: tag, source: "Phone call", note: `First call ${run}`, confirmedNew: true }) });
  if (r.status !== 201) { console.error(`STOP  add lead refused: ${r.status}`); process.exit(2); }
  return sql(`select id from fo_person where firm_id = '${A}' and lower(email) = '${tag}'`);
}
const a = await person("Noor", "Saleh"), b = await person("Noor", "Salih");
const [lo, hi] = [a, b].sort();
const PAIR = sql(`insert into fo_dup_review (firm_id, kind, low_id, high_id, score, reasons, status) values ('${A}', 'PERSON', '${lo}', '${hi}', 84, '[{"key":"NAME","similarity":0.84}]'::jsonb, 'OPEN')
  on conflict (firm_id, low_id, high_id) do update set status = 'OPEN', decided_by = null, decided_at = null returning id`);
ok("ADOPT-28 setup: one Sample pair on To review", !!PAIR);

const browser = await chromium.launch(launchLib.chromiumOptions());
const errors: string[] = [];
const live = (p: Page) => p.locator("[role=dialog] [aria-live=polite]");
const current = (p: Page) => p.locator("[role=dialog] ol[aria-label=Steps] li[aria-current=step]");
const focusedText = (p: Page) => p.evaluate(() => (document.activeElement?.hasAttribute("data-step-heading") ? document.activeElement.textContent : `not the heading: ${document.activeElement?.tagName}`));
const step = (p: Page) => p.locator("[data-merge-dialog]").getAttribute("data-step");
try {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "light", reducedMotion: "reduce" }), p = await ctx.newPage();
  await ctx.addInitScript((x) => sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: x, expiresAt: Date.now() + 3_600_000 })), tR);
  p.on("pageerror", (e) => errors.push(String(e)));
  await p.goto(`${BASE}/front-office/duplicates`);
  const open = p.locator(`[data-dup-pair="${PAIR}"]`).getByRole("button", { name: "Merge…" });
  await open.waitFor({ timeout: 30_000 }); await open.focus(); await p.keyboard.press("Enter");   // keyboard only from here
  await p.locator("[data-merge-dialog] [data-merge-field='email']").waitFor({ timeout: 15_000 });

  // S1 the list and the silent live line on open
  ok("ADOPT-28 S1 pass: on open exactly one step is current, step 1 \"Choose what to keep\"", (await current(p).count()) === 1 && (await current(p).innerText()).includes("Choose what to keep"));
  ok("ADOPT-28 S1 fail: on open the live line says nothing (nothing is announced before a move)", (await live(p).count()) === 1 && (await live(p).innerText()).trim() === "");

  // S2 Tab to Next and press Enter: heard as "Step 2 of 3"
  let tabs = 0;
  while (tabs++ < 60 && !(await p.evaluate(() => document.activeElement?.textContent === "Next"))) await p.keyboard.press("Tab");
  ok("ADOPT-28 S2 setup: Tab reaches Next", await p.evaluate(() => document.activeElement?.textContent === "Next"), { tabs });
  await p.keyboard.press("Enter");
  await p.locator("[data-merge-moves]").waitFor({ timeout: 10_000 });
  ok("ADOPT-28 S2 pass: the polite live line says \"Step 2 of 3: What moves\"", (await live(p).innerText()).trim() === "Step 2 of 3: What moves", await live(p).innerText());
  ok("ADOPT-28 S2 pass: focus is on the heading \"Step 2 of 3: What moves\"", (await focusedText(p)) === "Step 2 of 3: What moves", await focusedText(p));
  ok("ADOPT-28 S2 fail: the list marks step 2 current and step 1 no longer", (await current(p).count()) === 1 && (await current(p).innerText()).includes("What moves"));

  // S3 a second Enter on the heading moves nowhere
  await p.keyboard.press("Enter"); await p.waitForTimeout(300);
  ok("ADOPT-28 S3 fail: Enter with focus on the heading stays on step 2", (await step(p)) === "2");

  // S4 Back by keyboard
  tabs = 0;
  while (tabs++ < 30 && !(await p.evaluate(() => document.activeElement?.textContent === "Back"))) await p.keyboard.press("Tab");
  await p.keyboard.press("Enter");
  await p.locator("[data-merge-field='email']").waitFor({ timeout: 10_000 });
  ok("ADOPT-28 S4 pass: Back by keyboard returns to step 1, heard and focused as \"Step 1 of 3: Choose what to keep\"",
    (await live(p).innerText()).trim() === "Step 1 of 3: Choose what to keep" && (await focusedText(p)) === "Step 1 of 3: Choose what to keep");
  await p.keyboard.press("Escape"); await p.waitForTimeout(300);
  ok("ADOPT-28 S4 fail: Escape closes the dialog and nothing is merged",
    (await p.getByRole("dialog").count()) === 0 && sql(`select coalesce(merged_into_id::text, '') from fo_person where id in ('${a}', '${b}') order by id limit 1`) === "" && sql(`select status from fo_dup_review where id = '${PAIR}'`) === "OPEN");
  await ctx.close();

  // S5 widths and axe, each step
  for (const width of [375, 1024, 1440]) {
    const c = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: "light", reducedMotion: "reduce" }), w = await c.newPage();
    await c.addInitScript((x) => sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: x, expiresAt: Date.now() + 3_600_000 })), tR);
    w.on("pageerror", (e) => errors.push(String(e)));
    await w.goto(`${BASE}/front-office/duplicates`);
    await w.locator(`[data-dup-pair="${PAIR}"]`).getByRole("button", { name: "Merge…" }).click({ timeout: 30_000 });
    await w.locator("[data-merge-dialog] [data-merge-field='email']").waitFor({ timeout: 15_000 });
    const serious: string[] = [];
    for (const n of [1, 2, 3]) {
      if (n > 1) { await w.getByRole("dialog").getByRole("button", { name: "Next" }).click(); await w.locator(`[data-merge-dialog][data-step="${n}"]`).waitFor({ timeout: 10_000 }); }
      // axe reads colours as drawn: a button still fading from its disabled colour (a CSS transition) reads as low contrast,
      // so the check waits until no transition runs (it fails loudly if one never ends).
      await w.waitForFunction(() => document.getAnimations().length === 0, undefined, { timeout: 10_000 });
      const r = await new AxeBuilder({ page: w }).include("[role=dialog]").analyze();
      serious.push(...r.violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `step ${n}: ${v.id} ${v.nodes.map((x) => `${x.target.join(" ")} ${x.failureSummary ?? ""}`.slice(0, 300)).join(" | ")}`));
    }
    const fits = await w.evaluate(() => { const ol = document.querySelector("[role=dialog] ol[aria-label=Steps]")!.getBoundingClientRect(), d = document.querySelector("[role=dialog]")!.getBoundingClientRect(); return ol.right <= d.right + 1 && document.documentElement.scrollWidth <= window.innerWidth; });
    ok(`ADOPT-28 S5 pass (${width} px): the step list fits the dialog, no sideways page scroll`, fits);
    ok(`ADOPT-28 S5 fail (${width} px): axe on the dialog, steps 1 to 3: no serious or critical issue`, serious.length === 0, serious);
    await w.keyboard.press("Escape"); await c.close();
  }

  // S6 the import page's step list
  {
    const c = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "light", reducedMotion: "reduce" }), w = await c.newPage();
    await c.addInitScript((x) => sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: x, expiresAt: Date.now() + 3_600_000 })), tR);
    w.on("pageerror", (e) => errors.push(String(e)));
    const cur = () => w.locator("ol[aria-label=Steps] li[aria-current=step]");
    await w.goto(`${BASE}/platform/import/new`);
    await w.locator("[data-source]").waitFor({ timeout: 30_000 });
    ok("ADOPT-28 S6 pass: New import marks one step current, \"1. File\"", (await cur().count()) === 1 && (await cur().innerText()).trim() === "1. File");
    await w.locator("[data-source]").fill(`Step frame ${run}`);
    await w.locator("[data-file]").setInputFiles({ name: "sf.csv", mimeType: "text/csv", buffer: Buffer.from(`Email,First name\r\nsf.${run}@client.test,Sef\r\n`) });
    await w.locator("[data-upload]").click();
    await w.locator('[data-step="columns"]').waitFor({ timeout: 30_000 });
    ok("ADOPT-28 S6 fail: after the upload \"2. Columns\" is current and \"1. File\" no longer", (await cur().count()) === 1 && (await cur().innerText()).trim() === "2. Columns", await cur().allInnerTexts());
    await c.close();
  }
  ok("ADOPT-28: no page error", errors.length === 0, errors);
} finally { await browser.close(); }
process.exit(summary() ? 1 : 0);
