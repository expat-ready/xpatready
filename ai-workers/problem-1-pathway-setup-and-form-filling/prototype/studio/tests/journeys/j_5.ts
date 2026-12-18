// J-5 part 1 (map row 5, R1.5: staff sign-in with two-step, lock-out on leaving): the join-and-walk row (BACKLOG J-5;
// shape product/screens/J-5/shape.md). It adds no feature: it walks PF-4, PF-4b and PF-6 parts 1, 2a and 2b (all on main)
// on an isolated copy of the running app (its own database and port, never :4400), on screen and through the API.
//   W1: the Owner signs in on the sign-in card → Team → Invite people (Case Officer) → the invitee opens the link from
//       the email (the demo inbox) in a second browser → Accept → signed in, their name in the header.
//   W2: one session at a time (AG-1-55): the invitee signs in on a second device and the first says "Signed in
//       elsewhere"; then the Owner's Person panel → Sign out everywhere → the second device's next click shows the
//       sign-in card; the invitee signs in again.
//   W3: the Owner deactivates them with a reason (AG-1-15) → their next click shows the sign-in card; signing in again is
//       refused on screen in words.
//   W4: the Owner reactivates them → they sign in again with the same role; the walk ends at R1.6's first step (the
//       Person panel's roles).
//   DW1: lock-out at the next request, not at expiry: the deactivated person's token, still unexpired, gets 401 on
//       /api/platform/me at once; the revocation row and the audit line (before and after) are read from the database.
//   DW2: the second step is checked: the sign-in door without it (missing or false) answers 401 TWO_STEP_REQUIRED in
//       words and no token, and the text "true" 422 naming secondStep (PF-28's input rule) and no token; the control, the same request with it, gives a working token. No fake is
//       in this path (the stand-in is the provider here), so this is a pass and its control, not a fake-to-real swap.
//   W5 (R1.5 clause 2; Lead 53, 7 Dec, via desk 3): the second step's refusals, walked on the sign-in card's email,
//       password and code door (PF-4bs, on the local stand-in): first-time set-up with the key as text, then five wrong
//       codes (each refused in the door's words, the fifth ends the attempt back on the password step), a code from 4
//       minutes ago refused in words, the current code signs in; then six wrong passwords get one neutral answer and no
//       session, the right password from that address too while slowed, and another address still reaches the code step.
//       Ported from qa's tests/qa/check_qa_r1_5_signin_walk.ts (Lead 6's ruling on #4738, #4754).
//   The race of a sign-in with Deactivate or Sign out everywhere (break B1, B2) is tests/check_pf4r_lockout_race.ts.
//       (The guard's own `amr` check on a token is PF-4's check_pf4_identity.ts.)
// What this cannot show: a passkey (PF-4bp part 3's page), and any of this on a real Cognito pool (PF-4bp's staging proof).
// Sample rows only; US$0, no model call. Repeatable on a kept copy.
// Run from prototype/ (HEADED=1 opens a visible browser, slowed; on Linux under xvfb-run):
//   zsh studio/tools/isolated.sh j5 4405 start --ttl 30 PLATFORM_IDENTITY=local && trap 'zsh studio/tools/isolated.sh j5 4405 stop' EXIT && tsx --tsconfig studio/api/tsconfig.json studio/tests/journeys/j_5.ts j5 4405
import "reflect-metadata";
import { createHmac, randomInt } from "node:crypto";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium, type Page } from "playwright";
import { client, recorder } from "../runtime/api.ts";
import launchLib from "../../acceptance/lib/launch-options.cjs";
import shell from "../lib/shell.cjs"; // UI-SHELL-TESTS: the shell's moving parts, read in one place
const { openAccountSection } = shell;
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const [NAME, PORT] = [process.argv[2] ?? "j5", Number(process.argv[3] ?? 4405)];
const DBNAME = `xr_studio_${NAME}`, BASE = `http://localhost:${PORT}`, STUDIO = join(import.meta.dirname, "..", "..");
const SHOTS = join(STUDIO, "..", "..", "product", "screens", "J-5", "screenshots"); mkdirSync(SHOTS, { recursive: true });
const HEADED = process.env.HEADED === "1";
const { ok, summary } = recorder();
const { sql } = client(PORT, DBNAME);
const run = Date.now().toString(36);
type Ans = { status: number; body: any };   // eslint-disable-line @typescript-eslint/no-explicit-any -- API answers are read loosely, as in the other checks

