// RECORDER-ON-STAGING (R1.80; P-1045 "one version", P-1039, P-1003, P-1019, P-1047): Film 1's recorder on STAGING, as a
// real signed-in person. capture-demo.ts stays for local proofs (an isolated copy, its local sign-in and demo inbox);
// this file is the staging one and shares nothing local with it:
//  * Target: an HTTPS address only. localhost, loopback, a private or link-local address, *.localhost, *.local, a bare
//    host name and plain HTTP are refused with exit 2 before anything opens (refusedTarget), and so is a public name
//    that resolves to one of them (refusedResolved, review r1 N2).
//  * No simulated person: this file sets no header, makes no API call of its own (every request is the browser's, from
//    the page) and never writes localStorage "xr-actor". Every request the browser makes passes guard(): a local-only
//    route (/api/platform/session/local, /api/demo/*, a fake vendor page /fake-*) is aborted and fails the scene; a
//    request carrying x-actor without a signed-in session beside it (x-staff-session or x-system-session; staging
//    refuses it, core.ts refuseActorHeader) is aborted and fails the scene. The app's own case calls pair x-actor with
//    the staff session (IJ-1, web/src/lib/api.ts caseHeaders): staging accepts those, and the guard lets them through.
//    One exception, review r1 I1: the app's own probe GET /api/demo/status (lib/api.ts useDemoOn, on every load: "is
//    this a local copy?") is aborted too but is no fault: the app reads a failed probe as staging's 404, so the screen
//    is the same; the probes are counted in capture.json.
//  * Sign-in: scene 2 is the real staff sign-in through our own page (email, password as dots, authenticator code), as
//    FILM-STAGING-SIGNIN films it. The person is read from the secret's JSON on stdin, inside the job only (P-1003): its
//    `film` object when it has one, else its top level ({email, password, totpKey}). Nothing printed holds a value (say()
//    withholds a line that does, and capture.json is checked the same way). Film mode's watch (check_r15_staging_walk.ts)
//    runs for the whole film (review r1 I2): an authenticator set-up step or key, a password field that stops being one,
//    or the password anywhere in the page ends the recording at once and deletes it. The video and screenshots are
//    recorded in a private temporary folder and moved to the output folder only at the end of a run whose sign-in
//    passed and whose watch saw nothing; a crash or a cancelled job leaves nothing there to upload. A failed sign-in
//    (scene 2) stops the run: the later scenes are not filmed. Screenshots carry no masks (a mask is drawn into the
//    page, so it would show in the video, review r1 N3).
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
//  * Line 29 (Lead 8, 17 Dec): every live connection is filmed before → Connect → after (scenes 2.1 the sign-up email by
//    Amazon SES, 2.2 Google Calendar connected and its busy times blocking a slot, 2.3 the Gmail mailbox connected, 3.1
//    the lead's email filed on their page, 3.2 a booking in Google Calendar with its Meet link, 5.1 Stripe's test-mode
//    checkout). Saturday's real recording runs in person mode on the founder's Mac (Lead 8, 11:30 IST 17 Dec): the video
//    stays local (FILM_OUT, default studio/var/film-scenes, which git ignores), and the recording pauses at each person's
//    step and resumes on the person's key press (Enter in the terminal), once our own page is back (a press before then
//    says so and waits again; 10 minutes each). Google's sign-in and Allow screens are recorded live, not scripted: with
//    --person the browser is shown, and the person signs in and answers Google's screens (their phone included). In person mode no secret is read (the person signs in; P-1003), and the watch looks for a set-up step
//    and a password field that stops being one (it does not know the password). Without --person (the staging-walk
//    job, headless) a step that needs the person is FAIL "missing: a person on …". The caption for Google's
//    unverified-app notice is the founder's (the script's caption slot): nothing here writes it.
//  * Rehearsal (Lead 8, 11:07 IST 17 Dec; FILM_REHEARSAL=true): Friday's dry run films the staging demo firm Desk 4
//    already connected (FILM_FIRM names it; Maple & Harbour is refused, it stays unconnected for Saturday's on-camera
//    connect). Scenes 2.2 and 2.3 then film the connected state and never press Connect: every request to Google's
//    sign-in (accounts.google.com) is stopped and the scene FAILs. The Owner is the secret's `rehearsal` person when it
//    has one, else its top-level person (never the `film` person, Maple & Harbour's). Each such scene's notes say
//    "REHEARSAL" and what was not filmed (the connect itself; the before/after of busy times; the Owner's Google Calendar
//    without a person).
// Out: FILM_OUT (default studio/var/film-scenes/<stamp>): video.webm, NN-<scene>.png, capture.json. Exit 0 every scene
// PASS; 1 a scene FAIL; 2 usage or a refused target.
//   ... | tsx --tsconfig api/tsconfig.json tests/demo/capture-staging.ts https://staging.lab.expatready.com
//   tsx --tsconfig api/tsconfig.json tests/demo/capture-staging.ts https://staging.lab.expatready.com --person   (a person at the screen)
// Inputs (environment; each missing one is named by the scene that needs it): FILM_FIRM, FILM_REHEARSAL, FILM_PROSPECT, FILM_CASE, FILM_LEAD (names),
// FILM_BOOKING (the booking page's path, /book/<firm>/<type>), FILM_SIGNUP_FIRM (the new fictional firm's name: never
// invented here), FILM_MAILBOX and FILM_MAIL_DOMAIN (the film mailbox, Question 1), FILM_CLIENT_ADDRESS.
// Test: tests/check_capture_staging.ts.
import { createHmac } from "node:crypto";
import { lookup } from "node:dns/promises";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { isIP } from "node:net";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium, type BrowserContext, type Page } from "playwright";
import launchLib from "../../acceptance/lib/launch-options.cjs";
import { askedOnce, caseTab, missingScreen, sceneVerdict, scenesOf } from "./scene-screens.ts";
import shell from "../lib/shell.cjs"; // UI-SHELL-TESTS: the shell's moving parts, read in one place
const { signOutViaUserMenu } = shell;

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
/** Review r1 N2: a public name that resolves to a loopback or private address is refused too (`find` is the DNS lookup;
 *  a test passes its own). */
