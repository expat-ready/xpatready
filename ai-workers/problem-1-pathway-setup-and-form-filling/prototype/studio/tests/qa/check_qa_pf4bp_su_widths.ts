// qa after-merge 10 Dec (PF-4bp-su): the probe the builder's check does not run: Confirm it's you on Cognito at 400 and 1024 px (no sideways scroll, axe), keyboard only (Tab, Enter) to a passkey added, and Escape at the code step (nothing signed in, nothing sent, the dialog gone). Helpers copied from check_pf4bp_su_step_up_browser.ts. US$0.
//   zsh studio/tools/isolated.sh qa_x 4471 start PLATFORM_IDENTITY=local && tsx studio/tests/qa/check_qa_pf4bp_su_widths.ts 4471 xr_studio_qa_x
//   zsh studio/tools/isolated.sh runtime_su 4431 start PLATFORM_IDENTITY=local && tsx studio/tests/check_pf4bp_su_step_up_browser.ts 4431 xr_studio_runtime_su
import "reflect-metadata";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { createHash, createHmac, randomBytes, randomInt } from "node:crypto";
import { createRequire } from "node:module";
import { chromium, type Browser, type Page } from "playwright";
import { seedSampleFirms } from "../../api/src/platform/seed-sample-firms.ts";
import { client, recorder } from "../runtime/api.ts";
import launchLib from "../../acceptance/lib/launch-options.cjs";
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

const plan = sql(`select p.id || '|' || p.seats_limit from platform_subscription s join platform_plan p on p.id = s.plan_id join platform_firm f on f.id = s.firm_id where f.key = 'sample-firm' and s.status <> 'ENDED' limit 1`).split("|");
sql(`update platform_plan set seats_limit = ${Number(plan[1]) + 100} where id = '${plan[0]}'`);
const r = await post("/platform/session/local", { firmKey: "sample-firm", email: R, secondStep: true });
if (!r.body?.token) throw new Error(`STOP  local sign-in refused: ${r.body?.detail}`);
const OWNER = r.body.token;

/** One person, first sign-in, then Add a passkey refused once for an old sign-in → the dialog's password-then-code form. */
async function open(width: number, tag: string) {
  const who = `qa-su-${tag}-${run}@example.com`; await newStaff(OWNER, who);
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: "light", reducedMotion: "reduce", extraHTTPHeaders: { "x-forwarded-for": FROM } }), p = await ctx.newPage();
  p.on("pageerror", (e) => errors.push(`${tag}: ${String(e)}`));
  const cdp = await ctx.newCDPSession(p);
  await cdp.send("WebAuthn.enable", { enableUI: false });
  const { authenticatorId } = await cdp.send("WebAuthn.addVirtualAuthenticator", { options: { protocol: "ctap2", transport: "internal", hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true } });
  const creds = async () => (await cdp.send("WebAuthn.getCredentials", { authenticatorId })).credentials.length;
  const state = { local: 0, stubbed: 0 };
  await p.route("**/api/platform/session/local", async (x) => { state.local++; await x.fulfill({ status: 403, contentType: "application/problem+json", body: JSON.stringify({ title: "Not available", status: 403, code: "LOCAL_SIGN_IN_OFF", detail: "off" }) }); });
  await p.route("**/api/platform/me", async (x) => { const res = await x.fetch(); const body = await res.json() as Record<string, unknown>; await x.fulfill({ response: res, json: res.ok() ? { ...body, via: "cognito" } : body }); });
  await p.goto(`${BASE}/account`);
  await p.getByRole("heading", { name: "Sign in to your firm" }).waitFor({ timeout: 20_000 });
  await p.getByLabel("Email", { exact: true }).fill(who); await p.getByLabel("Password", { exact: true }).fill(LOCAL_SAMPLE_PASSWORD);
  await p.getByRole("button", { name: "Next", exact: true }).click();
  await p.locator('[data-step="set-up"]').waitFor({ timeout: 15_000 });
  const key = unbase32((await p.locator("[data-set-up-key] [aria-hidden]").innerText()).replace(/\s/g, ""));
  const first = step();
  await p.locator("[data-code-field]").fill(totp(key, first)); await p.getByRole("button", { name: "Finish set-up" }).click();
  await p.locator("[data-account]", { hasText: who }).waitFor({ timeout: 20_000 });
  const row = p.locator("[data-passkeys]");
  await row.getByRole("button", { name: "Add a passkey" }).waitFor({ timeout: 20_000 });
  await p.route("**/api/platform/me/passkeys/start", async (x) => { if (state.stubbed++ >= 1) return x.continue(); await x.fulfill({ status: 401, contentType: "application/problem+json", body: JSON.stringify({ title: "Confirm it's you", status: 401, code: "STEP_UP_REQUIRED", detail: STEP_UP }) }); });
  await row.getByRole("button", { name: "Add a passkey" }).click();
  const dialog = p.getByRole("dialog", { name: "Confirm it's you" });
  await dialog.waitFor({ timeout: 15_000 });
  await dialog.getByRole("button", { name: "Sign in again" }).click();
  const form = dialog.locator("[data-step-up-sign-in]");
  await form.waitFor({ timeout: 15_000 });
  return { p, ctx, who, key, first, dialog, form, creds, state };
}
const activeHas = (p: Page, attr: string) => p.evaluate((a) => (document.activeElement as HTMLElement | null)?.hasAttribute(a) ?? false, attr);
const sideways = (p: Page) => p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
const dialogFits = (p: Page) => p.evaluate(() => { const d = document.querySelector('[role="dialog"]') as HTMLElement | null; if (!d) return false; const b = d.getBoundingClientRect(); return b.left >= 0 && b.right <= window.innerWidth + 1 && d.scrollWidth <= d.clientWidth + 1; });

