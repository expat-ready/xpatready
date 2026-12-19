// AG9-REQUEST (R1.63; AG-9-6, AG-9-8, AG-9-9): the Request control on the Documents panel, walked like a person on an
// isolated copy (its own database and port, never :4400), on a Sample Visitor visa case. A pass and a fail each:
//   B1 fail: keyboard only, ⋯ → "Request…" → a due date in the past → Request: the server's words ("has passed") show in the
//      dialog; the line stays Not requested and no `document.requested` is written.
//   B1 pass: keyboard only, the same dialog with a date 10 days on → Request (Enter in the date field): the line reads
//      Requested with "Due <date>", one `document.requested` with that date; focus comes back to the line's ⋯.
//   B2 pass: "Request all missing" for the person, by keyboard, with the default date (14 days on): every line with
//      nothing received yet reads Requested with that due date; the panel says what was done.
//       The dialog says how many the date will ask (the server's rule, review I-3), and focus comes back to the button (I-4).
//   B2 fail: once nothing is missing, "Request all missing" is not offered (disabled).
//   B4 (review I-2, I-3, I-4): on a two-person case, "Request all missing for everyone" by keyboard asks both people's
//      missing lines; the same date again would ask nothing new (the dialog says so); focus is back on the button; axe
//      finds no violation on the panel with it.
//   B3: axe finds no WCAG A/AA violation on the Documents panel and in the Request dialog at 375, 1024 and 1440 px, and
//      the panel has no sideways scroll at 375 px.
// Sample people only; US$0, no model call. Run from prototype/:
//   zsh studio/tools/isolated.sh rt_ag9q 4436 start PLATFORM_IDENTITY=local && tsx studio/tests/check_ag9_request_browser.ts 4436 xr_studio_rt_ag9q
import { createRequire } from "node:module";
import { chromium, type Page } from "playwright";
import launchLib from "../acceptance/lib/launch-options.cjs";
import { localDate } from "../api/src/platform/calendar/working-days.ts";
import { TIME_ZONE } from "../api/src/platform/settings.ts";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const PORT = Number(process.argv[2] ?? 4436), DBNAME = process.argv[3] ?? "xr_studio_rt_ag9q";
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://127.0.0.1:${PORT}`, HEADED = process.env.HEADED === "1";
process.argv[2] = String(PORT); process.argv[3] = DBNAME;
const { FAMILY, OFFICER, call, ok, openCase, rec, sql } = await import("../acceptance/lib/m3.ts");

