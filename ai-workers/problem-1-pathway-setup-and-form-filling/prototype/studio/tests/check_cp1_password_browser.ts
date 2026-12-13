// CP1-PASSWORD (GJ10; CR-644): a client's forgotten password, change of password and sign-out of all devices, walked in a browser on
// an isolated copy (its own database and port, never :4400), each rule with a pass and a fail:
//   Forgot: an unknown email and the client's own email show the same sentence; only the client's own gets an email (demo inbox);
//   Reset: 11 characters stopped at the field; a good password → Sign in with "Your password was changed…"; the older session
//     (another device) 401 and its tab back at Sign in; the old password refused, the new one signs in; the same link again, another
//     firm's key and an expired link → "This link no longer works", no form, with "Ask for a new link";
//   Password and sign-in (from Home): a wrong current password → the server's words on its field, nothing changed; the right one →
//     "Your password was changed…", this tab still signed in, the other device's session 401;
//   Sign out of all devices → Sign in with "You've signed out on all your devices", and every session 401;
//   axe-core WCAG 2.2 A/AA on Forgot, Reset and Password and sign-in at 375 and 1440 px, no sideways scroll; no page error.
// Client A is a Sample principal made by SQL (PF-4pw's fixture pattern); the Owner invites through the staff API, the client
// activates through the API, and each link is read from the demo platform inbox. US$0, no model call; live AI off. Screenshots
// (deviceScaleFactor 1, git-ignored) in product/screens/CP1-PASSWORD/screenshots/.
// Run from prototype/:
//   zsh studio/tools/isolated.sh cp1pw 4463 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_cp1_password_browser.ts 4463 xr_studio_cp1pw
// (run-suites.sh reads that line; by hand, stop the copy afterwards: zsh studio/tools/isolated.sh cp1pw 4463 stop)
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium, type Page } from "playwright";
import launchLib from "../acceptance/lib/launch-options.cjs";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const [PORT, DBNAME] = [Number(process.argv[2] ?? 4463), process.argv[3] ?? "xr_studio_cp1pw"];
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`, STUDIO = join(import.meta.dirname, "..");
const SHOTS = join(STUDIO, "..", "..", "product", "screens", "CP1-PASSWORD", "screenshots"); mkdirSync(SHOTS, { recursive: true });
const BIN = ["/opt/homebrew/opt/postgresql@18/bin", "/usr/lib/postgresql/18/bin"].find((b) => existsSync(join(b, "psql"))) ?? "";
const sql = (q: string) => execFileSync(join(BIN, "psql"), [`postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, "-X", "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 500)}` : ""}`); };
type Ans = { status: number; body: any };   // eslint-disable-line @typescript-eslint/no-explicit-any -- API answers are read loosely, as in the other checks
const api = async (t: string | null, method: string, path: string, body?: unknown): Promise<Ans> => {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { "content-type": "application/json", ...(t ? { authorization: `Bearer ${t}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await r.text(); let b: unknown = text; try { b = JSON.parse(text); } catch { /* text */ } return { status: r.status, body: b };
};

// ------------------------------------------------------------------------------------------------ fixture (Sample)
const FA = sql(`select id from platform_firm where key = 'sample-firm'`), W = sql(`select id from workspace where key = 'demo'`);
const run = randomUUID().slice(0, 8), CMB = randomUUID(), PA = { id: randomUUID(), email: `client.pw.${run}@example.test` };
const K = randomUUID();
sql(`set session_replication_role = replica;
  insert into fo_sales_setup (firm_id) values ('${FA}') on conflict do nothing;
  insert into fo_person (id, firm_id, given_names, family_name, email, created_by, updated_at) values ('${PA.id}', '${FA}', 'Client', 'A (Sample)', '${PA.email}', 'seed:cp1pw', now());
  insert into combination (id, workspace_id, program_def_id, combination_key, label, participants, created_by) values ('${CMB}', '${W}', '${randomUUID()}', 'cp1pw-${run}', 'Sample work permit', '[]', 'seed:cp1pw');
  insert into case_client (id, workspace_id, firm_key, firm_id, client_number, display_name, display_kind, fo_person_id, created_by) values ('${K}', '${W}', 'sample-firm', '${FA}', ${900000 + Math.floor(Math.random() * 90000)}, 'Client', 'PERSON', '${PA.id}', 'seed:cp1pw');
  insert into runtime_case (id, workspace_id, combination_id, client_actor_id, created_by, case_number, client_id, firm_key, firm_id, created_at, status) values ('${randomUUID()}', '${W}', '${CMB}', 'user-P', 'seed:cp1pw', 'C-2026-${String(80000 + Math.floor(Math.random() * 9999))}', '${K}', 'sample-firm', '${FA}', now(), 'OPEN');
  insert into msg_firm (firm_id) values ('${FA}') on conflict do nothing;
  set session_replication_role = origin;`);
const TR = (await api(null, "POST", "/platform/session/local", { firmKey: "sample-firm", actorId: "user-R", secondStep: true })).body?.token as string;
/** The newest link of `kind` in the demo inbox for the client that is not one of `seen`. */
const linkOf = async (kind: "activate" | "reset", seen: string[] = []) => {
  for (let i = 0; i < 40; i++) {
    const ms = (await api(null, "GET", `/demo/platform-inbox?address=${encodeURIComponent(PA.email)}`)).body?.messages ?? [];
    for (const m of ms) { const t = new RegExp(`/portal/sample-firm/${kind}/([A-Za-z0-9_-]{43})`).exec(String(m?.body ?? ""))?.[1] ?? ""; if (t && !seen.includes(t)) return t; }
    await new Promise((r) => setTimeout(r, 250));
  }
  return "";
};
const inboxCount = async () => ((await api(null, "GET", `/demo/platform-inbox?address=${encodeURIComponent(PA.email)}`)).body?.messages ?? []).length as number;
const invited = await api(TR, "POST", `/platform/clients/${PA.id}/portal/invite`, {});
const tInv = await linkOf("activate");
const PW1 = "first sample password", PW2 = "second sample password", PW3 = "third sample password";
const activated = await api(null, "POST", `/portal/invitations/sample-firm/${tInv}/activate`, { password: PW1 });
ok("CP1-PASSWORD setup: Client A is a Sample principal of sample-firm, invited by the Owner and active with a password", !!TR && invited.status === 200 && activated.status === 200, { invited: invited.body, activated: activated.status });
const deviceToken = async (password: string) => (await api(null, "POST", "/portal/session/sign-in", { firmKey: "sample-firm", email: PA.email, password })).body?.token as string;

// ------------------------------------------------------------------------------------------------ the browser
const browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
const errs: string[] = [];
const tab = async (width = 1440) => { const ctx = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1, reducedMotion: "reduce" }); const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(e.message)); return p; };
const shot = (p: Page, name: string) => p.screenshot({ path: join(SHOTS, `cp1pw-${name}.png`), fullPage: true });
const heading = (p: Page, name: string, ms = 15_000) => p.getByRole("heading", { level: 1, name }).waitFor({ timeout: ms }).then(() => true, () => false);
const axe = async (p: Page) => (await p.waitForTimeout(300), await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0]?.target}`);
const sideways = (p: Page) => p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
const portalUrl = (rest = "", firm = "sample-firm") => `${BASE}/portal/${firm}${rest}`;
const checkAxe = async (p: Page, what: string, name: string) => { for (const w of [375, 1440]) { await p.setViewportSize({ width: w, height: 900 }); const v = await axe(p); ok(`CP1-PASSWORD axe: ${what} at ${w} px: no WCAG 2.2 A/AA violation, no sideways scroll`, v.length === 0 && !(await sideways(p)), v); await shot(p, `${name}-${w}`); } await p.setViewportSize({ width: 1440, height: 900 }); };
async function signIn(p: Page, password: string) {
  await p.goto(portalUrl("/sign-in")); await heading(p, "Sign in to your portal");
  await p.locator("[data-portal-email]").fill(PA.email); await p.locator("[data-password-field]").fill(password); await p.locator("[data-portal-submit]").click();
}
const forgot = async (p: Page, email: string) => {
  await p.goto(portalUrl("/sign-in")); await heading(p, "Sign in to your portal");
  await p.locator("[data-portal-forgot]").click(); await heading(p, "Forgot your password?");
  await p.locator("[data-portal-email]").fill(email); await p.locator("[data-portal-submit]").click();
  await p.locator("[data-portal-forgot-sent]").waitFor({ timeout: 15_000 });   // a timeout fails the run loudly
  return p.locator("[data-portal-forgot-sent]").textContent();
};

// The other device: a tab signed in with the first password, and an API session.
const other = await tab();
await signIn(other, PW1);
ok("CP1-PASSWORD setup: the other device's tab is signed in (Home)", await heading(other, "Welcome, Client A (Sample)"));
const olderToken = await deviceToken(PW1);

// Forgot: the same sentence whether or not an account uses the email
const p = await tab();
await p.goto(portalUrl("/forgot-password")); await heading(p, "Forgot your password?");
await checkAxe(p, "Forgot your password?", "forgot");
const before = await inboxCount();
const unknownWords = await forgot(p, `nobody.${run}@example.test`);
const knownWords = await forgot(p, PA.email);
ok("CP1-PASSWORD fail: an unknown email shows the same sentence as the client's own (\"If an account uses that email…\")", !!unknownWords && unknownWords === knownWords && /If an account uses that email/.test(knownWords ?? ""), [unknownWords, knownWords]);
const t1 = await linkOf("reset");
ok("CP1-PASSWORD pass: only the client's own email got a message, with a /reset/ link", !!t1 && (await inboxCount()) === before + 1);
await shot(p, "forgot-sent-1440");

// Reset
await p.goto(portalUrl(`/reset/${t1}`));
ok("CP1-PASSWORD pass: the email's link draws Choose a new password (one new-password field) with no referrer", await heading(p, "Choose a new password") && (await p.locator("[data-password-field]").getAttribute("autocomplete")) === "new-password" && (await p.locator('meta[name="referrer"][content="no-referrer"]').count()) === 1);
await checkAxe(p, "Choose a new password", "reset");
await p.locator("[data-password-field]").fill("elevenchars"); await p.locator("[data-portal-submit]").click(); await p.waitForTimeout(300);
ok("CP1-PASSWORD fail: 11 characters are stopped at the field, the link still live", (await p.locator("[data-field-error]").textContent()) === "Use at least 12 characters." && (await api(null, "GET", `/portal/password/reset/sample-firm/${t1}`)).status === 200);
await p.locator("[data-password-field]").fill(PW2); await p.locator("[data-portal-submit]").click();
ok("CP1-PASSWORD pass: a good password → Sign in with \"Your password was changed and you were signed out on every device…\", no token in the address",
  await heading(p, "Sign in to your portal") && /Your password was changed/.test(await p.locator("[data-portal-ended]").textContent() ?? "") && !p.url().includes(t1), p.url());
await shot(p, "reset-done-1440");
const older = await api(olderToken, "GET", "/portal/me");
await other.reload();
ok("CP1-PASSWORD fail: the older session after the reset → 401 SESSION_ENDED, and the other device's tab is back at Sign in", older.status === 401 && older.body?.code === "SESSION_ENDED" && await heading(other, "Sign in to your portal"), older.body);
await signIn(p, PW1);
ok("CP1-PASSWORD fail: the old password is refused at Sign in", await p.locator("[data-portal-error]").waitFor({ timeout: 10_000 }).then(() => true, () => false));
await signIn(p, PW2);
ok("CP1-PASSWORD pass: the new password signs in (Home)", await heading(p, "Welcome, Client A (Sample)"));
// Dead links: used, another firm's key, expired
const dead = async (url: string) => { const d = await tab(); await d.goto(url); const r = await heading(d, "This link no longer works") && (await d.locator("form").count()) === 0 && (await d.locator("[data-portal-ask-again]").count()) === 1; await d.context().close(); return r; };
ok("CP1-PASSWORD fail: the used link → \"This link no longer works\", no form, \"Ask for a new link\"", await dead(portalUrl(`/reset/${t1}`)));
const d2 = await forgot(await tab(), PA.email), t2 = await linkOf("reset", [t1]);
ok("CP1-PASSWORD fail: another firm's key with this firm's live link → the dead page", !!d2 && !!t2 && await dead(portalUrl(`/reset/${t2}`, "sample-solo")));
sql(`update platform_client_password_reset set created_at = now() - interval '31 minutes', expires_at = now() - interval '1 minute' where token_hash = encode(sha256(convert_to('${t2}', 'UTF8')), 'hex')`);
ok("CP1-PASSWORD fail: an expired link → the dead page", await dead(portalUrl(`/reset/${t2}`)));

// Password and sign-in (from Home)
const otherDevice = await deviceToken(PW2);
await p.locator("[data-portal-account-link]").click();
ok("CP1-PASSWORD pass: Home → \"Password and sign-in\" opens the page with Change your password and Sign out of all devices", await heading(p, "Password and sign-in") && (await p.locator("[data-portal-change-form]").count()) === 1 && (await p.locator("[data-portal-sign-out-all]").count()) === 1);
await checkAxe(p, "Password and sign-in", "account");
const fields = p.locator("[data-password-field]");
await fields.nth(0).fill("not my password at all"); await fields.nth(1).fill(PW3); await p.locator("[data-portal-change]").click();
await p.locator("[data-field-error]", { hasText: "current password" }).waitFor({ timeout: 10_000 });
ok("CP1-PASSWORD fail: a wrong current password → \"That isn't your current password.\" on its field; the other device still signed in",
  (await p.locator("[data-field-error]").first().textContent()) === "That isn't your current password." && (await api(otherDevice, "GET", "/portal/me")).status === 200);
await fields.nth(0).fill(PW2); await fields.nth(1).fill(PW3); await p.locator("[data-portal-change]").click();
await p.locator("[data-portal-changed]").waitFor({ timeout: 15_000 });
const afterChange = await api(otherDevice, "GET", "/portal/me");
const mine = JSON.parse(await p.evaluate(() => sessionStorage.getItem("xr-portal-session") ?? "{}")).token as string;
ok("CP1-PASSWORD pass: the right current password → \"Your password was changed…\", this tab still signed in", /Your password was changed/.test(await p.locator("[data-portal-changed]").textContent() ?? "") && (await api(mine, "GET", "/portal/me")).status === 200);
ok("CP1-PASSWORD fail: the other device's older session after the change → 401 SESSION_ENDED", afterChange.status === 401 && afterChange.body?.code === "SESSION_ENDED", afterChange.body);
await shot(p, "account-changed-1440");
await p.reload(); await heading(p, "Password and sign-in");
ok("CP1-PASSWORD pass (review Nit 5): a reload does not show \"Your password was changed…\" again; still signed in", (await p.locator("[data-portal-changed]").count()) === 0 && (await p.locator("[data-portal-change-form]").count()) === 1);

// Sign out of all devices
const third = await deviceToken(PW3);
await p.locator("[data-portal-sign-out-all]").click();
ok("CP1-PASSWORD pass: Sign out of all devices → Sign in with \"You've signed out on all your devices.\"", await heading(p, "Sign in to your portal") && (await p.locator("[data-portal-ended]").textContent()) === "You've signed out on all your devices.");
ok("CP1-PASSWORD fail: after Sign out of all devices every session → 401 (this tab's and another device's)", (await api(mine, "GET", "/portal/me")).status === 401 && (await api(third, "GET", "/portal/me")).status === 401);

ok("CP1-PASSWORD: no page error in any walk", errs.length === 0, errs);
await browser.close();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
