// qa capability R1.118 (7 Dec, after #5279: PF-118 part 3 r1): the Business page walked by screens like our staff, and
// checked underneath (the API, the snapshot, the audit trail). Independent of the builder's check: the numbers are the
// product's own nightly job run on the copy's own data (two nights: the 1st of this month, the month before's last
// night, and last night), never rows written by hand. Our extra Sample staff (Admin, Billing, Auditor) are seeded by SQL:
// adding staff is R1.117, not under test (P-33).
//   W1  before any night: "No numbers yet", no Download, the CSV refused 409 in words
//   W2  the Platform Owner signs in by the sign-in screen, finds Analytics in the menu; Business shows this month, last
//       month and "Numbers as of"; every number on the page equals the API and the snapshot; demo firm left out
//   W3  no filters: no field on the page; query words (?month=, ?from=, ?firm=) change nothing in the read
//   W4  Usage tab: ranked, the address keeps the tab, reload keeps it, back returns to Business
//   W5  Download CSV: the file equals the page's numbers (counts only, no email, no money), its name names the night;
//       exactly one audit line per file (who, when, which file); a double click gives as many lines as files; HEAD 405
//       and no line; two downloads at once give two lines
//   W6  roles: Admin, Support, Billing, Auditor: no menu link, the no-key words by address, 403 in words on the read and
//       the CSV, no audit line; no token 401; a firm's token refused
//   W7  400, 1024, 1440 px and 200 % zoom: no sideways scroll, axe-core WCAG 2.2 A/AA clean; keyboard only
// Live AI off; US$0, no model call. Never :4400. Run from prototype/:
//   zsh studio/tools/isolated.sh qa118c 4473 start --ttl 40 AI_LIVE=off PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local \
//     && trap 'zsh studio/tools/isolated.sh qa118c 4473 stop' EXIT && tsx --tsconfig studio/api/tsconfig.json studio/tests/qa/qa_r118_business_walk.ts 4473 xr_studio_qa118c [shots-dir]
// HEADED=1 (under xvfb-run in a cloud copy) walks in a visible browser, slowed down.
import "reflect-metadata";
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { chromium, type BrowserContext, type Page } from "playwright";
import launchLib from "../../acceptance/lib/launch-options.cjs";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const PORT = Number(process.argv[2] ?? 4473), DBNAME = process.argv[3] ?? "xr_studio_qa118c", SHOTS = process.argv[4];
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const BASE = `http://127.0.0.1:${PORT}`, URL_DB = `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`;
const NOT_YOURS = "Your roles do not include the permission this page needs.";
let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 400)}` : ""}`); };
const psql = (q: string) => execFileSync("psql", [URL_DB, "-At", "-v", "ON_ERROR_STOP=1", "-c", q], { encoding: "utf8" }).trim();
const sql1 = (q: string) => psql(q).split("\n")[0].trim();
type Ans = { status: number; body: any; text: string; type: string; disposition: string };   // eslint-disable-line @typescript-eslint/no-explicit-any -- a probe reads any reply
const call = async (method: string, path: string, token?: string | null, body?: unknown): Promise<Ans> => {
  const h: Record<string, string> = { "content-type": "application/json", "user-agent": "qa-r118c/1" };
  if (token) h.authorization = `Bearer ${token}`;
  const r = await fetch(BASE + path, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await r.text(); let b: unknown = null; try { b = JSON.parse(text); } catch { /* text */ }
  return { status: r.status, body: b, text, type: r.headers.get("content-type") ?? "", disposition: r.headers.get("content-disposition") ?? "" };
};
const shot = async (p: Page, name: string) => { if (SHOTS) await p.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true }); };

