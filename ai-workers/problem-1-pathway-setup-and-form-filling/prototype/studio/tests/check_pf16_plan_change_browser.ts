// R1.91-2 (concept PF-5s concept-change-plan r2, approved by the Lead 3 Dec; BR-1..BR-9): the Change plan panel on Plan
// and billing, by screens, a pass and a fail each. Harness (challenge B1, Lead Q2): an isolated copy serves the built web
// app, the sign-in, the permission guard, our billing record and the public plans; the Owner's plan-change routes
// (/api/platform/billing/change-plan…) are answered in this process by PF-16's own PlanChanges over the copy's database
// with a fake Stripe (fakePlanChange, Sample prices), since a copy with no Stripe key cannot change plan. An Admin's calls
// go to the copy itself (its 403). The billing read is the copy's, with Stripe's card and cancel flags filled in from the
// fake (the copy has no Stripe). Sample plans Solo, Team, Firm; Sample prices. No model call, no Stripe call, US$0.
//   zsh studio/tools/isolated.sh screens_pf16pc 4437 start PLATFORM_IDENTITY=local && tsx studio/tests/check_pf16_plan_change_browser.ts 4437 xr_studio_screens_pf16pc
import "reflect-metadata";
import { HttpException } from "@nestjs/common";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium, type Browser, type Page, type Route } from "playwright";
import { fakeBilling } from "../ports/billing.ts";
import { fakeCaseCount } from "../ports/case-count.ts";
import { whatHappens } from "../web/src/modules/platform/saas/plan-change-contract.ts";
import { systemClock } from "../ports/clock.ts";
import { fakePlanChange } from "../ports/plan-change.ts";
import { auditEvent } from "../api/src/platform/audit/audit-event.ts";
import { PlanBookings } from "../api/src/platform/entitlements/plan-booking.ts";
import { PlanChanges } from "../api/src/platform/billing/plan-change/service.ts";
import { withFirm } from "../api/src/platform/firm-scope.ts";
import { seedSampleFirms } from "../api/src/platform/seed-sample-firms.ts";
import { client, recorder } from "./runtime/api.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");
const PORT = Number(process.argv[2] ?? 4437), DBNAME = process.argv[3] ?? "xr_studio_screens_pf16pc";
const BASE = `http://localhost:${PORT}`, STUDIO = join(import.meta.dirname, "..");
const SHOTS = join(STUDIO, "..", "..", "product", "screens", "PF-5s", "screenshots-change-plan"); mkdirSync(SHOTS, { recursive: true });
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => rawSql(q).split("\n")[0].trim();
const run = Date.now().toString(36), DAY = 86_400_000;
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });
await seedSampleFirms(db);

// ------------------------------------------------------------------ the Sample plans' prices and the in-process routes
const PRICES = [
  { id: "price_soloMonth", unitAmount: 5_000, interval: "month" as const, currency: "cad" }, { id: "price_soloYear", unitAmount: 50_000, interval: "year" as const, currency: "cad" },
  { id: "price_teamMonth", unitAmount: 10_000, interval: "month" as const, currency: "cad" }, { id: "price_teamYear", unitAmount: 100_000, interval: "year" as const, currency: "cad" },
  { id: "price_firmMonth", unitAmount: 20_000, interval: "month" as const, currency: "cad" },
];
sql(`update platform_plan set monthly_price_cents = 5000, yearly_price_cents = 50000, stripe_monthly_price_id = 'price_soloMonth', stripe_yearly_price_id = 'price_soloYear', currency = 'cad' where code = 'solo' returning id`);
sql(`update platform_plan set monthly_price_cents = 10000, yearly_price_cents = 100000, stripe_monthly_price_id = 'price_teamMonth', stripe_yearly_price_id = 'price_teamYear', currency = 'cad' where code = 'team' returning id`);
sql(`update platform_plan set monthly_price_cents = 20000, yearly_price_cents = null, stripe_monthly_price_id = 'price_firmMonth', stripe_yearly_price_id = null, currency = 'cad' where code = 'firm' returning id`);   // Firm has no yearly price: "Not offered" (BR-2)
// PRICING-APPLY (P-1044): the Team plan is the "Up to 4 users" band now; this suite's Solo-fits case (BR-5) was written
// for its old 5 seats, so on this suite's own database the plan is lent its fifth seat back. The plans' names are the
// bands' now ("Up to 10 users"): BR-6 reads the Firm plan's name from the table rather than typing it.
sql(`update platform_plan set seats_limit = 5 where code = 'team' and seats_limit < 5 returning id`);
const FIRM_NAME = sql(`select name from platform_plan where code = 'firm'`);
const TEAM_NAME = sql(`select name from platform_plan where code = 'team'`);
const esc = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const A = sql(`select id from platform_firm where key = 'sample-firm'`);
const SUB = sql(`select id from platform_subscription where firm_id = '${A}' and status <> 'ENDED' order by created_at desc limit 1`);
const staff = (role: string) => {
  const email = `pf16pc-${role.toLowerCase()}-${run}@sample-firm.example.com`;
  const id = sql(`insert into platform_staff (id, firm_id, email, display_name, actor_id, updated_at) values (gen_random_uuid(), '${A}', '${email}', 'Sample ${role.toLowerCase()} ${run}', 'pf16pc-${role.toLowerCase()}-${run}', now()) returning id`);
  sql(`insert into platform_role_grant (id, firm_id, staff_id, role, granted_by) values (gen_random_uuid(), '${A}', '${id}', '${role}', 'seed:R1.91-2-test') returning id`);
  return { id, email };
};
const OWNER = { id: sql(`select s.id from platform_staff s join platform_role_grant g on g.staff_id = s.id and g.role = 'OWNER' and g.ended_at is null where s.firm_id = '${A}' limit 1`), email: "" };
OWNER.email = sql(`select email from platform_staff where id = '${OWNER.id}'`);
const AD = staff("ADMIN");