// ------------------------------------------------------------------------------------------------ setup (Sample)
const A = sql(`select id from platform_firm where key = 'sample-firm'`);
const [R_ID, R_EMAIL, R_NAME] = sql(`select id || '|' || email || '|' || display_name from platform_staff where actor_id = 'user-R'`).split("|");   // the Owner
ok("J-5 setup: the Sample firm and its Owner are seeded", !!A && !!R_ID);
const OMIT = Symbol("no secondStep field");
const signInApi = async (email: string, secondStep: unknown = true) => {
  const r = await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: "sample-firm", email, ...(secondStep === OMIT ? {} : { secondStep }) }) });
  return { status: r.status, body: await r.json().catch(() => null) } as Ans;
};
const first = await signInApi(R_EMAIL);
if (!first.body?.token) { console.error(`STOP  local sign-in refused (start the copy with the header's PLATFORM_IDENTITY=local): ${first.body?.detail}`); process.exit(2); }
const api = async (t: string, method: string, path: string, body?: unknown): Promise<Ans> => {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { authorization: `Bearer ${t}`, ...(body ? { "content-type": "application/json" } : {}) }, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, body: await r.json().catch(() => null) };
};
// Seats lent for the walk (the Sample plan may be full on a kept copy), given back in the finally.
const plan = sql(`select p.id || '|' || p.seats_limit from platform_subscription s join platform_plan p on p.id = s.plan_id where s.firm_id = '${A}' and s.status <> 'ENDED' limit 1`).split("|");

const browser = await chromium.launch(launchLib.chromiumOptions({ headless: !HEADED, slowMo: HEADED ? 250 : 0 }));
const errors: string[] = [];
const fresh = async (): Promise<Page> => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "light", reducedMotion: "reduce" }), p = await ctx.newPage();
  p.on("pageerror", (e) => errors.push(String(e))); return p;
};
const shot = (p: Page, name: string) => p.screenshot({ path: join(SHOTS, `${name}.png`), fullPage: true });
const axeOf = async (p: Page, name: string) => { const r = await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze(); ok(`J-5 ${name}: axe finds no WCAG A/AA violation`, r.violations.length === 0, r.violations.map((v) => v.id)); };
const tokenOf = (p: Page) => p.evaluate(() => (JSON.parse(sessionStorage.getItem("xr-staff-session") ?? "{}") as { token?: string }).token ?? "");
const card = (p: Page) => p.getByRole("heading", { name: "Sign in to your firm" });
/** The sign-in card, by keyboard: firm key, work email, Enter. */
async function signInOnCard(p: Page, email: string) {
  await card(p).waitFor({ timeout: 30_000 });
  await p.getByLabel("Firm key").fill("sample-firm"); await p.getByLabel("Work email").fill(email); await p.keyboard.press("Enter");
}
/** The next request: a move inside the app (My account's Profile link) makes the frame check the session again. */
async function nextClick(p: Page) { await openAccountSection(p, "/account", { timeout: 15_000 }); }
/** Opens a person's panel from Team (the Owner's page). */
async function openPerson(p: Page, email: string, view: "active" | "inactive" = "active") {
  await p.goto(`${BASE}/platform/team${view === "active" ? "" : `?view=${view}`}`); await p.locator("[data-seat-line]").waitFor({ timeout: 30_000 });
  await p.locator(`[data-team-row="${email}"] button`).first().click();
  await p.locator("[data-person-access]").waitFor({ timeout: 15_000 });
}
async function act(p: Page, button: string, reason?: string) {
  await p.locator(button).click();
  if (reason) await p.locator("[data-act-reason]").fill(reason);
  await p.locator("[data-act-confirm]").click();
  await p.locator("[data-act-confirm]").waitFor({ state: "detached", timeout: 15_000 });
}

