// SA1-COUNTRY (R1.84, R1.19; SA-1-6): our console's Country settings page walked in a browser on an isolated copy (its own
// database and port, never :4400), each step checked against the API and the database underneath, a pass and a fail each:
//   B1  one country → its settings, not a list (code, currency, time zone, languages, status), and the menu's "Country";
//   B2  Draft with no published pack release: the Owner's Activate, confirmed, shows the server's reason; still Draft;
//   B3  keyboard only: with a published release the Owner tabs to Activate, Enter, tabs to the dialog's Activate, Enter →
//       "Canada is active", the page reads Active, the database says ACTIVE by our staff member;
//   B4  Support (view only): the settings and "Only the Platform Owner can activate a country", no Activate button;
//   B3  again with zero-delay timers 40 ms late and the read after activating 300 ms late (the R1.84 race): the focus still ends on the heading, not the body;
//   A   axe-core WCAG 2.2 A/AA: 0 on the page (1440 and 1024), the dialog, and Support's page.
// Sample staff only; US$0, no model call; live AI off. Canada is set back to Draft by the test (the row's own words) and a
// released pack version (Sample) is added for B3, as check_sa1_country.ts does. Screenshots (deviceScaleFactor 1) in
// product/screens/SA1-COUNTRY/screenshots/.
// Run from prototype/:
//   zsh studio/tools/isolated.sh sa1b 4434 start AI_LIVE=off PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local && tsx studio/tests/check_sa1_country_browser.ts 4434 xr_studio_sa1b
// (the form run-suites.sh reads; it starts and stops the copy itself. By hand, stop it after: isolated.sh sa1b 4434 stop)
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium, type Browser, type BrowserContext, type Page } from "playwright";
import { client, recorder } from "./runtime/api.ts";
import { SESSION_KEY } from "../web/src/modules/system/contract.ts";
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
const ourToken = async (email: string) => {
  const r = await api(null, "/system/session/local", "POST", { email, secondStep: true });
  return r.body?.token as string ?? stop(`our sign-in refused for ${email} (PLATFORM_SYSTEM_IDENTITY=local): ${JSON.stringify(r.body).slice(0, 300)}`);
};
const seedStaff = (email: string, name: string, role: string) => sql(`with s as (insert into plat_system_staff (id, email, display_name) values (gen_random_uuid(), '${email}', '${name}') on conflict (email) do update set display_name = excluded.display_name returning id)
  insert into plat_system_role_grant (id, staff_id, role_code) select gen_random_uuid(), id, '${role}' from s where not exists (select 1 from plat_system_role_grant g where g.staff_id = s.id) returning staff_id`);
const ca = () => sql("select status || '|' || coalesce(activated_by, '-') from plat_country where code = 'CA'");

// ------------------------------------------------------------------------------------------------ setup (Sample)
await api(null, "/session");   // waits for the copy's start-up
seedStaff("owner.sa1b@expatready.example.com", "Owner (Sample)", "platform-owner");
seedStaff("support.sa1b@expatready.example.com", "Support only (Sample)", "platform-support");
const tOwner = await ourToken("owner.sa1b@expatready.example.com"), tSup = await ourToken("support.sa1b@expatready.example.com");
sql("update plat_country set status = 'DRAFT', activated_at = null, activated_by = null where code = 'CA' returning code");
if (sql("select count(*) from pack_version where released_at <= now()") !== "0") stop("this copy already has a published pack release (B2 needs none): use a fresh copy");

