// PF-116 part 2 (R1.116; concept screens/PF-116/concept-part2.md §8, §9; BACKLOG row PF-116 "Part 2"; WCAG 2.2 SC 2.2.1): our
// staff's auto-logout walked in a browser on an isolated copy (its own database and port, never :4400), each step checked
// against the API and the session row underneath, a pass and a fail each. Two clocks are faked: the server's by moving the
// session row's last_active_at / started_at back in the copy's database, the browser's with Playwright's page.clock; the
// console is never reloaded after a move (its own re-read is fired: visibilitychange, or its timers run forward).
//   I   sign-in (B1): the card signs in by keyboard and keeps the long "stay" token (no one-hour token);
//   BG  background reads (x-xr-background: 1) never move the row; a person's request does;
//   W   the warning (SR-1, SR-2): shows 2 minutes before the idle end, alertdialog, Stay focused, countdown; Stay (Enter)
//       moves the row and closes it, focus back; ignored → the idle sign-out at the end, the card with the server's idle words;
//       fail closed (M2): the end read failing ends the session here with the idle words; Stay after the server ended it →
//       the card; Escape = Stay;
//   P   input (M7): a key after the ping interval moves the row; a mouse move does not;
//   M   the 12-hour end (SR-4, round 3 M2): the alert at 2 minutes (no Stay), the band after it; past it the card with the
//       12-hour words;
//   F   the Owner's form (SR-6): a bad value is refused in the server's words (nothing written); a good one saves as the next
//       version, listed first; Save with nothing changed says so; a stale version shows theirs; the step-up keeps the form;
//   R   Support (SR-7): the values and versions as text, no form; its direct PUT is 403 in words;
//   A   keyboard only, axe-core WCAG 2.2 A/AA 0 at 1440 and 1024 (the page, the warning, the 12-hour alert).
// Sample staff only; US$0, no model call; live AI off. Screenshots (deviceScaleFactor 1) in product/screens/PF-116/screenshots/.
// The step-up: one stubbed answer only, the server's own 401 STEP_UP_REQUIRED words to the first save (a test cannot wait 5
// minutes, as check_pf115_registry_browser.ts); part 1's check_pf116_staff_timeout.ts proves the server's 5:00 / 5:01.
// Run from prototype/:
//   zsh studio/tools/isolated.sh pf116b 4473 start AI_LIVE=off PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local && tsx studio/tests/check_pf116_staff_timeout_browser.ts 4473 xr_studio_pf116b
// (the form run-suites.sh reads; it starts and stops the copy itself. By hand, stop it after: isolated.sh pf116b 4473 stop)
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium, type Browser, type BrowserContext, type Page } from "playwright";
import { client, recorder } from "./runtime/api.ts";
import { AUTO_LOGOUT_COPY as A } from "../web/src/modules/system/auto-logout-contract.ts";
import { SECURITY_COPY as C } from "../web/src/modules/system/security-settings-contract.ts";
import { SESSION_KEY } from "../web/src/modules/system/contract.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
import { repoPath } from "../engine/repo-paths.ts"; // clean-up stage 5: paths outside the studio through packages/repo-paths
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const [PORT, DBNAME] = [Number(process.argv[2] ?? 4473), process.argv[3] ?? "xr_studio_pf116b"];
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`;
const SHOTS = repoPath("product", "screens", "PF-116", "screenshots"); mkdirSync(SHOTS, { recursive: true });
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

const AUTO = "staff.auto_logout", OWNER = "owner.pf116b@expatready.example.com", SUP = "support.pf116b@expatready.example.com";
// ------------------------------------------------------------------------------------------------ setup (Sample)
await api(null, "/session");   // waits for the copy's start-up
seedStaff(OWNER, "Owner (Sample)", "platform-owner");
seedStaff(SUP, "Support only (Sample)", "platform-support");
const tOwner = await ourToken(OWNER), tSup = await ourToken(SUP);
type Setting = { key: string; version: number; value: { idleMinutes: number; absoluteMinutes: number; mode: string }; versions: { version: number; value: unknown; reason: string }[] };
const setting = async () => ((await api(tOwner, "/system/platform-settings")).body?.settings as Setting[] ?? stop("the registry list is not readable")).find((s) => s.key === AUTO)!;
const start = await setting();
if (!start) stop("no staff.auto_logout on this copy (PF-115 part 1's migration)");
// A re-run on the same copy starts from the go-live policy (60, 720, ENFORCED).
if (start.value.idleMinutes !== 60 || start.value.absoluteMinutes !== 720 || start.value.mode !== "ENFORCED")
  await api(tOwner, `/system/platform-settings/${AUTO}`, "PUT", { value: { idleMinutes: 60, absoluteMinutes: 720, mode: "ENFORCED" }, expectedVersion: start.version, reason: "Sample: the check starts from go-live" });

const browser: Browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
const errors: string[] = [];
const ctx = async (width = 1440, height = 900): Promise<BrowserContext> => browser.newContext({ viewport: { width, height }, colorScheme: "light", reducedMotion: "reduce", deviceScaleFactor: 1, timezoneId: "UTC", locale: "en-GB" });
const pageIn = async (c: BrowserContext) => { const p = await c.newPage(); p.on("pageerror", (e) => errors.push(String(e))); await p.clock.install(); return p; };
const axe = async (p: Page) => (await p.waitForTimeout(300), await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0]?.target}`);
const warning = (p: Page) => p.locator("[data-session-warning]");
const card = (p: Page) => p.locator("[data-system-sign-in]");
const endedText = (p: Page) => p.locator("[data-system-sign-in-ended]").innerText({ timeout: 15_000 }).catch(() => "");
/** Signs in on the card by keyboard only; returns the session id the kept token names. */
const signIn = async (p: Page, email: string, path = "/system/security") => {
  if (!(await card(p).isVisible().catch(() => false))) await p.goto(`${BASE}${path}`);
  await card(p).waitFor({ timeout: 30_000 });
  await p.getByLabel("Work email").focus();
  await p.keyboard.type(email); await p.keyboard.press("Enter");
  await p.locator("[data-security-page]").waitFor({ timeout: 30_000 });
  await p.waitForLoadState("networkidle");
  return p.evaluate((k) => { const s = JSON.parse(sessionStorage.getItem(k) ?? "{}") as { token?: string; expiresAt?: number }; const body = JSON.parse(atob((s.token ?? "..").split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))) as { sid?: string; exp?: number; iat?: number }; return { sid: body.sid ?? "", ttl: (body.exp ?? 0) - (body.iat ?? 0) }; }, SESSION_KEY);
};
const row = (sid: string) => { const [last, startedAt, ended] = sql(`select (extract(epoch from last_active_at) * 1000)::bigint || '|' || (extract(epoch from started_at) * 1000)::bigint || '|' || coalesce(ended_code, '') from plat_system_session where id = '${sid}'`).split("|"); return { last: Number(last), started: Number(startedAt), ended }; };
const idleAgo = (sid: string, ms: number) => sql(`update plat_system_session set started_at = least(started_at, now() - interval '${ms} milliseconds' - interval '1 hour'), last_active_at = now() - interval '${ms} milliseconds' where id = '${sid}' returning id`);   // the start before the last activity (the table's check)
const startedAgo = (sid: string, ms: number) => sql(`update plat_system_session set started_at = now() - interval '${ms} milliseconds', last_active_at = now() where id = '${sid}' returning id`);
const reread = (p: Page) => p.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
const focused = (p: Page, attr: string) => p.evaluate((a) => document.activeElement?.hasAttribute(a) ?? false, attr);

