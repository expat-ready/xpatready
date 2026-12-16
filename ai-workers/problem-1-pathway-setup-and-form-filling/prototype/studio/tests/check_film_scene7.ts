// FILM-SCENE7-HANDOFF (R1.80; QA-1361, QA-1302 kept): Film 1's scene 7 on the golden copy, and the recorder's rule that
// a scene whose expected screen is missing fails. Scene 7's step and the expected screens are the recorder's own
// (tests/demo/scene-screens.ts, imported by tests/demo/capture-demo.ts), so this check runs exactly what the film runs.
// On an isolated copy, reset with tools/demo-golden.sh as the recorder does; the firm's Owner signed in (local
// sign-in, two steps), recording mode on, 1440 × 900; live AI off, US$0.
//   S1  signed in, the case page's client hand-off is words only: no button switches this person (QA-1302's fix kept);
//   S2  scene 7's step (askedOnce) runs: Own links and privacy › Send… › the emailed /link › code › Your questions;
//       the frame shows the client's questions: one part, "Why we ask", its saved state (missingScreen(7) is null,
//       the recorder's verdict PASS); the staff notice of QA-1361 is not on it; the screenshot is kept for the PR;
//   S3  the recorder fails when the questions are missing: the QA-1361 frame (the signed-in Owner on the case's
//       questionnaire address shows only the staff notice) → missingScreen(7) names the missing screen, verdict FAIL;
//       so does a scene with no expected screen, and a step that failed;
//   S4  every scene of the script has an expected screen, and the recorder judges each scene with missingScreen and
//       sceneVerdict (read from its source: it runs only with Playwright's ffmpeg, never in a suite);
//   S5  on scene 6's frame (the case page, top) scene 6's screen shows and scenes 1, 8, 9 and 10 are missing (an expected
//       screen is specific to its scene; review r1 I2: a section lower on the page is not on screen);
//   S6  scene 7's frame with "Why we ask" and the "your own questions" line taken out, on /link with "✓ Saved": FAIL
//       (review r1 I1: each part of a screen counts, not only the last).
// Usage, from prototype/:
//   zsh studio/tools/isolated.sh film7 4579 start PLATFORM_IDENTITY=local AI_LIVE=off && tsx studio/tests/check_film_scene7.ts 4579
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";
import launchLib from "../acceptance/lib/launch-options.cjs";
import { askedOnce, missingScreen, sceneVerdict, scenesOf, SCREENS } from "./demo/scene-screens.ts";

const PORT = Number(process.argv[2] ?? 4579);
if (!Number.isInteger(PORT) || PORT === 4400) { console.log("usage: tsx studio/tests/check_film_scene7.ts <port of an isolated copy, never 4400>"); process.exit(2); }
const BASE = `http://localhost:${PORT}`, STUDIO = join(import.meta.dirname, ".."), PRODUCT = join(STUDIO, "..", "..", "product");
const OUT = join(STUDIO, "var", "check-film-scene7"); mkdirSync(OUT, { recursive: true });
let fails = 0;
const check = (id: string, ok: boolean, what: string) => { console.log(`${ok ? "PASS" : "FAIL"}  ${id}  ${what}`); if (!ok) fails++; };
const api = async (method: string, path: string, body?: unknown) => {
  const r = await fetch(`${BASE}${path}`, { method, headers: { "content-type": "application/json", "x-actor": "user-A" }, body: body === undefined ? undefined : JSON.stringify(body) });
  return { status: r.status, body: await r.json().catch(() => null) as Record<string, unknown> | null };
};

