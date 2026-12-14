// J-118 (map row 118, R1.118: platform analytics, one Business page and a Usage table, audited CSV), the walk by screens
// written with PF-118 part 3 (Lead 32, 6 Dec). On an isolated copy (own database and port, never :4400).
// Done when (Lead 32's brief): the Business page walked as our Platform Owner: numbers shown with "as of", the Usage
// table, the CSV downloads and its audit line shows, a non-holder refused in words; passes twice on fresh isolated copies.
//   W1  the Owner signs in on the console's own sign-in card and reaches Analytics from the menu, not by URL; before the
//       first night the page says there are no numbers yet, and no Download is offered;
//   W2  after a night (Sample snapshot rows: the nightly job runs at 03:17 Toronto) Business shows each number for this
//       month and last month with "Numbers as of", the same as the snapshot underneath;
//   W3  the Usage tab shows the plain ranked table;
//   W4  Download CSV saves the file (counts only) and says it is recorded; underneath, exactly one audit line (who: the
//       Owner's own word, when, which file: its name in detail.file) on the platform's trail;
//   W5  a non-holder (Admin, Support, Billing operations: SA9-X4 Sample, Owner only) signs in on the card: no Analytics
//       link, the no-key words by URL, and the API's 403 in words; no audit line;
//   W6  a person: reload keeps the tab, Back returns, keyboard only (Tab, arrows, Enter), 1024 and 1440 px, axe-core clean;
//   W7  the next capability's first step: the Owner opens Integrations (R1.119) from the menu and it loads.
// Sample staff only; US$0, no model call, live AI off. Run from prototype/:
//   zsh studio/tools/isolated.sh j118 4476 start --ttl 30 AI_LIVE=off PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local && trap 'zsh studio/tools/isolated.sh j118 4476 stop' EXIT && tsx studio/tests/journeys/j_118.ts j118 4476
import { mkdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium, type BrowserContext, type Page } from "playwright";
import { client, recorder } from "../runtime/api.ts";
import launchLib from "../../acceptance/lib/launch-options.cjs";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const NAME = process.argv[2] ?? "j118", PORT = Number(process.argv[3] ?? 4476), DBNAME = `xr_studio_${NAME}`;
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`;
const SHOTS = process.env.WALK_OUT ? join(process.env.WALK_OUT, "shots") : join(import.meta.dirname, "..", "..", "var", "walks", "j_118-shots"); mkdirSync(SHOTS, { recursive: true });
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => (rawSql(q) ?? "").split("\n")[0].trim();
type Ans = { status: number; body: any; type: string };   // eslint-disable-line @typescript-eslint/no-explicit-any -- API answers read loosely
const api = async (t: string | null, path: string, method = "GET", body?: unknown): Promise<Ans> => {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { "content-type": "application/json", ...(t ? { authorization: `Bearer ${t}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await r.text(); let j: unknown = null; try { j = JSON.parse(text); } catch { /* not JSON */ }
  return { status: r.status, body: j, type: r.headers.get("content-type") ?? "" };
};
const seed = (email: string, name: string, role: string) => sql(`with s as (insert into plat_system_staff (id, email, display_name) values (gen_random_uuid(), '${email}', '${name}') on conflict (email) do update set display_name = excluded.display_name returning id)
  insert into plat_system_role_grant (id, staff_id, role_code) select gen_random_uuid(), id, '${role}' from s where not exists (select 1 from plat_system_role_grant g where g.staff_id = s.id) returning staff_id`);
const token = async (email: string) => (await api(null, "/system/session/local", "POST", { email, secondStep: true })).body?.token as string;
const NOT_YOURS = "Your roles do not include the permission this page needs.";   // placeholders/sections.tsx
const A = "/system/analytics";
const auditLines = () => Number(sql(`select count(*) from audit_event where action = 'cross_tenant.access' and firm_id is null and detail->>'route' = '/api/system/analytics/export'`));

