// PF-4br part 2 (R1.5; AG-1-56 as AG1-D20 (2) rules it: "no short idle timeout and no maximum session length; after 28 days
// unused, sign in again"; AG1-D20 (6): tokens not readable by page script). The web side of part 1's HttpOnly refresh
// cookie, in a real browser on an isolated copy with the local stand-in's password-and-code door (both adapters share the
// web; Cognito's own answers are part 1's check_pf4br_refresh.ts). Each rule has a pass and a fail:
//   W1 memory only: a session from the sign-in page is in no sessionStorage or localStorage key, and page script cannot read
//      the refresh cookie (document.cookie); the control: the stand-in session a page is handed IS read from storage.
//   W2 a new tab opens signed in with no password (one refresh call, with X-Requested-With); a browser that never signed in
//      here sends no refresh and shows the plain sign-in card.
//   W3 the token is refreshed before it ends when the person used the page (the browser's clock is faked: fast-forwarded
//      to a minute before expiry), and the page keeps its place; with no use since the token came, nothing is refreshed
//      (an unattended tab is not "use"), and the person's next key refreshes it.
//   W4 the idle limit: a cookie last used 27 days 23 hours ago opens a new tab signed in; one last used 28 days and 1 second
//      ago is 401 SIGN_IN_AGAIN and the page shows "Please sign in again" (axe clean, keyboard only back in). The cookie's
//      last_used is moved with the server's own secret box (a known Sample key ring this copy is started with).
//   W5 Sign out clears the cookie and the mark: a new tab shows the plain card; the old cookie value replayed is 401.
//   W6-W9 review and break findings (two people, a page's own fetch, an outage, Sales' Sign out); W10-W12 the fresh break's:
//      with person C signed in after A in one browser, A's sign-out (dormant or live) and A's revocation never sign C out or
//      clear C's cookie or mark, and a tab on the card takes up C's sign-in.
// Sample rows only; US$0, no model call.
//   zsh studio/tools/isolated.sh runtime_pf4br2 4583 start PLATFORM_IDENTITY=local PLATFORM_SECRET_BOX_KEYS=1:cGY0YnItd2ViLXJlZnJlc2gtc2FtcGxlLWtleS0zMmI= PLATFORM_SECRET_BOX_KEY_VERSION=1 && tsx studio/tests/check_pf4br_web_refresh.ts 4583 xr_studio_runtime_pf4br2
import "reflect-metadata";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { createHash, createHmac, randomBytes, randomInt } from "node:crypto";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium, type Browser, type BrowserContext, type Page, type Request } from "playwright";
import { seedSampleFirms } from "../api/src/platform/seed-sample-firms.ts";
import { aesGcmSecretBox } from "../api/src/platform/secret-box/aes-gcm.ts";
import { Secret } from "../api/src/platform/config/secret.ts";
import { client, recorder } from "./runtime/api.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
import shell from "./lib/shell.cjs"; // UI-SHELL-TESTS: the shell's moving parts, read in one place
const { signOutControl, signOutViaUserMenu, openUserMenu, accountSections } = shell;
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");
const PORT = Number(process.argv[2] ?? 4583), DBNAME = process.argv[3] ?? "xr_studio_runtime_pf4br2";
const BASE = `http://localhost:${PORT}`, STUDIO = join(import.meta.dirname, "..");
const SHOTS = join(STUDIO, "..", "..", "product", "screens", "PF-4br", "screenshots"); mkdirSync(SHOTS, { recursive: true });
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => rawSql(q).split("\n")[0].trim();
const run = Date.now().toString(36);
const FROM = `198.18.${randomInt(0, 256)}.${randomInt(1, 255)}`;   // this run's address to the door's per-address limit
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });
await seedSampleFirms(db);
const R = sql(`select email from platform_staff where actor_id = 'user-R'`);

// Pinned from api/src/platform/identity/session/sign-in.ts and refresh.ts: a change there fails here, on purpose.
const LOCAL_SAMPLE_PASSWORD = "Sample-pass-01", COOKIE = "xr_staff_refresh", DAY = 86_400_000;
// The Sample key ring this copy is started with (the usage line): the check moves a cookie's last_used with the server's box.
const box = aesGcmSecretBox({ current: 1, keys: new Map([[1, new Secret("PLATFORM_SECRET_BOX_KEYS v1", "cGY0YnItd2ViLXJlZnJlc2gtc2FtcGxlLWtleS0zMmI=")]]) });
const OWNER = { firmId: "00000000-0000-0000-0000-000000000000", purpose: "staff-refresh" } as const;
type Kept = { v: 1; via: string; s: string; a: number; r: string | null; l: number };