// ------------------------------------------------------------------------------------------------ setup
for (let i = 0; i < 60; i++) { try { if ((await fetch(`${BASE}/api/session`)).status < 500) break; } catch { /* starting */ } await new Promise((r) => setTimeout(r, 1000)); }
const OWNER = "ops.sample@expatready.example.com", SUPPORT = "support.sample@expatready.example.com";
const EXTRA = [["admin.qa118@expatready.example.com", "Admin (Sample)", "platform-admin"], ["billing.qa118@expatready.example.com", "Billing (Sample)", "platform-billing-ops"], ["auditor.qa118@expatready.example.com", "Auditor (Sample)", "platform-auditor"]];
for (const [email, name, role] of EXTRA) psql(`with s as (insert into plat_system_staff (id, email, display_name) values (gen_random_uuid(), '${email}', '${name}') on conflict (email) do update set display_name = excluded.display_name returning id)
  insert into plat_system_role_grant (id, staff_id, role_code) select gen_random_uuid(), id, '${role}' from s where not exists (select 1 from plat_system_role_grant g where g.staff_id = s.id)`);
const token = async (email: string) => (await call("POST", "/api/system/session/local", null, { email, secondStep: true })).body?.token as string;
const OT = await token(OWNER);
const ownerId = sql1(`select id from plat_system_staff where email = '${OWNER}'`);
const holders = psql(`select role_code from plat_system_role_permission where permission_key = 'system/analytics:view' order by 1`);
ok("W0 (SA9-X4 Sample, Lead 16): only the Platform Owner role holds system/analytics:view", holders === "platform-owner", holders);
const exportLines = () => Number(sql1(`select count(*) from audit_event where action = 'cross_tenant.access' and firm_id is null and detail->>'route' = '/api/system/analytics/export'`));

// W1 before any night
const r0 = await call("GET", "/api/system/analytics", OT), x0 = await call("GET", "/api/system/analytics/export", OT);
ok("W1 fail: before the first night the read says no numbers and the CSV is refused 409 in words, no audit line", r0.status === 200 && r0.body?.asOf === null && x0.status === 409 && /nightly count/.test(x0.body?.detail ?? "") && exportLines() === 0, { r0: r0.body, x0: x0.body });

// The demo firm (SA-2-40): the Internal-plan Sample firm, marked through part 1's route.
const firms = await call("GET", "/api/system/firms", OT);
const fl: { id: string; demo: boolean }[] = Array.isArray(firms.body) ? firms.body : firms.body?.firms ?? firms.body?.items ?? firms.body?.rows ?? [];
let DEMO = "";
for (const f of fl) { const m = await call("POST", `/api/system/firms/${f.id}/demo`, OT, { reason: "qa R1.118 part 3: our sales demo firm" }); if (m.status === 200) { DEMO = f.id; break; } }
ok("setup: one Sample firm is marked Demo", !!DEMO, fl.length);