const NEW = `j5-officer-${run}@sample-firm.example.com`;
let newId = "", twoId = "";
sql(`update platform_plan set seats_limit = ${Number(plan[1]) + 5} where id = '${plan[0]}'`);   // lent; given back first in the finally
try {
  // ---------------------------------------------------------------------------------------------- W1: invite → accept
  const owner = await fresh();
  await owner.goto(`${BASE}/account`);
  await axeOf(owner, "W1 the sign-in card");
  await shot(owner, "W1-sign-in-card-1440");
  await signInOnCard(owner, R_EMAIL);
  await owner.locator("[data-staff-name]").waitFor({ timeout: 20_000 });
  ok("J-5 W1 step 1: the Owner signs in on the sign-in card (keyboard Enter); their name is in the header", (await owner.locator("[data-staff-name]").innerText()).trim() === R_NAME);
  await owner.goto(`${BASE}/platform/team`); await owner.locator("[data-seat-line]").waitFor({ timeout: 30_000 });
  await owner.locator("[data-invite-open]").click();
  await owner.getByLabel("Email, person 1").fill(NEW);
  const row1 = owner.locator('[data-invite-row="1"]');
  if (!(await row1.locator('[data-role="CASE_OFFICER"]').isChecked())) await row1.locator('[data-role="CASE_OFFICER"]').check();
  await owner.locator("[data-send-invites]").click();
  let invId = ""; for (let i = 0; i < 100 && !invId; i++) { invId = sql(`select coalesce((select id::text from platform_invitation where email = '${NEW}'), '')`); if (!invId) await owner.waitForTimeout(100); }
  ok("J-5 W1 step 2: Team → Invite people makes one Case Officer invitation", !!invId && sql(`select roles::text from platform_invitation where id = '${invId}'`) === "{CASE_OFFICER}");
  // The email itself (demo inbox, the stand-in for a mailbox): its link opens the Accept page.
  let link = "";
  for (let i = 0; i < 150 && !link; i++) {
    const r = await fetch(`${BASE}/api/demo/platform-inbox?address=${encodeURIComponent(NEW)}`);
    const mails = r.status === 200 ? ((await r.json()) as { messages: { body: string }[] }).messages : [];
    link = /\/invitation#t=[A-Za-z0-9_-]{43}/.exec(mails.map((m) => m.body).join("\n"))?.[0] ?? "";
    if (!link) await owner.waitForTimeout(200);
  }
  ok("J-5 W1 step 3: the invitation email reaches the invitee's inbox with its link", !!link);
  const dev1 = await fresh();
  await dev1.goto(`${BASE}${link}`);
  await dev1.locator("[data-accept-continue]").click();
  // PF-18h (#2635): a sign-in through the link lands on the staff Home; the walk then opens My account by its address.
  await dev1.waitForURL(/\/home$/, { timeout: 30_000 }); await dev1.locator("[data-staff-name]").waitFor({ timeout: 30_000 });
  const landedHome = new URL(dev1.url()).pathname === "/home";
  await dev1.goto(`${BASE}/account`); await dev1.locator("[data-account]", { hasText: NEW }).waitFor({ timeout: 30_000 });
  newId = sql(`select coalesce((select id::text from platform_staff where email = '${NEW}'), '')`);
  await shot(dev1, "W1-invitee-signed-in-1440");
  const shownName = (await dev1.locator("[data-staff-name]").innerText()).trim(), storedName = sql(`select coalesce(display_name, '') from platform_staff where id = '${newId}'`);
  // IR-3: a name stored as the email's prefix (no name typed at invite) is never shown; the header reads the person's role.
  const expected = storedName && storedName !== NEW.split("@")[0] ? storedName : "Case Officer";
  ok("J-5 W1 step 4: the invitee accepts in a second browser and is signed in: they land on Home, My account shows them, the header shows their name as stored (or their role, never an email prefix)", !!newId && landedHome && !!shownName && shownName === expected, { landedHome, shownName, storedName });

  // ------------------------------------------------------------------- W2: one session; sign out everywhere
  const dev2 = await fresh();
  await dev2.goto(`${BASE}/account`); await signInOnCard(dev2, NEW);
  await dev2.locator("[data-staff-name]").waitFor({ timeout: 20_000 });
  await nextClick(dev1);
  await dev1.locator("[data-signed-in-elsewhere]").waitFor({ timeout: 20_000 });
  await shot(dev1, "W2-signed-in-elsewhere-1440");
  ok("J-5 W2 step 1: signing in on a second device ends the first: its next click says \"Signed in elsewhere\" / \"You signed in on another device.\"",
    (await dev1.locator("[data-signed-in-elsewhere]").innerText()).includes("You signed in on another device."));
  await axeOf(dev1, "W2 Signed in elsewhere");
  const dev2Token = await tokenOf(dev2);
  await openPerson(owner, NEW);
  await axeOf(owner, "W2 the Person panel");
  await act(owner, "[data-sign-out-everywhere]");
  ok("J-5 W2 step 2: the Owner's Person panel → Sign out everywhere is done (one revocation row of its own)", Number(sql(`select count(*) from platform_session_revocation where staff_id = '${newId}' and reason <> 'another-device'`)) === 1);
  await nextClick(dev2);
  await card(dev2).waitFor({ timeout: 20_000 });
  const afterSignOut = await api(dev2Token, "GET", "/platform/me");
  await shot(dev2, "W2-signed-out-everywhere-1440");
  ok("J-5 W2 step 3: the second device's next click shows the sign-in card; its old token gets 401 SESSION_REVOKED", afterSignOut.status === 401 && afterSignOut.body?.code === "SESSION_REVOKED", afterSignOut.body);
  await signInOnCard(dev2, NEW);
  await dev2.locator("[data-staff-name]").waitFor({ timeout: 20_000 });
  ok("J-5 W2 step 4: they can sign in again after Sign out everywhere", (await dev2.locator("[data-staff-name]").count()) === 1);

  // ---------------------------------------------------------------------------- W3 + DW1: lock-out on leaving
  const liveToken = await tokenOf(dev2);
  const before = await api(liveToken, "GET", "/platform/me");
  const auditBefore = Number(sql(`select count(*) from audit_event where action = 'platform.staff.deactivated' and entity_key = '${newId}'`));
  await openPerson(owner, NEW);
  await act(owner, "[data-deactivate]", "J-5 walk: leaving the firm (Sample)");
  const status = sql(`select status from platform_staff where id = '${newId}'`);
  ok("J-5 W3 step 1: the Owner deactivates them with a reason; their status is DEACTIVATED", status === "DEACTIVATED", status);
  // DW1: the token was valid a moment ago and has not expired; the next request is refused at once.
  const exp = JSON.parse(Buffer.from(liveToken.split(".")[1] ?? "", "base64url").toString("utf8") || "{}").exp as number;
  const locked = await api(liveToken, "GET", "/platform/me");
  ok("J-5 DW1 pass: the deactivated person's unexpired token (200 before) gets 401 STAFF_NOT_ACTIVE at the next request, in words",
    before.status === 200 && exp * 1000 > Date.now() && locked.status === 401 && locked.body?.code === "STAFF_NOT_ACTIVE" && /deactivated/.test(String(locked.body?.detail)), { before: before.status, locked: locked.body });
  // R1.8's shape: before and after are in the line's detail as `<field>_before` / `<field>_after`.
  const audit = sql(`select coalesce((select json_build_object('actor', actor, 'before', detail->>'status_before', 'after', detail->>'status_after')::text from audit_event where action = 'platform.staff.deactivated' and entity_key = '${newId}' order by at desc limit 1), '{}')`);
  const line = JSON.parse(audit || "{}") as { actor?: string; before?: string; after?: string };
  ok("J-5 DW1: the deactivation wrote one audit line in its transaction: by the Owner, status ACTIVE → DEACTIVATED", Number(sql(`select count(*) from audit_event where action = 'platform.staff.deactivated' and entity_key = '${newId}'`)) === auditBefore + 1 && line.actor === `staff:${R_ID}` && line.before === "ACTIVE" && line.after === "DEACTIVATED", line);
  ok("J-5 DW1: a revocation row ends every session they had (signed in at or before it)", Number(sql(`select count(*) from platform_session_revocation where staff_id = '${newId}' and revoked_at >= (select last_sign_in_at from platform_staff where id = '${newId}')`)) >= 1);
  await nextClick(dev2);
  await card(dev2).waitFor({ timeout: 20_000 });
  await shot(dev2, "W3-deactivated-next-click-1440");
  // The card gives no reason here (the frame keeps only the 401's code: review m1, break B3, a follow-up for the tech
  // lead); the words come when they try to sign in (step 3).
  ok("J-5 W3 step 2: their next click shows the sign-in card (the page's work is gone)", (await dev2.locator("[data-staff-name]").count()) === 0);
  await signInOnCard(dev2, NEW);
  const refusal = dev2.locator("[data-sign-in-card]");
  await dev2.getByText("This staff account is not active. Ask your firm's Owner or Admin.").waitFor({ timeout: 20_000 });
  await shot(dev2, "W3-sign-in-refused-1440");
  ok("J-5 W3 step 3: signing in again is refused on screen: \"This staff account is not active. Ask your firm's Owner or Admin.\"", (await refusal.innerText()).includes("This staff account is not active."));
  await axeOf(dev2, "W3 the refused sign-in");
  const apiRefused = await signInApi(NEW);
  ok("J-5 W3 step 3 (API): the sign-in door answers 401 STAFF_NOT_ACTIVE and no token", apiRefused.status === 401 && apiRefused.body?.code === "STAFF_NOT_ACTIVE" && !apiRefused.body?.token, apiRefused.body);

  // ------------------------------------------------------------------------------------- W4: reactivate, back in
  await openPerson(owner, NEW, "inactive");
  await act(owner, "[data-reactivate]", "J-5 walk: back at the firm (Sample)");
  ok("J-5 W4 step 1: the Owner reactivates them; status ACTIVE", sql(`select status from platform_staff where id = '${newId}'`) === "ACTIVE");
  await dev2.getByLabel("Work email").fill(NEW); await dev2.keyboard.press("Enter");
  await dev2.locator("[data-staff-name]").waitFor({ timeout: 20_000 });
  const back = await api(await tokenOf(dev2), "GET", "/platform/me");
  const oldAfter = await api(liveToken, "GET", "/platform/me");
  ok("J-5 DW1: after reactivation the token from before the deactivation stays dead (401): only a new sign-in brings them back", oldAfter.status === 401, oldAfter.body?.code);
  ok("J-5 W4 step 2: they sign in again with the role they had (Case Officer): reactivation keeps the roles (AG-1-15)", back.status === 200 && JSON.stringify(back.body?.roles) === JSON.stringify(["CASE_OFFICER"]), back.body?.roles);
  // Ends at R1.6's first step: the Owner's Person panel, roles.
  await openPerson(owner, NEW);
  await owner.locator("[data-person-roles]").waitFor({ timeout: 15_000 });
  await shot(owner, "W4-ends-at-person-roles-1440");
  ok("J-5 W4 step 3: the walk ends at R1.6's first step, the Person panel's roles, for the reactivated person", await owner.locator("[data-person-roles]").isVisible());

  // ------------------------------------------------------------------------- DW2: the second step, real and fake
  const noStep = await signInApi(NEW, OMIT), falseStep = await signInApi(NEW, false), textStep = await signInApi(NEW, "true");
  // The text "true" is the wrong type: since PF-28's one input rule it is refused before the door as a field error
  // (422 naming secondStep, the tech lead's ruling on #2619), still in words and still with no token.
  ok("J-5 DW2 pass: the sign-in door without the second step (missing or false) answers 401 TWO_STEP_REQUIRED in words, the text \"true\" 422 naming secondStep, and no token",
    [noStep, falseStep].every((a) => a.status === 401 && a.body?.code === "TWO_STEP_REQUIRED" && /Two-step sign-in is required/.test(String(a.body?.detail)) && !a.body?.token)
      && textStep.status === 422 && !!textStep.body?.fields?.secondStep && !textStep.body?.token, [noStep.body?.code, falseStep.body?.code, `${textStep.status} ${textStep.body?.code} ${JSON.stringify(textStep.body?.fields ?? {})}`]);
  const withStep = await signInApi(NEW, true), mine = withStep.body?.token ? await api(withStep.body.token, "GET", "/platform/me") : { status: 0, body: null };
  ok("J-5 DW2 control: the same request with the second step gives a token that /me accepts as this person, so the refusal above is the second-step check and nothing else",
    withStep.status === 200 && mine.status === 200 && mine.body?.staffId === newId, [withStep.status, mine.status]);

  // ------------------------------------------- W5 (clause 2): wrong code, expired code, repeated wrong tries, in words
  // The email, password and code door (PF-4bs) on the same card. A fresh person (invited by the Owner, accepted through
  // the link) so the set-up step shows its key; each browser has its own made-up address (x-forwarded-for), because the
  // door slows repeated wrong passwords per email and address.
  const PASS = "Sample-pass-01";
  const WORDS = { refused: "That didn't work. If you're sure of your password, wait 15 minutes and try again.", code: "That code didn't work. Check the code in your authenticator app and try again." };
  const totp = (secret: Buffer, at: number) => {
    const c = Buffer.alloc(8); c.writeBigUInt64BE(BigInt(at));
    const h = createHmac("sha1", secret).update(c).digest(), o = h[h.length - 1] & 15;
    return String((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).padStart(6, "0");
  };
  const unbase32 = (s: string) => {
    const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"; let bits = 0, v = 0; const out: number[] = [];
    for (const ch of s.replace(/[\s=]/g, "").toUpperCase()) { v = (v << 5) | B32.indexOf(ch); bits += 5; if (bits >= 8) { out.push((v >>> (bits - 8)) & 255); bits -= 8; } }
    return Buffer.from(out);
  };
  const step = () => Math.floor(Date.now() / 30_000);
  // Flaky-reason: an authenticator code is good once per 30-second window (RFC 6238); the next sign-in needs the next window.
  const nextWindow = async () => { const s0 = step(); while (step() === s0) await new Promise((r) => setTimeout(r, 500)); };   // Flaky-reason: waits for the next RFC 6238 window, not for the app
  const from = () => `198.19.${randomInt(0, 256)}.${randomInt(1, 255)}`;
  const at = async (addr: string): Promise<Page> => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "light", reducedMotion: "reduce", extraHTTPHeaders: { "x-forwarded-for": addr } }), p = await ctx.newPage();
    p.on("pageerror", (e) => errors.push(String(e))); await p.goto(`${BASE}/account`); await card(p).waitFor({ timeout: 30_000 }); return p;
  };
  const errorText = async (p: Page) => ((await p.locator("[data-sign-in-error]").count()) ? (await p.locator("[data-sign-in-error]").innerText()).trim() : "");
  const waitError = (p: Page, w?: string) => p.waitForFunction((x) => { const e = document.querySelector("[data-sign-in-error]")?.textContent?.trim(); return x ? e === x : !!e; }, w, { timeout: 15_000 });
  /** Does `act` and waits for the sign-in door's answer, then for the page to paint it. */
  const answered = async (p: Page, act: () => Promise<unknown>) => {
    await Promise.all([p.waitForResponse((r) => r.request().method() === "POST" && new URL(r.url()).pathname.startsWith("/api/platform/session/sign-in")), act()]);
    await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  };
  const held = (p: Page) => p.evaluate(() => JSON.stringify({ ...sessionStorage }).includes("xr-staff-session")).catch(() => false);
  const signedInAs = (p: Page, email: string) => p.locator("[data-account]", { hasText: email }).waitFor({ timeout: 20_000 }).then(() => true, () => false);
  const password = async (p: Page, email: string, pw: string) => {
    await p.getByLabel("Email", { exact: true }).fill(email); await p.getByLabel("Password", { exact: true }).fill(pw);
    await p.getByRole("button", { name: "Next", exact: true }).click();
  };
  const verify = (p: Page) => p.getByRole("button", { name: /^(Verify|Finish set-up)$/ }).first();

  const TWO = `j5-twostep-${run}@sample-firm.example.com`;
  const inv = await api((await signInApi(R_EMAIL)).body?.token as string, "POST", "/platform/staff/invitations", { email: TWO, roles: ["CASE_OFFICER"] });
  let link2 = "";
  for (let i = 0; i < 150 && !link2 && inv.status < 300; i++) {
    const r = await fetch(`${BASE}/api/demo/platform-inbox?address=${encodeURIComponent(TWO)}`);
    const mails = r.status === 200 ? ((await r.json()) as { messages: { body: string }[] }).messages : [];
    link2 = /\/invitation#t=[A-Za-z0-9_-]{43}/.exec(mails.map((m) => m.body).join("\n"))?.[0] ?? "";
    if (!link2) await new Promise((r) => setTimeout(r, 200));
  }
  const acc = await fresh(); await acc.goto(`${BASE}${link2}`); await acc.locator("[data-accept-continue]").click();
  await acc.waitForURL(/\/home$/, { timeout: 30_000 }); await acc.context().close();
  twoId = sql(`select coalesce((select id::text from platform_staff where email = '${TWO}'), '')`);
  ok("J-5 W5 step 0: a second invitee (Case Officer) accepts through the email's link", !!twoId, inv.status);

  // W5 step 1: first sign-in on the email-and-password door; the password alone gives no session; set-up with the key.
  const c1 = await at(from());
  await password(c1, TWO, PASS);
  await c1.locator('[data-step="set-up"]').waitFor({ timeout: 15_000 });
  const key = (await c1.locator("[data-set-up-key] [aria-hidden]").innerText()).replace(/\s/g, ""), secret = unbase32(key);
  ok("J-5 W5 step 1: email and password open the set-up step with the key as text, and no session yet (the second step is still due)", /^[A-Z2-7]{16,}$/.test(key) && !(await held(c1)));
  await c1.locator("[data-code-field]").fill(totp(secret, step())); await verify(c1).click();
  ok("J-5 W5 step 1: the authenticator code finishes set-up and signs them in", await signedInAs(c1, TWO));
  await c1.context().close();

  // W5 step 2: five wrong codes on one attempt.
  const c2 = await at(from());
  await password(c2, TWO, PASS); await c2.locator('[data-step="code"]').waitFor({ timeout: 15_000 });
  const good = new Set([-2, -1, 0, 1, 2].map((d) => totp(secret, step() + d)));
  let bad = 100000; const nextBad = () => { while (good.has(String(bad))) bad++; return String(bad++); };
  const said: string[] = [];
  for (let i = 0; i < 5; i++) {
    if (!(await c2.locator('[data-step="code"]').count())) break;
    await c2.locator("[data-code-field]").fill(nextBad());
    await answered(c2, () => verify(c2).click()); await waitError(c2); said.push(await errorText(c2));
    if (i === 0) { await shot(c2, "W5-wrong-code-1440"); await axeOf(c2, "W5 a wrong code on the code step"); }
  }
  ok(`J-5 W5 step 2: a wrong code is refused on the code step in words: "${WORDS.code}"`, said.length === 5 && said.slice(0, 4).every((s) => s === WORDS.code), said);
  const backOnPassword = (await c2.locator('[data-step="password"]').count()) === 1, lastSaid = await errorText(c2);
  await shot(c2, "W5-fifth-wrong-code-1440");
  ok("J-5 W5 step 2: the fifth wrong code ends the attempt: back on the password step, the email kept, no session, in words",
    backOnPassword && (await c2.getByLabel("Email", { exact: true }).inputValue()) === TWO && !(await held(c2)) && lastSaid.length > 10, { backOnPassword, lastSaid });
  ok("J-5 W5 step 2 (underneath): the refused codes left audit lines (platform.staff.sign_in_refused)", Number(sql(`select count(*) from audit_event where entity_key = '${twoId}' and action = 'platform.staff.sign_in_refused'`)) >= 1);

  // W5 step 3: an expired code (from 4 minutes ago), then the current one.
  await password(c2, TWO, PASS); await c2.locator('[data-step="code"]').waitFor({ timeout: 15_000 });
  let old = step() - 8; while (good.has(totp(secret, old))) old--;
  await c2.locator("[data-code-field]").fill(totp(secret, old)); await answered(c2, () => verify(c2).click()); await waitError(c2);
  await shot(c2, "W5-expired-code-1440");
  ok("J-5 W5 step 3: a code from 4 minutes ago (expired) is refused in words, still on the code step, no session",
    (await errorText(c2)) === WORDS.code && (await c2.locator('[data-step="code"]').count()) === 1 && !(await held(c2)), await errorText(c2));
  await nextWindow();   // the set-up's code may be this window's; a used code is refused
  await c2.locator("[data-code-field]").fill(totp(secret, step())); await verify(c2).click();
  ok("J-5 W5 step 3 control: the current code then signs in, so the refusals above are the code check and nothing else", await signedInAs(c2, TWO));
  await c2.context().close();

  // W5 step 4: repeated wrong passwords from one address.
  const slowAddr = from(), c3 = await at(slowAddr);
  const tries: string[] = [];
  for (let i = 0; i < 6; i++) { await answered(c3, () => password(c3, TWO, `Wrong-${run}-${i}`)); await waitError(c3); tries.push(await errorText(c3)); }
  await shot(c3, "W5-repeated-wrong-passwords-1440");
  await axeOf(c3, "W5 repeated wrong passwords");
  ok(`J-5 W5 step 4: six wrong passwords each get the one neutral answer in words ("${WORDS.refused}"), never a code step or a session`,
    tries.length === 6 && tries.every((x) => x === WORDS.refused) && (await c3.locator('[data-step="code"]').count()) === 0 && !(await held(c3)), tries);
  await answered(c3, () => password(c3, TWO, PASS)); await waitError(c3).catch(() => {});
  ok("J-5 W5 step 4: while slowed, the right password from that address gets the same words and no code step",
    (await c3.locator('[data-step="code"]').count()) === 0 && (await errorText(c3)) === WORDS.refused && !(await held(c3)), await errorText(c3));
  const c4 = await at(from()); await password(c4, TWO, PASS);
  ok("J-5 W5 step 4 control: the same person from another address still reaches the code step (the limit is per email and address)",
    await c4.locator('[data-step="code"]').waitFor({ timeout: 15_000 }).then(() => true, () => false));
  await c3.context().close(); await c4.context().close();
} finally {
  // Repeatable: the lent seats go back first, then the walk's new person leaves (seat freed), whatever failed above;
  // a failed clean-up is its own FAIL line and never hides the first failure (review m3).
  sql(`update platform_plan set seats_limit = ${Number(plan[1])} where id = '${plan[0]}'`);
  let left: Ans = { status: 200, body: null };
  try {
    for (const id of [newId, twoId]) {
      if (id && sql(`select status from platform_staff where id = '${id}'`) === "ACTIVE") left = await api((await signInApi(R_EMAIL)).body?.token as string, "POST", `/platform/staff/${id}/deactivate`, { reason: "J-5 walk done (Sample)" });
      if (left.status !== 200) break;
    }
  } catch (e) { left = { status: 0, body: String(e) }; }
  ok("J-5 clean-up: the walk's new person is deactivated and the lent seats are given back", left.status === 200 && sql(`select seats_limit from platform_plan where id = '${plan[0]}'`) === plan[1], left.status);
}
ok("J-5: no page error in the browser", errors.length === 0, errors);
await browser.close();
process.exit(summary() ? 1 : 0);
