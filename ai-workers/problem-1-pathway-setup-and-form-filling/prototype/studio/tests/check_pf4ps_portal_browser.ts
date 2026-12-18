// PF-4ps (b2) (R1.62; concept screens/R1.62/concept.md §6, BR-2 to BR-6 and BR-8): the client portal's sign-in shell walked in a
// browser on an isolated copy (its own database and port, never :4400), each rule with a pass and a fail:
//   BR-5 a live link draws Set up (no-referrer on the page); the first link after a resend and a used link draw the dead page, no form;
//   BR-4 11 characters are stopped at the field (nothing sent), the email as password shows the server's field words, 12 are sent;
//        after set-up the token is not in the history (replace);
//   BR-3 a wrong password and an unknown email show the same words; the password is cleared, the email kept;
//   BR-2 the six cross-plane checks (a staff session on /portal sees Sign in; a portal session on staff pages sees the staff sign-in;
//        staff token on /api/portal/me 401; client token on /api/platform/me and /api/front-office 401; the portal walk calls only
//        /api/portal and /api/public, never with x-actor, and writes only xr-portal-session); sign-out empties ["portal"];
//   BR-6 suspend → Paused; restore → "Please sign in again." → sign in → the portal; End sessions → "Please sign in again."; revoke →
//        the server's closed words;
//   BR-8 the firm's colour drawn on Sign in and Set up; no brand for an unknown firm;
//   keyboard through every page; axe-core WCAG 2.2 A/AA on Set up, Sign in and Paused (and Forgot password, the landing) at 375,
//   1024 and 1440 px, with no sideways scroll.
// Clients A and B are Sample principals made by SQL (PF-4pw's fixture pattern); the Owner invites through the staff API and the link
// is read from the demo platform inbox. US$0, no model call; live AI off. Screenshots (deviceScaleFactor 1, git-ignored) in
// product/screens/R1.62/screenshots/.
// Run from prototype/:
//   zsh studio/tools/isolated.sh pf4ps 4461 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_pf4ps_portal_browser.ts 4461 xr_studio_pf4ps
// (run-suites.sh reads that line; by hand, stop the copy afterwards: zsh studio/tools/isolated.sh pf4ps 4461 stop)
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium, type Page } from "playwright";
import launchLib from "../acceptance/lib/launch-options.cjs";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const [PORT, DBNAME] = [Number(process.argv[2] ?? 4461), process.argv[3] ?? "xr_studio_pf4ps"];
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`, STUDIO = join(import.meta.dirname, "..");
const SHOTS = join(STUDIO, "..", "..", "product", "screens", "R1.62", "screenshots"); mkdirSync(SHOTS, { recursive: true });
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
const run = randomUUID().slice(0, 8), CMB = randomUUID();
const people = [{ id: randomUUID(), n: "A", email: `client.a.${run}@example.test` }, { id: randomUUID(), n: "B", email: `client.b.${run}@example.test` }];
const [PA] = people;   // Client B is the other principal in the firm (b3 reads its case); here A is the one who signs in
sql(`set session_replication_role = replica;
  insert into fo_sales_setup (firm_id) values ('${FA}') on conflict do nothing;
  insert into fo_person (id, firm_id, given_names, family_name, email, created_by, updated_at) values ${people.map((p) => `('${p.id}', '${FA}', 'Client', '${p.n} (Sample)', '${p.email}', 'seed:pf4ps', now())`).join(", ")};
  insert into combination (id, workspace_id, program_def_id, combination_key, label, participants, created_by) values ('${CMB}', '${W}', '${randomUUID()}', 'pf4ps-${run}', 'Sample work permit', '[]', 'seed:pf4ps');
  ${people.map((p, i) => { const k = randomUUID(); return `insert into case_client (id, workspace_id, firm_key, firm_id, client_number, display_name, display_kind, fo_person_id, created_by) values ('${k}', '${W}', 'sample-firm', '${FA}', ${900000 + Math.floor(Math.random() * 90000) + i}, 'Client', 'PERSON', '${p.id}', 'seed:pf4ps');
    insert into runtime_case (id, workspace_id, combination_id, client_actor_id, created_by, case_number, client_id, firm_key, firm_id, created_at, status) values ('${randomUUID()}', '${W}', '${CMB}', 'user-P', 'seed:pf4ps', 'C-2026-${String(90000 + Math.floor(Math.random() * 4999) * 2 + i)}', '${k}', 'sample-firm', '${FA}', now(), 'OPEN');`; }).join("\n")}
  insert into msg_firm (firm_id) values ('${FA}') on conflict do nothing;
  set session_replication_role = origin;`);
const staffToken = async (actorId: string) => (await api(null, "POST", "/platform/session/local", { firmKey: "sample-firm", actorId, secondStep: true })).body?.token as string;
const TR = await staffToken("user-R");
const act = (p: string, verb: string, body: unknown = {}) => api(TR, "POST", `/platform/clients/${p}/portal/${verb}`, body);
/** The newest invitation link in the demo inbox that is not one of `seen` (the send is marked delivered a moment later). */
const linkOf = async (email: string, seen: string[] = []) => {
  for (let i = 0; i < 40; i++) {
    const m = (await api(null, "GET", `/demo/platform-inbox?address=${encodeURIComponent(email)}`)).body?.messages?.[0];
    const t = /\/portal\/sample-firm\/activate\/([A-Za-z0-9_-]{20,})/.exec(String(m?.body ?? ""))?.[1] ?? "";
    if (t && !seen.includes(t)) return t;
    await new Promise((r) => setTimeout(r, 250));
  }
  return "";
};
const COLOUR = "#7a1f4e", RGB = "rgb(122, 31, 78)";
const brand = await api(TR, "PUT", "/platform/branding", { colour: COLOUR });
const invA = await act(PA.id, "invite"), t1 = await linkOf(PA.email);
const resent = await act(PA.id, "resend"), t2 = await linkOf(PA.email, [t1]);
ok("PF-4ps b2 setup: Clients A and B are Sample principals of sample-firm; the Owner set the firm's colour, invited A and resent (two links in the demo inbox)",
  !!TR && brand.status === 200 && invA.status === 200 && resent.status === 200 && !!t1 && !!t2 && t1 !== t2, { brand: brand.status, invA: invA.body, resent: resent.body });

// ------------------------------------------------------------------------------------------------ the browser
const browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
const errs: string[] = [];
const tab = async (width = 1440) => { const ctx = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1, reducedMotion: "reduce" }); const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(e.message)); return p; };
const shot = (p: Page, name: string) => p.screenshot({ path: join(SHOTS, `pf4ps-b2-${name}.png`), fullPage: true });
const heading = (p: Page, name: string, ms = 15_000) => p.getByRole("heading", { level: 1, name }).waitFor({ timeout: ms }).then(() => true, () => false);
const settled = (p: Page) => p.locator('[data-brand-state="brand"], [data-brand-state="none"]').first().waitFor({ timeout: 15_000 }).then(() => true, () => false);
const axe = async (p: Page) => (await p.waitForTimeout(300), await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0]?.target}`);
const sideways = (p: Page) => p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
const portalUrl = (rest = "") => `${BASE}/portal/sample-firm${rest}`;
/** Every API request a page makes, with whether it carried x-actor. */
const watch = (p: Page) => { const seen: { path: string; actor: boolean }[] = []; p.on("request", (r) => { const u = new URL(r.url()); if (u.pathname.startsWith("/api/")) seen.push({ path: u.pathname, actor: !!r.headers()["x-actor"] }); }); return seen; };
async function signIn(p: Page, email: string, password: string) {
  await p.goto(portalUrl("/sign-in")); await heading(p, "Sign in to your portal");
  await p.locator("[data-portal-email]").fill(email); await p.locator("[data-password-field]").fill(password); await p.locator("[data-portal-submit]").click();
}

