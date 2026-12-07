// PF-115 part 2 (R1.115; concept screens/PF-115/concept-part2.md SR-1 to SR-7, §8; BACKLOG row PF-115 "Part 2"): our console's
// Security settings walked in a browser on an isolated copy (its own database and port, never :4400), each step checked
// against the API underneath, a pass and a fail each:
//   S1  add a domain (SR-1): pass adds it marked New; fail: not a domain, a duplicate (the server's words), nothing sent;
//   S3  save (SR-3): fail without a reason (no version); pass with one (version N first, "Saved as version N", get's value);
//       fail SAME_VALUE (add then remove: "Nothing changed", no version); fail a 5xx (Retry, nothing lost) then pass on Retry;
//       fail a stale version (someone else saved meanwhile: the stale words, nothing written by the page);
//   S2  remove (SR-2): pass removes one and saves; fail: the last domain has no Remove and says why;
//   S5  revert (SR-5, §8 M2): fail without a reason; pass to version 1 writes a new version with 1's value and "Reverted to
//       version 1", older versions unchanged; a version holding the current value offers no Revert; the auto-logout key
//       reverts the same way;
//   SU  step-up (§8 M1; SA-7-10): a save refused for an old sign-in gets "Confirm it's you" with the person's own email; after it the same
//       change is saved and the typed domain kept;
//   S7  a stored value failing its rules (written straight in the copy's database) is flagged to the Owner and to Support;
//   S6  read-only (SR-6; SA-12-27): Support sees values and versions as text, no form, no Revert; Support's direct PUT is 403;
//   A   keyboard only (add, reason, save) and axe-core WCAG 2.2 A/AA 0 at 1440 and 1024 (page, revert dialog, Support's page).
// Sample staff and domains only; US$0, no model call; live AI off. Screenshots (deviceScaleFactor 1) in
// product/screens/PF-115/screenshots/. The step-up: one stubbed answer only, the server's own 401 STEP_UP_REQUIRED words to
// the first save (a test cannot wait 5 minutes, as check_pf6_staff_browser.ts); part 1's check_pf115_registry.ts proves the
// server refuses a sign-in 5:01 old. The sign-in again and the save after it are real.
// Run from prototype/:
//   zsh studio/tools/isolated.sh pf115b 4471 start AI_LIVE=off PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local && tsx studio/tests/check_pf115_registry_browser.ts 4471 xr_studio_pf115b
// (the form run-suites.sh reads; it starts and stops the copy itself. By hand, stop it after: isolated.sh pf115b 4471 stop)
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium, type Browser, type BrowserContext, type Page } from "playwright";
import { client, recorder } from "./runtime/api.ts";
import { SESSION_KEY } from "../web/src/modules/system/contract.ts";
import { SECURITY_COPY as C } from "../web/src/modules/system/security-settings-contract.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
import { repoPath } from "../engine/repo-paths.ts"; // clean-up stage 5: paths outside the studio through packages/repo-paths
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const [PORT, DBNAME] = [Number(process.argv[2] ?? 4471), process.argv[3] ?? "xr_studio_pf115b"];
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`;
const SHOTS = repoPath("product", "screens", "PF-115", "screenshots"); mkdirSync(SHOTS, { recursive: true });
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

const DOM = "staff.approved_email_domains", AUTO = "staff.auto_logout";
// ------------------------------------------------------------------------------------------------ setup (Sample)
await api(null, "/session");   // waits for the copy's start-up
seedStaff("owner.pf115b@expatready.example.com", "Owner (Sample)", "platform-owner");
seedStaff("support.pf115b@expatready.example.com", "Support only (Sample)", "platform-support");
const tOwner = await ourToken("owner.pf115b@expatready.example.com"), tSup = await ourToken("support.pf115b@expatready.example.com");
const read = async () => (await api(tOwner, "/system/platform-settings")).body?.settings as { key: string; version: number; value: unknown; valid: boolean; versions: { version: number; value: unknown; revertOf: number | null; reason: string }[] }[] ?? stop("the registry list is not readable");
const setting = async (k: string) => (await read()).find((s) => s.key === k)!;
const start = await setting(DOM);
if (!start) stop("no staff.approved_email_domains on this copy (PF-115 part 1's migration)");
const RUN = Date.now().toString(36), D1 = `r${RUN}.expatready.ca`, D2 = `s${RUN}.expatready.ca`, D3 = `t${RUN}.expatready.ca`, D4 = `k${RUN}.expatready.ca`, D5 = `u${RUN}.expatready.ca`;
const firstValue = JSON.stringify(start.versions[start.versions.length - 1].value);

const browser: Browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
const errors: string[] = [];
const ctxAs = async (token: string, width = 1440, height = 900, timezoneId = "UTC"): Promise<BrowserContext> => {
  const c = await browser.newContext({ viewport: { width, height }, colorScheme: "light", reducedMotion: "reduce", deviceScaleFactor: 1, timezoneId, locale: "en-GB" });
  await c.addInitScript(([k, x]) => sessionStorage.setItem(k, JSON.stringify({ token: x, expiresAt: Date.now() + 3_600_000 })), [SESSION_KEY, token] as const);
  return c;
};
const pageIn = async (c: BrowserContext) => { const p = await c.newPage(); p.on("pageerror", (e) => errors.push(String(e))); return p; };
const axe = async (p: Page) => (await p.waitForTimeout(300), await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0]?.target}`);
const sec = (p: Page, k: string) => p.locator(`[data-section="${k}"]`);
const field = (p: Page, f: string) => p.locator(`[data-field="${f}"]`);
const open = async (p: Page) => { await p.goto(`${BASE}/system/security`); await p.locator("[data-security-page]").waitFor({ timeout: 30_000 }); };
const waitDone = (p: Page, words: string) => p.waitForFunction((w) => document.querySelector("[data-done]")?.textContent === w, words, { timeout: 15_000 }).then(() => true, () => false);
const add = async (p: Page, d: string) => { await field(p, "domain").fill(d); await p.locator("[data-add]").click(); };
const errOf = (p: Page, sel: string) => p.locator(sel).first().innerText({ timeout: 5_000 }).catch(() => "");
const fieldErr = (p: Page, f: string) => p.evaluate((name) => { const el = document.querySelector(`[data-field="${name}"]`); const id = el?.getAttribute("aria-describedby"); return el?.getAttribute("aria-invalid") === "true" ? (id ? id.split(" ").map((x) => document.getElementById(x)?.textContent ?? "").join(" ") : "invalid") : ""; }, f);