const stripe = fakePlanChange({ prices: PRICES, failOn: (c) => (c === "changeNow" && decline ? "decline" : null) });
let decline = false;
const bookings = new PlanBookings({ db, now: () => Date.now(), files: { usedBytes: async () => 0 }, cases: () => fakeCaseCount() });
const changes = new PlanChanges({ db, billing: fakeBilling({ prices: PRICES.map((p) => ({ ...p, active: true })) }), plans: stripe, bookings, audit: auditEvent, clock: systemClock });
const owner = { firmId: A, staffId: OWNER.id } as never;
let stale = 0;   // BR-4: the next N confirmations answer 409 PREVIEW_STALE before reaching the service
const sent: unknown[] = [];

/** Our subscription and Stripe's (the fake) put in one state for a case: plan, status, period, trial, cancel. */
async function setSub(o: { status?: string; plan?: string; period?: "month" | "year"; days?: number; trialDays?: number; cancel?: boolean } = {}) {
  const status = o.status ?? "ACTIVE", plan = o.plan ?? "team", period = o.period ?? "month", days = o.days ?? 15;
  sql(`update platform_subscription_change set withdrawn_at = now() where withdrawn_at is null and applied_at is null and firm_id = '${A}' returning id`);
  sql(`update platform_subscription set status = '${status}', plan_id = (select id from platform_plan where code = '${plan}'), stripe_subscription_id = 'sub_pc1', stripe_customer_id = 'cus_pc1', current_period_end = now() + interval '${days} days', trial_ends_at = ${o.trialDays ? `now() + interval '${o.trialDays} days'` : "null"} where id = '${SUB}' returning id`);
  sql(`update platform_firm set status = '${status === "PAYMENT_HOLD" ? "PAYMENT_HOLD" : "ACTIVE"}' where id = '${A}' returning id`);
  const price = PRICES.find((p) => p.id === `price_${plan}${period === "month" ? "Month" : "Year"}`)!;
  stripe.subs.set("sub_pc1", { id: "sub_pc1", itemId: "si_pc1", priceId: price.id, interval: period, unitAmount: price.unitAmount, status: status === "TRIAL" ? "trialing" : "active", periodEnd: new Date(Date.now() + days * DAY),
    trialEnd: o.trialDays ? new Date(Date.now() + o.trialDays * DAY) : null, scheduleId: null, pendingPriceId: null, cancelAtPeriodEnd: !!o.cancel });
  stripe.renewals.clear(); decline = false; stale = 0;
  await new Promise((r) => setTimeout(r, 1_100));   // each case previews at its own second (a preview's date is in Stripe's key)
}
const planOf = () => sql(`select p.code from platform_subscription s join platform_plan p on p.id = s.plan_id where s.id = '${SUB}'`);
const openBookings = () => sql(`select count(*) from platform_subscription_change where firm_id = '${A}' and withdrawn_at is null and applied_at is null`);

/** The Owner's plan-change routes, answered by PF-16's service in the firm's scope (its refusals as Problem Details). */
async function serve(route: Route) {
  const req = route.request(), path = new URL(req.url()).pathname, body = req.postDataJSON?.() ?? null;
  const answer = async (f: () => Promise<unknown>) => {
    try { await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(await withFirm(A, f)) }); } catch (e) {
      const h = e instanceof HttpException ? e : null;
      await route.fulfill({ status: h?.getStatus() ?? 500, contentType: "application/problem+json", body: JSON.stringify(h?.getResponse() ?? { title: "Error", detail: String(e) }) });
    }
  };
  if (req.method() === "GET" && path.endsWith("/change-plan")) return answer(() => changes.state(owner));
  if (path.endsWith("/change-plan/preview")) return answer(() => changes.preview(owner, body));
  if (path.endsWith("/change-plan/withdraw")) return answer(() => changes.withdraw(owner));
  sent.push(body);
  if (stale > 0) { stale--; return route.fulfill({ status: 409, contentType: "application/problem+json", body: JSON.stringify({ status: 409, code: "PREVIEW_STALE", title: "Preview again", detail: "Nothing was changed: look at the change again before confirming it." }) }); }
  return answer(() => changes.change(owner, body));
}
/** The copy's billing read, with what Stripe would say (card on file, cancel set) filled in from the fake. */
async function billingRead(route: Route, ready: boolean) {
  const r = await route.fetch(), b = await r.json();
  const s = stripe.subs.get("sub_pc1");
  // QA-1308: a page served by the Stripe fake is a copy with a billing provider (planChangeReady); the copy's own answer
  // (no key: false) is kept for a page without it.
  await route.fulfill({ response: r, json: { ...b, cardOnFile: true, cancelAtPeriodEnd: s?.cancelAtPeriodEnd ?? false, billingAvailable: true, planChangeReady: ready || b.planChangeReady } });
}

