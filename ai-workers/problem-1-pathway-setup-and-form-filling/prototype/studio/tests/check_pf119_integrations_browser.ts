// PF-119 part 2 (R1.119; SA-8-26, SA8-D15; BACKLOG row PF-119 "Part 2"): the Integrations status page walked in a browser
// as our Platform Owner on an isolated copy (its own database and port, never :4400), each step checked against the API
// underneath, a pass and a fail each:
//   I1  each service shows its state in words with an icon, the same words the API sends: Working, Not working, Stand-in
//       on this copy, Not set up, Not checked yet, and an out-of-date line (the checks stopped); a Not working one shows its
//       last error (time and words) and what to do; a Working one shows no what-to-do line;
//   I2  nothing on the page is an input that changes a setting: no field, switch or form, and the only request the page
//       sends is GET /api/system/integrations;
//   I3  Refresh re-reads the list (one more GET) and shows the change in the store; it never runs a check (no other row's
//       checked time moves, no POST);
//   I4  keys (SA8-D15): a Support member reads the page; a Billing operations member, without system/integration:view,
//       gets the no-key words and the API's 403; the menu shows Integrations to the Owner only where the key is held;
//   I5  keyboard only (Tab to Refresh, Enter re-reads); axe-core WCAG 2.2 A/AA 0 at 1440 and 1024.
// The rows are Sample states written into the store, stamped 3 minutes ahead so the 5-minute job (which never overwrites a
// newer row) leaves them alone during the walk. US$0, no model call; live AI off. Screenshots (deviceScaleFactor 1) in
// product/screens/PF-119/screenshots/. Run from prototype/:
//   zsh studio/tools/isolated.sh pf119b 4488 start AI_LIVE=off PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local && tsx studio/tests/check_pf119_integrations_browser.ts 4488 xr_studio_pf119b
// (the form run-suites.sh reads; it starts and stops the copy itself. By hand, stop it after: isolated.sh pf119b 4488 stop)
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium, type Browser, type BrowserContext, type Page } from "playwright";
import { client, recorder } from "./runtime/api.ts";
import { SESSION_KEY } from "../web/src/modules/system/contract.ts";
import { INTEGRATIONS_COPY as C } from "../web/src/modules/system/integrations-contract.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
import { repoPath } from "../engine/repo-paths.ts"; // clean-up stage 5: paths outside the studio through packages/repo-paths
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const [PORT, DBNAME] = [Number(process.argv[2] ?? 4488), process.argv[3] ?? "xr_studio_pf119b"];
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`;
const SHOTS = repoPath("product", "screens", "PF-119", "screenshots"); mkdirSync(SHOTS, { recursive: true });
const NOT_YOURS = "Your roles do not include the permission this page needs.";   // placeholders/sections.tsx (a .tsx, not read here)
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

// ------------------------------------------------------------------------------------------------ setup (Sample)
await api(null, "/session");   // waits for the copy's start-up
seedStaff("owner.pf119b@expatready.example.com", "Owner (Sample)", "platform-owner");
seedStaff("support.pf119b@expatready.example.com", "Support (Sample)", "platform-support");
seedStaff("billing.pf119b@expatready.example.com", "Billing operations (Sample)", "platform-billing-ops");
const tOwner = await ourToken("owner.pf119b@expatready.example.com"), tSup = await ourToken("support.pf119b@expatready.example.com"), tBill = await ourToken("billing.pf119b@expatready.example.com");
const I = "/system/integrations";
const first = await api(tOwner, I);
if (first.status !== 200 || !Array.isArray(first.body?.items)) stop(`GET ${I} as the Owner: ${first.status} ${JSON.stringify(first.body).slice(0, 300)}`);
const services: string[] = first.body.items.map((x: { service: string }) => x.service);
for (const s of ["email", "files", "ai", "e-signing", "jobs", "virus-scan"]) if (!services.includes(s)) stop(`the list has no ${s} service: ${services.join(", ")}`);
// The Sample states, one per service (stamped 3 minutes ahead: the job keeps a newer row; see the header).
const AHEAD = "now() + interval '3 minutes'";
const put = (service: string, state: string, facts: Record<string, string>, o: { checked?: string; success?: string | null; errorAt?: string | null; error?: string | null } = {}) => sql(
  `insert into plat_system_integration (service, state, facts, checked_at, last_success_at, last_error_at, last_error) values ('${service}', '${state}', '${JSON.stringify(facts)}'::jsonb, ${o.checked ?? AHEAD}, ${o.success === undefined ? AHEAD : o.success ?? "null"}, ${o.errorAt ?? "null"}, ${o.error ? `'${o.error.replaceAll("'", "''")}'` : "null"})
   on conflict (service) do update set state = excluded.state, facts = excluded.facts, checked_at = excluded.checked_at, last_success_at = excluded.last_success_at, last_error_at = excluded.last_error_at, last_error = excluded.last_error returning service`);
const ERROR = "AccessDenied (HTTP 403): the server's role may not read the bucket (Sample)";
// Not before a 5-minute mark that would fall inside the walk's first part (the stale row below is older than the job's run).
const toMark = 300_000 - (Date.now() % 300_000); if (toMark < 90_000) await new Promise((r) => setTimeout(r, toMark + 5_000));
put("email", "WORKING", { adapter: "Amazon SES", region: "ca-central-1", productionAccess: "Yes" });
put("files", "NOT_WORKING", { adapter: "Amazon S3", region: "ca-central-1" }, { success: "now() - interval '2 hours'", errorAt: AHEAD, error: ERROR });
put("ai", "STAND_IN", { adapter: "Stub runs (live AI is off on this copy)" });
put("e-signing", "NOT_SET_UP", { adapter: "Fake signing (nothing is sent to sign)" }, { success: null });
put("virus-scan", "STAND_IN", { adapter: "Local test scan (EICAR test file only)" }, { checked: "now() - interval '20 minutes'", success: "now() - interval '20 minutes'" });
// "Not checked yet": no row for the jobs service (this copy started minutes ago, so it is not out of date yet).
sql(`delete from plat_system_integration where service = 'jobs' returning service`);
const listed = (await api(tOwner, I)).body?.items as { service: string; state: string | null; stateWords: string; stale: boolean; whatToDo: string | null; lastError: { words: string } | null }[];
const byService = Object.fromEntries(listed.map((x) => [x.service, x]));
ok("PF-119 setup: the API answers the Sample states (Working, Not working, Stand-in, Not set up, Not checked yet, out of date)",
  byService.email?.state === "WORKING" && byService.files?.state === "NOT_WORKING" && byService.ai?.state === "STAND_IN" && byService["e-signing"]?.state === "NOT_SET_UP"
    && byService.jobs?.state === null && byService["virus-scan"]?.stale === true, listed.map((x) => `${x.service}:${x.state}:${x.stale}`));

const browser: Browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
const errors: string[] = [];
const ctxAs = async (token: string, width = 1440, height = 900): Promise<BrowserContext> => {
  const c = await browser.newContext({ viewport: { width, height }, colorScheme: "light", reducedMotion: "reduce", deviceScaleFactor: 1, timezoneId: "UTC", locale: "en-GB" });
  await c.addInitScript(([k, x]) => sessionStorage.setItem(k, JSON.stringify({ token: x, expiresAt: Date.now() + 3_600_000 })), [SESSION_KEY, token] as const);
  return c;
};
const pageIn = async (c: BrowserContext) => { const p = await c.newPage(); p.on("pageerror", (e) => errors.push(String(e))); return p; };
const axe = async (p: Page) => (await p.waitForTimeout(300), await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0]?.target}`);
const row = (p: Page, s: string) => p.locator(`[data-int-row="${s}"]`);
const words = (p: Page, s: string) => row(p, s).locator("[data-int-state-words]").innerText().catch(() => "");
try {
  // ------------------------------------------------------------------------------------- I1 the Owner, from the menu
  const c = await ctxAs(tOwner), p = await pageIn(c);
  const sent: { method: string; url: string }[] = [];
  p.on("request", (r) => { if (r.url().includes("/api/")) sent.push({ method: r.method(), url: new URL(r.url()).pathname }); });
  await p.goto(`${BASE}/system/firms`);
  await p.getByRole("navigation", { name: "Console" }).getByRole("link", { name: "Integrations", exact: true }).click({ timeout: 15_000 });
  await p.locator("[data-int-list]").waitFor({ timeout: 15_000 });
  const h1 = await p.getByRole("heading", { level: 1 }).innerText();
  const rows = await p.locator("[data-int-row]").count();
  const shown = Object.fromEntries(await Promise.all(listed.map(async (x) => [x.service, await words(p, x.service)] as const)));
  const sameWords = listed.every((x) => shown[x.service] === x.stateWords);
  const icons = await p.locator("[data-int-row] [data-int-state-words]").evaluateAll((els) => els.filter((e) => e.previousElementSibling?.tagName.toLowerCase() === "svg" && e.previousElementSibling.getAttribute("aria-hidden") === "true").length);
  const all = new Set(Object.values(shown));
  ok("PF-119 I1 pass: the Owner opens Integrations from the menu; one row per service, each state in the API's own words with an icon beside it (the icon hidden from screen readers, the words read)",
    h1 === C.title && rows === listed.length && sameWords && icons === rows, { h1, rows, shown, icons });
  ok("PF-119 I1 pass: every state shows in words: Working, Not working, Stand-in on this copy, Not set up, Not checked yet",
    ["Working", "Not working", "Stand-in on this copy", "Not set up", "Not checked yet"].every((w) => all.has(w)), [...all]);
  const filesError = await row(p, "files").locator("[data-int-error]").innerText().catch(() => "");
  const filesTodo = await row(p, "files").locator("[data-int-todo]").innerText().catch(() => "");
  const filesSuccess = await row(p, "files").locator("[data-int-last-success]").innerText().catch(() => "");
  ok("PF-119 I1 pass: the Not working row shows its last error (time and words), its last success and what to do",
    filesError.includes(ERROR) && /UTC/.test(filesError) && filesTodo.includes(byService.files.whatToDo ?? "∅") && /UTC/.test(filesSuccess), { filesError, filesTodo, filesSuccess });
  const staleTodo = await row(p, "virus-scan").locator("[data-int-todo]").innerText().catch(() => "");
  ok("PF-119 I1 pass: a row whose checks stopped reads Not working with the out-of-date words and what to do",
    shown["virus-scan"] === "Not working" && staleTodo.includes(byService["virus-scan"].whatToDo ?? "∅"), { staleTodo });
  const todoOnWorking = await row(p, "email").locator("[data-int-todo]").count();
  const notWorkingWithoutTodo = await p.locator('[data-int-row]:not([data-int-state="WORKING"])').evaluateAll((els) => els.filter((e) => !e.querySelector("[data-int-todo]")).length);
  ok("PF-119 I1 fail: a Working row shows no what-to-do line, and no row that is not Working lacks one", todoOnWorking === 0 && notWorkingWithoutTodo === 0, { todoOnWorking, notWorkingWithoutTodo });
  const facts = await row(p, "email").locator("[data-int-facts]").innerText();
  ok("PF-119 I1 pass: the facts show in words and in the page's order (adapter, region, production access, last checked)", /Adapter\s+Amazon SES/.test(facts) && /Region\s+ca-central-1/.test(facts) && /Production access\s+Yes/.test(facts) && /Last checked/.test(facts)
    && facts.indexOf("Adapter") < facts.indexOf("Region") && facts.indexOf("Region") < facts.indexOf("Production access"), facts);
  await p.screenshot({ path: join(SHOTS, "part2-01-owner-1440.png"), fullPage: true });

  // ------------------------------------------------------------------------------------- I2 read-only
  const inputs = await p.locator("main input, main textarea, main select, main form, main [contenteditable=true], main [role=switch], main [role=checkbox]").count();
  const buttons = await p.locator("main button").allInnerTexts();
  ok("PF-119 I2 pass: nothing on the page is an input that changes a setting: no field, switch or form; the page's one button is Refresh",
    inputs === 0 && buttons.length === 1 && buttons[0].trim() === C.refresh, { inputs, buttons });

  // ------------------------------------------------------------------------------------- I3 Refresh re-reads, runs nothing
  const checkedBefore = sql(`select string_agg(service || '=' || checked_at::text, ',' order by service) from plat_system_integration where service <> 'files'`);
  put("files", "WORKING", { adapter: "Amazon S3", region: "ca-central-1" }, { errorAt: "now() - interval '1 minute'", error: ERROR });
  const getsBefore = sent.filter((r) => r.url === `/api${I}`).length;
  await p.locator("[data-int-refresh]").click();
  const refreshed = await p.locator('[data-int-row="files"][data-int-state="WORKING"]').waitFor({ timeout: 10_000 }).then(() => true, () => false);
  const said = await p.locator("[data-int-said]").innerText();
  const getsAfter = sent.filter((r) => r.url === `/api${I}`).length;
  const checkedAfter = sql(`select string_agg(service || '=' || checked_at::text, ',' order by service) from plat_system_integration where service <> 'files'`);
  const writes = sent.filter((r) => r.method !== "GET");
  ok("PF-119 I3 pass: Refresh reads the list again (one more GET) and shows the stored change: the files row now reads Working, its what-to-do line gone, its last error kept",
    refreshed && getsAfter === getsBefore + 1 && (await words(p, "files")) === "Working" && (await row(p, "files").locator("[data-int-todo]").count()) === 0
      && (await row(p, "files").locator("[data-int-error]").innerText()).includes(ERROR) && said.startsWith("List read again at"), { refreshed, getsBefore, getsAfter, said });
  ok("PF-119 I3 fail: Refresh runs no check (no other row's checked time moved) and the page sent nothing but GETs", checkedBefore === checkedAfter && writes.length === 0, { writes, checkedBefore, checkedAfter });

  // ------------------------------------------------------------------------------------- I5 keyboard and axe
  put("files", "NOT_WORKING", { adapter: "Amazon S3", region: "ca-central-1" }, { success: "now() - interval '2 hours'", errorAt: AHEAD, error: ERROR });
  await p.goto(`${BASE}${I}`); await p.locator("[data-int-list]").waitFor({ timeout: 15_000 });
  let reached = false;
  for (let n = 0; n < 40 && !reached; n++) { await p.keyboard.press("Tab"); reached = await p.evaluate(() => document.activeElement?.hasAttribute("data-int-refresh") ?? false); }
  // The store changes after the page read it (review r1 Nit 3), so only Enter's re-read can show Working.
  put("files", "WORKING", { adapter: "Amazon S3", region: "ca-central-1" }, { errorAt: "now() - interval '1 minute'", error: ERROR });
  const g0 = sent.filter((r) => r.url === `/api${I}`).length;
  const stillOld = (await p.locator('[data-int-row="files"]').getAttribute("data-int-state")) === "NOT_WORKING";
  if (reached) await p.keyboard.press("Enter");
  const keyed = reached && stillOld && await p.locator('[data-int-row="files"][data-int-state="WORKING"]').waitFor({ timeout: 10_000 }).then(() => true, () => false);
  const g1 = sent.filter((r) => r.url === `/api${I}`).length;
  ok("PF-119 I5 pass: keyboard only: Tab reaches Refresh and Enter reads the list again", reached && keyed && g1 === g0 + 1, { reached, stillOld, keyed, g0, g1 });
  const ax1440 = await axe(p);
  await p.setViewportSize({ width: 1024, height: 768 }); await p.waitForTimeout(200);
  const ax1024 = await axe(p);
  await p.screenshot({ path: join(SHOTS, "part2-02-owner-1024.png"), fullPage: true });
  ok("PF-119 I5 pass: axe-core WCAG 2.2 A/AA finds nothing at 1440 and 1024", ax1440.length === 0 && ax1024.length === 0, { ax1440, ax1024 });
  await c.close();

  // ------------------------------------------------------------------------------------- I4 keys (SA8-D15)
  const cs = await ctxAs(tSup), ps = await pageIn(cs);
  await ps.goto(`${BASE}${I}`);
  const supSees = await ps.locator("[data-int-list]").waitFor({ timeout: 15_000 }).then(() => true, () => false);
  ok("PF-119 I4 pass: a Support member (SA8-D15: Owner, Admin, Support) reads the page", supSees && (await api(tSup, I)).status === 200);
  await cs.close();
  const cb = await ctxAs(tBill), pb = await pageIn(cb);
  await pb.goto(`${BASE}/system/firms`);
  const billNav = await pb.getByRole("navigation", { name: "Console" }).getByRole("link").first().waitFor({ timeout: 15_000 }).then(() => true, () => false);
  const billMenu = billNav ? await pb.getByRole("navigation", { name: "Console" }).getByRole("link").allInnerTexts() : [];
  await pb.goto(`${BASE}${I}`);
  const refusedWords = await pb.locator("[data-int-refused]").innerText({ timeout: 15_000 }).catch(() => "");
  const billApi = await api(tBill, I);
  ok("PF-119 I4 fail: a Billing operations member, without system/integration:view, has no Integrations in the menu, reads the no-key words and no list, and the API answers 403",
    billNav && billMenu.length > 0 && !billMenu.includes("Integrations") && refusedWords === NOT_YOURS && (await pb.locator("[data-int-list]").count()) === 0 && billApi.status === 403, { billMenu, refusedWords, status: billApi.status });
  await cb.close();
  ok("PF-119: no page error during the walk", errors.length === 0, errors.slice(0, 5));
} finally {
  await browser.close();
}
process.exit(summary() ? 1 : 0);
