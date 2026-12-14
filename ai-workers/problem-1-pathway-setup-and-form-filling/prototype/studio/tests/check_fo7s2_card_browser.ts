// FO-7s2 part 1 (R1.57; concept screens/fo-7s-money/concept-settings.md "Card payments"; AG-16-14 to -18, AG-6-49): Money →
// Getting paid → Card payments, walked in a browser on an isolated copy (its own database and port, never :4400) against FO-7c
// part 1's real routes. Each line a pass and a fail:
//   S1 (states in words) the five states read the concept's words, never a code, each with its one next step (Active: none);
//       the break (RESTRICTED with charges off, DISCONNECTED) says "Payment account disconnected — Reconnect" as an alert;
//   S2 (Owner only) a person without agent/payment-rail:connect sees "Only the Owner manages card payments" and no button, and
//       FO-7c answers them 403;
//   S3 (server not set up) on a copy with no Stripe key, Connect says so in words and nothing is written;
//   S4 (step-up first) Connect answered 401 STEP_UP_REQUIRED opens "Confirm it's you"; after signing in again the Connect is
//       sent once more and the browser goes to Stripe's hosted page; an answer naming any other site is not followed;
//   S5 (back from Stripe) ?account=refresh and ?account=return say what happened in words;
//   S7 (FO-7c part 5) back from Stripe the page reads the account from the rail once (the copy's fake rail: Active); Pending
//       offers "Check again"; a check Stripe cannot answer shows the read-failed words and keeps the stored status;
//   K  keyboard reaches the button, axe-core 0 serious (WCAG 2.2 A/AA), 375/1024/1440 px no sideways scroll.
// S4's two onboarding answers are stubbed in the browser (page.route): with no Stripe key this copy answers 503 before the
// step-up check (S3 proves that path); the real step-up rule and onboarding are FO-7c part 1's, tested in
// check_fo7c_card_payments.ts. The account's state is set in the database for S1 (the screen reads it back; the states
// themselves come from Stripe's events, FO-7c). Sample firm only; US$0, no Stripe call, live AI off.
// Screenshots (deviceScaleFactor 1) in product/screens/fo-7s-money/build/. Run from prototype/:
//   zsh studio/tools/isolated.sh fo7s2 4762 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_fo7s2_card_browser.ts 4762 xr_studio_fo7s2
// (CPU_THROTTLE=4 before tsx slows every tab's CPU 4x, as on a slow CI shard; QA-930.)
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium, type Browser, type Locator, type Page } from "playwright";
import launchLib from "../acceptance/lib/launch-options.cjs";
import { READ_FAILED, said, safeStripeUrl } from "../web/src/modules/client-money/settings/card-payments/contract.ts";
import { client, recorder } from "./runtime/api.ts";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const [PORT, DBNAME] = [Number(process.argv[2] ?? 4762), process.argv[3] ?? "xr_studio_fo7s2"];
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`, STUDIO = join(import.meta.dirname, "..");
const SHOTS = join(STUDIO, "..", "..", "product", "screens", "fo-7s-money", "build"); mkdirSync(SHOTS, { recursive: true });
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => (rawSql(q) ?? "").split("\n")[0].trim();
const api = async (t: string | null, method: string, path: string, body?: unknown) => {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { "content-type": "application/json", ...(t ? { authorization: `Bearer ${t}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await r.text(); let j: { token?: string; code?: string } | null = null; try { j = JSON.parse(text); } catch { /* not JSON */ }
  return { status: r.status, body: j, text };
};
const signIn = async (actorId: string) => {
  const r = await api(null, "POST", "/platform/session/local", { firmKey: "sample-firm", actorId, secondStep: true });
  if (r.body?.token) return r.body.token;
  console.error(`STOP  local sign-in refused for ${actorId} (start the copy with PLATFORM_IDENTITY=local): ${r.text.slice(0, 300)}`); process.exit(2);
};
const W = "/front-office/money/payment-account";

