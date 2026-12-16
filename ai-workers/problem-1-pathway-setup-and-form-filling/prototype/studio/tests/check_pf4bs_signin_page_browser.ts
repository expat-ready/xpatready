// PF-4bs part 3a (R1.5; concept r3 §2 and §6 PR 3, approved 24 Nov on #3214): the sign-in card's email and password, then
// the authenticator code, in a real browser on an isolated copy with the local stand-in (part 2a's doors). Each rule has a
// pass and a fail. A fresh invitee per run, so the set-up step always shows (the stand-in keeps who finished set-up in its
// memory). The seats this run lends the Sample firm's plan are given back in a finally. US$0, no model call.
//   zsh studio/tools/isolated.sh runtime_pf4bs3 4571 start PLATFORM_IDENTITY=local && tsx studio/tests/check_pf4bs_signin_page_browser.ts 4571 xr_studio_runtime_pf4bs3
import "reflect-metadata";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { createHash, createHmac, randomBytes, randomInt } from "node:crypto";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium, type Browser, type Page, type Request } from "playwright";
import { seedSampleFirms } from "../api/src/platform/seed-sample-firms.ts";
import { client, recorder } from "./runtime/api.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");
const PORT = Number(process.argv[2] ?? 4571), DBNAME = process.argv[3] ?? "xr_studio_runtime_pf4bs3";
const BASE = `http://localhost:${PORT}`, STUDIO = join(import.meta.dirname, "..");
const SHOTS = join(STUDIO, "..", "..", "product", "screens", "PF-4bs", "screenshots"); mkdirSync(SHOTS, { recursive: true });
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => rawSql(q).split("\n")[0].trim();
const run = Date.now().toString(36);
const FROM = `198.18.${randomInt(0, 256)}.${randomInt(1, 255)}`;   // CodeQL 162: no modulo on random bytes
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });
await seedSampleFirms(db);
const R = sql(`select email from platform_staff where actor_id = 'user-R'`);

// Pinned from api/src/platform/identity/session/sign-in.ts (the stand-in's Sample password and the doors' words): a change
// there fails here, on purpose (that file's Nest decorators keep it out of a plain tsx import).
const LOCAL_SAMPLE_PASSWORD = "Sample-pass-01";
// QA-831 (Lead 6 on #4738): one neutral answer for an unknown email, a wrong password and a try over the limit.
const SIGN_IN_WORDS = { refused: "That didn't work. If you're sure of your password, wait 15 minutes and try again.", code: "That code didn't work. Check the code in your authenticator app and try again." };
/** RFC 6238 (SHA-1, 30-second steps, 6 digits), written here from the RFC, not from the server's code. */
function totp(secret: Buffer, at: number): string {
  const c = Buffer.alloc(8); c.writeBigUInt64BE(BigInt(at));
  const h = createHmac("sha1", secret).update(c).digest(), o = h[h.length - 1] & 15;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}
/** RFC 4648 base32 → bytes (the key the set-up step shows). */
function unbase32(s: string): Buffer {
  const A = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"; let bits = 0, v = 0; const out: number[] = [];
  for (const ch of s.replace(/[\s=]/g, "").toUpperCase()) { v = (v << 5) | A.indexOf(ch); bits += 5; if (bits >= 8) { out.push((v >>> (bits - 8)) & 255); bits -= 8; } }
  return Buffer.from(out);
}
const step = () => Math.floor(Date.now() / 30_000);