// S4 first: no copy needed.
const script = scenesOf(readFileSync(join(PRODUCT, "design", "demo-script-2026-12.md"), "utf8"));
const src = readFileSync(join(STUDIO, "tests", "demo", "capture-demo.ts"), "utf8");
check("S4", script.length > 0 && script.every((s) => SCREENS[s.n]) && /const missing = await missingScreen\(p, s\.n/.test(src) && /sceneVerdict\(\{ failed, chrome, errors, missing \}\)/.test(src) && /7: async \(\) => \{[\s\S]*?askedOnce\(p,/.test(src),
  `every scene of the script (${script.map((s) => s.n).join(", ")}) has an expected screen; the recorder judges each with missingScreen and sceneVerdict, and scene 7 runs askedOnce`);

console.log("reset: tools/demo-golden.sh (a few minutes)…");
try { execFileSync("bash", [join(STUDIO, "tools", "demo-golden.sh"), String(PORT)], { cwd: STUDIO, stdio: ["ignore", "pipe", "pipe"], timeout: 900_000 }); }
catch (e) { console.log(`FAIL  set-up: demo-golden.sh: ${String((e as { stdout?: string }).stdout ?? e).slice(-400)}`); process.exit(1); }
const family = String(((await api("GET", "/api/demo/status")).body?.story as { cases?: { family?: string } } | undefined)?.cases?.family ?? "");
const token = String((await api("POST", "/api/platform/session/local", { firmKey: "sample-firm", actorId: "user-R", secondStep: true })).body?.token ?? "");
if (!family || !token) { console.log(`FAIL  set-up: family case ${family || "none"}, Owner sign-in ${token ? "ok" : "refused"}`); process.exit(1); }

const browser = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "en-CA", reducedMotion: "reduce" });
await ctx.addInitScript((t) => { if (!sessionStorage.getItem("xr-staff-session")) sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: t, expiresAt: Date.now() + 3_600_000 })); localStorage.setItem("xr-demo-recording", "on"); }, token);
const p = await ctx.newPage();
const errors: string[] = []; p.on("pageerror", (e) => errors.push(String(e).slice(0, 200)));
try {
  // S1: the case page, signed in.
  await p.goto(`${BASE}/cases/${family}`); await p.locator("[data-case-section]").first().waitFor({ timeout: 60_000 });
  const hand = p.locator('[data-handoff="client"]').first(); await hand.waitFor({ timeout: 30_000 });
  check("S1", (await hand.getAttribute("data-handoff-words-only")) !== null && (await p.locator('[data-handoff="client"] [data-handoff-button]').count()) === 0,
    "signed in, the client's hand-off is words only, no button (QA-1302 kept)");
  const off = [1, 8, 9, 10]; const offMissing = await Promise.all(off.map(async (n) => [n, await missingScreen(p, n, 1_000)] as const));
  check("S5", offMissing.every(([, m]) => m !== null) && (await missingScreen(p, 6, 10_000)) === null,
    `on scene 6's frame (the case page, top): scene 6's screen shows; scenes ${offMissing.filter(([, m]) => m !== null).map(([n]) => n).join(", ")} of ${off.join(", ")} are missing (review r1 I2: a section lower on the page is not on screen)`);

  // S2: scene 7 as the recorder films it.
  const inbox = async (a: string) => ((await api("GET", `/api/demo/inbox?address=${encodeURIComponent(a)}`)).body?.messages ?? []) as { kind?: string; link?: string; body?: string }[];
  let failed = "", notes: string[] = [];
  try { notes = await askedOnce(p, { base: BASE, family, hold: (ms = 300) => p.waitForTimeout(Math.min(ms, 300)), inbox, address: `film.scene7.check.${Date.now()}@example.com` }); }
  catch (e) { failed = String(e).split("\n")[0]; }
  const missing = await missingScreen(p, 7);
  await p.screenshot({ path: join(OUT, "07-asked-once.png") });
  const staffNotice = await p.getByText(/As the case officer, review and change answers on the case page/).count();
  check("S2", !failed && missing === null && !staffNotice && sceneVerdict({ failed, chrome: [], errors, missing }) === "PASS",
    `scene 7 frame shows the client's questions (${failed || missing || notes[0]}); shot ${join("var", "check-film-scene7", "07-asked-once.png")}`);

  // S6 (review r1 I1): the right address and "✓ Saved", but no question beside "Why we ask" and no "your own questions"
  // line: scene 7 must still fail (each part of its screen counts, not only the last).
  await p.evaluate(() => { document.querySelectorAll("[data-why-we-ask]").forEach((e) => e.remove()); [...document.querySelectorAll("p")].filter((e) => /^These are your own questions\./.test(e.textContent ?? "")).forEach((e) => e.remove()); });
  const stripped = await missingScreen(p, 7, 2_000);
  check("S6", !!stripped && p.url().includes("/link") && (await p.getByText(/^✓ Saved$/).count()) > 0 && sceneVerdict({ failed: "", chrome: [], errors: [], missing: stripped }) === "FAIL",
    `scene 7's frame on /link with "✓ Saved" but without "Why we ask" and its own-questions line: FAIL (${stripped ?? "no reason"})`);

  // S3: the QA-1361 frame: signed in, the case's questionnaire address shows a staff notice and no question.
  await p.goto(`${BASE}/cases/${family}/questionnaire`);
  await p.getByText(/As the case officer, review and change answers on the case page/).first().waitFor({ timeout: 30_000 }).catch(() => undefined);
  const gone = await missingScreen(p, 7, 3_000);
  await p.screenshot({ path: join(OUT, "07-staff-notice.png") });
  check("S3", !!gone && /expected screen missing/.test(gone) && sceneVerdict({ failed: "", chrome: [], errors: [], missing: gone }) === "FAIL"
    && (await missingScreen(p, 99, 500)) !== null && sceneVerdict({ failed: "a step timed out", chrome: [], errors: [], missing: null }) === "FAIL",
    `the staff notice instead of the questions: scene 7 FAIL (${gone ?? "no reason"}); a scene with no expected screen and a failed step fail too`);
} catch (e) { check("RUN", false, String(e).split("\n")[0]); }
await browser.close();
console.log(fails ? `FAIL  ${fails} check(s) failed` : "PASS  check_film_scene7");
process.exit(fails ? 1 : 0);
