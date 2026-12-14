// STRIPE-PROOF-TEST-MODE (vendor audit item 5; founder 14 Dec): our own Stripe adapters, called once each on Stripe TEST
// mode, with Stripe's object ids printed and kept in a run record. It calls the adapters themselves (StripeCardRail,
// StripePlanChange, StripeBilling), not the app's screens: j_57 walks the card payment by screens and books it through the
// Connect webhook, j_91 walks the plan change by screens and the portal's cancel. This walk proves the calls those walks do
// not make, and the billing state changes that need a test clock (a trial that ends, a renewal that fails).
//   K  (the key): a Stripe test-mode secret key (sk_test_/rk_test_, keyProblem) and the firm's test connected account
//      (J57_STRIPE_ACCOUNT, acct_…). None: every step HELD by name, exit 0 (a lane or CI with no key proves nothing).
//   C1 (connect a test firm account): createAccount → acct_; accountLink → a connect.stripe.com URL; readAccount → not yet
//      submitted. The account is deleted at the end.
//   C2 (hosted payment): createHostedPayment twice on the firm's account → two open cs_ sessions on checkout.stripe.com;
//      expireOtherHostedPayments keeps the second and expires the first (Stripe reads it back expired).
//   C3 (paid by card): a PaymentIntent confirmed on the firm's account with Stripe's test card (fixture); readPaymentIntent
//      → succeeded, the amount, CAD; listSucceededIntents → it is listed.
//   C4 (refund): refund → re_, and the same idempotency key again → the same re_ (one refund, not two).
//   C5 (each webhook arrives): Stripe's own payment_intent.succeeded and charge.refunded events for C3 are in the
//      account's events; our envelope reading through verifyEvent (signed here with a per-run secret) → the event id,
//      account and intent; a wrong signature → RailSignatureError. This does not prove Stripe's own Connect signing, so
//      verifyEvent keeps its NOT PROVEN line (KEPT_UNPROVEN). The app's record of the payment is j_57 W5.
//   P1 (plan change): a customer with Stripe's test card on monthly price A; current → A; preview of B → a CAD preview;
//      changeNow → B (upgrade now); scheduleAtRenewal(A) → sub_sched_, pending A (downgrade at renewal); releaseSchedule →
//      no schedule, nothing pending; cancel at the period's end set → current reads cancelAtPeriodEnd.
//   T1 (test clock: trial → pause → resume): a 1-day trial with no card that pauses at its end; the clock passes the
//      trial → subscription reads paused (ours PAYMENT_HOLD); a card saved (SetupIntent) → useCardAndResume → active (ours
//      ACTIVE) once Stripe's resumption invoice is paid.
//   T2 (test clock: a failed renewal): a card that attaches but whose charges fail; the trial ends → the renewal invoice
//      fails → past_due (ours OVERDUE); the clock moves 3, then 3 more weeks → the invoice is tried again (Smart Retries:
//      attempt_count grows) and the subscription ends in the account's failed-payment state (past_due, unpaid or
//      canceled; ours OVERDUE, PAYMENT_HOLD or ENDED).
// Stripe facts read from the pinned package's own types (stripe@23.1.0: TestHelpers/TestClocks.d.ts, Subscriptions.d.ts,
// Webhooks.d.ts); docs.stripe.com is not reachable from a cloud lane. The test payment methods (TEST_CARD_OK,
// TEST_CARD_FAILS_CHARGE) are Stripe's test fixtures: Unconfirmed from its page here; a wrong id fails its step in words.
// Clean-up, once, at the end, also after a failed step or a SIGINT/SIGTERM (the walk stops at the next step, cleans up
// and exits 130; a wait ends at its next poll; a second signal changes nothing, so clean-up still runs): each object is queued for clean-up as soon as it exists, and a failed
// clean-up is logged by its error. A SIGKILL (a job's hard timeout) can still leave test objects (US$0). The test clocks deleted (their customers and subscriptions with them),
// the plan customer's subscription cancelled and the customer deleted, the products archived, the C1 account deleted.
// Prices stay with their archived products (Stripe deletes no used price). The record carries the commit and whether the
// adapter files had uncommitted changes (a dirty run proves nothing, check_stripe_proof_lines.ts).
// US$0 (test mode charges nothing), no model call, no live mail, no app copy needed. The key is never printed.
//   STRIPE_PROOF_KEYED=1 PLATFORM_STRIPE_SECRET_KEY=sk_test_… J57_STRIPE_ACCOUNT=acct_… tsx --tsconfig studio/api/tsconfig.json studio/tests/journeys/stripe-proof.ts [--record <file.json>]
import "reflect-metadata";
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import Stripe from "stripe";
import { StripeCardRail } from "../../api/src/client-money/card/stripe-rail.ts";
import { RailSignatureError } from "../../api/src/client-money/card/rail.ts";
import { StripePlanChange } from "../../api/src/platform/billing/plan-change/stripe-plan-change.ts";
import { StripeBilling } from "../../api/src/platform/billing/stripe.ts";
import { keyProblem } from "../../api/src/platform/billing/stripe-setup.ts";
import { SUB_OF } from "../../api/src/platform/billing/webhook.ts";

