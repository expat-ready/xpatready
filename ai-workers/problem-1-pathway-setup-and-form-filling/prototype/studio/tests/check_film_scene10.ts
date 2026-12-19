// FILM-SCENE10-READINESS-ASSERT (R1.80; R1.82, founder P-1095 (2): readiness is a state, never a percentage): Film 1's
// scene 10 shows the case's readiness as "Not ready" with what is blocking it and no percentage, matched as a pattern,
// never today's items, so a change in the Sample data does not break the film. Scene 10's step and its judge are the recorder's own (tests/demo/scene-screens.ts: readinessFrame,
// readinessMissing, READINESS; imported by tests/demo/capture-demo.ts), so this check runs exactly what the film runs.
// On an isolated copy, reset with tools/demo-golden.sh as the recorder does; the firm's Owner signed in (local sign-in,
// two steps), recording mode on, 1440 × 900; live AI off, US$0.
//   S1  the pattern: "Not ready" with "Blocking: …" matches whatever blocks (the row, the case's chip); another state,
//       "Not ready" with nothing named, and any percentage ("Not ready · 77%") do not; the recorder's scene 10 is
//       readinessFrame (read from its source: it runs only with Playwright's ffmpeg, never in a suite);
//   S2  on the golden copy, scene 10's step brings "Not ready" and what blocks it (no "%") into the window, then the Submission
//       section; scene 10's screen shows and the recorder's verdict is PASS;
//   S3  the step fails with a worded line when the frame lacks it: the figure in another state (the /prepare answer
//       changed to Attention in the browser) and a percentage put back beside the state; the verdict is FAIL;
//   S4  the figure must be in the window: at the top of the case page readinessMissing names the frame;
//   S5  the Sample data changed: the representative's review line on the not-yet-submitted filing passed with a reason
//       changes what blocks (API before and after); scene 10's step still passes, showing the new words, never a "%".
// Usage, from prototype/:
//   zsh studio/tools/isolated.sh film10 4432 start PLATFORM_IDENTITY=local AI_LIVE=off && tsx studio/tests/check_film_scene10.ts 4432
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { chromium, type Page } from "playwright";
import launchLib from "../acceptance/lib/launch-options.cjs";
import { missingScreen, READINESS, readinessFrame, readinessMissing, sceneVerdict } from "./demo/scene-screens.ts";

const PORT = Number(process.argv[2] ?? 4432);
if (!Number.isInteger(PORT) || PORT === 4400) { console.log("usage: tsx studio/tests/check_film_scene10.ts <port of an isolated copy, never 4400>"); process.exit(2); }
const BASE = `http://localhost:${PORT}`, STUDIO = join(import.meta.dirname, "..");
const OUT = join(STUDIO, "var", "check-film-scene10"); mkdirSync(OUT, { recursive: true });
let fails = 0;
const check = (id: string, ok: boolean, what: string) => { console.log(`${ok ? "PASS" : "FAIL"}  ${id}  ${what}`); if (!ok) fails++; };
const api = async (method: string, path: string, body?: unknown, actor = "user-O") => {
  const r = await fetch(`${BASE}${path}`, { method, headers: { "content-type": "application/json", "x-actor": actor }, body: body === undefined ? undefined : JSON.stringify(body) });
  return { status: r.status, body: await r.json().catch(() => null) as Record<string, unknown> | null };
};

// S1 first: no copy needed.
const yes = ["Not readyBlocking: IMM 5257 for Client A8 of 9 done", "Not ready\nBlocking: The representative's review\n7 of 9 done", "Not ready Blocking: Passport for Client A; The facts the forms read and 2 more 3 of 9 done", "Not ready (a filing)Blocking: The representative's review"];
const no = ["Attention\nNeeds attention: Passport for Client A", "Ready\nNothing stands before Ready to file", "Not ready\n7 of 9 done", "Not ready\nBlocking: The representative's review\n77%", "Readiness: Not ready · 77% (lowest: a filing)", "Not ready\nReadiness\n77%"];
const src = readFileSync(join(STUDIO, "tests", "demo", "capture-demo.ts"), "utf8");
check("S1", yes.every((t) => READINESS.test(t)) && no.every((t) => !READINESS.test(t)) && /\n\s*10: async \(\) => readinessFrame\(p, hold\)/.test(src) && !/77/.test(READINESS.source),
  `"Not ready" with what blocks it matches ${yes.length}, refuses ${no.length} (another state, nothing named, a percentage); the recorder's scene 10 is readinessFrame; the pattern names no figure`);

console.log("reset: tools/demo-golden.sh (a few minutes)…");
try { execFileSync("bash", [join(STUDIO, "tools", "demo-golden.sh"), String(PORT)], { cwd: STUDIO, stdio: ["ignore", "pipe", "pipe"], timeout: 900_000 }); }
catch (e) { console.log(`FAIL  set-up: demo-golden.sh: ${String((e as { stdout?: string }).stdout ?? e).slice(-400)}`); process.exit(1); }
const family = String(((await api("GET", "/api/demo/status", undefined, "user-A")).body?.story as { cases?: { family?: string } } | undefined)?.cases?.family ?? "");
const token = String((await api("POST", "/api/platform/session/local", { firmKey: "sample-firm", actorId: "user-R", secondStep: true }, "user-A")).body?.token ?? "");
if (!family || !token) { console.log(`FAIL  set-up: family case ${family || "none"}, Owner sign-in ${token ? "ok" : "refused"}`); process.exit(1); }
type Fig = { filing: string; state: string; score: number; done: number; countable: number; submitted?: boolean };
type Prep = { figures?: Fig[]; readiness?: { filing: string; warns: { code: string; key: string }[] }[] };
const prep = async () => (await api("GET", `/api/runtime/cases/${family}/prepare`)).body as Prep | null;
const open = (v: Prep | null) => (v?.figures ?? []).find((g) => !g.submitted && g.state === "not_ready");

