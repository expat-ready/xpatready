// J-91 (map row 91, R1.91: plans, change, cancel, invoices, card update, yearly plans, billing emails) on Stripe test
// mode. Part 1 of R1.91 (shape product/screens/R1.91/shape.md §2; set-up script and relay on main, #4658): this file
// proves the walk job's wiring end to end, on an isolated copy of the running app (its own database and port, never
// :4400), against Stripe's test mode. Part 4 adds the Owner's journey by screens (sign-up → card → change plan → yearly →
// cancel → invoices, each email) and carries `Completes: R1.91`.
// Where the key is (founder 4 Dec, no secret in a workflow a PR controls, write-token.py W6): only walks-stripe.yml, on
// main (a merge, or a dispatch on main), in the GitHub environment stripe-test (deployment branches: main only), sets
// J91_KEYED=1 and the key. Anywhere else (walks.yml on a PR or a merge, a lane) every step below is HELD, exit 0.
//   W1 (the key): a Stripe test-mode secret key is given (PLATFORM_STRIPE_TEST_SECRET_KEY of environment stripe-test,
//       sk_test_ only, never printed). None, or not a test key: FAIL in words, nothing called, exit 1.
//   W2 (the copy is set up for Stripe): an unsigned body → 400 "Not signed" (not 503 "Billing is not set up here"); a probe
//       event signed with this run's webhook secret → 200 received, which only Stripe's own adapter gives (the local fake,
//       used when the key did not reach the copy, refuses it): PLATFORM_STRIPE_SECRET_KEY and the per-run
//       PLATFORM_STRIPE_WEBHOOK_SECRET both reached it.
//   W3 (the set-up script, PF-16): stripe-setup.ts on the copy's database exits 0; each active plan with a Sample price
//       gets Stripe price ids in platform_plan, each read back from Stripe with the plan table's amount, CAD and period;
//       a second run makes nothing.
//   W4 (the relay): a test customer and a trialing subscription on a price W3 wrote (no card, US$0); the relay delivers
//       Stripe's own customer.subscription.created event, signed with the copy's per-run secret; the copy stores it once
//       (webhook_receipt) and handles it ("no firm matched": the customer is no firm's yet, part 4 makes the firm's own).
//   W5 (the route's guards on a real event): the same event again → stored once ("duplicate"); a wrong signature → 400.
// Part 4 plan (R1.91-4, P-916; written in a cloud lane with no key and no route to api.stripe.com; Lead 36 moved the
// build to a Mac lane, which continues from branch claude/gallant-allen-sichw2). Not built yet; steps after W5:
//   W6 (the firm's own subscription): a firm's Stripe customer (metadata firm_id) and a trialing subscription on a W3
//       price, made through the API (not Checkout's hosted page); the relay delivers customer.subscription.created and
//       webhook.ts links it to the firm (stripe_subscription_id set, status TRIAL). US$0, no card.
//   W7 (plan change, by screens at 1440 px): the Owner opens Plan and billing › Change plan; the preview shows price
//       and timing first; a trial switch applies at once, free; Stripe's subscription read back on the new price.
//   W8 (yearly): the same, monthly → yearly; Stripe read back on the yearly price.
//   W9 (each email once): one platform.billing.email_sent line per change line (billing-emails.ts), none twice
//       after the sweep runs again.
//   W10 (the portal): "Manage plan and billing" → POST billing/portal → a billing.stripe.com session page opens;
//       nothing clicked inside it.
//   W11 (fail line): a Case Officer: POST billing/portal → 403, and no portal button on Plan and billing.
//   Clean-up adds the firm's subscription and customer.
// Fails on the fake (P-606): with no key the walk stops at W1; the receipt is looked up by the event id Stripe gave.
// Clean-up, once, at the end or on SIGTERM/SIGINT (then a non-zero exit): the subscription cancelled and the customer
// deleted in the test account; the relay stopped. A hard kill (SIGKILL) can still leave one test-mode customer (US$0).
// Sample data only; US$0 (Stripe test mode charges nothing), no model call, no live mail. The key is never printed.
// Run from prototype/ with a test key in the environment (walks-stripe.yml sets these three):
//   export J91_KEYED=1 PLATFORM_STRIPE_SECRET_KEY=sk_test_… PLATFORM_STRIPE_WEBHOOK_SECRET=whsec_$(openssl rand -hex 24)
//   zsh studio/tools/isolated.sh j91 4691 start --ttl 30 && trap 'zsh studio/tools/isolated.sh j91 4691 stop' EXIT && tsx --tsconfig studio/api/tsconfig.json studio/tests/journeys/j_91.ts j91 4691
import { spawn } from "node:child_process";
import { join } from "node:path";
import Stripe from "stripe";
import { client, recorder } from "../runtime/api.ts";
import { keyProblem, lookupKey } from "../../api/src/platform/billing/stripe-setup.ts";
import { StripeRelay } from "./stripe-relay.ts";