export async function refusedResolved(raw: string, find: (host: string) => Promise<{ address: string }[]> = (h) => lookup(h, { all: true })): Promise<string | null> {
  const first = refusedTarget(raw); if (first) return first;
  const host = new URL(raw).hostname.replace(/^\[|\]$/g, "");
  if (isIP(host)) return null;
  let found: { address: string }[];
  try { found = await find(host); } catch { return "the name does not resolve"; }
  if (!found.length) return "the name does not resolve";
  for (const a of found) if (refusedTarget(`https://${isIP(a.address) === 6 ? `[${a.address}]` : a.address}/`)) return `the name resolves to a loopback or private address (${a.address}): staging only`;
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
/** Review r1 I1: the app's own "is this a local copy?" probe (web/src/lib/api.ts useDemoOn): aborted, never a fault. */
export const isProbe = (url: string, method: string) => { try { return method === "GET" && new URL(url).pathname === "/api/demo/status"; } catch { return false; } };
/** Every request of the context passes requestFault: a fault is aborted and remembered; the probe is aborted and counted. */
export async function guard(ctx: BrowserContext, faults: string[], probes: string[] = []) {
  await ctx.route("**/*", (route) => {
    const r = route.request();
    if (isProbe(r.url(), r.method())) { probes.push("GET /api/demo/status"); return route.abort("blockedbyclient"); }
    const f = requestFault(r.url(), r.headers());
    if (f) { faults.push(f); return route.abort("blockedbyclient"); }
    return route.continue();
  });
}
// ---- film mode's watch (check_r15_staging_walk.ts film(), review r1 I2), as script text: tsx's compiler adds a helper
// to a function that the page does not have
/** In the page from before its first script: a set-up step or key, or a field that was a password field and is not one
 *  now, even for a moment, is remembered. */
export const WATCH_INIT = `(() => {
  const look = () => {
    if (document.querySelector('[data-step="set-up"], [data-set-up-key]')) window.xrFilmSaw = window.xrFilmSaw || "set-up";
    for (const e of document.querySelectorAll("input")) { if (e.type === "password") e.xrWasPassword = true; else if (e.xrWasPassword) window.xrFilmSaw = window.xrFilmSaw || "password"; }
  };
  new MutationObserver(look).observe(document, { subtree: true, childList: true, attributes: true, attributeFilter: ["type", "data-step", "data-set-up-key"] });
  document.addEventListener("DOMContentLoaded", look);
})();`;
const LOOK = `(pw) => {
  if (window.xrFilmSaw) return window.xrFilmSaw;
  if (document.querySelector('[data-step="set-up"], [data-set-up-key]')) return "set-up";
  const fold = (t) => String(t).toLowerCase().replace(/\\s+/g, ""), f = fold(pw);
  if (!f) return "";
  const copy = document.documentElement.cloneNode(true);
  for (const i of copy.querySelectorAll('input[type="password"]')) i.removeAttribute("value");
  if ([copy.outerHTML, document.body ? document.body.innerText : "", document.title].some((t) => fold(t).includes(f))) return "password";
  for (const i of document.querySelectorAll("input, textarea")) if (i.type !== "password" && fold(i.value).includes(f)) return "password";
  return "";
}`;
/** "" when the page shows nothing a film may not; "set-up", "password", or "blind" when the page cannot be read. */
export const look = (p: Page, password: string) => p.evaluate<string>(`(${LOOK})(${JSON.stringify(password)})`).catch(() => "blind");
/** Why nothing recorded may be kept, or null to keep the run (review r2 Nit 2: the recorder's one keep decision). */
export function keepRun(r: { saw: string; withheld: boolean; signInFailed: boolean; videoSaved: boolean }): string | null {
  if (r.saw === "set-up") return "an authenticator set-up step or key was on screen";
  if (r.saw === "password") return "the password showed in clear, or a password field stopped being one";
  if (r.saw === "google") return "a rehearsal reached Google's sign-in (by a redirect)";
  if (r.saw) return "the watch could not read the page, so nothing says the film shows only what it may";
  if (r.withheld) return "a printed line held a secret value";
  if (r.signInFailed) return "the sign-in did not pass";
  if (!r.videoSaved) return "the video was not saved";
  return null;
}
/** A run's private folder: kept files go to `out` only when `keep`; the folder is removed either way. */
export function settle(tmp: string, out: string, keep: boolean): string[] {
  const moved: string[] = [];
  if (keep) for (const f of readdirSync(tmp)) if (/^(video\.webm|\d{2}-[a-z0-9-]+\.png)$/.test(f)) { copyFileSync(join(tmp, f), join(out, f)); moved.push(f); }
  rmSync(tmp, { recursive: true, force: true });
  return moved;
}
/** Rehearsal (Lead 8, 17 Dec): why this rehearsal may not run, or null. A rehearsal names its firm, and never the film's. */
export const FILM_FIRM_DEFAULT = "Maple & Harbour";
export function refusedRehearsal(rehearsal: boolean, firm: string | undefined): string | null {
  if (!rehearsal) return null;
  const f = String(firm ?? "").trim();
  if (!f) return "a rehearsal names the connected demo firm (FILM_FIRM)";
  const fold = (t: string) => t.toLowerCase().replace(/\s+/g, "");   // review r3 Nit 2: "Maple&Harbour" is the same firm
  if (fold(f) === fold(FILM_FIRM_DEFAULT)) return `a rehearsal never films ${FILM_FIRM_DEFAULT}: it stays unconnected for Saturday's on-camera connect`;
  return null;
}
/** Google's sign-in, which a rehearsal never opens: a request to it is stopped and remembered as a fault. A route sees
 *  only the first address of a redirect chain (review r3 Important 1), so every request the context makes, each hop of
 *  a redirect included, is looked at too: one that reaches Google's sign-in is a fault, and `stop` ends the recording. */
export const GOOGLE_SIGN_IN = /^https:\/\/accounts\.google\.com\//i;
export async function rehearsalGuard(ctx: BrowserContext, faults: string[], stop: () => void = () => undefined) {
  const fault = "a rehearsal reached Google's sign-in (it never presses Connect)";
  await ctx.route(GOOGLE_SIGN_IN, (route) => { faults.push(fault); return route.abort("blockedbyclient"); });
  ctx.on("request", (r) => { if (GOOGLE_SIGN_IN.test(r.url()) && r.redirectedFrom()) { faults.push(`${fault}, by a redirect`); stop(); } });
}
/** The person's key press (person mode): true on the next line typed in `input` (Enter), false after `ms`. */
export function nextKey(input: NodeJS.ReadableStream, ms: number): Promise<boolean> {
  return new Promise((res) => {
    const done = (v: boolean) => { clearTimeout(t); input.removeListener("data", on); input.pause(); res(v); };
    const on = () => done(true), t = setTimeout(() => done(false), Math.max(0, ms));
    input.once("data", on); input.resume();
  });
}
/** A scene whose data is not on staging: listed, never seeded. */
export class Missing extends Error {}
const missing = (what: string): never => { throw new Missing(`missing: ${what}`); };

// ------------------------------------------------------------------ the run (only when started as a program)
const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) process.exit(await run());