// ------------------------------------------------------------------------------------------------ setup (Sample)
const vvOf = () => sql("select c.id from combination c where c.combination_key = 'vv.single' and exists (select 1 from config_release r where r.combination_id = c.id and r.status = 'RELEASED')") || null;
if (!vvOf()) await call("POST", "/demo/load", { sample: "configured" }, "user-A");
ok("AG9-REQUEST browser setup: the Visitor visa is released on this copy", !!vvOf());
const c = await openCase(vvOf()!, FAMILY.slice(0, 1));
const A = c.subjects["Sample Client A"];
type Line = { id: string; label: string; state: string; due_on: string | null; kept: boolean; set?: unknown };
const lines = async () => ((await call("GET", `/runtime/cases/${c.id}/checklist`, undefined, OFFICER)).body?.people as { subject: string; lines: Line[] }[]).find((p) => p.subject === A)!.lines;
const first = (await lines()).find((l) => l.state === "not_requested");
ok("AG9-REQUEST browser setup: Client A has a line not yet requested", !!first, (await lines()).map((l) => [l.label, l.state]));
const events = (line: string, due?: string) => Number(sql(`select count(*) from module_event where type = 'document.requested' and subject_id = '${line}'${due ? ` and payload->>'dueOn' = '${due}'` : ""}`));
// Fresh review I-1 on #6571: the case's firm's day, in its own time zone (unset: the platform default), as the server's
// dueFor and the checklist's due_today read it; never the browser's or UTC's.
const ZONE = sql(`select coalesce(time_zone #>> '{}', '${TIME_ZONE.default}') from platform_firm_calendar((select firm_key from runtime_case where id = '${c.id}'))`);
if (ZONE === null) throw new Error("AG9-REQUEST browser setup: the case's firm time zone could not be read");
const localDay = (plus: number) => { const d = new Date(`${localDate(ZONE || TIME_ZONE.default, new Date())}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + plus); return d.toISOString().slice(0, 10); };   // utc-day: adds days to the firm's calendar date (no instant)
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

const browser = await chromium.launch(launchLib.chromiumOptions({ headless: !HEADED, slowMo: HEADED ? 250 : 0 }));
try {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, baseURL: BASE, colorScheme: "light", reducedMotion: "reduce" });
  await ctx.addInitScript((a) => { try { localStorage.setItem("xr-actor", a); } catch { /* private window */ } }, c.officer);
  const page = await ctx.newPage();
  const panel = page.locator("[data-documents-panel]"), row = page.locator(`[data-line="${first!.id}"]`), dialog = page.getByRole("dialog");
  const open = async () => { await page.goto(`/cases/${c.id}/documents`); await row.waitFor({ timeout: 30_000 }); await page.waitForFunction(() => !document.querySelector('main [data-slot="skeleton"]'), undefined, { timeout: 30_000 }); };
  const focused = (p: Page, sel: string) => p.evaluate((s) => !!document.activeElement?.matches(s), sel);
  /** Keyboard only: the line's ⋯ (focused as Tab reaches it), Enter, the arrow keys to "Request…", Enter. */
  const requestByKeys = async () => {
    const menu = row.locator("[data-line-menu]");
    await menu.evaluate((e) => e.scrollIntoView({ block: "center" }));
    await menu.focus();
    await page.keyboard.press("Enter");
    const item = page.locator('[data-action="request"]');
    await item.waitFor({ timeout: 10_000 });
    for (let i = 0; i < 12 && !(await item.evaluate((e) => e === document.activeElement || e.hasAttribute("data-highlighted"))); i++) await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await dialog.locator("[data-request-due]").waitFor({ timeout: 10_000 });
    for (let i = 0; i < 8 && !(await focused(page, "[data-request-due]")); i++) await page.keyboard.press("Tab");
  };

  // ------------------------------------------------------------------------------------------------------------ B1
  await open();
  await requestByKeys();
  const axeDialog = await new AxeBuilder({ page }).include('[role="dialog"]').withTags(TAGS).analyze();
  ok("AG9-REQUEST B3: axe finds no WCAG A/AA violation in the Request dialog at 1440 px", axeDialog.violations.length === 0, axeDialog.violations.map((v) => `${v.id}: ${v.nodes[0]?.target}`));
  ok("AG9-REQUEST B1: the date field is reached by keyboard and starts at the firm's default (14 days on)", await focused(page, "[data-request-due]") && (await dialog.locator("[data-request-due]").inputValue()) === localDay(14), await dialog.locator("[data-request-due]").inputValue());
  await dialog.locator("[data-request-due]").fill(localDay(-2));
  for (let i = 0; i < 8 && !(await focused(page, "[data-request-save]")); i++) await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  const refused = await dialog.locator("[data-request-error]").waitFor({ timeout: 10_000 }).then(() => true, () => false);
  ok("AG9-REQUEST B1 fail: a past due date, sent with Request by keyboard, shows the server's words; the line stays Not requested, no event",
    refused && /has passed/.test((await dialog.locator("[data-request-error]").textContent()) ?? "") && (await lines()).find((l) => l.id === first!.id)?.state === "not_requested" && events(first!.id) === 0,
    { refused, words: refused ? await dialog.locator("[data-request-error]").textContent() : null });
  const due = localDay(10);
  await dialog.locator("[data-request-due]").focus();
  await dialog.locator("[data-request-due]").fill(due);
  await page.keyboard.press("Enter");
  await dialog.waitFor({ state: "detached", timeout: 10_000 }).catch(() => undefined);
  const shown = await row.locator(`[data-due-on="${due}"]`).waitFor({ timeout: 15_000 }).then(() => true, () => false);
  await page.waitForFunction((id) => !!document.activeElement?.closest(`[data-line="${id}"]`) && document.activeElement?.hasAttribute("data-line-menu"), first!.id, { timeout: 5_000 }).catch(() => undefined);
  ok("AG9-REQUEST B1 pass: Enter in the date field requests it: the line reads Requested with \"Due <date>\", one document.requested with that date",
    shown && (await row.getAttribute("data-state")) === "requested" && /^Due \d{1,2} \w+ \d{4}$/.test(((await row.locator("[data-due-on]").textContent()) ?? "").trim()) && events(first!.id) === 1 && events(first!.id, due) === 1,
    { shown, state: await row.getAttribute("data-state"), events: events(first!.id) });
  ok("AG9-REQUEST B1 pass: focus is back on the line's ⋯ after the request", await focused(page, `[data-line="${first!.id}"] [data-line-menu]`));

  // ------------------------------------------------------------------------------------------------------------ B2
  const all = panel.locator(`[data-documents-person="${A}"] [data-request-all]`);
  await all.focus();
  await page.keyboard.press("Enter");
  await dialog.locator("[data-request-due]").waitFor({ timeout: 10_000 });
  for (let i = 0; i < 8 && !(await focused(page, "[data-request-due]")); i++) await page.keyboard.press("Tab");
  const expectAsk = (await lines()).filter((l) => !l.kept && ["not_requested", "requested", "rejected"].includes(l.state) && l.due_on !== localDay(14)).length;
  const willAsk = Number(await dialog.locator("[data-request-will-ask]").getAttribute("data-request-will-ask"));
  ok("AG9-REQUEST B2 (review I-3): the dialog says how many the date will ask, by the server's rule", willAsk === expectAsk && expectAsk > 0, { willAsk, expectAsk });
  await page.keyboard.press("Enter");
  await dialog.waitFor({ state: "detached", timeout: 15_000 }).catch(() => undefined);
  await page.waitForFunction(() => document.activeElement?.hasAttribute("data-request-all"), undefined, { timeout: 5_000 }).catch(() => undefined);
  ok("AG9-REQUEST B2 (review I-4): focus is back on Request all missing after the request, never on the page body", await focused(page, "[data-request-all]"), await page.evaluate(() => document.activeElement?.outerHTML.slice(0, 120)));
  const told = await panel.locator(`[data-documents-person="${A}"] [data-request-told] p`).waitFor({ timeout: 15_000 }).then(async () => (await panel.locator(`[data-documents-person="${A}"] [data-request-told] p`).textContent()) ?? "", () => "");
  const now = (await lines()).filter((l) => !l.kept);
  const asked = now.filter((l) => ["not_requested", "requested", "rejected"].includes(l.state));
  ok("AG9-REQUEST B2 pass: Request all missing by keyboard, with the default date: every line with nothing received reads Requested, due 14 days on; the panel says so",
    asked.length > 0 && asked.every((l) => l.state === "requested" && l.due_on === localDay(14)) && /^Requested \d+ documents?, due/.test(told) && /Not emailed to Sample Client A/.test(told),
    { told, asked: asked.map((l) => [l.label, l.state, l.due_on]) });
  // Every line now has a file or is Not applicable: nothing is missing, so the button is not offered.
  for (const l of await lines()) if (!l.kept && ["not_requested", "requested", "rejected"].includes(l.state)) await call("POST", `/runtime/checklist-lines/${l.id}/not-applicable`, { reason: "Sample: not needed for this walk" }, OFFICER);
  await open();
  ok("AG9-REQUEST B2 fail: once nothing is missing, Request all missing is disabled", await panel.locator(`[data-documents-person="${A}"] [data-request-all]`).isDisabled());

  // ------------------------------------------------------------------------------------------------------------ B3
  for (const width of [375, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await open();
    const axe = await new AxeBuilder({ page }).include("[data-documents-panel]").withTags(TAGS).analyze();
    ok(`AG9-REQUEST B3: axe finds no WCAG A/AA violation on the Documents panel at ${width} px`, axe.violations.length === 0, axe.violations.map((v) => `${v.id}: ${v.nodes[0]?.target}`));
    await panel.locator(`[data-documents-person="${A}"] [data-add-other]`).focus();
    await page.keyboard.press("Enter");
    await dialog.locator("[data-other-name]").waitFor({ timeout: 10_000 });
    const axeD = await new AxeBuilder({ page }).include('[role="dialog"]').withTags(TAGS).analyze();
    const fits = await dialog.evaluate((d) => { const r = d.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth + 1 && document.documentElement.scrollWidth <= innerWidth + 1; });
    ok(`AG9-REQUEST B3: axe finds no WCAG A/AA violation in the request dialog (Add other document) at ${width} px, and it fits the screen`, axeD.violations.length === 0 && fits, { fits, v: axeD.violations.map((v) => `${v.id}: ${v.nodes[0]?.target}`) });
    await page.keyboard.press("Escape");
    if (width === 375) ok("AG9-REQUEST B3: at 375 px the Documents panel has no sideways scroll", await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  }

  // ------------------------------------------------------------------------------------------------------------ B4
  const c2 = await openCase(vvOf()!, FAMILY.slice(0, 2));
  const missing2 = async () => ((await call("GET", `/runtime/cases/${c2.id}/checklist`, undefined, OFFICER)).body?.people as { lines: Line[] }[]).flatMap((x) => x.lines).filter((l) => !l.kept && ["not_requested", "requested", "rejected"].includes(l.state));
  const before4 = (await missing2()).length;
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`/cases/${c2.id}/documents`);
  const caseBtn = page.locator("[data-request-case]");
  await caseBtn.waitFor({ timeout: 30_000 });
  const axe4 = await new AxeBuilder({ page }).include("[data-documents-panel]").withTags(TAGS).analyze();
  ok("AG9-REQUEST B4: axe finds no WCAG A/AA violation on a two-person case's Documents panel, with Request all missing for everyone", axe4.violations.length === 0, axe4.violations.map((v) => `${v.id}: ${v.nodes[0]?.target}`));
  await caseBtn.focus(); await page.keyboard.press("Enter");
  await dialog.locator("[data-request-due]").waitFor({ timeout: 10_000 });
  const will4 = Number(await dialog.locator("[data-request-will-ask]").getAttribute("data-request-will-ask"));
  for (let i = 0; i < 8 && !(await focused(page, "[data-request-due]")); i++) await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await dialog.waitFor({ state: "detached", timeout: 15_000 }).catch(() => undefined);
  await page.waitForFunction(() => document.activeElement?.hasAttribute("data-request-case"), undefined, { timeout: 5_000 }).catch(() => undefined);
  const after4 = await missing2(), told4 = (await page.locator("[data-case-request-told]").textContent()) ?? "";
  ok("AG9-REQUEST B4 pass: Request all missing for everyone, by keyboard, asks both people's missing lines by the default date; focus is back on the button",
    before4 > 0 && will4 === before4 && after4.length === before4 && after4.every((l) => l.state === "requested" && l.due_on === localDay(14)) && new RegExp(`^Requested ${before4} documents?`).test(told4) && await focused(page, "[data-request-case]"),
    { before4, will4, told4, after: after4.map((l) => [l.label, l.state, l.due_on]) });
  await page.keyboard.press("Enter");
  await dialog.locator("[data-request-will-ask]").waitFor({ timeout: 10_000 });
  ok("AG9-REQUEST B4 fail (review I-1, I-3): the same date again would ask nothing new, and the dialog says so before anything is sent",
    (await dialog.locator("[data-request-will-ask]").getAttribute("data-request-will-ask")) === "0" && /nothing new/.test((await dialog.locator("[data-request-will-ask]").textContent()) ?? ""));
  await page.keyboard.press("Escape");
} finally {
  await browser.close();
}
process.exit(rec.summary() ? 1 : 0);
