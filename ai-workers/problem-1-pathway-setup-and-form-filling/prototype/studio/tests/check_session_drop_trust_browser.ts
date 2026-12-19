// SESSION-DROP-TRUST (BACKLOG, Lead 21, 18 Dec; the 17 Dec staging audit rated it Critical, cause unproven): "Opening
// Settings › Trust ended the signed-in session; every page after it answered 401". Walked in a real browser on an isolated
// copy with the local stand-in's password-and-code door, so the session is the same kind staging gives (the access token in
// memory, the HttpOnly refresh cookie, the "signed in here" mark), never the stand-in session a page is handed:
//   T1 pass: the Owner signs in on the card, opens Settings in the side menu, then Trust on the hub; the live box answers,
//      Verify now answers; then three more pages by the menu (Settings, Home, My account) and a reload of the last one:
//      on each the Owner is still signed in, no /api call answered 401, and no "Please sign in again" shows.
//   T1 fail (the check is not blind): the same walk with the Trust page's live read answered 401 SESSION_REVOKED (stood
//      in, in the browser only) ends the session in the page at once: the page after it shows the sign-in card.
//   T2 the leading suspect for staging, on local code: the same Owner signs in in a second browser while the first is on
//      Trust; the first browser's next call answers 401 SIGNED_IN_ELSEWHERE and it shows the sign-in card (AG-1-55).
// Sample rows only; US$0, no model call; live AI off. Run from prototype/:
//   zsh studio/tools/isolated.sh runtime_sdt 4431 start PLATFORM_IDENTITY=local PLATFORM_SECRET_BOX_KEYS=1:cGY0YnItd2ViLXJlZnJlc2gtc2FtcGxlLWtleS0zMmI= PLATFORM_SECRET_BOX_KEY_VERSION=1 && tsx studio/tests/check_session_drop_trust_browser.ts 4431 xr_studio_runtime_sdt
import { createHmac, randomInt } from "node:crypto";
import { chromium, type Browser, type BrowserContext, type Page, type Response } from "playwright";
import { client, recorder } from "./runtime/api.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
import { hubItem, openHub } from "./lib/settings-hub.ts";
import shell from "./lib/shell.cjs"; // UI-SHELL-TESTS: the shell's moving parts, read in one place
const { openAccountSection, signOutControl, staffMenuLink } = shell;

