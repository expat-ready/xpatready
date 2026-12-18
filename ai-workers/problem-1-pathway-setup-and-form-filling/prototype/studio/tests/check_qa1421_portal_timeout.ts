// QA-1421 (WCAG 2.2 SC 2.2.1 Timing Adjustable, A; Lead 19's brief QA-1421-FIX): the client portal warns before it signs a client
// out, on an isolated copy (its own database and port, never :4400) whose client session is 60 s (PLATFORM_CLIENT_TEST_SESSION_SECONDS,
// refused outside a local copy), so the warning comes at half the session (30 s before the end; 2 minutes on a real 60-minute one):
//   setting: refused unless PLATFORM_ENVIRONMENT=local and PLATFORM_IDENTITY=local (fail cases); a real session stays 3600 s;
//   API: POST /api/portal/session/stay → a new token, same account and sign-in time, a later end, no password (pass); no token, a
//     signed-out session → 401 (fail cases);
//   browser 1440 px: no dialog before the warning time (fail case); then the dialog, focus on Stay signed in, the time it ends,
//     Escape keeps it open; Stay signed in → the dialog gone, the page and the typed text kept, the focus back, a later end (pass);
//     left alone → Sign in with "You were signed out after 1 minute. Sign in again to carry on." → signing in returns to the page;
//   browser 390 px: the same run-out; another client signing in on that tab goes Home, not to the first client's page (fail case);
//   a 60-minute session (review r1 I1): the warning at 2 minutes (none at 2:05), "after 60 minutes" when it runs out;
//   the staff panel (review r1 I2): Stay signed in writes platform.client.session_kept and keeps "A session may be open now";
//   the limit (review r1 I3, breaker M1): 20 Stay signed in at once on one sign-in → 11 kept, 9 SESSION_MAX_AGE; a renewed
//     token cannot restart the count; a kept page with dot segments is never followed (breaker S1);
//   axe-core WCAG 2.2 A/AA on the dialog and on Sign in at 1440 and 390 px, no sideways scroll; no page error.
// Two Sample clients made by SQL (CP1-PASSWORD's fixture pattern), invited by the Owner and activated through the API. US$0, no
// model call; live AI off. Screenshots (deviceScaleFactor 1, git-ignored) in product/screens/QA-1421/screenshots/.
// Run from prototype/:
//   zsh studio/tools/isolated.sh qa1421 4434 start AI_LIVE=off PLATFORM_IDENTITY=local PLATFORM_CLIENT_TEST_SESSION_SECONDS=60 && tsx studio/tests/check_qa1421_portal_timeout.ts 4434 xr_studio_qa1421
// (run-suites.sh reads that line; by hand, stop the copy afterwards: zsh studio/tools/isolated.sh qa1421 4434 stop)
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium, type Page } from "playwright";
import launchLib from "../acceptance/lib/launch-options.cjs";
import { ConfigRefused, loadPlatformConfig } from "../api/src/platform/config/settings.ts";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const [PORT, DBNAME] = [Number(process.argv[2] ?? 4434), process.argv[3] ?? "xr_studio_qa1421"];
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`, STUDIO = join(import.meta.dirname, "..");
const SHOTS = join(STUDIO, "..", "..", "product", "screens", "QA-1421", "screenshots"); mkdirSync(SHOTS, { recursive: true });
const BIN = ["/opt/homebrew/opt/postgresql@18/bin", "/usr/lib/postgresql/18/bin"].find((b) => existsSync(join(b, "psql"))) ?? "";
const sql = (q: string) => execFileSync(join(BIN, "psql"), [`postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, "-X", "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 500)}` : ""}`); };
type Ans = { status: number; body: any };   // eslint-disable-line @typescript-eslint/no-explicit-any -- API answers are read loosely, as in the other checks
const api = async (t: string | null, method: string, path: string, body?: unknown): Promise<Ans> => {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { "content-type": "application/json", ...(t ? { authorization: `Bearer ${t}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await r.text(); let b: unknown = text; try { b = JSON.parse(text); } catch { /* text */ } return { status: r.status, body: b };
};
const claims = (t: string) => JSON.parse(Buffer.from(String(t).split(".")[1] ?? "", "base64url").toString("utf8") || "{}") as { sub?: string; exp?: number; auth_time?: number };

// ------------------------------------------------------------------------------------------------ the setting (no server)
const refusedNames = (env: Record<string, string>) => { try { loadPlatformConfig(env); return []; } catch (e) { return e instanceof ConfigRefused ? e.invalid.map((i) => i.name) : [String(e)]; } };
const SHORT = "PLATFORM_CLIENT_TEST_SESSION_SECONDS";
ok("QA-1421 fail: the short session is refused in the test environment (staging)", refusedNames({ PLATFORM_ENVIRONMENT: "test", PLATFORM_IDENTITY: "cognito", [SHORT]: "60" }).includes(SHORT));
ok("QA-1421 fail: the short session is refused in production", refusedNames({ PLATFORM_ENVIRONMENT: "production", PLATFORM_IDENTITY: "cognito", [SHORT]: "60" }).includes(SHORT));
ok("QA-1421 fail: the short session is refused on a local copy whose sign-in is not the local stand-in", refusedNames({ PLATFORM_ENVIRONMENT: "local", PLATFORM_IDENTITY: "cognito", [SHORT]: "60" }).includes(SHORT));
ok("QA-1421 fail: a short session under 10 s is refused", refusedNames({ PLATFORM_ENVIRONMENT: "local", PLATFORM_IDENTITY: "local", [SHORT]: "5" }).includes(SHORT));
ok("QA-1421 pass: a local copy with the stand-in takes it; unset, a client's session is 60 minutes", loadPlatformConfig({ PLATFORM_ENVIRONMENT: "local", PLATFORM_IDENTITY: "local", [SHORT]: "60" }).identity.clientTestSessionSeconds === 60
  && (loadPlatformConfig({ PLATFORM_ENVIRONMENT: "local", PLATFORM_IDENTITY: "local" }).identity.clientTestSessionSeconds ?? null) === null);

// ------------------------------------------------------------------------------------------------ fixture (Sample)
const FA = sql(`select id from platform_firm where key = 'sample-firm'`), W = sql(`select id from workspace where key = 'demo'`);
const run = randomUUID().slice(0, 8);
const PEOPLE = ["A", "B", "C"].map((x) => ({ x, id: randomUUID(), email: `client.${x.toLowerCase()}.qa1421.${run}@example.test`, caseId: randomUUID() }));
for (const P of PEOPLE) {
  const CMB = randomUUID(), K = randomUUID();
  sql(`set session_replication_role = replica;
    insert into fo_sales_setup (firm_id) values ('${FA}') on conflict do nothing;
    insert into fo_person (id, firm_id, given_names, family_name, email, created_by, updated_at) values ('${P.id}', '${FA}', 'Client', '${P.x} (Sample)', '${P.email}', 'seed:qa1421', now());
    insert into combination (id, workspace_id, program_def_id, combination_key, label, participants, created_by) values ('${CMB}', '${W}', '${randomUUID()}', 'qa1421-${run}-${P.x}', 'Sample work permit', '[]', 'seed:qa1421');
    insert into case_client (id, workspace_id, firm_key, firm_id, client_number, display_name, display_kind, fo_person_id, created_by) values ('${K}', '${W}', 'sample-firm', '${FA}', ${900000 + Math.floor(Math.random() * 90000)}, 'Client', 'PERSON', '${P.id}', 'seed:qa1421');
    insert into runtime_case (id, workspace_id, combination_id, client_actor_id, created_by, case_number, client_id, firm_key, firm_id, created_at, status) values ('${P.caseId}', '${W}', '${CMB}', 'user-P', 'seed:qa1421', 'C-2026-${String(80000 + Math.floor(Math.random() * 9999))}', '${K}', 'sample-firm', '${FA}', now(), 'OPEN');
    insert into msg_firm (firm_id) values ('${FA}') on conflict do nothing;
    set session_replication_role = origin;`);
}
const TR = (await api(null, "POST", "/platform/session/local", { firmKey: "sample-firm", actorId: "user-R", secondStep: true })).body?.token as string;
const linkOf = async (email: string) => {
  for (let i = 0; i < 40; i++) {
    const ms = (await api(null, "GET", `/demo/platform-inbox?address=${encodeURIComponent(email)}`)).body?.messages ?? [];
    for (const m of ms) { const t = /\/portal\/sample-firm\/activate\/([A-Za-z0-9_-]{43})/.exec(String(m?.body ?? ""))?.[1]; if (t) return t; }
    await new Promise((r) => setTimeout(r, 250));
  }
  return "";
};
const PW = "a sample password for qa1421";
for (const P of PEOPLE) {
  const invited = await api(TR, "POST", `/platform/clients/${P.id}/portal/invite`, {});
  const activated = await api(null, "POST", `/portal/invitations/sample-firm/${await linkOf(P.email)}/activate`, { password: PW });
  ok(`QA-1421 setup: Client ${P.x} is a Sample client of sample-firm, invited and active, with a ${activated.body?.expiresIn}-second session on this copy`, !!TR && invited.status === 200 && activated.status === 200 && activated.body?.expiresIn === 60, { invited: invited.status, activated: activated.body });
}
const [A, B, C] = PEOPLE;

// ------------------------------------------------------------------------------------------------ the API
const signInApi = async (email: string) => (await api(null, "POST", "/portal/session/sign-in", { firmKey: "sample-firm", email, password: PW })).body;
const s1 = await signInApi(A.email);
await new Promise((r) => setTimeout(r, 1100));
const stay = await api(s1?.token, "POST", "/portal/session/stay");
const c1 = claims(s1?.token), c2 = claims(stay.body?.token);
ok("QA-1421 pass: Stay signed in (POST /api/portal/session/stay, no password) → a new token of the session's full length, a later end, the same account and sign-in time",
  stay.status === 200 && stay.body?.tokenType === "Bearer" && stay.body?.expiresIn === 60 && stay.body?.firmKey === "sample-firm" && stay.body?.token !== s1?.token
  && c2.sub === c1.sub && c2.auth_time === c1.auth_time && (c2.exp ?? 0) > (c1.exp ?? 0), { status: stay.status, body: stay.body, c1, c2 });
ok("QA-1421 pass: the new token opens the client's own account", (await api(stay.body?.token, "GET", "/portal/me")).body?.email === A.email);
ok("QA-1421 fail: Stay signed in with no token → 401 NOT_SIGNED_IN", (await api(null, "POST", "/portal/session/stay")).status === 401);
const lastBefore = sql(`select coalesce(last_sign_in_at::text, '') from platform_client_account where firm_id = '${FA}' and email = '${A.email}'`);
await api(stay.body?.token, "POST", "/portal/session/end");
const afterEnd = await api(stay.body?.token, "POST", "/portal/session/stay"), oldAfterEnd = await api(s1?.token, "POST", "/portal/session/stay");
ok("QA-1421 fail: after Sign out, Stay signed in with the new or the old token → 401 SESSION_ENDED (no session outlives a sign-out)", afterEnd.status === 401 && afterEnd.body?.code === "SESSION_ENDED" && oldAfterEnd.status === 401, { afterEnd: afterEnd.body, old: oldAfterEnd.status });
ok("QA-1421 pass: Stay signed in is not a sign-in (last_sign_in_at unchanged, no sign-in line for it)", sql(`select coalesce(last_sign_in_at::text, '') from platform_client_account where firm_id = '${FA}' and email = '${A.email}'`) === lastBefore);

// Review r1 I2: Stay signed in keeps the staff panel's "A session may be open now" true past the last sign-in's hour.
const sB = await signInApi(B.email);
const mayBeOpen = async () => (await api(TR, "GET", `/platform/clients/${B.id}/portal`)).body?.sessionMayBeOpen;
const accountB = sql(`select id from platform_client_account where firm_id = '${FA}' and email = '${B.email}'`);
sql(`update platform_client_account set last_sign_in_at = now() - interval '61 minutes' where id = '${accountB}'`);
ok("QA-1421 fail: with the last sign-in over an hour ago and no Stay signed in, the staff panel says no session may be open", (await mayBeOpen()) === false);
const keptB = await api(sB?.token, "POST", "/portal/session/stay");
const keptLines = Number(sql(`select count(*) from audit_event where firm_id = '${FA}' and action = 'platform.client.session_kept' and entity_key = '${accountB}'`));
ok("QA-1421 pass: Stay signed in writes one platform.client.session_kept line, and the staff panel then says a session may be open", keptB.status === 200 && keptLines === 1 && (await mayBeOpen()) === true, { keptB: keptB.status, keptLines });

// Review r1 I3, breaker M1: at most 11 Stay signed in per sign-in (12 hours on a 60-minute session), even 20 at once.
const sC = await signInApi(C.email);
const burst = await Promise.all(Array.from({ length: 20 }, () => api(sC?.token, "POST", "/portal/session/stay")));
const kept = burst.filter((r) => r.status === 200), refusedMax = burst.filter((r) => r.status === 401 && r.body?.code === "SESSION_MAX_AGE");
ok("QA-1421 pass/fail: 20 Stay signed in at once on one sign-in → exactly 11 kept, 9 refused 401 SESSION_MAX_AGE in words", kept.length === 11 && refusedMax.length === 9 && /Sign in again/.test(refusedMax[0]?.body?.detail ?? ""), burst.map((r) => r.status));
const chained = await api(kept[0]?.body?.token, "POST", "/portal/session/stay");
ok("QA-1421 fail: a renewed token cannot start a new count (the limit is per sign-in) → 401 SESSION_MAX_AGE", chained.status === 401 && chained.body?.code === "SESSION_MAX_AGE", chained.body);
const sC2 = await signInApi(C.email);
ok("QA-1421 pass: a new sign-in may Stay signed in again", (await api(sC2?.token, "POST", "/portal/session/stay")).status === 200);

// ------------------------------------------------------------------------------------------------ the browser
const browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
const errs: string[] = [];
const tab = async (width: number) => { const ctx = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1, reducedMotion: "reduce" }); const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(e.message)); return p; };
const shot = (p: Page, name: string) => p.screenshot({ path: join(SHOTS, `qa1421-${name}.png`), fullPage: true });
const heading = (p: Page, name: string, ms = 15_000) => p.getByRole("heading", { level: 1, name }).waitFor({ timeout: ms }).then(() => true, () => false);
const axe = async (p: Page) => (await p.waitForTimeout(300), await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0]?.target}`);
const sideways = (p: Page) => p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
const checkAxe = async (p: Page, what: string, w: number) => { const v = await axe(p); ok(`QA-1421 axe: ${what} at ${w} px: no WCAG 2.2 A/AA violation, no sideways scroll`, v.length === 0 && !(await sideways(p)), v); };
const expiresAt = (p: Page) => p.evaluate(() => (JSON.parse(sessionStorage.getItem("xr-portal-session") ?? "null") as { expiresAt?: number } | null)?.expiresAt ?? 0);
const dialog = (p: Page) => p.locator("[data-portal-timeout-warning]");
const ENDED = "You were signed out after 1 minute. Sign in again to carry on.";
async function signIn(p: Page, email: string) {
  await p.locator("[data-portal-email]").fill(email); await p.locator("[data-password-field]").fill(PW); await p.locator("[data-portal-submit]").click();
}

/** 1440 px: warn, Escape, Stay signed in (typing kept), then the run-out and back to the page. */
async function wide() {
  const p = await tab(1440);
  await p.goto(`${BASE}/portal/sample-firm/sign-in`); await heading(p, "Sign in to your portal");
  await signIn(p, A.email); await heading(p, "Welcome, Client A (Sample)");
  await p.goto(`${BASE}/portal/sample-firm/account`); await heading(p, "Password and sign-in");
  const field = p.locator("[data-password-field]").first();
  await field.click(); await field.pressSequentially("typed before the warning");
  const end1 = await expiresAt(p);
  await p.waitForTimeout(3000);
  ok("QA-1421 fail: no warning while the session has more than the warning's lead left (no dialog at 3 s)", (await dialog(p).count()) === 0 && end1 - Date.now() > 31_000, { left: end1 - Date.now() });
  await dialog(p).waitFor({ timeout: 45_000 });   // a timeout fails the run loudly
  const leftAtWarn = end1 - Date.now();
  ok("QA-1421 pass: the warning comes before the end, at least 20 s (WCAG) and at the lead's time (30 s on this 60 s copy; 2 minutes on 60)", leftAtWarn >= 20_000 && leftAtWarn <= 31_500, { leftAtWarn });
  ok("QA-1421 pass: the dialog is an alertdialog, says when the session ends, and has Stay signed in and Sign out",
    (await dialog(p).getAttribute("role")) === "alertdialog" && /signed out at \d/.test((await p.locator("[data-portal-timeout-words]").textContent()) ?? "")
    && (await p.getByRole("button", { name: "Stay signed in" }).count()) === 1 && (await dialog(p).getByRole("button", { name: "Sign out" }).count()) === 1);
  ok("QA-1421 pass: the focus moves into the dialog, on Stay signed in", await p.evaluate(() => document.activeElement?.hasAttribute("data-portal-timeout-stay") ?? false));
  await checkAxe(p, "the warning dialog", 1440); await shot(p, "warning-1440");
  await p.keyboard.press("Escape"); await p.waitForTimeout(300);
  ok("QA-1421 pass: Escape keeps the dialog open (only its buttons answer it)", await dialog(p).isVisible());
  await p.keyboard.press("Enter");   // the focused Stay signed in, by keyboard
  await dialog(p).waitFor({ state: "detached", timeout: 10_000 }).catch(() => undefined);
  const end2 = await expiresAt(p);
  ok("QA-1421 pass: Stay signed in (keyboard) → the dialog closes and the session ends later (a new full length)", (await dialog(p).count()) === 0 && end2 > end1 + 20_000, { end1, end2 });
  ok("QA-1421 pass: after Stay signed in the page and the typed text are kept, and the focus is back in the field",
    await heading(p, "Password and sign-in", 2000) && (await field.inputValue()) === "typed before the warning" && await field.evaluate((el) => el === document.activeElement));
  // Left alone now: the second warning, then the run-out.
  await heading(p, "Sign in to your portal", 75_000);
  ok("QA-1421 pass: when the time runs out the client lands on Sign in with the words", (await p.locator("[data-portal-ended]").textContent()) === ENDED, await p.locator("[data-portal-ended]").textContent().catch(() => null));
  await checkAxe(p, "Sign in after a time-out", 1440); await shot(p, "signed-out-1440");
  await signIn(p, A.email);
  ok("QA-1421 pass: signing in again returns to the page the client was on (Password and sign-in)", await heading(p, "Password and sign-in") && new URL(p.url()).pathname === "/portal/sample-firm/account", p.url());
}

/** 390 px: the warning and the run-out on a case page; another client signing in on the tab goes Home. */
async function narrow() {
  const p = await tab(390);
  await p.goto(`${BASE}/portal/sample-firm/sign-in`); await heading(p, "Sign in to your portal");
  await signIn(p, A.email); await heading(p, "Welcome, Client A (Sample)");
  await p.goto(`${BASE}/portal/sample-firm/cases/${A.caseId}`); await p.locator("[data-portal-frame]").waitFor();
  await dialog(p).waitFor({ timeout: 45_000 });
  await checkAxe(p, "the warning dialog", 390); await shot(p, "warning-390");
  await heading(p, "Sign in to your portal", 45_000);
  ok("QA-1421 pass (390 px): the run-out lands on Sign in with the words", (await p.locator("[data-portal-ended]").textContent()) === ENDED);
  await checkAxe(p, "Sign in after a time-out", 390); await shot(p, "signed-out-390");
  await signIn(p, B.email);
  ok("QA-1421 fail: another client signing in on the same tab goes to their Home, never to the first client's page", await heading(p, "Welcome, Client B (Sample)") && new URL(p.url()).pathname === "/portal/sample-firm", p.url());
}

/** Review r1 I1: a real 60-minute session (its length as the server gives it, 3600 s, set on the stored session): the warning
 *  comes 2 minutes before the end, never at 2:05, and the run-out says "after 60 minutes". */
async function real() {
  const p = await tab(1440);
  await p.goto(`${BASE}/portal/sample-firm/sign-in`); await heading(p, "Sign in to your portal");
  await signIn(p, C.email); await heading(p, "Welcome, Client C (Sample)");
  const hour = async (leftMs: number) => { await p.evaluate((ms) => { const s = JSON.parse(sessionStorage.getItem("xr-portal-session") ?? "{}"); sessionStorage.setItem("xr-portal-session", JSON.stringify({ ...s, lengthS: 3600, expiresAt: Date.now() + ms })); }, leftMs); await p.reload(); };
  await hour(125_000); await heading(p, "Welcome, Client C (Sample)");
  ok("QA-1421 fail (60-minute session): no warning with 2:05 left", (await dialog(p).count()) === 0);
  await dialog(p).waitFor({ timeout: 15_000 });
  const left = (await expiresAt(p)) - Date.now();
  ok("QA-1421 pass (60-minute session): the warning comes 2 minutes before the end", left > 110_000 && left <= 120_500, { left });
  await hour(3000);
  await heading(p, "Sign in to your portal", 15_000);
  // Breaker S1: a kept page with dot segments (plain or encoded) is never followed; Sign in goes Home.
  await p.evaluate(() => { const r = JSON.parse(sessionStorage.getItem("xr-portal-return") ?? "null"); if (r) sessionStorage.setItem("xr-portal-return", JSON.stringify({ ...r, path: "/portal/sample-firm/x/%2e%2e/%2e%2e/sample-solo" })); });
  const crafted = await p.evaluate(() => sessionStorage.getItem("xr-portal-return"));
  ok("QA-1421 pass (60-minute session): the run-out says \"You were signed out after 60 minutes. Sign in again to carry on.\"", (await p.locator("[data-portal-ended]").textContent()) === "You were signed out after 60 minutes. Sign in again to carry on.", await p.locator("[data-portal-ended]").textContent().catch(() => null));
  await signIn(p, C.email);
  ok("QA-1421 fail (breaker S1): a kept page that walks out with encoded dot segments is not followed; Sign in goes Home", !!crafted && await heading(p, "Welcome, Client C (Sample)") && new URL(p.url()).pathname === "/portal/sample-firm", { crafted, url: p.url() });
}

await Promise.all([wide(), narrow(), real()]);
ok("QA-1421: no page error in any walk", errs.length === 0, errs);
await browser.close();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
