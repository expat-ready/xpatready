// R1.5-PROOF, the browser half (Lead 98, 12:3x IST; the founder: no compromise on quality, no founder clicks for proofs).
// deploy-smoke.sh check 8 proves the server half; this walk proves the page, in a real Chromium against staging, with a
// CDP virtual authenticator (WebAuthn.enable, then addVirtualAuthenticator: ctap2, internal, resident key, user
// verification on and verified), as the smoke staff user. .github/workflows/staging-walk.yml runs it after each
// successful deploy on main and by hand (main only), with the staging role's credentials, and keeps the screenshots.
// The steps, each a PASS or (report only while WALK_GATE is "warn") a WARN, with a screenshot:
//   1. sign in on our page: email, password, Next, the authenticator code (made here, RFC 6238), Home;
//   2. My account › Profile › Add a passkey: "Passkey added." and one more in the list;
//   2b. QA-1059: the decoy probe, no browser: the passkey start for the smoke user's email and for 4 unknown Sample
//      emails, compared (tests/lib/passkey-decoy-probe.ts; one INFO line records a real start's keys and timeout);
//   3. Sign out: the sign-in card;
//   4. email, then Sign in with a passkey: Home, with no password and no code;
//   4b. QA-1078: reloaded, still signed in (the refresh answers' status and refusal code printed, never a token);
//      from step 4's PASS until step 6's own Remove, a stop FAILS the run whatever WALK_GATE says (Lead 4 on #6509);
//   5. QA-1075: a case opened from the case list, reloaded, and the same case in a new page: each reaches the case page
//      (its questionnaire read answers 200, never 403) and never shows "Sign in first";
//   6. Profile › Remove on that passkey: "Passkey removed.", the list as it started; also in a finally (with a new
//      password sign-in when needed), so the account ends as it started.
// Only the passkey this walk added is removed: the newest in the list, and only when the list holds exactly one more than
// before the add; otherwise it says so and removes nothing.
// Input: the URL as the one argument; xr/staging/SMOKE_STAFF_TOTP's JSON {email, password, totpKey} on stdin (never a
// command line, never a file). Settings: SMOKE_INSECURE=1 (staging has a self-signed certificate: a SKIP); WALK_SHOTS,
// the screenshots' folder (default var/staging-walk). Nothing printed holds the email, the password, the key, a code or a
// token; every screenshot masks the inputs, the signed-in name (the header's and Profile's Name row) and any text holding
// the email. US$0, never calls a model.
// The deploy's smoke test (deploy-smoke.sh checks 6 and 8) signs in as the same user, and a deploy that fails check 6 is
// rolled back; this walk's sign-ins and sign-outs would end its session or spend its code (#6448 review, finding 2). So
// the workflow walks only while no deploy run is open, and here every sign-in and sign-out starts within BUDGET_MS of the
// start: a deploy started after that check reaches its smoke test about 5 minutes after its staging job starts, later
// still after its build (deploy run 48735643375: staging job 07:23:42, smoke 07:28:56). Past the budget the walk stops
// and says what it left, rather than sign in again. SMOKE_INSECURE=1 (a self-signed certificate) is a SKIP: browsers
// refuse passkeys behind a certificate error, so the walk would prove nothing.
// Each code is from a 30-second step later than any used before this walk started or by it (Cognito takes a code once),
// so it waits up to 30 seconds before each sign-in with a code.
//   aws secretsmanager get-secret-value --secret-id xr/staging/SMOKE_STAFF_TOTP --query SecretString --output text \
//     | tsx studio/tests/check_r15_staging_walk.ts https://staging.lab.expatready.com
// Film mode (row FILM-STAGING-SIGNIN, decision P-1039: Film 1 opens on a real staff sign-in on staging): with --film
// after the URL the walk does none of the steps above. It records one Playwright video, 1440 x 900, of a person signing
// in: /home?recording=on (IR-1's recording mode; the page drops the word from the address at once) → the sign-in card →
// the email typed → the password typed (dots, as the browser shows a password field) → Next → the authenticator code
// typed → Home, held 3 seconds → Sign out → the sign-in card. No passkey, no decoy probe, no case, no screenshot (a
// screenshot's masks would show in the video). The video is WALK_FILM/film-signin.webm (default var/staging-walk-film).
// The video shows what a person watching a real sign-in sees: the email, dots for the password, the 6-digit code (spent
// when used) and the email again under the code field; nothing printed holds any of them: a film line is fixed words
// only, never text read from the page or its address (a stop names the step and one of a few known states), never an
// error's own words, and a line scrub() would have to change is withheld whole. The film is watched from its first
// frame to its last (an observer in the page and a look every 150 ms): a password field that stops being one, the
// password anywhere in the page (text, a value, an attribute, the title; any case or spacing), or an authenticator
// set-up step or key, even for a moment, fails the film. A step that does
// not pass is a FAIL and exit 1, whatever WALK_GATE says (a secret of the wrong shape and SMOKE_INSECURE=1 too): a film
// run exists only for its video. A film that failed is deleted, never kept (break M1: a stop can show what no film
// should, such as the authenticator set-up key; the recording ends the moment that step shows). It waits (up to about
// 40 s, before the recording starts) for the start of a 30-second code step, so the code is typed without a pause on
// screen. The same budget holds. Without --film nothing changes. Test: tests/check_film_staging_signin.ts.
//   ... | tsx studio/tests/check_r15_staging_walk.ts https://staging.lab.expatready.com --film
// Phone mode (P-1080, Lead 10's addendum to the qa retest of 18 Dec; the founder's "Add phone staging walk"): with --phone
// after the URL the walk does none of the steps above. In a 390 × 844 touch browser it signs in as the smoke staff user
// (the same password, code and budget as step 1), opens Home and judges it as a person on a phone would
// (phone-look.ts: no sideways scroll, no cut or off-screen text, no overlap, controls of 24 × 24 px or more,
// focus visible, axe with no serious or critical violation), keeps one masked screenshot (phone-m5-home.png in
// WALK_SHOTS), and signs out. Moments 1-4 of P-1080 (the client link, the questionnaire, an upload, signing) are SKIP
// lines naming why staging cannot show them today (no client sign-in on staging: the client identity service's own
// words; staging-personas-2026-12-17.md); the qa lane's phone_390_moments.ts walks them on a copy. A moment
// that does not pass is a FAIL line and the run stays green (P-1080: a phone FAIL is logged and filmed on desktop, never
// blocks the take); a run that reaches no verdict (a bad secret, a self-signed staging, a sign-in that fails, past the
// budget) exits 1. Test: check_phone_staging_walk.ts. (Files named, never folder by folder: select-suites.mjs reads a
// folder beside its parent as a use of every file in it.)
//   ... | tsx studio/tests/check_r15_staging_walk.ts https://staging.lab.expatready.com --phone
import { createHmac, randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, rmSync, statSync } from "node:fs";
import { join } from "node:path";
import { chromium, type Browser, type BrowserContext, type Page } from "playwright";
import launchLib from "../acceptance/lib/launch-options.cjs";
import { compareDecoys, realShape, type Start } from "./lib/passkey-decoy-probe.ts";
import { phoneContext, phoneLook } from "./lib/phone-look.ts";

