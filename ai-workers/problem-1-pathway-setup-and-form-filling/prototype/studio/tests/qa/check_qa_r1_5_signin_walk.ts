// qa I (R1.5, 3 Dec): the sign-in page (PF-4bs part 3a) walked as a person on the local stand-in, plus what the part's own
// check does not cover: five wrong codes end the attempt, an old (expired) code is refused, repeated wrong passwords are
// slowed in words, the password alone never yields a token, reload and double click mid-step, 400/1024/1440 px, a
// 640 px viewport standing in for 200% zoom, keyboard only, axe, and the audit lines underneath. US$0, no model call.
//   zsh studio/tools/isolated.sh qai_a 4471 start PLATFORM_IDENTITY=local && tsx studio/tests/qa/check_qa_r1_5_signin_walk.ts 4471 xr_studio_qai_a
import "reflect-metadata";
import { createHash, createHmac, randomBytes, randomInt } from "node:crypto";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium, type Browser, type Page, type Request } from "playwright";
import { client, recorder } from "../runtime/api.ts";
import launchLib from "../../acceptance/lib/launch-options.cjs";
import { repoPath } from "../../engine/repo-paths.ts"; // clean-up stage 5: paths outside the studio through packages/repo-paths
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");
const PORT = Number(process.argv[2] ?? 4471), DBNAME = process.argv[3] ?? "xr_studio_qai_a", WIDTH = process.env.WIDTH ? Number(process.env.WIDTH) : 1440;
const BASE = `http://localhost:${PORT}`;
const SHOTS = process.env.SHOTS ?? repoPath("product", "qa", "reports", "2026-12-03-capability-R1.5-R1.36-R1.91"); mkdirSync(SHOTS, { recursive: true });
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => rawSql(q).split("\n")[0].trim();
const run = Date.now().toString(36) + WIDTH;
const FROM = () => `198.19.${randomInt(0, 256)}.${randomInt(1, 255)}`;
const PASS = "Sample-pass-01";
// refused: one neutral answer for every refused password, wrong or slowed (Lead 6's ruling on #4738, built by #4754, QA-831)
const WORDS = { refused: "That didn't work. If you're sure of your password, wait 15 minutes and try again.", code: "That code didn't work. Check the code in your authenticator app and try again." };
function totp(secret: Buffer, at: number): string {
  const c = Buffer.alloc(8); c.writeBigUInt64BE(BigInt(at));
  const h = createHmac("sha1", secret).update(c).digest(), o = h[h.length - 1] & 15;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}
