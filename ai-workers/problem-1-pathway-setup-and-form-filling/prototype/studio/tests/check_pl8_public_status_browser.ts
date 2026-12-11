// PL-8 part 1 (CR-352; BACKLOG row PL-8 "Done when"): the public /status page walked signed out in a browser on an
// isolated copy (its own database and port, never :4400), each step checked against the API underneath, a pass and a fail
// each:
//   P1 signed out, /status answers 200 and lists the 5 parts (App, Client links, Email, File uploads, IRCC form fill), each
//      in words, matching GET /api/health/status; fail: the read refuses every other verb (404, nothing changes);
//   P2 maintenance: the Platform Owner turns it on (POST /api/system/maintenance); the open page shows "Under maintenance"
//      with the English and French messages within 2 min, no reload; while on, the read still answers 200 (the guard's
//      open path) and a firm route answers 503; turned off, the banner goes within 2 min;
//   P3 a failing health check shows that part Not working (fake: the answer is replaced in the browser) and the summary
//      counts it; fail: the read itself failing says the status could not be read, never a blank page;
//   (breaker fixes: B1 Back from a covered page to /status lifts the cover; B2 parts read Under maintenance while on;
//    B4 an empty or partial answer and B5 a read that never answers say the status could not be read)
//   P4 the footer and the public Trust page link to /status, and each link lands there;
//   P5 axe-core WCAG 2.2 A/AA 0 at 1440, 1024 and 375, with and without the banner; no sideways scroll at 375;
//   P6 no firm data: the API's answer and the page's text hold no firm's key or name, no email address and no id
//      (a scan of both against the copy's own firms).
// Sample staff and words only; US$0, no model call; live AI off. Screenshots (deviceScaleFactor 1) in
// product/screens/PL-8/screenshots/. Run from prototype/:
//   zsh studio/tools/isolated.sh pl8s 4708 start AI_LIVE=off PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local && tsx studio/tests/check_pl8_public_status_browser.ts 4708 xr_studio_pl8s
// (the form run-suites.sh reads; it starts and stops the copy itself. By hand, stop it after: isolated.sh pl8s 4708 stop)
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium, type Browser, type Page } from "playwright";
import { client, recorder } from "./runtime/api.ts";
import { PART_LABEL, STATE_WORDS, STATUS_COPY as C } from "../web/src/modules/platform/status/contract.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const [PORT, DBNAME] = [Number(process.argv[2] ?? 4708), process.argv[3] ?? "xr_studio_pl8s"];
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`, STUDIO = join(import.meta.dirname, "..");
const SHOTS = join(STUDIO, "..", "..", "product", "screens", "PL-8", "screenshots"); mkdirSync(SHOTS, { recursive: true });
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => (rawSql(q) ?? "").trim();
type Ans = { status: number; body: any; text: string };   // eslint-disable-line @typescript-eslint/no-explicit-any -- API answers are read loosely, as in the other checks
const api = async (t: string | null, path: string, method = "GET", body?: unknown): Promise<Ans> => {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { "content-type": "application/json", ...(t ? { authorization: `Bearer ${t}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await r.text(); let j: unknown = null; try { j = JSON.parse(text); } catch { /* not JSON */ }
  return { status: r.status, body: j, text };
};
const stop = (why: string) => { console.error(`STOP  ${why}`); process.exit(2); };
const EN = "Planned work on ExpatReady (Sample).", FR = "Travaux planifiés sur ExpatReady (Sample).";
const IDS = ["app", "client-links", "email", "files", "form-fill"];

// ------------------------------------------------------------------------------------------------ setup (Sample)
await api(null, "/session");   // waits for the copy's start-up
sql(`with s as (insert into plat_system_staff (id, email, display_name) values (gen_random_uuid(), 'owner.pl8@expatready.example.com', 'Owner (Sample)') on conflict (email) do update set display_name = excluded.display_name returning id)
  insert into plat_system_role_grant (id, staff_id, role_code) select gen_random_uuid(), id, 'platform-owner' from s where not exists (select 1 from plat_system_role_grant g where g.staff_id = s.id) returning staff_id`);
const owner = await api(null, "/system/session/local", "POST", { email: "owner.pl8@expatready.example.com", secondStep: true });
const tOwner = (owner.body?.token as string | undefined) ?? stop(`our sign-in refused (PLATFORM_SYSTEM_IDENTITY=local): ${owner.text.slice(0, 300)}`);
const firms = sql(`select key || '|' || operating_name || '|' || coalesce(legal_name, '') || '|' || contact_email from platform_firm`).split("\n").flatMap((l) => l.split("|")).map((s) => s.trim()).filter((s) => s.length >= 4);
if (!firms.length) stop("no firm on the copy to scan for");

