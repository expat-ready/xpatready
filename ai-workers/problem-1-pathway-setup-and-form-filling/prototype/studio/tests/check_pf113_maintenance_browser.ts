// PF-113 part 2 (R1.113; concept screens/PF-113/concept-part2.md §6; BACKLOG row PF-113 "Part 2"): maintenance mode
// walked in a browser on an isolated copy (its own database and port, never :4400), each step checked against the API
// underneath, a pass and a fail each:
//   B1  the console: a holder of system/maintenance-mode:toggle turns it on from the Maintenance page; the "Maintenance
//       is ON" band shows on Firms, Support and Maintenance (SA-12-22); fail: a 422 (no French message, an end in the
//       past) names each field; a 409 says nothing changed; a change by someone else meanwhile says "Changed by" and
//       sends nothing (BR-5b); history shows names, never "staff:" ids;
//   B2  keys: a Support-only staff member sees the band but has no Maintenance in the menu and is refused the page;
//   B3  the firm app: a firm user's next page shows both messages and the estimated end; a half-typed message keeps its
//       text; turning off with an end 2 h ahead (Retry-After 3600) brings the firm page back within 35 s with no reload,
//       no toast, the text kept and the focus back where it was;
//   B5  a check that meets a plain 503 (a proxy during a restart) or never answers keeps checking (review and break I2, R2-I1);
//   B4  keyboard only; axe-core WCAG 2.2 A/AA 0 at 1440, 1024 and 375 on both pages and the open dialog; 200 % zoom
//       (720 × 450) on the console page with the dialog open and on the firm page, with no sideways scroll.
// Sample staff and words only; US$0, no model call; live AI off. Screenshots (deviceScaleFactor 1) in
// product/screens/PF-113/screenshots/. Run from prototype/:
//   zsh studio/tools/isolated.sh pf113b 4467 start AI_LIVE=off PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local && tsx studio/tests/check_pf113_maintenance_browser.ts 4467 xr_studio_pf113b
// (the form run-suites.sh reads; it starts and stops the copy itself. By hand, stop it after: isolated.sh pf113b 4467 stop)
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium, type Browser, type BrowserContext, type Page } from "playwright";
import { client, recorder } from "./runtime/api.ts";
import { MAINTENANCE_COPY as CC, SESSION_KEY } from "../web/src/modules/system/contract.ts";
import { MAINTENANCE_COPY as FC } from "../web/src/lib/maintenance.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
import { repoPath } from "../engine/repo-paths.ts"; // clean-up stage 5: paths outside the studio through packages/repo-paths
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const [PORT, DBNAME] = [Number(process.argv[2] ?? 4467), process.argv[3] ?? "xr_studio_pf113b"];
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`;
const SHOTS = repoPath("product", "screens", "PF-113", "screenshots"); mkdirSync(SHOTS, { recursive: true });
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
const ourToken = async (email: string) => {
  const r = await api(null, "/system/session/local", "POST", { email, secondStep: true });
  return r.body?.token as string ?? stop(`our sign-in refused for ${email} (PLATFORM_SYSTEM_IDENTITY=local): ${JSON.stringify(r.body).slice(0, 300)}`);
};
const firmToken = async () => {
  const r = await api(null, "/platform/session/local", "POST", { firmKey: "sample-firm", actorId: "user-R", secondStep: true });
  return r.body?.token as string ?? stop(`firm sign-in refused (PLATFORM_IDENTITY=local): ${JSON.stringify(r.body).slice(0, 300)}`);
};
const seedStaff = (email: string, name: string, role: string) => sql(`with s as (insert into plat_system_staff (id, email, display_name) values (gen_random_uuid(), '${email}', '${name}') on conflict (email) do update set display_name = excluded.display_name returning id)
  insert into plat_system_role_grant (id, staff_id, role_code) select gen_random_uuid(), id, '${role}' from s where not exists (select 1 from plat_system_role_grant g where g.staff_id = s.id) returning staff_id`);
/** A datetime-local value in UTC (the contexts run in UTC), `ms` from now. */
const localIn = (ms: number) => new Date(Date.now() + ms).toISOString().slice(0, 16);

// ------------------------------------------------------------------------------------------------ setup (Sample)
await api(null, "/session");   // waits for the copy's start-up
seedStaff("owner.pf113b@expatready.example.com", "Owner (Sample)", "platform-owner");
seedStaff("owner2.pf113b@expatready.example.com", "Second Owner (Sample)", "platform-owner");
seedStaff("support.pf113b@expatready.example.com", "Support only (Sample)", "platform-support");
const tOwner = await ourToken("owner.pf113b@expatready.example.com"), tOwner2 = await ourToken("owner2.pf113b@expatready.example.com"), tSup = await ourToken("support.pf113b@expatready.example.com");
const tFirm = await firmToken();
const M = "/system/maintenance";
const stateNow = async () => (await api(tOwner, M)).body;
if ((await stateNow())?.state?.on) await api(tOwner, M, "POST", { on: false, reason: "Sample: start the walk from off" });
const RUN = Date.now().toString(36), TYPED = `Half a question about the licence page (Sample ${RUN})`;
const EN = "ExpatReady is down for a planned database upgrade (Sample).", FR = "ExpatReady est en maintenance pour une mise à niveau planifiée (Sample).";

const browser: Browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
const errors: string[] = [];
const ctxAs = async (key: string, token: string, width = 1440, height = 900): Promise<BrowserContext> => {
  const c = await browser.newContext({ viewport: { width, height }, colorScheme: "light", reducedMotion: "reduce", deviceScaleFactor: 1, timezoneId: "UTC", locale: "en-GB" });
  await c.addInitScript(([k, x]) => sessionStorage.setItem(k, JSON.stringify({ token: x, expiresAt: Date.now() + 3_600_000 })), [key, token] as const);
  return c;
};
const pageIn = async (c: BrowserContext) => { const p = await c.newPage(); p.on("pageerror", (e) => errors.push(String(e))); return p; };
const axe = async (p: Page) => (await p.waitForTimeout(300), await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0]?.target}`);
/** Can a person scroll the page sideways (wider than the window, and the page lets it scroll)? */
const sideways = (p: Page) => p.evaluate(() => { const h = document.documentElement, o = getComputedStyle(h).overflowX; return h.scrollWidth > window.innerWidth && o !== "hidden" && o !== "clip"; });
const title = (p: Page) => p.locator("#mm-title");
const band = (p: Page) => p.locator("[data-maintenance-band]");
const dialog = (p: Page) => p.getByRole("dialog");
const field = (p: Page, f: string) => dialog(p).locator(`[data-field="${f}"]`);
const invalid = async (p: Page, f: string) => (await field(p, f).getAttribute("aria-invalid")) === "true";
const where = (p: Page) => p.evaluate(() => { const a = document.activeElement; return a ? `${a.tagName}${[...a.attributes].filter((x) => x.name.startsWith("data-")).map((x) => `[${x.name}${x.value ? `=${x.value}` : ""}]`).join("")}` : "none"; });
const fill = async (p: Page, en: string, fr: string, end: string, reason: string) => {
  await field(p, "messageEn").fill(en); await field(p, "messageFr").fill(fr); await field(p, "estimatedEnd").fill(end); await field(p, "reason").fill(reason);
};
try {
  // ---------------------------------------------------------------------------------------- B3 (part): a firm user mid-typing
  const cf = await ctxAs("xr-staff-session", tFirm), pf = await pageIn(cf);
  await pf.goto(`${BASE}/home`);
  await pf.locator("[data-help-button]").first().waitFor({ timeout: 60_000 });
  await pf.locator("[data-help-button]").first().click();
  await pf.locator("[data-raise-body]").fill(TYPED);
  // While off, the gate adds no live region of its own (other screens and their tests find "the" status region: ci on #4873's queue batch).
  ok("PF-113 B3 pass (ci on #4873's queue batch): while maintenance is off the gate adds no live region (no data-mm-said, no role=status of its own)",
    (await pf.locator("[data-mm-said]").count()) === 0, await pf.locator('[aria-live="polite"], [role="status"]').count());

  // ---------------------------------------------------------------------------------------- B1 the console turns it on
  const co = await ctxAs(SESSION_KEY, tOwner), po = await pageIn(co);
  await po.goto(`${BASE}/system/maintenance`);
  const shown = await title(po).waitFor({ timeout: 30_000 }).then(() => true, () => false);
  const offNow = await po.locator("[data-mm-now]").getAttribute("data-mm-now", { timeout: 10_000 }).catch(() => "");
  ok("PF-113 B1 pass: the holder's Maintenance page opens, says OFF, and has no band while off", shown && offNow === "off" && (await band(po).count()) === 0, { shown, offNow });
  ok("PF-113 B1 pass: the menu offers Maintenance to the holder (Platform group)", (await po.getByRole("navigation").getByRole("link", { name: "Maintenance" }).count()) >= 1);
  // fail first: no French message and an end in the past (422 per field)
  await po.locator("[data-mm-main]").click();
  await field(po, "messageEn").waitFor({ timeout: 10_000 });
  await fill(po, EN, "", localIn(-3_600_000), "Sample: database upgrade");
  await po.locator("[data-mm-submit]").click();
  await po.waitForFunction(() => document.querySelector('[data-field="messageFr"]')?.getAttribute("aria-invalid") === "true", null, { timeout: 10_000 }).catch(() => undefined);
  const frBad = await invalid(po, "messageFr"), endBad = await invalid(po, "estimatedEnd"), stillOff = (await stateNow()).state.on === false;
  const errText = (await dialog(po).innerText()).replace(/\s+/g, " ");
  const focusOnBad = await po.evaluate(() => document.activeElement?.getAttribute("aria-invalid") === "true");
  ok("PF-113 B1 fail (BR-3, BR-4): no French message and an end in the past: each field is marked with its words, the focus goes to the first, nothing is turned on",
    frBad && endBad && stillOff && focusOnBad && errText.length > 0, { frBad, endBad, stillOff, focusOnBad });
  await po.screenshot({ path: join(SHOTS, "part2-01-dialog-errors-1440.png") });
  // pass: both messages, an end 2 h ahead, a reason
  await fill(po, EN, FR, localIn(2 * 3_600_000), "Sample: database upgrade");
  const utcHint = await dialog(po).locator("[data-mm-end-utc]").innerText().catch(() => "");
  const preview = (await dialog(po).locator("[data-mm-preview]").innerText().catch(() => "")).replace(/\s+/g, " ");
  ok("PF-113 B1 pass: the dialog shows the end in UTC and a preview with both messages", utcHint.includes("UTC") && preview.includes(EN) && preview.includes(FR), { utcHint, preview: preview.slice(0, 200) });
  // BR-6 (Copilot on #4873): the first save meets a server error: one line with Retry, nothing changed; Retry sends it
  let posts = 0;
  await po.route(/\/api\/system\/maintenance$/, (r) => (r.request().method() === "POST" && posts++ === 0 ? r.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ title: "Server error", status: 500 }) }) : r.continue()));
  await po.locator("[data-mm-submit]").click();
  const retryShown = await dialog(po).locator("[data-mm-retry]").waitFor({ timeout: 10_000 }).then(() => true, () => false);
  const keptTyped = (await field(po, "messageFr").inputValue()) === FR && (await stateNow()).state.on === false;
  ok("PF-113 B1 fail (BR-6): a save that meets a server error says so in one line with Retry, keeps what was typed and changes nothing", retryShown && keptTyped, { retryShown, keptTyped });
  await po.screenshot({ path: join(SHOTS, "part2-01b-dialog-retry-1440.png") });
  await dialog(po).locator("[data-mm-retry]").click();
  await dialog(po).waitFor({ state: "detached", timeout: 15_000 }).catch(() => undefined);
  await po.unroute(/\/api\/system\/maintenance$/);
  ok("PF-113 B1 pass (BR-6): Retry sends the same words, and maintenance is on", posts === 2 && (await stateNow()).state.on === true, { posts });
  const done = await po.locator("[data-done]").innerText({ timeout: 10_000 }).catch(() => "");
  const st = await stateNow();
  const bandHere = await band(po).innerText({ timeout: 40_000 }).catch(() => "");
  ok("PF-113 B1 pass (SA-12-22): turned on: the API says on with both messages and the end; the page says so; the band shows here",
    st.state.on === true && st.state.messageEn === EN && st.state.messageFr === FR && !!st.state.estimatedEnd && done === CC.turnedOn && bandHere.includes(CC.bandOn) && bandHere.includes("estimated end"), { done, bandHere, on: st.state.on });
  await po.screenshot({ path: join(SHOTS, "part2-02-console-on-1440.png"), fullPage: true });
  const bands: Record<string, string> = {};
  for (const path of ["/system/firms", "/system/support"]) {
    await po.goto(`${BASE}${path}`);
    bands[path] = await band(po).innerText({ timeout: 30_000 }).catch(() => "");
  }
  ok("PF-113 B1 pass (SA-12-22): the band shows on every console page (Firms, Support), with the end", Object.values(bands).every((b) => b.includes(CC.bandOn) && b.includes("estimated end")), bands);
  await po.screenshot({ path: join(SHOTS, "part2-03-band-firms-1440.png") });
  // 409: change with the same words and end
  await po.goto(`${BASE}/system/maintenance`); await title(po).waitFor({ timeout: 30_000 });
  await po.locator("[data-mm-change]").click(); await field(po, "messageEn").waitFor({ timeout: 10_000 });
  await field(po, "reason").fill("Sample: nothing new");
  await po.locator("[data-mm-submit]").click();
  const same = await dialog(po).locator("[data-mm-error]").innerText({ timeout: 10_000 }).catch(() => "");
  ok("PF-113 B1 fail (409 SAME_STATE): a change that changes nothing says so in words and keeps the dialog", same === CC.same && (await dialog(po).count()) === 1, same);
  await dialog(po).getByRole("button", { name: "Cancel" }).click(); await dialog(po).waitFor({ state: "detached", timeout: 5_000 }).catch(() => undefined);
  // changed meanwhile (BR-5b)
  await po.locator("[data-mm-change]").click(); await field(po, "messageEn").waitFor({ timeout: 10_000 });
  const EN2 = "ExpatReady is down for a planned upgrade; back soon (Sample).";
  const other = await api(tOwner2, M, "POST", { on: true, messageEn: EN2, messageFr: FR, estimatedEnd: new Date(Date.now() + 2 * 3_600_000).toISOString(), reason: "Sample: the second owner's change" });
  await field(po, "messageEn").fill("My own words (Sample)."); await field(po, "reason").fill("Sample: mine");
  await po.locator("[data-mm-submit]").click();
  const meanwhile = await dialog(po).locator("[data-mm-error]").innerText({ timeout: 10_000 }).catch(() => "");
  const after = await stateNow();
  ok("PF-113 B1 fail (BR-5b): a change by someone else meanwhile says \"Changed by\" with their name, refills their words and sends nothing",
    other.status === 200 && meanwhile.startsWith("Changed by Second Owner (Sample)") && after.state.messageEn === EN2 && (await field(po, "messageEn").inputValue()) === EN2, { meanwhile, en: after.state.messageEn });
  await po.screenshot({ path: join(SHOTS, "part2-04-changed-meanwhile-1440.png") });
  await dialog(po).getByRole("button", { name: "Cancel" }).click(); await dialog(po).waitFor({ state: "detached", timeout: 5_000 }).catch(() => undefined);
  await po.locator("[data-mm-who]", { hasText: "Second Owner (Sample)" }).first().waitFor({ timeout: 10_000 }).catch(() => undefined);
  const who = await po.locator("[data-mm-who]").allInnerTexts();
  ok("PF-113 B1 pass (Lead 12 question 2): history names who changed it (names, never staff: ids)",
    who.length >= 2 && who.some((w) => w.includes("Owner (Sample)")) && who.some((w) => w.includes("Second Owner (Sample)")) && who.every((w) => !w.includes("staff:")), who);

  // ---------------------------------------------------------------------------------------- B2 Support only
  const cs = await ctxAs(SESSION_KEY, tSup), ps = await pageIn(cs);
  await ps.goto(`${BASE}/system/support`);
  const supBand = await band(ps).innerText({ timeout: 30_000 }).catch(() => "");
  ok("PF-113 B2 pass (SA-12-22): Support (no key) sees the band, with no link to the Maintenance page",
    supBand.includes(CC.bandOn) && (await band(ps).getByRole("link").count()) === 0, supBand);
  ok("PF-113 B2 fail: Support has no Maintenance in the menu", (await ps.getByRole("navigation").getByRole("link", { name: "Maintenance" }).count()) === 0);
  await ps.goto(`${BASE}/system/maintenance`);
  const refused = await ps.locator("[data-mm-refused]").innerText({ timeout: 30_000 }).catch(() => "");
  ok("PF-113 B2 fail: Support opening the address is refused in words, with no Turn on or Turn off", refused !== "" && (await ps.locator("[data-mm-main]").count()) === 0, refused);
  await cs.close();

  // ---------------------------------------------------------------------------------------- B3 the firm app
  await new Promise((r) => setTimeout(r, 6_000));   // the guard's cache (5 s, Sample)
  const cn = await ctxAs("xr-staff-session", tFirm), pn = await pageIn(cn);
  await pn.goto(`${BASE}/home`);
  const fp = pn.locator("[data-maintenance-page]");
  const firmShown = await fp.waitFor({ timeout: 30_000 }).then(() => true, () => false);
  const en = await pn.locator('[data-mm-message="en"]').innerText().catch(() => ""), fr = await pn.locator('[data-mm-message="fr"]').innerText().catch(() => "");
  const end = (await pn.locator("[data-mm-end]").innerText().catch(() => "")).replace(/\s+/g, " ");
  const headFocus = await where(pn);
  ok("PF-113 B3 pass (BR-8; SA-12-20): a firm user's next page shows both messages, English then French, and the estimated end in both languages; the focus is on its heading",
    firmShown && en === EN2 && fr === FR && end.includes(FC.en.end) && end.includes(FC.fr.end) && headFocus.startsWith("H1"), { firmShown, en, fr, end, headFocus });
  await pn.screenshot({ path: join(SHOTS, "part2-05-firm-page-1440.png") });
  // the mid-typing tab: Send meets the 503
  await pf.locator("[data-raise-send]").click();
  const typedShown = await pf.locator("[data-maintenance-page]").waitFor({ timeout: 15_000 }).then(() => true, () => false);
  const sent = Number(sql(`select count(*) from platform_support_message where body = '${TYPED}'`));
  ok("PF-113 B3 fail (BR-10): a Send that meets maintenance shows the page and stores nothing", typedShown && sent === 0, { typedShown, sent });
  const next = await pf.locator("[data-mm-next]").innerText().catch(() => "");
  // with the help panel still open underneath (review/break I1): the page has the focus, takes a click, keeps Tab inside
  await pf.waitForFunction(() => document.activeElement?.id === "mm-heading", null, { timeout: 5_000 }).catch(() => undefined);
  const headOnTyped = await where(pf);
  let probes = 0; pf.on("request", (r) => { if (new URL(r.url()).pathname === "/api/session") probes++; });
  const clickedOk = await pf.locator("[data-mm-check]").click({ timeout: 5_000 }).then(() => true, () => false);
  await pf.waitForTimeout(1_000);
  await pf.keyboard.press("Tab"); await pf.keyboard.press("Tab");
  const tabInside = await pf.evaluate(() => !!document.activeElement?.closest("[data-maintenance-page]"));
  const pageNotHidden = await pf.locator("[data-maintenance-page]").evaluate((el) => !el.closest("[aria-hidden=true], [inert]"));
  ok("PF-113 B3 fail (review and break I1): with a panel open underneath, the page has the focus on its heading, Check now answers a mouse click, Tab stays on the page, and nothing hides it from a screen reader",
    headOnTyped.startsWith("H1") && clickedOk && probes >= 1 && tabInside && pageNotHidden, { headOnTyped, clickedOk, probes, tabInside, pageNotHidden });
  // turn off (the end was 2 h ahead: Retry-After 3600, the page asks again within 30 s)
  const offAt = Date.now();
  const offR = await api(tOwner, M, "POST", { on: false, reason: "Sample: the upgrade is done" });
  const back = await pf.locator("[data-maintenance-page]").waitFor({ state: "detached", timeout: 40_000 }).then(() => Date.now() - offAt, () => -1);
  await pf.waitForTimeout(800);
  const kept = await pf.locator("[data-raise-body]").inputValue().catch(() => "");
  const toasts = await pf.locator("[data-toaster] > *").count();
  const focusBack = await where(pf), said = await pf.locator("[data-mm-said]").innerText().catch(() => "");
  ok("PF-113 B3 pass (BR-9, BR-10; concept §6): turned off with an end 2 h ahead, the firm page returns by itself within 35 s with no reload; the typed text is kept; no toast; the focus is back where it was (the message box or Send)",
    offR.status === 200 && back > 0 && back <= 35_000 && kept === TYPED && toasts === 0 && /data-raise-(send|body)/.test(focusBack) && /back/.test(said) && next.includes("next check at"), { back, kept, toasts, focusBack, said, next });
  await pf.locator("[data-raise-send]").click();
  await pf.locator("[data-raise-sent]").waitFor({ timeout: 30_000 }).catch(() => undefined);
  ok("PF-113 B3 pass (BR-10): pressing Send again after the return stores the message once",
    Number(sql(`select count(*) from platform_support_message where body = '${TYPED}'`)) === 1);
  const saidGone = await pf.locator("[data-mm-said]").waitFor({ state: "detached", timeout: 10_000 }).then(() => true, () => false);
  ok("PF-113 B3 pass (ci on #4873's queue batch): \"back\" is said once, then its live region leaves the page (within 7 s, Sample)", saidGone);
  // the tab whose first page met maintenance (its own reads all refused) comes back signed in, on its page
  const pnBack = await fp.waitFor({ state: "detached", timeout: 40_000 }).then(() => true, () => false);
  const signedIn = await pn.locator("[data-help-button]").first().waitFor({ timeout: 20_000 }).then(() => true, () => false);
  ok("PF-113 B3 pass (BR-10): a page opened during maintenance comes back by itself, still signed in (a 503 never ends the session)", pnBack && signedIn && pn.url().endsWith("/home"), { pnBack, signedIn, url: pn.url() });
  await cf.close();

  // ---------------------------------------------------------------------------------------- B4 keyboard, axe, widths, zoom
  await api(tOwner, M, "POST", { on: true, messageEn: EN, messageFr: FR, estimatedEnd: new Date(Date.now() + 2 * 3_600_000).toISOString(), reason: "Sample: keyboard and axe walk" });
  await po.goto(`${BASE}/system/maintenance`); await title(po).waitFor({ timeout: 30_000 }); await band(po).waitFor({ timeout: 30_000 });
  // keyboard only: Tab to Turn off, Enter opens the dialog with the focus inside, Escape closes it and the focus returns
  let reached = false;
  for (let i = 0; i < 60 && !reached; i++) { await po.keyboard.press("Tab"); reached = (await where(po)).includes("data-mm-main"); }
  await po.keyboard.press("Enter");
  await field(po, "messageEn").waitFor({ timeout: 10_000 }).catch(() => undefined);
  const inDialog = await po.evaluate(() => !!document.activeElement?.closest('[role="dialog"]'));
  const dialogAxe = await axe(po);
  await po.keyboard.press("Escape"); await dialog(po).waitFor({ state: "detached", timeout: 5_000 }).catch(() => undefined);
  await po.waitForTimeout(300);
  const returned = (await where(po)).includes("data-mm-main");
  ok("PF-113 B4 pass (keyboard only): Tab reaches Turn off, Enter opens the dialog with the focus inside, Escape closes it and the focus returns to Turn off", reached && inDialog && returned, { reached, inDialog, returned: await where(po) });
  const consoleAxe: Record<number, { axe: string[]; sideways: boolean }> = {};
  for (const w of [1440, 1024, 375]) {
    const c = await ctxAs(SESSION_KEY, tOwner, w, 800), p = await pageIn(c);
    await p.goto(`${BASE}/system/maintenance`); await title(p).waitFor({ timeout: 30_000 }); await band(p).waitFor({ timeout: 30_000 });
    await p.locator("[data-mm-history]").first().waitFor({ timeout: 10_000 }).catch(() => undefined);
    consoleAxe[w] = { axe: await axe(p), sideways: await sideways(p) };
    if (w === 375) await p.screenshot({ path: join(SHOTS, "part2-06-console-375.png"), fullPage: true });
    await c.close();
  }
  ok("PF-113 B4 pass: axe-core WCAG 2.2 A/AA finds nothing on the Maintenance page (1440, 1024, 375) or its open dialog; no sideways page scroll",
    dialogAxe.length === 0 && Object.values(consoleAxe).every((x) => x.axe.length === 0 && !x.sideways), { dialogAxe, consoleAxe });
  // the firm page: keyboard (Check now by Enter keeps the page while on), axe at three widths
  await pn.goto(`${BASE}/home`); await fp.waitFor({ timeout: 30_000 });
  await pn.waitForFunction(() => document.activeElement?.id === "mm-heading", null, { timeout: 10_000 }).catch(() => undefined);
  const before = await where(pn);
  await pn.keyboard.press("Tab");
  const onCheck = (await where(pn)).includes("data-mm-check");
  await pn.keyboard.press("Enter"); await pn.waitForTimeout(1_500);
  ok("PF-113 B4 pass (keyboard only): from the heading, one Tab reaches Check now; Enter checks and the page stays while it is on; nothing behind it takes the focus",
    onCheck && (await fp.count()) === 1 && (await pn.evaluate(() => !!document.activeElement?.closest("[data-maintenance-page]"))), { before, after: await where(pn) });
  const firmAxe: Record<number, { axe: string[]; sideways: boolean }> = {};
  for (const w of [1440, 1024, 375]) {
    const c = await ctxAs("xr-staff-session", tFirm, w, 800), p = await pageIn(c);
    await p.goto(`${BASE}/home`); await p.locator("[data-maintenance-page]").waitFor({ timeout: 30_000 });
    firmAxe[w] = { axe: await axe(p), sideways: await sideways(p) };
    if (w === 375) await p.screenshot({ path: join(SHOTS, "part2-07-firm-page-375.png") });
    await c.close();
  }
  ok("PF-113 B4 pass: axe-core WCAG 2.2 A/AA finds nothing on the firm's maintenance page (1440, 1024, 375); no sideways page scroll",
    Object.values(firmAxe).every((x) => x.axe.length === 0 && !x.sideways), firmAxe);
  // ---------------------------------------------------------------------------------------- B5 a plain 503 on a check (review and break I2)
  {
    const c5 = await ctxAs("xr-staff-session", tFirm), p5 = await pageIn(c5);
    await p5.goto(`${BASE}/home`); await p5.locator("[data-maintenance-page]").waitFor({ timeout: 30_000 });
    // the next automatic check meets a proxy's plain 503 (no maintenance body); every later call goes through
    let plain = 0, checks = 0;
    await p5.route(/\/api\/session$/, (r) => { checks++; return plain++ === 0 ? r.fulfill({ status: 503, contentType: "text/html", body: "<html><body>Service Unavailable</body></html>" }) : r.continue(); });
    for (let i = 0; i < 40 && plain === 0; i++) await p5.waitForTimeout(1_000);   // the automatic check comes within 30 s
    const gotPlain = plain > 0;
    await p5.waitForTimeout(500);
    const offAt5 = Date.now();
    await api(tOwner, M, "POST", { on: false, reason: "Sample: off after a proxy's 503" });
    const back5 = await p5.locator("[data-maintenance-page]").waitFor({ state: "detached", timeout: 40_000 }).then(() => Date.now() - offAt5, () => -1);
    ok("PF-113 B5 fail (BR-9; M2; review and break I2): an automatic check that meets a plain 503 keeps checking: turned off after it, the page leaves by itself within 35 s",
      gotPlain && back5 > 0 && back5 <= 35_000, { gotPlain, checks, back5 });
    await c5.close();
    // break round 2 (R2-I1): a check that never answers counts as no answer after 10 s (Sample), and the checks go on
    await api(tOwner, M, "POST", { on: true, messageEn: EN, messageFr: FR, reason: "Sample: on again for the hung check" });
    await new Promise((r) => setTimeout(r, 6_000));
    const c6 = await ctxAs("xr-staff-session", tFirm), p6 = await pageIn(c6);
    await p6.goto(`${BASE}/home`); await p6.locator("[data-maintenance-page]").waitFor({ timeout: 30_000 });
    let hung = 0;
    await p6.route(/\/api\/session$/, (r) => (hung++ === 0 ? new Promise<void>(() => undefined) : r.continue()));   // the first check never answers
    await p6.locator("[data-mm-check]").click();
    await p6.waitForTimeout(500);
    const offAt6 = Date.now();
    await api(tOwner, M, "POST", { on: false, reason: "Sample: off while a check hangs" });
    const back6 = await p6.locator("[data-maintenance-page]").waitFor({ state: "detached", timeout: 60_000 }).then(() => Date.now() - offAt6, () => -1);
    ok("PF-113 B5 fail (BR-9; break round 2 R2-I1): a check that never answers gives up after 10 s and the checks go on: turned off meanwhile, the page leaves by itself within 45 s",
      hung >= 2 && back6 > 0 && back6 <= 45_000, { hung, back6 });
    await c6.close();
    // break m1: one 480-character word (no spaces) in the English message; no sideways scroll at 200 % (checked below)
    await api(tOwner, M, "POST", { on: true, messageEn: `Sample${"x".repeat(474)}`, messageFr: FR, estimatedEnd: new Date(Date.now() + 2 * 3_600_000).toISOString(), reason: "Sample: on again for the zoom walk" });
    await new Promise((r) => setTimeout(r, 6_000));
  }
  // Copilot on #4873: Back or Forward to our console's address while the firm page shows lifts it there (popstate)
  {
    const c7 = await ctxAs("xr-staff-session", tFirm), p7 = await pageIn(c7);
    await p7.goto(`${BASE}/home`); await p7.locator("[data-maintenance-page]").waitFor({ timeout: 30_000 });
    await p7.evaluate(() => { history.pushState({}, "", "/system/maintenance"); history.back(); });
    await p7.waitForTimeout(300);
    const stillOnHome = await p7.locator("[data-maintenance-page]").count();
    await p7.evaluate(() => history.forward());
    const lifted = await p7.locator("[data-maintenance-page]").waitFor({ state: "detached", timeout: 5_000 }).then(() => true, () => false);
    ok("PF-113 B5 fail (Copilot on #4873): Forward to a console address lifts the firm page there (no stale cover over our console); Back on a firm address keeps it",
      stillOnHome === 1 && lifted && p7.url().endsWith("/system/maintenance"), { stillOnHome, lifted, url: p7.url() });
    await c7.close();
  }
  // 200 % zoom (concept §6): a 1440 × 900 window at 200 % is 720 × 450 CSS px
  const zc = await ctxAs(SESSION_KEY, tOwner, 720, 450), zp = await pageIn(zc);
  await zp.goto(`${BASE}/system/maintenance`); await title(zp).waitFor({ timeout: 30_000 });
  await zp.locator("[data-mm-change]").click(); await field(zp, "messageEn").waitFor({ timeout: 10_000 });
  const zConsole = await sideways(zp), zDialogFits = await dialog(zp).evaluate((d) => d.getBoundingClientRect().right <= window.innerWidth + 1);
  // keyboard only inside the dialog: Tab reaches its submit, which scrolls into view
  let toSubmit = false;
  for (let i = 0; i < 20 && !toSubmit; i++) { await zp.keyboard.press("Tab"); toSubmit = (await where(zp)).includes("data-mm-submit"); }
  const submitSeen = toSubmit && await zp.locator("[data-mm-submit]").evaluate((b) => { const r = b.getBoundingClientRect(); return r.top >= 0 && r.bottom <= window.innerHeight && r.right <= window.innerWidth; });
  await zp.screenshot({ path: join(SHOTS, "part2-08-dialog-200pct.png") });
  await zc.close();
  const zf = await ctxAs("xr-staff-session", tFirm, 720, 450), zfp = await pageIn(zf);
  await zfp.goto(`${BASE}/home`); await zfp.locator("[data-maintenance-page]").waitFor({ timeout: 30_000 });
  const zFirm = await sideways(zfp), checkVisible = await zfp.locator("[data-mm-check]").scrollIntoViewIfNeeded().then(() => zfp.locator("[data-mm-check]").isVisible());
  await zfp.screenshot({ path: join(SHOTS, "part2-09-firm-200pct.png") });
  await zf.close();
  ok("PF-113 B4 pass (concept §6): at 200 % zoom (720 × 450) the console page with the dialog open and the firm page (a 480-character word in its message, break m1) have no sideways scroll; the dialog fits; Tab reaches the dialog's submit, on screen; Check now can be reached",
    !zConsole && zDialogFits && submitSeen && !zFirm && checkVisible, { zConsole, zDialogFits, submitSeen, zFirm, checkVisible });
  ok("PF-113: no page error during the walk", errors.length === 0, errors.slice(0, 5));
} finally {
  await api(tOwner, M, "POST", { on: false, reason: "Sample: end of the walk" }).catch(() => undefined);
  await browser.close();
}
process.exit(summary() ? 1 : 0);