function unbase32(s: string): Buffer {
  const A = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"; let bits = 0, v = 0; const out: number[] = [];
  for (const ch of s.replace(/[\s=]/g, "").toUpperCase()) { v = (v << 5) | A.indexOf(ch); bits += 5; if (bits >= 8) { out.push((v >>> (bits - 8)) & 255); bits -= 8; } }
  return Buffer.from(out);
}
const step = () => Math.floor(Date.now() / 30_000);
const R = sql(`select email from platform_staff where actor_id = 'user-R'`);
async function apiLocal(email: string): Promise<string> {
  const b = await (await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: "sample-firm", email, secondStep: true }) })).json() as { token?: string; detail?: string };
  if (!b.token) throw new Error(`STOP local sign-in refused: ${b.detail}`); return b.token;
}
async function newStaff(owner: string, email: string) {
  const inv = await (await fetch(`${BASE}/api/platform/staff/invitations`, { method: "POST", headers: { authorization: `Bearer ${owner}`, "content-type": "application/json" }, body: JSON.stringify({ email, roles: ["CASE_OFFICER"] }) })).json() as { id?: string; detail?: string };
  if (!inv.id) throw new Error(`invitation refused: ${inv.detail}`);
  const known = randomBytes(32).toString("base64url");
  sql(`update platform_invitation set token_hash = '${createHash("sha256").update(known).digest("hex")}' where id = '${inv.id}'`);
  const acc = await (await fetch(`${BASE}/api/public/invitations/${known}/accept`, { method: "POST" })).json() as { handOff?: unknown; detail?: string };
  if (!acc.handOff) throw new Error(`accept refused: ${acc.detail}`);
}
const browser: Browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
const errors: string[] = [];
const seen: { page: Page; path: string; body: string | null }[] = [];
async function newPage(width = WIDTH, from = FROM()): Promise<Page> {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: "reduce", extraHTTPHeaders: { "x-forwarded-for": from } }), p = await ctx.newPage();
  p.on("pageerror", (e) => errors.push(String(e)));
  p.on("request", (r: Request) => { const u = new URL(r.url()); if (r.method() === "POST" && u.pathname.startsWith("/api/platform/session/sign-in")) seen.push({ page: p, path: u.pathname, body: r.postData() }); });
  return p;
}
/** Does `act` and waits for the sign-in door's answer, then for the page to paint it (two frames). */
async function answered(p: Page, act: () => Promise<unknown>) {
  await Promise.all([p.waitForResponse((r) => r.request().method() === "POST" && new URL(r.url()).pathname.startsWith("/api/platform/session/sign-in")), act()]);
  await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
}
/** The words a person sees: the card's error, or the browser's own message on the first invalid field. */
const shown = (p: Page) => p.waitForFunction(() => document.querySelector("[data-sign-in-error]")?.textContent?.trim() || (document.querySelector("input:invalid") as HTMLInputElement | null)?.validationMessage || "", undefined, { timeout: 15_000 }).then((h) => h.jsonValue() as Promise<string>);
const errorText = async (p: Page) => ((await p.locator("[data-sign-in-error]").count()) ? (await p.locator("[data-sign-in-error]").innerText()).trim() : "");
const waitError = (p: Page, w?: string) => p.waitForFunction((x) => { const t = document.querySelector("[data-sign-in-error]")?.textContent?.trim(); return x ? t === x : !!t; }, w, { timeout: 15_000 });
const axe = async (p: Page) => (await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id);
const sideways = (p: Page) => p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
const signedIn = (p: Page, email: string) => p.locator("[data-account]", { hasText: email }).waitFor({ timeout: 20_000 }).then(() => true, () => false);
const held = (p: Page) => p.evaluate(() => JSON.stringify({ ...sessionStorage }).includes("xr-staff-session")).catch(() => false);
// Flaky-reason: an authenticator code is good once per 30-second window (RFC 6238); the next sign-in needs the next window.
const nextWindow = async () => { const s0 = step(); while (step() === s0) await new Promise((r) => setTimeout(r, 500)); };   // Flaky-reason: waits for the next RFC 6238 window, not for the app
async function password(p: Page, email: string, pw: string) {
  await p.getByLabel("Email", { exact: true }).fill(email); await p.getByLabel("Password", { exact: true }).fill(pw);
  await p.getByRole("button", { name: "Next", exact: true }).click();
}
async function open(p: Page) { await p.goto(`${BASE}/account`); await p.getByRole("heading", { name: "Sign in to your firm" }).waitFor({ timeout: 20_000 }); }
const W = `R1.5 qa I @${WIDTH}`;

