// RECORDER-ON-STAGING (R1.80; P-1045 "one version", P-1039, P-1003, P-1019, P-1047): Film 1's recorder on STAGING, as a
// real signed-in person. capture-demo.ts stays for local proofs (an isolated copy, its local sign-in and demo inbox);
// this file is the staging one and shares nothing local with it:
//  * Target: an HTTPS address only. localhost, loopback, a private or link-local address, *.localhost, *.local, a bare
//    host name and plain HTTP are refused with exit 2 before anything opens (refusedTarget).
//  * No simulated person: this file sets no header, makes no API call of its own (every request is the browser's, from
//    the page) and never writes localStorage "xr-actor". Every request the browser makes passes guard(): a local-only
//    route (/api/platform/session/local, /api/demo/*, a fake vendor page /fake-*) is aborted and fails the scene; a
//    request carrying x-actor without a signed-in session beside it (x-staff-session or x-system-session; staging
//    refuses it, core.ts refuseActorHeader) is aborted and fails the scene. The app's own case calls pair x-actor with
//    the staff session (IJ-1, web/src/lib/api.ts caseHeaders): staging accepts those, and the guard lets them through.
//  * Sign-in: scene 2 is the real staff sign-in through our own page (email, password as dots, authenticator code), as
//    FILM-STAGING-SIGNIN films it. The person is read from the secret's JSON on stdin, inside the job only (P-1003): its
//    `film` object when it has one, else its top level ({email, password, totpKey}). Nothing printed holds a value (say()
//    withholds a line that does; the screenshots mask every input and the email). An authenticator set-up step or key on
//    screen ends the recording at once and deletes the video (no film may show a key).
//  * Data: the firm the desk built by hand on staging (P-1050, P-1051; FILM_FIRM, default "Maple & Harbour"). Nothing
//    is created by database or seed: the prospect and the case are found on screen (FILM_PROSPECT, FILM_CASE: names,
//    else the first on the list), and a scene whose data is not there is FAIL with "missing: <the exact data>".
//    Scenes 3, 4 and 7 do what the firm does on film (save a conflict check, send the retainer, send a link).
//  * The client's steps (scene 5's sign link, scene 7's questions link and their codes) go through staging's real
//    portal links, read from the film mailbox (FILM_MAILBOX; the PR's Question 1 for the tech lead). Until it is set,
//    those scenes are FAIL "missing: the film mailbox".
//  * Scenes: the demo script's table (product/design/demo-script-2026-12.md), each checked by tests/demo/scene-screens.ts
//    (what the scene must end on) and IR-1's demo chrome list, recording mode on from the first page (?recording=on).
//  * No narration (a dry recording); live AI is staging's own setting, not touched here. US$0.
// Out: FILM_OUT (default studio/var/film-scenes/<stamp>): video.webm, NN-<scene>.png, capture.json. Exit 0 every scene
// PASS; 1 a scene FAIL; 2 usage or a refused target.
//   ... | tsx --tsconfig api/tsconfig.json tests/demo/capture-staging.ts https://staging.lab.expatready.com
// Test: tests/check_capture_staging.ts.
import { createHmac } from "node:crypto";
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { isIP } from "node:net";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium, type BrowserContext } from "playwright";
import launchLib from "../../acceptance/lib/launch-options.cjs";
import { askedOnce, missingScreen, sceneVerdict, scenesOf } from "./scene-screens.ts";

