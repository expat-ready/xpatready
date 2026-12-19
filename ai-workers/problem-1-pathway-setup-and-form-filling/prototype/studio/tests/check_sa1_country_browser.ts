// SA1-COUNTRY (R1.84, R1.19; SA-1-6): our console's Country settings page walked in a browser on an isolated copy (its own
// database and port, never :4400), each step checked against the API and the database underneath, a pass and a fail each:
//   B1  one country → its settings, not a list (code, currency, time zone, languages, status), and the menu's "Country";
//   B2  Draft with no published pack release: the Owner's Activate, confirmed, shows the server's reason; still Draft;
//   B3  keyboard only: with a published release the Owner tabs to Activate, Enter, tabs to the dialog's Activate, Enter →
//       "Canada is active", the page reads Active, the database says ACTIVE by our staff member;
//   B4  Support (view only): the settings and "Only the Platform Owner can activate a country", no Activate button;
//   B3  again with zero-delay timers 40 ms late and the read after activating 300 ms late (the R1.84 race): the focus still ends on the heading, not the body;
//   A   axe-core WCAG 2.2 A/AA: 0 on the page (1440 and 1024), the dialog, and Support's page.
// GJ1 (R1.80, P-1100, 19 Dec): our staff are the sample Platform Owner and Support (demo identities, the starting point)
// and sign in on the console's card; no session is injected and no staff row is written. While Canada is Draft a person
// submits the public Sign up page and reads the refusal (S1). The release B3 needs is made by the screens (R): Demo ›
// Starting points loads the configured checkpoint (its own reviewed releases come with it), then the author adds a
// document line, submits, the content reviewer signs, and the approver presses Release on the shared Release page; no
// pack_version is written by SQL. The country's state stays SQL: Canada set back to Draft at the start and before the Support
// and race steps, and to Active at the end (as the migration left it), because no screen makes a country Draft again (Question for the tech lead, GJ1-SCREENS report).
// Support's direct 403 is check_sa1_country.ts C4 (an API probe, outside GJ1's evidence).
// Sample staff only; US$0, no model call; live AI off. Screenshots (deviceScaleFactor 1) in
// product/screens/SA1-COUNTRY/screenshots/.
// Run from prototype/:
//   zsh studio/tools/isolated.sh sa1b 4434 start AI_LIVE=off PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local && tsx studio/tests/check_sa1_country_browser.ts 4434 xr_studio_sa1b
// (the form run-suites.sh reads; it starts and stops the copy itself. By hand, stop it after: isolated.sh sa1b 4434 stop)
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium, type Browser, type BrowserContext, type Page } from "playwright";
import { client, recorder } from "./runtime/api.ts";
import { walker } from "../acceptance/lib/browser.ts";
import { COUNTRY_COPY as C } from "../web/src/modules/system/countries-contract.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const [PORT, DBNAME] = [Number(process.argv[2] ?? 4434), process.argv[3] ?? "xr_studio_sa1b"];
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`, STUDIO = join(import.meta.dirname, "..");
const SHOTS = join(STUDIO, "..", "..", "product", "screens", "SA1-COUNTRY", "screenshots"); mkdirSync(SHOTS, { recursive: true });
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => (rawSql(q) ?? "").split("\n")[0].trim();
type Ans = { status: number; body: any };   // eslint-disable-line @typescript-eslint/no-explicit-any -- API answers are read loosely, as in the other checks
const api = async (t: string | null, path: string, method = "GET", body?: unknown): Promise<Ans> => {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { "content-type": "application/json", ...(t ? { authorization: `Bearer ${t}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await r.text(); let j: unknown = null; try { j = JSON.parse(text); } catch { /* not JSON */ }
  return { status: r.status, body: j };
};
const stop = (why: string) => { console.error(`STOP  ${why}`); process.exit(2); };
const ca = () => sql("select status || '|' || coalesce(activated_by, '-') from plat_country where code = 'CA'");
const OWNER = "ops.sample@expatready.example.com", SUPPORT = "support.sample@expatready.example.com";
const packs = () => Number(sql("select count(*) from pack_version where released_at <= now()") || "0");

