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
let lastStep = 0;
/** The next code the stand-in has not accepted yet (it refuses a replay of an accepted step). */
const nextCode = (secret: Buffer) => { lastStep = Math.max(step(), lastStep + 1); return totp(secret, lastStep); };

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
const storage = (p: Page) => p.evaluate(() => JSON.stringify({ s: { ...sessionStorage }, l: { ...localStorage }, c: document.cookie }));
const signedInAs = (p: Page, email: string, timeout = 20_000) => p.locator("[data-account]", { hasText: email }).waitFor({ timeout }).then(() => true, () => false);
const card = (p: Page) => p.getByRole("heading", { name: "Sign in to your firm" }).waitFor({ timeout: 20_000 }).then(() => true, () => false);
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
  const answer = p.waitForResponse((r) => r.url().endsWith("/api/platform/session/sign-in/code") && r.status() === 200, { timeout: 15_000 });
  await p.locator("[data-code-field]").fill(nextCode(s));
  await p.locator("[data-password-sign-in] form button[type=submit]").click();
  const token = ((await (await answer).json()) as { token: string }).token;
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
  ok("PF-4br 2 W1 pass: the session token is in no sessionStorage or localStorage key (memory only); only the mark \"1\" is kept",
    !!first.token && !kept1.includes(first.token) && !kept1.includes("xr-staff-session") && kept1.includes('"xr-staff-signed-in":"1"'), kept1.length);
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
  await p.locator("[data-account-section]").nth(1).click();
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
  await t5.keyboard.type(nextCode(first.secret)); await t5.keyboard.press("Enter");
  ok("PF-4br 2 W4: keyboard only, the person signs in again from \"Please sign in again\", and a new cookie is set",
    (await signedInAs(t5, who)) && (await cookieOf(ctx)) !== null && (await t5.locator("[data-sign-in-again]").count()) === 0, { err: await t5.locator("[data-sign-in-error]").allInnerTexts(), cookie: !!(await cookieOf(ctx)), again: await t5.locator("[data-sign-in-again]").count() });

  // ------------------------------------------------------------------- W5: Sign out
  const old5 = (await cookieOf(ctx))!.value;
  await t5.getByRole("button", { name: "Sign out", exact: true }).click();
  await card(t5);
  ok("PF-4br 2 W5 pass: Sign out clears the refresh cookie and the mark", (await cookieOf(ctx)) === null && !(await storage(t5)).includes("xr-staff-signed-in"));
  const t6 = watch(await ctx.newPage()); await t6.goto(`${BASE}/account`);
  ok("PF-4br 2 W5: after Sign out a new tab sends no refresh and shows the plain sign-in card", (await card(t6)) && refreshes(t6).length === 0 && (await t6.locator("[data-sign-in-again]").count()) === 0);
  const replay = await fetch(`${BASE}/api/platform/session/refresh`, { method: "POST", headers: { cookie: `${COOKIE}=${old5}`, "x-requested-with": "XMLHttpRequest" } });
  ok("PF-4br 2 W5 fail: the old cookie value replayed after Sign out is 401 SIGN_IN_AGAIN, nothing issued",
    replay.status === 401 && ((await replay.json()) as { code?: string; token?: string }).code === "SIGN_IN_AGAIN");
  ok("PF-4br 2: no page error in any browser", errors.length === 0, errors);
  await ctx.close();
} finally {
  sql(`update platform_plan set seats_limit = ${plan[1]} where id = '${plan[0]}'`);
  await browser.close(); await db.$disconnect();
}
process.exit(summary() ? 1 : 0);