// ------------------------------------------------------------------------------------------------ setup (Sample)
await api(null, "GET", "/platform/me");   // waits for the app's Sample seed
const A = sql(`select id from platform_firm where key = 'sample-firm'`);
if (sql(`select count(*) from money_payment_settings where firm_id = '${A}'`) === "0") sql(`insert into money_payment_settings (firm_id, updated_by, updated_at) values ('${A}', 'seed:FO-7s2', now())`);
sql(`delete from money_payment_account where firm_id = '${A}'`);
const setState = (status: string, charges: boolean) => sql(`insert into money_payment_account (firm_id, stripe_account_id, status, charges_enabled, payouts_enabled, updated_at) values ('${A}', ${status === "NOT_CONNECTED" ? "null" : "'acct_fo7s2sample'"}, '${status}', ${charges}, ${charges}, now())
  on conflict (firm_id) do update set status = excluded.status, charges_enabled = excluded.charges_enabled, payouts_enabled = excluded.payouts_enabled, stripe_account_id = excluded.stripe_account_id`);
let TOWNER = await signIn("user-R");
const TOFF = await signIn("user-O");
const audits = () => sql(`select count(*) from audit_event where firm_id = '${A}' and entity = 'money_payment_account'`);

const browser: Browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));   // LR-183: the shared launch order
const errs: string[] = [];
/** QA930-FOCUS-REST (review Nit 2): a wait's result as a boolean: false only on a timeout (any other error throws). */
const inTime = (w: Promise<unknown>) => w.then(() => true, (e: Error) => { if (e.name === "TimeoutError") return false; throw e; });
/** QA-930: waits (up to ms) until focus is inside the refusal's focusable box; false only on a timeout (any other error throws). */
const focusedOnRefusal = (p: Page, ms = 10_000) =>
  inTime(p.waitForFunction(() => !!document.activeElement?.closest("[tabindex='-1']")?.querySelector("[data-card-refused]"), undefined, { timeout: ms }));