async function signIn(email: string) {
  const r = await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: "sample-firm", email, secondStep: true }) });
  const b = await r.json() as { token?: string; detail?: string };
  if (!b.token) throw new Error(`STOP  local sign-in refused for ${email} (start the copy with PLATFORM_IDENTITY=local): ${b.detail}`);
  const pend = await (await fetch(`${BASE}/api/platform/me/terms`, { headers: { authorization: `Bearer ${b.token}` } })).json() as { pending?: { id: string }[] };
  if (pend.pending?.length) await fetch(`${BASE}/api/platform/me/terms/accept`, { method: "POST", headers: { authorization: `Bearer ${b.token}`, "content-type": "application/json" }, body: JSON.stringify({ versionIds: pend.pending.map((p) => p.id) }) });
  return b.token;
}
const browser: Browser = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
const errors: string[] = [], stripeHits: string[] = [];
async function newPage(tok: string, o: { width?: number; owner?: boolean } = {}): Promise<Page> {
  const ctx = await browser.newContext({ viewport: { width: o.width ?? 1440, height: 900 }, colorScheme: "light", reducedMotion: "reduce" }), p = await ctx.newPage();
  await ctx.addInitScript((t) => { if (!sessionStorage.getItem("xr-staff-session")) sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: t, expiresAt: Date.now() + 3_600_000 })); }, tok);
  ctx.on("request", (r) => { if (/stripe\.com/.test(r.url())) stripeHits.push(r.url()); });
  p.on("pageerror", (e) => errors.push(String(e)));
  if (o.owner !== false) await p.route("**/api/platform/billing/change-plan**", serve);
  await p.route("**/api/platform/billing", (r) => billingRead(r, o.owner !== false));
  return p;
}
const visit = async (p: Page) => { await p.goto(`${BASE}/settings/billing`); await p.locator("[data-billing-summary]").waitFor({ timeout: 30_000 }); await p.waitForLoadState("networkidle"); };
const openPanel = async (p: Page) => { await p.locator("[data-change-plan]").click(); await p.getByRole("dialog", { name: "Change plan" }).waitFor(); await p.locator("[data-plan]").first().waitFor(); };
/** Picks a plan and waits for its preview (or its refusal) to show. */
const pick = async (p: Page, code: string, period?: "month" | "year") => {
  if (period) await p.locator(`[data-period=${period}]`).click();
  await p.locator(`[data-plan=${code}]`).click();
  await p.locator("[data-what-line], [data-preview-error]").first().waitFor({ timeout: 20_000 });
};
const text = async (p: Page, sel: string) => (await p.locator(sel).count()) ? (await p.locator(sel).first().innerText()).replace(/\s+/g, " ").trim() : null;
const lines = async (p: Page) => (await p.locator("[data-what-line]").allInnerTexts()).join(" ").replace(/\s+/g, " ");
const shot = (p: Page, name: string) => p.screenshot({ path: join(SHOTS, `${name}.png`), fullPage: true });

