// QA-1075-FIX (Major; cause on #6427, check 7 on #6433): a reload, a typed case address or a new tab gets the staff
// session back through the refresh cookie (web/src/modules/platform/session.ts restore(); the access token lives in page
// memory only), and that answer comes after the first render. The case pages' first reads went out before it, with no
// x-staff-session (web/src/lib/api.ts), so off a local copy the case door refused them "Sign in first" and they stayed
// refused. Now the case and client pages wait for the restore inside their Frame (runtime/session-restored.tsx), as the platform frame does.
// In a real browser on an isolated copy with the local stand-in: a staff member signs in on the sign-in page (password,
// set-up, code: the remembered session, memory token plus the HttpOnly refresh cookie), and the refresh's answer is held
// back 1.5 s so the race shows every time. Then, each a fresh page load:
//   pass: a typed case address, a reload of it, and the same case in a new tab each say "Checking who is signed in…"
//         while the session comes back, and EVERY /api/runtime/* call they make carries the staff session (fails on main:
//         the first calls go without it);
//   fail: a browser that never signed in here does not wait (no "Checking…") and its case calls carry no session; a
//         refused refresh (401) does not leave the page waiting: it opens, signed out.
// "Carries the session": x-staff-session on the calls through the case door (web/src/lib/api.ts: they send x-actor), or the session's own
// Authorization: Bearer on the calls of routes with permission keys (staffApi: milestones, at-risk, notes, decisions,
// timeline), which PF-4 checks and the case door never sees (case-firm-door.ts passDoor); those already waited for the
// token (enabled: !!token) before this fix.
// The local copy's door does not need the session (off a local copy it does: deploy-smoke.sh check 7 shows that on
// staging), so this check reads the headers the browser sends, not the door's answer. US$0, no model call.
//   zsh studio/tools/isolated.sh runtime_qa1075 4573 start PLATFORM_IDENTITY=local && tsx studio/tests/check_qa1075_case_session_restore_browser.ts 4573 xr_studio_runtime_qa1075
import "reflect-metadata";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { createHash, createHmac, randomBytes, randomInt } from "node:crypto";
import { chromium, type Browser, type BrowserContext, type Page } from "playwright";
import { seedSampleFirms } from "../api/src/platform/seed-sample-firms.ts";
import { client, recorder } from "./runtime/api.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";

const PORT = Number(process.argv[2] ?? 4573), DBNAME = process.argv[3] ?? "xr_studio_runtime_qa1075";
const BASE = `http://localhost:${PORT}`;
const { ok, summary } = recorder();
const { sql: rawSql, call } = client(PORT, DBNAME);
const sql = (q: string) => rawSql(q).split("\n")[0].trim();
const run = Date.now().toString(36);
const FROM = `198.18.${randomInt(0, 256)}.${randomInt(1, 255)}`;   // its own address for the doors' per-address limit
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });
await seedSampleFirms(db);
const R = sql(`select email from platform_staff where actor_id = 'user-R'`);
// Pinned from api/src/platform/identity/session/sign-in.ts (the stand-in's Sample password), as check_pf4bs_signin_page_browser.ts does.
const LOCAL_SAMPLE_PASSWORD = "Sample-pass-01";
const HOLD_MS = 1500;   // the refresh's answer is held back this long, so a page that does not wait calls first