/** Report only on its first runs; "fail" once the tech lead says so. */
const WALK_GATE = "warn" as "warn" | "fail";
const arg = process.argv[2];
/** Film mode: one video of the sign-in, nothing else (the header's "Film mode"). */
const FILM = process.argv.length === 4 && process.argv[3] === "--film";
/** Phone mode: Home at 390 × 844 judged as on a phone, nothing else (the header's "Phone mode"). */
const PHONE = process.argv.length === 4 && process.argv[3] === "--phone";
if (!arg || arg.startsWith("--") || (process.argv.length !== 3 && !FILM && !PHONE)) { console.error("usage: check_r15_staging_walk.ts <url> [--film | --phone]   (the secret's JSON on stdin)"); process.exit(2); }
const base = new URL(arg);
if (base.protocol !== "https:" && !["localhost", "127.0.0.1"].includes(base.hostname)) { console.error("check_r15_staging_walk: the URL must be HTTPS"); process.exit(2); }
const BASE = base.origin;
if (process.env.SMOKE_INSECURE === "1" && FILM) { console.log("FAIL  film: staging has a self-signed certificate (STAGING_SELF_SIGNED=1): a film of a certificate warning is no film; nothing was opened and nobody signed in"); process.exit(1); }
if (process.env.SMOKE_INSECURE === "1" && PHONE) { console.log("FAIL  phone: staging has a self-signed certificate (STAGING_SELF_SIGNED=1): no verdict; nothing was opened and nobody signed in"); process.exit(1); }
if (process.env.SMOKE_INSECURE === "1") { console.log("SKIP  walk: staging has a self-signed certificate (STAGING_SELF_SIGNED=1), and browsers refuse passkeys behind a certificate error: nothing to prove"); process.exit(0); }
/** Every sign-in and sign-out starts within this time from the start (the deploy's smoke test, above). */
const BUDGET_MS = 240_000, STARTED = Date.now();
const inBudget = () => Date.now() - STARTED < BUDGET_MS;
const SHOTS = process.env.WALK_SHOTS || join(import.meta.dirname, "..", "var", "staging-walk");
if (!FILM) mkdirSync(SHOTS, { recursive: true });

let bad = 0, hard = 0;
const pass = (w: string) => console.log(`PASS  walk: ${w}`);
const warn = (w: string) => { bad++; console.log(WALK_GATE === "fail" ? `FAIL  walk: ${w}` : `WARN  walk: ${w} (report only, R1.5-PROOF: never fails the run yet)`); };
/** QA-1078 (Lead 4 on #6509): a stop in the passkey session (from its sign-in until its own Remove) fails the run,
 *  whatever WALK_GATE says. */
let inPasskey = false;
const stop = (w: string) => { if (!inPasskey) return warn(w); hard++; console.log(`FAIL  walk: ${w} (QA-1078: a stop in the passkey session fails the run)`); };

// ------------------------------------------------------------------ the secret and the code
const raw = await new Promise<string>((resolve) => { const c: Buffer[] = []; process.stdin.on("data", (d) => c.push(d)); process.stdin.on("end", () => resolve(Buffer.concat(c).toString("utf8"))); });
const secret = ((): { email?: unknown; password?: unknown; totpKey?: unknown } | null => { try { return JSON.parse(raw); } catch { return null; } })();
function unbase32(s: string): Buffer | null {
  const A = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"; let bits = 0, v = 0; const out: number[] = [];
  for (const ch of s.replace(/[\s=]/g, "").toUpperCase()) { const i = A.indexOf(ch); if (i < 0) return null; v = ((v << 5) | i) & 0xffff; bits += 5; if (bits >= 8) { bits -= 8; out.push((v >> bits) & 255); } }
  return out.length ? Buffer.from(out) : null;
}
const EMAIL = typeof secret?.email === "string" ? secret.email : "", PASSWORD = typeof secret?.password === "string" ? secret.password : "";
const KEY = typeof secret?.totpKey === "string" ? unbase32(secret.totpKey) : null;
if (FILM && (!EMAIL || !PASSWORD || !KEY || KEY.length > 64 || EMAIL.length < 6 || PASSWORD.length < 6)) { console.log("FAIL  film: the secret on stdin is not a JSON object with the text fields email and password (6 characters or more each) and a base32 totpKey: nothing was opened and nobody signed in"); process.exit(1); }
if (PHONE && (!EMAIL || !PASSWORD || !KEY || KEY.length > 64)) { console.log("FAIL  phone: the secret on stdin is not a JSON object with the text fields email, password and a base32 totpKey: no verdict, nobody signed in"); process.exit(1); }
if (!EMAIL || !PASSWORD || !KEY || KEY.length > 64) { warn("the secret on stdin is not a JSON object with the text fields email, password and a base32 totpKey"); process.exit(WALK_GATE === "fail" ? 1 : 0); }
function totp(key: Buffer, step: number) {
  const c = Buffer.alloc(8); c.writeBigUInt64BE(BigInt(step));
  const h = createHmac("sha1", key).update(c).digest(), o = h[h.length - 1] & 15;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}
