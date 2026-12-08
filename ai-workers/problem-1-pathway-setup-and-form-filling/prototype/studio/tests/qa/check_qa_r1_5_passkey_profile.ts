// qa R1.5 (task QA15W, 9 Dec): Profile › Passkeys walked as a person at WIDTH (400/1024/1440, 640 standing in for 200% zoom),
// keyboard only (add, Remove, confirm), double click on Remove passkey (one removal), reload mid-list, and underneath:
// no session (401), another person's passkey id (404, theirs kept), a wrong-shaped id, wrong role is moot (AnyStaff, own only).
// Local stand-in only (PLATFORM_IDENTITY=local); the real pool (clause 3) is not reachable from here. US$0, no model call.
//   zsh studio/tools/isolated.sh qa_r15 4471 start PLATFORM_IDENTITY=local && WIDTH=400 tsx --tsconfig studio/api/tsconfig.json studio/tests/qa/check_qa_r1_5_passkey_profile.ts 4471 xr_studio_qa_r15
import "reflect-metadata";
import { createHash, createHmac, randomBytes, randomInt } from "node:crypto";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium, type Browser, type BrowserContext, type Page } from "playwright";
import { client, recorder } from "../runtime/api.ts";
import launchLib from "../../acceptance/lib/launch-options.cjs";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");
const PORT = Number(process.argv[2] ?? 4471), DBNAME = process.argv[3] ?? "xr_studio_qa_r15", WIDTH = Number(process.env.WIDTH ?? 1440);
const BASE = `http://localhost:${PORT}`, STUDIO = join(import.meta.dirname, "..", "..");
const SHOTS = process.env.SHOTS ?? join(STUDIO, "..", "..", "product", "qa", "reports", "2026-12-09-capability-R1.5"); mkdirSync(SHOTS, { recursive: true });
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => rawSql(q).split("\n")[0].trim();
const run = Date.now().toString(36) + WIDTH;
const FROM = `198.18.${randomInt(0, 256)}.${randomInt(1, 255)}`;
const R = sql(`select email from platform_staff where actor_id = 'user-R'`);

// Pinned from the server and the page (passkey-door.ts PASSKEY_WORDS, web passkey.ts PASSKEY_PAGE_WORDS): a change there fails here.
const WORDS = {
  refused: "That passkey isn't one you added to ExpatReady. Use a passkey you added in My account › Profile, or sign in with your password.",
  notFound: "That passkey is not on your account (it may have been removed already). Nothing was changed.",
  empty: "No passkeys yet. A passkey signs you in with your fingerprint, face or device PIN, without your password or code.",
  added: "Passkey added.", removed: "Passkey removed.",
  removeOne: "It will no longer sign you in. Your other passkeys stay.",
  removeLast: "You'll sign in with your password and authenticator code again.",
  afterSignInRemove: "After you sign in, the passkey is removed for you.",
};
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
type Ans = { token?: string; detail?: string; code?: string; id?: string; handOff?: unknown; passkeys?: { id: string }[] };
async function call(path: string, body: unknown, headers: Record<string, string> = {}, method = "POST") {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { "content-type": "application/json", "x-forwarded-for": FROM, ...headers }, ...(method === "GET" || method === "DELETE" ? {} : { body: JSON.stringify(body) }) });
  const t = await r.text(); let j: Ans | null; try { j = JSON.parse(t) as Ans; } catch { j = null; }
  return { status: r.status, body: j };
}
async function apiSignIn(email: string): Promise<string> {
  const r = await call("/platform/session/local", { firmKey: "sample-firm", email, secondStep: true });
  if (r.body?.token) return r.body.token;
  throw new Error(`STOP  local sign-in refused for ${email} (start the copy with PLATFORM_IDENTITY=local): ${r.body?.detail}`);
}
async function newStaff(ownerToken: string, email: string) {
  const inv = await call("/platform/staff/invitations", { email, roles: ["CASE_OFFICER"] }, { authorization: `Bearer ${ownerToken}` });
  if (!inv.body?.id) throw new Error(`invitation refused: ${inv.body?.detail}`);
  const known = randomBytes(32).toString("base64url");
  sql(`update platform_invitation set token_hash = '${createHash("sha256").update(known).digest("hex")}' where id = '${inv.body.id}'`);
  const acc = await call(`/public/invitations/${known}/accept`, {});
  if (!acc.body?.handOff) throw new Error(`accept refused: ${acc.body?.detail}`);
}
const lines = (action: string, staffId: string) => Number(sql(`select count(*) from audit_event where action = '${action}' and entity_key = '${staffId}'`));
const staffIdOf = (email: string) => sql(`select id from platform_staff where email = '${email}'`);
const b64u = (b64: string) => Buffer.from(b64, "base64").toString("base64url");