async function run(): Promise<number> {
  const args = process.argv.slice(2), PERSON = args.includes("--person"), plain = args.filter((a) => a !== "--person");
  // the rehearsal's firm first: an environment rule, no network
  const REHEARSAL = /^(1|true)$/i.test(process.env.FILM_REHEARSAL?.trim() ?? "");
  const rehearsalWhy = refusedRehearsal(REHEARSAL, process.env.FILM_FIRM);
  if (rehearsalWhy) { console.log(`refused: ${rehearsalWhy}`); return 2; }
  // review r3 Important 1: a rehearsal is the job's (no person); with a person a Google page could ask for a sign-in
  if (REHEARSAL && PERSON) { console.log("refused: a rehearsal runs without --person (the job's dry run on the connected demo firm)"); return 2; }
  const target = plain[0], usage = plain.length !== 1 || plain[0].startsWith("--");
  const why = refusedTarget(target) ?? (usage ? null : await refusedResolved(target!));
  if (usage || why) { console.log(`refused: ${why ?? "usage: capture-staging.ts <https staging address> [--person]   (without --person: the secret's JSON on stdin)"}`); return 2; }
  const BASE = new URL(target!).origin;
  const STUDIO = join(import.meta.dirname, "..", ".."), PRODUCT = join(STUDIO, "..", "..", "product");
  const FIRM = process.env.FILM_FIRM?.trim() || FILM_FIRM_DEFAULT;
  const PROSPECT = process.env.FILM_PROSPECT?.trim() || "", CASE = process.env.FILM_CASE?.trim() || "";
  const MAILBOX = process.env.FILM_MAILBOX?.trim() || "", CLIENT_ADDRESS = process.env.FILM_CLIENT_ADDRESS?.trim() || "";
  const MAIL_DOMAIN = process.env.FILM_MAIL_DOMAIN?.trim() || "", LEAD = process.env.FILM_LEAD?.trim() || "";
  const BOOKING = process.env.FILM_BOOKING?.trim() || "", SIGNUP_FIRM = process.env.FILM_SIGNUP_FIRM?.trim() || "";
  const STAMP = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  const OUT = process.env.FILM_OUT || join(STUDIO, "var", "film-scenes", STAMP);

  // ---- the person, from stdin (P-1003): `film` if present, else the top level
  const raw = PERSON ? "{}" : await new Promise<string>((res) => { const c: Buffer[] = []; process.stdin.on("data", (d) => c.push(d)); process.stdin.on("end", () => res(Buffer.concat(c).toString("utf8"))); });
  const parsed = (() => { try { return JSON.parse(raw) as Record<string, unknown>; } catch { return null; } })();
  // a rehearsal signs in as the secret's `rehearsal` person (else the top level), never the `film` person (Maple & Harbour's)
  const pick = REHEARSAL ? "rehearsal" : "film", own = parsed && typeof parsed[pick] === "object" && parsed[pick] ? parsed[pick] : null;
  const who = (own ?? parsed) as { email?: unknown; password?: unknown; totpKey?: unknown } | null;
  const from = PERSON ? "the person at the screen" : own ? `the secret's ${pick} person` : "the secret's top-level person";
  const EMAIL = typeof who?.email === "string" ? who.email : "", PASSWORD = typeof who?.password === "string" ? who.password : "";
  const KEY = typeof who?.totpKey === "string" ? unbase32(who.totpKey) : null;
  if (!PERSON && (EMAIL.length < 6 || PASSWORD.length < 6 || !KEY || KEY.length > 64)) { console.log("FAIL  set-up: the secret on stdin is not a JSON object with text fields email and password (6 characters or more) and a base32 totpKey: nothing was opened"); return 1; }
  const typed: string[] = [EMAIL, PASSWORD, typeof who?.totpKey === "string" ? who.totpKey : ""].filter(Boolean);   // review r3 Nit 3: the key's text too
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
  const TMP = mkdtempSync(join(tmpdir(), "film-scenes-"));   // the recording and screenshots until the run is known clean

  const browser = await chromium.launch(launchLib.chromiumOptions({ headless: !PERSON }));
  const SIZE = { width: 1440, height: 900 };
  const ctx = await browser.newContext({ viewport: SIZE, locale: "en-CA", colorScheme: "light", reducedMotion: "reduce", recordVideo: { dir: TMP, size: SIZE } });
  const faults: string[] = [], probes: string[] = [];
  await guard(ctx, faults, probes);
  await ctx.addInitScript({ content: WATCH_INIT });
  const p = await ctx.newPage(), video = p.video();
  /** What the watch saw ("" nothing): looked at every 150 ms for the whole film; anything ends the recording at once. */
  let saw = "", watching = true;
  // registered last, so Playwright asks it first; a redirect to Google's sign-in ends the recording (nothing is kept)
  if (REHEARSAL) await rehearsalGuard(ctx, faults, () => { if (!saw) { saw = "google"; watching = false; void ctx.close().catch(() => undefined); } });
  // `must` (film mode's, review r2 Nit 1): after a scene and at the end the page must be readable (one retry after
  // 500 ms, a page may be between documents); a blind look there keeps nothing. The 150 ms look may miss a moment.
  const seen = async (must = false) => {
    if (!saw && watching) {
      let r = await look(p, PASSWORD);
      if (r === "blind" && must) { await new Promise((res) => setTimeout(res, 500)); r = await look(p, PASSWORD); }
      if (r && (r !== "blind" || must)) { saw = r; watching = false; await ctx.close().catch(() => undefined); }
    }
    return saw;
  };
  const watch = setInterval(() => { void seen(); }, 150);
  let errors: string[] = [];
  p.on("pageerror", (e) => errors.push(String(e).slice(0, 200)));
  const hold = (ms = 2_500) => p.waitForTimeout(ms);
  const go = async (path: string, wait?: () => Promise<unknown>) => { await p.goto(`${BASE}${path}`); if (wait) await wait(); await hold(1_200); };
  let lastStep = Math.floor(Date.now() / 30_000);   // any code of this step may have been used already
  const freshCode = async () => { for (;;) { const now = Date.now() / 1000, step = Math.floor(now / 30); if (step > lastStep && now % 30 < 25) { lastStep = step; const c = totp(KEY!, step); typed.push(c); return c; } await new Promise((r) => setTimeout(r, 400)); } };

  /** The film mailbox (Question 1): the newest mail for an address, as { link, code }; none set → the scene lists it. */
  const mail = async (address: string, want: "link" | "code", ms = 30_000): Promise<string> => {
    if (!MAILBOX) missing("the film mailbox (FILM_MAILBOX is not set; Question 1 for the tech lead)");
    void address; void want; void ms;
    return missing(`a reader for the film mailbox ${MAILBOX.replace(/[^a-z0-9:/._-]/gi, "")} (Question 1 for the tech lead)`);
  };

  /** Line 29: a step only a person does (Google's sign-in and Allow screens, Google Calendar). In person mode (Lead 8,
   *  11:30 IST: Saturday's recording, on the founder's Mac) the recording pauses and resumes on the person's key press
   *  (Enter in this terminal), once `done` holds (our own page is back); a press before then says so and waits again; 10
   *  minutes in all. In the job it is the scene's missing data. */
  const needPerson = (what: string) => { if (!PERSON) missing(`a person on ${what} (recorded live with --person; nobody connects ${FILM_FIRM_DEFAULT} before Sat 19)`); };
  const forPerson = async (what: string, done: () => Promise<boolean>) => {
    needPerson(what);
    say(`PAUSE  ${what}: finish it in the browser, then press Enter here to resume the film (up to 10 minutes)`);
    for (const end = Date.now() + 600_000; Date.now() < end;) {
      if (!(await nextKey(process.stdin, end - Date.now()))) break;
      if (await done().catch(() => false)) { say(`RESUME  ${what}: done`); return; }
      say(`WAIT  ${what} is not finished yet (our own page is not back): finish it, then press Enter again`);
    }
    throw new Error(`the person did not finish ${what} within 10 minutes`);
  };
  const onBase = (re: RegExp) => { try { const u = new URL(p.url()); return u.origin === BASE && re.test(u.pathname); } catch { return false; } };
  const slotsNow = async () => (await p.locator("[data-slot]").allInnerTexts().catch(() => [] as string[])).map((t) => t.trim()).filter(Boolean);
  const address = (role: string) => `${role}.${STAMP.replace(/[^0-9]/g, "")}@${MAIL_DOMAIN}`;
  let prospectUrl = "", caseUrl = "", slotsBefore: string[] = [];
  const steps: Record<string, () => Promise<string[]>> = {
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
      if (PERSON) {
        await forPerson("the staff sign-in (the person types it)", async () => (await p.locator("[data-home]").count()) > 0);
        await hold(3_000);
        if (!(await p.getByText(FIRM, { exact: true }).first().isVisible().catch(() => false))) missing(`the signed-in firm "${FIRM}" (the person signed in to another firm)`);
        return [`signed in by the person at the screen: Home of ${FIRM}`];
      }
      const email = p.getByLabel("Email", { exact: true }), password = p.getByLabel("Password", { exact: true });
      await email.click(); await email.pressSequentially(EMAIL, { delay: 55 }); await hold(400);
      if ((await password.getAttribute("type")) !== "password") throw new Error("the password field is not a password field: nothing typed");
      await password.click(); await password.pressSequentially(PASSWORD, { delay: 55 }); await hold(700);
      await p.getByRole("button", { name: "Next", exact: true }).click();
      const next = await Promise.race([p.locator('[data-step="code"]').waitFor({ timeout: 30_000 }).then(() => "code"), p.locator('[data-step="set-up"]').waitFor({ timeout: 30_000 }).then(() => "set-up")]).catch(() => "none");
      if (next === "set-up") { saw ||= "set-up"; watching = false; await ctx.close().catch(() => undefined); throw new Error("the page showed an authenticator set-up step: the recording is ended and deleted"); }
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
    "2.1": async () => {
      if (!SIGNUP_FIRM) missing("the new fictional firm's name (FILM_SIGNUP_FIRM; never invented by the recorder)");
      if (!MAILBOX || !MAIL_DOMAIN) missing("the film mailbox and its domain (FILM_MAILBOX, FILM_MAIL_DOMAIN; Question 1 for the tech lead)");
      const to = address("signup"), pw = `Film-${STAMP.replace(/[^0-9]/g, "").slice(-8)}-${Math.random().toString(36).slice(2, 10)}`;
      typed.push(pw);
      await go("/sign-up", () => p.locator("[data-signup-submit]").waitFor({ timeout: 30_000 }));
      await p.getByLabel("Firm name").fill(SIGNUP_FIRM); await p.getByLabel("Work email").fill(to);
      await p.getByLabel("Password").pressSequentially(pw, { delay: 40 }); await hold(1_000);
      await p.locator("[data-signup-submit]").click();
      await p.getByLabel("Code from the email").waitFor({ timeout: 30_000 }); await hold(1_500);
      await p.getByLabel("Code from the email").fill(await mail(to, "code", 120_000)); await hold(800);
      await p.locator("[data-signup-confirm]").click(); await p.getByText(/^Email confirmed$/).first().waitFor({ timeout: 30_000 }); await hold(3_000);
      return ["a new fictional firm signed up through the page; its confirmation email from Amazon SES read from the film mailbox"];
    },
    "2.2": async () => {
      if (!BOOKING || !/^\/book\/[^/?#]+\/[^/?#]+$/.test(BOOKING)) missing("the booking page's path (FILM_BOOKING, /book/<firm>/<type>)");
      await go(BOOKING, () => p.locator("[data-slot]").first().waitFor({ timeout: 30_000 }));
      slotsBefore = await slotsNow();
      if (!slotsBefore.length) missing("a free time on the booking page");
      await hold(2_500);
      await go("/account/calendar", () => p.locator("[data-calendar-state]").first().waitFor({ timeout: 30_000 }));
      const state = await p.locator("[data-calendar-state]").first().getAttribute("data-calendar-state");
      if (REHEARSAL) {
        if (state !== "connected") missing(`${FIRM}'s Google Calendar connected (it reads "${state}"; Desk 4 connects the rehearsal firm)`);
        await hold(3_000);
        await go(BOOKING, () => p.locator("[data-slot]").first().waitFor({ timeout: 30_000 })); await hold(2_500);
        return [`REHEARSAL on ${FIRM}: the calendar was connected already, so its connected state is filmed; not filmed: Connect and Google's screens, and the before/after of busy times (${slotsBefore.length} time(s) offered while connected)`];
      }
      if (state !== "not-connected") missing(`Calendar not yet connected (it reads "${state}": nobody connects before Sat 19)`);
      await hold(2_000);
      needPerson("Google's sign-in and Allow screens (the calendar)");   // review r3 Nit 1: no Connect pressed in the job
      await p.locator("[data-calendar-connect]").first().click();
      await forPerson("Google's sign-in and Allow screens (the calendar)", async () => onBase(/^\/account\/calendar$/) && (await p.locator('[data-calendar-state="connected"]').count()) > 0);
      await hold(2_000);
      if (await p.locator("[data-calendar-save]").isVisible().catch(() => false)) { await p.locator("[data-calendar-save]").click(); await hold(1_500); }
      await go(BOOKING, () => p.locator("[data-slot]").first().waitFor({ timeout: 30_000 }));
      const after = await slotsNow(), gone = slotsBefore.filter((t) => !after.includes(t));
      await hold(3_000);
      if (!gone.length) missing("a Google Calendar event at a time the booking page offered (no time went after the connect)");
      return [`after the connect, ${gone.length} time(s) went from the booking page: ${gone.slice(0, 3).join(", ")}`];
    },
    "2.3": async () => {
      await go("/platform/connections", () => p.locator("[data-mailbox-connect]").first().waitFor({ timeout: 30_000 }));
      if (REHEARSAL) {
        if (!(await p.locator('[data-mailbox-status="CONNECTED"]').count())) missing(`${FIRM}'s Gmail mailbox connected (Desk 4 connects the rehearsal firm)`);
        await hold(3_500);
        return [`REHEARSAL on ${FIRM}: the mailbox was connected already, so its connected state is filmed; not filmed: Connect and Google's screens`];
      }
      if (await p.locator('[data-mailbox-status="CONNECTED"]').count()) missing("a firm with no mailbox connected yet (nobody connects before Sat 19)");
      await hold(2_000);
      await p.locator("[data-mailbox-connect]").first().click(); await hold(1_000);
      const google = p.locator("[data-mailbox-provider]").filter({ hasText: /Google|Gmail/ }).first();
      if (!(await google.count())) missing("Google offered as a mailbox provider on staging");
      needPerson("Google's sign-in and Allow screens (the mailbox)");   // review r3 Nit 1
      await google.click();
      await forPerson("Google's sign-in and Allow screens (the mailbox)", async () => onBase(/^\/platform\/connections$/) && (await p.locator('[data-mailbox-status="CONNECTED"]').count()) > 0);
      await hold(3_000);
      return ["the firm's Gmail mailbox connected through Google's own screens"];
    },
    "3.1": async () => {
      await go("/front-office/leads", () => p.locator("main").first().waitFor({ timeout: 30_000 }));
      const lead = LEAD ? p.getByRole("link", { name: LEAD }).first() : p.locator('a[href^="/front-office/leads/"]').first();
      if (!(await lead.waitFor({ timeout: 30_000 }).then(() => true, () => false))) missing(LEAD ? `the lead "${LEAD}"` : "a lead");
      await lead.click(); await p.waitForURL(/\/front-office\/leads\/[^/]+$/, { timeout: 15_000 }); await hold(2_500);
      return missing("a sender for the lead's email into the firm's Gmail (Question 1 for the tech lead): the before frame is filmed, the email is not");
    },
    "3.2": async () => {
      if (!BOOKING) missing("the booking page's path (FILM_BOOKING)");
      if (!MAIL_DOMAIN) missing("the film mailbox's domain for the client's address (FILM_MAIL_DOMAIN; Question 1)");
      if (!/\S+\s+\S+/.test(LEAD)) missing("the lead's given and family names (FILM_LEAD), who books");
      await go(BOOKING, () => p.locator("[data-slot]").first().waitFor({ timeout: 30_000 }));
      await p.locator("[data-slot]").first().click(); await hold(1_200);
      const [given, ...family] = LEAD.split(/\s+/);
      await p.getByLabel("Given names").fill(given); await p.getByLabel("Family name").fill(family.join(" "));   // the firm's fictional lead, by name
      await p.getByLabel("Email").fill(address("client")); await hold(800);
      await p.getByRole("button", { name: "Book this time" }).click();
      await p.locator('[data-public-state="booked"]').waitFor({ timeout: 30_000 });
      if (!(await p.getByText(/meet\.google\.com\//).first().waitFor({ timeout: 30_000 }).then(() => true, () => false))) missing("a Google Meet link on the booking (a booking type whose video is \"Meet or Teams (from your calendar)\")");
      await hold(3_500);
      if (REHEARSAL && !PERSON) return [`REHEARSAL on ${FIRM}: booked through the firm's page; the confirmation shows the Google Meet link; not filmed: the Owner's Google Calendar (a person shows it live on Sat 19)`];
      const back = p.url();
      await p.goto("https://calendar.google.com/calendar/r");
      await forPerson("the Owner's Google Calendar showing the booking (sign in if Google asks)", async () => /^https:\/\/calendar\.google\.com\//.test(p.url()));
      await p.goto(back); await p.locator('[data-public-state="booked"]').waitFor({ timeout: 30_000 }).catch(() => undefined); await hold(1_500);
      return ["booked through the firm's page; the confirmation shows the Google Meet link; the Owner's Google Calendar shown live"];
    },
    "5.1": async () => {
      if (!MAILBOX) missing("the film mailbox for the client's pay link (FILM_MAILBOX; Question 1)");
      const link = await mail(CLIENT_ADDRESS || address("client"), "link");
      await p.goto(new URL(new URL(link).pathname, BASE).toString()); await p.locator("[data-pay-due], [data-pay-state]").first().waitFor({ timeout: 30_000 }); await hold(2_500);
      if (!(await p.locator("[data-pay-card]").count())) missing("card payment offered on the pay page (staging's Stripe test keys, BILLING)");
      await p.locator("[data-pay-card]").first().click();
      await p.waitForURL(/^https:\/\/checkout\.stripe\.com\//, { timeout: 30_000 }); await hold(2_000);
      // Stripe's own checkout page in test mode, Stripe's public test card (Unconfirmed: the field labels are read on the first dry run)
      await p.getByLabel(/Card number/i).fill("4242 4242 4242 4242"); await p.getByLabel(/Expiration|MM \/ YY/i).fill("12 / 34"); await p.getByLabel(/CVC/i).fill("123");
      const name = p.getByLabel(/Cardholder name|Name on card/i); if (LEAD && (await name.count())) await name.fill(LEAD);
      await hold(1_000); await p.getByRole("button", { name: /^Pay/ }).click();
      await p.waitForURL(/\/money\/pay\/[^/]+\/done$/, { timeout: 60_000 }); await p.getByText(/^Payment received/).first().waitFor({ timeout: 30_000 }); await hold(3_000);
      return ["paid on Stripe's own page in test mode with Stripe's public test card: Payment received"];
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
      await caseTab(p, "submission");   // UI-9: Submission is its own tab
      const w = p.locator("[data-prepared-reviewed]").first();
      if (!(await w.waitFor({ timeout: 30_000 }).then(() => true, () => false))) missing("Submission's \"Prepared by · Reviewed by\" on the case (no filing prepared and reviewed yet)");
      await w.evaluate((e) => e.scrollIntoView({ block: "center" })); await hold(4_000);
      return [];
    },
    10: async () => {
      await caseTab(p, "review"); await p.locator("#review").scrollIntoViewIfNeeded(); await hold(2_000);   // UI-9: Review, then Submission, are tabs
      await caseTab(p, "submission");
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
  let signInFailed = false;
  const scenesMatch = SCENES.length > 0 && SCENES.every((s) => steps[s.n]) && SCENES.length === Object.keys(steps).length;
  if (!scenesMatch) { say(`FAIL  the script's scenes (${SCENES.map((s) => s.n).join(", ")}) and this recorder's steps (${Object.keys(steps).join(", ")}) differ`); code = 1; }
  else for (const s of SCENES) {
    if (saw) break;
    errors = []; const before = faults.length;
    let notes: string[] = [], failed = "";
    try { notes = await steps[s.n](); } catch (e) { failed = e instanceof Missing ? e.message : `step stopped: ${e instanceof Error && e.name === "TimeoutError" ? "timed out" : String(e instanceof Error ? e.message : e).split("\n")[0].slice(0, 160)}`; }
    if (saw || (await seen(true))) break;
    const text = await p.evaluate(() => document.body.innerText).catch(() => "");
    const chrome = CHROME.filter(([, re]) => re.test(text)).map(([w]) => w);
    const shot = `${String(s.n).padStart(2, "0")}-${s.scene.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}.png`;
    await p.screenshot({ path: join(TMP, shot) }).catch(() => undefined);
    const gone = await missingScreen(p, s.n, failed ? 1_000 : 10_000);
    const blocked = faults.slice(before);
    const verdict = blocked.length ? "FAIL" : sceneVerdict({ failed, chrome, errors, missing: gone });
    if (verdict === "FAIL") code = 1;
    const all = [...(failed ? [failed] : []), ...blocked.map((f) => `blocked: ${f}`), ...(gone && !failed ? [gone] : []), ...(chrome.length ? [`demo chrome: ${chrome.join(", ")}`] : []), ...(errors.length ? [`page errors: ${errors.length}`] : []), ...notes];
    results.push({ n: s.n, scene: s.scene, verdict, path: pathOf(), notes: all, shot });
    say(`${verdict}  scene ${s.n} ${s.scene}${verdict === "FAIL" ? ` — ${all.slice(0, 4).join("; ") || "failed"}` : ""}`);
    if (s.n === 2 && verdict === "FAIL") { signInFailed = true; say("FAIL  the sign-in (scene 2) did not pass: the later scenes are not filmed, and nothing recorded is kept"); break; }
  }
  if (!saw) await seen(true);   // one last look before the recording ends
  watching = false; clearInterval(watch);
  if (!saw) await signOutViaUserMenu(p, { timeout: 5_000 }).catch(() => undefined);   // off the film's end: the session is not left open
  await ctx.close().catch(() => undefined);   // ends the recording
  if (video && !saw && !withheld && !signInFailed) await video.saveAs(join(TMP, "video.webm")).catch(() => undefined);
  if (video) await video.delete().catch(() => undefined);   // Playwright's own file, whatever its name
  await browser.close();
  // review r1 N1: capture.json is an artifact, so it passes the same test as a printed line; review r3 Nit 3: it is
  // tested before the keep decision (the kept names are fixed file names, never a secret), so a capture.json that held a
  // secret keeps no video and no screenshot either
  const reportOf = (kept: string[]) => JSON.stringify({ row: "RECORDER-ON-STAGING", target: BASE, firm: FIRM, rehearsal: REHEARSAL, signedInAs: from, at: new Date().toISOString(), viewport: "1440x900", recordingMode: "on", narration: "none (dry recording)", mailbox: MAILBOX ? "set" : "not set (Question 1)", kept, blocked: faults, probes: probes.length, scenes: results, verdict: code ? "FAIL" : "PASS" }, null, 2);
  const holdsSecret = (t: string) => typed.some((v) => t.includes(v) || t.includes(encodeURIComponent(v)) || t.includes(JSON.stringify(v).slice(1, -1)));
  const clean = !holdsSecret(reportOf([]));
  if (!clean) { withheld++; say("FAIL  capture.json held a secret value: only its verdict is written"); }
  const verdictOfKeep = keepRun({ saw, withheld: withheld > 0, signInFailed, videoSaved: existsSync(join(TMP, "video.webm")) }), keep = verdictOfKeep === null;
  const kept = settle(TMP, OUT, keep);
  if (!keep) {
    code = 1;
    const why = verdictOfKeep;
    say(`FAIL  nothing recorded is kept (no video, no screenshot): ${why}`);
  }
  if (!clean) code = 1;
  const report = reportOf(kept);
  writeFileSync(join(OUT, "capture.json"), clean ? report : JSON.stringify({ row: "RECORDER-ON-STAGING", verdict: "FAIL", withheld: "capture.json held a secret value" }, null, 2));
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