try {
  // ---------------------------------------------------------------------------------------- I, BG sign-in and background reads
  const c1 = await ctx(), p1 = await pageIn(c1);
  const marks: { path: string; bg: string | null; method: string }[] = [];
  p1.on("request", (r) => { const u = new URL(r.url()); if (u.pathname.startsWith("/api/system/")) marks.push({ path: u.pathname, bg: r.headers()["x-xr-background"] ?? null, method: r.method() }); });
  const s1 = await signIn(p1, OWNER);
  ok("PF-116 I pass (B1): the card signs in by keyboard and keeps the stay token (past 12 hours, not the door's hour), naming a session",
    !!s1.sid && s1.ttl > 12 * 3600, s1);
  const clockReads = marks.filter((m) => m.path === "/api/system/session" && m.method === "GET"), polls = marks.filter((m) => m.path === "/api/system/maintenance/indicator");
  ok("PF-116 BG pass: the console's own reads (the session clock, the maintenance band) carry x-xr-background: 1",
    clockReads.length >= 1 && clockReads.every((m) => m.bg === "1") && polls.every((m) => m.bg === "1"), { clockReads: clockReads.length, polls: polls.length });
  idleAgo(s1.sid, 10 * 60_000);
  const before = row(s1.sid).last;
  await reread(p1); await p1.waitForTimeout(800);
  ok("PF-116 BG fail: a background read leaves the idle clock where it was", row(s1.sid).last === before, { before, after: row(s1.sid).last });
  await p1.evaluate(async (k) => { const s = JSON.parse(sessionStorage.getItem(k)!) as { token: string }; await fetch("/api/system/me", { headers: { authorization: `Bearer ${s.token}` } }); }, SESSION_KEY);
  ok("PF-116 BG pass: a person's request moves the idle clock to now", row(s1.sid).last > before + 9 * 60_000);

  // ---------------------------------------------------------------------------------------- W the warning
  await p1.locator('[data-auto-logout-form] [data-al-field="reason"]').focus();
  idleAgo(s1.sid, 58 * 60_000 + 30_000);
  await reread(p1);
  await warning(p1).waitFor({ timeout: 10_000 });
  const wText = await warning(p1).innerText().catch(() => "");
  ok("PF-116 W pass (SR-1): 2 minutes before the idle end the warning shows: an alertdialog, the idle span in words, a countdown, Stay focused",
    (await warning(p1).getAttribute("role").catch(() => null)) === "alertdialog" && wText.includes(A.warnTitle) && wText.includes("after 1 hour without activity") && /Signing out in [01]:\d\d\./.test(wText) && (await focused(p1, "data-stay")), wText);
  const spokenAtOpen = await p1.waitForFunction(() => document.querySelector("[data-spoken]")?.textContent ?? "", undefined, { timeout: 5_000 }).then((h) => h.jsonValue());
  ok("PF-116 W pass (m1, breaker m7): the time left is spoken in words at open (the live region filled after it is in the page), not every second", /^Signing out in 1 minute \d+ seconds?\.$/.test(spokenAtOpen), spokenAtOpen);
  const cd1 = await p1.locator("[data-countdown]").innerText(); await p1.clock.runFor(3_000); const cd2 = await p1.locator("[data-countdown]").innerText();
  ok("PF-116 W pass: the countdown ticks", cd1 !== cd2, { cd1, cd2 });
  await p1.screenshot({ path: join(SHOTS, "part2-01-warning-1440.png") });
  const axW = await axe(p1);
  ok("PF-116 A pass: axe-core 0 with the warning open at 1440", axW.length === 0, axW);
  const beforeStay = row(s1.sid).last;
  await p1.keyboard.press("Enter");
  await warning(p1).waitFor({ state: "detached", timeout: 10_000 });
  ok("PF-116 W pass (SR-1): Stay signed in by keyboard keeps the session: the row's clock is now, the dialog closed, focus back on the reason field",
    row(s1.sid).last > beforeStay + 58 * 60_000 && (await warning(p1).count()) === 0 && (await p1.evaluate(() => document.activeElement?.getAttribute("data-al-field"))) === "reason");

  // Escape = Stay
  idleAgo(s1.sid, 58 * 60_000 + 30_000); await reread(p1); await warning(p1).waitFor({ timeout: 10_000 });
  await p1.keyboard.press("Escape"); await warning(p1).waitFor({ state: "detached", timeout: 10_000 });
  ok("PF-116 W pass (M5): Escape is Stay signed in (the row's clock moves; the dialog closes)", (await warning(p1).count()) === 0 && Date.now() - row(s1.sid).last < 60_000);

  // Ignored → the idle sign-out at the end
  idleAgo(s1.sid, 58 * 60_000 + 30_000); await reread(p1); await warning(p1).waitFor({ timeout: 10_000 });
  idleAgo(s1.sid, 60 * 60_000 + 1_000);
  await p1.clock.runFor(95_000);
  const w1 = await endedText(p1);
  ok("PF-116 W pass (SR-2, SR-5): ignored, the warning ends on the sign-in card with the server's idle words; the row is ended SESSION_IDLE; focus on the card's heading",
    w1 === "You were signed out after 1 hour without activity. Sign in again." && row(s1.sid).ended === "SESSION_IDLE" && (await p1.evaluate(() => document.activeElement?.id)) === "sys-sign-in", { w1, ended: row(s1.sid).ended });
  await p1.screenshot({ path: join(SHOTS, "part2-02-card-idle-1440.png") });
  ok("PF-116 W fail: no console page or data stays on screen after the sign-out", (await p1.locator("[data-security-page]").count()) === 0);

  // Fail closed: the end read fails
  const s2 = await signIn(p1, OWNER);
  idleAgo(s2.sid, 58 * 60_000 + 30_000); await reread(p1); await warning(p1).waitFor({ timeout: 10_000 });
  await p1.route("**/api/system/session", (r) => (r.request().method() === "GET" ? r.abort("internetdisconnected") : r.continue()));
  await p1.clock.runFor(95_000);
  const w2 = await endedText(p1);
  ok("PF-116 W fail (M2): the end read failing (network) ends the session here with the idle words, never leaves the page open",
    w2 === "You were signed out after 1 hour without activity. Sign in again." && (await p1.locator("[data-security-page]").count()) === 0, w2);
  await p1.unroute("**/api/system/session");

  // Breaker M1: the network lost long before the warning still reaches the warning and the end (the last answer, aged).
  await signIn(p1, OWNER);
  // Review I5: every read fails (the network is gone), the server's row is left as it is; no answer may be a 401.
  const answers401: string[] = []; const on401 = (r: import("playwright").Response) => { if (r.status() === 401) answers401.push(r.url()); }; p1.on("response", on401);
  await p1.route("**/api/**", (r) => (r.request().method() === "GET" ? r.abort("internetdisconnected") : r.continue()));
  await p1.clock.runFor(58 * 60_000 + 5_000);
  // The failed reads settle in real time after the fake clock has run on: wait for the warning (fails loudly by its false).
  const warnedOffline = await warning(p1).waitFor({ timeout: 15_000 }).then(() => true, () => false);
  await p1.clock.runFor(3 * 60_000);
  const w2b = await endedText(p1);
  ok("PF-116 W fail (breaker M1): with every session read failing from the start, the warning still shows on time and the session still ends with the idle words",
    warnedOffline && w2b === "You were signed out after 1 hour without activity. Sign in again." && (await p1.locator("[data-security-page]").count()) === 0 && answers401.length === 0, { warnedOffline, w2b, answers401 });
  p1.off("response", on401);
  await p1.unroute("**/api/**");

  // Stay after the server already ended it (a laptop slept past the end)
  const s3 = await signIn(p1, OWNER);
  idleAgo(s3.sid, 58 * 60_000 + 30_000); await reread(p1); await warning(p1).waitFor({ timeout: 10_000 });
  sql(`update plat_system_session set ended_at = now(), ended_code = 'SESSION_IDLE' where id = '${s3.sid}' returning id`);
  await p1.keyboard.press("Enter");
  const w3 = await endedText(p1);
  ok("PF-116 W fail: Stay after the server ended the session lands on the card with the idle words (no revival)", w3.includes("without activity") && row(s3.sid).ended === "SESSION_IDLE", w3);

  // ---------------------------------------------------------------------------------------- P input counts (M7)
  const s4 = await signIn(p1, OWNER);
  const stays: number[] = []; p1.on("request", (r) => { if (r.url().endsWith("/api/system/session/stay")) stays.push(Date.now()); });
  await p1.clock.runFor(5 * 60_000 + 1_000);
  idleAgo(s4.sid, 20 * 60_000); const pBefore = row(s4.sid).last;
  await p1.mouse.move(400, 400); await p1.mouse.move(600, 300); await p1.waitForTimeout(500);
  ok("PF-116 P fail (M7): a mouse move is not activity (no stay, the row's clock stays)", stays.length === 0 && row(s4.sid).last === pBefore, { stays: stays.length });
  await p1.locator('[data-auto-logout-form] [data-al-field="reason"]').focus();
  await p1.keyboard.type("a");
  await p1.waitForTimeout(800);
  ok("PF-116 P pass (M7): a key after the ping interval is the person's activity (one stay, the row's clock is now)", stays.length === 1 && row(s4.sid).last > pBefore + 19 * 60_000, { stays: stays.length });
  await p1.keyboard.type("b"); await p1.waitForTimeout(500);
  ok("PF-116 P pass: at most one ping per interval", stays.length === 1);
  await p1.locator('[data-auto-logout-form] [data-al-field="reason"]').fill("");

  // ---------------------------------------------------------------------------------------- M the 12-hour end
  startedAgo(s4.sid, 12 * 3_600_000 - 90_000); await reread(p1);
  const maxDlg = p1.locator("[data-max-end-dialog]");
  await maxDlg.waitFor({ timeout: 10_000 });
  const mText = await maxDlg.innerText().catch(() => "");
  ok("PF-116 M pass (SR-4, round 3 M2): 2 minutes before the 12-hour end an alertdialog says when it ends and that it cannot be extended; no Stay offered; no idle warning",
    (await maxDlg.getAttribute("role").catch(() => null)) === "alertdialog" && mText.includes(A.maxTitle) && mText.includes("UTC") && mText.includes("cannot be extended") && (await p1.locator("[data-stay]").count()) === 0 && (await warning(p1).count()) === 0, mText);
  const axM = await axe(p1);
  ok("PF-116 A pass: axe-core 0 with the 12-hour alert open at 1440", axM.length === 0, axM);
  await p1.screenshot({ path: join(SHOTS, "part2-03-twelve-hours-1440.png") });
  await p1.keyboard.press("Enter");
  await maxDlg.waitFor({ state: "detached", timeout: 5_000 });
  ok("PF-116 M pass: after 'I understand' the band stays on the page with the end time", (await maxDlg.count()) === 0 && (await p1.locator("[data-max-notice]").count()) === 1);
  startedAgo(s4.sid, 12 * 3_600_000 + 1_000); await reread(p1);
  const w4 = await endedText(p1);
  ok("PF-116 M fail: past the 12-hour end the card says so in the server's words; the row is ended SESSION_MAX_AGE",
    w4 === "You were signed out because you signed in more than 12 hours ago. Sign in again." && row(s4.sid).ended === "SESSION_MAX_AGE", w4);
  await c1.close();

  // ---------------------------------------------------------------------------------------- F the Owner's form
  const c2 = await ctx(), p2 = await pageIn(c2);
  await signIn(p2, OWNER);
  const v0 = (await setting()).version;
  const form = p2.locator("[data-auto-logout-form]"), f = (n: string) => form.locator(`[data-al-field="${n}"]`);
  ok("PF-116 F pass (SR-6): the Owner's form shows the current policy, the mode off production, a reason and Save",
    (await f("idle").inputValue()) === "60" && (await f("absolute").inputValue()) === "720" && (await f("mode").count()) === 1 && (await form.locator("[data-al-save]").count()) === 1
    && (await form.innerText()).includes("That is 12 hours."));
  // Keyboard only: Tab from the idle field through the form to Save.
  await f("idle").focus(); await p2.keyboard.press("Control+A"); await p2.keyboard.type("4");
  await f("reason").focus(); await p2.keyboard.type("Sample: shorter idle for the check");
  await form.locator("[data-al-save]").focus(); await p2.keyboard.press("Enter");
  const eIdle = await p2.evaluate(() => { const el = document.querySelector('[data-auto-logout-form] [data-al-field="idle"]'); const id = el?.getAttribute("aria-describedby"); return el?.getAttribute("aria-invalid") === "true" ? document.getElementById(id ?? "")?.textContent ?? "" : ""; });
  ok("PF-116 F fail (SR-6): idle 4 is refused under the field in the server's words, nothing written", eIdle === "At least 5 minutes." && (await setting()).version === v0, eIdle);
  await f("idle").fill("45");
  await form.locator("[data-al-save]").focus(); await p2.keyboard.press("Enter");
  const savedOk = await p2.waitForFunction((w) => document.querySelector("[data-done]")?.textContent === w, C.saved(v0 + 1), { timeout: 15_000 }).then(() => true, () => false);
  const s5 = await setting();
  const top = await p2.locator(`[data-versions="${AUTO}"] [data-version]`).first().innerText();
  ok("PF-116 F pass (SR-6, SR-8): a good value saves as the next version with its reason, listed first as Current with its values in words",
    savedOk && s5.version === v0 + 1 && s5.value.idleMinutes === 45 && s5.versions[0].reason === "Sample: shorter idle for the check" && top.includes("45 min idle · 12 h · Enforced") && top.includes(C.current), { savedOk, top });
  await p2.screenshot({ path: join(SHOTS, "part2-04-form-saved-1440.png"), fullPage: true });
  await f("reason").fill("Sample: no change");
  await form.locator("[data-al-save]").click();
  ok("PF-116 F fail: Save with nothing changed says so, no version", (await form.locator("[data-al-save-error]").innerText()).includes("Nothing changed") && (await setting()).version === v0 + 1);
  // Stale: someone else saves meanwhile.
  await f("idle").fill("50");
  await api(tOwner, `/system/platform-settings/${AUTO}`, "PUT", { value: { idleMinutes: 55, absoluteMinutes: 720, mode: "ENFORCED" }, expectedVersion: v0 + 1, reason: "Sample: someone else" });
  await form.locator("[data-al-save]").click();
  // Review I1: their version shows only once the reload has it (never the old cached value labelled as theirs).
  const theirs = await p2.waitForFunction(() => document.querySelector("[data-auto-logout-form] [data-al-theirs]")?.textContent ?? "", undefined, { timeout: 10_000 }).then((h) => h.jsonValue());
  ok("PF-116 F fail (stale): a save on an older version is refused; their version is shown beside the typed one, nothing written by the page",
    theirs.includes("55 min idle") && (await f("idle").inputValue()) === "50" && (await setting()).version === v0 + 2);
  await form.locator("[data-al-load-theirs]").click();
  // "Load their version" moves the focus to the idle field a frame later: type only once it is there (no race with the test).
  await p2.waitForFunction(() => document.activeElement?.getAttribute("data-al-field") === "idle", undefined, { timeout: 5_000 });
  // Step-up: the first save answered with the server's own 401 STEP_UP_REQUIRED words; the sign-in again and the save after it are real.
  let stepOnce = true;
  await p2.route(`**/api/system/platform-settings/${AUTO}`, async (r) => { if (stepOnce && r.request().method() === "PUT") { stepOnce = false; await r.fulfill({ status: 401, contentType: "application/json", body: JSON.stringify({ title: "Sign in again", code: "STEP_UP_REQUIRED", detail: "This change needs a sign-in in the last 5 minutes. Sign in again." }) }); } else await r.continue(); });
  await f("idle").fill("60"); await f("reason").fill("Sample: back to go-live");
  ok("PF-116 F pass (concept §9): the mode is two radios, Enforced chosen", (await form.locator('[data-mode="ENFORCED"]').isChecked()) && (await form.locator('[data-mode="DISABLED"]').count()) === 1);
  await form.locator("[data-al-save]").click();
  const step = p2.locator("[data-sign-in-again]");
  await step.waitFor({ timeout: 10_000 });
  ok("PF-116 F pass (SA-7-10): a step-up refusal opens Confirm it's you with the person's own email and keeps the session and the form",
    (await step.count()) === 1 && (await p2.locator("[data-step-up-email]").innerText()) === OWNER && (await f("reason").inputValue()) === "Sample: back to go-live" && (await card(p2).count()) === 0);
  await step.click();
  const savedBack = await p2.waitForFunction((w) => document.querySelector("[data-done]")?.textContent === w, C.saved(v0 + 3), { timeout: 15_000 }).then(() => true, () => false);
  const tokAfter = await p2.evaluate((k) => { const s = JSON.parse(sessionStorage.getItem(k) ?? "{}") as { token?: string }; const b = JSON.parse(atob((s.token ?? "..").split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))) as { exp?: number; iat?: number }; return (b.exp ?? 0) - (b.iat ?? 0); }, SESSION_KEY);
  ok("PF-116 F pass: after the sign-in again the same change is saved; the stepped-up token is the long one (round 3 m5)", savedBack && (await setting()).value.idleMinutes === 60 && tokAfter > 12 * 3600, { savedBack, tokAfter });
  await p2.unroute(`**/api/system/platform-settings/${AUTO}`);
  const axF = await axe(p2);
  ok("PF-116 A pass: axe-core 0 on the Owner's Security settings at 1440", axF.length === 0, axF);
  await p2.setViewportSize({ width: 1024, height: 768 });
  const axF2 = await axe(p2);
  ok("PF-116 A pass: axe-core 0 on the Owner's Security settings at 1024", axF2.length === 0, axF2);
  const s6 = await p2.evaluate((k) => JSON.parse(atob((JSON.parse(sessionStorage.getItem(k)!) as { token: string }).token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).sid as string, SESSION_KEY);
  idleAgo(s6, 58 * 60_000 + 30_000); await reread(p2); await warning(p2).waitFor({ timeout: 10_000 });
  const axW2 = await axe(p2);
  ok("PF-116 A pass: axe-core 0 with the warning open at 1024", (await warning(p2).count()) === 1 && axW2.length === 0, axW2);
  await p2.screenshot({ path: join(SHOTS, "part2-05-warning-1024.png") });
  await c2.close();

  // ---------------------------------------------------------------------------------------- R Support reads
  const c3 = await ctx(), p3 = await pageIn(c3);
  await signIn(p3, SUP);
  const sec = p3.locator(`[data-section="${AUTO}"]`);
  ok("PF-116 R pass (SR-7): Support sees the policy and its versions as text with 'Only a Platform Owner changes this.', no form, no inputs",
    (await sec.locator("[data-auto-logout-now]").innerText()).includes("min idle") && (await sec.locator("[data-owner-only]").innerText()) === C.ownerOnly && (await sec.locator("[data-auto-logout-form], input, select").count()) === 0 && (await sec.locator("[data-version]").count()) >= 2);
  const sup = await api(tSup, `/system/platform-settings/${AUTO}`, "PUT", { value: { idleMinutes: 30, absoluteMinutes: 720, mode: "ENFORCED" }, expectedVersion: (await setting()).version, reason: "Sample: not mine" });
  ok("PF-116 R fail (SA-12-27): Support's direct change is 403 in words; nothing written", sup.status === 403 && typeof sup.body?.detail === "string" && sup.body.detail.length > 10 && (await setting()).value.idleMinutes === 60, sup);
  const axR = await axe(p3);
  ok("PF-116 A pass: axe-core 0 on Support's page at 1440", axR.length === 0, axR);
  await c3.close();

  ok("PF-116 pass: no page error in any journey", errors.length === 0, errors);
} finally { await browser.close(); }
process.exit(summary() ? 1 : 0);