/** QA930-FOCUS-REST: the same wait for any element (by selector); false only on a timeout. */
const focusedOn = (p: Page, sel: string, ms = 10_000) => inTime(p.waitForFunction((q) => !!document.activeElement?.matches(q), sel, { timeout: ms }));
/** QA930-FOCUS-REST: waits until a new sign-in (another token than `old`) is stored; false only on a timeout. */
const newSignIn = (p: Page, old: string, ms = 15_000) => inTime(p.waitForFunction((o) => JSON.parse(sessionStorage.getItem("xr-staff-session") ?? "{}").token !== o, old, { timeout: ms }));
/** QA930-FOCUS-REST: a wait whose timeout goes into the check's own line (never swallowed): false only on a timeout. */
const shows = (l: Locator, ms: number) => inTime(l.waitFor({ timeout: ms }));
/** What has focus now, for a failed line's detail (review Nit). */
const focusNow = (p: Page) => p.evaluate(() => (document.activeElement?.outerHTML ?? "none").split(">")[0] + ">");
const tab = async (token: string, width = 1440) => {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1, colorScheme: "light", reducedMotion: "reduce" });
  await ctx.addInitScript((t) => { if (!sessionStorage.getItem("xr-staff-session")) sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: t, expiresAt: Date.now() + 3_600_000 })); }, token);
  const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(e.message));
  // QA-930: CPU_THROTTLE=4 slows the page's CPU (Chromium's own throttling) to reproduce a slow CI shard.
  if (Number(process.env.CPU_THROTTLE) > 1) await (await ctx.newCDPSession(p)).send("Emulation.setCPUThrottlingRate", { rate: Number(process.env.CPU_THROTTLE) });
  return p;
};
const open = async (p: Page, q = "") => { await p.goto(`${BASE}/money/settings/getting-paid${q}`); await p.locator('[data-card-words], [data-card-error]').first().waitFor({ timeout: 60_000 }); };
const words = (p: Page) => p.locator("[data-card-words]").innerText();
const shot = (p: Page, name: string) => p.screenshot({ path: join(SHOTS, `fo7s2-${name}.png`), fullPage: true });
const serious = async (p: Page) => (await p.waitForTimeout(300), await new AxeBuilder({ page: p }).include("main").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations
  .filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes[0]?.target}`);
const sideways = (p: Page) => p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
const CODES = /NOT_CONNECTED|PENDING|ACTIVE|RESTRICTED|DISCONNECTED|PAYMENT_ACCOUNT/;

let failed = 0;
try {
  // ---------------------------------------------------------------------------------------------- S1: the five states
  const po = await tab(TOWNER);
  const cases: [string, boolean, string, string | null, string][] = [
    ["NOT_CONNECTED", false, "Clients can't pay by card yet.", "Connect with Stripe", "not-connected"],
    ["PENDING", false, "Stripe is checking your details.", "Continue set-up", "pending"],
    ["ACTIVE", true, "Clients can pay invoices by card. Money goes to your own Stripe account.", null, "active"],
    ["RESTRICTED", true, "Stripe needs more details. Until you finish, clients see your payment details instead of a card button.", "Update details on Stripe", "restricted"],
    ["RESTRICTED", false, "Payment account disconnected — Reconnect", "Reconnect", "restricted-off"],
    ["DISCONNECTED", false, "Payment account disconnected — Reconnect", "Reconnect", "disconnected"],
  ];
  for (const [status, charges, want, step, name] of cases) {
    setState(status, charges); await open(po);
    const text = await po.locator("[data-card-payments]").innerText(), btn = await po.locator("[data-card-step]").allInnerTexts();
    ok(`FO-7s2 S1 pass: ${status}${status === "RESTRICTED" ? ` (charges ${charges ? "on" : "off"})` : ""} reads "${want}" with ${step ? `one step "${step}"` : "no step"}`, (await words(po)) === want && JSON.stringify(btn) === JSON.stringify(step ? [step] : []), { got: await words(po), btn });
    ok(`FO-7s2 S1 fail: no status code shows (${status})`, !CODES.test(text), text.slice(0, 200));
    if (name === "disconnected") ok("FO-7s2 S1 pass: the break is announced as an alert (AG-6-49)", (await po.locator('[data-card-words][role="alert"]').count()) === 1);
    if (name === "active") ok("FO-7s2 S1 fail: Active is not announced as an alert", (await po.locator('[role="alert"]').count()) === 0);
    await shot(po, `card-${name}-1440`);
  }
  ok("FO-7s2 S1 (pure): every state of FO-7c's list maps to words without a code", ["NOT_CONNECTED", "PENDING", "ACTIVE", "RESTRICTED", "DISCONNECTED"].every((s) => !CODES.test(said({ status: s as never, chargesEnabled: false, alert: null }).words)));

  // ---------------------------------------------------------------------------------------------- S2: Owner only
  const pf = await tab(TOFF); await open(pf);
  const r403 = await api(TOFF, "GET", W);
  ok("FO-7s2 S2 pass: a person without the connect key sees \"Only the Owner manages card payments\"", (await words(pf)) === "Only the Owner manages card payments.");
  ok("FO-7s2 S2 fail: and no Connect button; FO-7c answers them 403", (await pf.locator("[data-card-step]").count()) === 0 && (await pf.getByRole("button", { name: /stripe|reconnect|set-up/i }).count()) === 0 && r403.status === 403, r403.status);
  ok("FO-7s2 S2 pass: the Money menu offers Getting paid", (await pf.locator('nav[aria-label="Money"] [data-money-menu="Getting paid"]').count()) === 1);
  await shot(pf, "card-not-owner-1440");

  // ---------------------------------------------------------------------------------------------- S3: no Stripe key here
  setState("NOT_CONNECTED", false); const before = audits();
  await open(po); await po.locator("[data-card-step]").click();
  await po.locator("[data-card-refused]").waitFor({ timeout: 20_000 });
  ok("FO-7s2 S3 pass: on a server with no Stripe key, Connect says \"Card payments are not set up on this server yet. Nothing was changed.\"", (await po.locator("[data-card-refused]").innerText()) === "Card payments are not set up on this server yet. Nothing was changed.");
  // QA-930: the page moves focus in the next animation frame, so the check waits on the focus state, never reads it at once.
  ok("FO-7s2 K pass: after the refusal, focus is on its words, never the page (review m2)", await focusedOnRefusal(po), await focusNow(po));
  {
    // QA-930 (review round 1, Important): the page itself sometimes left focus on the page (its frame ran before the refusal
    // was drawn, about 1 in 20 by keyboard). Twenty refused Connects by keyboard, each must end with focus on the words.
    const missed: string[] = [];
    for (let i = 0; i < 20; i++) {
      await po.locator("[data-card-step]").focus(); await po.keyboard.press("Enter");
      if (!(await focusedOnRefusal(po, 5_000))) missed.push(`#${i + 1}: ${await focusNow(po)}`);
    }
    ok("FO-7s2 K fail: in 20 refused Connects by keyboard, focus never stays on the page (QA-930)", missed.length === 0, missed);
  }
  {
    // QA-930 fail step: the wait itself catches a refusal that never takes focus (and accepts one focused a frame later).
    const pz = await browser.newPage();
    await pz.setContent(`<button id="b">Connect</button><div tabindex="-1" id="n"><span data-card-refused>Refused.</span></div>`);
    await pz.focus("#b");
    ok("FO-7s2 K fail: a refusal that never takes focus is caught by the wait (QA-930)", !(await focusedOnRefusal(pz, 1_000)));
    await pz.evaluate(() => requestAnimationFrame(() => (document.getElementById("n") as HTMLElement).focus()));
    ok("FO-7s2 K pass: a refusal focused in the next frame is found by the wait (QA-930)", await focusedOnRefusal(pz, 1_000));
    await pz.close();
  }
  ok("FO-7s2 S3 fail: nothing was written (no account, no audit line) and the page stayed here", sql(`select status from money_payment_account where firm_id = '${A}'`) === "NOT_CONNECTED" && audits() === before && po.url().startsWith(BASE), { audits: [before, audits()], url: po.url() });

  // ---------------------------------------------------------------------------------------------- S4: step-up first, then Stripe
  const ps = await tab(TOWNER);
  let calls = 0, answer = "https://connect.fake-rail.example/setup/acct_fo7s2sample/1";
  await ps.route("**/api/front-office/money/payment-account/onboarding", async (r) => {
    calls++;
    if (calls === 1) await r.fulfill({ status: 401, contentType: "application/problem+json", body: JSON.stringify({ status: 401, code: "STEP_UP_REQUIRED", title: "Confirm it's you", detail: "Sign in again to connect the payment account." }) });
    else await r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ status: "PENDING", url: answer }) });
  });
  await ps.route("https://connect.fake-rail.example/**", (r) => r.fulfill({ status: 200, contentType: "text/html", body: "<title>Stripe set-up (fake)</title><h1>Stripe set-up (fake)</h1>" }));
  await open(ps);
  const step = ps.locator("[data-card-step]");
  for (let i = 0; i < 60 && !(await step.evaluate((el) => el === document.activeElement).catch(() => false)); i++) await ps.keyboard.press("Tab");
  ok("FO-7s2 K pass: the keyboard reaches \"Connect with Stripe\"", await step.evaluate((el) => el === document.activeElement));
  await ps.keyboard.press("Enter");
  const dialog = ps.getByRole("dialog", { name: "Confirm it's you" });
  await dialog.waitFor({ timeout: 20_000 });
  const dtext = await dialog.innerText();
  ok("FO-7s2 S4 pass: Connect answered 401 STEP_UP_REQUIRED opens \"Confirm it's you\": sign in again, then Stripe's set-up opens (review m1: one message, no contradiction)", /sign in again to connect card payments/.test(dtext) && /Stripe's set-up page opens after you sign in\./.test(dtext) && !/try once more/.test(dtext), dtext);
  ok("FO-7s2 S4 fail: the browser did not leave for Stripe before the step-up", ps.url().startsWith(BASE) && calls === 1, { url: ps.url(), calls });
  await shot(ps, "card-step-up-1440");
  await dialog.getByRole("button", { name: "Sign in again" }).click();
  await ps.waitForURL(/connect\.fake-rail\.example/, { timeout: 30_000 });
  ok("FO-7s2 S4 pass: after signing in again the Connect is sent once more and the browser opens Stripe's hosted set-up page", calls === 2 && /connect\.fake-rail\.example\/setup\//.test(ps.url()), { calls, url: ps.url() });
  // One session at a time: the sign-in again ended the Owner's earlier session, so later tabs use the new one.
  await ps.goBack(); TOWNER = await ps.evaluate(() => JSON.parse(sessionStorage.getItem("xr-staff-session") ?? "{}").token as string);
  answer = "https://evil.example/steal"; calls = 1;
  await open(ps); await ps.locator("[data-card-step]").click(); await ps.locator("[data-card-refused]").waitFor({ timeout: 20_000 });
  ok("FO-7s2 S4 fail: an onboarding answer naming another site is not followed; the words say nothing was changed", ps.url().startsWith(BASE) && /could not be opened/.test(await ps.locator("[data-card-refused]").innerText()), ps.url());
  ok("FO-7s2 S4 (pure): only Stripe's set-up host (or the fake rail's) on https and the default port is followed (break m7)", safeStripeUrl("https://connect.stripe.com/setup/e/acct_1/x") && !safeStripeUrl("http://connect.stripe.com/x") && !safeStripeUrl("https://connect.stripe.com:8443/x") && !safeStripeUrl("https://evil.stripe.com/x") && !safeStripeUrl("https://u@connect.stripe.com/x") && !safeStripeUrl("https://stripe.com.evil.example/x") && !safeStripeUrl("javascript:alert(1)"));

  // ---------------------------------------------------------------------------------------------- S4 M1: Cancel drops it
  // QA930-FOCUS-REST (review round 1, Important): a plain Cancel, and a plain Escape, on "Confirm it's you" put focus back on
  // Connect, never on the page (review m2, break m5; WCAG 2.4.3). Nothing is sent either way.
  for (const how of ["Cancel", "Escape"] as const) {
    calls = 0;
    await open(ps); await ps.locator("[data-card-step]").focus(); await ps.keyboard.press("Enter"); await dialog.waitFor({ timeout: 20_000 });
    if (how === "Cancel") await dialog.getByRole("button", { name: "Cancel" }).click(); else await ps.keyboard.press("Escape");
    const back = await focusedOn(ps, "[data-card-step]", 5_000);
    ok(`FO-7s2 K pass: ${how} on "Confirm it's you" puts focus back on Connect, never on the page (QA930-FOCUS-REST)`, back && calls === 1, { calls, focus: await focusNow(ps) });
  }
  // Break M1: "Sign in again" slowed by 2.5 s, Cancel pressed meanwhile: when the sign-in lands, no Connect is sent.
  calls = 0; answer = "https://connect.fake-rail.example/setup/acct_fo7s2sample/2";
  // Round 2: both of the dialog's calls are slowed (its /platform/me read comes before it keeps the change), so Cancel lands
  // before the change is kept as well as after.
  await open(ps); await ps.locator("[data-card-step]").click(); await dialog.waitFor({ timeout: 20_000 });
  for (const path of ["**/api/platform/me", "**/api/platform/session/local"]) await ps.route(path, async (r) => { await new Promise((ok2) => setTimeout(ok2, 2500)); await r.continue(); });
  await dialog.getByRole("button", { name: "Sign in again" }).click(); await ps.waitForTimeout(300);
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await ps.waitForTimeout(9000);   // both slowed calls (2.5 s each), the remount and any resend have landed
  ok("FO-7s2 S4 M1 fail: Cancel during the dialog's slow first read sends no Connect afterwards; the browser stays here", calls === 1 && ps.url().startsWith(BASE), { calls, url: ps.url() });
  if (!ps.url().startsWith(BASE)) await open(ps);
  await ps.locator("[data-card-words]").waitFor({ timeout: 30_000 });
  await ps.unroute("**/api/platform/me"); await ps.unroute("**/api/platform/session/local");
  // QA930-FOCUS-REST: waits until the slowed sign-in is stored and focus is on the button, never a fixed sleep.
  const landed = await newSignIn(ps, TOWNER), settled = landed && await focusedOn(ps, "[data-card-step]");   // review Nit 3: which wait failed
  TOWNER = await ps.evaluate(() => JSON.parse(sessionStorage.getItem("xr-staff-session") ?? "{}").token as string);
  ok("FO-7s2 K pass: after a Cancel while the sign-in was slow, focus is back on the button once the page settles (break round 2 m8)", settled, { landed, focus: await focusNow(ps) });
  // Break round 2 M1(a): Back from Getting paid while the slow sign-in runs (no Cancel): nothing is sent from the page left.
  calls = 0;
  await ps.goto(`${BASE}/money/invoices`);   // QA930-FOCUS-REST: the click below waits for the menu itself (no silent catch)
  await ps.locator('nav[aria-label="Money"] [data-money-menu="Getting paid"]').click(); await ps.locator("[data-card-step]").waitFor({ timeout: 30_000 });
  await ps.locator("[data-card-step]").click(); await dialog.waitFor({ timeout: 20_000 });
  for (const path of ["**/api/platform/session/local"]) await ps.route(path, async (r) => { await new Promise((ok2) => setTimeout(ok2, 2500)); await r.continue(); });
  await dialog.getByRole("button", { name: "Sign in again" }).click(); await ps.waitForTimeout(300);
  await ps.goBack(); await ps.waitForTimeout(9000);
  ok("FO-7s2 S4 M1 fail: browser Back during a slow sign-in again (the change already kept) sends no Connect from the page left; the browser stays here", calls === 1 && ps.url().startsWith(`${BASE}/money/invoices`), { calls, url: ps.url() });
  await ps.unroute("**/api/platform/session/local");
  // QA930-FOCUS-REST: waits until the slowed sign-in is stored (never a fixed sleep); a timeout is its own failed line.
  ok("FO-7s2 S4 M1 pass: the slow sign-in again still lands after Back (the new session is stored)", await newSignIn(ps, TOWNER));
  TOWNER = await ps.evaluate(() => JSON.parse(sessionStorage.getItem("xr-staff-session") ?? "{}").token as string);

  // ---------------------------------------------------------------------------------------------- S5: back from Stripe
  setState("PENDING", false);
  const pb = await tab(TOWNER); await open(pb, "?account=refresh");
  ok("FO-7s2 S5 pass: ?account=refresh (Pending) says the set-up link expired and offers the step again", /set-up link has expired/.test(await pb.locator("[data-card-back]").innerText()) && (await pb.locator("[data-card-step]").innerText()) === "Continue set-up");
  ok("FO-7s2 S5 pass: the word is read once: the address drops ?account=, so a reload does not bring it back (break m1, review m3)", !new URL(pb.url()).searchParams.has("account"), pb.url());
  // FO-7c part 5: back from Stripe the page asks Stripe once (POST …/check); here Stripe still says Pending (stubbed).
  let checks = 0;
  await pb.route("**/api/front-office/money/payment-account/check", (r) => { checks++; return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ status: "PENDING", chargesEnabled: false, payoutsEnabled: false, alert: null }) }); });
  await open(pb, "?account=return");
  await pb.unroute("**/api/front-office/money/payment-account/check");
  ok("FO-7c part 5 pass: back from Stripe the page reads the account from Stripe once (one check, not one per render)", checks === 1, checks);
  ok("FO-7s2 S5 pass: ?account=return (Pending, Stripe still checking) says Stripe now checks the details and to use Check again later", /Back from Stripe\. Stripe now checks your details/.test(await pb.locator("[data-card-back]").innerText()));
  setState("ACTIVE", true);
  await open(pb, "?account=refresh"); const r1 = await pb.locator("[data-card-back]").count();
  await open(pb, "?account=return"); const r2 = await pb.locator("[data-card-back]").count();
  ok("FO-7s2 S5 fail: Active: neither line shows (no \"button below\" without a button, no stale \"checking\")", r1 === 0 && r2 === 0, { r1, r2 });
  await open(pb, "?account=anything");
  ok("FO-7s2 S5 fail: any other value shows no Stripe line", (await pb.locator("[data-card-back]").count()) === 0);

  // --------------------------------------------------------- S7 (FO-7c part 5): the account read on return, and Check again
  // On this copy (local) the fake rail reads any account as charges enabled, so the real check moves PENDING → ACTIVE.
  setState("PENDING", false);
  const pc = await tab(TOWNER); await open(pc, "?account=return");
  const returnActive = await shows(pc.getByText("Clients can pay invoices by card. Money goes to your own Stripe account.", { exact: true }), 20_000);
  await shot(pc, "card-return-checked-1440");
  ok("FO-7c part 5 pass: back from Stripe (seeded Pending), the page's own check reads the account from the rail and shows Active in words, with no stale \"checking\" line and no Check again",
    returnActive && (await pc.locator("[data-card-words]").innerText()) === "Clients can pay invoices by card. Money goes to your own Stripe account." && (await pc.locator("[data-card-back]").count()) === 0 && (await pc.locator("[data-card-check]").count()) === 0
    && sql(`select status::text from money_payment_account where firm_id = '${A}'`) === "ACTIVE");
  setState("PENDING", false);
  await open(pc);
  const offered = await pc.locator("[data-card-check]").count(), noReturnCheck = sql(`select status::text from money_payment_account where firm_id = '${A}'`);
  await pc.locator("[data-card-check]").click();
  const checkedActive = await shows(pc.getByText("Clients can pay invoices by card. Money goes to your own Stripe account.", { exact: true }), 20_000);
  ok("FO-7c part 5 pass: Pending offers Check again (opening the page alone reads nothing from Stripe); pressing it reads the account and shows Active",
    checkedActive && offered === 1 && noReturnCheck === "PENDING" && (await pc.locator("[data-card-words]").innerText()) === "Clients can pay invoices by card. Money goes to your own Stripe account." && sql(`select status::text from money_payment_account where firm_id = '${A}'`) === "ACTIVE", { offered, noReturnCheck });
  const focused = await focusedOn(pc, "[data-card-words]"), announced = await pc.locator("[data-card-checked]").innerText();
  ok("FO-7c part 5 pass (review N1, breaker Minor 3): after Check again, focus is on the status words (the button left with Pending) and a status line says it was checked",
    focused && announced === "Checked with Stripe just now. Clients can pay invoices by card. Money goes to your own Stripe account.", { focused, announced, focus: await focusNow(pc) });
  setState("PENDING", false); await open(pc);
  await pc.route("**/api/front-office/money/payment-account/check", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ status: "PENDING", chargesEnabled: false, payoutsEnabled: false, alert: null }) }));
  await pc.locator("[data-card-check]").click(); const stillChecked = await shows(pc.locator("[data-card-checked]", { hasText: "Checked" }), 10_000);
  ok("FO-7c part 5 pass (breaker Minor 2): Stripe still Pending → Check again still says it checked (\"Checked with Stripe just now. Stripe is checking your details.\") and stays offered",
    stillChecked && (await pc.locator("[data-card-checked]").innerText()) === "Checked with Stripe just now. Stripe is checking your details." && (await pc.locator("[data-card-check]").count()) === 1);
  await pc.unroute("**/api/front-office/money/payment-account/check");
  setState("PENDING", false);
  await pc.route("**/api/front-office/money/payment-account/check", (r) => r.fulfill({ status: 502, contentType: "application/problem+json", body: JSON.stringify({ status: 502, code: "PAYMENT_ACCOUNT_NOT_READABLE", title: "Not read", detail: "upstream acct_x" }) }));
  await open(pc, "?account=return");
  const failShown = await shows(pc.locator("[data-card-check-error]"), 10_000);
  const failText = await pc.locator("[data-card-payments]").innerText();
  ok("FO-7c part 5 fail: a check Stripe cannot answer (the account cannot be read) shows the page's read-failed words, keeps the stored status (Pending) and Check again, never the server's text",
    failShown && (await pc.locator("[data-card-check-error]").innerText()) === READ_FAILED && (await pc.locator("[data-card-words]").innerText()) === "Stripe is checking your details." && (await pc.locator("[data-card-check]").count()) === 1 && !/acct_|Not read/.test(failText)
    && (await pc.locator("[data-card-back]").count()) === 0 && (await pc.locator("[data-card-checked]").innerText()) === "", failText);   // breaker Nit 1: no "Stripe now checks" beside it
  await pc.unroute("**/api/front-office/money/payment-account/check");
  setState("PENDING", false);
  await pc.route("**/api/front-office/money/payment-account/check", (r) => r.fulfill({ status: 503, contentType: "application/problem+json", body: JSON.stringify({ status: 503, code: "PAYMENT_ACCOUNT_NOT_SET_UP", title: "Card payments are not set up here", detail: "x" }) }));
  await open(pc); await pc.locator("[data-card-check]").click(); const notSetUp = await shows(pc.locator("[data-card-check-error]"), 10_000);
  ok("FO-7c part 5 fail (breaker Nit 2): a server with no Stripe settings says so on Check again, not \"try again in a minute\"", notSetUp && (await pc.locator("[data-card-check-error]").innerText()) === "Card payments are not set up on this server yet. Nothing was changed.");
  await pc.unroute("**/api/front-office/money/payment-account/check");
  setState("NOT_CONNECTED", false); await open(pc);
  ok("FO-7c part 5 fail: with no account, no Check again (Connect with Stripe only)", (await pc.locator("[data-card-check]").count()) === 0 && (await pc.locator("[data-card-step]").innerText()) === "Connect with Stripe");

  // ---------------------------------------------------------------------------------------------- S6: read failed, one alert
  const pe = await tab(TOWNER);
  await pe.route("**/api/front-office/money/payment-account", (r) => r.fulfill({ status: 500, contentType: "application/problem+json", body: JSON.stringify({ status: 500, title: "Internal Server Error", detail: "PrismaClientKnownRequestError at money_payment_account" }) }));
  await open(pe);
  const etext = await pe.locator("[data-card-payments]").innerText();
  ok("FO-7s2 S6 pass: a failed read shows fixed words and Try again (review m4)", (await pe.locator("[data-card-error]").innerText()) === READ_FAILED && (await pe.locator("[data-card-retry]").count()) === 1);
  ok("FO-7s2 S6 fail: never the server's raw text (break m3)", !/Internal Server Error|Prisma/.test(etext), etext);
  await pe.unroute("**/api/front-office/money/payment-account");
  await pe.route("**/api/front-office/money/payment-account", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ status: "SOMETHING_NEW", chargesEnabled: false, payoutsEnabled: false, alert: null }) }));
  await open(pe);
  ok("FO-7s2 S6 fail: a state the page does not know is the same fixed words, never a code (break m4)", (await pe.locator("[data-card-error]").innerText()) === READ_FAILED && !/SOMETHING_NEW/.test(await pe.locator("main").innerText()));
  await pe.unroute("**/api/front-office/money/payment-account");
  await pe.route("**/api/front-office/money/payment-account", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ status: "PENDING", chargesEnabled: false, payoutsEnabled: false, alert: { code: "PAYMENT_ACCOUNT_DISCONNECTED", words: "Payment account disconnected — Reconnect" } }) }));
  await open(pe);
  ok("FO-7s2 S6 pass: Pending after a break: one alert saying both, with the one step Continue set-up (break m2)", (await pe.locator('[role="alert"]').count()) === 1 && /^Payment account disconnected\. Stripe is checking/.test(await pe.locator("[data-card-words]").innerText()) && JSON.stringify(await pe.locator("[data-card-step]").allInnerTexts()) === JSON.stringify(["Continue set-up"]));
  await shot(pe, "card-pending-after-break-1440");

  // ---------------------------------------------------------------------------------------------- K: widths, axe
  setState("DISCONNECTED", false);
  const axeAll: string[] = [];
  for (const w of [375, 1024, 1440]) {
    const pw = await tab(TOWNER, w); await open(pw);
    const side = await sideways(pw); axeAll.push(...(await serious(pw)).map((x) => `${w}: ${x}`)); await shot(pw, `card-disconnected-${w}`);
    ok(`FO-7s2 K pass: at ${w} px Getting paid has no sideways scroll`, !side);
  }
  ok("FO-7s2 K pass: axe-core finds 0 serious or critical (WCAG 2.2 A/AA) at 375, 1024 and 1440 px", axeAll.length === 0, axeAll);
  await pb.evaluate(() => { const i = document.createElement("input"); document.querySelector("main")?.appendChild(i); });
  ok("FO-7s2 K fail: the same axe run finds an unlabelled field we add", (await serious(pb)).some((x) => x.startsWith("label")));
  ok("FO-7s2: no page error in any tab", errs.length === 0, errs);
} catch (e) { failed++; ok(`FO-7s2: the walk stopped: ${(e as Error).message.split("\n")[0]}`, false, process.env.DEBUG ? await Promise.all(browser.contexts().flatMap((c) => c.pages()).map((p, i) => p.screenshot({ path: `${process.env.DEBUG}/fail-${i}.png`, fullPage: true }).then(() => i).catch(() => -1))) : undefined); }
finally { await browser.close(); }
process.exit(summary() || failed ? 1 : 0);