/** RFC 6238 (SHA-1, 30-second steps, 6 digits), written here from the RFC. */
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
async function apiSignIn(email: string): Promise<string> {
  const r = await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: "sample-firm", email, secondStep: true }) });
  const b = await r.json() as { token?: string; detail?: string }; if (b.token) return b.token;
  throw new Error(`STOP  local sign-in refused for ${email} (start the copy with PLATFORM_IDENTITY=local): ${b.detail}`);
}
/** A new case officer of the Sample firm (an accepted invitation), as check_pf4bs_signin_page_browser.ts makes one. */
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
type Call = { page: Page; path: string; session: boolean };
const calls: Call[] = [];
async function newContext(): Promise<BrowserContext> {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "light", reducedMotion: "reduce", extraHTTPHeaders: { "x-forwarded-for": FROM } });
  ctx.on("page", (p) => watch(p));
  return ctx;
}
function watch(p: Page) {
  p.on("pageerror", (e) => errors.push(String(e)));
  p.on("request", (r) => { const u = new URL(r.url()); if (u.pathname.startsWith("/api/runtime/")) { const h = r.headers(); calls.push({ page: p, path: u.pathname, session: h["x-actor"] !== undefined ? !!h["x-staff-session"] : /^Bearer \S/.test(h.authorization ?? "") }); } });
}
/** Opens `url` in `p` (or reloads it) and waits for the page to settle; returns this load's case calls and whether it waited. */
async function load(p: Page, how: () => Promise<unknown>): Promise<{ calls: Call[]; waited: boolean; framed: boolean }> {
  const from = calls.length;
  let waited = false, framed = false;
  // While it waits, the Frame stays (header, main landmark): the waiting line sits inside <main> (Copilot on #6440).
  const seenWait = p.locator("[data-restoring]").waitFor({ state: "visible", timeout: HOLD_MS + 5_000 }).then(async () => {
    waited = true; framed = (await p.locator("main [data-restoring]").count()) > 0 && (await p.locator("header").count()) > 0;
  }, () => undefined);
  await how();
  await seenWait;
  await p.locator("[data-restoring]").waitFor({ state: "detached", timeout: 20_000 }).catch(() => undefined);
  await p.waitForLoadState("networkidle", { timeout: 20_000 }).catch(() => undefined);
  return { calls: calls.slice(from).filter((c) => c.page === p), waited, framed };
}
const holdRefresh = (ctx: BrowserContext, answer?: number) => ctx.route("**/api/platform/session/refresh", async (r) => {
  await new Promise((res) => setTimeout(res, HOLD_MS));
  if (answer) return r.fulfill({ status: answer, contentType: "application/problem+json", body: JSON.stringify({ title: "Sign in again", status: answer, code: "SIGN_IN_AGAIN", detail: "QA-1075 test: the refresh is refused." }) });
  return r.continue();
});
const without = (l: { calls: Call[] }) => [...new Set(l.calls.filter((c) => !c.session).map((c) => c.path.replace(/[0-9a-f-]{36}/g, "<id>")))];

