// RECORDER-ON-STAGING (R1.80; P-1045): the proof that Film 1's staging recorder, tests/demo/capture-staging.ts, never
// acts as a local copy. Exit 0 only when every line passes:
//  1. it refuses localhost, loopback, private addresses and plain HTTP (refusedTarget, and the recorder itself run as a
//     program: exit 2 "refused", before it reads anything or opens a browser);
//  2. it never sends x-actor and never calls /session/local: its source sets no header, makes no request of its own and
//     never writes "xr-actor"; its guard, in a real Chromium against a scratch server here, lets no local-only route
//     and no x-actor without a signed-in session leave the browser (and lets the app's own session-paired case call and a
//     plain request through);
//  3. its scenes are the demo script's 1-12, one step each;
//  4. (review r1 I1) the app's own probe GET /api/demo/status is stopped but is no fault, so a staging page that probes
//     still passes; (review r1 N2) a public name resolving to a loopback or private address is refused;
//  5. (review r1 I2) film mode's watch, in a real Chromium: an authenticator set-up step shown late, the password in the
//     page, a password field that stops being one are each seen, and a run that is not kept leaves no .webm or .png in
//     the output folder (and its private folder is gone); a kept run moves only video.webm and the scene screenshots;
//  6. (Lead 8, 11:07 IST 17 Dec) a rehearsal names its firm and never Maple & Harbour (refused as a program too, exit 2),
//     its connect scenes film the connected state and press no Connect, and its guard stops any request to Google's
//     sign-in in a real Chromium (no network: the request never leaves the browser).
// No staging, no secret, no network beyond 127.0.0.1. Run from studio/:
//   ./node_modules/.bin/tsx --tsconfig api/tsconfig.json tests/check_capture_staging.ts
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { createServer } from "node:http";
import { join } from "node:path";
import { PassThrough } from "node:stream";
import { chromium } from "playwright";
import launchLib from "../acceptance/lib/launch-options.cjs";
import { GOOGLE_SIGN_IN, guard, nextKey, isProbe, keepRun, LOCAL_ONLY, look, refusedRehearsal, refusedResolved, refusedTarget, rehearsalGuard, requestFault, settle, WATCH_INIT } from "./demo/capture-staging.ts";
import { scenesOf } from "./demo/scene-screens.ts";

const STUDIO = join(import.meta.dirname, ".."), FILE = join(STUDIO, "tests", "demo", "capture-staging.ts");
let bad = 0;
const check = (ok: boolean, what: string) => { if (!ok) bad++; console.log(`${ok ? "PASS" : "FAIL"}  R1.80 recorder on staging: ${what}`); };

// ---- 1. the target
for (const t of ["http://localhost:4400", "https://localhost", "https://LOCALHOST.:4486", "https://127.0.0.1", "https://[::1]:4400", "https://10.0.0.5", "https://192.168.1.4", "https://172.20.0.1", "https://169.254.169.254", "https://app.localhost", "https://studio", "http://staging.lab.expatready.com", "not a url", undefined])
  check(refusedTarget(t) !== null, `refuses ${t ?? "no address"} (${refusedTarget(t)})`);
check(refusedTarget("https://staging.lab.expatready.com") === null, "takes an HTTPS staging address");
for (const t of ["http://localhost:4400", "https://127.0.0.1:4486", "https://localhost", "--person http://localhost:4400", "https://127.0.0.1 --person", "--person"]) {
  const r = spawnSync(join(STUDIO, "node_modules", ".bin", "tsx"), ["--tsconfig", "api/tsconfig.json", FILE, ...t.split(" ")], { cwd: STUDIO, input: "{}", encoding: "utf8", timeout: 60_000 });
  check(r.status === 2 && /^refused: /m.test(r.stdout), `run as a program on ${t}: exit ${r.status}, "${r.stdout.trim().split("\n")[0]}"`);
}