export const STEPS = ["K", "C1", "C2", "C3", "C4", "C5", "P1", "T1", "T2"] as const;
export type Step = (typeof STEPS)[number];
/** Each adapter call this walk proves, by the step that proves it. check_stripe_proof_lines.ts keeps a call's
 *  "NOT PROVEN ON STRIPE YET: <call>" line until a committed run record shows that step PASS on Stripe test mode. */
export const PROOF_CALLS: { file: string; call: string; step: Step }[] = [
  { file: "api/src/client-money/card/stripe-rail.ts", call: "createAccount", step: "C1" },
  { file: "api/src/client-money/card/stripe-rail.ts", call: "accountLink", step: "C1" },
  { file: "api/src/client-money/card/stripe-rail.ts", call: "readAccount", step: "C1" },
  { file: "api/src/client-money/card/stripe-rail.ts", call: "createHostedPayment", step: "C2" },
  { file: "api/src/client-money/card/stripe-rail.ts", call: "expireOtherHostedPayments", step: "C2" },
  { file: "api/src/client-money/card/stripe-rail.ts", call: "readPaymentIntent", step: "C3" },
  { file: "api/src/client-money/card/stripe-rail.ts", call: "listSucceededIntents", step: "C3" },
  { file: "api/src/client-money/card/stripe-rail.ts", call: "refund", step: "C4" },
  { file: "api/src/platform/billing/plan-change/stripe-plan-change.ts", call: "current", step: "P1" },
  { file: "api/src/platform/billing/plan-change/stripe-plan-change.ts", call: "preview", step: "P1" },
  { file: "api/src/platform/billing/plan-change/stripe-plan-change.ts", call: "changeNow", step: "P1" },
  { file: "api/src/platform/billing/plan-change/stripe-plan-change.ts", call: "scheduleAtRenewal", step: "P1" },
  { file: "api/src/platform/billing/plan-change/stripe-plan-change.ts", call: "releaseSchedule", step: "P1" },
  { file: "api/src/platform/billing/stripe.ts", call: "useCardAndResume", step: "T1" },
  { file: "api/src/platform/billing/stripe.ts", call: "subscription", step: "T2" },
];
/** Calls this walk cannot prove, kept on their NOT PROVEN line whatever a record says (review round 1, I-1): C5 signs
 *  Stripe's event with a secret of its own, so verifyEvent is proven only by a real signed Connect delivery. */
export const KEPT_UNPROVEN: { file: string; call: string; why: string }[] = [
  { file: "api/src/client-money/card/stripe-rail.ts", call: "verifyEvent", why: "needs a delivery signed by Stripe with the Connect endpoint's own secret" },
  // CONNECT-DISPUTES-REFUNDS: the two reads behind a chargeback and a failed card refund. No step of this walk opens a
  // dispute or fails a refund, so neither can be proven here; they stay on the NOT PROVEN line until a walk step does.
  { file: "api/src/client-money/card/stripe-rail.ts", call: "readDispute", why: "no step of this walk opens a dispute (CONNECT-DISPUTES-REFUNDS)" },
  { file: "api/src/client-money/card/stripe-rail.ts", call: "readRefund", why: "no step of this walk fails a refund (CONNECT-DISPUTES-REFUNDS)" },
];
/** A run record: what a keyed run proved, committed under evidence/stripe-proof/ by the person who ran it. */
export type ProofRecord = { mode: "test"; ranAt: string; commit: string | null; dirty: boolean; steps: { step: Step; verdict: "PASS" | "FAIL" | "HELD"; ids: Record<string, string>; lines: string[] }[] };