// ------------------------------------------------------------------------------------------------ setup (Sample)
await api(null, "/session");   // waits for the copy's start-up
// Precondition (Question for the tech lead): no screen makes a country Draft again; the migration leaves Canada Active.
sql("update plat_country set status = 'DRAFT', activated_at = null, activated_by = null where code = 'CA' returning code");
if (packs() !== 0) stop("this copy already has a published pack release (B2 needs none): use a fresh copy");

const browser: Browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
const errors: string[] = [];
const ctxAs = async (width = 1440, height = 900, lateTimers = false): Promise<BrowserContext> => {
  const c = await browser.newContext({ viewport: { width, height }, colorScheme: "light", reducedMotion: "reduce", deviceScaleFactor: 1, timezoneId: "UTC", locale: "en-GB" });
  // R1.84 race: zero-delay timers run 40 ms late, so the dialog's focus return (a setTimeout 0 after it unmounts) comes
  // after the next frame, the order a busy CI runner gave (focus left on the body, merge batch #6482 part 3).
  if (lateTimers) await c.addInitScript(() => { const st = window.setTimeout.bind(window); window.setTimeout = ((f: TimerHandler, d?: number, ...a: unknown[]) => st(f, d || 40, ...a)) as typeof window.setTimeout; });
  return c;
};
/** Our staff member signs in on the console's card (the local identity stand-in: work email; its second step is the
 *  stand-in's, needs staging for the real one), as j_117 does. */