try {
  // 400 and 1024 px: the dialog with the form fits, no sideways scroll, axe clean; then Escape at the code step.
  for (const w of [400, 1024]) {
    const s = await open(w, `w${w}`);
    const a = await axe(s.p);
    ok(`R1.5 PF-4bp-su (qa): at ${w} px the dialog's password step fits (no sideways scroll), axe clean`, !(await sideways(s.p)) && await dialogFits(s.p) && a.length === 0, { sideways: await sideways(s.p), fits: await dialogFits(s.p), axe: a });
    await s.form.getByLabel("Password", { exact: true }).fill(LOCAL_SAMPLE_PASSWORD); await s.form.getByRole("button", { name: "Next", exact: true }).click();
    await s.form.locator('[data-step="code"]').waitFor({ timeout: 15_000 });
    const a2 = await axe(s.p);
    ok(`R1.5 PF-4bp-su (qa): at ${w} px the dialog's code step fits, axe clean`, !(await sideways(s.p)) && await dialogFits(s.p) && a2.length === 0, { axe: a2 });
    const before = s.state.stubbed;
    await s.p.keyboard.press("Escape");
    const gone = await s.dialog.waitFor({ state: "hidden", timeout: 5_000 }).then(() => true, () => false);
    await s.p.waitForTimeout(800);
    ok(`R1.5 PF-4bp-su (qa) fail: at ${w} px, Escape at the code step closes the dialog; nothing signed in again, nothing sent, nothing added, still signed in as the same person`,
      gone && s.state.stubbed === before && await s.creds() === 0 && s.state.local === 0 && (await s.p.locator("[data-passkey-said]").count()) === 0 && (await s.p.locator("[data-account]", { hasText: s.who }).count()) === 1,
      { gone, sent: s.state.stubbed - before, creds: await s.creds() });
    await s.ctx.close();
  }

  // Keyboard only, 1440: the password field has focus; type, Enter; code, Enter; then Add a passkey with Enter.
  {
    const s = await open(1440, "kbd");
    const focused = await s.p.evaluate(() => (document.activeElement as HTMLElement | null)?.hasAttribute("data-password-field") ?? false);
    await s.p.keyboard.type(LOCAL_SAMPLE_PASSWORD); await s.p.keyboard.press("Enter");
    await s.form.locator('[data-step="code"]').waitFor({ timeout: 15_000 });
    while (step() === s.first) await s.p.waitForTimeout(500);
    const onCode = await activeHas(s.p, "data-code-field");
    await s.p.keyboard.type(totp(s.key, step())); await s.p.keyboard.press("Enter");
    const said = await s.p.locator("[data-passkey-said]").waitFor({ timeout: 20_000 }).then(() => true, () => false);
    const onAdd = await activeHas(s.p, "data-add-passkey");
    if (onAdd) await s.p.keyboard.press("Enter");
    const added = await s.p.locator('[data-passkey-said="added"]').waitFor({ timeout: 20_000 }).then(() => true, () => false);
    ok("R1.5 PF-4bp-su (qa) pass: keyboard only (no mouse after Sign in again): password, Enter, code, Enter, then Enter on the focused Add a passkey adds it",
      focused && onCode && said && onAdd && added && await s.creds() === 1 && s.state.local === 0, { focused, onCode, said, onAdd, added, creds: await s.creds() });
    await s.ctx.close();
  }
  ok("R1.5 PF-4bp-su (qa): no page error", errors.length === 0, errors);
} finally {
  sql(`update platform_plan set seats_limit = ${plan[1]} where id = '${plan[0]}'`);
  await browser.close(); await db.$disconnect();
}
process.exit(summary() ? 1 : 0);