const browser = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "en-CA", reducedMotion: "reduce" });
await ctx.addInitScript((t) => { if (!sessionStorage.getItem("xr-staff-session")) sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: t, expiresAt: Date.now() + 3_600_000 })); localStorage.setItem("xr-demo-recording", "on"); }, token);
const p = await ctx.newPage();
const errors: string[] = []; p.on("pageerror", (e) => errors.push(String(e).slice(0, 200)));
const hold = (ms = 300) => p.waitForTimeout(Math.min(ms, 300));
const casePage = async (pg: Page) => { await pg.goto(`${BASE}/cases/${family}`); await pg.locator("[data-case-section]").first().waitFor({ timeout: 60_000 }); };
/** Scene 10 as the recorder judges it: its step, then its expected screen and the verdict. */
const scene10 = async () => {
  let failed = "", notes: string[] = [];
  try { notes = await readinessFrame(p, hold); } catch (e) { failed = String(e).split("\n")[0]; }
  const missing = await missingScreen(p, 10, failed ? 1_000 : 10_000);
  return { failed, notes, missing, verdict: sceneVerdict({ failed, chrome: [], errors, missing }) };
};
try {
  const before = open(await prep());
  // S2: scene 10 on the golden copy.
  await casePage(p);
  const ok = await scene10();
  await p.screenshot({ path: join(OUT, "10-golden.png") });
  check("S2", !!before && ok.verdict === "PASS" && ok.notes.some((n) => /Not ready/.test(n) && /Blocking: /.test(n) && !/%/.test(n)) && !/%/.test(await p.locator("[data-figure], [data-case-figure]").allInnerTexts().then((t) => t.join(" "))),
    `golden copy (API: ${before ? before.state : "no open Not ready filing"}): ${ok.failed || ok.missing || ok.notes.join("; ")}; verdict ${ok.verdict}`);

  // S4: at the top of the case page the figure is not in the window.
  await casePage(p); await p.evaluate(() => window.scrollTo(0, 0));
  const top = await readinessMissing(p, 2_000);
  check("S4", !!top && /^scene 10: the case's readiness "Not ready" with what is blocking it, and no percentage, is not in the window/.test(top), `top of the case page: ${top ?? "no reason"}`);

  // S3a: the /prepare answer in another state (Attention): the step fails, worded.
  await p.route(`**/runtime/cases/${family}/prepare`, async (r) => {
    const res = await r.fetch(); const j = await res.json() as Prep & { case_figure?: { state: string } };
    for (const g of j.figures ?? []) if (g.state === "not_ready") g.state = "attention";
    if (j.case_figure?.state === "not_ready") j.case_figure.state = "attention";
    await r.fulfill({ response: res, json: j });
  });
  await casePage(p);
  const att = await scene10();
  await p.screenshot({ path: join(OUT, "10-attention.png") });
  check("S3a", att.verdict === "FAIL" && /^Error: scene 10: the case's readiness "Not ready" with what is blocking it, and no percentage, is not in the window \(readiness figures on the page: .*"Attention/.test(att.failed),
    `the figure as Attention: ${att.failed || "the step passed"}; verdict ${att.verdict}`);
  await p.unroute(`**/runtime/cases/${family}/prepare`);

  // S3b: a percentage back beside the state (as on origin/main before R1.82): the step fails, worded.
  await p.goto(`${BASE}/cases/${family}/forms`); await p.locator("[data-figure]").first().waitFor({ timeout: 30_000 });   // UI-9: the figure is on Forms
  await p.evaluate(() => document.querySelectorAll("[data-figure], [data-case-figure]").forEach((e) => { const s = document.createElement("span"); s.textContent = " 77%"; e.appendChild(s); }));
  const bare = await scene10();
  check("S3b", bare.verdict === "FAIL" && /^Error: scene 10: the case's readiness "Not ready" with what is blocking it, and no percentage, is not in the window/.test(bare.failed) && /"Not ready/.test(bare.failed),
    `"Not ready" with a percentage: ${bare.failed || "the step passed"}; verdict ${bare.verdict}`);

  // S5: the Sample data changed: the representative's review line passed with a reason moves the figure.
  const r = (await prep())?.readiness?.find((x) => x.filing === before?.filing)?.warns.find((w) => w.code === "representative_review");
  const pass = r && before ? await api("POST", `/api/runtime/filings/${before.filing}/warnings/${encodeURIComponent(r.code)}/pass`, { reason: "Sample: check_film_scene10 moves the readiness figure", key: r.key }) : null;
  const after = (await prep())?.figures?.find((g) => g.filing === before?.filing);
  await casePage(p);
  const moved = await scene10();
  await p.screenshot({ path: join(OUT, "10-changed.png") });
  check("S5", !!pass && pass.status < 300 && !!after && after.state === "not_ready" && after.done !== before?.done && moved.verdict === "PASS" && moved.notes.join() !== ok.notes.join() && moved.notes.some((n) => n.includes(`${after.done} of ${after.countable} done`) && !/%/.test(n)),
    `Sample items done ${before?.done} → ${after ? `${after.state} ${after.done} of ${after.countable}` : "unread"} (pass: ${pass?.status ?? "not sent"}): ${moved.failed || moved.missing || moved.notes.join("; ")}; verdict ${moved.verdict}`);
} catch (e) { check("RUN", false, String(e).split("\n")[0]); }
await browser.close();
console.log(fails ? `FAIL  ${fails} check(s) failed` : "PASS  check_film_scene10");
process.exit(fails ? 1 : 0);