try {
  const tO = await signIn(OWNER.email), tA = await signIn(AD.email);

  // ------------------------------------------------------------------------------------------- BR-1 Owner only
  await setSub();
  const pa = await newPage(tA, { owner: false }); await visit(pa);
  const admPrev = await fetch(`${BASE}/api/platform/billing/change-plan/preview`, { method: "POST", headers: { authorization: `Bearer ${tA}`, "content-type": "application/json" }, body: JSON.stringify({ plan: "firm", period: "month" }) });
  ok("R1.91-2 BR-1 fail: an Admin sees the plan but no Change plan; the copy refuses the Admin's preview 403", await pa.locator("[data-change-plan]").count() === 0 && await pa.locator("[data-billing-summary] h2").count() === 1 && admPrev.status === 403, { status: admPrev.status });
  await pa.context().close();
  // Review Important 4 (the Lead's Q2), QA-1308 (film path): on the copy itself (no Stripe key) opening the page asks
  // nothing and says nothing; pressing Change plan says billing is not set up here, in the note, and opens no panel.
  const pn = await newPage(tO, { owner: false }); const onOpen: string[] = [];
  pn.on("request", (r) => { if (r.method() === "GET" && /\/api\/platform\/billing\/change-plan$/.test(new URL(r.url()).pathname)) onOpen.push(r.url()); });
  await visit(pn);
  const quietOpen = onOpen.length === 0 && await pn.locator("[data-change-off]").count() === 0 && await pn.locator("[data-change-note]").count() === 0 && await pn.locator("[data-change-plan]").isEnabled();
  ok("QA-1308 pass: on open Plan and billing reads no change-plan state (no GET change-plan) and shows no billing-provider words; Change plan is on", quietOpen, { onOpen, off: await text(pn, "[data-change-off]") });
  await pn.locator("[data-change-plan]").click();
  await pn.locator("[data-change-note]").waitFor({ timeout: 20_000 });
  const noKey = await text(pn, "[data-change-note]"), noteFocused = await pn.evaluate(() => !!document.activeElement?.querySelector("[data-change-note]"));
  // Round 3 (fresh review N-3, N-4): the billing read already says there is no billing provider, so the press asks nothing
  // (no request bound to 503, no console error) and the words are business words, no "server".
  ok("R1.91-2 BR-7 fail (no Stripe key, review Important 4, break m6/m8; QA-1308; round 3 N-3, N-4): only after the press, the note says plan changes are not available yet, our billing provider not connected, focus on it; no change-plan request; no panel guessing the period",
    /^Plan changes are not available yet: our billing provider is not connected\. Nothing was changed\.$/.test(noKey ?? "") && !/server/i.test(noKey ?? "") && noteFocused && await pn.getByRole("dialog", { name: "Change plan" }).count() === 0 && onOpen.length === 0 && planOf() === "team", { noKey, noteFocused, reads: onOpen.length });
  await pn.context().close();
  // Copilot (PR #4781), QA-1308: the press reads the change state (the period) first; the panel waits for it, so it never opens on a guess.
  const ph = await newPage(tO); let release: () => void = () => {}; const held = new Promise<void>((r) => { release = r; });
  await ph.route("**/api/platform/billing/change-plan", async (r) => { if (r.request().method() === "GET") await held; await r.fallback(); });
  await ph.goto(`${BASE}/settings/billing`); await ph.locator("[data-change-plan]").waitFor({ timeout: 30_000 });   // the read on open is held: no network idle
  await ph.locator("[data-change-plan]").click();
  await ph.waitForTimeout(300);
  const offWhileLoading = await ph.locator("[data-change-plan]").isDisabled() && await ph.getByRole("dialog", { name: "Change plan" }).count() === 0;
  release();
  const onWhenLoaded = await ph.getByRole("dialog", { name: "Change plan" }).waitFor({ timeout: 10_000 }).then(() => true, () => false);
  ok("R1.91-2 BR-1 pass/fail (Copilot, #4781; QA-1308): after the press Change plan is off and no panel shows while the period loads; the panel opens once it has", offWhileLoading && onWhenLoaded, { offWhileLoading, onWhenLoaded });
  await ph.context().close();
  const p = await newPage(tO); await visit(p);
  ok("R1.91-2 BR-1 pass: the Owner sees Change plan, on (an active firm, nothing booked)", await p.locator("[data-change-plan]").isEnabled());

  // --------------------------------------------------------------------------------------------- BR-2 the choices
  await openPanel(p);
  const codes = await p.locator("[data-plan]").evaluateAll((els) => els.map((e) => e.getAttribute("data-plan")));
  const monthOn = await p.locator("[data-period=month]").getAttribute("aria-checked");
  ok("R1.91-2 BR-2 pass: the active plans (Solo, Team, Firm) are listed, the switch starts on the firm's period (monthly), prices with \"+ tax\"", ["solo", "team", "firm"].every((c) => codes.includes(c)) && monthOn === "true" && /\+ tax/.test((await text(p, "[data-plan=firm]")) ?? ""), { codes, monthOn });
  const teamNote = await text(p, "[data-plan=team] [data-plan-note]");
  await p.locator("[data-period=year]").click();
  const firmYear = await text(p, "[data-plan=firm] [data-plan-note]");
  ok("R1.91-2 BR-2 fail: the current plan-and-period is marked Current and cannot be picked; Firm yearly (no price) says Not offered and cannot be picked; Confirm off before any pick", teamNote === "Current" && firmYear === "Not offered" && await p.locator("[data-plan=firm]").isDisabled() && !(await p.locator("[data-change-confirm]").isEnabled()), { teamNote, firmYear });
  await p.locator("[data-period=month]").click();
  await p.locator("[data-period=month]").focus(); await p.keyboard.press("ArrowRight");
  const yearByKey = await p.locator("[data-period=year]").getAttribute("aria-checked"), tabStops = await p.locator("[role=radiogroup][aria-label=Plan] [role=radio][tabindex='0']").count();
  await p.keyboard.press("ArrowLeft");
  ok("R1.91-2 keyboard (break m3): the arrow keys move the period choice; the plan group is one Tab stop", yearByKey === "true" && tabStops === 1 && await p.locator("[data-period=month]").getAttribute("aria-checked") === "true", { yearByKey, tabStops });
  await shot(p, "1440-panel-open");

  // ------------------------------------------------------------------------------------------ BR-3 preview first
  await pick(p, "firm");
  const upLines = await lines(p), due = await text(p, "[data-due-now]"), label = await text(p, "[data-change-confirm]");
  const pv = await withFirm(A, () => changes.preview(owner, { plan: "firm", period: "month" }));
  ok("R1.91-2 BR-3 pass (raise): before confirming, the panel says it changes today, what is due now (Stripe's prorated amount) and the price after; the button names the payment", /Changes today\. You pay \$/.test(upLines) && /then \$200\.00 CAD \/ month from/.test(upLines) && due === `$${(pv.amountDueNowCents / 100).toFixed(2)} CAD` && /^Pay \$/.test(label ?? ""), { upLines, due, label, cents: pv.amountDueNowCents });
  await pick(p, "team", "year");
  const yLines = await lines(p);
  ok("R1.91-2 BR-3 pass (monthly → yearly, challenge M2, m6): \"your year starts today\", the year less the unused part of this month, and the renewal date a year on", /your year starts today/.test(yLines) && /less the unused part of this month/.test(yLines) && new RegExp(String(new Date().getUTCFullYear() + 1)).test(yLines), { yLines });
  await p.locator("[data-period=month]").click();
  await pick(p, "solo");
  sql(`update platform_plan set seats_limit = 50 where code = 'solo' returning id`);   // (BR-5 below uses the real limit)
  await p.locator("[data-period=year]").click(); await p.locator("[data-period=month]").click(); await pick(p, "solo");
  const lowLines = await lines(p);
  ok("R1.91-2 BR-3 pass (a lower plan, challenge M5): at the renewal, nothing charged or refunded, and Solo's limits apply from today", /at your renewal\. Nothing is charged now and nothing is refunded\./.test(lowLines) && /Solo's limits apply from today/.test(lowLines) && /^Book for /.test((await text(p, "[data-change-confirm]")) ?? ""), { lowLines });
  await p.keyboard.press("Escape");
  await setSub({ period: "year", days: 200 });
  await visit(p); await openPanel(p); await pick(p, "firm", "month");
  const upLater = await lines(p);
  ok("R1.91-2 BR-3 fail (break m1): a higher plan at the renewal (Team yearly → Firm monthly) does not claim its limits apply from today", /at your renewal/.test(upLater) && !/limits apply from today/.test(upLater), { upLater });
  // P-897 (founder, 3 Dec): a same-price plan with fewer seats is lower (its limits line); as many seats or more is not.
  const even = { kind: "renewal" as const, plan: { code: "solo", name: "Solo (Sample)" }, period: "month" as const, prorationDate: "2026-12-03T00:00:00.000Z", effectiveAt: "2026-12-18T00:00:00.000Z", renewsAt: "2026-12-18T00:00:00.000Z", amountDueNowCents: 0, nextPriceCents: 10_000, currency: "cad", refund: false, taxNote: "", conflicts: [] };
  const few = whatHappens(even, { code: "team", name: "Team" }, "month", 120_000, { from: 5, to: 1 }).join(" "), many = whatHappens(even, { code: "team", name: "Team" }, "month", 120_000, { from: 5, to: 9 }).join(" ");
  ok("R1.91-2 BR-3 pass/fail (P-897): same price, fewer seats → Solo's limits line; same price, more seats → none", /Solo's limits apply from today/.test(few) && !/limits apply/.test(many), { few, many });
  await p.keyboard.press("Escape");
  await setSub({ status: "TRIAL", trialDays: 9 });
  await visit(p); await openPanel(p); await pick(p, "firm");
  const trLines = await lines(p);
  ok("R1.91-2 BR-3 fail (trial): during the trial nothing is charged now and the trial's end is kept (no proration claimed)", /Nothing is charged; your trial still ends/.test(trLines) && (await text(p, "[data-due-now]")) === "$0.00 CAD" && !/You pay/.test(trLines), { trLines });
  await p.keyboard.press("Escape");

  // ------------------------------------------------------------------------------------------ BR-4 confirm what was shown
  await setSub();
  await visit(p); await openPanel(p);
  sent.length = 0; stale = 1;
  await pick(p, "firm");
  const before = stripe.charges.length;
  await p.locator("[data-change-confirm]").click();
  await p.locator("[data-stale]").waitFor({ timeout: 20_000 });
  ok("R1.91-2 BR-4 fail: a stale answer charges nothing, says the amount or timing changed and previews again (Confirm offered again)", stripe.charges.length === before && planOf() === "team" && await p.locator("[data-change-confirm]").isEnabled(), { charges: stripe.charges.length - before });
  const shown = await withFirm(A, () => changes.preview(owner, { plan: "firm", period: "month" }));
  await p.locator("[data-change-confirm]").click();
  await p.locator("[data-change-note]").waitFor({ timeout: 20_000 });
  const last = sent[sent.length - 1] as { prorationDate: string; kind: string; amountDueNowCents: number };
  ok("R1.91-2 BR-4 pass: Confirm sends the preview's own date, kind and amount; the amount charged is the one shown", last.kind === "now" && typeof last.prorationDate === "string" && last.amountDueNowCents === stripe.charges[stripe.charges.length - 1]?.cents && last.amountDueNowCents === shown.amountDueNowCents, { last, charged: stripe.charges.at(-1) });

  // ------------------------------------------------------------------------------------------ BR-6 the result (raise)
  // The summary is re-read after the note shows (reread() invalidates it): wait for the record's plan, up to 10 s; a
  // summary that never re-reads still fails the line below with the old heading.
  const reRead = await p.locator("[data-billing-summary] h2", { hasText: new RegExp(`^${esc(FIRM_NAME)}`) }).waitFor({ timeout: 10_000 }).then(() => true, () => false);
  const note = await text(p, "[data-change-note]"), heading = await text(p, "[data-billing-summary] h2");
  ok("R1.91-2 BR-6 pass (applied): \"You're on Firm, monthly.\" with the amount charged, the panel closed, the summary re-read from our record (Firm plan)", new RegExp(`^You're on ${esc(FIRM_NAME)}, monthly\\. \\$`).test(note ?? "") && planOf() === "firm" && reRead && new RegExp(`^${esc(FIRM_NAME)}`).test(heading ?? "") && await p.getByRole("dialog", { name: "Change plan" }).count() === 0, { note, heading, reRead });

  // ------------------------------------------------------------------------------------------ BR-5 lower plan only when it fits
  await setSub();
  sql(`update platform_plan set seats_limit = 1 where code = 'solo' returning id`);
  await visit(p); await openPanel(p); await pick(p, "solo");
  const seatsWords = await text(p, "[data-conflict=seats]");
  ok("R1.91-2 BR-5 fail: with more staff than Solo allows the panel lists what to remove in words, links Team, and Confirm stays off; nothing booked", !!seatsWords && /Solo/.test(seatsWords) && await p.locator("[data-conflicts] a", { hasText: "Open Team" }).count() === 1 && !(await p.locator("[data-change-confirm]").isEnabled()) && openBookings() === "0", { seatsWords });
  await p.keyboard.press("Escape");
  // Solo made to fit and to give no more than Team on any limit (else the booking is a raise, PLAN_RAISE_NOT_BOOKED).
  sql(`update platform_plan set seats_limit = (select seats_limit from platform_plan where code = 'team') where code = 'solo' returning id`);
  sql(`update platform_plan_limit l set limit_value = t.limit_value from platform_plan_limit t where l.plan_id = (select id from platform_plan where code = 'solo') and t.plan_id = (select id from platform_plan where code = 'team') and t.metric = l.metric returning l.plan_id`);
  await visit(p); await openPanel(p); await pick(p, "solo");
  await p.locator("[data-change-confirm]").click();
  await p.locator("[data-change-booked], [data-change-error]").first().waitFor({ timeout: 20_000 });
  if (await p.locator("[data-change-error]").count()) throw new Error(`booking refused: ${await text(p, "[data-change-error]")}`);
  ok("R1.91-2 BR-5 pass: when usage fits, the lower plan books for the renewal (one booking, Stripe's schedule to Solo), nothing charged", openBookings() === "1" && stripe.renewals.get("sub_pc1")?.priceId === "price_soloMonth" && planOf() === "team");

  // ------------------------------------------------------------------------------------------ BR-6 booked, then withdrawn
  const bookedTxt = await text(p, "[data-change-booked]"), offTxt = await text(p, "[data-change-off]");
  ok("R1.91-2 BR-6 pass (booked): the line under the plan says Moves to Solo, monthly on <date>, Solo's limits already apply; Change plan is off with \"Withdraw the booked change first.\"", /^Moves to Solo, monthly on .+\. Solo's limits already apply\./.test(bookedTxt ?? "") && offTxt === "Withdraw the booked change first." && await p.locator("[data-change-plan]").isDisabled(), { bookedTxt, offTxt });
  const focusNote = await p.evaluate(() => !!document.activeElement?.querySelector("[data-change-note]"));
  ok("R1.91-2 keyboard (break m2): after booking, focus is on the result, not lost to the page", focusNote);
  await shot(p, "1440-booked");
  // QA-1308 (breaker I-1): with a billing provider the booked move shows on open after a reload, as BR-6 says: the line,
  // Withdraw and "Withdraw the booked change first.", Change plan off.
  await visit(p); await p.locator("[data-change-booked]").waitFor({ timeout: 20_000 });
  ok("QA-1308 BR-6 pass (booked, after a reload, with a billing provider): on open the booked line, Withdraw and \"Withdraw the booked change first.\", Change plan off",
    await p.locator("[data-change-withdraw]").count() === 1 && (await text(p, "[data-change-off]")) === "Withdraw the booked change first." && await p.locator("[data-change-plan]").isDisabled());
  await p.locator("[data-change-withdraw]").click();
  const ask = await text(p, "[data-withdraw-ask]");
  await p.getByRole("button", { name: "Keep it booked" }).click();
  const kept = openBookings();
  await p.locator("[data-change-withdraw]").click();
  await withFirm(A, () => changes.withdraw(owner));   // break m5: withdrawn elsewhere (another tab) while the question is open
  await p.locator("[data-withdraw-confirm]").click();
  await p.locator("[data-change-booked]").waitFor({ state: "detached", timeout: 20_000 });
  const already = await text(p, "[data-change-note]");
  ok("R1.91-2 BR-6 fail (break m5): withdrawn elsewhere first: the page says nothing is booked any more, never \"Withdrawn\"", /^Nothing is booked any more/.test(already ?? ""), { already });
  await visit(p); await openPanel(p); await pick(p, "solo");
  await p.locator("[data-change-confirm]").click(); await p.locator("[data-change-booked]").waitFor({ timeout: 20_000 });
  await p.locator("[data-change-withdraw]").click(); await p.locator("[data-withdraw-confirm]").click();
  await p.locator("[data-change-booked]").waitFor({ state: "detached", timeout: 20_000 });
  ok("R1.91-2 BR-6 fail (withdraw): asked once (\"Keep your current plan after …?\"); Keep it booked changes nothing; Withdraw removes the line, the booking and Stripe's schedule, Change plan on again", /^Keep your current plan after .+\?$/.test(ask ?? "") && kept === "1" && openBookings() === "0" && stripe.renewals.size === 0 && new RegExp(`^Withdrawn\\. You stay on ${esc(TEAM_NAME)}`).test((await text(p, "[data-change-note]")) ?? "") && await p.locator("[data-change-plan]").isEnabled(), { ask, kept });
  // Review I1, breaker I-2: a move booked elsewhere (another tab) after the page read the state: the keyboard press reads
  // it again, shows the booked line, opens no panel, and focus goes to Withdraw, never <body>.
  await visit(p);
  const pv2 = await withFirm(A, () => changes.preview(owner, { plan: "solo", period: "month" }));
  await withFirm(A, () => changes.change(owner, { plan: "solo", period: "month", prorationDate: pv2.prorationDate, kind: pv2.kind, amountDueNowCents: pv2.amountDueNowCents }));
  const bookedBefore = await p.locator("[data-change-booked]").count();
  await p.locator("[data-change-plan]").focus(); await p.keyboard.press("Enter"); await p.locator("[data-change-booked]").waitFor({ timeout: 20_000 });
  const onWithdraw = await p.waitForFunction(() => document.activeElement?.hasAttribute("data-change-withdraw") ?? false, null, { timeout: 3_000 }).then(() => true, () => false);
  ok("Review I1 pass: a move booked in another tab: the keyboard press shows the booked line, no panel, Change plan off, focus on Withdraw",
    bookedBefore === 0 && onWithdraw && await p.locator("[data-change-plan]").isDisabled() && await p.getByRole("dialog", { name: "Change plan" }).count() === 0,
    { bookedBefore, onWithdraw, focus: await p.evaluate(() => document.activeElement?.tagName) });
  await withFirm(A, () => changes.withdraw(owner));

  // ------------------------------------------------------------------------------------------ BR-7 hold and overdue
  await setSub({ status: "OVERDUE" });
  await visit(p);
  const odOff = await text(p, "[data-change-off]"), odApi = await withFirm(A, () => changes.preview(owner, { plan: "firm", period: "month" })).then(() => null, (e: HttpException) => (e.getResponse() as { code?: string }).code);
  ok("R1.91-2 BR-7 fail: an overdue firm's Change plan is off, says to pay the open invoice first, and the server refuses too (409 BILLING_NOT_ACTIVE)", await p.locator("[data-change-plan]").isDisabled() && odOff === "Pay the open invoice first: Update card or pay." && odApi === "BILLING_NOT_ACTIVE", { odOff, odApi });
  await setSub({ status: "PAYMENT_HOLD" });
  await visit(p);
  const holdOff = await p.locator("[data-change-plan]").isDisabled();
  await setSub();
  await visit(p);
  ok("R1.91-2 BR-7 pass: on hold also off; an active firm's Change plan is on with no reason line", holdOff && await p.locator("[data-change-plan]").isEnabled() && await p.locator("[data-change-off]").count() === 0);

  // ------------------------------------------------------------------------------------------ BR-8 money failures
  await openPanel(p); await pick(p, "firm");
  decline = true;
  const c0 = stripe.charges.length;
  await p.locator("[data-change-confirm]").click();
  await p.locator("[data-change-error]").waitFor({ timeout: 20_000 });
  const declined = await text(p, "[data-change-error]");
  ok("R1.91-2 BR-8 fail: a declined card says nothing was charged and the plan has not changed, offers Update card or pay; the plan stays Team", /nothing was charged and your plan has not changed/.test(declined ?? "") && await p.locator("[data-change-card]").count() === 1 && planOf() === "team" && stripe.charges.length === c0, { declined });
  await p.keyboard.press("Escape");
  await setSub();
  await visit(p); await openPanel(p); await pick(p, "firm");
  sent.length = 0;
  const c1 = stripe.charges.length;
  await p.locator("[data-change-confirm]").dblclick();
  await p.locator("[data-change-note]").waitFor({ timeout: 20_000 });
  ok("R1.91-2 BR-8 pass: a double press sends one change and charges once", sent.length === 1 && stripe.charges.length === c1 + 1 && planOf() === "firm", { sent: sent.length, charges: stripe.charges.length - c1 });

  // ------------------------------------------------------------------------------------------ BR-9 a cancel set
  await setSub({ cancel: true });
  await visit(p);
  const dates = await text(p, "[data-billing-dates]"), cOff = await text(p, "[data-change-off]");
  const cApi = await withFirm(A, () => changes.preview(owner, { plan: "firm", period: "month" })).then(() => null, (e: HttpException) => (e.getResponse() as { code?: string }).code);
  ok("R1.91-2 BR-9 fail: a cancel set shows \"Cancels on <date>\", Change plan off with the words to undo the cancel in Manage plan and billing, and the server refuses (409 CANCEL_PENDING)", /^Cancels on /.test(dates ?? "") && /^Your subscription is set to cancel on .+\. Undo the cancel in Manage plan and billing to change plan\.$/.test(cOff ?? "") && await p.locator("[data-change-plan]").isDisabled() && cApi === "CANCEL_PENDING", { dates, cOff, cApi });
  await shot(p, "1440-cancel-set");
  await setSub();
  await visit(p);
  ok("R1.91-2 BR-9 pass: no cancel set: no \"Cancels on\", Change plan on", !/Cancels on/.test((await text(p, "[data-billing-dates]")) ?? "") && await p.locator("[data-change-plan]").isEnabled());

  // ------------------------------------------------------------------------------------------ keyboard, screens, axe
  await p.locator("[data-change-plan]").focus(); await p.keyboard.press("Enter");
  await p.getByRole("dialog", { name: "Change plan" }).waitFor();
  await p.keyboard.press("Escape");
  await p.getByRole("dialog", { name: "Change plan" }).waitFor({ state: "detached" });
  // Focus comes back a frame after the dialog leaves (Radix): wait for it (up to 3 s) rather than read it at once.
  const back = await p.waitForFunction(() => document.activeElement?.hasAttribute("data-change-plan") ?? false, null, { timeout: 3_000 }).then(() => true, () => false);
  ok("R1.91-2 keyboard: Enter opens the panel, Escape closes it, focus returns to Change plan", back);
  const axeOut: Record<number, unknown> = {};
  for (const w of [400, 1024, 1440]) {
    const q = await newPage(tO, { width: w }); await visit(q); await openPanel(q); await pick(q, "firm");
    await q.locator("[data-change-confirm]:enabled").waitFor({ timeout: 20_000 }); await q.waitForLoadState("networkidle");   // axe on the settled panel, not mid-render
    const v = (await new AxeBuilder({ page: q }).withTags(TAGS).analyze()).violations;
    const wide = await q.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    axeOut[w] = { v: v.map((x) => `${x.id}: ${x.nodes.map((n) => `${n.target.join(" ")} ${n.any[0]?.message ?? ""}`).join(" | ").slice(0, 400)}`), wide };
    await shot(q, `${w}-preview`);
    await q.context().close();
  }
  ok("R1.91-2 screens: the open panel with a preview at 400, 1024 and 1440 px: axe WCAG 2.2 A/AA no violation, no sideways scroll", Object.values(axeOut).every((x) => (x as { v: string[]; wide: boolean }).v.length === 0 && !(x as { wide: boolean }).wide), axeOut);
  ok("R1.91-2: no page error, no request to stripe.com", errors.length === 0 && stripeHits.length === 0, { errors: errors.slice(0, 3), stripeHits: stripeHits.slice(0, 3) });
} catch (e) {
  for (const c of browser.contexts()) for (const pg of c.pages()) { await pg.screenshot({ path: join(SHOTS, "stopped.png"), fullPage: true }).catch(() => undefined); console.log(`page at stop: ${(await pg.locator("body").innerText().catch(() => "")).replace(/\s+/g, " ").slice(0, 600)}`); }
  ok(`R1.91-2: the check stopped — ${String((e as Error)?.stack ?? e).slice(0, 700)}`, false);
} finally {
  await browser.close(); await db.$disconnect();
}
process.exit(summary() ? 1 : 0);