/** The Stripe ids a PASS must carry, per step (break M1): a record without them proves nothing. */
export const STEP_IDS: Record<Exclude<Step, "K">, Record<string, string>> = {
  C1: { account: "acct_" }, C2: { first: "cs_", second: "cs_" }, C3: { payment_intent: "pi_" }, C4: { refund: "re_" },
  C5: { paid_event: "evt_", refund_event: "evt_" }, P1: { subscription: "sub_", schedule: "sub_sched_" }, T1: { clock: "clock_", subscription: "sub_" }, T2: { clock: "clock_", subscription: "sub_" },
};
/** The commit the walk ran on, and whether the adapters had changes not in it (a dirty record proves nothing). */
function commitOf(env: NodeJS.ProcessEnv): { commit: string | null; dirty: boolean } {
  try {
    // Break round 2 (m1): the commit is always git's own; a GITHUB_SHA that names another commit makes no record.
    const commit = execFileSync("git", ["rev-parse", "HEAD"], { cwd: STUDIO, encoding: "utf8" }).trim();
    if (env.GITHUB_SHA && env.GITHUB_SHA !== commit) return { commit: null, dirty: true };
    // Dirty: the adapters, what they import for the walk, and this walk itself (review round 2 Nit 1, break m1).
    const dirty = execFileSync("git", ["status", "--porcelain", "--", ...DIRTY_PATHS.map((f) => `${STUDIO}/${f}`)], { cwd: STUDIO, encoding: "utf8" }).trim() !== "";
    return { commit: /^[0-9a-f]{40}$/.test(commit) ? commit : null, dirty };
  } catch { return { commit: null, dirty: true }; }
}
const STUDIO = new URL("../..", import.meta.url).pathname.replace(/\/$/, "");
export const DIRTY_PATHS = [...new Set(PROOF_CALLS.map((c) => c.file)), "api/src/client-money/card/rail.ts", "ports/plan-change.ts", "ports/billing.ts", "api/src/platform/billing/webhook.ts", "tests/journeys/stripe-proof.ts"];

export const TEST_CARD_OK = "pm_card_visa";
export const TEST_CARD_FAILS_CHARGE = "pm_card_chargeCustomerFail";
const DAY = 86_400;

class StepFail extends Error {}
const must = (cond: unknown, what: string): void => { if (!cond) throw new StepFail(what); };
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Moves a test clock and waits until Stripe says it is ready (TestClock.Status: advancing | ready | internal_failure). */
let stopNow: () => boolean = () => false;
async function advance(stripe: Stripe, clock: string, to: number) {
  await stripe.testHelpers.testClocks.advance(clock, { frozen_time: to });
  for (let i = 0; i < 90; i++) {
    const c = await stripe.testHelpers.testClocks.retrieve(clock);
    if (c.status === "ready") return;
    if (stopNow()) throw new StepFail("stopped by a signal");
    must(c.status !== "internal_failure", `test clock ${clock} failed to advance`);
    await sleep(2000);
  }
  throw new StepFail(`test clock ${clock} still advancing after 3 minutes`);
}
async function until<T>(read: () => Promise<T>, ok: (v: T) => boolean, tries = 15): Promise<T> {
  let v = await read();
  for (let i = 1; i < tries && !ok(v) && !stopNow(); i++) { await sleep(2000); v = await read(); }
  return v;
}