// ---- 6a. the rehearsal's firm (Lead 8, 17 Dec): named, never Maple & Harbour; checked before the address, no network
for (const [r, f, ok] of [[false, undefined, true], [false, "Maple & Harbour", true], [true, undefined, false], [true, "  ", false], [true, "Maple & Harbour", false], [true, " maple  &  harbour ", false], [true, "MAPLE & HARBOUR", false], [true, "Maple&Harbour", false], [true, "Demo Firm", true]] as [boolean, string | undefined, boolean][])
  check((refusedRehearsal(r, f) === null) === ok, `rehearsal ${r ? "on" : "off"}, firm ${JSON.stringify(f ?? null)}: ${ok ? "runs" : `refused (${refusedRehearsal(r, f)})`}`);
for (const [firm, why, more] of [["", /names the connected demo firm/, []], ["Maple & Harbour", /never films Maple & Harbour/, []], ["Demo Firm", /a rehearsal runs without --person/, ["--person"]]] as [string, RegExp, string[]][]) {
  const r = spawnSync(join(STUDIO, "node_modules", ".bin", "tsx"), ["--tsconfig", "api/tsconfig.json", FILE, "https://staging.lab.expatready.com", ...more], { cwd: STUDIO, input: "{}", encoding: "utf8", timeout: 60_000, env: { ...process.env, FILM_REHEARSAL: "true", FILM_FIRM: firm } });
  check(r.status === 2 && why.test(r.stdout), `run as a program, rehearsal with firm ${JSON.stringify(firm)}${more.length ? " and --person" : ""}: exit ${r.status}, "${r.stdout.trim().split("\n")[0]}"`);
}