try {
  const co = await ctxAs(tOwner), po = await pageIn(co);
  await open(po);
  const v0 = (await setting(DOM)).version;
  ok("PF-115 S0 pass: the Owner's Security settings page opens with both sections, the domains form and the versions",
    (await sec(po, DOM).count()) === 1 && (await sec(po, AUTO).count()) === 1 && (await po.locator("[data-domains-form]").count()) === 1 && (await po.locator(`[data-versions="${DOM}"] [data-version]`).count()) >= 1);
  ok("PF-115 S0 pass: the menu offers Security settings (Platform group) and the heading says so",
    (await po.getByRole("navigation", { name: "Console" }).getByRole("link", { name: "Security settings" }).count()) === 1 && (await po.getByRole("heading", { level: 1 }).innerText()) === C.title);

  // ------------------------------------------------------------------------------------ S1 add a domain
  await add(po, "Not A Domain");
  const e1 = await fieldErr(po, "domain");
  await add(po, start.value && Array.isArray(start.value) ? String(start.value[0]) : "expatready.com");
  const e2 = await fieldErr(po, "domain");
  ok("PF-115 S1 fail (SR-1): 'Not A Domain' and a domain already listed are refused under the field in the server's words, nothing added",
    e1.includes("lower-case domain name") && e2.includes("Each domain once.") && (await po.locator("[data-new]").count()) === 0, { e1, e2 });
  await add(po, D1);
  ok("PF-115 S1 pass (SR-1): a new domain is listed, marked New and 'Not saved yet', nothing written yet",
    (await po.locator(`[data-domain="${D1}"] [data-new]`).count()) === 1 && (await po.locator("[data-not-saved]").count()) === 1 && (await setting(DOM)).version === v0);

  // ------------------------------------------------------------------------------------ S3 save
  await po.locator("[data-save]").click();
  const eR = await fieldErr(po, "reason");
  ok("PF-115 S3 fail (SR-3): Save without a reason is refused under the reason field, no version written", !!eR && (await setting(DOM)).version === v0, eR);
  await field(po, "reason").fill("Sample: the Canadian office's domain");
  await po.locator("[data-save]").click();
  const saved1 = await waitDone(po, C.saved(v0 + 1));
  const s1 = await setting(DOM);
  const topV = await po.locator(`[data-versions="${DOM}"] [data-version]`).first().getAttribute("data-version");
  ok("PF-115 S3 pass (SR-3, SR-4): with a reason it saves as the next version, listed first and Current, the focus on the status line; the registry holds the new list",
    saved1 && s1.version === v0 + 1 && JSON.stringify(s1.value).includes(D1) && topV === String(v0 + 1) && (await po.locator(`[data-version="${v0 + 1}"] [data-current]`).count()) === 1
    && (await po.evaluate(() => document.activeElement?.hasAttribute("data-done") ?? false)), { saved1, version: s1.version, topV });
  await po.screenshot({ path: join(SHOTS, "part2-01-saved-1440.png"), fullPage: true });

  // SAME_VALUE: add then remove → the list equals the current one, the server says nothing changed
  await add(po, D2); await po.locator(`[data-domain="${D2}"] [data-remove]`).click();
  await field(po, "reason").fill("Sample: nothing really changes");
  await po.locator("[data-save]").click();
  const same = await errOf(po, "[data-save-error]");
  ok("PF-115 S3 fail (409 SAME_VALUE): a list equal to the current one says 'Nothing changed' and writes no version", same === C.same && (await setting(DOM)).version === v0 + 1, same);

  // 5xx: the save is answered 500 once → Retry, nothing lost; Retry saves
  await open(po);
  await add(po, D2); await field(po, "reason").fill("Sample: a second office");
  let failOnce = true;
  await po.route("**/api/system/platform-settings/staff.approved_email_domains", async (r) => { if (failOnce && r.request().method() === "PUT") { failOnce = false; await r.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ title: "Internal error", detail: "Sample outage" }) }); } else await r.continue(); });
  await po.locator("[data-save]").click();
  const e500 = await errOf(po, "[data-save-error]");
  const kept = (await po.locator(`[data-domain="${D2}"]`).count()) === 1 && (await field(po, "reason").inputValue()) === "Sample: a second office";
  ok("PF-115 S3 fail (a 5xx): 'Could not save', Retry offered, the list and the reason kept, no version", e500 === C.saveFailed && (await po.locator("[data-retry]").count()) === 1 && kept && (await setting(DOM)).version === v0 + 1, { e500, kept });
  await po.locator("[data-retry]").click();
  ok("PF-115 S3 pass (Retry): the same change saves on Retry", await waitDone(po, C.saved(v0 + 2)) && JSON.stringify((await setting(DOM)).value).includes(D2));
  await po.unroute("**/api/system/platform-settings/staff.approved_email_domains");

  // stale: someone else saves meanwhile
  await open(po);
  await add(po, D3); await field(po, "reason").fill("Sample: a third office");
  const other = await api(tOwner, `/system/platform-settings/${DOM}`, "PUT", { value: [...((await setting(DOM)).value as string[]), D4], expectedVersion: v0 + 2, reason: "Sample: another Owner's change" });
  await po.locator("[data-save]").click();
  const st = await errOf(po, "[data-save-error]");
  const afterStale = await setting(DOM);
  ok("PF-115 S3 fail (409 STALE_VERSION): someone else's save meanwhile → the stale words, the typed domain kept, nothing written by the page",
    other.status === 200 && st === C.stale && (await po.locator(`[data-domain="${D3}"]`).count()) === 1 && afterStale.version === v0 + 3 && !JSON.stringify(afterStale.value).includes(D3), { other: other.status, st, version: afterStale.version });
  const flaggedTheirs = await po.locator("[data-theirs] li", { hasText: D4 }).locator("[data-would-remove]").count();
  await po.locator("[data-save]").click();
  await po.waitForTimeout(800);
  const again = await setting(DOM);
  ok("PF-115 S3 fail (review I-1, breaker M1): after the stale words their list shows beside mine with their domain marked; a second Save is refused again and never removes their change",
    flaggedTheirs === 1 && (await errOf(po, "[data-save-error]")) === C.stale && again.version === v0 + 3 && JSON.stringify(again.value).includes(D4), { flaggedTheirs, version: again.version });
  await po.locator("[data-load-theirs]").click();
  ok("PF-115 S3 pass (SR-3): 'Load their version' shows their list, my unsaved domain dropped, nothing written",
    (await po.locator(`[data-domain="${D4}"]`).count()) === 1 && (await po.locator(`[data-domain="${D3}"]`).count()) === 0 && (await po.locator("[data-stale]").count()) === 0 && (await setting(DOM)).version === v0 + 3);

  // ------------------------------------------------------------------------------------ S2 remove
  await open(po);
  await po.getByRole("button", { name: C.remove(D4) }).click();
  await field(po, "reason").fill("Sample: that office closed");
  await po.locator("[data-save]").click();
  const removed = await waitDone(po, C.saved(v0 + 4));
  ok("PF-115 S2 pass (SR-2): one domain removed and saved; the registry no longer holds it", removed && !JSON.stringify((await setting(DOM)).value).includes(D4));

  // ------------------------------------------------------------------------------------ S5 revert (domains)
  const before = (await setting(DOM)).versions.map((v) => JSON.stringify(v));
  await add(po, D3);
  await po.locator('[data-revert="1"]').click();
  await po.getByRole("dialog").waitFor({ timeout: 10_000 });
  ok("PF-115 S5 pass (breaker m1): with an unsaved list, the revert dialog says those changes are dropped", (await errOf(po, "[data-revert-unsaved]")) === C.revertDropsUnsaved);
  const axeDialog = await axe(po);
  await po.locator("[data-revert-submit]").click();
  const eRev = await fieldErr(po, "revert-reason");
  ok("PF-115 S5 fail (SR-5): Revert without a reason is refused under the field, no version written", !!eRev && (await setting(DOM)).version === v0 + 4, eRev);
  await field(po, "revert-reason").fill("Sample: back to the go-live list");
  await po.screenshot({ path: join(SHOTS, "part2-02-revert-dialog-1440.png") });
  await po.locator("[data-revert-submit]").click();
  const rv = await waitDone(po, C.reverted(v0 + 5, 1));
  const after = await setting(DOM);
  const kept1 = before.every((b) => after.versions.some((v) => JSON.stringify(v) === b));
  ok("PF-115 S5 pass (SR-5): Revert to version 1 writes the next version with version 1's value and 'Reverted to version 1'; every earlier version unchanged",
    rv && after.version === v0 + 5 && JSON.stringify(after.value) === firstValue && after.versions[0].revertOf === 1 && kept1
    && (await po.locator(`[data-version="${v0 + 5}"] [data-revert-of="1"]`).count()) === 1, { rv, version: after.version, kept1 });
  ok("PF-115 S5 pass (SR-5, review N-1): after the revert the focus is on the new version's heading", await po.waitForFunction((n) => document.activeElement?.closest(`[data-version="${n}"]`) !== null && document.activeElement?.hasAttribute("data-version-heading"), v0 + 5, { timeout: 6_000 }).then(() => true, () => false));
  ok("PF-115 S5 fail (§8 M2): a version holding the current value (version 1 now) offers no Revert; an older different one does",
    (await po.locator('[data-revert="1"]').count()) === 0 && (await po.locator(`[data-revert="${v0 + 4}"]`).count()) === 1);
  // S2 fail: the go-live list has one domain: no Remove, and the page says why
  ok("PF-115 S2 fail (SR-2): the last domain has no Remove and the page says 'Keep at least one approved domain.'",
    (await po.locator("[data-domain-row] [data-remove]").count()) === 0 && (await errOf(po, "[data-keep-one]")) === C.keepOne);

  // ------------------------------------------------------------------------------------ S5 revert (auto-logout)
  const a0 = await setting(AUTO);
  const putA = await api(tOwner, `/system/platform-settings/${AUTO}`, "PUT", { value: { idleMinutes: 45, absoluteMinutes: 720, mode: "ENFORCED" }, expectedVersion: a0.version, reason: "Sample: a shorter idle time" });
  await open(po);
  const autoNow = await errOf(po, "[data-auto-logout-now]");
  await po.locator(`[data-versions="${AUTO}"] [data-revert="1"]`).click();
  await field(po, "revert-reason").fill("Sample: back to the go-live policy");
  await po.locator("[data-revert-submit]").click();
  const ra = await waitDone(po, C.reverted(a0.version + 2, 1));
  const a2 = await setting(AUTO);
  ok("PF-115 S5 pass (Question 2): the auto-logout reverts the same way: the new version holds version 1's 60 min, 12 h, Enforced",
    putA.status === 200 && autoNow === "45 min idle · 12 h · Enforced" && ra && JSON.stringify(a2.value) === JSON.stringify(a0.versions[a0.versions.length - 1].value) && a2.versions[0].revertOf === 1
    && (await errOf(po, "[data-auto-logout-now]")) === "60 min idle · 12 h · Enforced", { put: putA.status, autoNow, ra, value: a2.value });

  // ------------------------------------------------------------------------------------ A keyboard only, axe at 1440 and 1024
  await open(po);
  await po.locator("h1").click();
  const vk = (await setting(DOM)).version + 1;
  const tabTo = async (sel: string) => { for (let i = 0; i < 80; i++) { await po.keyboard.press("Tab"); if (await po.evaluate((s) => document.activeElement?.matches(s) ?? false, sel)) return true; } return false; };
  const k1 = await tabTo('[data-field="domain"]'); await po.keyboard.type(D5); await po.keyboard.press("Enter");
  const k2 = await tabTo('[data-field="reason"]'); await po.keyboard.type("Sample: typed with the keyboard only");
  const k3 = await tabTo("[data-save]"); await po.keyboard.press("Enter");
  const kOk = k1 && k2 && k3 && await waitDone(po, C.saved(vk)) && JSON.stringify((await setting(DOM)).value).includes(D5);
  ok("PF-115 A pass: keyboard only, the Owner adds a domain (Enter), writes a reason and saves", kOk, { k1, k2, k3 });
  const ax1440 = await axe(po);
  await po.setViewportSize({ width: 1024, height: 800 });
  const ax1024 = await axe(po);
  await po.screenshot({ path: join(SHOTS, "part2-03-owner-1024.png"), fullPage: true });
  ok("PF-115 A pass: axe-core WCAG 2.2 A/AA finds nothing on the Owner's page at 1440 and 1024 and with the revert dialog open",
    ax1440.length === 0 && ax1024.length === 0 && axeDialog.length === 0, { ax1440, ax1024, axeDialog });
  await co.close();

  // ------------------------------------------------------------------------------------ SU step-up
  const cs = await ctxAs(tOwner), pu = await pageIn(cs);
  await open(pu);
  const words = "This change needs a sign-in in the last 5 minutes.";   // the guard's own sentence ends so (guard.ts)
  let askOnce = true;
  await pu.route("**/api/system/platform-settings/staff.approved_email_domains", async (r) => { if (askOnce && r.request().method() === "PUT") { askOnce = false; await r.fulfill({ status: 401, contentType: "application/json", body: JSON.stringify({ title: "Confirm it's you", detail: `Confirm it's you: sign in again, then try once more. ${words}`, code: "STEP_UP_REQUIRED" }) }); } else await r.continue(); });
  const vs = (await setting(DOM)).version;
  await add(pu, D2.replace(/^s/, "v")); await field(pu, "reason").fill("Sample: after confirming it's me");
  await pu.locator("[data-save]").click();
  const asked = await pu.locator("[data-sign-in-again]").waitFor({ timeout: 10_000 }).then(() => true, () => false);
  const email = await errOf(pu, "[data-step-up-email]"), saidWhy = (await errOf(pu, "[data-step-up-words]")).endsWith(words);
  const nothingYet = (await setting(DOM)).version === vs;
  ok("PF-115 SU fail (SA-7-10): a save refused for an old sign-in (401 STEP_UP_REQUIRED) gets 'Confirm it's you' with the person's own email (read-only), nothing written, the session kept",
    asked && saidWhy && email === "owner.pf115b@expatready.example.com" && nothingYet && (await pu.locator("[data-system-sign-in]").count()) === 0 && (await pu.locator(`[data-field="step-up-email"]`).count()) === 0, { asked, saidWhy, email, nothingYet });
  await pu.locator("[data-sign-in-again]").click();
  const su = await waitDone(pu, C.saved(vs + 1));
  ok("PF-115 SU pass (§8 M1): after signing in again the same change is saved with the typed domain and reason",
    su && JSON.stringify((await setting(DOM)).value).includes(D2.replace(/^s/, "v")) && (await setting(DOM)).versions[0].reason === "Sample: after confirming it's me", su);
  await cs.close();

  // ------------------------------------------------------------------------------------ S7 a stored value failing its rules
  const vb = (await setting(DOM)).version;
  sql(`insert into plat_setting_version (id, key, version, value, changed_by, changed_by_name, reason) values (gen_random_uuid(), '${DOM}', ${vb + 1}, '["NOT.A.Domain"]', 'staff:sample-direct-write', 'Direct write (Sample)', 'Sample: written past the service')`);
  const co2 = await ctxAs(tOwner), po2 = await pageIn(co2);
  await open(po2);
  const flagged = await errOf(po2, `[data-invalid="${DOM}"]`);
  ok("PF-115 S7 fail (SR-7): a stored value failing its rules is flagged to the Owner with 'save a correct one or revert'", (await setting(DOM)).valid === false && flagged === C.invalidOwner, flagged);
  await po2.locator(`[data-revert="${vb}"]`).click();
  await field(po2, "revert-reason").fill("Sample: undo the bad write");
  await po2.locator("[data-revert-submit]").click();
  const fixed = await waitDone(po2, C.reverted(vb + 2, vb));
  ok("PF-115 S7 pass (SR-7): reverting to the last good version clears the flag", fixed && (await setting(DOM)).valid === true && (await po2.locator(`[data-invalid="${DOM}"]`).count()) === 0, fixed);
  await co2.close();

  // ------------------------------------------------------------------------------------ S6 read-only (Support)
  sql(`insert into plat_setting_version (id, key, version, value, changed_by, changed_by_name, reason) values (gen_random_uuid(), '${AUTO}', ${(await setting(AUTO)).version + 1}, '{"idleMinutes": 0, "absoluteMinutes": 720, "mode": "ENFORCED"}', 'staff:sample-direct-write', 'Direct write (Sample)', 'Sample: written past the service')`);
  const cr = await ctxAs(tSup, 1440, 900, "Asia/Kolkata"), pr = await pageIn(cr);
  await open(pr);
  const local = await errOf(pr, "[data-local-time]");
  ok("PF-115 S4 pass (SR-4, review I-2): a reader outside UTC sees each version's time in UTC with their own time beside it", /UTC/.test(await pr.locator(`[data-versions="${DOM}"] [data-version] time`).first().innerText()) && local.includes("your time") && /GMT\+5:30|IST/.test(local), local);
  const cu = await ctxAs(tSup), pu2 = await pageIn(cu); await open(pu2);
  ok("PF-115 S4 fail (SR-4): a reader on UTC gets no second time", (await pu2.locator("[data-local-time]").count()) === 0); await cu.close();
  const ro = (await pr.locator("[data-domains-form]").count()) === 0 && (await pr.locator("[data-revert]").count()) === 0 && (await pr.locator("input").count()) === 0
    && (await errOf(pr, "[data-owner-only]")) === C.ownerOnly && (await pr.locator(`[data-versions="${DOM}"] [data-version]`).count()) >= 2;
  const supFlag = await errOf(pr, `[data-invalid="${AUTO}"]`);
  ok("PF-115 S6 pass (SR-6, SR-7): Support sees the values and versions as text, no input, no Revert, 'Only a Platform Owner changes this.', and the flag without 'save or revert'",
    ro && supFlag === C.invalidReader, { ro, supFlag });
  const cur = await setting(DOM);
  const sPut = await api(tSup, `/system/platform-settings/${DOM}`, "PUT", { value: [...(cur.value as string[]), "x.example.com"], expectedVersion: cur.version, reason: "Sample: Support tries" });
  const sRev = await api(tSup, `/system/platform-settings/${DOM}/revert`, "POST", { version: 1, expectedVersion: cur.version, reason: "Sample: Support tries" });
  ok("PF-115 S6 fail (SA-12-27): Support's direct change and revert are 403 in words; nothing written", sPut.status === 403 && sRev.status === 403 && (await setting(DOM)).version === cur.version, { put: sPut.status, rev: sRev.status });
  const axS = await axe(pr);
  await pr.setViewportSize({ width: 1024, height: 800 });
  const axS1024 = await axe(pr);
  await pr.screenshot({ path: join(SHOTS, "part2-04-support-1024.png"), fullPage: true });
  ok("PF-115 A pass: axe-core finds nothing on Support's read-only page at 1440 and 1024", axS.length === 0 && axS1024.length === 0, { axS, axS1024 });
  await cr.close();

  ok("PF-115 no page errors in the browser", errors.length === 0, errors.slice(0, 3));
} finally {
  await browser.close();
}
process.exit(summary() ? 1 : 0);
