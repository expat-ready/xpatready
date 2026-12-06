// qa check for R1.116 (our staff's session timeout, 60 minutes idle and 12 hours): a walk by screens written by the qa lane for
// Lead 14's brief (6 Dec), pre-walked on PF-116 part 2's branch (#5271, P-905) and on main 4021e1d77; moved here from
// tests/journeys/j_116.ts when another qa run's j_116 (#5421) reached main first. On
// an isolated copy (own database and port, never :4400). The server's clock is moved the way a person cannot wait for it: the
// session row's last_active_at / started_at set back in the copy's database; the console is never reloaded after a move (a
// person coming back to the tab: visibilitychange, or a click).
// Done when (CAPABILITIES R1.116): "Our staff are signed out after 60 minutes idle and after 12 hours; always on; the policy is
// versioned with its revisions". Beyond the builders' checks (check_pf116_staff_timeout.ts, _browser.ts, _contract.ts):
//   W1  (clauses 1, 3) the Owner signs in on the console's card by keyboard, Security settings from the menu: 60 and 720, Enforced;
//   W2  (clause 1) fail: idle 55 minutes, a click on the menu still works: no card, no warning, the session not ended (the
//       input ping that moves the clock runs at most every 5 minutes of browser time: the builder's check P, on a faked clock);
//   W3  (clause 1) the warning at 58 minutes offers Stay signed in, and Stay keeps the session;
//   W4  (clause 1) pass: idle 61 minutes, back to the tab → the sign-in card with the idle words; the row ended SESSION_IDLE;
//   W5  (clause 1) pass: signed in 12 hours ago (active just now) → the card with the 12-hour words; SESSION_MAX_AGE;
//   W6  (clause 2, always on) a Support member's session is signed out at 61 minutes idle too; the policy reads Enforced;
//       Support sees the policy read-only, its direct change is 403 in words;
//   W7  (clause 3) the Owner saves 45 minutes with a reason → the next version, listed first, one audit line; a bad value
//       (300) is refused in words with nothing written; back to 60 → another version: the revisions are listed;
//   W8  axe-core on Security settings at 1024, no sideways scroll at 400;
//   W9  the next capability's first step: the Owner opens Staff (R1.117) from the menu.
// Sample staff only; US$0, no model call, live AI off. Run from prototype/:
//   zsh studio/tools/isolated.sh j116 4478 start --ttl 30 AI_LIVE=off PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local && trap 'zsh studio/tools/isolated.sh j116 4478 stop' EXIT && tsx studio/tests/qa/check_qa_r116_session.ts j116 4478
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium, type BrowserContext, type Page } from "playwright";
import { client, recorder } from "../runtime/api.ts";
import launchLib from "../../acceptance/lib/launch-options.cjs";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const NAME = process.argv[2] ?? "j116", PORT = Number(process.argv[3] ?? 4478), DBNAME = `xr_studio_${NAME}`;
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`, KEY = "staff.auto_logout", SESSION_KEY = "xr-system-session";
const SHOTS = process.env.WALK_OUT ? join(process.env.WALK_OUT, "shots") : join(import.meta.dirname, "..", "..", "var", "walks", "qa_r116_session-shots"); mkdirSync(SHOTS, { recursive: true });
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => (rawSql(q) ?? "").split("\n")[0].trim();
type Ans = { status: number; body: any };   // eslint-disable-line @typescript-eslint/no-explicit-any -- API answers read loosely
const api = async (t: string | null, path: string, method = "GET", body?: unknown): Promise<Ans> => {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { "content-type": "application/json", ...(t ? { authorization: `Bearer ${t}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await r.text(); let j: unknown = null; try { j = JSON.parse(text); } catch { /* not JSON */ }
  return { status: r.status, body: j };
};
const stop = (why: string): never => { console.error(`STOP  ${why}`); process.exit(2); };
const OWNER = "ops.sample@expatready.example.com", SUPPORT = "support.sample@expatready.example.com";
const IDLE_WORDS = "You were signed out after 1 hour without activity. Sign in again.";
const MAX_WORDS = "You were signed out because you signed in more than 12 hours ago. Sign in again.";