let lastStep = Math.floor(Date.now() / 30_000);   // any code of this step may have been used already (the deploy's checks 6 and 8)
async function freshCode() {
  for (;;) {
    const now = Date.now() / 1000, step = Math.floor(now / 30);
    if (step > lastStep && now % 30 < 25) { lastStep = step; return totp(KEY!, step); }
    await new Promise((r) => setTimeout(r, Math.max(200, ((step + 1) * 30 - now) * 1000 + 300)));
  }
}

// ------------------------------------------------------------------ the browser
const browser: Browser = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
const errors: string[] = [];
async function newContext(): Promise<BrowserContext> {
  return browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "light", reducedMotion: "reduce", ignoreHTTPSErrors: process.env.SMOKE_INSECURE === "1" });
}
let shot = 0;
/** A screenshot with every input, the signed-in name and any text holding the email masked. */
async function snap(p: Page, name: string) {
  shot++;
  await p.screenshot({ path: join(SHOTS, `${String(shot).padStart(2, "0")}-${name}.png`), fullPage: true,
    mask: [p.locator("input"), p.locator("[data-staff-name]"), p.locator("[data-account] dd").first(), p.getByText(EMAIL)] }).catch(() => undefined);
}
async function authenticator(p: Page) {
  const cdp = await p.context().newCDPSession(p);
  await cdp.send("WebAuthn.enable", { enableUI: false });
  const { authenticatorId } = await cdp.send("WebAuthn.addVirtualAuthenticator", { options: { protocol: "ctap2", transport: "internal", hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true } });
  return { count: async () => (await cdp.send("WebAuthn.getCredentials", { authenticatorId })).credentials.length };
}
const signedIn = (p: Page) => p.locator("[data-account]").first().waitFor({ timeout: 30_000 }).then(() => true, () => false);
const errorText = async (p: Page) => ((await p.locator("[data-sign-in-error]").count()) ? (await p.locator("[data-sign-in-error]").innerText()).trim().slice(0, 200) : "");
/** Email, password, Next, the code: signed in (one retry with the next step's code if the first is refused). */
async function passwordSignIn(p: Page): Promise<boolean> {
  if (!inBudget()) { warn(`sign-in: past the walk's ${BUDGET_MS / 1000}-second budget, so no new sign-in (a deploy's smoke test could be signing in as this user)`); return false; }
  await p.goto(`${BASE}/account`);
  await p.getByRole("heading", { name: "Sign in to your firm" }).waitFor({ timeout: 30_000 });
  await p.getByLabel("Email", { exact: true }).fill(EMAIL); await p.getByLabel("Password", { exact: true }).fill(PASSWORD);
  await p.getByRole("button", { name: "Next", exact: true }).click();
  const step = await Promise.race([p.locator('[data-step="code"]').waitFor({ timeout: 30_000 }).then(() => "code"), p.locator('[data-step="set-up"]').waitFor({ timeout: 30_000 }).then(() => "set-up")]).catch(() => "none");
  if (step !== "code") { warn(`sign-in: after the password the page showed step '${step}', not the code step${(await errorText(p)) ? `: ${await errorText(p)}` : ""}`); return false; }
  for (const attempt of [1, 2]) {
    const code = await freshCode();
    if (!inBudget()) { warn(`sign-in: past the walk's ${BUDGET_MS / 1000}-second budget while waiting for a fresh code, so no code was sent`); return false; }
    await p.locator("[data-code-field]").fill(code); await p.keyboard.press("Enter");
    if (await signedIn(p)) return true;
    if (attempt === 2) warn(`sign-in: the authenticator code was refused twice${(await errorText(p)) ? `: ${await errorText(p)}` : ""}`);
  }
  return false;
}
const profileItems = (p: Page) => p.locator("[data-passkeys] [data-passkey-item]");
/** Profile with its passkey list loaded (an item or the "none" line), not its loading state. */
async function openProfile(p: Page) { await p.goto(`${BASE}/account`); await p.locator("[data-passkeys] [data-passkey-item], [data-passkeys] [data-passkey-none]").first().waitFor({ timeout: 30_000 }); }
/** Removes the newest passkey when the list holds exactly `before` + 1; true when it then holds `before`. */
async function removeOurs(p: Page, before: number, how: string): Promise<boolean> {
  await openProfile(p);
  const n = await profileItems(p).count();
  if (n !== before + 1) { (how ? warn : stop)(`clean-up${how}: the list holds ${n} passkey(s), ${before} before the add, so this walk's own could not be told apart and nothing was removed: check the smoke staff user's passkeys in My account › Profile`); return false; }
  await profileItems(p).nth(n - 1).getByRole("button", { name: /^Remove / }).click();
  const confirm = p.getByRole("dialog", { name: "Remove this passkey?" });
  await confirm.waitFor({ timeout: 15_000 });
  await confirm.getByRole("button", { name: "Remove passkey" }).click();
  const done = await p.locator('[data-passkey-said="removed"]').waitFor({ timeout: 30_000 }).then(() => true, () => false);
  await p.waitForFunction((k) => document.querySelectorAll("[data-passkeys] [data-passkey-item]").length === k, before, { timeout: 15_000 }).catch(() => undefined);
  const left = await profileItems(p).count();
  await snap(p, `removed${how.replace(/\W+/g, "-")}`);
  if (done && left === before) { pass(`removed the passkey this walk added (Profile › Remove: "Passkey removed."${how}): the list holds ${left}, as it started`); return true; }
  (how ? warn : stop)(`clean-up${how}: Remove did not finish ("${(await p.locator("[data-passkey-result]").innerText().catch(() => "")).trim().slice(0, 160)}"; the list holds ${left}, ${before} before the add)`);
  return false;
}

