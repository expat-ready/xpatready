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
async function newStaff(ownerToken: string, email: string) {
  const inv = await post("/platform/staff/invitations", { email, roles: ["CASE_OFFICER"] }, { authorization: `Bearer ${ownerToken}` });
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

  // Cancel clears the waiting change: a later sign-in replays nothing.
  stubbed = 0;
  await row.getByRole("button", { name: "Add a passkey" }).click();
  await dialog.waitFor({ timeout: 15_000 }); await dialog.getByRole("button", { name: "Sign in again" }).click(); await form.waitFor({ timeout: 15_000 });
  await dialog.getByRole("button", { name: "Cancel" }).click(); await dialog.waitFor({ state: "hidden", timeout: 5_000 });
  ok("R1.5 PF-4bp-su fail: Cancel on the password step closes the dialog, nothing signed in, nothing added", (await p.locator("[data-account]", { hasText: who }).count()) === 1 && await creds() === 1 && localCalls === 0);
  }
  await ctx.close();
  ok("R1.5 PF-4bp-su: no page error", errors.length === 0, errors);
} finally {
  sql(`update platform_plan set seats_limit = ${plan[1]} where id = '${plan[0]}'`);
  await browser.close(); await db.$disconnect();
}
process.exit(summary() ? 1 : 0);