async function apiSignIn(email: string): Promise<string> {
  const r = await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: "sample-firm", email, secondStep: true }) });
  const b = await r.json() as { token?: string; detail?: string }; if (b.token) return b.token;
  throw new Error(`STOP  local sign-in refused for ${email} (start the copy with PLATFORM_IDENTITY=local): ${b.detail}`);
}
/** A new staff member of the Sample firm (an accepted invitation), who has never used the password door. */
async function newStaff(ownerToken: string, email: string) {
  const call = (method: string, path: string, body?: unknown) => fetch(`${BASE}/api${path}`, { method, headers: { authorization: `Bearer ${ownerToken}`, ...(body ? { "content-type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const inv = await (await call("POST", "/platform/staff/invitations", { email, roles: ["CASE_OFFICER"] })).json() as { id?: string; detail?: string };
  if (!inv.id) throw new Error(`invitation refused: ${inv.detail}`);
  const known = randomBytes(32).toString("base64url");
  sql(`update platform_invitation set token_hash = '${createHash("sha256").update(known).digest("hex")}' where id = '${inv.id}'`);
  const acc = await (await fetch(`${BASE}/api/public/invitations/${known}/accept`, { method: "POST" })).json() as { handOff?: { url: string }; detail?: string };
  if (!acc.handOff) throw new Error(`accept refused: ${acc.detail}`);
}

const browser: Browser = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
const errors: string[] = [];
const seen: { page: Page; method: string; path: string; body: string | null; auth: boolean }[] = [];
async function newPage(width = 1440, from = FROM): Promise<Page> {
  // Each run is its own address to the door's per-address limit (the last X-Forwarded-For hop), so a second run on the same
  // copy within 15 minutes is not refused as "too many tries" by the first one's wrong passwords.
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: "light", reducedMotion: "reduce", extraHTTPHeaders: { "x-forwarded-for": from } }), p = await ctx.newPage();
  p.on("pageerror", (e) => errors.push(String(e)));
  p.on("request", (r: Request) => { const u = new URL(r.url()); if (u.pathname.startsWith("/api/")) seen.push({ page: p, method: r.method(), path: u.pathname, body: r.postData(), auth: !!r.headers().authorization }); });
  return p;
}
const doors = (p: Page, path: string) => seen.filter((s) => s.page === p && s.method === "POST" && s.path === `/api/platform/session/${path}`);
const axe = async (p: Page) => (await new AxeBuilder({ page: p }).withTags(TAGS).analyze()).violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id);
const errorText = async (p: Page) => ((await p.locator("[data-sign-in-error]").count()) ? (await p.locator("[data-sign-in-error]").innerText()).trim() : "");
const kept = (p: Page) => p.evaluate(() => JSON.stringify({ s: { ...sessionStorage }, l: { ...localStorage }, url: location.href }));
const signedInAs = (p: Page, email: string) => p.locator("[data-account]", { hasText: email }).waitFor({ timeout: 20_000 }).then(() => true, () => false);
async function typePassword(p: Page, email: string, password: string) {
  await p.getByLabel("Email", { exact: true }).fill(email); await p.getByLabel("Password", { exact: true }).fill(password);
  await p.getByRole("button", { name: "Next", exact: true }).click();
}

const plan = sql(`select p.id || '|' || p.seats_limit from platform_subscription s join platform_plan p on p.id = s.plan_id join platform_firm f on f.id = s.firm_id where f.key = 'sample-firm' and s.status <> 'ENDED' limit 1`).split("|");
sql(`update platform_plan set seats_limit = ${Number(plan[1]) + 100} where id = '${plan[0]}'`);
try {
  const who = `pf4bs3-${run}@example.com`, wrong = `Wrong-${run}-pass`;
  await newStaff(await apiSignIn(R), who);

  // ------------------------------------------------------------------- the card: email and password first, stand-in below
  const p = await newPage(); await p.goto(`${BASE}/account`);
  await p.getByRole("heading", { name: "Sign in to your firm" }).waitFor({ timeout: 20_000 });
  await p.locator("[data-stand-in-sign-in]").waitFor({ timeout: 15_000 }).catch(() => undefined);   // IR-1: the stand-in shows once the copy answers it is local
  ok("PF-4bs 3a: the card asks for email and password first, says to install an authenticator app first, and keeps the local stand-in below",
    (await p.getByLabel("Password", { exact: true }).count()) === 1 && (await p.getByText("Install an authenticator app on your phone first").count()) === 1
      && (await p.locator("[data-stand-in-sign-in]").getByLabel("Firm key").count()) === 1);
  const a0 = await axe(p); ok("PF-4bs 3a: axe clean at 1440 on the password step", a0.length === 0, a0.join(" | ") || undefined);
  await p.screenshot({ path: join(SHOTS, "3a-password-1440.png"), fullPage: true });

  // ------------------------------------------------------------------- wrong password (fail) → the door's words, no session
  await typePassword(p, who, wrong);
  await p.locator("[data-sign-in-error]").waitFor({ timeout: 15_000 });
  ok("PF-4bs 3a fail (QA-831): a wrong password shows the neutral words, stays on the password step, keeps no session",
    (await errorText(p)) === SIGN_IN_WORDS.refused && (await p.locator('[data-step="password"]').count()) === 1 && !(await kept(p)).includes("xr-staff-session"), await errorText(p));
  ok("PF-4bs 3a: the password field is emptied after the door answers, and the doors are sent no bearer token",
    (await p.getByLabel("Password", { exact: true }).inputValue()) === "" && doors(p, "sign-in").every((s) => !s.auth));
  ok("PF-4bs 3a (break r2 m-a): after a refused password sent with Next, focus is back on the password field",
    await p.evaluate(() => (document.activeElement as HTMLElement | null)?.hasAttribute("data-password-field") ?? false));

  // ------------------------------------------------------------------- right password → set-up step with the key as text
  await typePassword(p, who, LOCAL_SAMPLE_PASSWORD);
  await p.locator('[data-step="set-up"]').waitFor({ timeout: 15_000 });
  const key = (await p.locator("[data-set-up-key] [aria-hidden]").innerText()).replace(/\s/g, "");
  const href = await p.locator("[data-otpauth]").getAttribute("href");
  ok("PF-4bs 3a pass: the right password on a first sign-in shows the set-up step: the key as text and an otpauth:// link, no QR image",
    /^[A-Z2-7]{16,}$/.test(key) && !!href?.startsWith("otpauth://totp/") && href.includes(`secret=${key}`) && (await p.locator('[data-password-sign-in] img, [data-password-sign-in] canvas').count()) === 0, { key, href });
  ok("PF-4bs 3a (break m6): on set-up the focus moves to the step's heading, so the steps and the key are read first",
    await p.getByRole("heading", { name: "Set up your authenticator app" }).evaluate((e) => e === document.activeElement));
  const a1 = await axe(p); ok("PF-4bs 3a: axe clean at 1440 on the set-up step", a1.length === 0, a1.join(" | ") || undefined);
  await p.screenshot({ path: join(SHOTS, "3a-set-up-1440.png"), fullPage: true });

  // not six digits (fail) → said on the page, nothing sent; a wrong code (fail) → the door's words, still on set-up
  const before = doors(p, "sign-in/code").length;
  await p.locator("[data-code-field]").fill("12a"); await p.getByRole("button", { name: "Finish set-up" }).click();
  ok("PF-4bs 3a fail: a code that is not 6 digits is refused on the page in words, and nothing is sent",
    (await errorText(p)) === "Type the 6 digits your authenticator app shows." && doors(p, "sign-in/code").length === before, await errorText(p));
  const secret = unbase32(key), good = new Set([-1, 0, 1].map((d) => totp(secret, step() + d)));
  let bad = "000000"; for (let i = 0; good.has(bad); i++) bad = String(100000 + i);
  await p.locator("[data-code-field]").fill(bad); await p.getByRole("button", { name: "Finish set-up" }).click();
  await p.waitForFunction((w) => document.querySelector("[data-sign-in-error]")?.textContent?.trim() === w, SIGN_IN_WORDS.code, { timeout: 15_000 });
  ok("PF-4bs 3a fail: a wrong code shows the door's words and stays on the set-up step with the same key, signed out",
    (await p.locator('[data-step="set-up"]').count()) === 1 && (await p.locator("[data-set-up-key] [aria-hidden]").innerText()).replace(/\s/g, "") === key && !(await kept(p)).includes("xr-staff-session"));

  // the right code → signed in
  const c1 = step(); await p.locator("[data-code-field]").fill(totp(secret, c1)); await p.getByRole("button", { name: "Finish set-up" }).click();
  ok("PF-4bs 3a pass: the code from the key finishes set-up and signs the person in (My account shows them)", await signedInAs(p, who));
  const store = await kept(p);
  // PF-4br part 2: a session from this page is kept in memory only (refreshed through the HttpOnly cookie); storage holds only
  // the "signed in here" mark, "1"
  ok("PF-4bs 3a: neither password, attempt nor session token is kept in storage or the address (PF-4br part 2: memory only)",
    !store.includes("xr-staff-session") && /"xr-staff-signed-in":"[0-9a-z]{4,16}"/.test(store) && !/eyJ/.test(store) && !store.includes(LOCAL_SAMPLE_PASSWORD) && !store.includes(wrong) && !doors(p, "sign-in/code").some((s) => s.body && store.includes(JSON.parse(s.body).attempt)));

  // ------------------------------------------------------------------- second sign-in, keyboard only at 375 → the code step
  const k = await newPage(375); await k.goto(`${BASE}/account`);
  await k.getByRole("heading", { name: "Sign in to your firm" }).waitFor({ timeout: 20_000 });
  await k.getByLabel("Email", { exact: true }).focus();
  await k.keyboard.type(who); await k.keyboard.press("Tab"); await k.keyboard.type(LOCAL_SAMPLE_PASSWORD); await k.keyboard.press("Enter");
  await k.locator('[data-step="code"]').waitFor({ timeout: 15_000 });
  ok("PF-4bs 3a: after set-up the next sign-in asks only for the code (no key shown), by keyboard alone",
    (await k.locator("[data-set-up-key]").count()) === 0 && (await k.locator("[data-code-field]").evaluate((e) => e === document.activeElement)));
  const a2 = await axe(k); ok("PF-4bs 3a: axe clean at 375 on the code step", a2.length === 0, a2.join(" | ") || undefined);
  const wide = await k.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  ok("PF-4bs 3a: no sideways scroll at 375", !wide);
  await k.screenshot({ path: join(SHOTS, "3a-code-375.png"), fullPage: true });
  // Start again (pass) → back to the password with the email kept
  await k.getByRole("button", { name: "Start again" }).click();
  ok("PF-4bs 3a: Start again returns to the password step, the email kept, the password empty",
    (await k.locator('[data-step="password"]').count()) === 1 && (await k.getByLabel("Email", { exact: true }).inputValue()) === who && (await k.getByLabel("Password", { exact: true }).inputValue()) === "");
  await k.getByLabel("Password", { exact: true }).fill(LOCAL_SAMPLE_PASSWORD); await k.keyboard.press("Enter");
  await k.locator('[data-step="code"]').waitFor({ timeout: 15_000 });
  // the stand-in refuses a replay of an accepted step: use the next step's code
  await k.keyboard.type(totp(secret, Math.max(step(), c1) + 1)); await k.keyboard.press("Enter");
  ok("PF-4bs 3a pass: the code signs in at 375 by keyboard alone", await signedInAs(k, who));

  // ------------------------------------------------------------------- a tampered attempt (fail) → back to the password, signed out
  const t = await newPage(); await t.goto(`${BASE}/account`);
  await t.getByRole("heading", { name: "Sign in to your firm" }).waitFor({ timeout: 20_000 });
  await t.route("**/api/platform/session/sign-in/code", async (r) => { const b = JSON.parse(r.request().postData() ?? "{}"); b.attempt = `${String(b.attempt).slice(0, -4)}AAAA`; await r.continue({ postData: JSON.stringify(b) }); });
  await typePassword(t, who, LOCAL_SAMPLE_PASSWORD); await t.locator('[data-step="code"]').waitFor({ timeout: 15_000 });
  await t.locator("[data-code-field]").fill(totp(secret, step() + 1)); await t.getByRole("button", { name: "Verify" }).click();
  await t.locator('[data-step="password"] [data-sign-in-error]').waitFor({ timeout: 15_000 });
  ok("PF-4bs 3a fail: a tampered attempt is refused, and the page returns to the password step with the door's words, signed out",
    (await errorText(t)) === SIGN_IN_WORDS.refused && !(await kept(t)).includes("xr-staff-session"), await errorText(t));

  // ------------------------------------------------------------------- a tab already holding a session (review I1, I2)
  // The tab holds a live token, /me answers 503, so the card shows in place of the page with the frame's reason.
  const held = await apiSignIn(R);
  const h = await newPage();
  await h.context().addInitScript((t) => { if (!sessionStorage.getItem("xr-staff-session")) sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: t, expiresAt: Date.now() + 3_600_000 })); }, held);
  await h.route("**/api/platform/me", (r) => r.fulfill({ status: 503, contentType: "application/problem+json", body: JSON.stringify({ title: "Unavailable", detail: "PF-4bs 3a test: who-is-signed-in is down." }) }));
  await h.goto(`${BASE}/account`); await h.getByRole("heading", { name: "Sign in to your firm" }).waitFor({ timeout: 20_000 });
  const reasonAt = await h.locator("[data-sign-in-card-failed]").count(), inStandIn = await h.locator("[data-stand-in-sign-in]").getByText("who-is-signed-in is down").count();
  ok("PF-4bs 3a (review I1) pass: the frame's reason shows once at card level, above both forms", reasonAt === 1 && (await h.getByText("who-is-signed-in is down").count()) === 1, { reasonAt });
  ok("PF-4bs 3a (review I1) fail: the frame's reason is never inside the local stand-in's section", inStandIn === 0);
  const storedBefore = await h.evaluate(() => sessionStorage.getItem("xr-staff-session"));
  await typePassword(h, who, wrong); await h.locator("[data-sign-in-error]").waitFor({ timeout: 15_000 });
  await typePassword(h, who, LOCAL_SAMPLE_PASSWORD); await h.locator('[data-step="code"]').waitFor({ timeout: 15_000 });
  await h.locator("[data-code-field]").fill(bad); await h.getByRole("button", { name: "Verify" }).click();
  await h.waitForFunction((w) => document.querySelector("[data-sign-in-error]")?.textContent?.trim() === w, SIGN_IN_WORDS.code, { timeout: 15_000 });
  const sent = [...doors(h, "sign-in"), ...doors(h, "sign-in/code")];
  ok("PF-4bs 3a (review I2) pass: with a session held, a wrong password and a wrong code are each sent with no bearer token",
    doors(h, "sign-in").length === 2 && doors(h, "sign-in/code").length === 1 && sent.every((x) => !x.auth), sent.map((x) => [x.path, x.auth]));
  ok("PF-4bs 3a (review I2) fail: those refusals never end or change the session the tab holds",
    (await h.evaluate(() => sessionStorage.getItem("xr-staff-session"))) === storedBefore && storedBefore !== null);

  // ------------------------------------------------------------------- the attempt ended by the server: back to the password
  for (const [what, status, code, words] of [["expired", 401, "ATTEMPT_EXPIRED", "That took too long. Start again."], ["too many tries", 429, "TOO_MANY_TRIES", "Too many wrong codes. Wait 15 minutes, then sign in again."]] as const) {
    const e = await newPage(); await e.goto(`${BASE}/account`);
    await e.getByRole("heading", { name: "Sign in to your firm" }).waitFor({ timeout: 20_000 });
    await e.route("**/api/platform/session/sign-in/code", (r) => r.fulfill({ status, contentType: "application/problem+json", body: JSON.stringify({ title: "Refused", detail: words, code }) }));
    await typePassword(e, who, LOCAL_SAMPLE_PASSWORD); await e.locator('[data-step="code"]').waitFor({ timeout: 15_000 });
    await e.locator("[data-code-field]").fill("123456"); await e.getByRole("button", { name: "Verify" }).click();
    await e.locator('[data-step="password"] [data-sign-in-error]').waitFor({ timeout: 15_000 });
    ok(`PF-4bs 3a: an attempt the server ends (${what}, ${status} ${code}) returns to the password step with its words, the email kept, signed out`,
      (await errorText(e)) === words && (await e.getByLabel("Email", { exact: true }).inputValue()) === who && !(await kept(e)).includes("xr-staff-session"), await errorText(e));
  }

  // ------------------------------------------------------------------- break M1: emails the server holds in Unicode
  // An accented name and a non-English domain: the browser's own email check refused the first and sent the second as
  // punycode, so neither could ever sign in by the page (the API took both).
  const owner = await apiSignIn(R);
  for (const u of [`pf4bs3-josé-${run}@example.com`, `pf4bs3-${run}@müller-law.de`]) {
    await newStaff(owner, u);
    const x = await newPage(); await x.goto(`${BASE}/account`);
    await x.getByRole("heading", { name: "Sign in to your firm" }).waitFor({ timeout: 20_000 });
    await typePassword(x, u, wrong); await x.locator("[data-sign-in-error]").waitFor({ timeout: 15_000 });
    const sentWrong = doors(x, "sign-in").map((d) => JSON.parse(d.body ?? "{}").email);
    ok(`PF-4bs 3a (break M1) fail: a wrong password for ${u} reaches the door as typed and is refused in its words`, sentWrong.length === 1 && sentWrong[0] === u && (await errorText(x)) === SIGN_IN_WORDS.refused, { sentWrong, said: await errorText(x) });
    await typePassword(x, u, LOCAL_SAMPLE_PASSWORD);
    const step = await x.locator('[data-step="set-up"]').waitFor({ timeout: 15_000 }).then(() => true, () => false);
    ok(`PF-4bs 3a (break M1) pass: ${u} with the right password reaches the set-up step`, step, await errorText(x));
  }

  // ------------------------------------------------------------------- QA-831: qa I's W5 (check_qa_r1_5_signin_walk.ts) as a test
  // Six wrong passwords for one email from one address, then the right one: every answer is the same neutral words, never
  // "don't match" for the right password, never a session; another address still reaches the next step (Lead 6 on #4738).
  const slowFrom = `198.19.${randomInt(0, 256)}.${randomInt(1, 255)}`;
  const w5 = await newPage(1440, slowFrom); await w5.goto(`${BASE}/account`);
  await w5.getByRole("heading", { name: "Sign in to your firm" }).waitFor({ timeout: 20_000 });
  const said: string[] = [];
  const answer = async (pw: string) => {
    const res = w5.waitForResponse((r) => r.url().endsWith("/api/platform/session/sign-in") && r.request().method() === "POST", { timeout: 15_000 });
    await typePassword(w5, who, pw); await res.catch(() => {});
    await w5.locator("[data-password-field]:not([readonly])").waitFor({ timeout: 15_000 }).catch(() => {});
    await w5.locator("[data-sign-in-error]").waitFor({ timeout: 15_000 }).catch(() => {});
    said.push(await errorText(w5));
  };
  for (let i = 0; i < 6; i++) await answer(`Wrong-${run}-w5-${i}`);
  await answer(LOCAL_SAMPLE_PASSWORD);
  ok("QA-831 fail (qa W5): six wrong passwords, then the right one from the same address: every answer is the neutral words, none says \"don't match\", no code step, no session",
    said.length === 7 && said.every((x) => x === SIGN_IN_WORDS.refused) && (await w5.locator('[data-step="code"], [data-step="set-up"]').count()) === 0 && !(await kept(w5)).includes("xr-staff-session"), said);
  const w5b = await newPage(1440, `198.19.${randomInt(0, 256)}.${randomInt(1, 255)}`); await w5b.goto(`${BASE}/account`);
  await w5b.getByRole("heading", { name: "Sign in to your firm" }).waitFor({ timeout: 20_000 });
  await typePassword(w5b, who, LOCAL_SAMPLE_PASSWORD);
  ok("QA-831 pass (qa W5): the same person from another address still reaches the code step",
    await w5b.locator('[data-step="code"]').waitFor({ timeout: 15_000 }).then(() => true, () => false), await errorText(w5b));

  // ------------------------------------------------------------------- the stand-in below still signs in (the demo's way)
  const s = await newPage(); await s.goto(`${BASE}/account`);
  await s.getByRole("heading", { name: "Sign in to your firm" }).waitFor({ timeout: 20_000 });
  await s.getByLabel("Firm key").fill("sample-firm"); await s.getByLabel("Work email").fill(R); await s.getByRole("button", { name: "Sign in", exact: true }).click();
  ok("PF-4bs 3a: the local stand-in below the password still signs in by firm key and email (its button and labels unchanged)", await signedInAs(s, R));
  ok("PF-4bs 3a: no page error in any browser", errors.length === 0, errors);
} finally {
  sql(`update platform_plan set seats_limit = ${plan[1]} where id = '${plan[0]}'`);
  await browser.close(); await db.$disconnect();
}
process.exit(summary() ? 1 : 0);