const browser: Browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
const errors: string[] = [];
const ctxAs = async (token: string, width = 1440, height = 900, lateTimers = false): Promise<BrowserContext> => {
  const c = await browser.newContext({ viewport: { width, height }, colorScheme: "light", reducedMotion: "reduce", deviceScaleFactor: 1, timezoneId: "UTC", locale: "en-GB" });
  await c.addInitScript(([k, x]) => sessionStorage.setItem(k, JSON.stringify({ token: x, expiresAt: Date.now() + 3_600_000 })), [SESSION_KEY, token] as const);
  // R1.84 race: zero-delay timers run 40 ms late, so the dialog's focus return (a setTimeout 0 after it unmounts) comes
  // after the next frame, the order a busy CI runner gave (focus left on the body, merge batch #6482 part 3).
  if (lateTimers) await c.addInitScript(() => { const st = window.setTimeout.bind(window); window.setTimeout = ((f: TimerHandler, d?: number, ...a: unknown[]) => st(f, d || 40, ...a)) as typeof window.setTimeout; });
  return c;
};
const pageIn = async (c: BrowserContext) => { const p = await c.newPage(); p.on("pageerror", (e) => errors.push(String(e))); return p; };
const axe = async (p: Page) => (await p.waitForTimeout(300), await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0]?.target}`);
const open = async (p: Page) => { await p.goto(`${BASE}/system/countries`); await p.locator("[data-countries-page]").waitFor({ timeout: 30_000 }); };
const text = (p: Page, sel: string) => p.locator(sel).first().textContent({ timeout: 10_000 }).then((t) => (t ?? "").trim(), () => "");
// Where the focus settles: waits up to 5 s for the element with this id, then names what holds the focus (id, else tag).
const focusOn = async (p: Page, id: string) => {
  await p.waitForFunction((x) => document.activeElement?.id === x, id, { timeout: 5_000 }).then(() => true, () => false);
  return p.evaluate(() => document.activeElement?.id || document.activeElement?.tagName || "");
};
const tabTo = async (p: Page, sel: string) => { for (let i = 0; i < 80; i++) { await p.keyboard.press("Tab"); if (await p.evaluate((s) => document.activeElement?.matches(s) ?? false, sel)) return true; } return false; };

try {
  // ------------------------------------------------------------------------------------------------ B1 one country
  const co = await ctxAs(tOwner), po = await pageIn(co);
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

  // ------------------------------------------------------------------------------------------------ B3 keyboard only, with a release
  const ws = sql("select id from workspace where key = 'demo'") || sql("select id from workspace order by key limit 1");
  sql(`insert into pack_version (id, workspace_id, version, author_ids, approver_id, summary) select gen_random_uuid(), '${ws}', coalesce(max(version), 0) + 1, array['user-A'], 'user-B', '{"rows": 1, "via": "SA1-COUNTRY browser check (Sample)"}' from pack_version where workspace_id = '${ws}' returning id`);
  await open(po);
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
  const cs = await ctxAs(tSup), ps = await pageIn(cs);
  await open(ps);
  const ro = await text(ps, "[data-country-read-only]"), btn = await ps.locator("[data-country-activate]").count();
  ok("SA1 B4 pass: Support sees Canada's settings and that only the Platform Owner can activate", ro === C.readOnly && (await text(ps, "[data-country-code]")) === "CA", { ro });
  const direct = await api(tSup, "/system/countries/CA/activate", "POST", {});
  ok("SA1 B4 fail: Support has no Activate button, and the direct call is 403; Canada stays Draft", btn === 0 && direct.status === 403 && ca() === "DRAFT|-", { btn, direct: direct.status, ca: ca() });
  const axS = await axe(ps);
  await ps.screenshot({ path: join(SHOTS, "04-support-1440.png"), fullPage: true });
  ok("SA1 A pass: axe-core finds nothing on Support's page", axS.length === 0, axS);
  await cs.close();

  // ------------------------------------------------------------------------------------------------ B3 again, the focus race
  const cl = await ctxAs(tOwner, 1440, 900, true), pl = await pageIn(cl);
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
  sql("update plat_country set status = 'ACTIVE', activated_at = now(), activated_by = 'seed:sa1_country' where code = 'CA' returning code");   // as the migration left it

  ok("SA1 no page errors in the browser", errors.length === 0, errors.slice(0, 3));
} finally {
  await browser.close();
}
process.exit(summary() ? 1 : 0);