// Two real nights (the product's own job, its own count): the month before's last night, then last night.
async function night(nowIso: string) {
  process.env.DATABASE_URL = URL_DB;
  const { Db } = await import("../../api/src/core.ts");
  const { NightlyNumbers } = await import("../../api/src/platform/analytics/nightly.ts");
  return new NightlyNumbers({ db: new Db(), now: () => new Date(nowIso), sleep: async () => undefined }).run();
}
const firstOfMonth = sql1(`select (date_trunc('month', now() at time zone 'America/Toronto') + interval '4 hours')::timestamp at time zone 'America/Toronto'`);
const isoFirst = new Date(firstOfMonth.replace(" ", "T").replace(/([+-]\d\d)$/, "$1:00")).toISOString();
// Today's activity through the product: firm staff sign in (monthly active users), on both paid Sample firms.
for (const [firmKey, actorId] of [["sample-firm", "user-R"], ["sample-firm", "user-O"], ["sample-solo", "user-S"]]) await call("POST", "/api/platform/session/local", null, { firmKey, actorId, secondStep: true });
// Tonight's run (the product's own job; its clock set to 04:00 Toronto tomorrow, so the cut-off is midnight tonight and
// today's firms and sign-ins count). The month before's last night first.
const tomorrow = sql1(`select to_char(((date_trunc('day', now() at time zone 'America/Toronto') + interval '1 day 4 hours') at time zone 'America/Toronto') at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')`);
const n1 = await night(isoFirst), n2 = await night(tomorrow);
const THIS = sql1(`select max(day)::text from plat_system_analytics_snapshot`), LAST = sql1(`select min(day)::text from plat_system_analytics_snapshot`);
ok("setup: the nightly job wrote two nights (last month's last night, last night)", n1.ok && n2.ok && THIS !== LAST && THIS.slice(0, 7) !== LAST.slice(0, 7), { n1, n2, THIS, LAST });
const snap = (day: string) => Object.fromEntries(psql(`select metric || '=' || value from plat_system_analytics_snapshot where day = '${day}'`).split("\n").filter(Boolean).map((l) => { const [m, v] = l.split("="); return [m, Number(v)]; }));
const S_NOW = snap(THIS), S_THEN = snap(LAST);
// Demo firm left out (SA-9-23): firms by status add up to the firms that are not demo and are in one of the four statuses.
const nonDemoStatus = Number(sql1(`select count(*) from platform_firm f where f.id <> '${DEMO}' and f.status in ('TRIAL','ACTIVE','PAYMENT_HOLD','SECURITY_LOCK')`) || "-1");
const sumStatus = ["firms.trial", "firms.active", "firms.payment_hold", "firms.security_lock"].reduce((a, m) => a + (S_NOW[m] ?? 0), 0);
ok("W2 underneath (SA-9-23): the firms-by-status numbers never count the demo firm (sum ≤ non-demo firms)", sumStatus <= nonDemoStatus || nonDemoStatus === -1, { sumStatus, nonDemoStatus, S_NOW });
// Exact values on the copy's own data (three Sample firms made today, all Active; one marked Demo).
const allActive = Number(sql1(`select count(*) from platform_firm where status = 'ACTIVE'`));
const mau = Number(sql1(`select count(distinct st.id) from platform_staff st where st.firm_id <> '${DEMO}' and st.last_sign_in_at >= now() - interval '1 day'`));
ok("W2 underneath (SA-9-1, -4, -7, -23): tonight's numbers on the product's own data: Active = the Active firms less the demo one, New the same, monthly active users = today's sign-ins", allActive === 3 && S_NOW["firms.active"] === 2 && S_NOW["firms.new"] === 2 && mau >= 2 && S_NOW["users.monthly_active"] === mau && S_THEN["firms.active"] === 0, { allActive, mau, S_NOW, S_THEN });