/** QA-1078: what the page shows when a step stops (the path, and which known state is on it), never a value of the
 *  person's: the account and list errors' words are the page's own sentences. */
async function pageState(q: Page): Promise<string> {
  const has = async (sel: string) => (await q.locator(sel).count()) > 0;
  const words = async (sel: string) => ((await q.locator(sel).first().innerText().catch(() => "")) || "").trim().replace(/\s+/g, " ").slice(0, 120);
  const seen: string[] = [`at ${new URL(q.url()).pathname.replace(/[0-9a-f-]{36}/g, "<id>")}`];
  if (await q.getByRole("heading", { name: "Sign in to your firm" }).count()) seen.push("the sign-in card");
  if (await has("[data-restoring]")) seen.push("Checking who is signed in");
  if (await has("[data-loading]")) seen.push("Loading your account");
  if (await q.getByText("Could not load your account").count()) seen.push("the account error");
  if (await has("[data-account]")) seen.push("the account");
  if (await has("[data-passkeys]")) seen.push("the passkey section");
  if (await has("[data-passkey-list-loading]")) seen.push("Loading your passkeys");
  if (await has("[data-passkey-list-error]")) seen.push(`the passkey list error ("${await words("[data-passkey-list-error] p")}")`);
  return seen.join("; ");
}

/** QA-1059: the decoy probe (tests/lib/passkey-decoy-probe.ts), report only like the other steps. Review r1: decoys are
 *  asked before the first real start too (a server task copies a real start's shape into later decoys, passkey-door.ts,
 *  so only those show the port's own decoyOptions; on staging a deploy smoke test may already have started one there);
 *  one untimed warm-up call first, so the connection's set-up counts against no answer; 3 real starts for a true median;
 *  every call stops after 10 s, and the probe after 30 s or at the walk's budget, so step 3 onward and the clean-up keep
 *  their time. */
async function probeDecoys() {
  const began = Date.now(), left = () => Date.now() - began < 30_000 && inBudget();
  const ask = async (email: string): Promise<Start> => {
    const t = performance.now();
    const r = await fetch(`${BASE}/api/platform/session/passkey/start`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email }), signal: AbortSignal.timeout(10_000) });
    const body = await r.json().catch(() => null) as { options?: unknown } | null;
    return { status: r.status, ms: performance.now() - t, options: body?.options ?? null };
  };
  const unknown = () => `qa1059-decoy-${randomUUID().slice(0, 12)}@example.com`;
  try {
    await fetch(`${BASE}/api/health/ready`, { signal: AbortSignal.timeout(10_000) }).then((r) => r.arrayBuffer()).catch(() => undefined);
    const real: Start[] = [], decoys: Start[] = [];
    for (const kind of ["decoy", "decoy", "real", "decoy", "decoy", "real", "real"] as const) {
      if (!left()) { warn(`QA-1059 decoy on the pool: stopped after ${Math.round((Date.now() - began) / 1000)} s (30 s or the walk's budget), ${real.length} real and ${decoys.length} decoy answer(s): not compared`); return; }
      if (kind === "real") real.push(await ask(EMAIL)); else decoys.push(await ask(unknown()));
    }
    console.log(`INFO  walk: QA-1059 a real start's options on the pool: ${realShape(real.find((s) => s.status === 200)?.options ?? real[0].options)} (answers ${real.map((s) => s.status).join(", ")})`);
    for (const f of compareDecoys(real, decoys)) (f.ok ? pass : warn)(`QA-1059 decoy on the pool: ${f.line}`);
    for (const f of compareDecoys(real, decoys.slice(0, 2), 2)) if (!f.line.startsWith("answer time")) (f.ok ? pass : warn)(`QA-1059 decoy before any real start in this walk: ${f.line}`);
  } catch (e) { warn(`QA-1059 decoy on the pool: the probe stopped: ${String((e as Error)?.message ?? e).split("\n")[0].slice(0, 160)}`); }
}