const signIn = async (p: Page, email: string) => {
  await p.goto(`${BASE}/system`);
  await p.getByLabel("Work email").fill(email);
  await p.getByRole("button", { name: "Sign in", exact: true }).click();
  await p.getByRole("navigation", { name: "Console" }).waitFor({ timeout: 30_000 });
};
const pageIn = async (c: BrowserContext) => { const p = await c.newPage(); p.on("pageerror", (e) => errors.push(String(e))); return p; };
const axe = async (p: Page) => (await p.waitForTimeout(300), await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0]?.target}`);
const open = async (p: Page) => { await p.getByRole("navigation", { name: "Console" }).getByRole("link", { name: "Country" }).click(); await p.locator("[data-countries-page]").waitFor({ timeout: 30_000 }); };
const text = (p: Page, sel: string) => p.locator(sel).first().textContent({ timeout: 10_000 }).then((t) => (t ?? "").trim(), () => "");
// Where the focus settles: waits up to 5 s for the element with this id, then names what holds the focus (id, else tag).
const focusOn = async (p: Page, id: string) => {
  await p.waitForFunction((x) => document.activeElement?.id === x, id, { timeout: 5_000 }).then(() => true, () => false);
  return p.evaluate(() => document.activeElement?.id || document.activeElement?.tagName || "");
};
const tabTo = async (p: Page, sel: string) => { for (let i = 0; i < 80; i++) { await p.keyboard.press("Tab"); if (await p.evaluate((s) => document.activeElement?.matches(s) ?? false, sel)) return true; } return false; };

try {
  // ------------------------------------------------------------------------------------------------ B1 one country
  const co = await ctxAs(), po = await pageIn(co);
  await signIn(po, OWNER);
  ok("SA1 S0 pass (GJ1): our Platform Owner signs in on the console's card (no session injected)", (await po.locator("[data-system-who]").innerText().catch(() => "")).length > 0);
  await open(po);
  const rows = await po.locator("[data-country]").count(), tables = await po.locator("table").count();
  const settings = [await text(po, "[data-country-code]"), await text(po, "[data-country-currency]"), await text(po, "[data-country-zone]"), await text(po, "[data-country-languages]")];
  ok("SA1 B1 pass: one country → its settings, not a list (CA, Canadian dollar (CAD), America/Toronto, English, French), status Draft", rows === 1 && tables === 0 && /^CA\|Canadian dollar \(CAD\)\|America\/Toronto\|English, French$/i.test(settings.join("|")) && (await po.locator('[data-country-status="DRAFT"]').count()) === 1, { rows, tables, settings });
  const menu = await po.locator('nav[aria-label="Console"] a[href="/system/countries"]').count();
  ok("SA1 B1 pass: the console's menu has Country for the Owner", menu === 1, menu);
  ok("SA1 B1 fail: no list heading with one country (the page says Country settings, not Countries)", (await text(po, "#countries-title")) === C.title);
  await po.screenshot({ path: join(SHOTS, "01-draft-owner-1440.png"), fullPage: true });

  // ------------------------------------------------------------------------------------------------ B2 no release
  ok("SA1 B2 pass: Draft with no published pack release says so on the page", (await text(po, "[data-country-words]")).includes(C.noRelease));
  await po.locator("[data-country-activate]").click();
  await po.locator("[data-country-confirm]").waitFor({ timeout: 10_000 });
  const axDialog = await axe(po);
  await po.screenshot({ path: join(SHOTS, "02-confirm-dialog-1440.png") });
  await po.locator("[data-country-confirm]").click();
  const why = await text(po, "[data-country-error]");
  ok("SA1 B2 fail: activating with no published release shows the server's reason; Canada stays Draft", /no pack release is published/.test(why) && ca() === "DRAFT|-", { why, ca: ca() });
  ok("SA1 A pass: axe-core finds nothing in the confirmation dialog", axDialog.length === 0, axDialog);
  await po.keyboard.press("Escape");
  await po.locator("[data-country-confirm]").waitFor({ state: "detached", timeout: 10_000 });

  // ------------------------------------------------------------------------------------------------ S1 sign-up while Draft
  const cu = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce", deviceScaleFactor: 1, locale: "en-GB" }), pu = await pageIn(cu);
  const firms0 = sql("select count(*) from platform_firm"), WHO = `signup.sa1.${Date.now().toString(36)}@example.com`;
  await pu.goto(`${BASE}/sign-up`); await pu.locator("[data-signup]").waitFor({ timeout: 30_000 });
  await pu.getByLabel("Work email").fill(WHO);
  await pu.getByLabel("Password", { exact: true }).fill("Sample-signup-password-1");
  await pu.getByLabel("Firm name").fill("SA1 Draft refusal firm (Sample)");
  await pu.locator("[data-signup-agree]").check();
  await pu.locator("[data-signup-submit]").click();
  const refusedWords = await pu.locator("[data-signup-summary], [data-signup-soon]").first().innerText({ timeout: 15_000 }).catch(() => "");
  await pu.screenshot({ path: join(SHOTS, "05-signup-refused-draft-1440.png"), fullPage: true });
  ok("SA1 S1 fail (GJ1: no firm before Canada is open): while Canada is Draft the Sign up page refuses in words (\"This country is not open for sign-up.\"); no firm is made", refusedWords.includes("This country is not open for sign-up.") && sql("select count(*) from platform_firm") === firms0 && !sql(`select id from platform_firm where operating_name like 'SA1 Draft refusal%'`), { refusedWords: refusedWords.slice(0, 200), firms0 });
  await cu.close();

  // ------------------------------------------------------------------------------------------------ R a release made by the screens
  const W = await walker(BASE);
  const studio = async (actor: string, path: string, what: string) => { const p = await W.open(actor); await p.goto(path); await W.settle(p, what); return p; };
  try {
    let p = await studio("user-A", "/start", "Demo › Starting points");
    await p.locator('[data-start-door="configured"]').click();
    const box = p.getByLabel("Type RESET to confirm");
    await Promise.race([box.waitFor({ timeout: 15_000 }), p.locator("[data-start-no-reset]").waitFor({ timeout: 15_000 })]).catch(() => undefined);
    if (await box.isVisible()) await box.fill("RESET");
    await p.locator("[data-start-go]").click();
    const loaded = () => sql("select count(*) from audit_event where action='loaded' and entity='configured checkpoint'") !== "0";
    for (let i = 0; i < 600 && !loaded(); i++) await p.waitForTimeout(1000);
    if (!loaded()) stop("Demo › Starting points: the configured checkpoint did not load in 10 min");
    await p.context().close();
    const packs0 = packs();
    const B = sql("select c.id from combination c where c.retired_at is null and exists (select 1 from config_release r where r.combination_id = c.id) order by c.combination_key limit 1");
    const libKey = sql(`select t.document_type_key from document_type t where t.status='PUBLISHED' and not exists (select 1 from document_requirement d where d.combination_id='${B}' and d.document_type_key=t.document_type_key and d.applies_to_roles='principal_applicant') order by t.document_type_key limit 1`);
    p = await studio("user-A", `/c/${B}/documents`, "Documents tab");
    await p.getByRole("button", { name: "Add a document", exact: true }).click();
    const dlg = p.getByRole("dialog", { name: "Add a document requirement" });
    await dlg.getByLabel("Document type", { exact: true }).selectOption(libKey);
    await dlg.getByLabel("Whose document", { exact: true }).selectOption("principal_applicant");
    await dlg.getByRole("button", { name: "Save to draft" }).click();
    await dlg.waitFor({ state: "detached", timeout: 20_000 });
    const lineSaved = sql(`select count(*) from document_requirement where combination_id='${B}' and document_type_key='${libKey}'`) !== "0";
    await p.goto(`/c/${B}/review`); await W.settle(p, "Review and release (author)");
    const submitBtn = p.getByRole("button", { name: /^Submit for review$/ });
    for (let i = 0; i < 80 && !(await submitBtn.isEnabled().catch(() => false)); i++) await p.waitForTimeout(250);
    const submitOpen = await submitBtn.isEnabled().catch(() => false), why = await submitBtn.getAttribute("title").catch(() => "");
    if (submitOpen) await submitBtn.click();
    const sub = () => sql(`select id from review_submission where combination_id='${B}' and submitted_by='user-A' order by submitted_at desc limit 1`);
    for (let i = 0; i < 80 && !sub(); i++) await p.waitForTimeout(250);
    await p.context().close();
    if (!lineSaved || !submitOpen || !sub()) { ok("SA1 R pass (GJ1 publish by screens): the author's document line is saved and Submit for review goes through", false, { B, libKey, lineSaved, submitOpen, why, sub: sub() }); throw new Error("SA1 R: the author's steps did not go through"); }
    const subId = sub(), rel0 = Number(sql(`select count(*) from config_release where combination_id='${B}'`));
    const items = sql(`select coalesce(string_agg(c->>'kind' || '|' || (c->>'key'), ',' order by c->>'key'), '') from review_submission s, jsonb_array_elements(s.change_summary) c where s.id='${subId}'`).split(",").filter(Boolean);
    p = await studio("user-C", `/c/${B}/review`, "Review and release (content reviewer)");
    await p.getByRole("button", { name: "Select all I can sign" }).click();
    await p.getByRole("button", { name: /^Sign \d+$/ }).click();
    const signedRefs = () => sql(`select coalesce(string_agg(distinct item_ref, ','), '') from review_signoff where submission_id='${subId}' and actor_id='user-C' and lower(action)='signed'`).split(",").filter(Boolean);
    for (let i = 0; i < 80 && !(items.length && items.every((x) => signedRefs().includes(x))); i++) await p.waitForTimeout(250);
    const allSigned = items.length > 0 && items.every((x) => signedRefs().includes(x));
    await p.context().close();
    p = await studio("user-B", "/release", "Release page (approver)");
    await p.getByRole("button", { name: /^Release .+ as Release \d+$/ }).click();
    const published = await p.getByText(/^Release \d+ published$/).first().innerText({ timeout: 30_000 }).catch(() => "");
    await p.context().close();
    const last = sql("select version || '|' || approver_id || '|' || coalesce(summary->>'via', '-') from pack_version order by released_at desc, version desc limit 1");
    const relB = sql(`select count(*) || '|' || coalesce(max(submitter_id || '|' || approver_id) filter (where version = (select max(version) from config_release where combination_id='${B}')), '-') from config_release where combination_id='${B}'`);
    ok("SA1 R pass (GJ1 publish by screens): the author's change is submitted, every item signed by the content reviewer, and released on the shared Release page by the approver: B has a new release (author, approver) and a new published pack release by the approver, not imported", !!libKey && allSigned && !!published && relB === `${rel0 + 1}|user-A|user-B` && packs() === packs0 + 1 && /^\d+\|user-B\|/.test(last) && !/imported|SA1-COUNTRY/.test(last), { B, libKey, items, signed: signedRefs(), published, relB, rel0, packs0, packs: packs(), last });
    ok("SA1 R: no page error on the Studio screens", W.errors.length === 0, W.errors.slice(0, 2));
  } finally { await W.close(); }
  await po.reload(); await po.getByRole("navigation", { name: "Console" }).waitFor({ timeout: 30_000 });

  // ------------------------------------------------------------------------------------------------ B3 keyboard only, with a release
  ok("SA1 B3 pass: with a published release the page says so", (await text(po, "[data-country-words]")).includes(C.releaseReady));
  await po.locator("body").click({ position: { x: 5, y: 5 } });
  const k1 = await tabTo(po, "[data-country-activate]"); await po.keyboard.press("Enter");
  await po.locator("[data-country-confirm]").waitFor({ timeout: 10_000 });
  const k2 = await tabTo(po, "[data-country-confirm]"); await po.keyboard.press("Enter");
  const done = await po.waitForFunction((w) => document.querySelector("[data-done]")?.textContent === w, C.activated("Canada"), { timeout: 15_000 }).then(() => true, () => false);
  const shown = await po.locator('[data-country-status="ACTIVE"]').waitFor({ timeout: 10_000 }).then(() => true, () => false);
  ok("SA1 B3 pass: keyboard only, the Owner activates Canada: \"Canada is active\", the page reads Active, the database ACTIVE by our staff member", k1 && k2 && done && shown && /^ACTIVE\|staff:/.test(ca()), { k1, k2, done, shown, ca: ca() });
  ok("SA1 B3 fail: once Active there is no Activate button", (await po.locator("[data-country-activate]").count()) === 0);
  const focusAt = await focusOn(po, "countries-title");
  ok("SA1 B3 pass (break F6): after activating, the focus is on the page's heading, not lost to the body", focusAt === "countries-title", focusAt);
  const ax1440 = await axe(po);
  await po.screenshot({ path: join(SHOTS, "03-active-owner-1440.png"), fullPage: true });
  await po.setViewportSize({ width: 1024, height: 800 });
  const ax1024 = await axe(po);
  ok("SA1 A pass: axe-core finds nothing on the Owner's page at 1440 and 1024", ax1440.length === 0 && ax1024.length === 0, { ax1440, ax1024 });
  await co.close();

  // ------------------------------------------------------------------------------------------------ B4 Support
  sql("update plat_country set status = 'DRAFT', activated_at = null, activated_by = null where code = 'CA' returning code");
  const cs = await ctxAs(), ps = await pageIn(cs);
  await signIn(ps, SUPPORT);
  await open(ps);
  const ro = await text(ps, "[data-country-read-only]"), btn = await ps.locator("[data-country-activate]").count();
  ok("SA1 B4 pass: Support sees Canada's settings and that only the Platform Owner can activate", ro === C.readOnly && (await text(ps, "[data-country-code]")) === "CA", { ro });
  ok("SA1 B4 fail: Support has no Activate button; Canada stays Draft (the direct 403 is check_sa1_country.ts C4)", btn === 0 && ca() === "DRAFT|-", { btn, ca: ca() });
  const axS = await axe(ps);
  await ps.screenshot({ path: join(SHOTS, "04-support-1440.png"), fullPage: true });
  ok("SA1 A pass: axe-core finds nothing on Support's page", axS.length === 0, axS);
  await cs.close();

  // ------------------------------------------------------------------------------------------------ B3 again, the focus race
  const cl = await ctxAs(1440, 900, true), pl = await pageIn(cl);
  await signIn(pl, OWNER);
  await open(pl);
  // and the read after activating answers 300 ms late, so the Activate button is still there when that focus return runs
  await pl.route((u) => u.pathname === "/api/system/countries", async (r) => { await new Promise((w) => setTimeout(w, 300)); await r.continue(); });
  await pl.locator("[data-country-activate]").click();
  await pl.locator("[data-country-confirm]").click();
  const doneLate = await pl.waitForFunction((w) => document.querySelector("[data-done]")?.textContent === w, C.activated("Canada"), { timeout: 15_000 }).then(() => true, () => false);
  const shownLate = await pl.locator('[data-country-status="ACTIVE"]').waitFor({ timeout: 10_000 }).then(() => true, () => false);
  await pl.waitForTimeout(500);   // the late focus return (40 ms) and the late read (300 ms) have run
  const focusLate = await focusOn(pl, "countries-title");
  ok("SA1 B3 fail (R1.84 race): with the dialog's focus return after the next frame, the focus still ends on the heading, not the body", doneLate && shownLate && focusLate === "countries-title", { doneLate, shownLate, focusLate });
  await cl.close();

  ok("SA1 no page errors in the browser", errors.length === 0, errors.slice(0, 3));
} finally {
  sql("update plat_country set status = 'ACTIVE', activated_at = now(), activated_by = 'seed:sa1_country' where code = 'CA' returning code");   // as the migration left it
  await browser.close();
}
process.exit(summary() ? 1 : 0);
