// PF-118 part 3 (R1.118; SA-9-8, SA-9-17, SA-9-24, SA-9-26, SA-2-40; BACKLOG row PF-118 "Part 3"): our console's Analytics
// page walked in a browser on an isolated copy (its own database and port, never :4400), each step checked against the API
// and the tables underneath, a pass and a fail each:
//   B1  a holder of system/analytics:view (the Platform Owner, Sample: SA9-X4) sees Business with this month, last month
//       and "numbers as of", the numbers the snapshot holds (the trial share worked out on the page), read only from it;
//   B2  Usage is a plain table of firms per feature in the last 30 days, ranked (most first, then by name);
//   B3  the CSV downloads (text/csv, its file name naming the night) with counts only, and writes exactly one audit line
//       (who, when, which file: cross_tenant.access on the platform's trail, our staff's own word, the route, the scope and the file's name in detail.file);
//   B4  a staff member without the key (the Admin) gets 403 on the page's read and on the CSV, no audit line, no menu
//       link and the no-key words by URL; a firm's token is refused;
//   B5  the Demo badge shows on our firms list beside a firm marked Demo (SA-2-40), and on no other firm;
//   B6  keyboard only (Tab to the tabs, arrows switch, Tab to Download, Enter downloads); axe-core WCAG 2.2 A/AA 0 at 1024
//       and 1440 on both tabs; no sideways scroll.
// The snapshot rows are Sample (written to the table: the nightly job runs at 03:17 Toronto). US$0, no model call; live AI
// off. Run from prototype/:
//   zsh studio/tools/isolated.sh pf118b 4491 start AI_LIVE=off PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local && tsx studio/tests/check_pf118_business_browser.ts 4491 xr_studio_pf118b
// (the form run-suites.sh reads; it starts and stops the copy itself. By hand, stop it after: isolated.sh pf118b 4491 stop)
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium, type BrowserContext, type Page } from "playwright";
import { client, recorder } from "./runtime/api.ts";
import { SESSION_KEY } from "../web/src/modules/system/contract.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const [PORT, DBNAME] = [Number(process.argv[2] ?? 4491), process.argv[3] ?? "xr_studio_pf118b"];
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`, STUDIO = join(import.meta.dirname, "..");
const SHOTS = join(STUDIO, "var", "walks", "pf118-business-shots"); mkdirSync(SHOTS, { recursive: true });
const NOT_YOURS = "Your roles do not include the permission this page needs.";   // placeholders/sections.tsx
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => (rawSql(q) ?? "").split("\n")[0].trim();
type Ans = { status: number; body: any; type: string; disposition: string; text: string };   // eslint-disable-line @typescript-eslint/no-explicit-any -- API answers are read loosely, as in the other checks
const api = async (t: string | null, path: string, method = "GET", body?: unknown): Promise<Ans> => {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { "content-type": "application/json", ...(t ? { authorization: `Bearer ${t}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await r.text(); let j: unknown = null; try { j = JSON.parse(text); } catch { /* not JSON */ }
  return { status: r.status, body: j, type: r.headers.get("content-type") ?? "", disposition: r.headers.get("content-disposition") ?? "", text };
};
const stop = (why: string) => { console.error(`STOP  ${why}`); process.exit(2); };
const ourToken = async (email: string) => {
  const r = await api(null, "/system/session/local", "POST", { email, secondStep: true });
  return r.body?.token as string ?? stop(`our sign-in refused for ${email} (PLATFORM_SYSTEM_IDENTITY=local): ${JSON.stringify(r.body).slice(0, 300)}`);
};
const seedStaff = (email: string, name: string, role: string) => sql(`with s as (insert into plat_system_staff (id, email, display_name) values (gen_random_uuid(), '${email}', '${name}') on conflict (email) do update set display_name = excluded.display_name returning id)
  insert into plat_system_role_grant (id, staff_id, role_code) select gen_random_uuid(), id, '${role}' from s where not exists (select 1 from plat_system_role_grant g where g.staff_id = s.id) returning staff_id`);

