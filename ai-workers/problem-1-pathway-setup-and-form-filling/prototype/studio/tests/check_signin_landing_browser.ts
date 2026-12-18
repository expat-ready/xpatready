// SIGNIN-LANDING (R1.80, P-1073, Film 1 line 30; Lead 9's brief): where firm staff land after Sign out and after sign-in.
// The founder signed out as Sales on /front-office/leads, signed in as the Owner and stayed on Leads. Now Sign out opens
// the front door `/` and keeps no page; a sign-in lands on /home, except a deep link (the address asked for while nobody
// was signed in here) that the person's role may open; a different person never inherits the last person's page; Home's
// first section fits the role. One isolated copy (PLATFORM_IDENTITY=local), the Sample firm's finished story loaded with
// the Demo menu's own action (tools/demo-golden.sh), walked in a browser:
//   J1-J3  per role (Owner, Sales = the front office person, Admin; case officer), signed out on `/`, "Sign in" → the
//          sign-in card on /home → signed in → /home, whose first section is the role's own: Owner "Your firm at a glance",
//          Sales "Your leads", case officer "My cases" (screenshots 1440 and 390 px). Fail side on main: "Get your firm ready".
//   A  Sales signs in on /front-office/leads (a deep link Sales may open: Leads stays), Sign out → `/` (the front door,
//      no sign-in card, no Leads, no kept tab holding Leads), then "Sign in" as the Owner → /home. Fail side: Leads stays.
//   B  "run as staging" (GET /api/demo/status answers 404, as STRAY-SIGNIN-GATE): signed out at a case's address, the case
//      officer signs in on its card (password, authenticator set-up) → that case's page (an allowed deep link stays).
//   C  a deep link the role may not open: the case officer signed out at /platform/team (Team needs agent/staff:manage)
//      signs in → /home with the plain note "Team is not one of your role's pages…", no error page. Fail side: Team's
//      own refusal on /platform/team.
//   D  two tabs of one browser: Sales signs in with the password door on Leads, a second tab opens Pipeline signed in
//      (the refresh cookie); Sign out in the first → the second shows `/` too (no page kept); the Owner signs in there →
//      /home. Fail side: the second tab keeps Pipeline with the card in place and the Owner stays on Pipeline.
//   F  a case deep link the role may not open (Lead 9's (c), Sales → a case): this copy takes agent/case:show from Admin
//      (as #7540's Sales / Intake will stand); Sales signed out at a case signs in → /home with the plain note.
//   E  the same person again keeps the page: Sales's stand-in session ends by itself on Leads (TOKEN_EXPIRED), Sales
//      signs in on the card in place → Leads stays (a session that ended by itself is not a change of person).
// US$0, no model call, never :4400. Starts and stops its own copy:
//   tsx --tsconfig api/tsconfig.json tests/check_signin_landing_browser.ts [name=signinlanding] [port=4442]   (from studio/)
import { execFileSync } from "node:child_process";
import { createHmac } from "node:crypto";
import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { chromium, type Browser, type BrowserContext, type Page } from "playwright";
import launchLib from "../acceptance/lib/launch-options.cjs";
import { client } from "./runtime/api.ts";
import shell from "./lib/shell.cjs"; // UI-SHELL-TESTS: the shell's moving parts, read in one place
const { signOutControl, signOutViaUserMenu, signOutCount } = shell;

const NAME = process.argv[2] ?? "signinlanding", PORT = Number(process.argv[3] ?? 4442);
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
const STUDIO = join(import.meta.dirname, ".."), BASE = `http://127.0.0.1:${PORT}`;
const SHOTS = join(STUDIO, "..", "..", "product", "screens", "SIGNIN-LANDING", "screenshots"); mkdirSync(SHOTS, { recursive: true });
const TAG = process.env.SHOT_TAG ?? "head";   // "main" for the before pictures
let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 600)}` : ""}`); };
const iso = (action: string, args: string[] = []) => execFileSync("zsh", [join(STUDIO, "tools", "isolated.sh"), NAME, String(PORT), action, ...args], { cwd: STUDIO, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], timeout: 600_000 });
const ready = async () => { for (let i = 0; i < 90; i++) { const s = await fetch(`${BASE}/api/health/ready`, { signal: AbortSignal.timeout(5_000) }).then((r) => r.status, () => 0); if (s === 200) return true; await new Promise((r) => setTimeout(r, 1_000)); } return false; };
const tail = () => { try { return readFileSync(join(STUDIO, "var", `isolated-${NAME}`, "api.log"), "utf8").slice(-600); } catch { return ""; } };