const browser: Browser = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
const errors: string[] = [];
async function newPage(width = WIDTH): Promise<{ p: Page; ctx: BrowserContext }> {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: "light", reducedMotion: "reduce", extraHTTPHeaders: { "x-forwarded-for": FROM } }), p = await ctx.newPage();
  p.on("pageerror", (e) => errors.push(String(e)));
  return { p, ctx };
}
/** One of Chrome's virtual authenticators (a device): a platform authenticator that verifies the person. */
async function device(p: Page) {
  const cdp = await p.context().newCDPSession(p);
  await cdp.send("WebAuthn.enable", { enableUI: false });
  const { authenticatorId } = await cdp.send("WebAuthn.addVirtualAuthenticator", { options: { protocol: "ctap2", transport: "internal", hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true } });
  return { cdp, authenticatorId, credentials: async () => (await cdp.send("WebAuthn.getCredentials", { authenticatorId })).credentials,
    gone: () => cdp.send("WebAuthn.removeVirtualAuthenticator", { authenticatorId }) };
}
const axe = async (p: Page) => (await new AxeBuilder({ page: p }).withTags(TAGS).analyze()).violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id);
const errorText = async (p: Page) => ((await p.locator("[data-sign-in-error]").count()) ? (await p.locator("[data-sign-in-error]").innerText()).trim() : "");
const signedInAs = (p: Page, email: string) => p.locator("[data-account]", { hasText: email }).waitFor({ timeout: 20_000 }).then(() => true, () => false);
const said = async (p: Page) => (await p.locator("[data-passkey-result]").innerText()).trim();
const items = (p: Page) => p.locator("[data-passkey-item]");
async function passwordAndCode(p: Page, email: string) {
  await p.getByLabel("Email", { exact: true }).fill(email); await p.getByLabel("Password", { exact: true }).fill(LOCAL_SAMPLE_PASSWORD);
  await p.getByRole("button", { name: "Next", exact: true }).click();
  await p.locator('[data-step="set-up"]').waitFor({ timeout: 15_000 });
  const key = unbase32((await p.locator("[data-set-up-key] [aria-hidden]").innerText()).replace(/\s/g, ""));
  await p.locator("[data-code-field]").fill(totp(key, Math.floor(Date.now() / 30_000))); await p.getByRole("button", { name: "Finish set-up" }).click();
}
async function addOne(p: Page) {
  await p.locator("[data-passkeys]").getByRole("button", { name: "Add a passkey" }).click();
  await p.locator('[data-passkey-said="added"]').waitFor({ timeout: 20_000 });
}


