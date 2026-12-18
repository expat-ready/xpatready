// PF-4bp-su (R1.5; Desk 22's staging walk, 10 Dec 12:3x IST): "Confirm it's you" → "Sign in again" on a server that is not
// the local stand-in (Cognito) goes through the sign-in page's password-then-code form, never the stand-in's route. In a real
// browser on an isolated copy. The copy runs the stand-in, so the two answers a Cognito server gives differently are given
// here as Cognito gives them: GET /api/platform/me says `via: "cognito"`, and POST /api/platform/session/local answers 403
// LOCAL_SIGN_IN_OFF (service.ts localSignIn; on Cognito, check_pf4bs_sign_in.ts proves both over the recorded fake, and
// that the doors' new Cognito token passes step-up). The password and code doors are the copy's own (SignInPort: the same
// doors on both adapters). The old sign-in's 401 STEP_UP_REQUIRED is stubbed for one answer (the copy's clock cannot move).
// Each rule with a pass and a fail; the stand-in's own Sign in again stays proven by check_pf4bp_passkey_page_browser.ts.
// Mutation: the dialog calling the stand-in's route on Cognito fails the "never called" and "signed in again" lines.
// A fresh invitee per run; the seats lent to the Sample firm's plan are given back in a finally. US$0, no model call.
//   zsh studio/tools/isolated.sh runtime_su 4431 start PLATFORM_IDENTITY=local && tsx studio/tests/check_pf4bp_su_step_up_browser.ts 4431 xr_studio_runtime_su
import "reflect-metadata";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { createHash, createHmac, randomBytes, randomInt } from "node:crypto";
import { createRequire } from "node:module";
import { chromium, type Browser, type Page } from "playwright";
import { seedSampleFirms } from "../api/src/platform/seed-sample-firms.ts";
import { client, recorder } from "./runtime/api.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
import shell from "./lib/shell.cjs"; // UI-SHELL-TESTS: the shell's moving parts, read in one place
const { signOutViaUserMenu, openAccountSection } = shell;
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");
const PORT = Number(process.argv[2] ?? 4431), DBNAME = process.argv[3] ?? "xr_studio_runtime_su";
const BASE = `http://localhost:${PORT}`;
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => rawSql(q).split("\n")[0].trim();
const run = Date.now().toString(36);
const FROM = `198.18.${randomInt(0, 256)}.${randomInt(1, 255)}`;
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });
await seedSampleFirms(db);
const R = sql(`select email from platform_staff where actor_id = 'user-R'`);
const LOCAL_SAMPLE_PASSWORD = "Sample-pass-01";
const AGAIN = "You signed in again. Choose Add a passkey to add it now.";
const STEP_UP = "Confirm it's you: sign in again, then try once more. Adding a passkey needs a sign-in in the last 5 minutes.";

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
type Ans = { token?: string; detail?: string; id?: string; handOff?: unknown };
const post = async (path: string, body: unknown, headers: Record<string, string> = {}) => {
  const r = await fetch(`${BASE}/api${path}`, { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": FROM, ...headers }, body: JSON.stringify(body) });
  const t = await r.text(); let j: Ans | null; try { j = JSON.parse(t) as Ans; } catch { j = null; }
  return { status: r.status, body: j };
};
async function newStaff(ownerToken: string, email: string, roles = ["CASE_OFFICER"]) {
  const inv = await post("/platform/staff/invitations", { email, roles }, { authorization: `Bearer ${ownerToken}` });
  if (!inv.body?.id) throw new Error(`invitation refused: ${inv.body?.detail}`);
  const known = randomBytes(32).toString("base64url");
  sql(`update platform_invitation set token_hash = '${createHash("sha256").update(known).digest("hex")}' where id = '${inv.body.id}'`);
  const acc = await post(`/public/invitations/${known}/accept`, {});
  if (!acc.body?.handOff) throw new Error(`accept refused: ${acc.body?.detail}`);
}
const browser: Browser = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
const errors: string[] = [];
const axe = async (p: Page) => (await new AxeBuilder({ page: p }).withTags(TAGS).analyze()).violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id);
const activeHas = (p: Page, attr: string) => p.evaluate((a) => (document.activeElement as HTMLElement | null)?.hasAttribute(a) ?? false, attr);

const plan = sql(`select p.id || '|' || p.seats_limit from platform_subscription s join platform_plan p on p.id = s.plan_id join platform_firm f on f.id = s.firm_id where f.key = 'sample-firm' and s.status <> 'ENDED' limit 1`).split("|");
sql(`update platform_plan set seats_limit = ${Number(plan[1]) + 100} where id = '${plan[0]}'`);
try {
  const r = await post("/platform/session/local", { firmKey: "sample-firm", email: R, secondStep: true });
  if (!r.body?.token) throw new Error(`STOP  local sign-in refused (start the copy with PLATFORM_IDENTITY=local): ${r.body?.detail}`);
  const who = `pf4bpsu-${run}@example.com`; await newStaff(r.body.token, who);

  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "light", reducedMotion: "reduce", extraHTTPHeaders: { "x-forwarded-for": FROM } }), p = await ctx.newPage();
  p.on("pageerror", (e) => errors.push(String(e)));
  const cdp = await ctx.newCDPSession(p);
  await cdp.send("WebAuthn.enable", { enableUI: false });
  const { authenticatorId } = await cdp.send("WebAuthn.addVirtualAuthenticator", { options: { protocol: "ctap2", transport: "internal", hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true } });
  const creds = async () => (await cdp.send("WebAuthn.getCredentials", { authenticatorId })).credentials.length;

  // A Cognito server's two different answers (see the header).
  let localCalls = 0;
  await p.route("**/api/platform/session/local", async (x) => { localCalls++; await x.fulfill({ status: 403, contentType: "application/problem+json",
    body: JSON.stringify({ title: "Not available", status: 403, code: "LOCAL_SIGN_IN_OFF", detail: "The local sign-in stand-in is off on this server (PLATFORM_IDENTITY is not local)." }) }); });
  await p.route("**/api/platform/me", async (x) => { const res = await x.fetch(); const body = await res.json() as Record<string, unknown>; await x.fulfill({ response: res, json: res.ok() ? { ...body, via: "cognito" } : body }); });

  // First sign-in on the sign-in page (password, then setting up the authenticator app).
  await p.goto(`${BASE}/account`);
  await p.getByRole("heading", { name: "Sign in to your firm" }).waitFor({ timeout: 20_000 });
  await p.getByLabel("Email", { exact: true }).fill(who); await p.getByLabel("Password", { exact: true }).fill(LOCAL_SAMPLE_PASSWORD);
  await p.getByRole("button", { name: "Next", exact: true }).click();
  await p.locator('[data-step="set-up"]').waitFor({ timeout: 15_000 });
  const key = unbase32((await p.locator("[data-set-up-key] [aria-hidden]").innerText()).replace(/\s/g, ""));
  const firstStep = step();
  await p.locator("[data-code-field]").fill(totp(key, firstStep)); await p.getByRole("button", { name: "Finish set-up" }).click();
  await p.locator("[data-account]", { hasText: who }).waitFor({ timeout: 20_000 });
  const row = p.locator("[data-passkeys]");
  await row.getByRole("button", { name: "Add a passkey" }).waitFor({ timeout: 20_000 });

  // The old sign-in's refusal, once.
  let stubbed = 0;
  await p.route("**/api/platform/me/passkeys/start", async (x) => { if (stubbed++ >= 1) return x.continue(); await x.fulfill({ status: 401, contentType: "application/problem+json", body: JSON.stringify({ title: "Confirm it's you", status: 401, code: "STEP_UP_REQUIRED", detail: STEP_UP }) }); });
  await row.getByRole("button", { name: "Add a passkey" }).click();
  const dialog = p.getByRole("dialog", { name: "Confirm it's you" });
  await dialog.waitFor({ timeout: 15_000 });
  await dialog.getByRole("button", { name: "Sign in again" }).click();
  const form = dialog.locator("[data-step-up-sign-in]");
  const shown = await form.waitFor({ timeout: 15_000 }).then(() => true, () => false);
  const email = form.getByLabel("Email", { exact: true });
  ok("R1.5 PF-4bp-su pass: on Cognito, Sign in again shows the sign-in page's password step in the dialog, the email fixed to the person's own; the stand-in's route never called",
    shown && localCalls === 0 && await email.inputValue() === who && await email.getAttribute("readonly") !== null && (await dialog.getByRole("button", { name: "Sign in again" }).count()) === 0,
    { shown, localCalls, email: shown ? await email.inputValue() : null });
  if (shown) {   // the mutation (the stand-in's route on Cognito) stops at the line above: no form to type in
  const a0 = await axe(p); ok("R1.5 PF-4bp-su: axe clean at 1440 on Confirm it's you with the password step", a0.length === 0, a0.join(" | ") || undefined);

  // Fail: a wrong password, then a wrong code, each refused in words, nothing signed in, the dialog still open.
  await form.getByLabel("Password", { exact: true }).fill(`${LOCAL_SAMPLE_PASSWORD}x`); await form.getByRole("button", { name: "Next", exact: true }).click();
  await form.locator("[data-sign-in-error]").waitFor({ timeout: 15_000 });
  const pwWords = (await form.locator("[data-sign-in-error]").innerText()).trim();
  ok("R1.5 PF-4bp-su fail: a wrong password at Sign in again is refused in words, the dialog stays on the password step", pwWords.length > 10 && (await form.locator('[data-step="password"]').count()) === 1, pwWords);
  await form.getByLabel("Password", { exact: true }).fill(LOCAL_SAMPLE_PASSWORD); await form.getByRole("button", { name: "Next", exact: true }).click();
  await form.locator('[data-step="code"]').waitFor({ timeout: 15_000 });
  while (step() === firstStep) await p.waitForTimeout(500);   // a code is used once: the next 30-second window's
  const good = totp(key, step()), wrong = String((Number(good) + 500_000) % 1_000_000).padStart(6, "0");
  await form.locator("[data-code-field]").fill(wrong); await form.getByRole("button", { name: "Verify" }).click();
  await form.locator("[data-sign-in-error]").waitFor({ timeout: 15_000 });
  const codeWords = (await form.locator("[data-sign-in-error]").innerText()).trim();
  ok("R1.5 PF-4bp-su fail: a wrong code at Sign in again is refused in words, focus back on the code, the dialog still open, nothing added",
    codeWords.length > 10 && await activeHas(p, "data-code-field") && await dialog.isVisible() && await creds() === 0, codeWords);

  // Pass: the right code signs the same person in again; the page asks for Add a passkey again (focused); then it is added.
  await form.locator("[data-code-field]").fill(good); await form.getByRole("button", { name: "Verify" }).click();
  const said = await p.locator("[data-passkey-said]").waitFor({ timeout: 20_000 }).then(() => true, () => false);
  ok("R1.5 PF-4bp-su pass: the right code signs the same person in again (no fresh full sign-in): the page says to choose Add a passkey again, focused, the stand-in's route never called",
    said && (await p.locator("[data-passkey-result]").innerText()).trim() === AGAIN && await activeHas(p, "data-add-passkey") && localCalls === 0 && (await p.locator("[data-account]", { hasText: who }).count()) === 1,
    { said, localCalls, result: said ? await p.locator("[data-passkey-result]").innerText() : null });
  await row.getByRole("button", { name: "Add a passkey" }).click();
  const added = await p.locator('[data-passkey-said="added"]').waitFor({ timeout: 20_000 }).then(() => true, () => false);
  ok("R1.5 PF-4bp-su pass: after Sign in again, Add passkey is unlocked: the server's own step-up passes and the passkey is added", added && await creds() === 1 && stubbed === 2, { added, stubbed });

  // Cancel clears the waiting change (review r1 I2): after Cancel the page opens again under the same session (Licence, then
  // Profile) and nothing is sent or said.
  stubbed = 0;
  await row.getByRole("button", { name: "Add a passkey" }).click();
  await dialog.waitFor({ timeout: 15_000 }); await dialog.getByRole("button", { name: "Sign in again" }).click(); await form.waitFor({ timeout: 15_000 });
  ok("R1.5 PF-4bp-su (review r1 nit): the form opens with focus on the password (the email is fixed)", await activeHas(p, "data-password-field"));
  await dialog.getByRole("button", { name: "Cancel" }).click(); await dialog.waitFor({ state: "hidden", timeout: 5_000 });
  const startsAtCancel = stubbed;
  await openAccountSection(p, "/account/licence"); await p.locator("[data-two-step-state]").waitFor({ timeout: 15_000 });
  await openAccountSection(p, "/account"); await row.getByRole("button", { name: "Add a passkey" }).waitFor({ timeout: 15_000 });
  await p.waitForTimeout(500);
  ok("R1.5 PF-4bp-su fail: after Cancel, Profile opened again says nothing and sends nothing, nothing signed in, nothing added (the page is kept alive; the remount proof is the Team line below)",
    (await p.locator("[data-passkey-said]").count()) === 0 && stubbed === startsAtCancel && (await p.locator("[data-account]", { hasText: who }).count()) === 1 && await creds() === 1 && localCalls === 0,
    { said: await p.locator("[data-passkey-said]").count(), sent: stubbed - startsAtCancel });
  }
  await ctx.close();

  // Review r1 I1: the waiting change is the asker's alone. On Team › a person, Admin A1 changes a role, "Confirm it's you"
  // opens, and Admin A2 signs in through the form (the email unlocked in the page): A1's change is never sent under A2.
  const a1 = `pf4bpsu-a1-${run}@example.com`, a2 = `pf4bpsu-a2-${run}@example.com`, tgt = `pf4bpsu-t-${run}@example.com`;
  await newStaff(r.body.token, a1, ["ADMIN"]); await newStaff(r.body.token, a2, ["ADMIN"]); await newStaff(r.body.token, tgt);
  const tgtId = sql(`select id from platform_staff where email = '${tgt}'`);
  const rolesOf = (id: string) => sql(`select coalesce(string_agg(role::text, ',' order by role::text), '') from platform_role_grant where staff_id = '${id}' and ended_at is null`);
  const a2pw = await post("/platform/session/sign-in", { email: a2, password: LOCAL_SAMPLE_PASSWORD }) as { status: number; body: (Ans & { step?: string; attempt?: string; key?: string }) | null };
  const a2key = unbase32(String(a2pw.body?.key ?? "")), a2step = step();
  const a2done = await post("/platform/session/sign-in/code", { attempt: a2pw.body?.attempt, code: totp(a2key, a2step) });
  if (!a2done.body?.token) throw new Error(`STOP  A2's first sign-in refused: ${a2done.body?.detail}`);
  const c2 = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "light", reducedMotion: "reduce", extraHTTPHeaders: { "x-forwarded-for": FROM } }), q = await c2.newPage();
  q.on("pageerror", (e) => errors.push(String(e)));
  await q.route("**/api/platform/session/local", (x) => x.fulfill({ status: 403, contentType: "application/problem+json", body: JSON.stringify({ title: "Not available", status: 403, code: "LOCAL_SIGN_IN_OFF", detail: "The local sign-in stand-in is off on this server (PLATFORM_IDENTITY is not local)." }) }));
  await q.route("**/api/platform/me", async (x) => { const res = await x.fetch(); const body = await res.json() as Record<string, unknown>; await x.fulfill({ response: res, json: res.ok() ? { ...body, via: "cognito" } : body }); });
  await q.goto(`${BASE}/platform/team`);
  await q.getByRole("heading", { name: "Sign in to your firm" }).waitFor({ timeout: 20_000 });
  await q.getByLabel("Email", { exact: true }).fill(a1); await q.getByLabel("Password", { exact: true }).fill(LOCAL_SAMPLE_PASSWORD);
  await q.getByRole("button", { name: "Next", exact: true }).click(); await q.locator('[data-step="set-up"]').waitFor({ timeout: 15_000 });
  const a1key = unbase32((await q.locator("[data-set-up-key] [aria-hidden]").innerText()).replace(/\s/g, ""));
  const a1step = step(); await q.locator("[data-code-field]").fill(totp(a1key, a1step)); await q.getByRole("button", { name: "Finish set-up" }).click();
  await q.locator("[data-seat-line]").waitFor({ timeout: 30_000 });
  await q.locator(`[data-team-row="${tgt}"]`).getByRole("button").click(); await q.locator("[data-person-roles]").waitFor({ timeout: 15_000 });
  let rolePosts = 0;
  q.on("request", (x) => { if (x.method() === "PATCH" && /\/staff\/[^/]+\/roles$/.test(x.url())) rolePosts++; });
  const stepUpOnce = () => q.route("**/api/platform/staff/*/roles", (x) => x.fulfill({ status: 401, contentType: "application/problem+json", body: JSON.stringify({ status: 401, title: "Confirm it's you", code: "STEP_UP_REQUIRED", detail: "Confirm it's you: sign in again, then try once more. Changing roles needs a sign-in in the last 5 minutes." }) }), { times: 1 });
  const d2 = q.getByRole("dialog", { name: "Confirm it's you" });
  // Review r1 I2: Cancel on the form, close the panel, open the same person again (the panel mounts afresh and takes any
  // waiting change): nothing is sent.
  await stepUpOnce();
  await q.locator('[data-person-roles] [data-role="READ_ONLY"]').check(); await q.locator("[data-save-roles]").click();
  await d2.waitFor({ timeout: 15_000 }); await d2.getByRole("button", { name: "Sign in again" }).click(); await d2.locator("[data-step-up-sign-in]").waitFor({ timeout: 15_000 });
  await d2.getByRole("button", { name: "Cancel" }).click(); await d2.waitFor({ state: "hidden", timeout: 5_000 });
  const cancelledAt = rolePosts;
  await q.keyboard.press("Escape"); await q.locator("[data-person-roles]").waitFor({ state: "detached", timeout: 10_000 });
  await q.locator(`[data-team-row="${tgt}"]`).getByRole("button").click(); await q.locator("[data-person-roles]").waitFor({ timeout: 15_000 });
  await q.waitForTimeout(1_500);
  ok("R1.5 PF-4bp-su fail (review r1 I2): Cancel on Confirm it's you drops the waiting change: the person opened again sends nothing (no PATCH, the role unchanged)",
    rolePosts === cancelledAt && rolesOf(tgtId) === "CASE_OFFICER" && (await d2.count()) === 0, { sent: rolePosts - cancelledAt, roles: rolesOf(tgtId) });
  // Review r1 I1: the same change asked again, and Admin A2 signs in through the form.
  await stepUpOnce();
  await q.locator('[data-person-roles] [data-role="READ_ONLY"]').check(); await q.locator("[data-save-roles]").click();
  await d2.waitFor({ timeout: 15_000 });
  await d2.getByRole("button", { name: "Sign in again" }).click();
  const f2 = d2.locator("[data-step-up-sign-in]"); await f2.waitFor({ timeout: 15_000 });
  await f2.locator("[data-email-field]").evaluate((e) => e.removeAttribute("readonly"));
  await f2.locator("[data-email-field]").fill(a2); await f2.getByLabel("Password", { exact: true }).fill(LOCAL_SAMPLE_PASSWORD);
  await f2.getByRole("button", { name: "Next", exact: true }).click(); await f2.locator('[data-step="code"]').waitFor({ timeout: 15_000 });
  while (step() === a2step) await q.waitForTimeout(500);
  const postsBefore = rolePosts;
  const signedAs = q.waitForResponse((x) => x.url().endsWith("/api/platform/session/sign-in/code") && x.status() === 200, { timeout: 20_000 }).then(() => true, () => false);
  await f2.locator("[data-code-field]").fill(totp(a2key, step())); await f2.getByRole("button", { name: "Verify" }).click();
  const a2in = await signedAs;
  // SIGNIN-LANDING (R1.80): another person signing in never inherits the asker's page: A2 lands on /home.
  await q.locator("[data-person-roles], [data-home]").first().waitFor({ timeout: 15_000 });
  await q.waitForTimeout(2_000);
  ok("R1.5 PF-4bp-su fail (review r1 I1): another Admin signing in through Confirm it's you never sends the first Admin's waiting role change (no PATCH, the role unchanged)",
    a2in && rolePosts === postsBefore && rolesOf(tgtId) === "CASE_OFFICER", { a2in, sent: rolePosts - postsBefore, roles: rolesOf(tgtId) });
  // Review r2 I3: the second person cannot open the page that holds the change (a Case officer: no Team), signs out, and the
  // asker signs in again on the sign-in card: the change was dropped when the session changed, so nothing is sent.
  const b = `pf4bpsu-b-${run}@example.com`; await newStaff(r.body.token, b);
  const bpw = await post("/platform/session/sign-in", { email: b, password: LOCAL_SAMPLE_PASSWORD }) as { status: number; body: (Ans & { attempt?: string; key?: string }) | null };
  const bkey = unbase32(String(bpw.body?.key ?? "")); let bLast = step();
  if (!(await post("/platform/session/sign-in/code", { attempt: bpw.body?.attempt, code: totp(bkey, bLast) })).body?.token) throw new Error("STOP  B's first sign-in refused");
  let a1Last = a1step;
  const after = async (last: number) => { while (step() <= last) await q.waitForTimeout(500); return step(); };
  const signOut = async () => {   // the person panel is a modal: closed first, so the header's Sign out takes the click
    if (await q.locator("[data-person-roles]").count()) { await q.keyboard.press("Escape"); await q.locator("[data-person-roles]").waitFor({ state: "detached", timeout: 10_000 }); }
    await signOutViaUserMenu(q);
    await q.locator("[data-door-sign-in], [data-sign-in-card]").first().waitFor({ timeout: 30_000 }); if (await q.locator("[data-door-sign-in]").count()) await q.locator("[data-door-sign-in]").first().click();   // SIGNIN-LANDING (R1.80): Sign out opens the front door (its Sign in opens the card on /home), or /home's card when the browser still holds a sign-in mark (IR-12 BR-1)
  };
  const cardSignIn = async (email: string, key: Buffer, last: number) => {
    await q.getByRole("heading", { name: "Sign in to your firm" }).waitFor({ timeout: 20_000 });
    await q.getByLabel("Email", { exact: true }).fill(email); await q.getByLabel("Password", { exact: true }).fill(LOCAL_SAMPLE_PASSWORD);
    await q.getByRole("button", { name: "Next", exact: true }).click(); await q.locator('[data-step="code"]').waitFor({ timeout: 15_000 });
    const at = await after(last); await q.locator("[data-code-field]").fill(totp(key, at)); await q.getByRole("button", { name: "Verify" }).click(); return at;
  };
  await signOut();
  a1Last = await cardSignIn(a1, a1key, a1Last);
  await q.locator("[data-home]").waitFor({ timeout: 30_000 });   // SIGNIN-LANDING: a sign-in lands on /home; Team by the address (the cookie restores the session)
  await q.goto(`${BASE}/platform/team`);
  await q.locator("[data-seat-line]").waitFor({ timeout: 30_000 });
  if (!(await q.locator("[data-person-roles]").count())) { await q.locator(`[data-team-row="${tgt}"]`).getByRole("button").click(); await q.locator("[data-person-roles]").waitFor({ timeout: 15_000 }); }
  await stepUpOnce();
  await q.locator('[data-person-roles] [data-role="READ_ONLY"]').check(); await q.locator("[data-save-roles]").click();
  await d2.waitFor({ timeout: 15_000 }); await d2.getByRole("button", { name: "Sign in again" }).click(); await f2.waitFor({ timeout: 15_000 });
  await f2.locator("[data-email-field]").evaluate((e) => e.removeAttribute("readonly"));
  await f2.locator("[data-email-field]").fill(b); await f2.getByLabel("Password", { exact: true }).fill(LOCAL_SAMPLE_PASSWORD);
  await f2.getByRole("button", { name: "Next", exact: true }).click(); await f2.locator('[data-step="code"]').waitFor({ timeout: 15_000 });
  bLast = await after(bLast);
  const bIn = q.waitForResponse((x) => x.url().endsWith("/api/platform/session/sign-in/code") && x.status() === 200, { timeout: 20_000 }).then(() => true, () => false);
  await f2.locator("[data-code-field]").fill(totp(bkey, bLast)); await f2.getByRole("button", { name: "Verify" }).click();
  const bSigned = await bIn; await q.waitForTimeout(1_500);
  const postsB = rolePosts;
  await signOut();
  a1Last = await cardSignIn(a1, a1key, a1Last);
  await q.locator("[data-home]").waitFor({ timeout: 30_000 });   // SIGNIN-LANDING: the asker lands on /home; Team by the address, where the change waited
  await q.goto(`${BASE}/platform/team`);
  await q.locator("[data-seat-line]").waitFor({ timeout: 30_000 });
  await q.waitForTimeout(2_500);
  ok("R1.5 PF-4bp-su fail (review r2 I3): a Case officer signs in through the asker's Confirm it's you, signs out, and the asker signs in again: the waiting role change is never sent (no PATCH, the role unchanged)",
    bSigned && rolePosts === postsB && rolesOf(tgtId) === "CASE_OFFICER", { bSigned, sent: rolePosts - postsB, roles: rolesOf(tgtId), person: q.url() });
  // Fresh review I1: the asker leaves the dialog's form by Browser Back (an earlier in-app entry in history), then Forward,
  // and opens the person again: the change was never armed by a sign-in, so nothing is sent.
  if (await q.locator("[data-person-roles]").count()) { await q.keyboard.press("Escape"); await q.locator("[data-person-roles]").waitFor({ state: "detached", timeout: 10_000 }); }
  await q.evaluate(() => { history.pushState({}, "", "/platform/team"); dispatchEvent(new PopStateEvent("popstate")); });
  await q.locator("[data-seat-line]").waitFor({ timeout: 30_000 });
  await q.locator(`[data-team-row="${tgt}"]`).getByRole("button").click(); await q.locator("[data-person-roles]").waitFor({ timeout: 15_000 });
  await stepUpOnce();
  await q.locator('[data-person-roles] [data-role="READ_ONLY"]').check(); await q.locator("[data-save-roles]").click();
  await d2.waitFor({ timeout: 15_000 }); await d2.getByRole("button", { name: "Sign in again" }).click(); await f2.waitFor({ timeout: 15_000 });
  const postsBack = rolePosts;
  await q.goBack(); await q.waitForTimeout(1_500); await q.goForward(); await q.waitForTimeout(1_500);
  if (!(await q.locator("[data-person-roles]").count())) { await q.locator(`[data-team-row="${tgt}"]`).getByRole("button").click(); await q.locator("[data-person-roles]").waitFor({ timeout: 15_000 }); }
  await q.waitForTimeout(2_500);
  ok("R1.5 PF-4bp-su fail (fresh review I1): Browser Back with the dialog's sign-in form shown, then Forward and the person opened again: the waiting role change is never sent (no PATCH, the role unchanged)",
    rolePosts === postsBack && rolesOf(tgtId) === "CASE_OFFICER", { sent: rolePosts - postsBack, roles: rolesOf(tgtId), at: q.url() });
  // The intended path still works: the asker signs in through the dialog's own form (password, then code): the page opens
  // under the new sign-in and sends the waiting change once (one PATCH, the role given).
  await stepUpOnce();
  await q.locator('[data-person-roles] [data-role="READ_ONLY"]').check(); await q.locator("[data-save-roles]").click();
  await d2.waitFor({ timeout: 15_000 }); await d2.getByRole("button", { name: "Sign in again" }).click(); await f2.waitFor({ timeout: 15_000 });
  await f2.getByLabel("Password", { exact: true }).fill(LOCAL_SAMPLE_PASSWORD);
  await f2.getByRole("button", { name: "Next", exact: true }).click(); await f2.locator('[data-step="code"]').waitFor({ timeout: 15_000 });
  a1Last = await after(a1Last);
  const postsOwn = rolePosts;
  const ownIn = q.waitForResponse((x) => x.url().endsWith("/api/platform/session/sign-in/code") && x.status() === 200, { timeout: 20_000 }).then(() => true, () => false);
  await f2.locator("[data-code-field]").fill(totp(a1key, a1Last)); await f2.getByRole("button", { name: "Verify" }).click();
  const ownSigned = await ownIn;
  const t0 = Date.now(); while (rolePosts === postsOwn && Date.now() - t0 < 15_000) await q.waitForTimeout(250);
  await q.waitForTimeout(1_500);
  ok("R1.5 PF-4bp-su pass: the asker's own sign-in through Confirm it's you (password, then code) sends the waiting role change once (one PATCH, the role given)",
    ownSigned && rolePosts === postsOwn + 1 && rolesOf(tgtId) === "CASE_OFFICER,READ_ONLY", { ownSigned, sent: rolePosts - postsOwn, roles: rolesOf(tgtId) });
  await c2.close();
  ok("R1.5 PF-4bp-su: no page error", errors.length === 0, errors);
} finally {
  sql(`update platform_plan set seats_limit = ${plan[1]} where id = '${plan[0]}'`);
  await browser.close(); await db.$disconnect();
}
process.exit(summary() ? 1 : 0);