// The Sample firm's people (api/src/platform/seed-sample-firms.ts; emails read back from the copy in setup).
const WHO = { owner: "user-R", sales: "user-F", officer: "user-O" } as const;
type Role = keyof typeof WHO;
const FIRST: Record<Role, { role: string; heading: string }> = { owner: { role: "owner", heading: "Your firm at a glance" }, sales: { role: "sales", heading: "Your leads" }, officer: { role: "cases", heading: "My cases" } };
const email: Record<Role, string> = { owner: "", sales: "", officer: "" };

// Pinned from api/src/platform/identity/session/sign-in.ts (the stand-in's Sample password), as check_stray_signin_gate_browser.ts.
const LOCAL_SAMPLE_PASSWORD = "Sample-pass-01";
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

const path = (p: Page) => new URL(p.url()).pathname;
/** Signs in on the card's local stand-in (firm key and email; a local copy only). Fails loudly when no staff page draws. */
async function standIn(p: Page, who: Role) {
  const box = p.locator("[data-stand-in-sign-in]");
  await box.waitFor({ timeout: 30_000 });
  await box.getByLabel("Firm key").fill("sample-firm"); await box.getByLabel("Work email").fill(email[who]);
  await box.getByRole("button", { name: "Sign in", exact: true }).click();
  await p.locator("[data-sign-in-card]").waitFor({ state: "detached", timeout: 30_000 });
}
/** Signs in on the card's password door (email, Sample password, then the authenticator: set up on a person's first
 *  sign-in, its code after), which also sets the browser's refresh cookie, so a new tab opens signed in. */
const secrets: Partial<Record<Role, { key: Buffer; used: number }>> = {};
async function passwordSignIn(p: Page, who: Role) {
  await p.locator("[data-sign-in-card]").waitFor({ timeout: 30_000 });
  await p.getByLabel("Email", { exact: true }).fill(email[who]); await p.getByLabel("Password", { exact: true }).fill(LOCAL_SAMPLE_PASSWORD);
  await p.getByRole("button", { name: "Next", exact: true }).click();
  const step = await p.locator('[data-step="set-up"], [data-step="code"]').first().waitFor({ timeout: 15_000 }).then(() => p.locator("[data-password-sign-in]").first().getAttribute("data-step"), () => null);
  if (step === "set-up") secrets[who] = { key: unbase32((await p.locator("[data-set-up-key] [aria-hidden]").innerText()).replace(/\s/g, "")), used: 0 };
  const s = secrets[who];
  if (!s) throw new Error(`no authenticator step for ${who} (${step})`);
  while (Math.floor(Date.now() / 30_000) <= s.used) await p.waitForTimeout(1_000);   // a code is used once
  s.used = Math.floor(Date.now() / 30_000);
  await p.locator("[data-code-field]").fill(totp(s.key, s.used));
  await p.getByRole("button", { name: step === "set-up" ? "Finish set-up" : "Verify", exact: true }).click();
  await p.locator("[data-sign-in-card]").waitFor({ state: "detached", timeout: 30_000 });
}
/** Waits until the page has settled after a sign-in: a staff page with its header name, or the front door. */
async function settled(p: Page) {
  const drawn = await p.locator("[data-staff-name], [data-door-sign-in]").or(signOutControl(p)).first().waitFor({ timeout: 30_000 }).then(() => true, () => false);
  await p.waitForLoadState("networkidle").catch(() => undefined);
  await p.waitForTimeout(800);
  return drawn;
}
/** Home's first section (after the heading and any note): its role hook and heading. UI-5: the first of the work column. */
async function homeFirst(p: Page) {
  await p.locator("[data-home-main] > section").first().waitFor({ timeout: 30_000 }).catch(() => undefined);
  const first = p.locator("[data-home-main] > section").first();
  return { role: await first.getAttribute("data-home-role").catch(() => null), heading: (await first.locator("h2").first().innerText().catch(() => "")).trim() };
}
async function signOut(p: Page) {
  await signOutViaUserMenu(p);
  await p.locator("[data-door-sign-in], [data-sign-in-card]").first().waitFor({ timeout: 30_000 }).catch(() => undefined);
  await p.waitForTimeout(1_500);
}
/** What the browser tab keeps after a sign-out: every kept workspace tab's address. */
const keptPaths = (p: Page) => p.evaluate(() => Object.keys(sessionStorage).filter((k) => k.startsWith("xr.workspace.v1:")).flatMap((k) => { try { return ((JSON.parse(sessionStorage.getItem(k) ?? "{}") as { tabs?: { path: string }[] }).tabs ?? []).map((t) => t.path); } catch { return []; } }));