const plan = sql(`select p.id || '|' || p.seats_limit from platform_subscription s join platform_plan p on p.id = s.plan_id join platform_firm f on f.id = s.firm_id where f.key = 'sample-firm' and s.status <> 'ENDED' limit 1`).split("|");
sql(`update platform_plan set seats_limit = ${Number(plan[1]) + 100} where id = '${plan[0]}'`);
try {
  // A case of the Sample firm (the configured checkpoint loaded first, as check_a24_case_number_api.ts does), opened on the API as check_as2a_cited_gates.ts opens one (the local copy's door takes x-actor).
  const released = () => sql(`select c.id from combination c where c.combination_key = 'vv.single' and exists (select 1 from config_release r where r.combination_id = c.id)`);
  if (!released()) { const l = await call("POST", "/demo/load", { sample: "configured" }, "user-A"); if (l.status >= 300) throw new Error(`STOP  the configured checkpoint did not load (${l.status})`); }
  const vv = released();
  const made = await call("POST", "/runtime/cases", { combinationId: vv, clientActor: "user-P", principal: { displayName: "Client A (Sample)" } }, "user-O");
  const caseId = String(made.body?.id ?? made.body?.case?.id ?? "");
  if (!/^[0-9a-f-]{36}$/.test(caseId)) throw new Error(`STOP  could not open a case of the Sample firm on this copy (${made.status})`);
  const who = `qa1075-${run}@example.com`;
  await newStaff(await apiSignIn(R), who);

  // ---------------------------------------------------------------- sign in on the sign-in page: the remembered session
  const ctx = await newContext();
  const p = await ctx.newPage();
  await p.goto(`${BASE}/account`);
  await p.getByRole("heading", { name: "Sign in to your firm" }).waitFor({ timeout: 20_000 });
  await p.getByLabel("Email", { exact: true }).fill(who); await p.getByLabel("Password", { exact: true }).fill(LOCAL_SAMPLE_PASSWORD);
  await p.getByRole("button", { name: "Next", exact: true }).click();
  await p.locator('[data-step="set-up"]').waitFor({ timeout: 15_000 });
  const key = unbase32((await p.locator("[data-set-up-key] [aria-hidden]").innerText()).replace(/\s/g, ""));
  await p.locator("[data-code-field]").fill(totp(key, Math.floor(Date.now() / 30_000))); await p.getByRole("button", { name: "Finish set-up" }).click();
  const signedIn = await p.locator("[data-account]", { hasText: who }).waitFor({ timeout: 20_000 }).then(() => true, () => false);
  const cookies = await ctx.cookies(), store = await p.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage }));
  ok("QA-1075 set-up: signed in on the sign-in page with the remembered session (the HttpOnly refresh cookie, the \"signed in here\" mark, no token in storage)",
    signedIn && cookies.some((c) => c.name === "xr_staff_refresh" && c.httpOnly) && store.includes("xr-staff-signed-in") && !store.includes("xr-staff-session"), { signedIn, cookies: cookies.map((c) => c.name) });

  await holdRefresh(ctx);
  // ---------------------------------------------------------------- pass: a typed case address, a reload, a new tab
  const typed = await load(p, () => p.goto(`${BASE}/cases/${caseId}`));
  ok("QA-1075 pass (typed case address): the page says \"Checking who is signed in…\" while the session comes back, and every case call carries the staff session",
    typed.waited && typed.calls.length > 0 && without(typed).length === 0, { waited: typed.waited, calls: typed.calls.length, without: without(typed) });
  const reloaded = await load(p, () => p.reload());
  ok("QA-1075 pass (reload): after a reload of the case page every case call carries the staff session",
    reloaded.waited && reloaded.calls.length > 0 && without(reloaded).length === 0, { waited: reloaded.waited, calls: reloaded.calls.length, without: without(reloaded) });
  const tab = await ctx.newPage();
  const opened = await load(tab, () => tab.goto(`${BASE}/cases/${caseId}`));
  ok("QA-1075 pass (new tab): the same case opened in a new tab: every case call carries the staff session",
    opened.waited && opened.calls.length > 0 && without(opened).length === 0, { waited: opened.waited, calls: opened.calls.length, without: without(opened) });
  const list = await load(tab, () => tab.goto(`${BASE}/cases`));
  ok("QA-1075 pass (case list, typed): the case list's calls carry the staff session too", list.calls.length > 0 && without(list).length === 0, { calls: list.calls.length, without: without(list) });
  ok("QA-1075 pass (frame kept): while each page waits, the waiting line sits inside the Frame's <main>, under its header",
    [typed, reloaded, opened].every((l) => l.framed), [typed, reloaded, opened].map((l) => l.framed));
  // The staff Clients pages (/clients/*) wait the same way (Copilot on #6440: the client half was unproven).
  const clients = await load(tab, () => tab.goto(`${BASE}/clients`));
  ok("QA-1075 pass (Clients, typed): /clients says \"Checking who is signed in…\" inside its Frame, then every call it makes carries the staff session",
    clients.waited && clients.framed && clients.calls.length > 0 && without(clients).length === 0, { waited: clients.waited, framed: clients.framed, calls: clients.calls.length, without: without(clients) });
  // The local door answers either way, so this only says the wait ends; the headers above are the proof (Copilot on #6440).
  ok("QA-1075: the waiting line goes once the session is back (each page shows its content)",
    (await tab.locator("[data-restoring]").count()) === 0 && (await p.locator("[data-restoring]").count()) === 0);
  await ctx.close();

  // ---------------------------------------------------------------- fail: no sign-in here; a refused refresh
  const fresh = await newContext(); await holdRefresh(fresh);
  const f = await fresh.newPage();
  const none = await load(f, () => f.goto(`${BASE}/cases/${caseId}`));
  ok("QA-1075 fail (never signed in here): the page does not wait (no restore, no \"Checking…\"), and its case calls carry no session (the simulated person, as before)",
    !none.waited && none.calls.length > 0 && none.calls.every((c) => !c.session), { waited: none.waited, calls: none.calls.length });
  await fresh.close();

  const refused = await newContext();
  const g = await refused.newPage();
  await g.goto(`${BASE}/account`); await g.evaluate(() => localStorage.setItem("xr-staff-signed-in", "a1b2c3d4"));   // a mark with no live cookie
  await holdRefresh(refused, 401);
  const gone = await load(g, () => g.goto(`${BASE}/cases/${caseId}`));
  ok("QA-1075 fail (refused refresh): a refresh that answers 401 does not leave the case page waiting: it says \"Checking…\", then opens, signed out (calls with no session)",
    gone.waited && (await g.locator("[data-restoring]").count()) === 0 && gone.calls.length > 0 && gone.calls.every((c) => !c.session), { waited: gone.waited, calls: gone.calls.length });
  await refused.close();
  ok("QA-1075: no page error in any of these loads", errors.length === 0, errors.slice(0, 3));
} finally {
  sql(`update platform_plan set seats_limit = ${Number(plan[1])} where id = '${plan[0]}'`);
  await browser.close(); await db.$disconnect();
}
process.exit(summary() ? 1 : 0);