const browser: Browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
const errors: string[] = [];
const page = async (w = 1440, h = 900) => { const c = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 }); const p = await c.newPage(); p.on("pageerror", (e) => errors.push(e.message)); return p; };
const axe = async (p: Page) => (await p.waitForTimeout(300), await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0]?.target}`);
const parts = (p: Page) => p.locator("[data-status-part]").evaluateAll((els) => els.map((e) => ({ id: e.getAttribute("data-status-part"), state: e.getAttribute("data-status-state"), words: e.querySelector("[data-status-words]")?.textContent, label: e.querySelector("h2")?.textContent })));
const until = async (f: () => Promise<boolean>, ms: number) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await f()) return Date.now() - t0; await new Promise((r) => setTimeout(r, 2_000)); } return -1; };

try {
  // P1
  const p = await page();
  const res = await p.goto(`${BASE}/status`); await p.locator("[data-status-part]").first().waitFor({ timeout: 30_000 });
  const a = await api(null, "/health/status"), shown = await parts(p);
  ok("PL-8 P1 pass: signed out, /status answers 200 and lists the 5 parts in words, matching GET /api/health/status (200, no sign-in)",
    res?.status() === 200 && a.status === 200 && shown.length === 5 && shown.map((s) => s.id).join() === IDS.join()
    && shown.every((s, i) => s.label === PART_LABEL[s.id as keyof typeof PART_LABEL] && s.words === STATE_WORDS[s.state as keyof typeof STATE_WORDS] && s.state === a.body?.parts?.[i]?.state), { status: res?.status(), api: a.body, shown });
  const verbs = await Promise.all(["POST", "PUT", "PATCH", "DELETE"].map((m) => api(null, "/health/status", m, {}).then((r) => r.status)));
  ok("PL-8 P1 fail: POST, PUT, PATCH and DELETE on the read answer 404 (it is read-only)", verbs.every((s) => s === 404), verbs);
  ok("PL-8 P1: no banner while maintenance is off", (await p.locator("[data-status-maintenance]").count()) === 0);
  await p.screenshot({ path: join(SHOTS, "01-status-1440.png"), fullPage: true });
  const ax1 = [...await axe(p)];
  for (const [w, h] of [[1024, 768], [375, 812]] as const) { const q = await page(w, h); await q.goto(`${BASE}/status`); await q.locator("[data-status-part]").first().waitFor({ timeout: 30_000 }); ax1.push(...(await axe(q)).map((v) => `${w}: ${v}`));
    if (w === 375) { ok("PL-8 P5: no sideways scroll at 375 px", await q.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)); await q.screenshot({ path: join(SHOTS, "02-status-375.png"), fullPage: true }); } await q.context().close(); }
  ok("PL-8 P5 pass: axe-core WCAG 2.2 A/AA, 0 violations at 1440, 1024 and 375 (maintenance off)", ax1.length === 0, ax1);

  // P2: on, seen by the open page within 2 min, no reload
  const on = await api(tOwner, "/system/maintenance", "POST", { on: true, messageEn: EN, messageFr: FR, estimatedEnd: new Date(Date.now() + 2 * 3600_000).toISOString(), reason: "Sample: PL-8 status walk" });
  if (on.status !== 200) stop(`maintenance on refused: ${on.status} ${on.text.slice(0, 300)}`);
  const seenIn = await until(async () => (await p.locator("[data-status-maintenance]").count()) === 1, 120_000);
  const en = await p.locator('[data-status-message="en"]').textContent().catch(() => null), fr = await p.locator('[data-status-message="fr"]').textContent().catch(() => null);
  const head = await p.locator("[data-status-maintenance]").evaluate((e) => e.closest('[role="status"]')?.textContent ?? "").catch(() => "");
  const during = await api(null, "/health/status"), firmRoute = await api(null, "/platform/me");
  ok(`PL-8 P2 pass: turned on by the Platform Owner, the open page shows "${C.maintenance}" with the English and French messages within 2 min, no reload (${Math.round(seenIn / 1000)} s); the read still answers 200 with both`,
    seenIn >= 0 && seenIn <= 120_000 && head.includes(C.maintenance) && en === EN && fr === FR && during.status === 200 && during.body?.maintenance?.messageFr === FR, { seenIn, head, en, fr, during: during.body?.maintenance });
  const mParts = await parts(p), mSum = await p.locator("[data-status-summary]").textContent();
  ok("PL-8 P2 fail (breaker B2): while on, App, Client links, File uploads and IRCC form fill read Under maintenance (never Working) and the summary says so",
    ["app", "client-links", "files", "form-fill"].every((id) => mParts.find((x) => x.id === id)?.words === STATE_WORDS.MAINTENANCE) && mSum === C.inMaintenance, { mParts, mSum });
  // Breaker B1: from /status to a covered page and Back: the cover must lift on /status.
  await p.locator('[data-footer-link="/pricing"]').click(); await p.locator("[data-maintenance-page]").waitFor({ timeout: 30_000 });
  await p.goBack(); await p.locator("[data-public-status]").waitFor({ timeout: 30_000 });
  const coverAfterBack = await p.locator("[data-maintenance-page]").waitFor({ state: "detached", timeout: 5_000 }).then(() => 0, () => 1);
  ok("PL-8 P2 fail (breaker B1): with maintenance on, Pricing (covered) then Back to /status lifts the maintenance cover", coverAfterBack === 0 && new URL(p.url()).pathname === "/status", { coverAfterBack, url: p.url() });
  ok("PL-8 P2 fail: while on, a firm route answers 503 MAINTENANCE_MODE (the guard is on) and the status page is not covered by the maintenance page",
    firmRoute.status === 503 && firmRoute.body?.code === "MAINTENANCE_MODE" && (await p.locator("[data-maintenance-page]").count()) === 0, { firm: firmRoute.status });
  await p.screenshot({ path: join(SHOTS, "03-status-maintenance-1440.png"), fullPage: true });
  const ax2 = [...await axe(p)];
  const q375 = await page(375, 812); await q375.goto(`${BASE}/status`); await q375.locator("[data-status-maintenance]").waitFor({ timeout: 30_000 }); ax2.push(...(await axe(q375)).map((v) => `375: ${v}`));
  ok("PL-8 P5 pass: no sideways scroll at 375 px with the banner", await q375.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  await q375.screenshot({ path: join(SHOTS, "04-status-maintenance-375.png"), fullPage: true }); await q375.context().close();
  ok("PL-8 P5 pass: axe-core WCAG 2.2 A/AA, 0 violations with the banner at 1440 and 375", ax2.length === 0, ax2);
  const off = await api(tOwner, "/system/maintenance", "POST", { on: false, reason: "Sample: PL-8 status walk done" });
  const goneIn = off.status === 200 ? await until(async () => (await p.locator("[data-status-maintenance]").count()) === 0, 120_000) : -1;
  ok(`PL-8 P2 fail: turned off, the banner goes within 2 min, no reload (${Math.round(goneIn / 1000)} s)`, goneIn >= 0 && goneIn <= 120_000, { off: off.status, goneIn });
  await p.context().close();

  // P3: a failing health check (fake) and a failed read
  const f = await page();
  const real = (await api(null, "/health/status")).body;
  await f.route("**/api/health/status", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ...real, parts: real.parts.map((x: { id: string }) => ({ ...x, state: x.id === "email" ? "NOT_WORKING" : "WORKING" })) }) }));
  await f.goto(`${BASE}/status`); await f.locator('[data-status-part="email"]').waitFor({ timeout: 30_000 });
  const fs = await parts(f), sum = await f.locator("[data-status-summary]").textContent();
  ok("PL-8 P3 fail (fake): a failing email check shows Email Not working, the others Working, and the summary says 1 part is not working",
    fs.find((x) => x.id === "email")?.words === STATE_WORDS.NOT_WORKING && fs.filter((x) => x.id !== "email").every((x) => x.words === STATE_WORDS.WORKING) && sum === C.someNot(1), { fs, sum });
  const asof = (await f.locator("[data-status-asof]").textContent()) ?? "";
  ok("PL-8 P3 (review Nit 2): the checked time ends with one full stop, never two", /^Checked at .+\.$/.test(asof) && !/\.\.$/.test(asof), asof);
  await f.screenshot({ path: join(SHOTS, "05-status-not-working-1440.png"), fullPage: true });
  const ax3 = await axe(f);
  ok("PL-8 P5 pass: axe-core 0 violations with a part Not working", ax3.length === 0, ax3);
  await f.unroute("**/api/health/status");
  await f.route("**/api/health/status", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ...real, parts: real.parts.map((x: { id: string }) => ({ ...x, state: x.id === "files" ? "CHECKING" : "WORKING" })) }) }));
  await f.goto(`${BASE}/status`); await f.locator('[data-status-part="files"][data-status-state="CHECKING"]').waitFor({ timeout: 30_000 });
  const checkingSum = await f.locator("[data-status-summary]").textContent();
  ok("PL-8 P3 (review Nit 3): with one part Not checked yet and none Not working, the summary says some parts are not checked yet (never empty)", checkingSum === C.checking, checkingSum);
  await f.unroute("**/api/health/status"); await f.route("**/api/health/status", (r) => r.fulfill({ status: 502, body: "Bad gateway" }));
  await f.goto(`${BASE}/status`); const unread = await f.locator("[data-status-unreadable]").waitFor({ timeout: 30_000 }).then(() => true, () => false);
  ok("PL-8 P3 fail: when the read itself fails (502), the page says the status could not be read, never a blank page", unread && (await f.locator("h1").textContent()) === C.title);
  await f.unroute("**/api/health/status"); await f.route("**/api/health/status", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ asOf: "nonsense", maintenance: { on: false }, parts: [] }) }));
  await f.goto(`${BASE}/status`); const junk = await f.locator("[data-status-unreadable]").waitFor({ timeout: 30_000 }).then(() => true, () => false);
  ok("PL-8 P3 fail (breaker B4): an answer with no parts and an unreadable date says the status could not be read, never 'Every part is working.'",
    junk && (await f.locator("[data-status-summary]").count()) === 0 && !((await f.locator("body").innerText()).includes("Invalid Date")), { junk });
  await f.unroute("**/api/health/status"); await f.route("**/api/health/status", () => undefined);   // never answers
  const t0 = Date.now(); await f.goto(`${BASE}/status`); const hung = await f.locator("[data-status-unreadable]").waitFor({ timeout: 30_000 }).then(() => Date.now() - t0, () => -1);
  ok("PL-8 P3 fail (breaker B5): a read that never answers says the status could not be read within 20 s (never 'Reading…' forever)", hung >= 0 && hung <= 20_000, { hung });
  await f.context().close();

  // P4: footer and Trust link to it, and each lands
  const l = await page();
  await l.goto(`${BASE}/status`); await l.locator("[data-public-footer]").waitFor({ timeout: 30_000 });
  const fromStatus = await l.locator("[data-public-footer] a").evaluateAll((els) => els.map((e) => new URL((e as HTMLAnchorElement).href).pathname));
  await l.goto(`${BASE}/pricing`); await l.locator('[data-footer-link="/status"]').click(); await l.locator("[data-public-status]").waitFor({ timeout: 30_000 });
  const landedFooter = new URL(l.url()).pathname;
  await l.goto(`${BASE}/trust`); await l.locator("[data-trust-status-link]").click(); await l.locator("[data-public-status]").waitFor({ timeout: 30_000 });
  const landedTrust = new URL(l.url()).pathname;
  ok("PL-8 P4 pass: the footer (on Pricing and on Status) and the public Trust page link to /status, and each link lands there",
    fromStatus.includes("/status") && landedFooter === "/status" && landedTrust === "/status", { fromStatus, landedFooter, landedTrust });
  await l.context().close();

  // P6: no firm data in the answer or the page
  const s = await page(); await s.goto(`${BASE}/status`); await s.locator("[data-status-part]").first().waitFor({ timeout: 30_000 });
  const text = `${(await api(null, "/health/status")).text}\n${await s.locator("body").innerText()}`;
  const found = firms.filter((x) => text.toLowerCase().includes(x.toLowerCase()));
  const shapes = [/[\w.+-]+@[\w-]+\.[\w.]+/, /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i].filter((r) => r.test(text)).map(String);
  ok(`PL-8 P6 fail (scan): the API's answer and the page hold none of the copy's firm keys, names and contact emails (${firms.length} strings), no email address and no id`, found.length === 0 && shapes.length === 0, { found, shapes });
  await s.context().close();
  ok("PL-8: no page error during the walk", errors.length === 0, errors.slice(0, 5));
} finally {
  await api(tOwner, "/system/maintenance", "POST", { on: false, reason: "Sample: end of the PL-8 walk" }).catch(() => undefined);
  await browser.close();
}
process.exit(summary() ? 1 : 0);