// BR-5 + BR-8: the resent-first link is dead; the live link draws Set up with the brand and no referrer
const setUp = await tab(), calls = watch(setUp);
await setUp.goto(portalUrl(`/activate/${t1}`));
ok("PF-4ps b2 BR-5 fail: the first link after a resend draws \"This link no longer works\" with the server's words and no form",
  await heading(setUp, "This link no longer works") && /Ask your firm to send you a new one/.test(await setUp.locator("[data-portal-state-words]").textContent() ?? "") && (await setUp.locator("form").count()) === 0, { words: await setUp.locator("[data-portal-state-words]").allTextContents(), check: (await api(null, "GET", `/portal/invitations/sample-firm/${t1}`)).status });
await setUp.goto(portalUrl(`/activate/${t2}`));
ok("PF-4ps b2 BR-5 pass: the live link draws Set up your portal (one password field, Show, Set up my portal)",
  await heading(setUp, "Set up your portal") && (await setUp.locator("[data-password-field]").count()) === 1 && (await setUp.locator("[data-password-field]").getAttribute("autocomplete")) === "new-password");
ok("PF-4ps b2 BR-5 pass: the activate page carries <meta name=\"referrer\" content=\"no-referrer\">", (await setUp.locator('meta[name="referrer"][content="no-referrer"]').count()) === 1);
await settled(setUp);
ok("PF-4ps b2 BR-8 pass: Set up draws the firm's colour on the header's rule and its name", await setUp.locator("header").evaluate((h) => getComputedStyle(h).borderBottomColor) === RGB && (await setUp.locator("[data-firm-name]").textContent())?.includes("Sample"));
for (const w of [375, 1024, 1440]) { await setUp.setViewportSize({ width: w, height: 900 }); const v = await axe(setUp); ok(`PF-4ps b2 axe: Set up at ${w} px: no WCAG 2.2 A/AA violation, no sideways scroll`, v.length === 0 && !(await sideways(setUp)), v); await shot(setUp, `set-up-${w}`); }
await setUp.setViewportSize({ width: 1440, height: 900 });
// keyboard: from the heading, Tab reaches the password, Show, then the button
await setUp.locator("h1").focus();
const order: string[] = [];
for (let i = 0; i < 3; i++) { await setUp.keyboard.press("Tab"); order.push(await setUp.evaluate(() => { const e = document.activeElement as HTMLElement; return e.dataset.passwordField !== undefined ? "password" : e.dataset.passwordShow !== undefined ? "show" : e.dataset.portalSubmit !== undefined ? "submit" : e.tagName; })); }
ok("PF-4ps b2 keyboard: Set up: Tab goes password → Show → Set up my portal", order.join(",") === "password,show,submit", order);
// BR-4: 11 stopped, the email refused by the server, 12 sent
const field = setUp.locator("[data-password-field]");
const posts = () => calls.filter((c) => c.path.endsWith("/activate")).length;
await field.fill("elevenchars"); await setUp.keyboard.press("Enter"); await setUp.waitForTimeout(400);
ok("PF-4ps b2 BR-4 fail: 11 characters are stopped at the field (\"Use at least 12 characters.\"), nothing sent", (await setUp.locator("[data-field-error]").textContent()) === "Use at least 12 characters." && posts() === 0 && (await field.getAttribute("aria-invalid")) === "true");
await field.fill(PA.email); await setUp.locator("[data-portal-submit]").click();
await setUp.locator("[data-field-error]", { hasText: "not your email" }).waitFor({ timeout: 10_000 });   // a timeout fails the run loudly
ok("PF-4ps b2 BR-4 fail: the email as the password shows the server's field words on the field", /Choose a password that is not your email address/.test(await setUp.locator("[data-field-error]").textContent() ?? "") && posts() === 1);
await setUp.locator("[data-password-show]").click();
ok("PF-4ps b2 BR-4 pass: Show turns the field to text (aria-pressed true)", (await field.getAttribute("type")) === "text" && (await setUp.locator("[data-password-show]").getAttribute("aria-pressed")) === "true");
await field.fill("twelve chars"); await setUp.locator("[data-portal-submit]").click();
await setUp.waitForURL(portalUrl(""), { timeout: 15_000 });
ok("PF-4ps b2 BR-4 pass: 12 characters are sent and set up the portal: the landing greets the client by name", posts() === 2 && await heading(setUp, "Welcome, Client A (Sample)"), { posts: posts(), url: setUp.url() });
ok("PF-4ps b2 BR-5 pass: after set-up the address has no token and Back does not return to the link", !setUp.url().includes("/activate/") && (await setUp.goBack().then(() => !setUp.url().includes(t2), () => true)));
await setUp.goto(portalUrl(`/activate/${t2}`));
ok("PF-4ps b2 BR-5 fail: the used link draws the dead page, no form", await heading(setUp, "This link no longer works") && (await setUp.locator("form").count()) === 0);
const pw12 = "twelve chars";