export async function runProof(env: NodeJS.ProcessEnv, log: (s: string) => void = console.log, stopped: () => boolean = () => false): Promise<ProofRecord> {
  const record: ProofRecord = { mode: "test", ranAt: new Date().toISOString(), commit: null, dirty: true, steps: [] };
  const key = env.PLATFORM_STRIPE_SECRET_KEY ?? env.STRIPE_TEST_SECRET_KEY, account = env.J57_STRIPE_ACCOUNT ?? "";
  const keyed = env.STRIPE_PROOF_KEYED === "1", bad = keyProblem(key);
  if (!keyed || bad || !/^acct_[A-Za-z0-9]{1,64}$/.test(account)) {
    const why = !keyed ? "STRIPE_PROOF_KEYED is not 1" : bad ?? "J57_STRIPE_ACCOUNT is not a connected account id (acct_…)";
    for (const s of STEPS) { record.steps.push({ step: s, verdict: "HELD", ids: {}, lines: [why] }); log(`HELD ${s}: ${why}`); }
    return record;
  }
  Object.assign(record, commitOf(env));
  stopNow = stopped;
  const stripe = new Stripe(key!, { maxNetworkRetries: 2, timeout: 20_000 });
  const run = `proof-${Date.now().toString(36)}`, since = Math.floor(Date.now() / 1000) - 5, whsec = `whsec_${run}${"0".repeat(24)}`;
  const rail = new StripeCardRail(stripe, whsec), plan = new StripePlanChange(stripe), billing = new StripeBilling(stripe);
  const cleanup: (() => Promise<unknown>)[] = [];
  const shared: Record<string, string> = {};

  async function step(s: Step, body: (ids: Record<string, string>, lines: string[]) => Promise<void>) {
    const ids: Record<string, string> = {}, lines: string[] = [];
    // Break M2: a stop signal ends the walk at the next step; clean-up still runs.
    if (stopped()) { record.steps.push({ step: s, verdict: "FAIL", ids, lines: ["stopped by a signal"] }); log(`FAIL ${s}: stopped by a signal`); return; }
    try { await body(ids, lines); record.steps.push({ step: s, verdict: "PASS", ids, lines }); log(`PASS ${s} ${JSON.stringify(ids)}`); }
    catch (e) {
      const why = e instanceof StepFail ? e.message : `${(e as Error).name}: ${String((e as Error).message).slice(0, 300)}`;
      lines.push(why); record.steps.push({ step: s, verdict: "FAIL", ids, lines }); log(`FAIL ${s}: ${why} ${JSON.stringify(ids)}`);
    }
  }
  record.steps.push({ step: "K", verdict: "PASS", ids: { account }, lines: ["a Stripe test-mode key (never printed) and the firm's test connected account"] });
  log(`PASS K ${account}`);

  try {
    await step("C1", async (ids) => {
      const firmId = "00000000-0000-4000-8000-" + Date.now().toString(16).padStart(12, "0").slice(-12);
      const a = await rail.createAccount({ firmId, idempotencyKey: `${run}-c1` }); ids.account = a.id;
      cleanup.push(() => stripe.accounts.del(a.id));
      const again = await rail.createAccount({ firmId, idempotencyKey: `${run}-c1` });
      if (again.id !== a.id) cleanup.push(() => stripe.accounts.del(again.id));
      must(again.id === a.id, `the same idempotency key made a second account (${again.id})`);
      const link = await rail.accountLink({ account: a.id, refreshUrl: "https://example.com/refresh", returnUrl: "https://example.com/return" });
      must(new URL(link.url).hostname === "connect.stripe.com", `the onboarding link is not on connect.stripe.com`);
      const r = await rail.readAccount(a.id);
      must(r.id === a.id && !r.detailsSubmitted && !r.chargesEnabled, `a new account reads ${JSON.stringify(r)}`);
    });

    await step("C2", async (ids) => {
      const base = { account, amountMinor: 100, currency: "CAD" as const, description: `Proof ${run}`, metadata: { invoice_id: run, proof: run }, successUrl: "https://example.com/ok", cancelUrl: "https://example.com/cancel" };
      const first = await rail.createHostedPayment({ ...base, idempotencyKey: `${run}-c2a` });
      // Review round 2 Nit 2: expireOtherHostedPayments expires this one on a good run; only another error is a leftover.
      cleanup.push(() => stripe.checkout.sessions.retrieve(first.id, {}, { stripeAccount: account }).then((x) => (x.status === "open" ? stripe.checkout.sessions.expire(first.id, {}, { stripeAccount: account }) : x)));
      const second = await rail.createHostedPayment({ ...base, idempotencyKey: `${run}-c2b` });
      cleanup.push(() => stripe.checkout.sessions.expire(second.id, {}, { stripeAccount: account }));
      ids.first = first.id; ids.second = second.id;
      must(new URL(first.url).hostname === "checkout.stripe.com", "the hosted page is not on checkout.stripe.com");
      const n = await rail.expireOtherHostedPayments(account, run, second.id);
      must(n >= 1, `expired ${n} sessions, wanted the first`);
      const [a, b] = await Promise.all([stripe.checkout.sessions.retrieve(first.id, {}, { stripeAccount: account }), stripe.checkout.sessions.retrieve(second.id, {}, { stripeAccount: account })]);
      must(a.status === "expired" && b.status === "open", `after expiring: first ${a.status}, second ${b.status}`);
    });

    await step("C3", async (ids) => {
      const pi = await stripe.paymentIntents.create({ amount: 150, currency: "cad", payment_method: TEST_CARD_OK, allowed_payment_method_types: ["card"], confirm: true, metadata: { invoice_id: run, proof: run } }, { stripeAccount: account, idempotencyKey: `${run}-c3` });
      ids.payment_intent = pi.id; shared.intent = pi.id;
      // Break m1: refunded at the end if C4 did not (the same key as C4: one refund either way).
      cleanup.push(() => stripe.refunds.create({ payment_intent: pi.id, amount: 150 }, { stripeAccount: account, idempotencyKey: `${run}-c4` }));
      const read = await rail.readPaymentIntent(account, pi.id);
      must(read.status === "succeeded" && read.amountMinor === 150 && read.currency === "CAD" && read.metadata.invoice_id === run, `read back ${JSON.stringify(read)}`);
      const listed = await rail.listSucceededIntents(account, new Date(since * 1000));
      must(listed.some((p) => p.id === pi.id), "the paid intent is not in listSucceededIntents");
    });

    await step("C4", async (ids) => {
      must(shared.intent, "no payment from C3 to refund");
      const r = await rail.refund({ account, intentId: shared.intent, amountMinor: 150, idempotencyKey: `${run}-c4` }); ids.refund = r.id;
      const again = await rail.refund({ account, intentId: shared.intent, amountMinor: 150, idempotencyKey: `${run}-c4` });
      must(again.id === r.id, `the same idempotency key made a second refund (${again.id})`);
      must(["succeeded", "pending"].includes(r.status), `refund status ${r.status}`);
    });

    await step("C5", async (ids, lines) => {
      must(shared.intent, "no payment from C3");
      const find = async (type: string) => until(async () => {
        for await (const e of stripe.events.list({ type, created: { gte: since }, limit: 100 }, { stripeAccount: account })) {
          const o = e.data.object as { id?: string; payment_intent?: string | { id: string } };
          const pi = typeof o.payment_intent === "string" ? o.payment_intent : o.payment_intent?.id ?? o.id;
          if (pi === shared.intent) return e;
        }
        return null;
      }, (e) => !!e);
      const paid = await find("payment_intent.succeeded"), refunded = await find("charge.refunded");
      must(paid, "Stripe's payment_intent.succeeded for C3 did not arrive"); must(refunded, "Stripe's charge.refunded for C4 did not arrive");
      ids.paid_event = paid!.id; ids.refund_event = refunded!.id;
      // As Stripe sends it to a Connect endpoint: the event with the account it happened on.
      const body = JSON.stringify({ ...paid, account });
      const ev = rail.verifyEvent(body, stripe.webhooks.generateTestHeaderString({ payload: body, secret: whsec }));
      must(ev.id === paid!.id && ev.type === "payment_intent.succeeded" && ev.account === account && ev.intent === shared.intent, `verifyEvent read ${JSON.stringify(ev)}`);
      let refused = false;
      try { rail.verifyEvent(body, stripe.webhooks.generateTestHeaderString({ payload: body, secret: `${whsec}x` })); } catch (e) { refused = e instanceof RailSignatureError; }
      must(refused, "a wrong signature was accepted");
      lines.push("our record of the payment from this event: j_57 W5 (the same Connect hook, keyed on main)");
    });

    await step("P1", async (ids) => {
      const product = await stripe.products.create({ name: `Proof plan ${run}`, metadata: { proof: run } }, { idempotencyKey: `${run}-p1-prod` });
      cleanup.push(() => stripe.products.update(product.id, { active: false }));
      const [a, b] = await Promise.all([1000, 2000].map((unit_amount, i) => stripe.prices.create({ product: product.id, currency: "cad", unit_amount, recurring: { interval: "month" }, metadata: { proof: run } }, { idempotencyKey: `${run}-p1-price${i}` })));
      const cus = await stripe.customers.create({ payment_method: TEST_CARD_OK, invoice_settings: { default_payment_method: TEST_CARD_OK }, metadata: { proof: run } }, { idempotencyKey: `${run}-p1-cus` });
      cleanup.push(() => stripe.customers.del(cus.id));
      const sub = await stripe.subscriptions.create({ customer: cus.id, items: [{ price: a.id }], metadata: { proof: run } }, { idempotencyKey: `${run}-p1-sub` });
      cleanup.push(() => stripe.subscriptions.cancel(sub.id));
      Object.assign(ids, { price_a: a.id, price_b: b.id, customer: cus.id, subscription: sub.id });
      const c0 = await plan.current(sub.id);
      must(c0.priceId === a.id && c0.status === "active", `current reads ${c0.priceId} ${c0.status}`);
      const change = { subscriptionId: sub.id, priceId: b.id, prorate: true, anchorNow: false, prorationDate: new Date() };
      const pv = await plan.preview(change);
      must(pv.currency === "cad" && pv.amountDueCents >= 0, `preview ${JSON.stringify(pv)}`);
      await plan.changeNow(change, `${run}-p1-up`);
      must((await plan.current(sub.id)).priceId === b.id, "the upgrade did not move the subscription to B");
      const { scheduleId } = await plan.scheduleAtRenewal({ subscriptionId: sub.id, priceId: a.id }, `${run}-p1-down`); ids.schedule = scheduleId;
      const c2 = await plan.current(sub.id);
      must(c2.priceId === b.id && c2.pendingPriceId === a.id && c2.scheduleId === scheduleId, `after the renewal change: ${c2.priceId} → ${c2.pendingPriceId}`);
      await plan.releaseSchedule(sub.id);
      const c3 = await plan.current(sub.id);
      must(c3.scheduleId === null && c3.pendingPriceId === null && c3.priceId === b.id, "the released schedule still shows");
      await stripe.subscriptions.update(sub.id, { cancel_at_period_end: true });
      must((await plan.current(sub.id)).cancelAtPeriodEnd, "cancel at the period's end is not read");
    });

    const clockCustomer = async (label: string, card: string | null) => {
      const now = Math.floor(Date.now() / 1000);
      const clock = await stripe.testHelpers.testClocks.create({ frozen_time: now, name: `${run}-${label}` });
      cleanup.push(() => stripe.testHelpers.testClocks.del(clock.id));
      const cus = await stripe.customers.create({ test_clock: clock.id, metadata: { proof: run }, ...(card ? { payment_method: card, invoice_settings: { default_payment_method: card } } : {}) });
      const product = await stripe.products.create({ name: `Proof clock ${run} ${label}`, metadata: { proof: run } });
      cleanup.push(() => stripe.products.update(product.id, { active: false }));
      const price = await stripe.prices.create({ product: product.id, currency: "cad", unit_amount: 1000, recurring: { interval: "month" } });
      return { now, clock: clock.id, customer: cus.id, price: price.id };
    };

    await step("T1", async (ids) => {
      const c = await clockCustomer("t1", null); Object.assign(ids, { clock: c.clock, customer: c.customer });
      const sub = await stripe.subscriptions.create({ customer: c.customer, items: [{ price: c.price }], trial_end: c.now + DAY, trial_settings: { end_behavior: { missing_payment_method: "pause" } }, metadata: { proof: run } });
      ids.subscription = sub.id;
      must((await billing.subscription(sub.id)).status === "trialing", "the new subscription is not trialing");
      await advance(stripe, c.clock, c.now + 2 * DAY);
      const paused = await until(() => billing.subscription(sub.id), (s) => s.status === "paused");
      must(paused.status === "paused" && SUB_OF.paused === "PAYMENT_HOLD", `after the trial: ${paused.status}`);
      const si = await stripe.setupIntents.create({ customer: c.customer, payment_method: TEST_CARD_OK, allowed_payment_method_types: ["card"], confirm: true, usage: "off_session" });
      ids.setup_intent = si.id;
      await billing.useCardAndResume(sub.id, si.id);
      const back = await until(() => billing.subscription(sub.id), (s) => s.status === "active");
      must(back.status === "active" && back.hasCard && SUB_OF.active === "ACTIVE", `after the card: ${back.status}`);
    });

    await step("T2", async (ids, lines) => {
      const c = await clockCustomer("t2", TEST_CARD_FAILS_CHARGE); Object.assign(ids, { clock: c.clock, customer: c.customer });
      const sub = await stripe.subscriptions.create({ customer: c.customer, items: [{ price: c.price }], trial_end: c.now + DAY, metadata: { proof: run } });
      ids.subscription = sub.id;
      await advance(stripe, c.clock, c.now + 2 * DAY);
      const due = await until(() => billing.subscription(sub.id), (s) => s.status === "past_due");
      must(due.status === "past_due" && SUB_OF.past_due === "OVERDUE", `after the failed renewal: ${due.status}`);
      const inv = due.latestInvoice?.id; must(inv, "no renewal invoice"); ids.invoice = inv!;
      const tries0 = (await stripe.invoices.retrieve(inv!)).attempt_count;
      await advance(stripe, c.clock, c.now + 23 * DAY);
      await advance(stripe, c.clock, c.now + 44 * DAY);
      const tries1 = (await stripe.invoices.retrieve(inv!)).attempt_count;
      must(tries1 > tries0, `the failed invoice was not tried again (attempts ${tries0} → ${tries1}): Smart Retries off?`);
      const end = await billing.subscription(sub.id), ours = SUB_OF[end.status as keyof typeof SUB_OF];
      must(["past_due", "unpaid", "canceled"].includes(end.status) && ours, `the failed-payment state ${end.status} has no state of ours`);
      lines.push(`attempts ${tries0} → ${tries1}; Stripe ${end.status} → ours ${ours}`);
    });
  } finally {
    for (const f of cleanup.reverse()) await f().catch((e: Error) => log(`clean-up failed (left in the test account): ${String(e.message).slice(0, 200)}`));
  }
  return record;
}

const isMain = process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/^.*\//, "/"));
if (isMain) {
  const at = process.argv.indexOf("--record"), out = at > 0 ? process.argv[at + 1] : null;
  let stop = false;
  // Break round 2 (m2): GitHub's cancel sends SIGINT then SIGTERM; both only stop the walk (a wait ends at its next poll),
  // so clean-up still runs before the exit; only GitHub's final SIGKILL can cut it short.
  for (const sig of ["SIGINT", "SIGTERM"] as const) process.on(sig, () => { if (!stop) console.log(`stripe-proof: ${sig}: stopping at the next call, then clean-up`); stop = true; });
  runProof(process.env, console.log, () => stop).then((r) => {
    if (out) writeFileSync(out, JSON.stringify(r, null, 2) + "\n");
    const fails = r.steps.filter((s) => s.verdict === "FAIL").length, pass = r.steps.filter((s) => s.verdict === "PASS").length;
    console.log(`stripe-proof: ${pass} PASS, ${fails} FAIL, ${r.steps.length - pass - fails} HELD${out ? ` (record: ${out})` : ""}`);
    process.exit(stop ? 130 : fails ? 1 : 0);
  }, (e) => { console.error(`stripe-proof: stopped: ${(e as Error).message}`); process.exit(1); });
}