// ------------------------------------------------------------------ the rules the check proves (exported, pure)
/** Why this address may not be filmed, or null for an HTTPS address of a public host. */
export function refusedTarget(raw: string | undefined): string | null {
  let u: URL;
  try { u = new URL(String(raw)); } catch { return "not an address"; }
  if (u.protocol !== "https:") return "not HTTPS: staging only, never a local copy";
  const h = u.hostname.toLowerCase().replace(/^\[|\]$/g, "").replace(/\.$/, "");
  if (h === "localhost" || h.endsWith(".localhost") || h.endsWith(".local") || h.endsWith(".internal") || !h.includes(".") && !isIP(h)) return "a local host name: staging only";
  if (isIP(h) === 4) {
    const [a, b] = h.split(".").map(Number);
    if (a === 127 || a === 10 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127)) return "a loopback or private address: staging only";
  }
  if (isIP(h) === 6 && (h === "::1" || h === "::" || /^(fc|fd|fe8|fe9|fea|feb)/.test(h) || h.startsWith("::ffff:"))) return "a loopback or private address: staging only";
  return null;
}
/** Routes that exist only on a local copy (the simulated sign-in, the demo inbox and status, the fake vendor pages). */
export const LOCAL_ONLY = /\/api\/platform\/session\/local(\/|\?|$)|\/api\/demo(\/|\?|$)|\/fake-[a-z-]+(\/|\?|$)/i;
/** What is wrong with a request the browser is about to send, or null. */
export function requestFault(url: string, headers: Record<string, string>): string | null {
  let path = url; try { path = new URL(url).pathname; } catch { /* keep the text */ }
  if (LOCAL_ONLY.test(path)) return `a local-only route (${path})`;
  const h = Object.fromEntries(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v]));
  if (h["x-actor"] !== undefined && h["x-staff-session"] === undefined && h["x-system-session"] === undefined) return `x-actor without a signed-in session (${path}; staging refuses it)`;
  return null;
}
/** Every request of the context passes requestFault: a fault is aborted and remembered. */
export async function guard(ctx: BrowserContext, faults: string[]) {
  await ctx.route("**/*", (route) => {
    const r = route.request(), f = requestFault(r.url(), r.headers());
    if (f) { faults.push(f); return route.abort("blockedbyclient"); }
    return route.continue();
  });
}
/** A scene whose data is not on staging: listed, never seeded. */
export class Missing extends Error {}
const missing = (what: string): never => { throw new Missing(`missing: ${what}`); };

// ------------------------------------------------------------------ the run (only when started as a program)
const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) process.exit(await run());