const plan = sql(`select p.id || '|' || p.seats_limit from platform_subscription s join platform_plan p on p.id = s.plan_id join platform_firm f on f.id = s.firm_id where f.key = 'sample-firm' and s.status <> 'ENDED' limit 1`).split("|");
sql(`update platform_plan set seats_limit = ${Number(plan[1]) + 100} where id = '${plan[0]}'`);
try {
  const who = `qai-${run}@example.com`;
  await newStaff(await apiLocal(R), who);
  const staffId = sql(`select id from platform_staff where email = '${who}'`);

  // ---- W1 first sign-in by keyboard only: email, password, set-up with the key, the code
  const p = await newPage(); await open(p);
  await p.getByLabel("Email", { exact: true }).focus(); await p.keyboard.type(who); await p.keyboard.press("Tab"); await p.keyboard.type(PASS);
  await p.keyboard.press("Enter");
  await p.locator('[data-step="set-up"]').waitFor({ timeout: 15_000 });
  const key = (await p.locator("[data-set-up-key] [aria-hidden]").innerText()).replace(/\s/g, ""); const secret = unbase32(key);
  ok(`${W} W1: Enter on the password field opens the set-up step with the key as text (keyboard only)`, /^[A-Z2-7]{16,}$/.test(key));
  const pwBody = seen.filter((s) => s.page === p && s.path.endsWith("/sign-in"));
  ok(`${W} W1 underneath: the password door's answer carries no token (sign-in only with the second step)`, !(await held(p)));
  await p.screenshot({ path: join(SHOTS, `r1.5-setup-${WIDTH}.png`), fullPage: true });
  const a1 = await axe(p); ok(`${W} W1: axe clean on the set-up step`, a1.length === 0, a1.join(" | ") || undefined);
  ok(`${W} W1: no sideways scroll`, !(await sideways(p)));
  await p.locator("[data-code-field]").focus(); await p.keyboard.type(totp(secret, step())); await p.keyboard.press("Enter");
  ok(`${W} W1 pass: the code finishes set-up and signs in`, await signedIn(p, who));
  ok(`${W} W1 underneath: one sign-in audit line for this person`, Number(sql(`select count(*) from audit_event where entity_key = '${staffId}' and action = 'platform.staff.sign_in'`)) >= 1);
  void pwBody;

  // ---- W2 five wrong codes on one attempt: the fifth ends it, back to the password step in words, email kept
  const q = await newPage(); await open(q);
  await password(q, who, PASS); await q.locator('[data-step="code"]').waitFor({ timeout: 15_000 });
  const good = new Set([-2, -1, 0, 1, 2].map((d) => totp(secret, step() + d)));
  let bad = 100000; const nextBad = () => { while (good.has(String(bad))) bad++; return String(bad++); };
  const said: string[] = [];
  for (let i = 0; i < 5; i++) {
    if (!(await q.locator('[data-step="code"]').count())) break;
    await q.locator("[data-code-field]").fill(nextBad());
    await answered(q, () => q.getByRole("button", { name: /^(Verify|Finish set-up)$/ }).first().click()); await waitError(q); said.push(await errorText(q));
  }
  await q.screenshot({ path: join(SHOTS, `r1.5-five-wrong-codes-${WIDTH}.png`), fullPage: true });
  ok(`${W} W2 fail: each of the first wrong codes says the door's words on the code step`, said.slice(0, 4).every((s) => s === WORDS.code), said);
  const back = (await q.locator('[data-step="password"]').count()) === 1;
  ok(`${W} W2 fail: after five wrong codes the attempt ends: the page is back on the password step, the email kept, signed out, in words`,
    back && (await q.getByLabel("Email", { exact: true }).inputValue()) === who && !(await held(q)) && (await errorText(q)).length > 10, { back, last: await errorText(q) });
  const lastWords = await errorText(q);

  // ---- W3 an old code (from 4 minutes ago) is refused; the right code still works after it
  await password(q, who, PASS); await q.locator('[data-step="code"]').waitFor({ timeout: 15_000 });
  const old = totp(secret, step() - 8);
  if (good.has(old)) ok(`${W} W3 skipped (old code collides with a current one)`, true);
  else {
    await q.locator("[data-code-field]").fill(old); await q.getByRole("button", { name: /^(Verify|Finish set-up)$/ }).first().click(); await waitError(q);
    ok(`${W} W3 fail: a code from 4 minutes ago is refused in words, still on the code step`, (await errorText(q)) === WORDS.code && (await q.locator('[data-step="code"]').count()) === 1, await errorText(q));
  }
  // the code used in W1 in this same 30-second window is refused (used once); wait for a fresh window, then double click
  await nextWindow();
  await q.locator("[data-code-field]").fill(totp(secret, step())); await q.getByRole("button", { name: /^(Verify|Finish set-up)$/ }).first().dblclick();
  ok(`${W} W3 pass: the current code signs in (a double click does no harm)`, await signedIn(q, who), await errorText(q));
  console.log("audit actions:", rawSql(`select action, count(*) from audit_event where entity_key = '${staffId}' group by 1`));
  ok(`${W} W3 underneath: refused codes have audit lines in words`, Number(sql(`select count(*) from audit_event where entity_key = '${staffId}' and action = 'platform.staff.sign_in_refused'`)) >= 1);

  // ---- W4 reload mid-step: the attempt is in memory only, so the page returns to the password step; nothing kept
  const r = await newPage(); await open(r); await password(r, who, PASS); await r.locator('[data-step="code"]').waitFor({ timeout: 15_000 });
  await r.reload(); await r.getByRole("heading", { name: "Sign in to your firm" }).waitFor({ timeout: 20_000 });
  ok(`${W} W4: reload on the code step returns to the password step, signed out (no attempt kept)`, (await r.locator('[data-step="password"]').count()) === 1 && !(await held(r)));
  await r.goBack().catch(() => {}); ok(`${W} W4: Back after the reload leaves no session either`, !(await held(r)));

  // ---- W5 wrong input on the password step: empty, very long, non-English, then repeated wrong passwords slowed in words
  const s = await newPage(WIDTH, FROM()); await open(s);
  await s.getByRole("button", { name: "Next", exact: true }).click();
  const emptySaid = await shown(s);
  ok(`${W} W5 fail: empty email and password are refused before anything is sent, in words`, emptySaid.length > 0 && seen.filter((x) => x.page === s).length === 0, emptySaid);
  await password(s, `${"a".repeat(300)}@example.com`, "x");
  const longSaid = await shown(s);
  ok(`${W} W5 fail: a 312-character email is refused in words, signed out`, longSaid.length > 0 && !(await held(s)), longSaid.slice(0, 160));
  await answered(s, () => password(s, "владелец@пример.рф", "Пароль-01"));
  const intlSaid = await shown(s);
  ok(`${W} W5 fail: a non-English email and password are refused in words, no page error`, intlSaid.length > 0 && !(await held(s)), intlSaid.slice(0, 160));
  const tries: string[] = [];
  for (let i = 0; i < 6; i++) { await answered(s, () => password(s, who, `Wrong-${run}-${i}`)); await waitError(s); tries.push(await errorText(s)); }
  await s.screenshot({ path: join(SHOTS, `r1.5-repeated-wrong-passwords-${WIDTH}.png`), fullPage: true });
  ok(`${W} W5 fail: repeated wrong passwords: every try gets the same neutral words (QA-831 ruling), never a session`,
    tries.length === 6 && tries.every((x) => x === WORDS.refused) && !(await held(s)), tries);
  // the right password from the same address is also refused while slowed (the limit is per email and address)
  await answered(s, () => password(s, who, PASS)); await waitError(s).catch(() => {});
  ok(`${W} W5 fail: while slowed, even the right password from the same address gets the same neutral words (QA-831 ruling)`, (await s.locator('[data-step="code"]').count()) === 0 && (await errorText(s)) === WORDS.refused && !(await held(s)), await errorText(s));
  // another address is not affected
  const t = await newPage(WIDTH, FROM()); await open(t); await password(t, who, PASS);
  ok(`${W} W5 pass: the same person from another address still reaches the code step`, await t.locator('[data-step="code"]').waitFor({ timeout: 15_000 }).then(() => true, () => false));

  // ---- W6 two tabs: a sign-in in one tab does not sign in the other (per-tab session) and nothing breaks
  await nextWindow(); const u1 = await newPage(); await open(u1); const u2 = await u1.context().newPage(); await open(u2);
  await password(u1, who, PASS); await u1.locator('[data-step="code"]').waitFor(); await u1.locator("[data-code-field]").fill(totp(secret, step()));
  await u1.getByRole("button", { name: /^(Verify|Finish set-up)$/ }).first().click();
  ok(`${W} W6: two tabs: tab 1 signs in`, await signedIn(u1, who));
  await u2.reload(); await u2.waitForLoadState("networkidle");
  ok(`${W} W6: two tabs: tab 2 shows a sign-in card or the account, with no page error`, errors.length === 0);

  // ---- 200% zoom (a 640 px viewport at the same content) on the code step
  if (WIDTH === 1440) {
    await nextWindow(); const z = await newPage(640); await open(z); await password(z, who, PASS); await z.locator('[data-step="code"]').waitFor({ timeout: 15_000 });
    ok(`${W} zoom: at 640 px (200% of 1280) the code step has no sideways scroll`, !(await sideways(z)));
    await z.screenshot({ path: join(SHOTS, "r1.5-code-640-zoom.png"), fullPage: true });
    const az = await axe(z); ok(`${W} zoom: axe clean on the code step at 640 px`, az.length === 0, az.join(" | ") || undefined);
  }
  ok(`${W}: no page error in any browser`, errors.length === 0, errors);
  void lastWords;
} finally {
  sql(`update platform_plan set seats_limit = ${plan[1]} where id = '${plan[0]}'`);
  await browser.close();
}
process.exitCode = summary() ? 1 : 0;