await api(null, "/session");
const OWNER = "owner.qa118@expatready.example.com";
seed(OWNER, "Owner (Sample)", "platform-owner");
const ownerId = sql(`select id from plat_system_staff where email = '${OWNER}'`);
const NO_KEY = ["platform-admin", "platform-support", "platform-billing-ops"];
for (const r of NO_KEY) seed(`${r}.qa118@expatready.example.com`, `${r} (Sample)`, r);

const browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
const errors: string[] = [];
const ctx = (width = 1440, height = 900) => browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, reducedMotion: "reduce", locale: "en-GB", timezoneId: "UTC", acceptDownloads: true });
const pageIn = async (c: BrowserContext) => { const p = await c.newPage(); p.on("pageerror", (e) => errors.push(String(e))); return p; };
const signIn = async (p: Page, email: string) => {
  await p.goto(`${BASE}/system`);
  await p.getByLabel("Work email").fill(email);
  await p.getByRole("button", { name: "Sign in", exact: true }).click();
  await p.getByRole("navigation", { name: "Console" }).waitFor({ timeout: 30_000 });
};
const menu = (p: Page) => p.getByRole("navigation", { name: "Console" });
const axe = async (p: Page) => (await p.waitForTimeout(300), await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0]?.target}`);

try {
  // W1 sign in like a person; Analytics from the menu; before the first night
  const c = await ctx(), p = await pageIn(c);
  await signIn(p, OWNER);
  await menu(p).getByRole("link", { name: "Analytics", exact: true }).click();
  await p.locator("[data-biz-page]").waitFor({ timeout: 20_000 });
  await p.locator("[data-biz-none], [data-biz-row]").first().waitFor({ timeout: 20_000 });
  const fresh = Number(sql(`select count(*) from plat_system_analytics_snapshot`)) === 0;
  const noneWords = fresh ? await p.locator("[data-biz-none]").innerText().catch(() => "") : "(the copy already had a night)";
  ok("J-118 W1 pass: the Owner signs in on the console's card and opens Analytics from the menu; before the first night it says there are no numbers yet and offers no Download",
    /\/system\/analytics$/.test(p.url()) && (await p.getByRole("heading", { level: 1 }).innerText()) === "Analytics" && (!fresh || (/No numbers yet/.test(noneWords) && (await p.locator("[data-biz-download]").count()) === 0)), { url: p.url(), noneWords });
  await p.screenshot({ path: join(SHOTS, "w1-owner-no-numbers-1440.png"), fullPage: true });

  // W2 after a night (Sample rows, as the job writes them: one per number per day, "as of" the midnight after the day)
  const THIS = sql(`select ((now() at time zone 'America/Toronto')::date - 1)::text`);
  const LAST = sql(`select (date_trunc('month', '${THIS}'::date) - interval '1 day')::date::text`);
  const rows = (day: string, base: number) => sql(`insert into plat_system_analytics_snapshot (day, metric, value, as_of) select '${day}'::date, m, ${base} + n, (('${day}'::date + 1)::timestamp at time zone 'America/Toronto')
    from unnest(array['firms.trial','firms.active','firms.payment_hold','firms.security_lock','firms.new','firms.cancelled','trials.ended','trials.converted','users.monthly_active','module.assessments_run','module.prospects_created','module.cases_opened','module.documents_uploaded','module.automatic_messages_sent']) with ordinality x(m, n) on conflict do nothing returning 1`);
  rows(LAST, 100); rows(THIS, 200);
  sql(`insert into plat_system_analytics_snapshot (day, metric, value, as_of) select '${THIS}'::date, m, v, (('${THIS}'::date + 1)::timestamp at time zone 'America/Toronto') from (values ('usage.forms', 2), ('usage.portal', 9), ('usage.billing', 5)) x(m, v) on conflict do nothing returning 1`);
  await p.reload(); await p.locator("[data-biz-row]").first().waitFor({ timeout: 20_000 });
  const under = sql(`select string_agg(metric || '=' || value, ',' order by metric) from plat_system_analytics_snapshot where day = '${THIS}' and metric not like 'usage.%'`);
  const shown: string[] = [];
  for (const kv of under.split(",")) {
    const [m, v] = kv.split("=");
    const cellNow = await p.locator(`[data-biz-row="${m}"] [data-biz-this]`).innerText().catch(() => "?");
    const cellThen = await p.locator(`[data-biz-row="${m}"] [data-biz-last]`).innerText().catch(() => "?");
    const then = sql(`select value from plat_system_analytics_snapshot where day = '${LAST}' and metric = '${m}'`);
    if (cellNow !== v || cellThen !== then) shown.push(`${m}: ${cellNow}/${cellThen} vs ${v}/${then}`);
  }
  const asOf = await p.locator("[data-biz-as-of]").innerText();
  const when = await p.locator("[data-biz-as-of] time").getAttribute("datetime");
  const asOfUnder = sql(`select to_char(as_of at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') from plat_system_analytics_snapshot where day = '${THIS}' limit 1`);
  ok("J-118 W2 pass (SA-9-24): Business shows all fourteen numbers for this month and last month, each the snapshot's own, with \"Numbers as of\" the night's time",
    shown.length === 0 && under.split(",").length === 14 && /^Numbers as of .+ UTC$/.test(asOf) && when === asOfUnder, { shown, asOf, when, asOfUnder });
  await p.screenshot({ path: join(SHOTS, "w2-business-1440.png"), fullPage: true });

  // W3 Usage
  await p.getByRole("tab", { name: "Usage" }).click();
  await p.locator("[data-biz-usage-row]").first().waitFor({ timeout: 10_000 });
  const order = await p.locator("[data-biz-usage-row]").evaluateAll((els) => els.map((e) => e.getAttribute("data-biz-usage-row")));
  ok("J-118 W3 pass (SA-9-8): the Usage tab is a plain table of firms per feature, ranked most first", order.join(",") === "portal,billing,forms", { order });
  await p.screenshot({ path: join(SHOTS, "w3-usage-1440.png"), fullPage: true });

  // W4 the CSV and its audit line
  const n0 = auditLines();
  const [download] = await Promise.all([p.waitForEvent("download", { timeout: 15_000 }), p.getByRole("button", { name: "Download CSV" }).click()]);
  const file = await download.path().then((f) => (f ? readFileSync(f, "utf8") : ""));
  const said = await p.locator('[data-biz-said="ok"]').innerText({ timeout: 10_000 }).catch(() => "");
  const line = sql(`select actor || '|' || actor_type || '|' || (detail->>'scope') || '|' || (detail->>'file') || '|' || to_char(at, 'YYYY-MM-DD') from audit_event where action = 'cross_tenant.access' and firm_id is null and detail->>'route' = '/api/system/analytics/export' order by at desc limit 1`);
  ok("J-118 W4 pass (SA-9-17): Download CSV saves the night's file with counts only and says the download is recorded",
    download.suggestedFilename() === `business-numbers-${THIS}.csv` && file.includes(`Business,Active firms,${200 + 2},${100 + 2}`) && file.includes("Usage,Portal,9,") && !/@|\$|mrr|revenue/i.test(file) && /recorded in the audit trail/.test(said), { name: download.suggestedFilename(), said, file: file.slice(0, 200) });
  ok("J-118 W4 pass (SA-9-17): underneath, exactly one audit line: who (the Owner's own word, our staff), when, and which file (detail.file: business-numbers-<night>.csv)",
    auditLines() === n0 + 1 && line.startsWith(`ourstaff:${ownerId}|OUR_STAFF|`) && /Business numbers CSV/.test(line) && line.includes(`|business-numbers-${THIS}.csv|`), { line, before: n0, after: auditLines() });

  // W6 a person: reload keeps the tab, Back returns, keyboard, widths, axe
  await p.reload(); await p.locator("[data-biz-usage-row]").first().waitFor({ timeout: 15_000 });
  const keptTab = await p.locator('[data-biz-tab="usage"][aria-selected="true"]').count() === 1;
  await menu(p).getByRole("link", { name: /^Firms/ }).first().click(); await p.waitForURL(/\/system\/firms/);
  await p.goBack(); await p.locator("[data-biz-page]").waitFor({ timeout: 15_000 });
  ok("J-118 W6 pass: a reload keeps the Usage tab; Back from Firms returns to Analytics", keptTab && /\/system\/analytics/.test(p.url()), { url: p.url() });
  await p.goto(`${BASE}${A}`); await p.locator("[data-biz-row]").first().waitFor({ timeout: 15_000 });
  let onTab = false;
  for (let i = 0; i < 40 && !onTab; i++) { await p.keyboard.press("Tab"); onTab = await p.evaluate(() => document.activeElement?.getAttribute("role") === "tab"); }
  await p.keyboard.press("ArrowRight");
  const toUsage = await p.locator("[data-biz-usage-row]").first().waitFor({ timeout: 5_000 }).then(() => true, () => false);
  let onDl = false;
  for (let i = 0; i < 40 && !onDl; i++) { await p.keyboard.press("Shift+Tab"); onDl = await p.evaluate(() => document.activeElement?.textContent?.includes("Download CSV") ?? false); }
  const kd = onDl ? await Promise.all([p.waitForEvent("download", { timeout: 15_000 }), p.keyboard.press("Enter")]).then(([d]) => d.suggestedFilename(), () => "") : "";
  ok("J-118 W6 pass: keyboard only: Tab reaches the tabs, an arrow opens Usage, Shift+Tab reaches Download CSV and Enter downloads", onTab && toUsage && kd.endsWith(".csv"), { onTab, toUsage, onDl, kd });
  for (const [w, h] of [[1024, 768], [1440, 900]] as const) {
    await p.setViewportSize({ width: w, height: h });
    for (const tab of ["", "?tab=usage"]) {
      await p.goto(`${BASE}${A}${tab}`); await p.locator(tab ? "[data-biz-usage-row]" : "[data-biz-row]").first().waitFor({ timeout: 15_000 });
      const v = await axe(p), wide = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      await p.screenshot({ path: join(SHOTS, `w6-${tab ? "usage" : "business"}-${w}.png`), fullPage: true });
      ok(`J-118 W6 pass: ${tab ? "Usage" : "Business"} at ${w} px: no sideways scroll, axe-core clean`, v.length === 0 && wide <= 1, { v, wide });
    }
  }

  // W5 non-holders, each on the sign-in card
  for (const r of NO_KEY) {
    const n1 = auditLines();
    const cr = await ctx(1024, 768), pr = await pageIn(cr);
    await signIn(pr, `${r}.qa118@expatready.example.com`);
    const link = await menu(pr).getByRole("link", { name: "Analytics", exact: true }).count();
    await pr.goto(`${BASE}${A}`);
    const words = await pr.locator("[data-biz-refused], [data-not-yours]").first().innerText({ timeout: 15_000 }).catch(() => "");
    const t = await token(`${r}.qa118@expatready.example.com`);
    const read = await api(t, A), csv = await api(t, `${A}/export`);
    ok(`J-118 W5 fail (SA-9-17, SA9-X4 Sample): ${r} has no Analytics link, gets the no-key words by URL and no number; the API refuses the read and the CSV with a 403 in words; no audit line`,
      link === 0 && words === NOT_YOURS && (await pr.locator("[data-biz-row]").count()) === 0 && read.status === 403 && csv.status === 403 && /problem\+json/.test(read.type) && /does not let you/.test(read.body?.detail ?? "") && auditLines() === n1,
      { link, words, read: read.status, csv: csv.status, detail: read.body?.detail });
    await cr.close();
  }

  // W7 the next capability's first step (R1.119: the Integrations status page)
  await menu(p).getByRole("link", { name: "Integrations", exact: true }).click();
  const intOk = await p.locator("[data-int-refresh]").waitFor({ timeout: 20_000 }).then(() => true, () => false);
  ok("J-118 W7 (next step): the Owner opens Integrations (R1.119) from the menu and it loads", intOk && /\/system\/integrations$/.test(p.url()), { url: p.url() });
  ok("J-118 no page errors in the browser", errors.length === 0, errors.slice(0, 3));
  await c.close();
} finally {
  await browser.close();
}
process.exit(summary() ? 1 : 0);
