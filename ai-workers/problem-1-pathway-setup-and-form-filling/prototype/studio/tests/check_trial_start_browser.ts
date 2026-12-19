// TRIAL-START (R1.19, QA-1545; brief product/night/briefs/2026-12-19-18.md): a self-serve firm finishes starting its free
// trial by its own clicks, no card, in a real browser on an isolated copy with no Stripe key (the billing stand-in plays
// Stripe's page and its webhook through the real handler; US$0, no network: Google's page is caught before it loads).
//   T1 sign up by clicks (Sign up → the inbox's link → Confirm → Sign in): the firm is PROVISIONING; its booking page is
//      closed; Connect your email (firm mailbox) says "Your firm's free trial has not started yet. The Owner can finish it
//      in Settings, Billing." and nobody is sent to Google.
//   T2 a Case Officer of that firm: no "Finish starting your free trial" on Home, and POST billing/start-trial → 403.
//   T3 the Owner: Home's "Get your firm ready" has the trial line first, it opens Settings, Billing; the card says
//      "Finish starting your free trial" and "No card needed." with one button; axe at 1440 and 390, no sideways scroll.
//   T4 the button → the stand-in step → finish → back at /sign-up/trial-started → Billing waits for the webhook, then
//      "Your free trial has started."; the firm is TRIAL (moved by the webhook, webhook.ts refresh); the card and Home's
//      line are gone; a second press of the door is refused.
//   T5 the booking page opens, and Connect your email reaches the provider's consent page (the local fake's; Google's caught).
//   T6 /sign-up/trial (Stripe's cancel address) is a real page: it opens Settings, Billing.
// On main T1's mailbox words and T3's card are missing, so the check fails there. Wording Sample.
// One line, the form run-suites.sh reads (it ran on no copy while split over two lines; port 4597 is also ir3's and pl3's):
//   zsh studio/tools/isolated.sh screens_trial 4599 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_trial_start_browser.ts 4599 xr_studio_screens_trial
import "reflect-metadata";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium, type Browser, type BrowserContext, type Page } from "playwright";
import { client, recorder } from "./runtime/api.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
import { WORDS } from "../web/src/modules/platform/saas/billing-contract.ts";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");
// The brief's own words (2026-12-19-18), typed here so the check also runs, and fails, against main's code.
const FIRM_NOT_STARTED_WORDS = "Your firm's free trial has not started yet. The Owner can finish it in Settings, Billing.";
const BRIEF = { title: "Finish starting your free trial", noCard: "No card needed.", started: "Your free trial has started." } as const;
const PORT = Number(process.argv[2] ?? 4599), DBNAME = process.argv[3] ?? "xr_studio_screens_trial";
const BASE = `http://localhost:${PORT}`, STUDIO = join(import.meta.dirname, "..");
const SHOTS = join(STUDIO, "..", "..", "product", "screens", "TRIAL-START", "screenshots"); mkdirSync(SHOTS, { recursive: true });
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const PASS_WORDS = "Correct-horse-trial-9!";   // Sample sign-up password
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => (rawSql(q) ?? "").split("\n").filter((l) => l.trim() && !/^(SET|INSERT|UPDATE)\b/.test(l))[0]?.trim() ?? "";
const run = Date.now().toString(36);
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));   // Flaky-reason: a pause between tries of bounded polls that stop as soon as their condition holds (the verification mail and the mailbox hand-off are written after the answer), and a settle after a viewport change or a page load before a layout read; never a retry of a failed step
const inbox = async (address: string) => ((await (await fetch(`${BASE}/api/demo/platform-inbox?address=${encodeURIComponent(address)}`)).json()) as { messages?: { subject: string; body: string }[] }).messages ?? [];
async function verifyLink(address: string) {
  for (let i = 0; i < 75; i++) {
    const m = (await inbox(address)).find((x) => x.subject === "Your ExpatReady verification code");
    const l = m?.body.match(/\/sign-up\/verify#token=[A-Za-z0-9_-]{43}&code=\d{6}/)?.[0];
    if (l) return l;
    await wait(200);
  }
  throw new Error(`STOP  no verification email for ${address}`);
}
/** A local copy's mailbox provider is the fake's consent page on this server (no Google call); a copy wired to Google sends
 *  the person to accounts.google.com, caught below. Either is "the provider's page". */
const FAKE_CONSENT = "/api/public/fake-mailbox/consent";
const browser: Browser = await chromium.launch(launchLib.chromiumOptions({ headless: !process.env.HEADED }));
const errors: string[] = [], google: string[] = [];
async function newContext(width = 1440): Promise<BrowserContext> {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: "light", reducedMotion: "reduce" });
  // The provider's page is never loaded: the address is recorded and the request stopped (no network, US$0).
  await ctx.route(/^https:\/\/accounts\.google\.com\//, (r) => { google.push(r.request().url()); return r.abort(); });
  return ctx;
}
async function pageOf(ctx: BrowserContext): Promise<Page> {
  const p = await ctx.newPage(); p.on("pageerror", (e) => errors.push(String(e)));
  // Also seen as a request, in case a launch flag stops it before the route above runs.
  p.on("request", (r) => { if (/^https:\/\/accounts\.google\.com\//.test(r.url()) && !google.includes(r.url())) google.push(r.url()); });
  return p;
}
const axe = async (name: string, p: Page) => { const r = await new AxeBuilder({ page: p }).withTags(TAGS).analyze();
  const bad = r.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  ok(`TRIAL-START T3: ${name}: axe finds no serious or critical WCAG A/AA violation`, bad.length === 0, bad.map((v) => `${v.id}: ${v.nodes[0]?.target?.join(" ")}`).join(" | ") || undefined); };
const noSideways = async (name: string, p: Page) => ok(`TRIAL-START T3: ${name}: no sideways page scroll`, await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
const shot = (p: Page, name: string) => p.screenshot({ path: join(SHOTS, `${name}.png`), fullPage: true });
/** Accepts pending terms if the page asks (a person added after sign-up has the privacy notice to accept). */
async function pastTerms(p: Page) { if (await p.locator("[data-terms-accept]").count()) { await p.locator("[data-terms-accept]").click(); await p.locator("[data-terms-accept]").waitFor({ state: "detached", timeout: 20_000 }); } }
/** The public booking page: open (its heading names the firm) or closed (the frame's not-available state). */
async function booking(p: Page, firmKey: string): Promise<"open" | "closed"> {
  await p.goto(`${BASE}/book/${firmKey}`);
  await p.locator("h1").first().waitFor({ timeout: 20_000 }); await wait(300);
  return (await p.locator("h1").first().innerText()).startsWith("Book a meeting with") ? "open" : "closed";
}
async function connectFirmMailbox(p: Page): Promise<string | null> {
  await p.goto(`${BASE}/platform/connections`);
  await p.locator("[data-mailbox-connect]").click();
  const before = google.length;
  await p.locator("[data-mailbox-provider]").click();
  for (let i = 0; i < 50; i++) { if (google.length > before || p.url().includes(FAKE_CONSENT)) return null; if (await p.locator("[data-mailbox-problem]").count()) return p.locator("[data-mailbox-problem]").innerText(); await wait(200); }
  return `(nothing happened; the page is at ${p.url()})`;
}

try {
  // ------------------------------------------------------------------------------------------- T1: sign up by clicks
  const ctx = await newContext(), p = await pageOf(ctx);
  const email = `owner.trial.${run}@example.com`;
  await p.goto(`${BASE}/sign-up`); await p.locator("[data-signup-agree]").waitFor({ timeout: 20_000 });
  await p.getByLabel("Work email").fill(email); await p.getByLabel("Password").fill(PASS_WORDS); await p.getByLabel("Firm name").fill(`Sample Trial Firm ${run}`);
  await p.locator("[data-signup-agree]").check(); await p.locator("[data-signup-submit]").click();
  await p.locator("[data-signup-check]").waitFor({ timeout: 20_000 });
  await p.goto(`${BASE}${await verifyLink(email)}`); await p.locator("[data-signup-confirm]").click();
  await p.locator('[data-signup-verify="done"]').waitFor({ timeout: 20_000 });
  const firmKey = (await p.locator("[data-signup-firm-key]").innerText()).trim();
  await p.locator("[data-signup-sign-in]").click(); await p.locator("[data-sign-in-card]").waitFor({ timeout: 20_000 });
  await p.getByLabel("Firm key").fill(firmKey); await p.getByLabel("Work email").fill(email); await p.getByRole("button", { name: "Sign in", exact: true }).click();
  await p.locator("[data-account], [data-terms-page]").first().waitFor({ timeout: 20_000 }); await pastTerms(p);
  const firmId = sql(`select id from platform_firm where key = '${firmKey}'`), status = () => sql(`select status from platform_firm where id = '${firmId}'`);
  ok("TRIAL-START T1: sign-up by clicks leaves the firm PROVISIONING with a TRIAL subscription and no Stripe subscription (QA-1545)",
    status() === "PROVISIONING" && sql(`select status || '/' || (stripe_subscription_id is null) from platform_subscription where firm_id = '${firmId}'`) === "TRIAL/true", status());
  const viewer = await pageOf(await newContext());
  ok("TRIAL-START T1: the firm's booking page is closed while the trial has not started", await booking(viewer, firmKey) === "closed");
  const refusedWords = await connectFirmMailbox(p);
  ok("TRIAL-START T1: Connect your email says the trial has not started and who can finish it, before anyone is sent to Google",
    refusedWords === FIRM_NOT_STARTED_WORDS && google.length === 0, { refusedWords, google });
  ok("TRIAL-START T1 fail: the refusal never says the person's role cannot connect", !/role|Only an Owner/i.test(refusedWords ?? ""), refusedWords);

  // -------------------------------------------------------------------------------------- T2: a Case Officer of that firm
  const actor = `trial-co-${run}`;
  const coId = sql(`insert into platform_staff (id, firm_id, email, display_name, actor_id, status, updated_at) values (gen_random_uuid(), '${firmId}', 'co.${run}@trial.example.com', 'Sample Case Officer', '${actor}', 'ACTIVE', now()) returning id`);
  rawSql(`insert into platform_role_grant (id, firm_id, staff_id, role, granted_by) values (gen_random_uuid(), '${firmId}', '${coId}', 'CASE_OFFICER', 'seed:trial-start')`);
  const coToken = ((await (await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey, actorId: actor, secondStep: true }) })).json()) as { token?: string }).token;
  if (!coToken) throw new Error("STOP  local sign-in refused for the Case Officer (start the copy with PLATFORM_IDENTITY=local)");
  const coCtx = await newContext();
  await coCtx.addInitScript((tk) => { if (!sessionStorage.getItem("xr-staff-session")) sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: tk, expiresAt: Date.now() + 3_600_000 })); }, coToken);
  const co = await pageOf(coCtx);
  await co.goto(`${BASE}/home`); await co.waitForLoadState("networkidle"); await pastTerms(co); await co.goto(`${BASE}/home`); await co.waitForLoadState("networkidle");
  const coDoor = await fetch(`${BASE}/api/platform/billing/start-trial`, { method: "POST", headers: { authorization: `Bearer ${coToken}` } });
  ok("TRIAL-START T2: a Case Officer sees no trial line on Home and the door refuses them (403)", await co.locator('[data-firm-ready-item="trial"]').count() === 0 && coDoor.status === 403, coDoor.status);
  await co.goto(`${BASE}/settings/billing`); await co.waitForLoadState("networkidle"); await wait(500);
  ok("TRIAL-START T2: a Case Officer sees no Finish starting your free trial button on Billing", await co.locator("[data-trial-start-button]").count() === 0);

  // ------------------------------------------------------------------------------- T3: Home's line and Billing's card
  await p.goto(`${BASE}/home`); await p.locator("[data-firm-ready]").waitFor({ timeout: 20_000 });
  const first = await p.locator("[data-firm-ready-item]").first().getAttribute("data-firm-ready-item");
  ok("TRIAL-START T3: Home's Get your firm ready starts with Finish starting your free trial, for the Owner", first === "trial" && (await p.locator('[data-firm-ready-item="trial"] a').innerText()) === BRIEF.title, first);
  await shot(p, "t3-home-trial-line-1440");
  await p.locator('[data-firm-ready-item="trial"] a').click();
  await p.locator("[data-trial-start]").waitFor({ timeout: 20_000 });
  const card = await p.locator("[data-trial-start]").innerText();
  ok("TRIAL-START T3: the line opens Settings, Billing; the card says Finish starting your free trial and No card needed., with one button",
    p.url().endsWith("/settings/billing") && card.includes(BRIEF.title) && card.includes(BRIEF.noCard) && await p.locator("[data-trial-start] button").count() === 1, { url: p.url(), card });
  ok("TRIAL-START T3 fail: before the trial has started no page says days are running or asks for a card (no trial banner, no plan-card trial line)",
    await p.locator("[data-trial-banner]").count() === 0 && await p.locator("[data-trial-line]").count() === 0);
  await axe("Billing with the trial card (1440)", p); await noSideways("Billing (1440)", p); await shot(p, "t3-billing-trial-card-1440");
  await p.setViewportSize({ width: 390, height: 900 }); await wait(300);
  await axe("Billing with the trial card (390)", p); await noSideways("Billing (390)", p); await shot(p, "t3-billing-trial-card-390");
  await p.setViewportSize({ width: 1440, height: 900 }); await wait(300);

  // ------------------------------------------------------------------- T4: finish by clicks; the webhook moves the firm
  await p.locator("[data-trial-start-button]").click();
  await p.locator("[data-trial-stand-in]").waitFor({ timeout: 20_000 });
  ok("TRIAL-START T4: on a server with no Stripe key the button opens the stand-in step, which says nothing is charged", (await p.locator("[data-trial-stand-in]").innerText()).includes(WORDS.trialStandIn));
  ok("TRIAL-START T4 fail: pressing the button sets no status (the firm is still PROVISIONING before the webhook)", status() === "PROVISIONING", status());
  await p.locator("[data-trial-stand-in-finish]").click();
  await p.locator("[data-trial-started], [data-trial-checking]").first().waitFor({ timeout: 20_000 });
  await p.locator("[data-trial-started]").waitFor({ timeout: 30_000 });
  ok("TRIAL-START T4: back from the stand-in, Billing says Your free trial has started.; the card is gone; the return marker leaves the address",
    (await p.locator("[data-trial-started]").innerText()) === BRIEF.started && await p.locator("[data-trial-start]").count() === 0 && !p.url().includes("trial="), p.url());
  ok("TRIAL-START T4: the firm is TRIAL, moved by Stripe's (stand-in) checkout.session.completed through the webhook, with the event stored once",
    status() === "TRIAL" && sql(`select count(*) from webhook_receipt where outcome is not null and event_id like 'evt_standin%'`) !== "0", status());
  await shot(p, "t4-trial-started-1440");
  const ownerToken = await p.evaluate(() => JSON.parse(sessionStorage.getItem("xr-staff-session") ?? "{}").token as string | undefined);
  const again = ownerToken ? await fetch(`${BASE}/api/platform/billing/start-trial`, { method: "POST", headers: { authorization: `Bearer ${ownerToken}` } }) : null;
  ok("TRIAL-START T4 fail: the door then refuses (409, the trial has already started)", again?.status === 409, again?.status);
  await p.goto(`${BASE}/home`); await p.waitForLoadState("networkidle"); await wait(500);
  await p.locator("[data-trial-banner]").waitFor({ timeout: 20_000 }).catch(() => undefined);
  ok("TRIAL-START T4: Home's trial line is gone once the trial has started, and the trial banner with its days left shows",
    await p.locator('[data-firm-ready-item="trial"]').count() === 0 && await p.locator("[data-trial-banner]").count() === 1);

  // ----------------------------------------------------------------------- T5: the booking page and the mailbox open
  ok("TRIAL-START T5: the firm's booking page opens", await booking(viewer, firmKey) === "open");
  const after = await connectFirmMailbox(p);
  ok("TRIAL-START T5: Connect your email now reaches the provider's consent page (the local fake provider's, or accounts.google.com caught before it loads)", after === null && (p.url().includes(FAKE_CONSENT) || google.length === 1), { after, url: p.url(), google });

  // -------------------------------------------------------------------------- T6: Stripe's cancel address is a page
  await p.goto(`${BASE}/sign-up/trial`); await p.waitForURL(/\/settings\/billing$/, { timeout: 20_000 });
  ok("TRIAL-START T6: /sign-up/trial (Stripe's cancel address) opens Settings, Billing", p.url().endsWith("/settings/billing"));
  ok("TRIAL-START: no page error on any page", errors.length === 0, errors);
} catch (e) {
  ok("TRIAL-START the check ran to the end", false, e instanceof Error ? e.stack : String(e));
} finally {
  await browser.close();
}
process.exit(summary() ? 1 : 0);