// ------------------------------------------------------------------------------------------------ setup (Sample)
await api(null, "/session");   // waits for the copy's start-up
const OWNER = "owner.pf118b@expatready.example.com", ADMIN = "admin.pf118b@expatready.example.com";
seedStaff(OWNER, "Owner (Sample)", "platform-owner");
seedStaff(ADMIN, "Admin (Sample)", "platform-admin");
const ownerId = sql(`select id from plat_system_staff where email = '${OWNER}'`);
const tOwner = await ourToken(OWNER), tAdmin = await ourToken(ADMIN);
const A = "/system/analytics", X = "/system/analytics/export";
const auditLines = () => Number(sql(`select count(*) from audit_event where action = 'cross_tenant.access' and firm_id is null and detail->>'route' = '/api/system/analytics/export'`));

// Before any night: no numbers, nothing to download (the copy is fresh; the job runs at 03:17 Toronto).
const empty = Number(sql(`select count(*) from plat_system_analytics_snapshot`)) === 0;
if (empty) {
  const r0 = await api(tOwner, A), x0 = await api(tOwner, X);
  ok("PF-118 B0 fail: before the first night the read says no numbers (asOf null) and the CSV is refused 409 in words", r0.status === 200 && r0.body?.asOf === null && x0.status === 409 && /first nightly count/.test(x0.body?.detail ?? ""), { r0: r0.body, x0: x0.status });
}
// Two nights (Sample): yesterday (this month, to date) and the last night of the month before (Toronto days).
const THIS = sql(`select ((now() at time zone 'America/Toronto')::date - 1)::text`);
const LAST = sql(`select (date_trunc('month', '${THIS}'::date) - interval '1 day')::date::text`);
const newer = Number(sql(`select count(*) from plat_system_analytics_snapshot where day > '${THIS}'`));
if (newer) stop(`the snapshot already holds a night after ${THIS}: use a fresh copy`);
const NOW: Record<string, number> = { "firms.trial": 4, "firms.active": 11, "firms.payment_hold": 2, "firms.security_lock": 1, "firms.new": 3, "firms.cancelled": 1, "trials.ended": 5, "trials.converted": 2,
  "users.monthly_active": 87, "module.assessments_run": 40, "module.prospects_created": 22, "module.cases_opened": 9, "module.documents_uploaded": 130, "module.automatic_messages_sent": 61, "usage.forms": 3, "usage.portal": 7, "usage.billing": 7 };
const THEN: Record<string, number> = { "firms.trial": 6, "firms.active": 9, "firms.payment_hold": 0, "firms.security_lock": 0, "firms.new": 5, "firms.cancelled": 2, "trials.ended": 4, "trials.converted": 3,
  "users.monthly_active": 70, "module.assessments_run": 35, "module.prospects_created": 18, "module.cases_opened": 7, "module.documents_uploaded": 99, "module.automatic_messages_sent": 44, "usage.forms": 2 };
const put = (day: string, rows: Record<string, number>) => sql(`insert into plat_system_analytics_snapshot (day, metric, value, as_of) select '${day}'::date, m, v, (('${day}'::date + 1)::timestamp at time zone 'America/Toronto')
  from (values ${Object.entries(rows).map(([m, v]) => `('${m}', ${v})`).join(", ")}) x(m, v) on conflict do nothing returning 1`);
// Breaker M1/M2 first: an older night (two months back) is no "last month" while the month before has none.
const OLD = sql(`select (date_trunc('month', '${LAST}'::date) - interval '1 day')::date::text`);
put(OLD, THEN); put(THIS, NOW);
const early = await api(tOwner, A);
put(LAST, THEN);
const asOf = sql(`select to_char(as_of at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') from plat_system_analytics_snapshot where day = '${THIS}' limit 1`);

// Demo firm (SA-2-40): one Sample firm on the Internal ($0) plan, marked Demo through part 1's route.
const DEMO = sql(`select f.id from platform_firm f join platform_subscription s on s.firm_id = f.id where s.status <> 'ENDED' order by f.created_at limit 1`);
const INTERNAL = sql(`select id from platform_plan where code = 'internal'`);
sql(`update platform_subscription set plan_id = '${INTERNAL}' where firm_id = '${DEMO}' and status <> 'ENDED' returning 1`);
const marked = await api(tOwner, `/system/firms/${DEMO}/demo`, "POST", { reason: "Sample: our sales demo firm (PF-118 part 3 check)" });
if (marked.status >= 300 && !/already/i.test(JSON.stringify(marked.body))) stop(`marking ${DEMO} Demo: ${marked.status} ${JSON.stringify(marked.body).slice(0, 300)}`);

const browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
const errors: string[] = [];
const as = async (token: string, width = 1440, height = 900): Promise<BrowserContext> => {
  const c = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, reducedMotion: "reduce", locale: "en-GB", timezoneId: "UTC", acceptDownloads: true });
  await c.addInitScript(([k, x]) => sessionStorage.setItem(k, JSON.stringify({ token: x, expiresAt: Date.now() + 3_600_000 })), [SESSION_KEY, token] as const);
  return c;
};
const open = async (c: BrowserContext, path = A): Promise<Page> => { const p = await c.newPage(); p.on("pageerror", (e) => errors.push(String(e))); await p.goto(`${BASE}${path}`); return p; };
const axe = async (p: Page) => (await p.waitForTimeout(300), await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0]?.target}`);
const cells = (p: Page, m: string) => Promise.all([p.locator(`[data-biz-row="${m}"] [data-biz-this]`).innerText(), p.locator(`[data-biz-row="${m}"] [data-biz-last]`).innerText()]);

try {
  // ---------------------------------------------------------------------------------------------- B7 no last month (breaker M1, M2)
  ok("PF-118 B7 fail (breaker M1): with only a night two months back, the read gives no last month (never that older month)",
    early.status === 200 && early.body?.day === THIS && early.body?.lastMonth === null && early.body?.numbers?.every((n: { lastMonth: number | null }) => n.lastMonth === null), { lastMonth: early.body?.lastMonth });
  // ---------------------------------------------------------------------------------------------- B1 Business
  const r = await api(tOwner, A);
  const num = (m: string) => r.body?.numbers?.find((n: { metric: string }) => n.metric === m);
  ok("PF-118 B1 pass (SA-9-24): the read answers the newest night's numbers (this month), the month before's last night (last month) and its numbers as of time, from the snapshot only",
    r.status === 200 && r.body.day === THIS && r.body.asOf === asOf && r.body.lastMonth?.day === LAST && num("firms.active")?.thisMonth === 11 && num("firms.active")?.lastMonth === 9
    && r.body.numbers.length === 14 && !JSON.stringify(r.body).match(/usage\.|mrr|arr|revenue|amount|email/i), r.body);
  const c = await as(tOwner), p = await open(c);
  await p.locator("[data-biz-page] [data-biz-row]").first().waitFor({ timeout: 20_000 });
  const h1 = await p.getByRole("heading", { level: 1 }).innerText(), shownAsOf = await p.locator("[data-biz-as-of]").innerText(), when = await p.locator("[data-biz-as-of] time").getAttribute("datetime");
  const active = await cells(p, "firms.active"), mau = await cells(p, "users.monthly_active"), shareCells = await cells(p, "trials.share");
  const heads = await p.locator("[data-biz-group='Firms by status'] thead th").allInnerTexts();
  ok("PF-118 B1 pass (SA-9-1, -4, -5a, -7, -9, -24): a holder sees Business with this month, last month and \"Numbers as of\"; each number is the snapshot's; the share is converted ÷ ended (40 %, 75 %)",
    h1 === "Analytics" && /^Numbers as of .+ UTC$/.test(shownAsOf) && when === asOf && active[0] === "11" && active[1] === "9" && mau[0] === "87" && mau[1] === "70"
    && shareCells[0] === "40 %" && shareCells[1] === "75 %" && /This month/.test(heads[1] ?? "") && /Last month/.test(heads[2] ?? "")
    && (await p.locator("[data-biz-row]").count()) === 15, { h1, shownAsOf, when, active, mau, shareCells, heads });
  ok("PF-118 B1 fail (SA-9-24): fixed in code, no filters: no field, select or date on the page", (await p.locator("main input, main select, main textarea, main form").count()) === 0);
  await p.screenshot({ path: join(SHOTS, "b1-business-1440.png"), fullPage: true });
  // Breaker M2: with no last month every Last month cell says the same words, the share row included (the copy's own
  // early answer, served to the page).
  await p.route("**/api/system/analytics", (r) => r.fulfill({ json: early.body }));
  await p.reload(); await p.locator("[data-biz-row]").first().waitFor({ timeout: 15_000 });
  const lastCells = await p.locator("[data-biz-last]").allInnerTexts();
  ok("PF-118 B7 fail (breaker M2): with no last month every Last month cell, Share converted included, says \"No count for last month\"",
    lastCells.length === 15 && lastCells.every((t) => t === "No count for last month"), { lastCells });
  await p.unroute("**/api/system/analytics");

  // ---------------------------------------------------------------------------------------------- B2 Usage
  await p.locator('[data-biz-tab="usage"]').click();
  await p.locator("[data-biz-usage-row]").first().waitFor({ timeout: 10_000 });
  const order = await p.locator("[data-biz-usage-row]").evaluateAll((els) => els.map((e) => `${e.getAttribute("data-biz-usage-row")}:${e.querySelector("[data-biz-usage-firms]")?.textContent}`));
  ok("PF-118 B2 pass (SA-9-8): Usage is a plain table of firms per feature in the last 30 days, ranked (most first, ties by name); the address keeps the tab",
    order.join(",") === "billing:7,portal:7,forms:3" && /tab=usage/.test(p.url()) && r.body.usage.map((u: { feature: string }) => u.feature).join(",") === "billing,portal,forms", { order, url: p.url() });
  await p.screenshot({ path: join(SHOTS, "b2-usage-1440.png"), fullPage: true });

  // ---------------------------------------------------------------------------------------------- B3 the CSV, audited
  const n0 = auditLines();
  const x = await api(tOwner, X);
  const one = Number(sql(`select count(*) from audit_event where action = 'cross_tenant.access' and firm_id is null and detail->>'route' = '/api/system/analytics/export' and actor = 'ourstaff:${ownerId}' and actor_type = 'OUR_STAFF' and detail->>'file' = 'business-numbers-${THIS}.csv'`));
  ok("PF-118 B3 pass (SA-9-17): the CSV downloads as text/csv, named for its night, with the numbers and the Usage table as counts only",
    x.status === 200 && /^text\/csv/.test(x.type) && x.disposition.includes(`business-numbers-${THIS}.csv`) && x.text.includes("Business,Active firms,11,9") && x.text.includes("Business,Share of trials converted,40 %,75 %") && x.text.includes("Usage,Billing,7,")
    && !/@|mrr|revenue|\$/i.test(x.text), { status: x.status, type: x.type, disposition: x.disposition, text: x.text.slice(0, 300) });
  ok("PF-118 B3 pass (SA-9-17): exactly one audit line for the download (who: the Owner's own word; when; which file: detail.file names business-numbers-<night>.csv), on the platform's trail",
    auditLines() === n0 + 1 && one === 1, { before: n0, after: auditLines(), one });
  const n1 = auditLines();
  const [download] = await Promise.all([p.waitForEvent("download", { timeout: 15_000 }), p.locator("[data-biz-download]").click()]);
  const said = await p.locator('[data-biz-said="ok"]').innerText({ timeout: 10_000 }).catch(() => "");
  ok("PF-118 B3 pass: Download CSV in the browser saves the file, says so with the audit words, and writes one more line",
    download.suggestedFilename() === `business-numbers-${THIS}.csv` && said.includes(`business-numbers-${THIS}.csv`) && /audit trail/.test(said) && auditLines() === n1 + 1, { name: download.suggestedFilename(), said });

  // ---------------------------------------------------------------------------------------------- B4 without the key
  const n2 = auditLines();
  const ar = await api(tAdmin, A), ax = await api(tAdmin, X);
  ok("PF-118 B4 fail (SA-9-17, SA9-X4 Sample): the Admin, without system/analytics:view, gets 403 in words on the read and on the CSV, and no audit line is written",
    ar.status === 403 && ax.status === 403 && /does not let you see analytics\. Ask the Platform Owner/.test(ar.body?.detail ?? "") && !ax.text.includes("firms.active") && auditLines() === n2, { ar: ar.status, ax: ax.status, detail: ar.body?.detail });
  const ca = await as(tAdmin, 1024, 768), pa = await open(ca, "/system/firms");
  await pa.getByRole("navigation", { name: "Console" }).waitFor({ timeout: 20_000 });
  const link = await pa.getByRole("navigation", { name: "Console" }).getByRole("link", { name: "Analytics", exact: true }).count();
  await pa.goto(`${BASE}${A}`);
  const words = await pa.locator("[data-biz-refused], [data-not-yours]").first().innerText({ timeout: 15_000 }).catch(() => "");
  ok("PF-118 B4 fail: the Admin has no Analytics link and, by address, gets the no-key words and no number", link === 0 && words === NOT_YOURS && (await pa.locator("[data-biz-row]").count()) === 0, { link, words });
  await ca.close();
  const firm = (await api(null, "/platform/session/local", "POST", { firmKey: "sample-firm", actorId: "user-R", secondStep: true })).body?.token as string;
  const fr = await api(firm, A);
  ok("PF-118 B4 fail: a firm's token is refused (401/403) and sees no number", !!firm && [401, 403].includes(fr.status) && !fr.text.includes("firms.active"), { status: fr.status });

  // ---------------------------------------------------------------------------------------------- B5 the Demo badge
  const pf = await open(c, `/system/firms?q=${encodeURIComponent(sql(`select operating_name from platform_firm where id = '${DEMO}'`))}`);
  await pf.locator(`[data-firm-row="${DEMO}"]`).waitFor({ timeout: 20_000 });
  const badge = await pf.locator(`[data-firm-row="${DEMO}"] [data-firm-demo]`).innerText().catch(() => "");
  await pf.goto(`${BASE}/system/firms`); await pf.locator("[data-firm-row]").first().waitFor({ timeout: 20_000 });
  const others = await pf.locator(`[data-firm-row]:not([data-firm-row="${DEMO}"]) [data-firm-demo]`).count();
  ok("PF-118 B5 pass (SA-2-40): the firm marked Demo shows a Demo badge on our firms list; no other firm does", badge === "Demo" && others === 0, { badge, others });
  await pf.close();

  // ---------------------------------------------------------------------------------------------- B6 keyboard, axe, widths
  await p.goto(`${BASE}${A}`); await p.locator("[data-biz-row]").first().waitFor({ timeout: 15_000 });
  let onTab = false;
  for (let i = 0; i < 40 && !onTab; i++) { await p.keyboard.press("Tab"); onTab = await p.evaluate(() => document.activeElement?.getAttribute("data-biz-tab") === "business"); }
  await p.keyboard.press("ArrowRight");
  const usageOn = await p.locator('[data-biz-tab="usage"][aria-selected="true"]').count() === 1 && await p.evaluate(() => document.activeElement?.getAttribute("data-biz-tab") === "usage");
  await p.keyboard.press("ArrowLeft");
  let onDl = false;
  for (let i = 0; i < 40 && !onDl; i++) { await p.keyboard.press("Shift+Tab"); onDl = await p.evaluate(() => document.activeElement?.hasAttribute("data-biz-download") ?? false); }
  const n3 = auditLines();
  const kd = onDl ? await Promise.all([p.waitForEvent("download", { timeout: 15_000 }), p.keyboard.press("Enter")]).then(([d]) => d.suggestedFilename(), () => "") : "";
  ok("PF-118 B6 pass: keyboard only: Tab reaches the tabs, the arrows switch Business and Usage, Download CSV is reached and Enter downloads (one audit line)",
    onTab && usageOn && onDl && kd === `business-numbers-${THIS}.csv` && auditLines() === n3 + 1, { onTab, usageOn, onDl, kd });
  for (const [w, h] of [[1024, 768], [1440, 900]] as const) {
    await p.setViewportSize({ width: w, height: h });
    for (const tab of ["business", "usage"] as const) {
      await p.goto(`${BASE}${A}${tab === "usage" ? "?tab=usage" : ""}`); await p.locator(tab === "usage" ? "[data-biz-usage-row]" : "[data-biz-row]").first().waitFor({ timeout: 15_000 });
      const v = await axe(p), wide = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      await p.screenshot({ path: join(SHOTS, `b6-${tab}-${w}.png`), fullPage: true });
      ok(`PF-118 B6 pass: ${tab} at ${w} px: axe-core WCAG 2.2 A/AA clean, no sideways scroll`, v.length === 0 && wide <= 1, { v, wide });
    }
  }
  ok("PF-118 no page errors in the browser", errors.length === 0, errors.slice(0, 3));
  await c.close();
} finally {
  await browser.close();
}
process.exit(summary() ? 1 : 0);