// ------------------------------------------------------------------ film mode (FILM-STAGING-SIGNIN, P-1039)
/** The sign-in as a film: see the header's "Film mode". Returns the exit code. */
async function film(): Promise<number> {
  const OUT = process.env.WALK_FILM || join(import.meta.dirname, "..", "var", "staging-walk-film"), FILE = join(OUT, "film-signin.webm");
  const SIZE = { width: 1440, height: 900 };
  const typed: string[] = [EMAIL, PASSWORD];   // and every code made: none may reach a printed line
  // A backstop only (film lines are fixed words): a line holding a value, or its address form, is withheld whole and
  // fails the film (break r2 n3: a line with a part replaced tells the part by elimination).
  let failed = 0;
  const say = (w: string) => { if (typed.some((v) => w.includes(v) || w.includes(encodeURIComponent(v)))) { failed++; console.log("FAIL  film: a line was withheld (it held a secret value)"); } else console.log(w); };
  const ok = (w: string) => say(`PASS  film: ${w}`);
  const fail = (w: string) => { failed++; say(`FAIL  film: ${w}`); };
  const end = async () => { await browser.close().catch(() => undefined); say(failed ? `staging film: ${failed} step(s) did not pass against ${BASE}: no film to use` : `staging film: recorded against ${BASE}: ${FILE}`); return failed ? 1 : 0; };
  const gap = launchLib.videoGap();
  if (gap) { fail(`${gap}: nothing was opened and nobody signed in`); return end(); }
  mkdirSync(OUT, { recursive: true });
  // Off the film: wait for the start of a code step later than any used before this walk, so the code is typed at once.
  for (;;) {
    const now = Date.now() / 1000, step = Math.floor(now / 30);
    if (step > lastStep && now % 30 < 8) break;
    await new Promise((r) => setTimeout(r, Math.max(200, ((step + 1) * 30 - now) * 1000 + 300)));
  }
  const ctx = await browser.newContext({ viewport: SIZE, colorScheme: "light", ignoreHTTPSErrors: false, recordVideo: { dir: OUT, size: SIZE } });
  // The watch inside the page (break r2 n1, n2), from before its first script: an authenticator set-up step or key that
  // appears, or a field that was a password field and is not one now, even for a moment, is remembered.
  // (Script text, not functions: tsx's compiler adds a helper to a function that the page does not have.)
  await ctx.addInitScript({ content: `(() => {
    const look = () => {
      if (document.querySelector('[data-step="set-up"], [data-set-up-key]')) window.xrFilmSaw = window.xrFilmSaw || "set-up";
      for (const e of document.querySelectorAll("input")) { if (e.type === "password") e.xrWasPassword = true; else if (e.xrWasPassword) window.xrFilmSaw = window.xrFilmSaw || "password"; }
    };
    new MutationObserver(look).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ["type", "data-step", "data-set-up-key"] });
    document.addEventListener("DOMContentLoaded", look);
  })();` });
  const q = await ctx.newPage(), video = q.video();
  const pageErrors: number[] = [];
  q.on("pageerror", () => pageErrors.push(1));
  const hold = (ms: number) => q.waitForTimeout(ms);
  const card = () => q.getByRole("heading", { name: "Sign in to your firm" }).waitFor({ timeout: 30_000 });
  /** Which known state the page is in: fixed words, never the page's own text or its address (break m2). */
  const state = async () => {
    const has = async (sel: string) => (await q.locator(sel).count().catch(() => 0)) > 0;
    return (await has("[data-home]")) ? "Home" : (await has('[data-step="set-up"]')) ? "the authenticator set-up step" : (await has('[data-step="code"]')) ? `the code step${(await has("[data-sign-in-error]")) ? ", with a refusal" : ""}`
      : (await q.getByRole("heading", { name: "Sign in to your firm" }).count().catch(() => 0)) ? `the sign-in card${(await has("[data-sign-in-error]")) ? ", with a refusal" : ""}` : "another page";
  };
  /** What the film must never show, now or (the page's own watch) at any moment before: "password" when a password
   *  field stopped being one or the password is anywhere in the page but a password field (text, a value, a placeholder
   *  or any attribute, the title; any case, any spacing), "set-up" for an authenticator set-up step or key; else "". */
  const LOOK = `(pw) => {
    if (window.xrFilmSaw) return window.xrFilmSaw;
    if (document.querySelector('[data-step="set-up"], [data-set-up-key]')) return "set-up";
    const fold = (t) => String(t).toLowerCase().replace(/\\s+/g, ""), f = fold(pw);
    // the page's HTML without a password field's own value attribute (React writes a controlled field's value there; the
    // browser still draws dots: review r2 finding 4); every other attribute, and any other field's value, counts
    const copy = document.documentElement.cloneNode(true);
    for (const i of copy.querySelectorAll('input[type="password"]')) i.removeAttribute("value");
    if ([copy.outerHTML, document.body ? document.body.innerText : "", document.title].some((t) => fold(t).includes(f))) return "password";
    for (const i of document.querySelectorAll("input, textarea")) if (i.type !== "password" && fold(i.value).includes(f)) return "password";
    return "";
  }`;
  // As an expression through the browser's own protocol (no eval in the page, so the page's content policy cannot blind it).
  const look = () => q.evaluate<string>(`(${LOOK})(${JSON.stringify(PASSWORD)})`);
  let saw = "", watching = true;
  /** Looked at every 150 ms for the whole film; a set-up step ends the recording at once. */
  /** A step's own look (`must`) that cannot read the page fails the film: a blind watch proves nothing. */
  const seen = async (must = false) => { if (!saw && watching) { const r = await look().catch(() => (must ? "blind" : "")); saw ||= r; if (saw === "set-up") { watching = false; await ctx.close().catch(() => undefined); } } return saw; };
  const watch = setInterval(() => { void seen(); }, 150);
  const SAW: Record<string, string> = { password: "the page showed the password in clear, or a password field stopped being one", "set-up": "the page showed an authenticator set-up step or key; the recording was ended at once", blind: "the watch could not look at the page, so nothing says the film shows only a sign-in" };
  let at = "opening the sign-in page", inSession = false;
  try {
    if (!inBudget()) throw new Error("budget");
    await q.goto(`${BASE}/home?recording=on`);
    await card();
    const recording = await q.evaluate(() => { try { return localStorage.getItem("xr-demo-recording") === "on" && !new URL(location.href).searchParams.has("recording"); } catch { return false; } });
    if (!recording) { at = "turning recording mode on (?recording=on, IR-1)"; throw new Error("recording"); }
    ok("the staff sign-in page, at 1440 x 900 with recording mode on (IR-1); the address no longer says so");
    await hold(1_500);
    at = "typing the email";
    const email = q.getByLabel("Email", { exact: true }), password = q.getByLabel("Password", { exact: true });
    await email.click(); await email.pressSequentially(EMAIL, { delay: 55 });
    await hold(400);
    at = "typing the password";
    if ((await password.getAttribute("type")) !== "password") throw new Error("not a password field");   // dots, or nothing is typed
    await password.click(); await password.pressSequentially(PASSWORD, { delay: 55 });
    if ((await password.getAttribute("type")) !== "password" || (await seen(true))) throw new Error("watch");
    await hold(700);
    if ((await password.getAttribute("type")) !== "password" || (await seen(true))) throw new Error("watch");
    at = "pressing Next";
    await q.getByRole("button", { name: "Next", exact: true }).click();
    inSession = true;   // from here a session may exist
    const next = await Promise.race([q.locator('[data-step="code"]').waitFor({ timeout: 30_000 }).then(() => "code"), q.locator('[data-step="set-up"]').waitFor({ timeout: 30_000 }).then(() => "set-up")]).catch(() => "none");
    if (next === "set-up") { saw ||= "set-up"; watching = false; await ctx.close().catch(() => undefined); throw new Error("watch"); }
    if (next !== "code") throw new Error("timeout");
    if (await seen(true)) throw new Error("watch");
    ok("the email and the password typed (the password shows as dots), Next: the code step");
    await hold(900);
    at = "typing the authenticator code";
    let home = false;
    for (const attempt of [1, 2]) {
      const code = await freshCode();
      typed.push(code);
      if (!inBudget()) throw new Error("budget");
      const field = q.locator("[data-code-field]");
      await field.click(); await field.fill(""); await field.pressSequentially(code, { delay: 90 });
      await hold(500);
      await q.keyboard.press("Enter");
      home = await q.locator("[data-home]").first().waitFor({ timeout: attempt === 1 ? 20_000 : 30_000 }).then(() => true, () => false);
      if (home) break;
    }
    at = "reaching Home after the code";
    if (!home) throw new Error("no home");
    if (await seen(true)) throw new Error("watch");
    await q.waitForLoadState("networkidle", { timeout: 10_000 }).catch(() => undefined);
    ok("the authenticator code typed: Home");
    await hold(3_000);   // the film's pause on Home
    if (await seen(true)) throw new Error("watch");
    at = "signing out";
    if (!inBudget()) throw new Error("budget");
    await q.getByRole("button", { name: "Sign out" }).click({ timeout: 15_000 });
    // SIGNIN-LANDING (R1.80): Sign out opens the front door; a browser still holding a sign-in mark hands / on to /home's
    // sign-in card (IR-12 BR-1). Either is signed out with no page kept.
    await q.locator("[data-door-sign-in]").first().or(q.getByRole("heading", { name: "Sign in to your firm" })).first().waitFor({ timeout: 30_000 });
    inSession = false;
    await hold(1_000);
    if (await seen(true)) throw new Error("watch");
    ok("Home held 3 seconds, then Sign out: the front door or the sign-in card");
  } catch (e) {
    // never an error's own words (Playwright's call log can quote what was typed): the step, the kind, a known state
    const kind = e instanceof Error && e.message === "budget" ? `past the walk's ${BUDGET_MS / 1000}-second budget` : e instanceof Error && (e.name === "TimeoutError" || e.message === "timeout") ? "timed out" : "stopped";
    if (!saw) fail(`${at}: ${kind} (the page shows ${await state().catch(() => "nothing readable")})`);
  } finally {
    await seen();   // one last look before the recording ends
    watching = false; clearInterval(watch);
    if (saw) fail(`keeping the film to a sign-in (stopped while ${at}): ${SAW[saw] ?? "the page showed what no film should"}`);
    // as the walk: past the budget the session is left to run out
    if (inSession && inBudget()) await q.getByRole("button", { name: "Sign out" }).click({ timeout: 10_000 }).catch(() => undefined);
    await ctx.close().catch(() => undefined);   // ends the recording
  }
  if (pageErrors.length) fail(`${pageErrors.length} page error(s) during the film`); else ok("no page error in the film");
  // A film that failed is never kept (break M1): only a film whose every step passed is saved.
  const saved = video && !failed ? await video.saveAs(FILE).then(() => true, () => false) : false;
  if (video) await video.delete().catch(() => undefined);
  if (saved && existsSync(FILE) && statSync(FILE).size > 0) ok(`one video, ${SIZE.width} x ${SIZE.height}: film-signin.webm (${Math.round(statSync(FILE).size / 1024)} kB)`);
  else {
    if (!failed) fail("the video was not saved");
    for (const f of readdirSync(OUT)) if (f.endsWith(".webm")) rmSync(join(OUT, f), { force: true });
    fail("the recording was deleted: a film that failed is never kept");
  }
  return end();
}
if (FILM) process.exit(await film());