async function run(): Promise<number> {
  const target = process.argv[2], why = refusedTarget(target);
  if (process.argv.length !== 3 || why) { console.log(`refused: ${why ?? "usage: capture-staging.ts <https staging address>   (the secret's JSON on stdin)"}`); return 2; }
  const BASE = new URL(target!).origin;
  const STUDIO = join(import.meta.dirname, "..", ".."), PRODUCT = join(STUDIO, "..", "..", "product");
  const FIRM = process.env.FILM_FIRM?.trim() || "Maple & Harbour";
  const PROSPECT = process.env.FILM_PROSPECT?.trim() || "", CASE = process.env.FILM_CASE?.trim() || "";
  const MAILBOX = process.env.FILM_MAILBOX?.trim() || "", CLIENT_ADDRESS = process.env.FILM_CLIENT_ADDRESS?.trim() || "";
  const STAMP = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  const OUT = process.env.FILM_OUT || join(STUDIO, "var", "film-scenes", STAMP);

  // ---- the person, from stdin (P-1003): `film` if present, else the top level
  const raw = await new Promise<string>((res) => { const c: Buffer[] = []; process.stdin.on("data", (d) => c.push(d)); process.stdin.on("end", () => res(Buffer.concat(c).toString("utf8"))); });
  const parsed = (() => { try { return JSON.parse(raw) as Record<string, unknown>; } catch { return null; } })();
  const who = (parsed && typeof parsed.film === "object" && parsed.film ? parsed.film : parsed) as { email?: unknown; password?: unknown; totpKey?: unknown } | null;
  const from = parsed && typeof parsed.film === "object" && parsed.film ? "the secret's film person" : "the secret's top-level person";
  const EMAIL = typeof who?.email === "string" ? who.email : "", PASSWORD = typeof who?.password === "string" ? who.password : "";
  const KEY = typeof who?.totpKey === "string" ? unbase32(who.totpKey) : null;
  if (EMAIL.length < 6 || PASSWORD.length < 6 || !KEY || KEY.length > 64) { console.log("FAIL  set-up: the secret on stdin is not a JSON object with text fields email and password (6 characters or more) and a base32 totpKey: nothing was opened"); return 1; }
  const typed: string[] = [EMAIL, PASSWORD];
  let withheld = 0;
  const say = (w: string) => { if (typed.some((v) => w.includes(v) || w.includes(encodeURIComponent(v)))) { withheld++; console.log("FAIL  a line was withheld (it held a secret value)"); } else console.log(w); };

  // ---- the scenes and IR-1's chrome list (read from their own files: one list each)
  const SCENES = scenesOf(readFileSync(join(PRODUCT, "design", "demo-script-2026-12.md"), "utf8"));
  const chromeSrc = readFileSync(join(STUDIO, "tests", "check_ir1_recording_browser.ts"), "utf8").match(/const CHROME: \[string, RegExp\]\[\] = \[([\s\S]*?)\n\];/)?.[1] ?? "";
  const CHROME = [...chromeSrc.matchAll(/\["([^"]+)", \/((?:\\\/|[^/])+)\/([a-z]*)\]/g)].map((m) => [m[1], new RegExp(m[2], m[3])] as [string, RegExp]);
  if (!CHROME.length || CHROME.length !== (chromeSrc.match(/\["/g) ?? []).length) { console.log("usage: IR-1's CHROME list in check_ir1_recording_browser.ts did not parse whole: update this reader"); return 2; }
  const gap = launchLib.videoGap();
  if (gap) { console.log(`usage: ${gap}`); return 2; }
  mkdirSync(OUT, { recursive: true });

  const browser = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
  const SIZE = { width: 1440, height: 900 };
  const ctx = await browser.newContext({ viewport: SIZE, locale: "en-CA", colorScheme: "light", reducedMotion: "reduce", recordVideo: { dir: OUT, size: SIZE } });
  const faults: string[] = [];
  await guard(ctx, faults);
  const p = await ctx.newPage(), video = p.video();
  let errors: string[] = [];
  p.on("pageerror", (e) => errors.push(String(e).slice(0, 200)));
  const hold = (ms = 2_500) => p.waitForTimeout(ms);
  const go = async (path: string, wait?: () => Promise<unknown>) => { await p.goto(`${BASE}${path}`); if (wait) await wait(); await hold(1_200); };
  let setUpShown = false;
  let lastStep = Math.floor(Date.now() / 30_000);   // any code of this step may have been used already
  const freshCode = async () => { for (;;) { const now = Date.now() / 1000, step = Math.floor(now / 30); if (step > lastStep && now % 30 < 25) { lastStep = step; const c = totp(KEY, step); typed.push(c); return c; } await new Promise((r) => setTimeout(r, 400)); } };

  /** The film mailbox (Question 1): the newest mail for an address, as { link, code }; none set → the scene lists it. */
  const mail = async (address: string, want: "link" | "code", ms = 30_000): Promise<string> => {
    if (!MAILBOX) missing("the film mailbox (FILM_MAILBOX is not set; Question 1 for the tech lead)");
    void address; void want; void ms;
    return missing(`a reader for the film mailbox ${MAILBOX.replace(/[^a-z0-9:/._-]/gi, "")} (Question 1 for the tech lead)`);
  };

  let prospectUrl = "", caseUrl = "";
  const steps: Record<number, () => Promise<string[]>> = {
    1: async () => {
      await go("/?recording=on", () => p.locator("main, [data-front-door]").first().waitFor({ timeout: 30_000 }));
      const pricing = p.getByRole("link", { name: /^Pricing$/ }).first();
      if (await pricing.count()) { await pricing.click(); await p.waitForURL(/\/pricing/, { timeout: 15_000 }); } else await go("/pricing");
      await hold();
      return [];
    },
    2: async () => {
      await go("/sign-up", () => p.locator("form").first().waitFor({ timeout: 30_000 })); await hold();
      await go("/home", () => p.getByRole("heading", { name: "Sign in to your firm" }).waitFor({ timeout: 30_000 }));
      const email = p.getByLabel("Email", { exact: true }), password = p.getByLabel("Password", { exact: true });
      await email.click(); await email.pressSequentially(EMAIL, { delay: 55 }); await hold(400);
      if ((await password.getAttribute("type")) !== "password") throw new Error("the password field is not a password field: nothing typed");
      await password.click(); await password.pressSequentially(PASSWORD, { delay: 55 }); await hold(700);
      await p.getByRole("button", { name: "Next", exact: true }).click();
      const next = await Promise.race([p.locator('[data-step="code"]').waitFor({ timeout: 30_000 }).then(() => "code"), p.locator('[data-step="set-up"]').waitFor({ timeout: 30_000 }).then(() => "set-up")]).catch(() => "none");
      if (next === "set-up") { setUpShown = true; throw new Error("the page showed an authenticator set-up step: the recording is ended and deleted"); }
      if (next !== "code") throw new Error("no code step after Next (the email or the password was refused)");
      let home = false;
      for (const attempt of [1, 2]) {
        const field = p.locator("[data-code-field]"); await field.click(); await field.fill(""); await field.pressSequentially(await freshCode(), { delay: 90 });
        await hold(500); await p.keyboard.press("Enter");
        home = await p.locator("[data-home]").first().waitFor({ timeout: attempt === 1 ? 20_000 : 30_000 }).then(() => true, () => false);
        if (home) break;
      }
      if (!home) throw new Error("the authenticator code did not reach Home");
      await hold(3_000);
      if (!(await p.getByText(FIRM, { exact: true }).first().isVisible().catch(() => false))) missing(`the signed-in firm "${FIRM}" (${from} signed in to another firm)`);
      return [`signed in through our own page as ${from} (password, authenticator code): Home of ${FIRM}; sign-up shown, not submitted`];
    },
    3: async () => {
      await go("/front-office/pipeline", () => p.locator("main").first().waitFor({ timeout: 30_000 }));
      await p.locator('a[href*="/front-office/prospects/"]').first().waitFor({ timeout: 30_000 }).catch(() => undefined);
      const card = PROSPECT ? p.getByText(PROSPECT, { exact: true }).first() : p.locator('a[href*="/front-office/prospects/"]').first();
      if (!(await card.count())) missing(PROSPECT ? `the prospect "${PROSPECT}" on ${FIRM}'s pipeline` : `a prospect on ${FIRM}'s pipeline`);
      await hold(); await card.click(); await p.waitForURL(/\/front-office\/prospects\//, { timeout: 15_000 }); prospectUrl = new URL(p.url()).pathname; await hold();
      const panel = p.locator("[data-conflict-panel]"); await panel.waitFor({ timeout: 30_000 });
      if (await panel.getByText(/No conflict/).count()) { await hold(); return ["the prospect's conflict check already reads \"No conflict\" (an earlier run): shown, not saved again"]; }
      await panel.getByRole("button", { name: "Run a check" }).click({ timeout: 30_000 });
      const check = p.getByRole("dialog", { name: "Run a conflict check" }); await check.locator("[data-searched]").waitFor({ timeout: 15_000 }); await hold(1_500);
      await check.getByLabel("No conflict").check(); await check.getByRole("button", { name: "Save check" }).click(); await check.waitFor({ state: "detached", timeout: 15_000 });
      await hold();
      return ["conflict check \"No conflict\" saved through the page"];
    },
    4: async () => {
      if (!prospectUrl) missing("the prospect of scene 3");
      await go(prospectUrl);
      const prepare = p.locator("[data-retainer-card]").getByRole("button", { name: "Prepare retainer" });
      if (!(await prepare.waitFor({ timeout: 30_000 }).then(() => true, () => false))) missing(`"Prepare retainer" on the prospect (its retainer exists already, or ${FIRM} has no retainer template)`);
      await prepare.click();
      const prep = p.getByRole("dialog", { name: "Prepare retainer" });
      const rep = prep.getByLabel("Representative");
      if (!(await rep.locator("option:not([value=''])").first().waitFor({ state: "attached", timeout: 30_000 }).then(() => true, () => false))) missing(`a representative in ${FIRM}`);
      await rep.selectOption({ index: 1 }); await hold(800);
      const tpl = prep.getByLabel("Template"), first = tpl.locator("option:not([value=''])").first();
      if (!(await first.waitFor({ state: "attached", timeout: 30_000 }).then(() => true, () => false))) missing(`an active retainer template in ${FIRM}`);
      const used = (await first.textContent())?.trim() ?? ""; await tpl.selectOption({ label: used }); await hold(800);
      await prep.getByRole("button", { name: "Prepare retainer" }).click();
      await p.waitForURL(/\/front-office\/retainers\//, { timeout: 15_000 }); await hold(3_000);
      await p.locator("[data-check-and-send]").click(); const s = p.getByRole("dialog", { name: /^Send to .* to sign$/ }); await s.waitFor({ timeout: 15_000 }); await hold(2_000);
      await s.getByRole("button", { name: /^Send to / }).click(); await p.locator("[data-retainer-status]").filter({ hasText: "Sent" }).waitFor({ timeout: 15_000 }); await hold();
      return [`retainer prepared from the template "${used}" and sent through the page`];
    },
    5: async () => {
      const link = await mail("the prospect's address", "link");
      await p.goto(new URL(new URL(link).pathname + new URL(link).hash, BASE).toString());
      await p.getByRole("button", { name: "Send me a code" }).waitFor({ timeout: 30_000 }); await hold(3_000);
      await p.getByRole("button", { name: "Send me a code" }).click();
      const box = p.getByLabel(/code/i).first(); await box.waitFor({ timeout: 15_000 }); await box.fill(await mail("the prospect's address", "code")); await hold(800);
      await p.getByRole("button", { name: "Confirm code" }).click();
      await p.getByText(/Agree to sign electronically/).first().waitFor({ timeout: 15_000 }); await hold(3_500);
      return ["the client's signing link from the film mailbox, its emailed code: step 2"];
    },
    6: async () => {
      await go("/cases", () => p.locator("main").first().waitFor({ timeout: 30_000 }));
      await p.locator('a[href^="/cases/"]').first().waitFor({ timeout: 30_000 }).catch(() => undefined);
      const link = CASE ? p.getByRole("link", { name: CASE }).first() : p.locator('a[href^="/cases/"]').first();
      if (!(await link.count())) missing(CASE ? `the case "${CASE}" in ${FIRM}'s Cases` : `a case in ${FIRM}'s Cases`);
      await link.click(); await p.waitForURL(/\/cases\/[^/]+$/, { timeout: 15_000 }); caseUrl = new URL(p.url()).pathname;
      await p.locator("[data-case-section]").first().waitFor({ timeout: 60_000 }); await hold(3_000);
      return [];
    },
    7: async () => {
      if (!caseUrl) missing("the case of scene 6");
      if (!MAILBOX || !CLIENT_ADDRESS) missing("the film mailbox and its address (FILM_MAILBOX, FILM_CLIENT_ADDRESS; Question 1 for the tech lead)");
      const inbox = async (a: string) => { const link = await mail(a, "link", 1_000).catch(() => ""); const code = await mail(a, "code", 1_000).catch(() => ""); return [...(link ? [{ kind: "link", link }] : []), ...(code ? [{ kind: "code", body: `code is ${code.slice(0, 3)} ${code.slice(3)}` }] : [])]; };
      return askedOnce(p, { base: BASE, family: caseUrl.split("/").pop()!, hold, inbox, address: CLIENT_ADDRESS });
    },
    8: async () => {
      if (!caseUrl) missing("the case of scene 6");
      await go(`${caseUrl}#forms`, () => p.locator("#forms").waitFor({ timeout: 60_000 }));
      await p.locator("#forms").scrollIntoViewIfNeeded(); await hold(4_000);
      return [];
    },
    9: async () => {
      const w = p.locator("[data-prepared-reviewed]").first();
      if (!(await w.waitFor({ timeout: 30_000 }).then(() => true, () => false))) missing("Submission's \"Prepared by · Reviewed by\" on the case (no filing prepared and reviewed yet)");
      await w.evaluate((e) => e.scrollIntoView({ block: "center" })); await hold(4_000);
      return [];
    },
    10: async () => {
      await p.locator("#review").scrollIntoViewIfNeeded(); await hold(2_000);
      const sub = p.locator("[data-submission]").first();
      if (!(await sub.waitFor({ timeout: 30_000 }).then(() => true, () => false))) missing("a Submission section with a filing on the case");
      await sub.scrollIntoViewIfNeeded(); await hold(3_500);
      return [];
    },
    11: async () => {
      await go("/trust", () => p.getByRole("heading").first().waitFor({ timeout: 30_000 })); await hold(3_000);
      await go("/platform/trust", () => p.getByRole("button", { name: /Verify now/ }).first().waitFor({ timeout: 30_000 }));
      await p.getByRole("button", { name: /Verify now/ }).first().click(); await hold(4_000);
      return [];
    },
    12: async () => {
      await p.setContent(`<!doctype html><html lang="en"><body style="margin:0;display:grid;place-items:center;height:100vh;font-family:system-ui,sans-serif;background:#0f172a;color:#f8fafc">
        <main style="max-width:880px;text-align:center"><p style="display:inline-block;border:2px solid #fbbf24;color:#fbbf24;border-radius:999px;padding:6px 18px;font-weight:600;letter-spacing:.04em">Concept: not built</p>
        <h1 style="font-size:52px;margin:28px 0 16px">Next: AI workers</h1>
        <p style="font-size:24px;line-height:1.5;color:#cbd5e1">The Set-up co-pilot drafts a pathway; a person approves every step, inside the same guardrails.</p></main></body></html>`);
      await hold(5_000);
      return ["a title card, no app screen"];
    },
  };

  type Result = { n: number; scene: string; verdict: "PASS" | "FAIL"; path: string; notes: string[]; shot: string };
  const results: Result[] = [];
  let code = 0;
  const pathOf = () => { try { return new URL(p.url()).pathname; } catch { return ""; } };
  const scenesMatch = SCENES.length > 0 && SCENES.every((s) => steps[s.n]) && SCENES.length === Object.keys(steps).length;
  if (!scenesMatch) { say(`FAIL  the script's scenes (${SCENES.map((s) => s.n).join(", ")}) and this recorder's steps (${Object.keys(steps).join(", ")}) differ`); code = 1; }
  else for (const s of SCENES) {
    if (setUpShown) break;
    errors = []; const before = faults.length;
    let notes: string[] = [], failed = "";
    try { notes = await steps[s.n](); } catch (e) { failed = e instanceof Missing ? e.message : `step stopped: ${e instanceof Error && e.name === "TimeoutError" ? "timed out" : String(e instanceof Error ? e.message : e).split("\n")[0].slice(0, 160)}`; }
    if (setUpShown) break;
    const text = await p.evaluate(() => document.body.innerText).catch(() => "");
    const chrome = CHROME.filter(([, re]) => re.test(text)).map(([w]) => w);
    const shot = `${String(s.n).padStart(2, "0")}-${s.scene.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}.png`;
    await p.screenshot({ path: join(OUT, shot), mask: [p.locator("input"), p.getByText(EMAIL)] }).catch(() => undefined);
    const gone = await missingScreen(p, s.n, failed ? 1_000 : 10_000);
    const blocked = faults.slice(before);
    const verdict = blocked.length ? "FAIL" : sceneVerdict({ failed, chrome, errors, missing: gone });
    if (verdict === "FAIL") code = 1;
    const all = [...(failed ? [failed] : []), ...blocked.map((f) => `blocked: ${f}`), ...(gone && !failed ? [gone] : []), ...(chrome.length ? [`demo chrome: ${chrome.join(", ")}`] : []), ...(errors.length ? [`page errors: ${errors.length}`] : []), ...notes];
    results.push({ n: s.n, scene: s.scene, verdict, path: pathOf(), notes: all, shot });
    say(`${verdict}  scene ${s.n} ${s.scene}${verdict === "FAIL" ? ` — ${all.slice(0, 4).join("; ") || "failed"}` : ""}`);
  }
  await p.getByRole("button", { name: "Sign out" }).click({ timeout: 5_000 }).catch(() => undefined);   // off the film's end: the session is not left open
  await ctx.close();
  await browser.close();
  if (setUpShown || withheld) {
    code = 1;
    for (const f of readdirSync(OUT)) if (/\.(webm|png)$/.test(f)) rmSync(join(OUT, f), { force: true });
    if (video) await video.delete().catch(() => undefined);
    say(`FAIL  the recording and the screenshots were deleted: ${setUpShown ? "an authenticator set-up step was on screen" : "a printed line held a secret value"}`);
  } else if (video) { await video.saveAs(join(OUT, "video.webm")); await video.delete(); }
  writeFileSync(join(OUT, "capture.json"), JSON.stringify({ row: "RECORDER-ON-STAGING", target: BASE, firm: FIRM, signedInAs: from, at: new Date().toISOString(), viewport: "1440x900", recordingMode: "on", narration: "none (dry recording)", mailbox: MAILBOX ? "set" : "not set (Question 1)", blocked: faults, scenes: results, verdict: code ? "FAIL" : "PASS" }, null, 2));
  say(`${code ? "FAIL" : "PASS"}  ${results.filter((r) => r.verdict === "PASS").length} of ${SCENES.length} scenes on ${BASE}; out: ${OUT}`);
  return code;
}

function unbase32(s: string): Buffer | null {
  const A = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"; let bits = 0, v = 0; const out: number[] = [];
  for (const ch of s.replace(/[\s=]/g, "").toUpperCase()) { const i = A.indexOf(ch); if (i < 0) return null; v = ((v << 5) | i) & 0xffff; bits += 5; if (bits >= 8) { bits -= 8; out.push((v >> bits) & 255); } }
  return out.length ? Buffer.from(out) : null;
}
function totp(key: Buffer, step: number) {
  const c = Buffer.alloc(8); c.writeBigUInt64BE(BigInt(step));
  const h = createHmac("sha1", key).update(c).digest(), o = h[h.length - 1] & 15;
  return String((h.readUInt32BE(o) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}