// BR-2: the portal walk's calls, its storage, sign-out
await setUp.goto(portalUrl(""));
await heading(setUp, `Welcome, Client A (Sample)`);
const stores = await setUp.evaluate(() => ({ portal: sessionStorage.getItem("xr-portal-session"), staff: sessionStorage.getItem("xr-staff-session") }));
const clientToken = JSON.parse(stores.portal ?? "{}").token as string;
ok("PF-4ps b2 BR-2 pass (5 of 6): the portal session is kept under xr-portal-session only; xr-staff-session is never written", !!clientToken && stores.staff === null, stores);
const other = calls.filter((c) => !c.path.startsWith("/api/portal/") && !c.path.startsWith("/api/public/"));
ok("PF-4ps b2 BR-2 pass (6 of 6): every call of the portal walk went to /api/portal or /api/public, none with x-actor", calls.length > 3 && other.length === 0 && calls.every((c) => !c.actor), { other, actor: calls.filter((c) => c.actor) });
const pf = await api(clientToken, "GET", "/platform/me"), fo = await api(clientToken, "GET", "/front-office/leads"), sm = await api(await staffToken("user-O"), "GET", "/portal/me");   // another staff member: a second Owner sign-in would end TR (one session per person)
ok("PF-4ps b2 BR-2 fail (3, 4 of 6): the client token on /api/platform/me and /api/front-office → 401; a staff token on /api/portal/me → 401", pf.status === 401 && fo.status === 401 && sm.status === 401, [pf.status, fo.status, sm.status]);
await setUp.goto(`${BASE}/clients`);
ok("PF-4ps b2 BR-2 fail (2 of 6): a portal session on a staff page (/clients) sees the staff sign-in, not the client's data", await heading(setUp, "Sign in to your firm") && !(await setUp.locator("body").textContent())?.includes("Client A (Sample)"));
await setUp.goto(portalUrl(""));
await heading(setUp, `Welcome, Client A (Sample)`);
for (const w of [375, 1024, 1440]) { await setUp.setViewportSize({ width: w, height: 900 }); const v = await axe(setUp); ok(`PF-4ps b2 axe: the signed-in landing at ${w} px: no violation, no sideways scroll`, v.length === 0 && !(await sideways(setUp)), v); await shot(setUp, `landing-${w}`); }
await setUp.locator("h1").focus(); await setUp.keyboard.press("Shift+Tab");
ok("PF-4ps b2 keyboard: the landing: Sign out is reached by keyboard", await setUp.evaluate(() => (document.activeElement as HTMLElement).dataset.portalSignOut !== undefined));
const before = await setUp.evaluate(() => Number(document.documentElement.dataset.portalAnswers ?? 0));
await setUp.locator("[data-portal-sign-out]").click();
await heading(setUp, "Sign in to your portal");
const after = await setUp.evaluate(() => ({ n: document.documentElement.dataset.portalAnswers, kept: sessionStorage.getItem("xr-portal-session") }));
ok("PF-4ps b2 BR-2 pass: sign-out empties [\"portal\"] (answers before > 0, after 0), forgets the session and says \"You've signed out on all your devices.\"",
  before > 0 && after.n === "0" && after.kept === null && (await setUp.locator("[data-portal-ended]").textContent()) === "You've signed out on all your devices.", { before, after });