// ---- 2a. the source: no header, no request, no simulated person, nothing local
// (only the probe's own path text on isProbe's line is taken out, review r2 Nit 3: the rest of that line is scanned)
const code = readFileSync(FILE, "utf8").split("\n").filter((l) => !l.trimStart().startsWith("//")).map((l) => l.startsWith("export const isProbe = ") ? l.replace('=== "/api/demo/status"', "=== PROBE_PATH") : l).join("\n");
const forbidden: [RegExp, string][] = [
  [/xr-actor/, "writes or reads the simulated person (xr-actor)"],
  [/extraHTTPHeaders|setExtraHTTPHeaders|route\.continue\(\s*\{/, "adds or changes a header"],
  [/\bfetch\s*\(/, "makes a request of its own (fetch)"],
  [/\.request\s*\.|request\.newContext|APIRequestContext/, "makes a request of its own (Playwright's request API)"],
  [/["'`]\/api\/platform\/session\/local|["'`]\/api\/demo\//, "names a local-only route outside its guard"],
  [/isolated\.sh|demo-golden|platform-inbox|demo\/inbox|asActor/, "uses a local copy's tool or inbox"],
];
for (const [re, what] of forbidden) check(!re.test(code), `its source never ${what.replace(/^(\w+)/, (w) => w)}`);
// 7. person mode (Lead 8, 11:30 IST 17 Dec: Saturday on the founder's Mac): the film resumes on the person's key press,
// and only once our own page is back; nextKey itself with a stand-in terminal
{
  const t0 = new PassThrough(), quiet = await nextKey(t0, 150);
  const t1 = new PassThrough(), pressed = nextKey(t1, 5_000); setTimeout(() => t1.write("\n"), 50);
  const k = await pressed, late = new PassThrough(), after = nextKey(late, 5_000); late.write("\n");
  check(!quiet && k && (await after) && t1.listenerCount("data") === 0, `a key press resumes (${k}), no press times out (${!quiet}), and no listener is left behind`);
  const fp = code.match(/const forPerson = async[\s\S]*?\n {2}\};/)?.[0] ?? "";
  check(/await nextKey\(process\.stdin, /.test(fp) && fp.indexOf("await nextKey(") < fp.indexOf("await done()") && /WAIT {2}/.test(fp) && !/waitForTimeout/.test(fp), "in person mode a pause resumes on the person's key press, and only when our own page is back (a press too early says so and waits again)");
}
// 6b. a rehearsal's connect scenes (2.2, 2.3) film the connected state and return before any Connect is pressed
const rehearsalBranches = [...code.matchAll(/if \(REHEARSAL\) \{([\s\S]*?)\n {6}\}/g)].map((m) => m[1]);
check(rehearsalBranches.length === 2 && rehearsalBranches.every((b) => /\breturn \[`REHEARSAL on /.test(b) && !/connect"?\]|\.click\(|forPerson/.test(b)) && rehearsalBranches.every((b) => /missing\(/.test(b)),
  `a rehearsal's scenes 2.2 and 2.3 press no Connect, wait for no person and need the firm connected (${rehearsalBranches.length} branch(es))`);
check(/if \(REHEARSAL\) await rehearsalGuard\(ctx, faults, /.test(code) && code.indexOf("await rehearsalGuard(") > code.indexOf("await guard(ctx"), "a rehearsal's guard is registered after the request guard (Playwright asks the last one first)");
check(/const pick = REHEARSAL \? "rehearsal" : "film"/.test(code), "a rehearsal signs in as the secret's rehearsal person (else top level), never the film person");
// review r3 Nit 1: in the job no Connect is pressed (needPerson comes before each click that opens Google)
for (const click of ['p.locator("[data-calendar-connect]").first().click()', "google.click()"]) {
  const at = code.indexOf(`await ${click}`), before = code.slice(Math.max(0, at - 200), at);
  check(at > 0 && /needPerson\("Google's sign-in and Allow screens/.test(before), `in the job, "${click}" is never reached: a person is asked for first (missing data)`);
}
// review r3 Nit 3: capture.json is tested before the keep decision, and the key's text is among the values screened
check(code.indexOf("const clean = !holdsSecret(") > 0 && code.indexOf("const clean = !holdsSecret(") < code.indexOf("const verdictOfKeep = keepRun(") && /if \(!clean\) \{ withheld\+\+/.test(code) && /typed: string\[\] = \[EMAIL, PASSWORD, typeof who\?\.totpKey === "string"/.test(code), "a capture.json that held a secret keeps no video or screenshot; the authenticator key's text is screened too");
// line 29: a person's step (Google's screens) never runs in the job: without --person it is the scene's missing data
check(/if \(!PERSON\) missing\(`a person on /.test(code) && (code.match(/await forPerson\(/g) ?? []).length >= 4, "a step for a person (Google's sign-in and Allow, Google Calendar) is missing data in the job, a pause only with --person");
const actorLines = code.split("\n").filter((l) => /x-actor/i.test(l));
check(actorLines.length === 1 && /h\["x-actor"\] !== undefined/.test(actorLines[0]), `its code names x-actor only to refuse it (${actorLines.length} line(s))`);

// ---- 2b. the guard's rule
const rule: [string, Record<string, string>, boolean][] = [
  ["https://s.example/api/platform/session/local", {}, true],
  ["https://s.example/api/platform/session/local?x=1", { "x-staff-session": "t" }, true],
  ["https://s.example/api/demo/platform-inbox?address=a", {}, true],
  ["https://s.example/api/demo", {}, true],
  ["https://s.example/api/public/fake-mailbox/consent", {}, true],
  ["https://s.example/api/runtime/cases", { "x-actor": "user-A" }, true],
  ["https://s.example/api/programs", { "X-Actor": "user-R" }, true],
  ["https://s.example/api/runtime/cases", { "x-actor": "staff-1", "x-staff-session": "t" }, false],
  ["https://s.example/api/platform/me", { authorization: "Bearer t" }, false],
  ["https://s.example/home", {}, false],
];
for (const [u, h, refused] of rule) check((requestFault(u, h) !== null) === refused, `${refused ? "blocks" : "lets through"} ${new URL(u).pathname}${Object.keys(h).length ? ` with ${Object.keys(h).join(", ")}` : ""}`);
check(isProbe("https://s.example/api/demo/status", "GET") && !isProbe("https://s.example/api/demo/status", "POST") && !isProbe("https://s.example/api/demo/reset", "GET"), "the probe is exactly GET /api/demo/status");
for (const [addr, refused] of [["127.0.0.1", true], ["10.1.2.3", true], ["::1", true], ["fd00::1", true], ["15.222.1.10", false]] as [string, boolean][])
  check((await refusedResolved("https://localtest.example", async () => [{ address: addr }])) !== null === refused, `a public name resolving to ${addr} is ${refused ? "refused" : "taken"}`);
check((await refusedResolved("https://nowhere.example", async () => { throw new Error("ENOTFOUND"); })) !== null, "a name that does not resolve is refused");
const clean = { saw: "", withheld: false, signInFailed: false, videoSaved: true };
check(keepRun(clean) === null, "the recorder keeps a clean run");
for (const [what, r] of [["the watch saw a set-up step", { saw: "set-up" }], ["the watch saw the password", { saw: "password" }], ["the page could not be read", { saw: "blind" }], ["a printed line was withheld", { withheld: true }], ["the sign-in failed", { signInFailed: true }], ["no video was saved", { videoSaved: false }], ["a rehearsal reached Google's sign-in by a redirect", { saw: "google" }]] as [string, Partial<typeof clean>][])
  check(keepRun({ ...clean, ...r }) !== null, `the recorder keeps nothing when ${what} (${keepRun({ ...clean, ...r })})`);
check(LOCAL_ONLY.test("/api/platform/session/local") && !LOCAL_ONLY.test("/api/platform/session"), "the local-only list names /session/local and not the real session route");

// ---- 2c. the guard in a real Chromium: what reaches a server
const seen: string[] = [];
const PW = "Scratch-Pw-9417";   // not a real value: the watch's test password
const PAGES: Record<string, string> = {
  "/late-set-up": `<p>code step</p><script>setTimeout(() => { const d = document.createElement("div"); d.setAttribute("data-step", "set-up"); d.textContent = "Set up your authenticator"; document.body.append(d); }, 1500)</script>`,
  "/password-shown": `<p>Your password is ${PW}</p>`,
  "/field-turned": `<input type="password" id="x"><script>setTimeout(() => { document.getElementById("x").type = "text"; }, 800)</script>`,
  "/field-dots": `<input type="password" value="${PW}"><p>Sign in</p>`,
};
const server = createServer((req, res) => { if (req.url === "/to-google") { res.writeHead(302, { location: "https://accounts.google.com/o/oauth2/v2/auth?client_id=x" }); res.end(); return; } seen.push(`${req.url} ${req.headers["x-actor"] ? "x-actor" : "-"}`); res.writeHead(200, { "content-type": "text/html" }); res.end(`<!doctype html><title>scratch</title><body><p>scratch</p>${PAGES[req.url ?? ""] ?? ""}</body>`); });
await new Promise<void>((r) => server.listen(0, "127.0.0.1", () => r()));
const port = (server.address() as { port: number }).port;
const browser = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
try {
  const ctx = await browser.newContext(), faults: string[] = [], probes: string[] = [];
  await guard(ctx, faults, probes);
  const p = await ctx.newPage();
  await p.goto(`http://127.0.0.1:${port}/start`);
  // script text, not a function: tsx's compiler adds a helper (__name) the page does not have
  const tried = await p.evaluate<number[]>(`(async () => {
    const go = (u, h = {}, method = "GET") => fetch(u, { method, headers: h }).then((r) => r.status, () => 0);
    return [
      await go("/api/platform/session/local", { "content-type": "application/json" }, "POST"),
      await go("/api/demo/platform-inbox?address=a"),
      await go("/api/public/fake-pay/x"),
      await go("/api/programs", { "x-actor": "user-A" }),
      await go("/api/runtime/cases", { "x-actor": "staff-1", "x-staff-session": "t" }),
      await go("/plain"),
      await go("/api/demo/status", { "x-actor": "user-A" }),
    ];
  })()`);
  check(tried.slice(0, 4).every((s) => s === 0), `the browser's local-only and simulated-person requests were stopped (statuses ${tried.slice(0, 4).join(", ")})`);
  check(tried[4] === 200 && tried[5] === 200, "the app's session-paired case call and a plain request went through");
  check(!seen.some((s) => /session\/local|\/api\/demo|fake-pay/.test(s)), `the server never saw /session/local, /api/demo or a fake page (it saw: ${seen.map((s) => s.split(" ")[0]).join(", ")})`);
  check(!seen.some((s) => s.endsWith(" x-actor") && !s.startsWith("/api/runtime/")), "the server saw x-actor only on the session-paired case call");
  check(faults.length === 4, `the guard remembered 4 faults (${faults.length})`);
  check(tried[6] === 0 && probes.length === 1 && !seen.some((s) => s.startsWith("/api/demo/status")), `the app's probe GET /api/demo/status was stopped, counted once (${probes.length}) and is no fault (review r1 I1)`);
  await ctx.close();

  // ---- 6c. a rehearsal never reaches Google's sign-in (stopped in the browser; nothing leaves it)
  {
    const rc = await browser.newContext(), rf: string[] = [];
    await guard(rc, rf); await rehearsalGuard(rc, rf);
    const rp = await rc.newPage();
    const plain = await rp.goto(`http://127.0.0.1:${port}/plain-before`).then((r) => r?.status() ?? 0, () => 0);   // our own page first: a stopped navigation leaves the page on an error page
    const google = await rp.goto("https://accounts.google.com/o/oauth2/v2/auth?client_id=x&scope=calendar").then(() => "opened", (e: Error) => (/ERR_BLOCKED_BY_CLIENT/.test(e.message) ? "stopped" : `other: ${e.message.split("\n")[0]}`));
    check(google === "stopped" && rf.length === 1 && /never presses Connect/.test(rf[0]) && plain === 200 && GOOGLE_SIGN_IN.test("https://accounts.google.com/x") && !GOOGLE_SIGN_IN.test("https://calendar.google.com/x"),
      `a rehearsal's guard stops Google's sign-in as a fault (${google}, faults ${rf.length}) and lets our own page through (${plain})`);
    await rc.close();
  }

  // ---- review r3 Important 1: a redirect to Google's sign-in (a route sees only the first address) is a fault and ends
  // the recording; Google's host is mapped to 127.0.0.1 port 9 for this browser, so nothing leaves the machine
  {
    const rb = await chromium.launch(launchLib.chromiumOptions({ headless: true, args: ["--host-resolver-rules=MAP accounts.google.com 127.0.0.1:9"] }));
    const rc = await rb.newContext(), rf: string[] = [];
    let stopped = 0;
    await guard(rc, rf); await rehearsalGuard(rc, rf, () => { stopped++; void rc.close().catch(() => undefined); });
    const rp = await rc.newPage();
    await rp.goto(`http://127.0.0.1:${port}/to-google`).catch(() => undefined);
    check(rf.some((f) => /by a redirect/.test(f)) && stopped >= 1, `a rehearsal's guard sees a redirect to Google's sign-in as a fault and stops the recording (faults ${rf.length}, stopped ${stopped})`);
    await rb.close();
  }

  // ---- 5. the watch and what is kept (review r1 I2)
  const NO_VIDEO = launchLib.videoGap();
  const watched = async (path: string) => {
    const tmp = mkdtempSync(join(tmpdir(), "film-scenes-check-")), out = mkdtempSync(join(tmpdir(), "film-scenes-out-"));
    // Playwright's own video when its ffmpeg is installed (CI's "playwright install chromium" brings it); else a stand-in
    // file of the same kind, so the discard is still proven (the line says which)
    const c = await browser.newContext(NO_VIDEO ? {} : { recordVideo: { dir: tmp, size: { width: 640, height: 400 } } });
    if (NO_VIDEO) writeFileSync(join(tmp, "0123abcd.webm"), "stand-in");
    await c.addInitScript({ content: WATCH_INIT });
    const q = await c.newPage();
    await q.goto(`http://127.0.0.1:${port}${path}`);
    let saw = "";
    for (const end = Date.now() + 4_000; Date.now() < end && !saw;) { const r = await look(q, PW); if (r !== "blind") saw = r; await q.waitForTimeout(150); }
    await q.screenshot({ path: join(tmp, "02-a-firm-signs-up.png") });
    await c.close();
    const hadVideo = readdirSync(tmp).some((f) => f.endsWith(".webm"));
    settle(tmp, out, false);
    const left = readdirSync(out).filter((f) => /\.(webm|png)$/.test(f));
    rmSync(out, { recursive: true, force: true });
    return { saw, hadVideo, left, tmpGone: !existsSync(tmp) };
  };
  for (const [path, want] of [["/late-set-up", "set-up"], ["/password-shown", "password"], ["/field-turned", "password"], ["/field-dots", ""]] as [string, string][]) {
    const r = await watched(path);
    check(r.saw === want, `the watch on ${path} saw ${JSON.stringify(r.saw)} (wanted ${JSON.stringify(want)})`);
    if (want) check(r.hadVideo && !r.left.length && r.tmpGone, `a run not kept after ${path}: it had recorded${NO_VIDEO ? " (a stand-in .webm: no ffmpeg here)" : ""}, and leaves no .webm or .png in the output folder (${r.left.join(", ") || "none"}); its private folder is gone`);
  }
  {
    const tmp = mkdtempSync(join(tmpdir(), "film-scenes-check-")), out = mkdtempSync(join(tmpdir(), "film-scenes-out-"));
    for (const f of ["video.webm", "a1b2c3d4.webm", "01-the-problem-the-front-door.png", "notes.txt"]) writeFileSync(join(tmp, f), "x");
    const moved = settle(tmp, out, true).sort();
    check(moved.join(",") === "01-the-problem-the-front-door.png,video.webm" && !existsSync(tmp) && readdirSync(out).sort().join(",") === moved.join(","), `a kept run moves only video.webm and the scene screenshots (${moved.join(", ")}), not Playwright's raw recording`);
    rmSync(out, { recursive: true, force: true }); mkdirSync(tmp, { recursive: true }); rmSync(tmp, { recursive: true, force: true });
  }
} finally { await browser.close(); server.close(); }

// ---- 3. the scenes
const script = scenesOf(readFileSync(join(STUDIO, "..", "..", "product", "design", "demo-script-2026-12.md"), "utf8")).map((s) => s.n);
// line 29: the live-connection scenes 2.1-2.3, 3.1, 3.2, 5.1 are steps too (keys "2.1"…)
const steps = [...readFileSync(FILE, "utf8").matchAll(/^ {4}"?(\d+(?:\.\d+)?)"?: async \(\) => \{/gm)].map((m) => Number(m[1])).sort((a, b) => a - b);
const want = "1,2,2.1,2.2,2.3,3,3.1,3.2,4,5,5.1,6,7,8,9,10,11,12";
check(script.join(",") === want && steps.join(",") === want, `one step per scene of the script (script ${script.join(",")}; steps ${steps.join(",")})`);

console.log(bad ? `FAIL  check_capture_staging: ${bad} line(s)` : "PASS  check_capture_staging: every line");
process.exit(bad ? 1 : 0);