// ------------------------------------------------------------------ phone mode (P-1080)
/** Home on a phone: see the header's "Phone mode". Returns the exit code: 1 only when no verdict was reached. */
async function phone(): Promise<number> {
  const say = (w: string) => console.log(w);
  for (const [m, what] of [["M1", "the client opens the client link"], ["M2", "the questionnaire, filled and saved"], ["M3", "a document upload"], ["M4", "signing"]] as const)
    say(`SKIP  phone: ${m} ${what}: not on staging today (no client can sign in there: client sign-in is not set up on the AWS copy); walked on a copy by the qa lane's phone_390_moments.ts`);
  const ctx = await phoneContext(browser, { ignoreHTTPSErrors: false });
  const q = await ctx.newPage(); q.on("pageerror", (e) => errors.push(String(e).slice(0, 160)));
  let verdict = false, inSession = false;
  try {
    // passwordSignIn reports its own stop through warn(); here a stop is no verdict, so it is said again as a FAIL
    if (!(await passwordSignIn(q))) { say("FAIL  phone: M5 staff Home on a phone: the sign-in at 390 × 844 did not reach the signed-in page (the WARN line above says where it stopped): no verdict"); return 1; }
    inSession = true;
    await q.goto(`${BASE}/home`);
    const home = await q.locator("main h1").first().filter({ hasText: /^Home$/ }).waitFor({ timeout: 30_000 }).then(() => true, () => false);
    if (!home) { say("FAIL  phone: M5 staff Home on a phone: signed in, but /home showed no \"Home\" heading in 30 seconds: no verdict"); await snap(q, "phone-m5-home"); return 1; }
    verdict = true;
    const look = await phoneLook(q);
    await snap(q, "phone-m5-home");
    const facts = `sideways scroll ${look.hscroll} px; focus ${look.focus}; axe serious ${look.axe.length}`;
    say(look.pass ? `PASS  phone: M5 staff Home on a phone (390 × 844): ${facts}` : `FAIL  phone: M5 staff Home on a phone (390 × 844): ${look.problems.join("; ")} (${facts}); report only (P-1080: filmed on desktop, logged as a bug)`);
    return 0;
  } catch (e) {
    say(`FAIL  phone: M5 staff Home on a phone: stopped (${String((e as Error)?.message ?? e).split("\n")[0].slice(0, 160)})${verdict ? "" : ": no verdict"}`);
    return verdict ? 0 : 1;
  } finally {
    if (inSession && inBudget()) await q.getByRole("button", { name: "Sign out" }).first().click({ timeout: 10_000 }).catch(() => undefined);
    await browser.close().catch(() => undefined);
    if (errors.length) say(`INFO  phone: page errors: ${errors.slice(0, 3).join(" | ")}`);
    say(verdict ? `staging phone walk: a verdict for M5 against ${BASE}; M1-M4 not on staging today` : `staging phone walk: no verdict against ${BASE}`);
  }
}
if (PHONE) process.exit(await phone());

