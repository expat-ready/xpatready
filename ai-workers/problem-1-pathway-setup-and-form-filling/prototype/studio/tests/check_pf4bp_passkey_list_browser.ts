// PF-4bp part 4 PR 2 (R1.5 passkeys; concept product/screens/PF-4bp/concept.md r2.1 §4 the Profile › Passkeys row, §5 GET and
// DELETE me/passkeys, §3 BR-3 step-up): the Profile list with Remove, on an isolated copy with the local stand-in and Chrome's
// virtual authenticators (CDP WebAuthn, user verification on). Done when (Lead 56's brief L-4bp5):
//   pass: password + code → no passkeys yet → add two (one per device) → both listed with their date → remove one after
//   "Confirm it's you" → the list shows one → sign out → the kept one signs in;
//   fail: the removed one cannot sign in (offered to the server anyway: 401 PASSKEY_REFUSED in our words, nothing signed in);
//   Cancel on the confirm removes nothing; the last one's confirm says password and code come back; an id already gone shows
//   the server's PASSKEY_NOT_FOUND words and the list is read again; DELETE again at the door → 404 in the same words.
// Axe at 1440 and 375, no sideways scroll. Fresh invitees per run; the seats this run lends the Sample firm's plan are given
// back in a finally. US$0, no model call.
//   zsh studio/tools/isolated.sh screens_pkl 4442 start PLATFORM_IDENTITY=local && tsx studio/tests/check_pf4bp_passkey_list_browser.ts 4442 xr_studio_screens_pkl
import "reflect-metadata";
import { createHash, createHmac, randomBytes, randomInt } from "node:crypto";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium, type Browser, type BrowserContext, type Page } from "playwright";
import { client, recorder } from "./runtime/api.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
import shell from "./lib/shell.cjs"; // UI-SHELL-TESTS: the shell's moving parts, read in one place
const { signOutViaUserMenu, openAccountSection } = shell;
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");
const PORT = Number(process.argv[2] ?? 4442), DBNAME = process.argv[3] ?? "xr_studio_screens_pkl";
const BASE = `http://localhost:${PORT}`, STUDIO = join(import.meta.dirname, "..");
const SHOTS = join(STUDIO, "..", "..", "product", "screens", "PF-4bp", "screenshots"); mkdirSync(SHOTS, { recursive: true });
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => rawSql(q).split("\n")[0].trim();
const run = Date.now().toString(36);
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
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { "content-type": "application/json", "x-forwarded-for": FROM, ...headers }, ...(method === "GET" ? {} : { body: JSON.stringify(body) }) });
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
async function newPage(width = 1440): Promise<{ p: Page; ctx: BrowserContext }> {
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
try {
  const owner = await apiSignIn(R);
  const who = `pf4bp4-${run}@example.com`;
  await newStaff(owner, who);
  const whoId = staffIdOf(who);

  // =================================================================== the row's pass: two passkeys, listed, one removed after step-up
  const { p, ctx } = await newPage();
  const first = await device(p);
  await p.goto(`${BASE}/account`);
  await p.getByRole("heading", { name: "Sign in to your firm" }).waitFor({ timeout: 20_000 });
  await passwordAndCode(p, who);
  ok("R1.5: the person signs in with password and code", await signedInAs(p, who));
  await p.locator("[data-passkey-none]").waitFor({ timeout: 15_000 });
  ok("R1.5 (concept §4): with none, Profile › Passkeys says No passkeys yet with the plain words, no list, Add a passkey offered",
    (await p.locator("[data-passkey-none]").innerText()).trim() === WORDS.empty && (await items(p).count()) === 0 && (await p.getByRole("button", { name: "Add a passkey" }).count()) === 1,
    await p.locator("[data-passkeys]").innerText());
  await addOne(p);
  await items(p).first().waitFor({ timeout: 15_000 });
  ok("R1.5 pass: after Passkey added. the list shows it, with its date and Remove", (await items(p).count()) === 1 && (await said(p)) === WORDS.added
    && /^Added \d{1,2} [A-Z][a-z]{2} \d{4}, \d{2}:\d{2}$/.test((await items(p).first().locator("[data-passkey-added]").innerText()).trim()) && (await items(p).first().getByRole("button", { name: /^Remove Passkey, added .* \(1 of 1\)$/ }).count()) === 1,
    await p.locator("[data-passkeys]").innerText());
  const c1 = (await first.credentials())[0];
  // A second device (this one gone from the browser, its key kept by the test): the second passkey.
  await first.gone(); const second = await device(p);
  await addOne(p);
  await p.waitForFunction(() => document.querySelectorAll("[data-passkey-item]").length === 2, undefined, { timeout: 15_000 });
  const c2 = (await second.credentials())[0];
  ok("R1.5 row's pass, 1/4: two passkeys added (one per device), both listed", (await items(p).count()) === 2 && !!c1 && !!c2 && c1.credentialId !== c2.credentialId, await p.locator("[data-passkeys]").innerText());
  const a0 = await axe(p); ok("R1.5: axe clean at 1440 on Profile with two passkeys", a0.length === 0, a0.join(" | ") || undefined);
  await p.screenshot({ path: join(SHOTS, "4-profile-two-1440.png"), fullPage: true });

  // Cancel removes nothing (fail), and the confirm for one of two says the others stay.
  const removeFirst = () => items(p).first().locator("[data-remove-passkey]").click();
  await removeFirst();
  const confirm = p.getByRole("dialog", { name: "Remove this passkey?" });
  await confirm.waitFor({ timeout: 10_000 });
  ok("R1.5 (concept §4): Remove asks first, naming the passkey; one of two says the others stay", (await p.locator("[data-remove-words]").innerText()).trim() === WORDS.removeOne
    && (await confirm.innerText()).includes("Passkey, added ") && (await confirm.innerText()).includes("(1 of 2)"), await confirm.innerText());
  await confirm.getByRole("button", { name: "Cancel" }).click(); await confirm.waitFor({ state: "hidden", timeout: 5_000 });
  await p.waitForTimeout(150);
  ok("R1.5 fail: Cancel on the confirm removes nothing (two listed, no removed line); focus back on the Remove that opened it (break m2)", (await items(p).count()) === 2 && lines("platform.staff.passkey_removed", whoId) === 0
    && await p.evaluate(() => (document.activeElement as HTMLElement | null)?.getAttribute("aria-label")?.endsWith("(1 of 2)") ?? false));
  const labels = await p.evaluate(() => [...document.querySelectorAll("[data-remove-passkey]")].map((b) => b.getAttribute("aria-label")));
  ok("R1.5 (break m1): two passkeys added in the same minute have different Remove names (their place in the list)", new Set(labels).size === 2, labels);

  // BR-3 on the page: an old sign-in's refusal (stubbed once: the copy's clock cannot move) opens "Confirm it's you"; after
  // signing in again the removal is sent once more by the page.
  const listed: string[][] = [];
  p.on("response", async (r) => { if (r.request().method() === "GET" && r.url().endsWith("/api/platform/me/passkeys") && r.ok()) listed.push(((await r.json()) as Ans).passkeys?.map((k) => k.id) ?? []); });
  let stubbed = 0;
  await p.route("**/api/platform/me/passkeys/*", async (r) => { if (r.request().method() !== "DELETE" || stubbed++ >= 1) return r.continue(); await r.fulfill({ status: 401, contentType: "application/problem+json",
    body: JSON.stringify({ title: "Confirm it's you", status: 401, code: "STEP_UP_REQUIRED", detail: "Confirm it's you: sign in again, then try once more. Removing a passkey needs a sign-in in the last 5 minutes." }) }); });
  const before = await p.evaluate(() => [...document.querySelectorAll("[data-passkey-item] [data-remove-passkey]")].map((b) => b.getAttribute("aria-label")));
  await removeFirst(); await confirm.waitFor({ timeout: 10_000 });
  await confirm.getByRole("button", { name: "Remove passkey" }).click();
  const stepUp = p.getByRole("dialog", { name: "Confirm it's you" });
  ok("R1.5 BR-3 fail (page): removing with an old sign-in opens Confirm it's you with the server's words and what happens next, nothing removed",
    await stepUp.waitFor({ timeout: 15_000 }).then(() => true, () => false) && (await stepUp.innerText()).includes("Removing a passkey needs a sign-in in the last 5 minutes") && (await stepUp.innerText()).includes(WORDS.afterSignInRemove)
      && lines("platform.staff.passkey_removed", whoId) === 0, await stepUp.innerText().catch(() => ""));
  await stepUp.getByRole("button", { name: "Sign in again" }).click();
  await p.locator('[data-passkey-said="removed"]').waitFor({ timeout: 20_000 });
  await p.waitForFunction(() => document.querySelectorAll("[data-passkey-item]").length === 1, undefined, { timeout: 15_000 });
  const after = await p.evaluate(() => [...document.querySelectorAll("[data-passkey-item] [data-remove-passkey]")].map((b) => b.getAttribute("aria-label")));
  ok("R1.5 row's pass, 2/4 (BR-3 pass): after signing in again the removal is sent once more: Passkey removed., the list shows one (the other), one removed line",
    (await said(p)) === WORDS.removed && after.length === 1 && after[0]?.replace(/ \(\d+ of \d+\)$/, "") === before[1]?.replace(/ \(\d+ of \d+\)$/, "") && lines("platform.staff.passkey_removed", whoId) === 1, { before, after, said: await said(p) });
  await p.unroute("**/api/platform/me/passkeys/*");
  const kept = listed.at(-1) ?? [];
  const removed = [b64u(c1.credentialId), b64u(c2.credentialId)].find((id) => !kept.includes(id)), keptCred = [c1, c2].find((c) => b64u(c.credentialId) === kept[0]);
  ok("R1.5: the server lists exactly one of the two passkeys, the other gone", kept.length === 1 && !!removed && !!keptCred, { kept, c1: b64u(c1.credentialId), c2: b64u(c2.credentialId) });
  const a1 = await axe(p); ok("R1.5: axe clean at 1440 on Profile after removing", a1.length === 0, a1.join(" | ") || undefined);
  await p.screenshot({ path: join(SHOTS, "4-profile-removed-1440.png"), fullPage: true });

  // The last one's confirm says password and code come back (Cancel: it stays for the sign-in below).
  await removeFirst(); await confirm.waitFor({ timeout: 10_000 });
  ok("R1.5 (concept §4): removing the last passkey says you'll sign in with password and code again", (await p.locator("[data-remove-words]").innerText()).trim() === WORDS.removeLast);
  await confirm.getByRole("button", { name: "Cancel" }).click(); await confirm.waitFor({ state: "hidden", timeout: 5_000 });

  // An id already gone (another tab removed it): the list read once shows a stale extra row; Remove → the server's words, list read again.
  let stale = 0;
  await p.route("**/api/platform/me/passkeys", async (r) => {
    if (r.request().method() !== "GET" || stale++ >= 1) return r.continue();
    const real = await (await r.fetch()).json() as { passkeys: unknown[] };
    await r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ passkeys: [...real.passkeys, { id: removed, name: null, addedAt: new Date(Date.now() - 60_000).toISOString() }] }) });
  });
  await p.reload(); await p.waitForFunction(() => document.querySelectorAll("[data-passkey-item]").length === 2, undefined, { timeout: 20_000 });
  await items(p).last().locator("[data-remove-passkey]").click(); await confirm.waitFor({ timeout: 10_000 });
  await confirm.getByRole("button", { name: "Remove passkey" }).click();
  await p.locator('[data-passkey-said="refused"]').waitFor({ timeout: 15_000 });
  await p.waitForFunction(() => document.querySelectorAll("[data-passkey-item]").length === 1, undefined, { timeout: 15_000 });
  ok("R1.5 fail: removing a passkey already gone says the server's PASSKEY_NOT_FOUND words, nothing else removed, the list read again shows one",
    (await said(p)) === WORDS.notFound && (await items(p).count()) === 1 && lines("platform.staff.passkey_removed", whoId) === 1, await said(p));
  await p.unroute("**/api/platform/me/passkeys");

  // Break m4: the list cannot be read (503 once): the words are said (role alert) with Try again, which reads it again.
  let down = 0;
  await p.route("**/api/platform/me/passkeys", async (r) => { if (r.request().method() !== "GET" || down++ >= 1) return r.continue();
    await r.fulfill({ status: 503, contentType: "application/problem+json", body: JSON.stringify({ title: "Busy", status: 503, code: "PROVIDER_UNAVAILABLE", detail: "The sign-in provider is not answering. Try again in a moment." }) }); });
  await p.reload(); await p.locator("[data-passkey-list-error]").waitFor({ timeout: 20_000 });
  ok("R1.5 fail (break m4): a list the server cannot read says its words in an alert, with Try again, no list",
    (await p.locator('[data-passkey-list-error][role="alert"]').innerText()).includes("The sign-in provider is not answering. Try again in a moment.") && (await items(p).count()) === 0);
  await p.locator("[data-passkey-list-again]").click();
  await items(p).first().waitFor({ timeout: 15_000 });
  ok("R1.5 pass (break m4): Try again reads the list again (one passkey)", (await items(p).count()) === 1 && (await p.locator("[data-passkey-list-error]").count()) === 0);
  await p.unroute("**/api/platform/me/passkeys");

  // Sign out; the kept passkey signs in (pass) and Profile lists it.
  await signOutViaUserMenu(p);
  await p.locator("[data-door-sign-in], [data-sign-in-card]").first().waitFor({ timeout: 30_000 }); if (await p.locator("[data-door-sign-in]").count()) await p.locator("[data-door-sign-in]").first().click();   // SIGNIN-LANDING (R1.80): Sign out opens the front door (its Sign in opens the card on /home), or /home's card when the browser still holds a sign-in mark (IR-12 BR-1)
  await p.getByRole("heading", { name: "Sign in to your firm" }).waitFor({ timeout: 20_000 });
  await p.getByLabel("Email", { exact: true }).fill(who);
  await p.getByRole("button", { name: "Sign in with a passkey" }).click();
  // SIGNIN-LANDING (R1.80): the sign-in lands on /home; Profile by the menu
  if (await p.locator("[data-staff-name]").first().waitFor({ timeout: 20_000 }).then(() => true, () => false)) await openAccountSection(p, "/account");
  const back = await signedInAs(p, who);
  await items(p).first().waitFor({ timeout: 15_000 }).catch(() => undefined);
  ok("R1.5 row's pass, 3/4: the kept passkey signs the person in, and Profile lists one passkey", back && (await items(p).count()) === 1, await errorText(p));
  await ctx.close();

  // =================================================================== the row's fail: the removed passkey cannot sign in
  // A device holding only the removed passkey; the start's allowCredentials is emptied on the way to the browser, so the
  // browser offers the removed passkey to the server anyway (a page that skipped the list), and the server refuses it.
  const e = await newPage(); const old = await device(e.p);
  const removedCred = [c1, c2].find((c) => b64u(c.credentialId) === removed)!;
  await old.cdp.send("WebAuthn.addCredential", { authenticatorId: old.authenticatorId, credential: { credentialId: removedCred.credentialId, isResidentCredential: true, rpId: removedCred.rpId ?? "localhost",
    privateKey: removedCred.privateKey, userHandle: removedCred.userHandle, signCount: removedCred.signCount } });
  await e.p.route("**/api/platform/session/passkey/start", async (r) => {
    const res = await r.fetch(), j = await res.json() as { options: Record<string, unknown> };
    await r.fulfill({ response: res, body: JSON.stringify({ ...j, options: { ...j.options, allowCredentials: [] } }) });
  });
  const finishes: number[] = [];
  e.p.on("response", (r) => { if (r.url().endsWith("/api/platform/session/passkey")) finishes.push(r.status()); });
  const refusedBefore = lines("platform.staff.sign_in_refused", whoId);
  await e.p.goto(`${BASE}/account`);
  await e.p.getByRole("heading", { name: "Sign in to your firm" }).waitFor({ timeout: 20_000 });
  await e.p.getByLabel("Email", { exact: true }).fill(who);
  await e.p.getByRole("button", { name: "Sign in with a passkey" }).click();
  await e.p.waitForFunction(() => !!document.querySelector("[data-sign-in-error]")?.textContent?.trim(), undefined, { timeout: 30_000 });
  ok("R1.5 row's pass, 4/4 (fail): the removed passkey, offered to the server, is refused (401) in our words, nothing signed in, one refusal line",
    (await errorText(e.p)) === WORDS.refused && finishes.includes(401) && !(await e.p.locator("[data-account]").count()) && lines("platform.staff.sign_in_refused", whoId) === refusedBefore + 1,
    { said: await errorText(e.p), finishes });
  await e.ctx.close();

  // =================================================================== 375 px, and the door's answer for an id already gone
  const token = await apiSignIn(who), auth = { authorization: `Bearer ${token}` };
  const list = await call("/platform/me/passkeys", null, auth, "GET");
  const again = await call(`/platform/me/passkeys/${removed}`, {}, auth, "DELETE");
  ok("R1.5 fail (door): DELETE of the removed id → 404 PASSKEY_NOT_FOUND in the page's words, the list unchanged (one)",
    again.status === 404 && again.body?.code === "PASSKEY_NOT_FOUND" && again.body?.detail === WORDS.notFound && list.body?.passkeys?.length === 1 && (await call("/platform/me/passkeys", null, auth, "GET")).body?.passkeys?.length === 1, { again: again.body, list: list.body });
  const s = await newPage(375); await device(s.p);
  await s.p.addInitScript((t) => { sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: t, expiresAt: Date.now() + 30 * 60_000 })); }, token);
  await s.p.goto(`${BASE}/account`);
  const narrow = await s.p.locator("[data-passkey-item]").first().waitFor({ timeout: 20_000 }).then(() => true, () => false);
  if (narrow) {
    const a2 = await axe(s.p); ok("R1.5: axe clean at 375 on Profile with the list", a2.length === 0, a2.join(" | ") || undefined);
    ok("R1.5: no sideways scroll at 375 with the list", await s.p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
    await s.p.screenshot({ path: join(SHOTS, "4-profile-375.png"), fullPage: true });
  } else ok("R1.5: Profile with the list opens at 375", false, "the stored session was not taken");
  await s.ctx.close();
  ok("R1.5: no page error in any browser", errors.length === 0, errors);
} finally {
  sql(`update platform_plan set seats_limit = ${plan[1]} where id = '${plan[0]}'`);
  await browser.close();
}
process.exit(summary() ? 1 : 0);