ok("PF-4ps b2 BR-2 fail: the signed-out token is refused by the server (401)", (await api(clientToken, "GET", "/portal/me")).status === 401);

// BR-2 (1 of 6): a staff session in the tab does not open the portal
const staffTab = await tab();
await staffTab.goto(`${BASE}/clients`);
await staffTab.evaluate((t) => sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: t, expiresAt: Date.now() + 3_600_000 })), TR);
await staffTab.goto(portalUrl(""));
ok("PF-4ps b2 BR-2 fail (1 of 6): a staff session on /portal/<firm> sees Sign in to your portal", await heading(staffTab, "Sign in to your portal") && staffTab.url().endsWith("/sign-in"));

// BR-3: one answer for a wrong try; BR-8 on Sign in
const s = await tab();
await signIn(s, PA.email, "not the password at all");
const wrong = await s.locator("[data-portal-error]").textContent({ timeout: 15_000 });
const keptEmail = await s.locator("[data-portal-email]").inputValue(), clearedPw = await s.locator("[data-password-field]").inputValue();
await signIn(s, `nobody.${run}@example.test`, "not the password at all");
const unknown = await s.locator("[data-portal-error]").textContent({ timeout: 15_000 });
ok("PF-4ps b2 BR-3 fail: a wrong password and an unknown email show the same server words", !!wrong && wrong === unknown && /That didn't work/.test(wrong), { wrong, unknown });
ok("PF-4ps b2 BR-3 pass: after a refusal the email is kept and the password cleared", keptEmail === PA.email && clearedPw === "");
// breaker N1: two submits in one task send one request
const sCalls = watch(s);
await s.locator("[data-portal-email]").fill(PA.email); await s.locator("[data-password-field]").fill("not the password at all");
await s.evaluate(() => { const f = document.querySelector("form")!; f.requestSubmit(); f.requestSubmit(); });
await s.locator("[data-portal-error]").waitFor({ timeout: 15_000 });
ok("PF-4ps b2 BR-3 fail (breaker N1): two submits in one task send one sign-in request", sCalls.filter((x) => x.path.endsWith("/session/sign-in")).length === 1, sCalls);
await settled(s);
ok("PF-4ps b2 BR-8 pass: Sign in draws the firm's colour from its own address", await s.locator("header").evaluate((h) => getComputedStyle(h).borderBottomColor) === RGB && (await s.locator("[data-brand-colour]").getAttribute("data-brand-colour")) === COLOUR);
for (const w of [375, 1024, 1440]) { await s.setViewportSize({ width: w, height: 900 }); const v = await axe(s); ok(`PF-4ps b2 axe: Sign in at ${w} px: no violation, no sideways scroll`, v.length === 0 && !(await sideways(s)), v); await shot(s, `sign-in-${w}`); }
await s.setViewportSize({ width: 1440, height: 900 });
await s.goto(portalUrl("/sign-in")); await heading(s, "Sign in to your portal"); await s.locator("h1").focus();
const keys: string[] = [];
for (let i = 0; i < 5; i++) { await s.keyboard.press("Tab"); keys.push(await s.evaluate(() => { const e = document.activeElement as HTMLElement; return e.dataset.portalEmail !== undefined ? "email" : e.dataset.passwordField !== undefined ? "password" : e.dataset.passwordShow !== undefined ? "show" : e.dataset.portalSubmit !== undefined ? "submit" : e.dataset.portalForgot !== undefined ? "forgot" : e.tagName; })); }
ok("PF-4ps b2 keyboard: Sign in: Tab goes email → password → Show → Sign in → Forgot your password?", keys.join(",") === "email,password,show,submit,forgot", keys);
await s.keyboard.press("Enter");
// CP1-PASSWORD: the page is a form now (the email the client signs in with), no longer "Contact <firm>".
ok("PF-4ps b2 keyboard: Enter on \"Forgot your password?\" opens the page: the email field to ask for a link", await heading(s, "Forgot your password?") && (await s.locator("main [data-portal-email]").count()) === 1);
for (const w of [375, 1440]) { await s.setViewportSize({ width: w, height: 900 }); const v = await axe(s); ok(`PF-4ps b2 axe: Forgot password at ${w} px: no violation`, v.length === 0 && !(await sideways(s)), v); }
await s.setViewportSize({ width: 1440, height: 900 });
// review b2 I2: the brand is decoration: a held branding read never keeps Sign in from showing past the 3 s wait
const slow = await tab();
await slow.route("**/api/public/firms/sample-firm/branding", async (r) => { await new Promise((x) => setTimeout(x, 8_000)); await r.continue().catch(() => undefined); });
const t0 = Date.now();
await slow.goto(portalUrl("/sign-in"));
const shown = await heading(slow, "Sign in to your portal", 6_000), ms = Date.now() - t0;
ok("PF-4ps b2 BR-8 fail (review b2 I2): with the branding read held 8 s, Sign in draws its form within the 3 s wait, without a brand", shown && ms < 6_000 && (await slow.locator("[data-portal-email]").count()) === 1 && (await slow.locator("[data-brand-state]").getAttribute("data-brand-state")) === "none", { ms });
await slow.waitForTimeout(6_000);
ok("PF-4ps b2 BR-8 pass (review b2 I2): the late brand changes nothing once drawn without it", (await slow.locator("[data-brand-state]").getAttribute("data-brand-state")) === "none");
await slow.context().close();
const u = await tab();
await u.goto(`${BASE}/portal/no-such-firm-${run}/sign-in`); await heading(u, "Sign in to your portal"); await settled(u);
ok("PF-4ps b2 BR-8 fail: an unknown firm's Sign in draws no brand (no colour, no logo, no firm name)", (await u.locator("[data-brand-state]").getAttribute("data-brand-state")) === "none" && (await u.locator("[data-brand-logo]").count()) === 0 && (await u.locator("[data-firm-name]").textContent()) === "");

// BR-6: suspend → Paused; restore → Please sign in again → sign in → the portal; End sessions; revoke
const c = await tab();
await signIn(c, PA.email, pw12);
ok("PF-4ps b2 BR-6 pass: Client A signs in with the password set up above and reaches the portal", await heading(c, "Welcome, Client A (Sample)"));
const sus = await act(PA.id, "suspend", { reason: "Sample: paperwork check" });
await c.reload();
ok("PF-4ps b2 BR-6 fail: after Suspend the next load shows \"Your access is paused\" in the server's words", sus.status === 200 && await heading(c, "Your access is paused") && /paused. Contact your firm/.test(await c.locator("[data-portal-state-words]").textContent() ?? ""), sus.body);
for (const w of [375, 1024, 1440]) { await c.setViewportSize({ width: w, height: 900 }); const v = await axe(c); ok(`PF-4ps b2 axe: Paused at ${w} px: no violation, no sideways scroll`, v.length === 0 && !(await sideways(c)), v); await shot(c, `paused-${w}`); }
await c.setViewportSize({ width: 1440, height: 900 });
await c.locator("h1").focus(); await c.keyboard.press("Tab");
ok("PF-4ps b2 keyboard: Paused: Tab reaches Sign out (a paused client on a shared phone can still end the session)", await c.evaluate(() => (document.activeElement as HTMLElement).dataset.portalSignOut !== undefined));
const res = await act(PA.id, "unsuspend", {});
await c.reload();
ok("PF-4ps b2 BR-6 pass: after Restore the next load shows Sign in with \"Please sign in again.\"", res.status === 200 && await heading(c, "Sign in to your portal") && (await c.locator("[data-portal-ended]").textContent()) === "Please sign in again.", res.body);
await c.locator("[data-portal-email]").fill(PA.email); await c.locator("[data-password-field]").fill(pw12); await c.locator("[data-portal-submit]").click();
ok("PF-4ps b2 BR-6 pass: signing in again reaches the portal", await heading(c, "Welcome, Client A (Sample)"));
const endS = await act(PA.id, "sessions/end", {});
await c.reload();
ok("PF-4ps b2 BR-6 fail: after End sessions the next load shows \"Please sign in again.\"", endS.status === 200 && await heading(c, "Sign in to your portal") && (await c.locator("[data-portal-ended]").textContent()) === "Please sign in again.", endS.body);
await c.locator("[data-portal-email]").fill(PA.email); await c.locator("[data-password-field]").fill(pw12); await c.locator("[data-portal-submit]").click();
await heading(c, "Welcome, Client A (Sample)");
// review b2 I1: a sign-out the server did not confirm never claims "all your devices"
await c.route("**/api/portal/session/end", (r) => r.abort());
await c.locator("[data-portal-sign-out]").click();
await heading(c, "Sign in to your portal");
const here = await c.locator("[data-portal-ended]").textContent();
ok("PF-4ps b2 BR-2 fail (review b2 I1): Sign out with the server unreachable says \"signed out on this device\", never \"all your devices\", and forgets the session here",
  /signed out on this device/.test(here ?? "") && !/all your devices/.test(here ?? "") && await c.evaluate(() => sessionStorage.getItem("xr-portal-session")) === null, here);
await c.unroute("**/api/portal/session/end");
// review b2 Nit 3: a session that expired while the page was closed says why on reload
const stored = { token: "x".repeat(40), firmKey: "sample-firm", expiresAt: Date.now() - 1000 };
await c.evaluate((v) => sessionStorage.setItem("xr-portal-session", v), JSON.stringify(stored));
await c.goto(portalUrl(""));
// QA-1421: a session whose time ran out says so in the time-out's words (60 minutes, the session's length).
ok("PF-4ps b2 BR-6 fail (review b2 Nit 3; QA-1421's words): a session that expired while the page was closed → Sign in with \"You were signed out after 60 minutes. Sign in again to carry on.\"", await heading(c, "Sign in to your portal") && (await c.locator("[data-portal-ended]").textContent()) === "You were signed out after 60 minutes. Sign in again to carry on.");
await c.locator("[data-portal-email]").fill(PA.email); await c.locator("[data-password-field]").fill(pw12); await c.locator("[data-portal-submit]").click();
await heading(c, "Welcome, Client A (Sample)");
// breaker N3: opening another firm's address ends this firm's session on the server too, not only in the tab
const before3 = JSON.parse(await c.evaluate(() => sessionStorage.getItem("xr-portal-session") ?? "{}")).token as string;
await c.goto(`${BASE}/portal/sample-solo/sign-in`); await heading(c, "Sign in to your portal"); await c.waitForTimeout(800);
ok("PF-4ps b2 BR-2 fail (breaker N3): another firm's address drops the session here and ends it on the server (401)", !!before3 && await c.evaluate(() => sessionStorage.getItem("xr-portal-session")) === null && (await api(before3, "GET", "/portal/me")).status === 401);
await signIn(c, PA.email, pw12); await heading(c, "Welcome, Client A (Sample)");
const rev = await act(PA.id, "revoke", {});
await c.reload();
ok("PF-4ps b2 BR-6 fail: after Revoke the next load shows the server's closed words, no portal", rev.status === 200 && await heading(c, "This portal account is closed") && /closed. Contact your firm/.test(await c.locator("[data-portal-state-words]").textContent() ?? "") && (await c.locator("[data-portal-sign-out]").count()) === 0, rev.body);

ok("PF-4ps b2: no page error in any walk", errs.length === 0, errs);
await browser.close();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