let before = -1, added = false, removed = false;
const ctx = await newContext();
const p = await ctx.newPage();
p.on("pageerror", (e) => errors.push(String(e).slice(0, 160)));
try {
  const va = await authenticator(p);
  // 1. password and code
  if (!(await passwordSignIn(p))) throw new Error("stop");
  await openProfile(p);
  before = await profileItems(p).count();
  pass(`signed in on our page with the password and an authenticator code; Profile lists ${before} passkey(s) before this walk`);
  await snap(p, "signed-in-profile");

  // 2. Add a passkey
  await p.locator("[data-passkeys]").getByRole("button", { name: "Add a passkey" }).click();
  const said = await Promise.race([p.locator('[data-passkey-said="added"]').waitFor({ timeout: 45_000 }).then(() => "added"), p.locator('[data-passkey-said]:not([data-passkey-said="added"])').waitFor({ timeout: 45_000 }).then(() => "other")]).catch(() => "nothing");
  added = said === "added" || (await va.count()) > 0;
  await p.waitForFunction((k) => document.querySelectorAll("[data-passkeys] [data-passkey-item]").length === k, before + 1, { timeout: 15_000 }).catch(() => undefined);
  await snap(p, "passkey-added");
  if (said !== "added" || (await profileItems(p).count()) !== before + 1) { warn(`Add a passkey: the page said ${said === "nothing" ? "nothing in 45 seconds" : `"${(await p.locator("[data-passkey-result]").innerText().catch(() => "")).trim().slice(0, 160)}"`}; the list holds ${await profileItems(p).count()}, ${before} before`); throw new Error("stop"); }
  pass(`My account › Profile › Add a passkey: "Passkey added.", one on the virtual authenticator, ${before + 1} in the list`);

  // 2b. QA-1059 (BR-5 on the real pool): while the smoke user has this walk's passkey, POST session/passkey/start for its
  //     email (a real start), for 4 unknown Sample emails (decoys), and for its email again; the probe compares their
  //     option keys and order, rpId, timeout, userVerification, challenge length and allowCredentials item keys, and the
  //     answer times. No session needed, no sign-in made (the attempts are left to expire); 6 of the address's 25 tries.
  //     Printed: key names, rpId, timeout, counts and times only, never a challenge, a credential id or an email.
  await probeDecoys();

  // 3. Sign out
  if (!inBudget()) { warn(`Sign out: past the walk's ${BUDGET_MS / 1000}-second budget, so the passkey steps were not tried`); throw new Error("stop"); }
  await p.getByRole("button", { name: "Sign out" }).click();
  // SIGNIN-LANDING (R1.80): Sign out opens the front door (its "Sign in" opens the card), or /home's card (IR-12 BR-1).
  const door = p.locator("[data-door-sign-in]").first(), cardHeading = p.getByRole("heading", { name: "Sign in to your firm" });
  const out = await door.or(cardHeading).first().waitFor({ timeout: 30_000 }).then(async () => {
    if (await door.isVisible().catch(() => false)) await door.click();   // the front door: its Sign in opens the card
    return cardHeading.waitFor({ timeout: 30_000 }).then(() => true, () => false);
  }, () => false);
  await snap(p, "signed-out");
  if (!out || (await p.locator("[data-account]").count())) { warn("Sign out: the front door and its sign-in card did not come"); throw new Error("stop"); }
  pass("signed out: the front door, then the sign-in card");

  // 4. Sign in with a passkey. Its session's sign-in time is whole seconds and the sign-out's revocation milliseconds, so a
  //    sign-in in the same second as the sign-out would be refused (identity/service.ts; #6442 review r1): wait past it.
  await p.waitForTimeout(2_200);
  if (!inBudget()) { warn(`Sign in with a passkey: past the walk's ${BUDGET_MS / 1000}-second budget, so not tried`); throw new Error("stop"); }
  await p.getByLabel("Email", { exact: true }).fill(EMAIL);
  await p.getByRole("button", { name: "Sign in with a passkey" }).click();
  const home = await signedIn(p);
  await snap(p, "passkey-signed-in");
  if (!home) { warn(`Sign in with a passkey: not signed in${(await errorText(p)) ? `: ${await errorText(p)}` : ""}`); throw new Error("stop"); }
  pass("email, then Sign in with a passkey: signed in, My account shows the account (no password, no code)");
  inPasskey = true;

  // 4b. QA-1078: reloaded, still signed in. A full load keeps no token in the page (AG1-D20 (6)): it asks POST
  //     /api/platform/session/refresh with the HttpOnly cookie, which for a passkey session refreshes through the
  //     Passkey client. Each refresh answer's status, and a refusal's problem code, is printed (a 200's body, which holds
  //     the token, is never read).
  const refreshes: Promise<string>[] = [];
  const hearRefresh = (r: import("playwright").Response) => {
    if (r.request().method() !== "POST" || new URL(r.url()).pathname !== "/api/platform/session/refresh") return;
    const said = r.status() >= 400 ? r.json().then((b: { code?: unknown }) => (typeof b?.code === "string" ? ` ${b.code.replace(/[^A-Z_]/g, "").slice(0, 40)}` : ""), () => "") : Promise.resolve("");
    refreshes.push(said.then((c) => `${r.status()}${c}`));
  };
  p.on("response", hearRefresh);
  await p.reload();
  const still = await signedIn(p);
  await p.waitForTimeout(500);
  p.off("response", hearRefresh);
  const answers = (await Promise.all(refreshes)).join(", ") || "no refresh call";
  await snap(p, "passkey-reloaded");
  if (!still) { stop(`reloaded: not signed in after a full page load of the passkey session (refresh answered: ${answers})`); throw new Error("stop"); }
  pass(`reloaded: still signed in after a full page load of the passkey session (refresh answered: ${answers})`);

  // 5. QA-1075: the case page after a fresh load, a reload and in a new page
  await p.goto(`${BASE}/cases`);
  await p.waitForLoadState("networkidle", { timeout: 30_000 }).catch(() => undefined);
  const href = await p.locator('a[href^="/cases/"]').evaluateAll((as) => as.map((a) => a.getAttribute("href") ?? "").find((h) => /^\/cases\/[0-9a-f-]{36}(\/|$)/.test(h)) ?? null);
  const id = href ? /^\/cases\/([0-9a-f-]{36})/.exec(href)![1] : null;
  await snap(p, "case-list");
  if (!id) warn("QA-1075: the case list shows no case to open for the smoke staff user's firm (nothing to reload)");
  else {
    /** Every read of this case during the load (GET /api/runtime/cases/<id>...): at least one, none refused. */
    const visit = async (page: Page, how: () => Promise<unknown>, what: string) => {
      const reads: number[] = [];
      const hear = (r: import("playwright").Response) => { if (r.request().method() === "GET" && new URL(r.url()).pathname.startsWith(`/api/runtime/cases/${id}`)) reads.push(r.status()); };
      page.on("response", hear);
      await how();
      await page.waitForLoadState("networkidle", { timeout: 30_000 }).catch(() => undefined);
      await page.waitForTimeout(1_500);
      page.off("response", hear);
      const refused = (await page.getByText("Sign in first").count()) + (await page.getByText("Case pages need a signed-in staff member").count());
      const badReads = reads.filter((c) => c >= 400);
      const at = new URL(page.url()).pathname, onCase = at.startsWith(`/cases/${id}`), where = at.replace(id, "<id>");
      await snap(page, `case-${what.replace(/\W+/g, "-")}`);
      if (onCase && reads.length && !badReads.length && !refused) pass(`QA-1075 (${what}): the case page opens (${where}): ${reads.length} read(s) of the case, every one answered below 400, no "Sign in first"`);
      // In the passkey session a "Sign in first" means the session stopped: that fails the run (Lead 4; fresh review r4 n3);
      // a refused read or a page elsewhere stays QA-1075's own warning.
      else (refused ? stop : warn)(`QA-1075 (${what}): the page is at ${where}${onCase ? "" : ", not the case"}; ${reads.length ? `${badReads.length} of ${reads.length} read(s) of the case refused${badReads.length ? ` (${[...new Set(badReads)].join(", ")})` : ""}` : "no read of the case in 30 seconds"}${refused ? '; the page says "Sign in first"' : ""}`);
    };
    // a person clicks the case in the list (the workspace's Cases tab keeps its own place: a typed address in a tab that
    // already shows the list can land back on the list, seen on a local copy, so the address is checked after each load)
    await visit(p, () => p.locator(`a[href^="/cases/${id}"]`).first().click(), "opened from the case list");
    await visit(p, () => p.reload(), "reloaded");
    const tab = await ctx.newPage(); tab.on("pageerror", (e) => errors.push(String(e).slice(0, 160)));
    await visit(tab, () => tab.goto(`${BASE}/cases/${id}`), "the same case in a new page");
    await tab.close();
  }

  // 6. Remove it
  removed = await removeOurs(p, before, "");
  inPasskey = false;
} catch (e) {
  if (!(e instanceof Error && e.message === "stop")) {
    const state = await pageState(p).catch(() => "page state not readable");
    await snap(p, "stopped");
    stop(`stopped: ${String((e as Error)?.message ?? e).split("\n")[0].slice(0, 160)} (the page: ${state})`);
  }
} finally {
  inPasskey = false;
  if (added && !removed) {
    // a new context: the walk's own session may be gone; a fresh sign-in (step-up) removes it
    const c2 = await newContext(), q = await c2.newPage();
    try { if (await passwordSignIn(q)) removed = await removeOurs(q, before, ", after a new password sign-in"); else warn("clean-up: could not sign in to remove the passkey this walk added: it is still on the smoke staff user (remove it in My account › Profile)"); }
    catch (e) { warn(`clean-up: stopped: ${String((e as Error)?.message ?? e).split("\n")[0].slice(0, 160)}`); }
    finally { if (inBudget()) await q.getByRole("button", { name: "Sign out" }).click({ timeout: 10_000 }).catch(() => undefined); await c2.close(); }
  }
  // past the budget the session is left to run out (a sign-out ends every session of the user, the deploy's too)
  if (inBudget()) await p.getByRole("button", { name: "Sign out" }).click({ timeout: 10_000 }).catch(() => undefined);
  if (errors.length) warn(`page errors: ${errors.slice(0, 3).join(" | ")}`); else pass("no page error in the walk");
  await browser.close();
}
console.log(bad + hard ? `staging walk: ${bad + hard} step(s) did not pass against ${BASE} (${WALK_GATE === "fail" || hard ? "failed" : "report only"}${hard ? `; ${hard} in the passkey session, which fails the run (QA-1078)` : ""}); screenshots in ${SHOTS}` : `staging walk: every step passed against ${BASE}; screenshots in ${SHOTS}`);
process.exit(hard || (bad && WALK_GATE === "fail") ? 1 : 0);