/** RFC 6238 (SHA-1, 30-second steps, 6 digits), written here from the RFC, not from the server's code. */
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
const lastStep = new Map<string, number>();
/** The next code the stand-in has not accepted yet for this person (it refuses a replay of an accepted step and takes one
 *  step ahead at most): waits for the next 30-second step when the one ahead is used. */
async function nextCode(secret: Buffer): Promise<string> {
  const k = secret.toString("hex");
  while ((lastStep.get(k) ?? 0) >= step() + 1) await new Promise((r) => setTimeout(r, 1_000));
  const at = Math.max(step(), (lastStep.get(k) ?? 0) + 1); lastStep.set(k, at); return totp(secret, at);
}

async function apiSignIn(email: string): Promise<string> {
  const r = await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: "sample-firm", email, secondStep: true }) });
  const b = await r.json() as { token?: string; detail?: string }; if (b.token) return b.token;
  throw new Error(`STOP  local sign-in refused for ${email} (start the copy with PLATFORM_IDENTITY=local): ${b.detail}`);
}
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
const seen: { page: Page; method: string; path: string; auth: string | null; xrw: string | null }[] = [];
const watch = (p: Page) => {
  p.on("pageerror", (e) => errors.push(String(e)));
  p.on("request", (r: Request) => { const u = new URL(r.url()); if (u.pathname.startsWith("/api/")) seen.push({ page: p, method: r.method(), path: u.pathname, auth: r.headers().authorization ?? null, xrw: r.headers()["x-requested-with"] ?? null }); });
  return p;
};
async function newContext(): Promise<BrowserContext> {
  return browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "light", reducedMotion: "reduce", extraHTTPHeaders: { "x-forwarded-for": FROM } });
}
const refreshes = (p: Page) => seen.filter((s) => s.page === p && s.method === "POST" && s.path === "/api/platform/session/refresh");
const doors = (p: Page) => seen.filter((s) => s.page === p && s.method === "POST" && s.path.startsWith("/api/platform/session/sign-in"));
const bearers = (p: Page) => seen.filter((s) => s.page === p && s.auth).map((s) => s.auth!.slice(7));
const axe = async (p: Page) => (await new AxeBuilder({ page: p }).withTags(TAGS).analyze()).violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id);
/** The "signed in here" mark: a one-way hash of the cookie holder's person (fresh break M1), never a token. */
const markOf = (p: Page) => p.evaluate(() => localStorage.getItem("xr-staff-signed-in"));
const isMark = (m: string | null, ...tokens: string[]) => !!m && /^[0-9a-z]{4,16}$/.test(m) && tokens.every((t) => !t.includes(m));
const storage = (p: Page) => p.evaluate(() => JSON.stringify({ s: { ...sessionStorage }, l: { ...localStorage }, c: document.cookie }));
const signedInAs = (p: Page, email: string, timeout = 20_000) => p.locator("[data-account]", { hasText: email }).waitFor({ timeout }).then(() => true, () => false);
const card = (p: Page) => p.getByRole("heading", { name: "Sign in to your firm" }).waitFor({ timeout: 20_000 }).then(() => true, () => false);
/** SIGNIN-LANDING (R1.80): Sign out opens the front door `/` (its "Sign in" link), no longer the card in place. */
const signedOut = (p: Page) => p.locator("[data-door-sign-in]").first().waitFor({ timeout: 20_000 }).then(() => true, () => false);
const OUT = "[data-sign-in-card], [data-door-sign-in]";
const cookieOf = async (ctx: BrowserContext) => (await ctx.cookies(`${BASE}/api/platform/session/refresh`)).find((c) => c.name === COOKIE) ?? null;
/** The context's refresh cookie with its last_used moved to `lastUsed` (resealed with the server's own box). */
async function aged(ctx: BrowserContext, lastUsed: number) {
  const c = await cookieOf(ctx); if (!c) throw new Error("no refresh cookie to age");
  const k = JSON.parse(box.open(OWNER, c.value)) as Kept;
  await ctx.addCookies([{ ...c, value: box.seal(OWNER, JSON.stringify({ ...k, l: lastUsed })) }]);
  return k;
}
/** Signs in on the card by password and code; answers the token the code step gave. */
async function signInOnCard(p: Page, email: string, secret: Buffer | null): Promise<{ token: string; secret: Buffer }> {
  await p.getByLabel("Email", { exact: true }).fill(email); await p.getByLabel("Password", { exact: true }).fill(LOCAL_SAMPLE_PASSWORD);
  await p.getByRole("button", { name: "Next", exact: true }).click();
  await p.locator('[data-step="set-up"], [data-step="code"]').first().waitFor({ timeout: 15_000 });
  const s = secret ?? unbase32((await p.locator("[data-set-up-key] [aria-hidden]").innerText()).replace(/\s/g, ""));
  const code = await nextCode(s);
  const answer = p.waitForResponse((r) => r.url().endsWith("/api/platform/session/sign-in/code"), { timeout: 15_000 });
  await p.locator("[data-code-field]").fill(code);
  await p.locator("[data-password-sign-in] form button[type=submit]").click();
  const got = await answer, body = await got.json() as { token?: string; detail?: string };
  if (got.status() !== 200 || !body.token) throw new Error(`STOP  the code step answered ${got.status()} for ${email}: ${body.detail}`);
  const token = body.token;
  return { token, secret: s };
}