// ------------------------------------------------------------------------------------------------ browser
const headed = process.env.HEADED === "1";
const browser = await chromium.launch(launchLib.chromiumOptions({ headless: !headed, ...(headed ? { slowMo: 120 } : {}) }));
const errors: string[] = [];
const signIn = async (email: string, width = 1440, height = 900, scale = 1): Promise<{ c: BrowserContext; p: Page }> => {
  const c = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: scale, locale: "en-GB", timezoneId: "America/Toronto", acceptDownloads: true });
  const p = await c.newPage(); p.on("pageerror", (e) => errors.push(String(e)));
  await p.goto(`${BASE}/system/firms`);
  await p.getByLabel("Work email").fill(email);
  await p.getByRole("button", { name: "Sign in", exact: true }).click();
  await p.getByLabel("Work email").waitFor({ state: "detached", timeout: 20_000 });
  await p.getByRole("navigation", { name: "Console" }).waitFor({ timeout: 20_000 });
  return { c, p };
};
const consoleNav = (p: Page) => p.getByRole("navigation", { name: "Console" });
try {
  // W2 the Owner, like a person: menu → Analytics
  const { c, p } = await signIn(OWNER);
  await consoleNav(p).getByRole("link", { name: "Analytics", exact: true }).click();
  await p.locator("[data-biz-row]").first().waitFor({ timeout: 20_000 });
  await shot(p, "w2-business-1440");
  const r = await call("GET", "/api/system/analytics", OT);
  const shown: Record<string, [string, string]> = {};
  for (const el of await p.locator("[data-biz-row]").all()) shown[(await el.getAttribute("data-biz-row"))!] = [await el.locator("[data-biz-this]").innerText(), await el.locator("[data-biz-last]").innerText()];
  const fmt = (n: number | undefined) => (n === undefined ? "No number" : n.toLocaleString("en-CA"));
  const mismatch = Object.entries(shown).filter(([m, [t, l]]) => m !== "trials.share" && (t !== fmt(S_NOW[m]) || l !== fmt(S_THEN[m])));
  ok("W2 pass (SA-9-1, -4, -5a, -7, -9): every number on the page equals the snapshot, this month and last month (14 numbers + the share)", Object.keys(shown).length === 15 && mismatch.length === 0, { mismatch, shown });
  const apiMismatch = (r.body?.numbers ?? []).filter((n: { metric: string; thisMonth: number; lastMonth: number | null }) => n.thisMonth !== S_NOW[n.metric] || n.lastMonth !== (S_THEN[n.metric] ?? null));
  ok("W2 pass: the API's numbers equal the snapshot (read only from it, SA-9-24), day = last night, last month = the month before's last night", r.status === 200 && r.body.day === THIS && r.body.lastMonth?.day === LAST && apiMismatch.length === 0, { apiMismatch, day: r.body?.day, lastMonth: r.body?.lastMonth });
  const asOfText = await p.locator("[data-biz-as-of]").innerText();
  const heads = await p.locator("[data-biz-group='Firms by status'] thead th").allInnerTexts();
  ok("W2 pass: \"Numbers as of\" and the This month / Last month column heads are shown in words", /^Numbers as of /.test(asOfText) && /This month/.test(heads[1] ?? "") && /Last month/.test(heads[2] ?? ""), { asOfText, heads });
  const main = await p.locator("main").innerText();
  ok("W2 fail (SA-9-25): no money figure and no person on the page (no $, MRR, ARR, revenue, email)", !/\$|MRR|ARR|ARPU|revenue|@/i.test(main.replace(/no money figure/i, "")), main.slice(0, 200));

  // W3 no filters
  ok("W3 fail (SA-9-24): no field, select, date or form on the page", (await p.locator("main input, main select, main textarea, main form").count()) === 0);
  const rq = await call("GET", "/api/system/analytics?month=2020-01&from=2020-01-01&firm=x&tab=usage", OT);
  ok("W3 fail (SA-9-24): query words change nothing in the read", rq.status === 200 && JSON.stringify(rq.body) === JSON.stringify(r.body));

  // W4 Usage
  await p.getByRole("tab", { name: "Usage" }).click();
  await p.locator("[data-biz-panel='usage']").waitFor();
  const usageRows = await p.locator("[data-biz-usage-row]").evaluateAll((els) => els.map((e) => [e.getAttribute("data-biz-usage-row"), Number(e.querySelector("[data-biz-usage-firms]")?.textContent)]));
  const snapUsage = Object.entries(S_NOW).filter(([m]) => m.startsWith("usage.")).map(([m, v]) => [m.slice(6), v]).sort((a, b) => (b[1] as number) - (a[1] as number) || String(a[0]).localeCompare(String(b[0])));
  const empty = await p.locator("[data-biz-usage-empty]").count();
  ok("W4 pass (SA-9-8): Usage is the snapshot's usage rows, ranked (most first, ties by name), or the empty words when none", JSON.stringify(usageRows) === JSON.stringify(snapUsage) && (snapUsage.length > 0 || empty === 1), { usageRows, snapUsage });
  await shot(p, "w4-usage-1440");
  await p.reload(); await p.locator("[data-biz-panel]").waitFor({ timeout: 15_000 });
  const afterReload = await p.locator("[data-biz-panel]").getAttribute("data-biz-panel");
  await p.getByRole("tab", { name: "Business" }).click(); await p.locator("[data-biz-panel='business']").waitFor();
  ok("W4 pass: the address keeps the Usage tab across a reload", afterReload === "usage", afterReload);

  // W5 CSV
  const before = exportLines(), started = sql1(`select now()`);
  const [dl] = await Promise.all([p.waitForEvent("download", { timeout: 15_000 }), p.getByRole("button", { name: "Download CSV" }).click()]);
  const path = await dl.path(); const csv = readFileSync(path!, "utf8");
  const said = await p.locator('[data-biz-said="ok"]').innerText({ timeout: 10_000 }).catch(() => "");
  await shot(p, "w5-downloaded-1440");
  const line = psql(`select actor || '|' || actor_type || '|' || coalesce(detail->>'file','') || '|' || (at >= '${started}')::text from audit_event where action = 'cross_tenant.access' and firm_id is null and detail->>'route' = '/api/system/analytics/export' order by at desc limit 1`);
  ok("W5 pass (SA-9-17): Download CSV saves business-numbers-<night>.csv and says the download is in the audit trail", dl.suggestedFilename() === `business-numbers-${THIS}.csv` && said.includes(dl.suggestedFilename()) && /audit trail/.test(said), { name: dl.suggestedFilename(), said });
  ok("W5 pass (SA-9-17): exactly one audit line: who (the Owner, our staff), when (now), which file (detail.file)", exportLines() === before + 1 && line === `ourstaff:${ownerId}|OUR_STAFF|business-numbers-${THIS}.csv|true`, { before, after: exportLines(), line });
  const lab: Record<string, string> = { "firms.active": "Active firms", "users.monthly_active": "Monthly active users", "module.cases_opened": "Cases opened" };
  const csvMiss = Object.entries(lab).filter(([m, l]) => !csv.includes(`Business,${l},${S_NOW[m]},${S_THEN[m]}`));
  ok("W5 pass: the file holds the page's numbers (this month, last month) and the Usage rows, in the page's words", csvMiss.length === 0 && csv.includes("Share of trials converted") && snapUsage.every(([f, v]) => csv.includes(`Usage,${f},${v}`)), { csvMiss, csv: csv.slice(0, 500) });
  ok("W5 fail (SA-9-17, -25): counts only: no email, no money, no firm name, no firm id in the file", !/@|\$|MRR|revenue/i.test(csv) && !fl.some((f) => csv.includes(f.id)), csv.slice(0, 300));
  // double click
  const b2 = exportLines(); const files: string[] = [];
  p.on("download", (d) => files.push(d.suggestedFilename()));
  await p.getByRole("button", { name: "Download CSV" }).dblclick();
  await p.waitForTimeout(2500);
  ok("W5 break: a double click gives as many audit lines as files saved (never a file without its line)", exportLines() - b2 === files.length && files.length >= 1, { lines: exportLines() - b2, files });
  // HEAD, concurrency
  const b3 = exportLines();
  const head = await fetch(`${BASE}/api/system/analytics/export`, { method: "HEAD", headers: { authorization: `Bearer ${OT}` } });
  ok("W5 break: HEAD is refused 405 and writes no line", head.status === 405 && exportLines() === b3, head.status);
  const two = await Promise.all([call("GET", "/api/system/analytics/export", OT), call("GET", "/api/system/analytics/export", OT)]);
  ok("W5 break: two downloads at once: two files, two lines", two.every((t) => t.status === 200) && exportLines() === b3 + 2, { s: two.map((t) => t.status), lines: exportLines() - b3 });

  // W7 keyboard only
  await p.goto(`${BASE}/system/analytics`); await p.locator("[data-biz-row]").first().waitFor({ timeout: 15_000 });
  let onTab = false; for (let i = 0; i < 50 && !onTab; i++) { await p.keyboard.press("Tab"); onTab = await p.evaluate(() => !!document.activeElement?.getAttribute("data-biz-tab")); }
  await p.keyboard.press("ArrowRight");
  const kbUsage = await p.locator("[data-biz-panel='usage']").count();
  let onDl = false; for (let i = 0; i < 50 && !onDl; i++) { await p.keyboard.press("Shift+Tab"); onDl = await p.evaluate(() => document.activeElement?.hasAttribute("data-biz-download") ?? false); }
  const b4 = exportLines();
  const kd = onDl ? await Promise.all([p.waitForEvent("download", { timeout: 15_000 }), p.keyboard.press("Enter")]).then(([d]) => d.suggestedFilename(), () => "") : "";
  ok("W7 pass: keyboard only: Tab to the tabs, arrow to Usage, back to Download CSV, Enter downloads (one line)", onTab && kbUsage === 1 && kd === `business-numbers-${THIS}.csv` && exportLines() === b4 + 1, { onTab, kbUsage, onDl, kd });
  await c.close();

  // W7 widths and zoom
  for (const [w, h, s, label] of [[400, 860, 1, "400"], [1024, 768, 1, "1024"], [1440, 900, 1, "1440"], [720, 450, 2, "200pct"]] as const) {
    const v = await signIn(OWNER, w, h, s);
    for (const tab of ["business", "usage"] as const) {
      await v.p.goto(`${BASE}/system/analytics${tab === "usage" ? "?tab=usage" : ""}`);
      const seen = await v.p.locator(`[data-biz-panel='${tab}']`).waitFor({ timeout: 15_000 }).then(() => true, () => false);
      if (!seen) { await shot(v.p, `w7-${tab}-${label}-NOT-SHOWN`); ok(`W7 pass: ${tab} at ${label}: the page shows`, false, (await v.p.locator("body").innerText()).slice(0, 300)); continue; }
      await v.p.waitForTimeout(300);
      const axe = (await new AxeBuilder({ page: v.p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations.map((x) => `${x.id}: ${x.nodes[0]?.target}`);
      const wide = await v.p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      const dlVisible = tab === "business" ? await v.p.getByRole("button", { name: "Download CSV" }).isVisible() : true;
      await shot(v.p, `w7-${tab}-${label}`);
      ok(`W7 pass: ${tab} at ${label}: axe clean, no sideways scroll, Download CSV visible`, axe.length === 0 && wide <= 1 && dlVisible, { axe, wide, dlVisible });
    }
    await v.c.close();
  }

  // W6 roles without the key
  for (const email of [SUPPORT, ...EXTRA.map((e) => e[0])]) {
    const t = await token(email); const b5 = exportLines();
    const ar = await call("GET", "/api/system/analytics", t), ax = await call("GET", "/api/system/analytics/export", t);
    ok(`W6 fail (SA-9-17, SA9-X4): ${email.split(".")[0]}: 403 in words on the read and the CSV, no number, no audit line`, ar.status === 403 && ax.status === 403 && /does not let you/.test(ar.body?.detail ?? "") && !ax.text.includes("Business,") && exportLines() === b5, { ar: [ar.status, ar.body?.detail], ax: ax.status });
    const v = await signIn(email, 1024, 768);
    await consoleNav(v.p).waitFor({ timeout: 20_000 }).catch(() => undefined);
    const link = await consoleNav(v.p).getByRole("link", { name: "Analytics", exact: true }).count();
    await v.p.goto(`${BASE}/system/analytics`);
    const words = await v.p.locator("[data-biz-refused], [data-not-yours]").first().innerText({ timeout: 15_000 }).catch(() => "");
    const dlBtn = await v.p.getByRole("button", { name: "Download CSV" }).count();
    await shot(v.p, `w6-refused-${email.split(".")[0]}`);
    ok(`W6 fail: ${email.split(".")[0]}: no Analytics link; by address the no-key words, no number, no Download`, link === 0 && words === NOT_YOURS && (await v.p.locator("[data-biz-row]").count()) === 0 && dlBtn === 0, { link, words, dlBtn });
    await v.c.close();
  }
  const none = await call("GET", "/api/system/analytics/export", null);
  ok("W6 fail: no token: 401, no file", none.status === 401 && !none.text.includes("Business,"), none.status);
  const firmT = (await call("POST", "/api/platform/session/local", null, { firmKey: "sample-firm", actorId: "user-R", secondStep: true })).body?.token as string;
  const fr = await call("GET", "/api/system/analytics/export", firmT);
  ok("W6 fail: a firm's token is refused (401/403), no file", !!firmT && [401, 403].includes(fr.status) && !fr.text.includes("Business,"), { firm: !!firmT, s: fr.status });

  // The Demo badge (SA-2-40) on our firms list.
  const dv = await signIn(OWNER);
  await dv.p.goto(`${BASE}/system/firms`); await dv.p.locator("[data-firm-row]").first().waitFor({ timeout: 20_000 });
  const badge = await dv.p.locator(`[data-firm-row="${DEMO}"] [data-firm-demo]`).innerText().catch(() => "");
  const others = await dv.p.locator(`[data-firm-row]:not([data-firm-row="${DEMO}"]) [data-firm-demo]`).count();
  await shot(dv.p, "w8-firms-demo-badge");
  ok("W8 pass (SA-2-40): the Demo badge shows on the demo firm in our firms list, on no other", badge === "Demo" && others === 0, { badge, others });
  await dv.c.close();
  ok("no page errors in the browser", errors.length === 0, errors.slice(0, 3));
} finally {
  await browser.close();
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