const NAME = process.argv[2] ?? "j91", PORT = Number(process.argv[3] ?? 4691), DBNAME = `xr_studio_${NAME}`, BASE = `http://127.0.0.1:${PORT}`;
const STUDIO = join(import.meta.dirname, "..", "..");
const { ok, summary } = recorder();
const { sql } = client(PORT, DBNAME);
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const run = `j91-${Date.now().toString(36)}`;

// Keyed only in walks-stripe.yml (J91_KEYED=1, on main, environment stripe-test; founder 4 Dec, no secret in a workflow a
// PR controls). Anywhere else (walks.yml on a PR or a merge, a lane): every keyed step is HELD by name, exit 0, nothing called.
if (process.env.J91_KEYED !== "1") {
  console.log("HELD  R1.91 W1–W5: j_91 calls Stripe test mode only in walks-stripe.yml on main (environment stripe-test); not keyed here (J91_KEYED unset), nothing called");
  process.exit(0);
}
// W1: the key, before anything else; never printed.
const key = process.env.PLATFORM_STRIPE_SECRET_KEY, hookSecret = process.env.PLATFORM_STRIPE_WEBHOOK_SECRET ?? "";
const bad = keyProblem(key) ?? (key && !key.startsWith("sk_test_") ? "not a Stripe test-mode secret key (sk_test_…)" : null);
if (!ok("R1.91 W1: a Stripe test-mode secret key is given (PLATFORM_STRIPE_SECRET_KEY; walks.yml gives the repository secret PLATFORM_STRIPE_TEST_SECRET_KEY to j_91 only)", !bad, bad ?? undefined)) {
  console.log("j_91 walks only against Stripe test mode: stopped at W1, nothing called.");
  process.exit(summary() ? 1 : 0);
}
const stripe = new Stripe(key!, { maxNetworkRetries: 2, timeout: 20_000 });
let customer: Stripe.Customer | null = null, sub: Stripe.Subscription | null = null, relay: StripeRelay | null = null;
/** The clean-up, once (the end, or a signal): relay stopped, subscription cancelled, customer deleted; at most 60 s. */
let cleaning: Promise<void> | null = null, setupChild: ReturnType<typeof spawn> | null = null;
const cleanUp = () => cleaning ??= Promise.race([(async () => {
  setupChild?.kill("SIGTERM");   // a set-up run still going is stopped (it is idempotent: the next run finds what it made)
  await relay?.stop(5_000).catch(() => undefined);
  if (sub) await stripe.subscriptions.cancel(sub.id).catch((e: Error) => console.log(`  clean-up: subscription not cancelled: ${e.message}`));
  if (customer) await stripe.customers.del(customer.id).catch((e: Error) => console.log(`  clean-up: customer not deleted: ${e.message}`));
})(), new Promise<void>((r) => setTimeout(() => { console.log("  clean-up: not finished within 60 s"); r(); }, 60_000).unref())]);
// SIGTERM (walk.mjs's 40-minute limit, a cancelled run) or SIGINT: j_91 answers first, so the clean-up runs before
// record.ts saves the recording (its own handler is replaced; process.exit below is record.ts's, which saves it), then a
// non-zero exit. A hard kill (SIGKILL) still skips it and can leave one test-mode customer with a trial that ends by
// itself with no card (US$0).
// Only the listeners process.listeners() shows go (record.ts's): tsx's own relay handler is hidden from it and stays, so
// tsx's parent hears the signal was taken and waits for this process instead of killing it.
for (const sig of ["SIGTERM", "SIGINT"] as const) {
  for (const l of process.listeners(sig)) process.off(sig, l as (...a: unknown[]) => void);
  process.once(sig, () => { console.log(`FAIL  R1.91: stopped by ${sig}; cleaning up the test-mode objects first`); void cleanUp().then(() => process.exit(sig === "SIGTERM" ? 143 : 130)); });
}
try {
  // W2: the copy has the key and the webhook secret. An unsigned body is refused by any adapter, so the proof is a
  // probe event signed with this run's webhook secret: only Stripe's own adapter (key and secret both on the copy) accepts
  // it; the local fake (no key) refuses it as unsigned (400), a key with no secret shuts the door (503). The probe's
  // type touches no table (webhook.ts handles only customer.subscription.*, invoice.*, checkout.session.*).
  const unsigned = await fetch(`${BASE}/api/hooks/stripe`, { method: "POST", headers: { "content-type": "application/json" }, body: "{}" });
  const u = await unsigned.json().catch(() => null) as { code?: string } | null;
  ok("R1.91 W2: an unsigned body → 400 SIGNATURE (not 503 BILLING_NOT_SET_UP)", unsigned.status === 400 && u?.code === "SIGNATURE", { status: unsigned.status, code: u?.code });
  const probe = JSON.stringify({ id: `evt_${run.replace(/-/g, "_")}_probe`, object: "event", type: "xr.walk.probe", created: Math.floor(Date.now() / 1000), data: { object: {} } });
  const signed = await fetch(`${BASE}/api/hooks/stripe`, { method: "POST", headers: { "content-type": "application/json", "stripe-signature": stripe.webhooks.generateTestHeaderString({ payload: probe, secret: hookSecret }) }, body: probe });
  const sb = await signed.json().catch(() => null) as { received?: boolean; code?: string } | null;
  ok("R1.91 W2: the copy runs Stripe's own adapter with this run's webhook secret: a probe event signed with it → 200 received (the fake, with no key, refuses it)", signed.status === 200 && sb?.received === true, { status: signed.status, body: sb });

  // W3: the set-up script on the copy's database, twice.
  // Not spawnSync: a signal must reach the clean-up handler while the script runs (a blocked event loop gets SIGKILLed).
  const setUp = () => new Promise<{ status: number | null; stdout: string; stderr: string }>((done) => {
    const c = setupChild = spawn(join(STUDIO, "node_modules", ".bin", "tsx"), ["--tsconfig", join(STUDIO, "api", "tsconfig.json"), join(STUDIO, "api", "src", "platform", "billing", "stripe-setup.ts")], {
      cwd: STUDIO, stdio: ["ignore", "pipe", "pipe"],
      env: { ...process.env, DATABASE_URL: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, STRIPE_TEST_SECRET_KEY: key, PLATFORM_ENVIRONMENT: "local" },
    });
    let stdout = "", stderr = "";
    c.stdout.on("data", (d) => { stdout += d; }); c.stderr.on("data", (d) => { stderr += d; });
    const limit = setTimeout(() => c.kill("SIGTERM"), 180_000);
    c.on("close", (status) => { clearTimeout(limit); setupChild = null; done({ status, stdout, stderr }); });
    c.on("error", (e) => { clearTimeout(limit); done({ status: null, stdout, stderr: `${stderr}${e.message}` }); });
  });
  const first = await setUp(), out1 = `${first.stdout}${first.stderr}`;
  console.log(out1.trim().split("\n").map((l) => `  setup | ${l}`).join("\n"));
  ok("R1.91 W3: the set-up script exits 0 on the copy against Stripe test mode", first.status === 0, { exit: first.status, last: out1.trim().split("\n").slice(-2) });
  const rows = sql(`SELECT code, coalesce(monthly_price_cents,0), coalesce(yearly_price_cents,0), lower(currency), coalesce(stripe_monthly_price_id,''), coalesce(stripe_yearly_price_id,'') FROM platform_plan WHERE active ORDER BY code`)
    .split("\n").filter(Boolean).map((l) => { const [code, m, y, cur, pm, py] = l.split("|"); return { code, m: Number(m), y: Number(y), cur, pm, py }; });
  const priced = rows.filter((r) => r.m > 0 || r.y > 0);
  const wrong: string[] = [];
  for (const r of priced) for (const [interval, cents, id] of [["month", r.m, r.pm], ["year", r.y, r.py]] as const) {
    if (!(cents > 0)) { if (id) wrong.push(`${r.code} ${interval}: a price id for an unpriced period`); continue; }
    if (!/^price_/.test(id)) { wrong.push(`${r.code} ${interval}: no price id`); continue; }
    const p = await stripe.prices.retrieve(id);
    if (p.unit_amount !== cents || p.currency !== r.cur || p.recurring?.interval !== interval || p.lookup_key !== lookupKey(r.code, interval) || !p.active) wrong.push(`${r.code} ${interval}: ${id} is ${p.unit_amount} ${p.currency} every ${p.recurring?.interval} (${p.lookup_key})`);
  }
  ok(`R1.91 W3: ${priced.length} active plan(s) with a Sample price have their Stripe prices in platform_plan, each read back from Stripe with the plan table's amount, currency and period`, priced.length > 0 && wrong.length === 0, { plans: priced.map((r) => r.code), wrong });
  const second = await setUp(), out2 = `${second.stdout}${second.stderr}`;
  ok("R1.91 W3: a second run makes nothing (found again by lookup key)", second.status === 0 && /done, 0 price\(s\) made/.test(out2) && !/\(made\)/.test(out2), { exit: second.status, last: out2.trim().split("\n").slice(-2) });

  // W4: a real event through the relay.
  const plan = priced.find((r) => /^price_/.test(r.pm)) ?? priced.find((r) => /^price_/.test(r.py));
  const price = plan ? (/^price_/.test(plan.pm) ? plan.pm : plan.py) : null;
  if (!price) throw new Error("no price written in W3: W4 cannot run");
  const since = Math.floor(Date.now() / 1000) - 5;
  customer = await stripe.customers.create({ name: `Sample firm ${run}`, metadata: { xr_walk: run } });
  relay = new StripeRelay({ stripe, webhookUrl: `${BASE}/api/hooks/stripe`, signingKey: hookSecret, sinceSeconds: since, log: (l) => console.log(`  ${l}`),
    only: (e) => (e.data.object as { customer?: string }).customer === customer!.id, types: ["customer.subscription.created"] });
  sub = await stripe.subscriptions.create({ customer: customer.id, items: [{ price }], trial_period_days: 7, trial_settings: { end_behavior: { missing_payment_method: "cancel" } }, metadata: { xr_walk: run } });
  ok("R1.91 W4: a trialing test subscription is made on a price the set-up wrote (no card, US$0)", sub.status === "trialing", { status: sub.status });
  const got = await relay.waitFor("customer.subscription.created", () => true, 90_000).catch((e: Error) => e);
  const delivered = !(got instanceof Error);
  ok("R1.91 W4: the relay delivers Stripe's customer.subscription.created to the copy, which accepts it (2xx)", delivered && got.status >= 200 && got.status < 300, delivered ? got : { error: got.message, failures: relay.failures.slice(-3) });
  if (delivered) {
    const id = got.id.replace(/[^A-Za-z0-9_]/g, "");
    let receipt = "";
    for (let i = 0; i < 40; i++) { receipt = sql(`SELECT count(*) || '|' || coalesce(max(outcome),'') || '|' || (count(handled_at) > 0)::int FROM webhook_receipt WHERE service = 'stripe' AND event_id = '${id}'`); if (receipt.endsWith("|1")) break; await wait(500); }
    const [n, outcome, handled] = receipt.split("|");
    ok("R1.91 W4: the copy stored the event once by Stripe's id and handled it (no firm matched: the customer is no firm's yet)", n === "1" && handled === "1" && outcome === "customer.subscription.created: no firm matched", { n, outcome, handled });

    // W5: the same event again, then a wrong signature.
    const ev = await stripe.events.retrieve(got.id), payload = JSON.stringify(ev);
    const again = await fetch(`${BASE}/api/hooks/stripe`, { method: "POST", headers: { "content-type": "application/json", "stripe-signature": stripe.webhooks.generateTestHeaderString({ payload, secret: hookSecret }) }, body: payload });
    const a = await again.json().catch(() => null) as { duplicate?: boolean } | null;
    const count = sql(`SELECT count(*) FROM webhook_receipt WHERE service = 'stripe' AND event_id = '${id}'`);
    ok("R1.91 W5: the same event again → 200, duplicate, still stored once", again.status === 200 && a?.duplicate === true && count === "1", { status: again.status, body: a, count });
    const forged = await fetch(`${BASE}/api/hooks/stripe`, { method: "POST", headers: { "content-type": "application/json", "stripe-signature": stripe.webhooks.generateTestHeaderString({ payload, secret: `whsec_${"0".repeat(48)}` }) }, body: payload });
    ok("R1.91 W5: the event signed with another secret → 400", forged.status === 400, { status: forged.status });
  }
} catch (e) {
  ok("R1.91: the walk ran to its end", false, { error: (e as Error).message });
} finally {
  await cleanUp();
}
process.exit(summary() ? 1 : 0);