const plan = sql(`select p.id || '|' || p.seats_limit from platform_subscription s join platform_plan p on p.id = s.plan_id join platform_firm f on f.id = s.firm_id where f.key = 'sample-firm' and s.status <> 'ENDED' limit 1`).split("|");
sql(`update platform_plan set seats_limit = ${Number(plan[1]) + 100} where id = '${plan[0]}'`);
try {
  const who = `pf4br2-${run}@example.com`;
  await newStaff(await apiSignIn(R), who);

  // ------------------------------------------------------------------- W1: memory only
  const ctx = await newContext();
  await ctx.clock.install();   // W3: the browser's clock, fast-forwarded below; the server's is real
  const p = watch(await ctx.newPage()); await p.goto(`${BASE}/account`);
  ok("PF-4br 2 W2 fail: a browser that never signed in here sends no refresh and shows the plain sign-in card (no \"Please sign in again\")",
    (await card(p)) && refreshes(p).length === 0 && (await p.locator("[data-sign-in-again]").count()) === 0);
  const first = await signInOnCard(p, who, null);
  ok("PF-4br 2 W1: the sign-in page signs the person in (My account shows them)", await signedInAs(p, who));
  const c1 = await cookieOf(ctx), kept1 = await storage(p);
  ok("PF-4br 2 W1 pass: the session token is in no sessionStorage or localStorage key (memory only); only the mark (a short hash of the person, not the token) is kept",
    !!first.token && !kept1.includes(first.token) && !kept1.includes("xr-staff-session") && isMark(await markOf(p), first.token), kept1.length);
  ok("PF-4br 2 W1 fail: page script cannot read the refresh cookie (HttpOnly; Secure; SameSite=Strict; Path=/api/platform/session)",
    !!c1 && c1.httpOnly && c1.secure && c1.sameSite === "Strict" && c1.path === "/api/platform/session" && !kept1.includes(COOKIE) && !kept1.includes(c1.value), c1 && { ...c1, value: "…" });
  // the control: a stand-in session handed to a page is read from storage, so the reader above is not blind
  const sctx = await newContext(), standIn = await apiSignIn(R);
  await sctx.addInitScript((t) => { if (!sessionStorage.getItem("xr-staff-session")) sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: t, expiresAt: Date.now() + 3_600_000 })); }, standIn);
  const sp = watch(await sctx.newPage()); await sp.goto(`${BASE}/account`);
  ok("PF-4br 2 W1 control: the local stand-in's session (Sample, no cookie) is still kept for its tab, and storage reads find it",
    (await signedInAs(sp, R)) && (await storage(sp)).includes(standIn) && refreshes(sp).length === 0);
  await sctx.close();

  // ------------------------------------------------------------------- W2: a new tab opens signed in, no password
  const t2 = watch(await ctx.newPage()); await t2.goto(`${BASE}/account`);
  const in2 = await signedInAs(t2, who);
  ok("PF-4br 2 W2 pass: a second tab opens signed in with no password: one refresh with X-Requested-With, no sign-in door",
    in2 && refreshes(t2).length === 1 && refreshes(t2)[0].xrw === "XMLHttpRequest" && doors(t2).length === 0 && !refreshes(t2)[0].auth, { refresh: refreshes(t2), doors: doors(t2).map((d) => d.path) });
  const kept2 = await storage(t2), tok2 = bearers(t2).at(-1) ?? "";
  ok("PF-4br 2 W2: the new tab's token is a fresh one, and it too is in no storage key", !!tok2 && tok2 !== first.token && !kept2.includes(tok2));
  const a2 = await axe(t2); ok("PF-4br 2 W2: axe clean on the restored tab at 1440", a2.length === 0, a2.join(" | ") || undefined);
  await t2.screenshot({ path: join(SHOTS, "part2-new-tab-1440.png"), fullPage: true });
  await t2.close();

  // ------------------------------------------------------------------- W3: refreshed before it ends, only after use
  const before3 = refreshes(p).length, token3 = bearers(p).at(-1) ?? first.token;
  await p.clock.fastForward(59 * 60_000 + 10_000);   // past expiry minus a minute, with no key or click since the token came
  await p.waitForTimeout(800);
  ok("PF-4br 2 W3 fail: with no use since the token came, nothing is refreshed (an unattended tab is not \"use\") and the page stays as it was",
    refreshes(p).length === before3 && (await p.locator("[data-account]", { hasText: who }).count()) === 1 && (await p.locator("[data-sign-in-card]").count()) === 0);
  await p.keyboard.press("Shift");   // the person comes back: one key
  const got3 = await p.waitForResponse((r) => r.url().endsWith("/api/platform/session/refresh"), { timeout: 10_000 }).then((r) => r.status(), () => 0);
  ok("PF-4br 2 W3 pass: the person's next key refreshes the token through the cookie (200), and the page keeps its place",
    got3 === 200 && refreshes(p).length === before3 + 1 && (await p.locator("[data-account]", { hasText: who }).count()) === 1 && (await p.locator("[data-loading]").count()) === 0);
  // now used since this token: the timer refreshes it a minute before it ends, by itself
  await p.mouse.click(5, 5);
  const before3b = refreshes(p).length;
  const next3 = p.waitForResponse((r) => r.url().endsWith("/api/platform/session/refresh"), { timeout: 10_000 }).then((r) => r.status(), () => 0);
  await p.clock.fastForward(59 * 60_000 + 10_000);
  ok("PF-4br 2 W3 pass: used since its token came, the page refreshes it before it ends with no request failing (the timer, a minute early)",
    (await next3) === 200 && refreshes(p).length === before3b + 1);
  // a move inside the app checks the session again (frame.tsx): its request shows which token is sent
  const me3 = p.waitForRequest((r) => r.url().endsWith("/api/platform/me"), { timeout: 10_000 });
  await accountSections(p).nth(1).click();
  await me3;
  const tok3 = bearers(p).at(-1) ?? "";
  ok("PF-4br 2 W3: the next request carries the refreshed token, not the first one", !!tok3 && tok3 !== token3 && tok3 !== first.token && (await p.locator("[data-staff-name]").waitFor({ timeout: 5_000 }).then(() => true, () => false)), { same3: tok3 === token3, first: tok3 === first.token, n: bearers(p).length });

  // ------------------------------------------------------------------- W4: the idle limit
  await aged(ctx, Date.now() - (27 * DAY + 23 * 3_600_000));
  const t4 = watch(await ctx.newPage()); await t4.goto(`${BASE}/account`);
  ok("PF-4br 2 W4 pass: last used 27 days 23 hours ago, a new tab opens signed in (and the cookie's last_used moves to now)",
    (await signedInAs(t4, who)) && Math.abs(JSON.parse(box.open(OWNER, (await cookieOf(ctx))!.value)).l - Date.now()) < 60_000, { refresh: refreshes(t4), l: (JSON.parse(box.open(OWNER, (await cookieOf(ctx))!.value)) as Kept).l - Date.now(), card: await t4.locator("[data-sign-in-card]").count(), body: (await t4.locator("main").innerText().catch(() => "")).slice(0, 200) });
  await t4.close();
  await aged(ctx, Date.now() - (28 * DAY + 1_000));
  const t5 = watch(await ctx.newPage());
  const ans5 = t5.waitForResponse((r) => r.url().endsWith("/api/platform/session/refresh"), { timeout: 15_000 });
  await t5.goto(`${BASE}/account`);
  const r5 = await ans5, b5 = await r5.json().catch(() => ({})) as { code?: string };
  await t5.locator("[data-sign-in-again]").waitFor({ timeout: 15_000 }).catch(() => {});
  ok("PF-4br 2 W4 fail: last used 28 days and 1 second ago, the refresh is 401 SIGN_IN_AGAIN, the cookie is cleared, and the page says \"Please sign in again\"",
    r5.status() === 401 && b5.code === "SIGN_IN_AGAIN" && (await cookieOf(ctx)) === null && (await t5.getByText("Please sign in again").count()) === 1 && (await card(t5)), { status: r5.status(), b5 });
  ok("PF-4br 2 W4: the mark is cleared with it (a later tab shows the plain card, no message)", !(await storage(t5)).includes("xr-staff-signed-in"));
  const a5 = await axe(t5); ok("PF-4br 2 W4: axe clean on \"Please sign in again\" at 1440", a5.length === 0, a5.join(" | ") || undefined);
  await t5.screenshot({ path: join(SHOTS, "part2-sign-in-again-1440.png"), fullPage: true });
  // keyboard only, back in from the message
  await t5.getByLabel("Email", { exact: true }).focus();
  await t5.keyboard.type(who); await t5.keyboard.press("Tab"); await t5.keyboard.type(LOCAL_SAMPLE_PASSWORD); await t5.keyboard.press("Enter");
  await t5.locator('[data-step="code"]').waitFor({ timeout: 15_000 });
  await t5.keyboard.type(await nextCode(first.secret)); await t5.keyboard.press("Enter");
  ok("PF-4br 2 W4: keyboard only, the person signs in again from \"Please sign in again\", and a new cookie is set",
    (await signedInAs(t5, who)) && (await cookieOf(ctx)) !== null && (await t5.locator("[data-sign-in-again]").count()) === 0, { err: await t5.locator("[data-sign-in-error]").allInnerTexts(), cookie: !!(await cookieOf(ctx)), again: await t5.locator("[data-sign-in-again]").count() });

  // ------------------------------------------------------------------- W5: Sign out
  const old5 = (await cookieOf(ctx))!.value;
  await signOutViaUserMenu(t5);
  await signedOut(t5);
  ok("PF-4br 2 W5 pass: Sign out clears the refresh cookie and the mark", (await cookieOf(ctx)) === null && !(await storage(t5)).includes("xr-staff-signed-in"));
  const t6 = watch(await ctx.newPage()); await t6.goto(`${BASE}/account`);
  ok("PF-4br 2 W5: after Sign out a new tab sends no refresh and shows the plain sign-in card", (await card(t6)) && refreshes(t6).length === 0 && (await t6.locator("[data-sign-in-again]").count()) === 0);
  const replay = await fetch(`${BASE}/api/platform/session/refresh`, { method: "POST", headers: { cookie: `${COOKIE}=${old5}`, "x-requested-with": "XMLHttpRequest" } });
  ok("PF-4br 2 W5 fail: the old cookie value replayed after Sign out is 401 SIGN_IN_AGAIN, nothing issued",
    replay.status === 401 && ((await replay.json()) as { code?: string; token?: string }).code === "SIGN_IN_AGAIN");
  await ctx.close();

  // ------------------------------------------------------------------- W6 (review r1 I1): two people in one browser
  // One browser holds one refresh cookie: the last person to sign in on the sign-in page. A tab of the first person must
  // never turn into the second at its next refresh (their token, their name, their audit lines).
  const other = `pf4br2-${run}-y@example.com`;
  await newStaff(await apiSignIn(R), other);
  const c6 = await newContext(); await c6.clock.install();
  const a6 = watch(await c6.newPage()); await a6.goto(`${BASE}/account`); await card(a6);
  await signInOnCard(a6, who, first.secret); await signedInAs(a6, who);
  const subOf = (t: string) => { try { return (JSON.parse(Buffer.from(t.split(".")[1], "base64url").toString()) as { sub?: string }).sub ?? ""; } catch { return ""; } };
  const xSub = subOf(bearers(a6).at(-1) ?? "");
  // Tab B opens without the "signed in here" mark (as a tab opened before the first sign-in would), so it shows the card;
  // the second person signs in there, and the browser's cookie becomes theirs.
  const b6 = watch(await c6.newPage()); await b6.addInitScript(() => localStorage.removeItem("xr-staff-signed-in"));
  await b6.goto(`${BASE}/account`); await card(b6); await signInOnCard(b6, other, null);
  ok("PF-4br 2 W6 pass: the second person signs in in tab B (the browser's refresh cookie is now theirs)", await signedInAs(b6, other));
  const n6 = bearers(a6).length;
  await a6.clock.fastForward(61 * 60_000);   // the token runs out, unused; then a click on a page link (break r2 m4)
  const n6all = seen.length;
  await accountSections(a6).nth(1).click();
  await a6.waitForResponse((r) => r.url().endsWith("/api/platform/session/refresh"), { timeout: 10_000 }).catch(() => null);
  await a6.waitForTimeout(1_200);
  const later6 = bearers(a6).slice(n6), y6 = (await a6.locator("[data-staff-name]").allInnerTexts()).join(" ");
  const bare6 = seen.slice(n6all).filter((x) => x.page === a6 && !x.auth && !x.path.startsWith("/api/platform/session/") && !x.path.startsWith("/api/public/"));
  ok("PF-4br 2 W6 (break r2 m4): once the refresh has ended tab A's session, no staff call is sent from it without a token", bare6.length === 0, bare6.map((x) => x.path));
  ok("PF-4br 2 W6 fail (review r1 I1): tab A never becomes the second person at its refresh: no call with their token, and it says \"Please sign in again\"",
    !!xSub && later6.every((t) => subOf(t) === xSub) && (await a6.getByText("Please sign in again").count()) === 1 && !y6.includes(other.split("@")[0]), { calls: later6.map(subOf), y6 });
  ok("PF-4br 2 W6: tab B (the second person) keeps the browser's mark and stays signed in", isMark(await markOf(b6)) && (await signedInAs(b6, other, 5_000)));
  await c6.close();

  // ------------------------------------------------------------------- W7 (review r1 I2): a page's own fetch while dormant
  // The Activity log's Export CSV sends its own fetch (not staffApi). With the token run out unused, the click starts the
  // refresh but the export goes first, with no token (the refresh is held back here, so the order is certain): its 401 must
  // not end the session, since the cookie is still good.
  const c7 = await newContext(); await c7.clock.install();
  const p7 = watch(await c7.newPage()); await p7.goto(`${BASE}/platform/activity-log`); await card(p7);
  await signInOnCard(p7, R, null);
  await p7.locator("[data-audit-export]").waitFor({ timeout: 20_000 });
  // The list must have loaded (Export CSV enabled: the button says so with aria-disabled, not disabled) before the clock is
  // moved: a list still loading when the token runs out unused waits for the person's next use, and a test click on a
  // disabled button is never sent (the CI retry of batch #5550 and the queue run of #5552 timed out here).
  await p7.waitForFunction(() => { const b = document.querySelector("[data-audit-export]"); return !!b && b.getAttribute("aria-disabled") !== "true"; }, undefined, { timeout: 30_000 });
  await p7.clock.fastForward(59 * 60_000 + 10_000); await p7.clock.fastForward(2 * 60_000);   // the token has run out, unused
  let release!: () => void; const held = new Promise<void>((r) => { release = r; });
  await p7.route("**/api/platform/session/refresh", async (r) => { await held; await r.continue(); });
  await p7.locator("[data-audit-export]").click();
  const ex7 = p7.waitForResponse((r) => r.url().includes("/api/platform/audit/export"), { timeout: 10_000 });
  await p7.locator("[data-audit-export-confirm]").click();
  const r7 = await ex7, sent7 = seen.filter((x) => x.page === p7 && x.path === "/api/platform/audit/export").at(-1);
  release(); await p7.waitForResponse((r) => r.url().endsWith("/api/platform/session/refresh"), { timeout: 10_000 }).catch(() => null);
  await p7.waitForTimeout(800);
  ok("PF-4br 2 W7 fail (review r1 I2): the export sent while the token had run out goes with no token and is 401, and that 401 does not sign the person out",
    r7.status() === 401 && !sent7?.auth && (await p7.locator("[data-sign-in-card]").count()) === 0 && (await p7.locator("[data-staff-name]").count()) === 1 && isMark(await markOf(p7)), { status: r7.status(), auth: !!sent7?.auth, card: await p7.locator("[data-sign-in-card]").count() });
  await p7.unroute("**/api/platform/session/refresh");
  const again7 = p7.waitForResponse((r) => r.url().includes("/api/platform/audit/export"), { timeout: 10_000 });
  await p7.locator("[data-audit-export]").click(); await p7.locator("[data-audit-export-confirm]").click();
  ok("PF-4br 2 W7 pass: the next Export CSV goes with the refreshed token and answers 200", (await again7).status() === 200);

  // ------------------------------------------------------------------- W8 (break r1 M2): the refresh cannot be answered
  // A short outage (the refresh answers 503) while the token runs out: no call goes without a token, the session is not
  // ended here and the mark stays; once the server answers again, the person's next key brings the session back.
  await p7.route("**/api/platform/session/refresh", (r) => r.fulfill({ status: 503, contentType: "application/problem+json", body: JSON.stringify({ status: 503, title: "Try again", code: "SIGN_IN_PROVIDER_BUSY" }) }));
  await p7.clock.fastForward(61 * 60_000);
  const n8 = seen.length;
  await accountSections(p7).nth(1).click(); await p7.waitForTimeout(1_200);
  const bare8 = seen.slice(n8).filter((x) => x.page === p7 && !x.auth && !x.path.startsWith("/api/platform/session/"));
  ok("PF-4br 2 W8 fail (break r1 M2): with the refresh answering 503, no staff call is sent without a token and the session is not ended here (no sign-in card, the mark kept)",
    bare8.length === 0 && (await p7.locator("[data-sign-in-card]").count()) === 0 && isMark(await markOf(p7)), { bare: bare8.map((x) => x.path), card: await p7.locator("[data-sign-in-card]").count() });
  const r8 = refreshes(p7).length;
  for (let i = 0; i < 5; i++) { await p7.keyboard.press("Shift"); await p7.waitForTimeout(100); }
  await p7.waitForTimeout(500);
  ok("PF-4br 2 W8 (break r2 m5): during the outage five more keys send no new refresh (one try per 30 seconds)", refreshes(p7).length === r8, refreshes(p7).length - r8);
  await p7.unroute("**/api/platform/session/refresh");
  await p7.clock.fastForward(31_000);   // past the 30-second pause
  const back8 = p7.waitForResponse((r) => r.url().endsWith("/api/platform/session/refresh"), { timeout: 10_000 }).then((r) => r.status(), () => 0);
  await p7.keyboard.press("Shift");
  ok("PF-4br 2 W8 pass: once the server answers again, the next key refreshes (200) and the person is still signed in", (await back8) === 200 && (await p7.locator("[data-staff-name]").count()) === 1);

  // ------------------------------------------------------------------- W9 (review r2 finding 5): Sign out in the Sales area
  // Sales has its own header and Sign out. On a tab whose token ran out unused, it must still sign out (the cookie cleared,
  // the mark cleared, the sign-in card), never refresh the session back.
  await p7.goto(`${BASE}/front-office/leads`);   // a reload: restored through the cookie (as W2)
  const out9 = signOutControl(p7);
  await out9.waitFor({ timeout: 20_000 });
  await p7.clock.fastForward(61 * 60_000);   // the token runs out, unused
  await signOutViaUserMenu(p7);
  await signedOut(p7);
  await p7.waitForTimeout(800);
  const s9 = await storage(p7);
  ok("PF-4br 2 W9 fail (review r2 finding 5): Sales' Sign out on a tab whose token ran out signs out: the front door (SIGNIN-LANDING), the refresh cookie and the mark cleared",
    (await p7.locator(OUT).count()) >= 1 && (await cookieOf(c7)) === null && !s9.includes("xr-staff-signed-in") && (await out9.count()) === 0, { card: await p7.locator("[data-sign-in-card]").count(), cookie: !!(await cookieOf(c7)), mark: s9.includes("xr-staff-signed-in") });
  const t9 = watch(await c7.newPage()); await t9.goto(`${BASE}/account`);
  ok("PF-4br 2 W9 pass: after it, a new tab shows the plain sign-in card and sends no refresh", (await card(t9)) && refreshes(t9).length === 0);
  await c7.close();

  // ------------------------------------------------------------------- W10-W12 (fresh break M1, m1, m2, m3): two people
  // One browser, person A (who) in tab a, then person C signs in in tab b, so the browser's cookie and mark are C's. Nothing
  // A's tab does may sign C out, clear C's cookie or clear C's mark; and a tab on the card takes up C's sign-in by itself.
  const third = `pf4br2-${run}-c@example.com`;
  await newStaff(await apiSignIn(R), third);
  let thirdSecret: Buffer | null = null;
  const ends = (p: Page) => seen.filter((x) => x.page === p && x.method === "POST" && x.path === "/api/platform/session/end");
  /** A browser with A in tab a; tab b (and tab d, if asked) opened on the card; then C signs in in tab b. */
  let menuRefreshA = 0;   // W10: A's timer refresh, with A's user menu open, before C signs in
  async function twoPeople(withD = false) {
    const c = await newContext(); await c.clock.install();
    const a = watch(await c.newPage()); await a.goto(`${BASE}/account`); await card(a);
    await signInOnCard(a, who, first.secret); await signedInAs(a, who);
    if (withD) {
      // UI-3a (fresh reviewer on 420f55b5e7): Sign out sits in the user menu. A opens it while A is still the browser's
      // only person, and A's own timer refresh runs (as A, 200) with the menu open; only then does C sign in. An hour
      // later A presses Sign out in the menu still open, so A's sign-out itself (signOutStaff, fresh break M1) is what runs.
      await openUserMenu(a);
      const r = a.waitForResponse((x) => x.url().endsWith("/api/platform/session/refresh"), { timeout: 10_000 }).then((x) => x.status(), () => 0);
      await a.clock.fastForward(61 * 60_000);
      menuRefreshA = await r;
    }
    const mA = await markOf(a);
    // b (and d) open as a tab opened before A signed in would: no mark on their first load, so they show the card
    const blank = () => { if (!sessionStorage.getItem("pf4br2-blank")) { sessionStorage.setItem("pf4br2-blank", "1"); localStorage.removeItem("xr-staff-signed-in"); } };
    const b = watch(await c.newPage()); await b.addInitScript(blank); await b.goto(`${BASE}/account`); await card(b);
    const d = withD ? watch(await c.newPage()) : null;
    if (d) { await d.addInitScript(blank); await d.goto(`${BASE}/account`); await card(d); }
    thirdSecret = (await signInOnCard(b, third, thirdSecret)).secret; await signedInAs(b, third);
    return { c, a, b, d, mA, mC: await markOf(b) };
  }
  /** C's session is still good: tab b, its token run out, refreshes at a key through the cookie (200) as C. */
  async function cStillIn(b: Page) {
    await b.clock.fastForward(61 * 60_000);
    const r = b.waitForResponse((x) => x.url().endsWith("/api/platform/session/refresh"), { timeout: 10_000 }).then((x) => x.status(), () => 0);
    await b.keyboard.press("Shift");
    return (await r) === 200 && (await signedInAs(b, third, 5_000));
  }

  // W10 (fresh break M1, m3): A's tab, its token run out unused, signs out
  const w10 = await twoPeople(true);
  ok("PF-4br 2 W10: two people in one browser: the mark is now C's (a different hash from A's)", isMark(w10.mC) && isMark(w10.mA) && w10.mC !== w10.mA, [w10.mA, w10.mC]);
  ok("PF-4br 2 W10 pass (fresh break m3): a tab already on the sign-in card takes up C's sign-in made in another tab, with no password",
    await signedInAs(w10.d!, third, 10_000), { card: await w10.d!.locator("[data-sign-in-card]").count(), refresh: refreshes(w10.d!).length });
  await w10.a.clock.fastForward(61 * 60_000);   // A's token runs out, unused, with A's menu still open
  const pressed = await w10.a.locator(`${shell.SEL.userMenu} [data-sign-out]`).click({ timeout: 5_000 }).then(() => true, () => false);
  await signedOut(w10.a); await w10.a.waitForTimeout(800);
  ok("PF-4br 2 W10 fail (fresh break M1): A's Sign out on a dormant tab sends no cookie sign-out (POST /session/end) and leaves C's cookie and mark",
    menuRefreshA === 200 && pressed && (await w10.a.locator(OUT).count()) >= 1 && ends(w10.a).length === 0 && (await cookieOf(w10.c)) !== null && (await markOf(w10.b)) === w10.mC, { menuRefreshA, pressed, ends: ends(w10.a).length, cookie: !!(await cookieOf(w10.c)), mark: await markOf(w10.b) });
  ok("PF-4br 2 W10 (fresh break M1): C is still signed in: C's tab refreshes through the cookie (200) as C", await cStillIn(w10.b));
  await w10.c.close();

  // W11 (fresh break m1): A signs out while A's token is live
  const w11 = await twoPeople();
  await signOutViaUserMenu(w11.a);
  await card(w11.a); await w11.a.waitForTimeout(800);
  ok("PF-4br 2 W11 fail (fresh break m1): A's Sign out with a live token ends A but does not clear C's cookie or C's mark",
    (await w11.a.locator("[data-sign-in-card]").count()) >= 1 && (await cookieOf(w11.c)) !== null && (await markOf(w11.b)) === w11.mC, { cookie: !!(await cookieOf(w11.c)), mark: await markOf(w11.b) });
  ok("PF-4br 2 W11 pass: C is still signed in (C's refresh 200 as C)", await cStillIn(w11.b));
  await w11.c.close();

  // W12 (fresh break m2): the owner signs A out everywhere; A's tab's next call is 401
  const w12 = await twoPeople();
  const aId = (await db.platformStaff.findFirstOrThrow({ where: { email: who } })).id;
  const soe = await fetch(`${BASE}/api/platform/staff/${aId}/sign-out-everywhere`, { method: "POST", headers: { authorization: `Bearer ${await apiSignIn(R)}` } });
  await accountSections(w12.a).nth(1).click();
  await w12.a.locator("[data-sign-in-card]").waitFor({ timeout: 10_000 }).catch(() => {});
  await w12.a.waitForTimeout(800);
  ok("PF-4br 2 W12 fail (fresh break m2): A's revoked tab ends at its 401, and C's mark stays",
    soe.status === 200 && (await w12.a.locator("[data-staff-name]").count()) === 0 && (await markOf(w12.b)) === w12.mC, { soe: soe.status, mark: await markOf(w12.b), name: await w12.a.locator("[data-staff-name]").count() });
  const e12 = watch(await w12.c.newPage()); await e12.goto(`${BASE}/account`);
  ok("PF-4br 2 W12 pass: a new tab still opens signed in as C (one refresh, no password)", (await signedInAs(e12, third)) && refreshes(e12).length === 1);
  await w12.c.close();
  ok("PF-4br 2: no page error in any browser", errors.length === 0, errors);
} finally {
  sql(`update platform_plan set seats_limit = ${plan[1]} where id = '${plan[0]}'`);
  await browser.close(); await db.$disconnect();
}
process.exit(summary() ? 1 : 0);
