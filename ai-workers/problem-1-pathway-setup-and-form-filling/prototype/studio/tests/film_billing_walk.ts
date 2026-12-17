// FILM-BILLING-WALK (Film 1 ready line 28, shared with PRICING-APPLY; Lead 8, 17 Dec 10:5x IST): the firm's billing on
// staging, filmed as before → action → after. A walk, not a check: it records a video and four screenshots, and prints
// PASS/FAIL per step. US$0: Stripe TEST mode only, with Stripe's published test card (4242 4242 4242 4242); it refuses a
// page that is not on a Stripe test-mode Checkout (no `cs_test_` in the address) and never types a card anywhere else.
//   1. before: Plan and billing as the firm's Owner;
//   2. choose: the billing page's card button (its only way to Stripe: sign-up's trial Checkout asks for no card);
//   3. Stripe: the test-mode Checkout page, the test card typed, submitted;
//   4. after: back in the app, the page's own words for what Stripe did.
// Input: the URL as the one argument; xr/staging/SMOKE_STAFF_TOTP's JSON {email, password, totpKey} on stdin, exactly as
// check_r15_staging_walk.ts reads it (never in an argument or the environment). It runs ONLY in the staging-walk workflow,
// started by hand with the input film_billing (Lead 8, 17 Dec 11:25 IST; the secret is read only inside a job, P-1003):
// the workflow change is proposed in product/screens/FILM-BILLING-WALK/staging-walk.yml.proposed (the founder's merge).
// Output: $FILM_OUT or var/film-billing/ (01-before.png … 04-after.png, a .webm video); screenshots mask the inputs, the
// staff name and the email. A failed walk deletes its video (as the sign-in film, break M1).
// Cautions (staging-personas-2026-12-17.md): one person, one session — run it when no deploy or staging walk is running.
import { createHmac } from "node:crypto";
import { mkdirSync, readdirSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import type { Browser, Page } from "playwright";
import launchLib from "../acceptance/lib/launch-options.cjs";

const { chromium } = createRequire(import.meta.url)("playwright") as typeof import("playwright");
const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const BASE = (process.argv[2] ?? "").replace(/\/+$/, "");
if (!/^https:\/\/[a-z0-9.-]+$/.test(BASE) || /expatready\.com$/.test(BASE) && !/staging/.test(BASE)) { console.log("FAIL  film: give the staging https address as the one argument (never production)"); process.exit(1); }
const OUT = process.env.FILM_OUT || join(import.meta.dirname, "..", "var", "film-billing");
mkdirSync(OUT, { recursive: true });
const TEST_CARD = { number: "4242 4242 4242 4242", expiry: "12 / 34", cvc: "123", name: "Sample Owner", postal: "M5V 2T6" };   // Stripe's published test card

let fails = 0;
const ok = (w: string, c: unknown, d?: unknown) => { if (!c) fails++; console.log(`${c ? "PASS" : "FAIL"}  film: ${w}${!c && d !== undefined ? ` — ${String(d).slice(0, 300)}` : ""}`); };

// ------------------------------------------------------------------ the secret and the code (as check_r15_staging_walk.ts)
const raw = await new Promise<string>((resolve) => { const c: Buffer[] = []; process.stdin.on("data", (d) => c.push(d)); process.stdin.on("end", () => resolve(Buffer.concat(c).toString("utf8"))); });
const secret = ((): { email?: unknown; password?: unknown; totpKey?: unknown } | null => { try { return JSON.parse(raw); } catch { return null; } })();
function unbase32(s: string): Buffer | null {
  const A = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"; let bits = 0, v = 0; const out: number[] = [];
  for (const ch of s.replace(/[\s=]/g, "").toUpperCase()) { const i = A.indexOf(ch); if (i < 0) return null; v = ((v << 5) | i) & 0xffff; bits += 5; if (bits >= 8) { bits -= 8; out.push((v >> bits) & 255); } }
  return out.length ? Buffer.from(out) : null;
}
const EMAIL = typeof secret?.email === "string" ? secret.email : "", PASSWORD = typeof secret?.password === "string" ? secret.password : "";
const KEY = typeof secret?.totpKey === "string" ? unbase32(secret.totpKey) : null;
if (!EMAIL || !PASSWORD || !KEY || KEY.length > 64) { console.log("FAIL  film: the secret on stdin is not a JSON object with email, password and a base32 totpKey: nothing was opened"); process.exit(1); }
const totp = (key: Buffer, step: number) => { const c = Buffer.alloc(8); c.writeBigUInt64BE(BigInt(step)); const h = createHmac("sha1", key).update(c).digest(), o = h[h.length - 1] & 15; return String((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).padStart(6, "0"); };
let lastStep = Math.floor(Date.now() / 30_000);   // a code of this step may have been used already (a deploy's smoke test)
async function freshCode() {
  for (;;) {
    const now = Date.now() / 1000, step = Math.floor(now / 30);
    if (step > lastStep && now % 30 < 25) { lastStep = step; return totp(KEY!, step); }
    await new Promise((r) => setTimeout(r, Math.max(200, ((step + 1) * 30 - now) * 1000 + 300)));
  }
}

// ------------------------------------------------------------------ the walk
const browser: Browser = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "light", reducedMotion: "no-preference", recordVideo: { dir: OUT, size: { width: 1440, height: 900 } } });
const p: Page = await ctx.newPage();
let n = 0;
const snap = (name: string) => p.screenshot({ path: join(OUT, `${String(++n).padStart(2, "0")}-${name}.png`), fullPage: true, mask: [p.locator("input"), p.locator("[data-staff-name]"), p.getByText(EMAIL)] });
const summary = async () => (await p.locator("[data-billing-summary]").innerText()).replace(/\s+/g, " ").trim();
try {
  // Sign in (email, password, Next, the code; one retry with the next code).
  await p.goto(`${BASE}/account`);
  await p.getByRole("heading", { name: "Sign in to your firm" }).waitFor({ timeout: 30_000 });
  await p.getByLabel("Email", { exact: true }).fill(EMAIL); await p.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await p.getByRole("button", { name: "Next", exact: true }).click();
  await p.locator('[data-step="code"]').waitFor({ timeout: 30_000 });
  let inside = false;
  for (let attempt = 0; attempt < 2; attempt++) { await p.locator("[data-code-field]").fill(await freshCode()); await p.keyboard.press("Enter"); if (await p.locator("[data-account]").first().waitFor({ timeout: 30_000 }).then(() => true, () => false)) { inside = true; break; } }
  ok("signed in as the firm's Owner", inside);
  if (!inside) throw new Error("not signed in");

  // 1. Before.
  await p.goto(`${BASE}/settings/billing`); await p.locator("[data-billing-summary]").waitFor({ timeout: 30_000 });
  const before = await summary(); await snap("before");
  ok(`1 before: Plan and billing opens (${before.slice(0, 160)})`, true);
  ok("1 before: no untrue \"Sign in again\" / \"trial has not started\" on the page", !/sign in again|trial has not started/i.test(await p.locator("body").innerText()));

  // 2. Choose: the card button (Admin's primary, Owner's outline); the address panel first if the firm has none.
  const card = p.locator("[data-stripe=card]");
  if (!(await card.count())) { ok("2 choose: the page offers a button to Stripe", false, (await p.locator("[data-card-payments-off]").count()) ? await p.locator("[data-card-payments-off]").innerText() : "no card button"); throw new Error("no way to Stripe"); }
  await snap("choose");
  await Promise.all([p.waitForURL(/checkout\.stripe\.com/, { timeout: 60_000 }), card.click()]);

  // 3. Stripe test-mode Checkout, the published test card.
  ok("3 Stripe: the page is Stripe's TEST-mode Checkout (cs_test_ in the address)", /checkout\.stripe\.com\/.*cs_test_/.test(p.url()), p.url());
  if (!/cs_test_/.test(p.url())) throw new Error("not a test-mode Checkout: no card typed");
  await p.locator("#cardNumber").waitFor({ timeout: 60_000 });   // Stripe's hosted fields (their ids are Stripe's, not an API: check on the first run)
  await p.locator("#cardNumber").fill(TEST_CARD.number); await p.locator("#cardExpiry").fill(TEST_CARD.expiry); await p.locator("#cardCvc").fill(TEST_CARD.cvc);
  if (await p.locator("#billingName").count()) await p.locator("#billingName").fill(TEST_CARD.name);
  if (await p.locator("#billingPostalCode").count()) await p.locator("#billingPostalCode").fill(TEST_CARD.postal);
  await p.screenshot({ path: join(OUT, `${String(++n).padStart(2, "0")}-stripe-test-checkout.png`), fullPage: true, mask: [p.locator("#email"), p.getByText(EMAIL)] });   // the test card shows; the user's email (Stripe may prefill it) is masked
  await Promise.all([p.waitForURL(new RegExp(`^${escapeRegExp(BASE)}/settings/billing`), { timeout: 120_000 }), p.locator("[data-testid=hosted-payment-submit-button], .SubmitButton").first().click()]);

  // 4. After: the page's own words (card saved, or not billed through Stripe yet), never the return link alone.
  await p.locator("[data-billing-summary]").waitFor({ timeout: 30_000 });
  const done = await p.getByText("Stripe confirmed your card.").or(p.locator("[data-card-no-subscription]")).first().waitFor({ timeout: 70_000 }).then(() => true, () => false);
  const after = await summary(); await snap("after");
  ok(`4 after: back in the app, the page says what Stripe did (${after.slice(0, 160)})`, done);
} catch (e) {
  ok(`the walk stopped: ${String(e).slice(0, 200)}`, false);
} finally {
  await ctx.close(); await browser.close();   // the video is written on close
  // A failed film is never kept (as the sign-in film, staging-walk break M1): a stop can leave a screen no film should show.
  if (fails) for (const f of readdirSync(OUT)) if (f.endsWith(".webm")) rmSync(join(OUT, f));
}
console.log(`\nfilm: ${fails ? `${fails} step(s) failed` : "all steps passed"} · output ${OUT}`);
process.exit(fails ? 1 : 0);