const PORT = Number(process.argv[2] ?? 4431), DBNAME = process.argv[3] ?? "xr_studio_runtime_sdt";
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`;
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => rawSql(q).split("\n")[0].trim();
const FROM = `198.18.${randomInt(0, 256)}.${randomInt(1, 255)}`;   // this run's address to the door's per-address limit
// Pinned from api/src/platform/identity/session/sign-in.ts (as check_pf4br_web_refresh.ts): a change there fails here.
const LOCAL_SAMPLE_PASSWORD = "Sample-pass-01";
const TRUST = "/platform/trust", HOME = "/home", ACCOUNT = "/account";

/** RFC 6238 (SHA-1, 30-second steps, 6 digits), written from the RFC, not from the server's code. */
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
const lastStep = new Map<string, number>();
/** The next code the stand-in has not accepted yet for this person (it refuses a replay of an accepted step). */
async function nextCode(secret: Buffer): Promise<string> {
  const k = secret.toString("hex"), step = () => Math.floor(Date.now() / 30_000);
  while ((lastStep.get(k) ?? 0) >= step() + 1) await new Promise((r) => setTimeout(r, 1_000));
  const at = Math.max(step(), (lastStep.get(k) ?? 0) + 1); lastStep.set(k, at); return totp(secret, at);
}

const browser: Browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
const errors: string[] = [];
type Seen = { method: string; path: string; status: number; code: string | null };
/** Every /api answer the page got, with a 401's code. */
function watch(p: Page): Seen[] {
  const seen: Seen[] = [];
  p.on("pageerror", (e) => errors.push(String(e)));
  p.on("response", (r: Response) => {
    const u = new URL(r.url()); if (!u.pathname.startsWith("/api/")) return;
    const row: Seen = { method: r.request().method(), path: u.pathname, status: r.status(), code: null }; seen.push(row);
    if (r.status() === 401) void r.json().then((b: { code?: string }) => { row.code = b?.code ?? null; }, () => undefined);
  });
  return seen;
}
const newContext = (): Promise<BrowserContext> => browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, colorScheme: "light", reducedMotion: "reduce", extraHTTPHeaders: { "x-forwarded-for": FROM } });
/** Signed in on this page: the header's user-menu (Sign out) control shows and no sign-in card does; on My account the
 *  person's own email shows too (the page names who is signed in). */
async function signedInAs(p: Page, email: string, timeout = 20_000): Promise<boolean> {
  const shown = await signOutControl(p).first().waitFor({ timeout }).then(() => true, () => false);
  if (!shown || (await p.locator("[data-sign-in-card], [data-door-sign-in]").count()) > 0) return false;
  return new URL(p.url()).pathname !== ACCOUNT || await p.locator("[data-account]", { hasText: email }).first().waitFor({ timeout }).then(() => true, () => false);
}
const outCard = (p: Page) => p.locator("[data-sign-in-card], [data-door-sign-in], [data-sign-in-again]").first().waitFor({ timeout: 20_000 }).then(() => true, () => false);
const againShown = (p: Page) => p.locator("[data-sign-in-again]").count();

/** Signs in on the card by password and code (the set-up step on a first sign-in); answers the code step's status. */
async function signInOnCard(p: Page, email: string, secret: Buffer | null): Promise<Buffer> {
  await p.goto(`${BASE}${ACCOUNT}`);
  await p.getByLabel("Email", { exact: true }).fill(email); await p.getByLabel("Password", { exact: true }).fill(LOCAL_SAMPLE_PASSWORD);
  await p.getByRole("button", { name: "Next", exact: true }).click();
  await p.locator('[data-step="set-up"], [data-step="code"]').first().waitFor({ timeout: 15_000 });
  const s = secret ?? unbase32((await p.locator("[data-set-up-key] [aria-hidden]").innerText()).replace(/\s/g, ""));
  const code = await nextCode(s);   // may wait for the next 30-second step: the answer's wait starts after it
  const answer = p.waitForResponse((r) => r.url().endsWith("/api/platform/session/sign-in/code"), { timeout: 15_000 });
  await p.locator("[data-code-field]").fill(code);
  await p.locator("[data-password-sign-in] form button[type=submit]").click();
  const got = await answer;
  if (got.status() !== 200) throw new Error(`STOP  the code step answered ${got.status()} for ${email}`);
  return s;
}
/** Settings in the side menu, then Trust on the hub, as a person does; waits for the live box to answer (or fail). */
async function openTrust(p: Page) {
  await openHub(p);
  await hubItem(p, TRUST).click();
  await p.waitForURL((u) => new URL(u).pathname === TRUST, { timeout: 30_000 });
}

let failed = 0;
try {
  const email = sql(`select email from platform_staff where actor_id = 'user-R'`);
  const roles = sql(`select string_agg(g.role::text, ',') from platform_staff s join platform_role_grant g on g.staff_id = s.id and g.ended_at is null where s.actor_id = 'user-R'`);
  ok("setup: the Sample firm's Owner (user-R) signs in by its email", !!email && roles.includes("OWNER"), { email, roles });

  // ------------------------------------------------------------------- T1 pass: Trust, then three pages and a reload
  const ctx = await newContext(), p = await ctx.newPage(), seen = watch(p);
  const secret = await signInOnCard(p, email, null);
  const revocations = () => sql(`select count(*) from platform_session_revocation r join platform_staff s on s.id = r.staff_id where s.actor_id = 'user-R'`);
  const revokedAtSignIn = revocations();
  ok("T1: the Owner is signed in from the sign-in card (a remembered session: refresh cookie, token in memory)", await signedInAs(p, email) && (await ctx.cookies(`${BASE}/api/platform/session/refresh`)).some((c) => c.name === "xr_staff_refresh"));
  await openTrust(p);
  await p.locator("[data-trust-walled], [data-trust-live-failed]").first().waitFor({ timeout: 30_000 });
  ok("T1: Settings › Trust opens and its live box answers (the walls line, not the failure words)", (await p.locator("[data-trust-walled]").count()) === 1, await p.locator("[data-trust-live-failed]").count());
  const verified = p.waitForResponse((r) => r.url().endsWith("/api/platform/trust/verify-chain"), { timeout: 20_000 });
  await p.locator("[data-trust-verify]").click();
  const v = await verified;
  await p.locator("[data-trust-verify-result]:not([data-trust-verify-result=''])").waitFor({ timeout: 20_000 });
  ok("T1: Verify now answers on the Trust page (200)", v.status() === 200, v.status());
  ok("T1: still signed in on the Trust page after the live read and Verify now", await signedInAs(p, email) && (await againShown(p)) === 0);
  const pages: [string, () => Promise<void>][] = [
    ["Settings (side menu)", async () => { await openHub(p); }],
    ["Home (side menu)", async () => { await staffMenuLink(p, HOME).first().click(); await p.waitForURL((u) => new URL(u).pathname === HOME, { timeout: 30_000 }); }],
    ["My account (side menu)", async () => { await openAccountSection(p, ACCOUNT); await p.waitForURL((u) => new URL(u).pathname === ACCOUNT, { timeout: 30_000 }); }],
    ["My account, reloaded (a new load: the refresh cookie)", async () => {
      const refreshed = p.waitForResponse((r) => r.url().endsWith("/api/platform/session/refresh"), { timeout: 30_000 });
      await p.reload();
      ok("T1: the reload asked for its token with the refresh cookie, and got one (200)", (await refreshed).status() === 200);
    }],
  ];
  for (const [name, go] of pages) {
    await go();
    await p.waitForLoadState("networkidle", { timeout: 30_000 });   // a timeout throws: the walk fails loudly, never skips a late 401
    ok(`T1: after Trust, ${name}: still signed in as the Owner, no "Please sign in again"`, await signedInAs(p, email) && (await againShown(p)) === 0, p.url());
  }
  const refused = seen.filter((s) => s.status === 401);
  ok("T1: no /api call of the whole walk answered 401", refused.length === 0, refused);
  ok("T1: the walk's own calls reached the Trust routes and the pages after it", seen.some((s) => s.path === "/api/platform/trust/live" && s.status === 200) && seen.filter((s) => s.path === "/api/platform/me" && s.status === 200).length >= 2, seen.length);
  ok("T1: the walk wrote no revocation of any kind for the Owner (another-device included): as many as right after the sign-in", revocations() === revokedAtSignIn, { before: revokedAtSignIn, after: revocations() });
  await ctx.close();

  // ------------------------------------------------------------------- T1 fail: a 401 on Trust's live read ends it
  const fctx = await newContext(), f = await fctx.newPage(), fseen = watch(f);
  await signInOnCard(f, email, secret);
  ok("T1 fail setup: the Owner is signed in again in a new browser", await signedInAs(f, email));
  await f.route("**/api/platform/trust/live", (r) => r.fulfill({ status: 401, contentType: "application/problem+json", body: JSON.stringify({ title: "Sign in again", status: 401, detail: "This session was ended. Sign in again.", code: "SESSION_REVOKED" }) }));
  await openTrust(f);
  ok("T1 fail: a 401 stood in on Trust's live read (in the browser only) ends the session in the page: the sign-in card shows", await outCard(f), fseen.filter((s) => s.status === 401));
  await f.unroute("**/api/platform/trust/live");
  await f.goto(`${BASE}${HOME}`);
  ok("T1 fail: the page after it shows the sign-in card, not the Owner (the detector above would have caught it)", await outCard(f) && (await signOutControl(f).count()) === 0);
  await fctx.close();

  // ------------------------------------------------------------------- T2: the leading suspect, on local code
  // One session at a time (AG-1-55): a second sign-in as the same Owner, in another browser, while the first is on Trust.
  const actx = await newContext(), a = await actx.newPage(), aseen = watch(a);
  await signInOnCard(a, email, secret);
  await openTrust(a);
  await a.locator("[data-trust-walled]").waitFor({ timeout: 30_000 });
  ok("T2 setup: the Owner is signed in and on Trust in browser A", await signedInAs(a, email));
  const bctx = await newContext(), b = await bctx.newPage();
  await signInOnCard(b, email, secret);
  ok("T2 setup: the same Owner signs in in browser B", await signedInAs(b, email));
  const refusedA = a.waitForResponse((r) => new URL(r.url()).pathname.startsWith("/api/") && r.status() === 401, { timeout: 30_000 });
  await a.locator("[data-trust-walls-again]").click();   // A's next call, still on Trust
  const r401 = await refusedA, code = ((await r401.json().catch(() => ({}))) as { code?: string }).code;
  ok("T2: A's next call after B's sign-in answers 401 SIGNED_IN_ELSEWHERE, on the Trust page (what the audit describes, with a cause that is not Trust)", code === "SIGNED_IN_ELSEWHERE", { path: new URL(r401.url()).pathname, code });
  const elsewhere = await a.locator("[data-signed-in-elsewhere]").waitFor({ timeout: 20_000 }).then(() => true, () => false);
  ok("T2: browser A then shows \"Signed in elsewhere\" (\"You signed in on another device.\") and is no longer the Owner", elsewhere && (await a.locator("[data-signed-in-elsewhere]").innerText()).includes("You signed in on another device.") && (await signOutControl(a).count()) === 0, aseen.filter((s) => s.status === 401));
  ok("T2: browser B, the newer sign-in, is still signed in", await signedInAs(b, email));
  await actx.close(); await bctx.close();
  ok("no page error in either walk", errors.length === 0, errors.slice(0, 3));
} catch (e) { failed++; console.error("FAIL ", (e as Error)?.stack ?? e); }
finally { await browser.close(); }
process.exit(summary() || failed ? 1 : 0);