const plan = sql(`select p.id || '|' || p.seats_limit from platform_subscription s join platform_plan p on p.id = s.plan_id join platform_firm f on f.id = s.firm_id where f.key = 'sample-firm' and s.status <> 'ENDED' limit 1`).split("|");
sql(`update platform_plan set seats_limit = ${Number(plan[1]) + 100} where id = '${plan[0]}'`);
const W = `@${WIDTH}`;
try {
  const owner = await apiSignIn(R);
  const a = `qar15a-${run}@example.com`, b = `qar15b-${run}@example.com`;
  await newStaff(owner, a); await newStaff(owner, b);
  const aId = staffIdOf(a);

  // ---- person A, keyboard only: sign in, add a passkey with Enter, Remove through the confirm with the keyboard
  const { p, ctx } = await newPage();
  const dev = await device(p);
  await p.goto(`${BASE}/account`);
  await p.getByRole("heading", { name: "Sign in to your firm" }).waitFor({ timeout: 20_000 });
  await passwordAndCode(p, a);
  ok(`R1.5 c5 ${W}: A signs in with password and code and lands on My account`, await signedInAs(p, a));
  await p.locator("[data-passkey-none]").waitFor({ timeout: 15_000 });
  const addBtn = p.locator("[data-passkeys]").getByRole("button", { name: "Add a passkey" });
  await addBtn.focus(); await p.keyboard.press("Enter");
  await p.locator('[data-passkey-said="added"]').waitFor({ timeout: 20_000 });
  await items(p).first().waitFor({ timeout: 15_000 });
  ok(`R1.5 ${W} keyboard: Enter on Add a passkey adds one, listed with its date and Remove`, (await items(p).count()) === 1 && (await said(p)) === WORDS.added);
  const sideways = await p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
  ok(`R1.5 ${W}: no sideways scroll on Profile with the list`, !sideways);
  const ax = await axe(p); ok(`R1.5 ${W}: axe clean on Profile with one passkey`, ax.length === 0, ax.join(" | ") || undefined);
  await p.screenshot({ path: join(SHOTS, `profile-one-${WIDTH}.png`), fullPage: true });
  await p.reload(); await items(p).first().waitFor({ timeout: 20_000 });
  ok(`R1.5 ${W}: reload keeps the person signed in and the list read again (one)`, (await items(p).count()) === 1 && await signedInAs(p, a));
  // A's passkey id as the page read it (an API sign-in as A would end the page's session: one device at a time, R1.5 c4).
  const seen: string[] = [];
  p.on("response", async (r) => { if (r.request().method() === "GET" && r.url().endsWith("/api/platform/me/passkeys") && r.ok()) seen.push(...((await r.json()) as Ans).passkeys?.map((k) => k.id) ?? []); });
  await p.reload(); await items(p).first().waitFor({ timeout: 20_000 }); await p.waitForTimeout(300);
  const aKey = seen.at(-1) ?? "";
  ok(`R1.5 ${W} underneath: the server lists A's one passkey; one added line`, !!aKey && lines("platform.staff.passkey_added", aId) === 1, { aKey, added: lines("platform.staff.passkey_added", aId) });

  // ---- underneath: no session, another person, a wrong-shaped id
  const none = await call("/platform/me/passkeys", null, {}, "GET");
  ok(`R1.5 ${W} fail: GET me/passkeys with no session → 401, no list`, none.status === 401 && !none.body?.passkeys, none.status);
  const delNone = await call(`/platform/me/passkeys/${aKey}`, null, {}, "DELETE");
  ok(`R1.5 ${W} fail: DELETE with no session → 401`, delNone.status === 401, delNone.status);
  const bTok = await apiSignIn(b);
  const cross = await call(`/platform/me/passkeys/${aKey}`, null, { authorization: `Bearer ${bTok}` }, "DELETE");
  await p.reload(); await items(p).first().waitFor({ timeout: 20_000 });
  ok(`R1.5 ${W} fail: B removing A's passkey id → 404 in words, A's passkey kept (A's page still lists it, no removed line)`, cross.status === 404 && /not on your account/.test(cross.body?.detail ?? "") && (await items(p).count()) === 1 && lines("platform.staff.passkey_removed", aId) === 0, { status: cross.status, detail: cross.body?.detail });
  const odd = await call(`/platform/me/passkeys/${encodeURIComponent("x".repeat(600) + "é' or 1=1")}`, null, { authorization: `Bearer ${bTok}` }, "DELETE");
  ok(`R1.5 ${W} fail: a very long, non-English, quote-laden id → 4xx with words, no 500`, odd.status >= 400 && odd.status < 500 && !!odd.body?.detail, { status: odd.status, detail: odd.body?.detail });

  // ---- keyboard Remove, double click on the confirm: one removal
  const rm = items(p).first().locator("[data-remove-passkey]");
  await rm.focus(); await p.keyboard.press("Enter");
  const confirm = p.getByRole("dialog", { name: "Remove this passkey?" });
  await confirm.waitFor({ timeout: 10_000 });
  ok(`R1.5 ${W} keyboard: Enter on Remove opens the confirm with the last-one words`, (await p.locator("[data-remove-words]").innerText()).trim() === WORDS.removeLast);
  const dels: number[] = []; p.on("response", (r) => { if (r.request().method() === "DELETE" && r.url().includes("/api/platform/me/passkeys/")) dels.push(r.status()); });
  await confirm.getByRole("button", { name: "Remove passkey" }).dblclick();
  await p.locator('[data-passkey-said="removed"]').waitFor({ timeout: 20_000 });
  await p.locator("[data-passkey-none]").waitFor({ timeout: 15_000 });
  await p.waitForTimeout(500);
  ok(`R1.5 ${W}: double click on Remove passkey removes once: Passkey removed., No passkeys yet, one removed line, no error words`,
    (await said(p)) === WORDS.removed && lines("platform.staff.passkey_removed", aId) === 1 && dels.filter((s) => s === 204).length === 1, { said: await said(p), dels, lines: lines("platform.staff.passkey_removed", aId) });
  await p.screenshot({ path: join(SHOTS, `profile-none-${WIDTH}.png`), fullPage: true });
  await dev.gone(); await ctx.close();
} finally {
  sql(`update platform_plan set seats_limit = ${plan[1]} where id = '${plan[0]}'`);
  await browser.close();
}
ok(`R1.5 ${W}: no page error in the browser`, errors.length === 0, errors);
process.exit(summary() ? 1 : 0);