let browser: Browser | null = null;
try {
  iso("start", ["--ttl", "45", "PLATFORM_IDENTITY=local", "AI_LIVE=off"]);
  ok("setup: the copy answers /api/health/ready", await ready(), tail());
  // The finished story, through the Demo menu's own action (Demo › Load the finished story; PL-2's one command).
  const golden = (() => { try { return execFileSync("bash", [join(STUDIO, "tools", "demo-golden.sh"), String(PORT)], { cwd: STUDIO, encoding: "utf8", timeout: 600_000 }); } catch (e) { return String((e as { stdout?: string }).stdout ?? e); } })();
  ok("setup: the Sample firm's finished story is loaded (demo-golden.sh PASS)", /PASS {2}golden demo copy/.test(golden), golden.slice(-400));
  let caseId = "";
  for (const who of Object.keys(WHO) as Role[]) {
    const s = await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: "sample-firm", actorId: WHO[who], secondStep: true }) }).then((r) => r.json() as Promise<{ token?: string }>);
    const me = await fetch(`${BASE}/api/platform/me`, { headers: { authorization: `Bearer ${s.token}` } }).then((r) => r.json() as Promise<{ email?: string; roles?: string[] }>);
    email[who] = me.email ?? "";
    if (who === "officer") caseId = ((await fetch(`${BASE}/api/runtime/cases?take=1`, { headers: { "x-actor": WHO[who], "x-staff-session": s.token ?? "" } }).then((r) => r.json() as Promise<{ cases?: { id: string }[] }>)).cases ?? [])[0]?.id ?? "";
    ok(`setup: ${who} (${WHO[who]}) signs in locally: ${me.roles?.join(" + ")}`, !!email[who], me);
  }
  ok("setup: the case officer sees a case of the finished story", !!caseId);
  browser = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
  const fresh = (width = 1440, height = 900) => browser!.newContext({ viewport: { width, height }, locale: "en-CA", deviceScaleFactor: 1 });
  const shot = (p: Page, n: string) => p.screenshot({ path: join(SHOTS, `${TAG}-${n}.png`), fullPage: true });

  // J1-J3: each role from the front door to their Home, whose first section is their own; at 1440 and 390 px.
  for (const who of Object.keys(WHO) as Role[]) {
    for (const [w, h] of [[1440, 900], [390, 844]] as const) {
      const ctx = await fresh(w, h), p = await ctx.newPage();
      await p.goto(`${BASE}/`);
      await p.locator("[data-door-sign-in]").first().click();
      await standIn(p, who); await settled(p);
      const first = await homeFirst(p);
      const r = { path: path(p), first };
      ok(`J (${who}, ${w} px) signed in from /: lands on /home, first section "${FIRST[who].heading}"`, r.path === "/home" && first.role === FIRST[who].role && first.heading === FIRST[who].heading, r);
      await shot(p, `j-${who}-home-${w}`);
      await ctx.close();
    }
  }

  // A: the founder's walk. Sales on Leads, Sign out, the Owner signs in.
  {
    const ctx = await fresh(), p = await ctx.newPage();
    await p.goto(`${BASE}/front-office/leads`);
    await standIn(p, "sales"); await settled(p);
    ok("A Sales signed in on /front-office/leads (a deep link Sales may open): Leads stays", path(p) === "/front-office/leads", path(p));
    await shot(p, "a1-sales-leads");
    await signOut(p);
    const kept = await keptPaths(p);
    const out = { path: path(p), door: await p.locator("[data-door-sign-in]").count(), card: await p.locator("[data-sign-in-card]").count(), leads: /Unassigned leads|All open/.test(await p.locator("body").innerText()), kept };
    ok("A Sign out → the front door / (no sign-in card, no Leads, no kept tab holding Leads)", out.path === "/" && out.door >= 1 && out.card === 0 && !out.leads && !kept.some((k) => k.startsWith("/front-office")), out);
    await shot(p, "a2-after-sign-out");
    if (out.door) await p.locator("[data-door-sign-in]").first().click();   // main: the card in place (the fail side goes on from there)
    await standIn(p, "owner"); await settled(p);
    const first = await homeFirst(p);
    ok("A then the Owner signs in from / → /home (never Sales's Leads), first section the firm at a glance", path(p) === "/home" && first.role === "owner", { path: path(p), first });
    await shot(p, "a3-owner-home");
    await ctx.close();
  }

  // B: an allowed deep link: the case officer to a case, signed out, "run as staging" (the card's password door).
  {
    const ctx = await fresh(); await ctx.route("**/api/demo/status", (r) => r.fulfill({ status: 404, body: "" }));
    const p = await ctx.newPage(), at = `/cases/${caseId}`;
    await p.goto(`${BASE}${at}`);
    const card = await p.locator("[data-sign-in-card]").waitFor({ timeout: 30_000 }).then(() => true, () => false);
    await p.getByLabel("Email", { exact: true }).fill(email.officer); await p.getByLabel("Password", { exact: true }).fill(LOCAL_SAMPLE_PASSWORD);
    await p.getByRole("button", { name: "Next", exact: true }).click();
    const setUp = await p.locator('[data-step="set-up"]').waitFor({ timeout: 15_000 }).then(() => true, () => false);
    if (setUp) {
      const secret = unbase32((await p.locator("[data-set-up-key] [aria-hidden]").innerText()).replace(/\s/g, ""));
      await p.locator("[data-code-field]").fill(totp(secret, Math.floor(Date.now() / 30_000))); await p.getByRole("button", { name: "Finish set-up" }).click();
    }
    await settled(p); await p.waitForTimeout(1_500);
    const r = { card, setUp, path: path(p), name: await p.locator("[data-staff-name]").first().innerText().catch(() => ""), cardAfter: await p.locator("[data-sign-in-card]").count() };
    ok(`B (staging) the case officer signs in on the card at ${at} (an allowed deep link) → that case's page`, r.card && r.path === at && !!r.name && r.cardAfter === 0, r);
    await shot(p, "b-officer-case-deep-link");
    await ctx.close();
  }

  // C: a deep link the role may not open: the case officer to Team.
  {
    const ctx = await fresh(), p = await ctx.newPage();
    await p.goto(`${BASE}/platform/team`);
    await standIn(p, "officer"); await settled(p);
    const body = await p.locator("body").innerText();
    const r = { path: path(p), note: (await p.locator("[data-landing-note]").innerText().catch(() => "")).trim(), error: /Something went wrong|Page not found|not allowed|may not/i.test(body) };
    ok("C the case officer signs in at /platform/team (a page their role may not open) → /home with a plain note, no error page",
      r.path === "/home" && r.note === "Team is not one of your role's pages, so you signed in to your Home." && !r.error, r);
    await shot(p, "c-officer-refused-deep-link");
    await ctx.close();
  }

  // D: sign out in one tab; the second tab keeps no page; another person signs in there → /home. Sales signs in with the
  // password door (the refresh cookie), so a second tab opens signed in as Sales (one session per person, AG-1-55).
  {
    const ctx: BrowserContext = await fresh(), p1 = await ctx.newPage();
    await p1.goto(`${BASE}/front-office/leads`); await passwordSignIn(p1, "sales"); await settled(p1);
    const p2 = await ctx.newPage();
    await p2.goto(`${BASE}/front-office/pipeline`); await settled(p2);
    const before = { p1: path(p1), p2: path(p2), p2Name: await signOutCount(p2) };
    await signOut(p1);
    await p2.locator("[data-door-sign-in], [data-sign-in-card]").first().waitFor({ timeout: 30_000 }).catch(() => undefined);
    await p2.waitForTimeout(1_000);
    const second = { path: path(p2), staffPage: await signOutCount(p2), card: await p2.locator("[data-sign-in-card]").count() };
    ok("D Sales signed out in the first tab: the second tab (Pipeline) keeps no staff page either (the front door /)", before.p2 === "/front-office/pipeline" && before.p2Name >= 1 && second.path === "/" && second.staffPage === 0, { before, second });
    if (await p2.locator("[data-door-sign-in]").count()) await p2.locator("[data-door-sign-in]").first().click();   // main: the card in place on Pipeline
    await passwordSignIn(p2, "owner"); await settled(p2);
    ok("D the Owner signs in in the second tab → /home (never the Pipeline left there)", path(p2) === "/home", path(p2));
    await shot(p2, "d-second-tab-owner-home");
    await ctx.close();
  }

  // E: the same person again keeps their page (a session that ends by itself is not a change of person).
  {
    const ctx = await fresh(), p = await ctx.newPage();
    await p.goto(`${BASE}/front-office/leads`); await standIn(p, "sales"); await settled(p);
    // The stand-in session's expiry, brought forward: the page's own timer ends it (TOKEN_EXPIRED) and the card shows in place.
    await p.evaluate(() => { const k = "xr-staff-session", s = JSON.parse(sessionStorage.getItem(k) ?? "{}"); sessionStorage.setItem(k, JSON.stringify({ ...s, expiresAt: Date.now() + 1_500 })); });
    await p.reload();
    const card = await p.locator("[data-sign-in-card]").waitFor({ timeout: 30_000 }).then(() => true, () => false);
    if (card) { await standIn(p, "sales"); await settled(p); }
    ok("E Sales's session ends by itself on Leads; Sales signs in again on the card → Leads stays", card && path(p) === "/front-office/leads", { card, path: path(p) });
    await ctx.close();
  }

  // F: a case deep link the role may not open. No role seeded today lacks agent/case:show (#7540's Sales / Intake will:
  // the lists, never a case), so this copy takes that one key from Sales's two roles, Admin and Billing (test scaffolding, this copy's own database), the
  // way the Sales / Intake role will stand. "Run as staging": Sales, signed out at a case's address, signs in on its card
  // (password and code) → /home with the plain note, never the case page or an error page. Fail side on main: the case.
  {
    const { sql } = client(PORT, `xr_studio_${NAME}`);
    sql("delete from platform_role_permission where role in ('ADMIN', 'BILLING_FINANCE') and permission_key = 'agent/case:show'");
    const ctx = await fresh(); await ctx.route("**/api/demo/status", (r) => r.fulfill({ status: 404, body: "" }));
    const p = await ctx.newPage(), at = `/cases/${caseId}`;
    await p.goto(`${BASE}${at}`);
    await passwordSignIn(p, "sales"); await settled(p); await p.waitForTimeout(1_000);
    const body = await p.locator("body").innerText();
    const r = { path: path(p), note: (await p.locator("[data-landing-note]").innerText().catch(() => "")).trim(), error: /Something went wrong|Page not found|could not be found/i.test(body) };
    ok(`F (staging) Sales without agent/case:show signs in at ${at} (a case their role may not open) → /home with a plain note, no case page, no error page`,
      r.path === "/home" && r.note === "The page you asked for is not one of your role's pages, so you signed in to your Home." && !r.error, r);
    await shot(p, "f-sales-refused-case-deep-link");
    await ctx.close();
  }

  // G (review I1): "My cases" is the case officer's own open cases, never the firm's. Every seeded role holds view.all, so
  // the list must not lean on it: the officer is taken off one case's team (its open team rows end, this copy's own
  // database) and signs in from the front door; that case leaves My cases, and the list is exactly their own open cases
  // (client's file owner or an open team row), newest first, at most 5. Fail side on main: the firm's cases.
  {
    const { sql } = client(PORT, `xr_studio_${NAME}`);
    const me = `(select id::text from platform_staff where actor_id = '${WHO.officer}' union select '${WHO.officer}')`;
    sql(`update case_team_member set ended_at = now(), ended_by = 'user-R', end_reason = 'SIGNIN-LANDING test: off the team' where case_id = '${caseId}' and ended_at is null and user_id in ${me}`);
    const number = sql(`select case_number from runtime_case where id = '${caseId}'`);
    const ownerOfFile = sql(`select count(*) from runtime_case c join case_client o on o.id = c.client_id where c.id = '${caseId}' and o.file_owner in ${me}`) !== "0";
    const expected = sql(`select c.case_number from runtime_case c where c.status = 'OPEN' and (exists (select 1 from case_client o where o.id = c.client_id and o.file_owner in ${me})
      or exists (select 1 from case_team_member t where t.case_id = c.id and t.ended_at is null and t.user_id in ${me})) order by c.created_at desc, c.id desc limit 5`).split("\n").filter(Boolean);
    const ctx = await fresh(), p = await ctx.newPage();
    await p.goto(`${BASE}/`);
    await p.locator("[data-door-sign-in]").first().click();
    await standIn(p, "officer"); await settled(p);
    await p.locator('[data-home-role="cases"] [data-home-case], [data-home-role="cases"] p').first().waitFor({ timeout: 15_000 }).catch(() => undefined);
    const shown = await p.locator('[data-home-role="cases"] [data-home-case]').evaluateAll((els) => els.map((e) => e.getAttribute("data-home-case") ?? ""));
    const r = { number, ownerOfFile, shown, expected };
    ok(`G "My cases" lists the case officer's own open cases only: off ${number}'s team, ${number} is not shown; the list is exactly their own open cases`,
      !ownerOfFile && !shown.includes(number) && JSON.stringify(shown) === JSON.stringify(expected), r);
    await shot(p, "g-officer-my-cases-own-only");
    await ctx.close();
  }
} catch (e) {
  fail++; console.log(`FAIL  SIGNIN-LANDING: the check stopped — ${String((e as Error).stack ?? e).slice(0, 1200)}`);
} finally {
  try { await browser?.close(); } catch { /* closed */ }
  try { iso("stop"); } catch { /* the copy stops itself by its ttl */ }
}
console.log(`\n${pass}/${pass + fail} passed`);
process.exit(fail ? 1 : 0);