await api(null, "/session");
const tOwner = (await api(null, "/system/session/local", "POST", { email: OWNER, secondStep: true })).body?.token as string ?? stop("console sign-in refused (Owner)");
const tSup = (await api(null, "/system/session/local", "POST", { email: SUPPORT, secondStep: true })).body?.token as string ?? stop("console sign-in refused (Support)");
type Setting = { key: string; version: number; value: { idleMinutes: number; absoluteMinutes: number; mode: string } };
const setting = async () => ((await api(tOwner, "/system/platform-settings")).body?.settings as Setting[] ?? stop("the registry list is not readable")).find((x) => x.key === KEY) ?? stop(`no ${KEY} on this copy`);
{ const s = await setting(); if (!s?.version) stop("the auto-logout setting is not readable");
  if (s.value.idleMinutes !== 60 || s.value.absoluteMinutes !== 720 || s.value.mode !== "ENFORCED")
    await api(tOwner, `/system/platform-settings/${KEY}`, "PUT", { value: { idleMinutes: 60, absoluteMinutes: 720, mode: "ENFORCED" }, expectedVersion: s.version, reason: "Sample: the walk starts from go-live" }); }

const browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
const errors: string[] = [];
const ctx = async (width = 1440, height = 900): Promise<BrowserContext> => browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, reducedMotion: "reduce", locale: "en-GB" });
const pageOf = async (c: BrowserContext) => { const p = await c.newPage(); p.on("pageerror", (e) => errors.push(String(e))); return p; };
const card = (p: Page) => p.locator("[data-system-sign-in]");
const endedWords = (p: Page) => p.locator("[data-system-sign-in-ended]").innerText({ timeout: 20_000 }).catch(() => "");
const nav = (p: Page) => p.getByRole("navigation", { name: "Console" });
/** Signs in on the console's card by keyboard; returns the session id the token names. */
const signIn = async (p: Page, email: string) => {
  if (!(await card(p).isVisible().catch(() => false))) await p.goto(`${BASE}/system`);
  await card(p).waitFor({ timeout: 30_000 });
  await p.getByLabel("Work email").focus(); await p.keyboard.type(email); await p.keyboard.press("Enter");
  await nav(p).waitFor({ timeout: 30_000 });
  return p.evaluate((k) => { const s = JSON.parse(sessionStorage.getItem(k) ?? "{}") as { token?: string }; return (JSON.parse(atob((s.token ?? "..").split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))) as { sid?: string }).sid ?? ""; }, SESSION_KEY);
};
const toSecurity = async (p: Page) => { await nav(p).getByRole("link", { name: "Security settings" }).click(); await p.locator("[data-security-page]").waitFor({ timeout: 30_000 }); await p.waitForLoadState("networkidle"); };
const row = (sid: string) => { const [last, ended] = sql(`select (extract(epoch from last_active_at) * 1000)::bigint || '|' || coalesce(ended_code, '') from plat_system_session where id = '${sid}'`).split("|"); return { last: Number(last), ended }; };
const idleAgo = (sid: string, min: number) => sql(`update plat_system_session set started_at = least(started_at, now() - interval '${min} minutes' - interval '1 hour'), last_active_at = now() - interval '${min} minutes' where id = '${sid}' returning id`);
const startedAgo = (sid: string, ms: number) => sql(`update plat_system_session set started_at = now() - interval '${ms} milliseconds', last_active_at = now() where id = '${sid}' returning id`);
const backToTab = (p: Page) => p.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
const axe = async (p: Page) => { await p.waitForTimeout(300); return (await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0]?.target}`); };
const field = (p: Page, n: string) => p.locator(`[data-auto-logout-form] [data-al-field="${n}"]`);
const versions = () => Number(sql(`select count(*) from plat_setting_version where key = '${KEY}'`));

try {
  // ---------------------------------------------------------------------------------------------- W1 sign in, the policy
  const cO = await ctx(), po = await pageOf(cO);
  let sid = await signIn(po, OWNER); await toSecurity(po);
  const form = { idle: await field(po, "idle").inputValue().catch(() => ""), absolute: await field(po, "absolute").inputValue().catch(() => ""), mode: await po.locator("[data-auto-logout-form] [data-mode], [data-auto-logout-form] [data-al-field=\"mode\"]").first().innerText().catch(() => "") };
  ok("J-116 W1 pass (clauses 1, 3): the Owner signs in on the card by keyboard, reaches Security settings from the menu; the Auto-logout form shows 60 and 720, a Mode, a reason and Save",
    !!sid && form.idle === "60" && form.absolute === "720" && (await po.locator("[data-auto-logout-form] [data-al-save]").count()) === 1, { sid: !!sid, ...form });
  await po.screenshot({ path: join(SHOTS, "w1-security-1440.png"), fullPage: true });

  // ---------------------------------------------------------------------------------------------- W2 under the hour
  idleAgo(sid, 55);
  await nav(po).getByRole("link", { name: "Firms" }).first().click(); await po.waitForLoadState("networkidle");
  const r2 = row(sid);
  ok("J-116 W2 fail (clause 1): idle 55 minutes, a click on Firms still works: the Firms page, no sign-in card, no warning, the session not ended",
    /\/system\/firms/.test(po.url()) && (await card(po).count()) === 0 && (await po.locator("[data-session-warning]").count()) === 0 && r2.ended === "", { url: po.url(), ended: r2.ended });

  // ---------------------------------------------------------------------------------------------- W3 the warning, Stay
  idleAgo(sid, 58.5); await backToTab(po);
  const warn = po.locator("[data-session-warning]");
  const warned = await warn.waitFor({ timeout: 15_000 }).then(() => true, () => false);
  const wText = await warn.innerText().catch(() => "");
  await po.screenshot({ path: join(SHOTS, "w3-warning-1440.png") });
  await po.locator("[data-stay]").click();
  const closed = await warn.waitFor({ state: "detached", timeout: 10_000 }).then(() => true, () => false);
  const r3 = row(sid);
  ok("J-116 W3 pass (clause 1, WCAG 2.2.1): about 90 seconds before the idle end the warning says so and offers Stay signed in; Stay keeps the session (clock now, not ended)",
    warned && wText.includes("Stay signed in") && closed && r3.ended === "" && Date.now() - r3.last < 60_000, { warned, closed, wText: wText.slice(0, 200), ended: r3.ended });

  // ---------------------------------------------------------------------------------------------- W4 past the hour
  idleAgo(sid, 61); await backToTab(po);
  const w4 = await endedWords(po);
  ok("J-116 W4 pass (clause 1): idle 61 minutes, back to the tab → the sign-in card with the idle words; the session row ended SESSION_IDLE",
    w4 === IDLE_WORDS && row(sid).ended === "SESSION_IDLE", { w4, ended: row(sid).ended });
  await po.screenshot({ path: join(SHOTS, "w4-card-idle-1440.png") });

  // ---------------------------------------------------------------------------------------------- W5 twelve hours
  sid = await signIn(po, OWNER);
  startedAgo(sid, 12 * 3_600_000 + 1_000); await backToTab(po);
  const w5 = await endedWords(po);
  ok("J-116 W5 pass (clause 1): signed in 12 hours ago (active just now) → the card with the 12-hour words; the row ended SESSION_MAX_AGE",
    w5 === MAX_WORDS && row(sid).ended === "SESSION_MAX_AGE", { w5, ended: row(sid).ended });

  // ---------------------------------------------------------------------------------------------- W6 always on, Support
  const cS = await ctx(1024, 768), ps = await pageOf(cS);
  const sSid = await signIn(ps, SUPPORT); await toSecurity(ps);
  const ro = (await ps.locator("[data-auto-logout-form]").count()) === 0 && (await ps.locator("[data-auto-logout-now]").innerText().catch(() => "")).includes("min idle");
  const supPut = await api(tSup, `/system/platform-settings/${KEY}`, "PUT", { value: { idleMinutes: 240, absoluteMinutes: 1440, mode: "DISABLED" }, expectedVersion: (await setting()).version, reason: "Sample: not mine" });
  idleAgo(sSid, 61); await backToTab(ps);
  const w6 = await endedWords(ps);
  const s6 = await setting();
  ok("J-116 W6 pass (clause 2, always on): the policy reads Enforced; a Support member sees it read-only and cannot change or switch it off (403 in words); Support's own session is signed out at 61 minutes idle too",
    s6.value.mode === "ENFORCED" && ro && supPut.status === 403 && !!supPut.body?.detail && w6 === IDLE_WORDS && row(sSid).ended === "SESSION_IDLE", { mode: s6.value.mode, ro, put: supPut.status, words: supPut.body?.detail, w6 });
  await cS.close();

  // ---------------------------------------------------------------------------------------------- W7 revisions
  sid = await signIn(po, OWNER); if (!(await po.locator("[data-security-page]").count())) await toSecurity(po);
  const v0 = versions(), ver0 = (await setting()).version;
  await field(po, "idle").fill("300"); await field(po, "reason").fill("Sample: too long (qa)");
  await po.locator("[data-auto-logout-form] [data-al-save]").click();
  const bad = await po.waitForFunction(() => document.querySelector('[data-auto-logout-form] [data-al-field="idle"]')?.getAttribute("aria-invalid") === "true", undefined, { timeout: 10_000 }).then(() => true, () => false);
  const badWords = await po.locator("[data-auto-logout-form]").innerText();
  ok("J-116 W7 fail (clause 3): 300 idle minutes is refused on the field in words; no version written",
    bad && /240/.test(badWords) && versions() === v0, { bad, words: badWords.slice(0, 300) });
  await field(po, "idle").fill("45"); await field(po, "reason").fill("Sample: shorter idle (qa)");
  await po.locator("[data-auto-logout-form] [data-al-save]").click();
  for (let i = 0; i < 30 && (await setting()).version === ver0; i++) await po.waitForTimeout(500);
  await po.waitForTimeout(800);
  const s7 = await setting();
  const top = await po.locator(`[data-versions="${KEY}"] [data-version]`).first().innerText().catch(() => "");
  const audit = Number(sql(`select count(*) from plat_system_audit where outcome = 'ALLOWED' and route = '/api/system/platform-settings/:key' and reason = 'Sample: shorter idle (qa)'`));
  ok("J-116 W7 pass (clause 3): 45 minutes with a reason saves as the next version, listed first in words, one ALLOWED audit line with the reason",
    s7.version === ver0 + 1 && s7.value.idleMinutes === 45 && top.includes("45 min idle") && audit === 1, { version: s7.version, top: top.slice(0, 120), audit });
  await field(po, "idle").fill("60"); await field(po, "reason").fill("Sample: back to go-live (qa)");
  await po.locator("[data-auto-logout-form] [data-al-save]").click();
  await po.waitForTimeout(2000);
  const s7b = await setting();
  const listed = await po.locator(`[data-versions="${KEY}"] [data-version]`).count();
  ok("J-116 W7 pass (clause 3): back to 60 is one more version; the revisions are listed newest first (at least the three of this walk)",
    s7b.version === ver0 + 2 && s7b.value.idleMinutes === 60 && listed >= 3 && versions() === v0 + 2, { version: s7b.version, listed });
  await po.screenshot({ path: join(SHOTS, "w7-revisions-1440.png"), fullPage: true });

  // ---------------------------------------------------------------------------------------------- W8 axe, widths
  await po.setViewportSize({ width: 1024, height: 768 }); const ax = await axe(po);
  await po.setViewportSize({ width: 400, height: 860 }); await po.waitForTimeout(300);
  const side = await po.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  ok("J-116 W8 pass: Security settings with the Auto-logout form: axe-core clean at 1024, no sideways scroll at 400", ax.length === 0 && side <= 1, { ax, side });

  // ---------------------------------------------------------------------------------------------- W9 next capability
  await po.setViewportSize({ width: 1440, height: 900 });
  await nav(po).getByRole("link", { name: /^Staff/ }).first().click();
  await po.waitForURL(/\/system\/staff/, { timeout: 15_000 }).catch(() => {});
  await po.getByRole("heading", { level: 1 }).first().waitFor({ timeout: 15_000 }).catch(() => {});
  ok("J-116 W9 (next step): the Owner opens Staff (R1.117) from the menu and it loads", /\/system\/staff/.test(po.url()) && (await card(po).count()) === 0, po.url());
  ok("J-116 no page errors in the browser", errors.length === 0, errors.slice(0, 3));
  await cO.close();
} finally {
  await browser.close();
}
process.exit(summary() ? 1 : 0);
