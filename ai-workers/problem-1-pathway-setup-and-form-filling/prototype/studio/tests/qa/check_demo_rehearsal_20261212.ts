// DEMO-REHEARSAL (CR-838; qa, 12 Dec): PL-6's capture (tests/demo/capture-demo.ts) copied unchanged except that it times each
// scene (ms on the walk, against the script's slot) and the whole run, and writes out under var/demo-rehearsal/. Not in any suite.
// Original header:
// PL-6 (CR-830; R1.80 "Demo cut"; P-944, P-989, P-990): the silent fallback capture of the demo script's scenes. It is not in any suite.
// On one isolated copy (never :4400) after PL-2's reset (tools/demo-golden.sh: the finished story, the front office, the
// documents and fee receipts), with IR-1's recording mode on (localStorage "xr-demo-recording" set before the first page,
// and the first address carries ?recording=on), live AI off, US$0: one Chromium page at 1440 × 900 records Playwright's own
// video (no sound: silent by nature) while it walks each scene of product/design/demo-script-2026-12.md in order.
// PL-6 adds no scene: the scenes are read from the script, and a scene this capture has no step for fails the run.
// At each scene: a screenshot, the page's visible words checked for IR-1's demo chrome strings (the CHROME list of
// tests/check_ir1_recording_browser.ts, read from that file so the two cannot drift), and no page error.
// Set-up that the golden copy lacks is done before filming, off the video, and said in capture.json: a retainer template
// (Retainer templates › Download a starter template › Upload, by screens, as J-53/J-61 do). Nothing is written by SQL.
// Out (git-ignored): studio/var/demo-capture/<stamp>/ video.webm, NN-<scene>.png, capture.json (per scene: PASS|FAIL, url,
// chrome found, errors, notes; the main commit). Exit 0 only when every scene passes; 1 a scene failed; 2 usage; 3 the copy.
//   from prototype/:  npx tsx --tsconfig studio/api/tsconfig.json studio/tests/demo/capture-demo.ts [name=pl6cap] [port=4486] [--keep] [--recording-off]
//   --recording-off is the mutation: recording mode stays off, so the demo chrome shows and the run must exit 1, naming it.
//   (it stops any copy of that name, starts a fresh one, resets it with demo-golden.sh, films, then stops the copy
//   unless --keep)
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";
import launchLib from "../../acceptance/lib/launch-options.cjs";

const args = process.argv.slice(2).filter((a) => !a.startsWith("--"));
const KEEP = process.argv.includes("--keep");
const RECORDING_OFF = process.argv.includes("--recording-off");   // the mutation: film with the demo chrome showing; the run must fail
const NAME = args[0] ?? "qa_rehearsal", PORT = Number(args[1] ?? 4474);
if (PORT === 4400 || !Number.isInteger(PORT)) { console.log("refused: a port of an isolated copy, never the demo on :4400"); process.exit(2); }
const STUDIO = join(import.meta.dirname, "..", ".."), PRODUCT = join(STUDIO, "..", "..", "product");
const BASE = `http://localhost:${PORT}`;
const STAMP = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
const OUT = join(STUDIO, "var", "demo-rehearsal", STAMP); mkdirSync(OUT, { recursive: true });
const sh = (cmd: string, a: string[], timeout = 900_000) => execFileSync(cmd, a, { cwd: STUDIO, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], timeout });
const rev = (r: string) => { try { return sh("git", ["rev-parse", r]).trim(); } catch { return "unknown"; } };
const head = rev("HEAD"), main = rev("origin/main");   // the copy runs this working tree (head); main is origin/main as fetched

// ---- the scenes, from the script (PL-6 adds none)
const cells = (l: string) => l.trimStart().startsWith("|") ? l.trim().replace(/^\||\|$/g, "").split("|").map((x) => x.trim()) : [];
function scenesOf(text: string): { n: number; scene: string; url: string; slot: string }[] {
  let header: string[] | null = null, inScenes = false; const out: { n: number; scene: string; url: string; slot: string }[] = [];
  for (const line of text.split("\n")) {
    if (line.startsWith("## ")) { inScenes = line.trim() === "## Scenes"; continue; }
    const c = cells(line); if (!inScenes || !c.length) continue;
    if (!header) { header = c; continue; }
    if (/^[-:\s]*$/.test(c.join(""))) continue;
    const r = Object.fromEntries(header.map((h, i) => [h, c[i] ?? ""]));
    if (/^staging only/.test(r.Recorded ?? "")) continue;   // RECORDER-ON-STAGING line 29: live connections, staging only
    out.push({ n: Number(r["#"]), scene: r.Scene, url: r["URL on the golden copy"], slot: r.Time });
  }
  return out;
}
const SCENES = scenesOf(readFileSync(join(PRODUCT, "design", "demo-script-2026-12.md"), "utf8"));

// ---- IR-1's demo chrome strings, read from its own check (one list)
function chromeList(): [string, RegExp][] {
  const src = readFileSync(join(STUDIO, "tests", "check_ir1_recording_browser.ts"), "utf8");
  const block = src.match(/const CHROME: \[string, RegExp\]\[\] = \[([\s\S]*?)\n\];/)?.[1] ?? "";
  const list = [...block.matchAll(/\["([^"]+)", \/((?:\\\/|[^/])+)\/([a-z]*)\]/g)].map((m) => [m[1], new RegExp(m[2], m[3])] as [string, RegExp]);
  const entries = (block.match(/\["/g) ?? []).length;   // every entry must parse: a dropped one would stop being checked
  if (!list.length || list.length !== entries) { console.log(`usage: IR-1's CHROME list in check_ir1_recording_browser.ts has ${entries} entries, ${list.length} parsed: update this reader`); process.exit(2); }
  return list;
}
const CHROME = chromeList();
const noVideo = launchLib.videoGap();   // the capture IS the video: stop and say why rather than film nothing
if (noVideo) console.log(`note: ${noVideo}; the rehearsal times and screenshots each scene without a video`);   // DEMO-REHEARSAL: video optional
const chromeIn = (t: string) => CHROME.filter(([, re]) => re.test(t)).map(([w]) => w);

// ---- the copy
const iso = (action: string, extra: string[] = []) => sh("zsh", [join(STUDIO, "tools", "isolated.sh"), NAME, String(PORT), action, ...extra], 300_000);
const up = async () => (await fetch(`${BASE}/api/health/ready`, { signal: AbortSignal.timeout(5_000) }).then((r) => r.status, () => 0)) === 200;
type Ans = { status: number; body: Record<string, unknown> | null };
const api = async (method: string, path: string, body?: unknown, token?: string, tries = 10): Promise<Ans> => {
  const once = () => fetch(`${BASE}${path}`, { method, headers: { "content-type": "application/json", "x-actor": "user-A", ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  let r: Response | null = null;
  for (let i = 1; !r; i++) {   // the copy can drop connections for a moment right after the reset: retry only a network error
    try { r = await once(); } catch (e) { if (i >= tries) throw e; await new Promise((res) => setTimeout(res, 2_000)); }
  }
  return { status: r.status, body: await r.json().catch(() => null) as Record<string, unknown> | null };
};
type Mail = { to?: string; subject: string; body: string };
const inbox = async (address: string): Promise<Mail[]> => ((await api("GET", `/api/demo/platform-inbox?address=${encodeURIComponent(address)}`)).body?.messages as Mail[] | undefined) ?? [];
const until = async (f: () => Promise<boolean>, ms: number) => { for (const end = Date.now() + ms; Date.now() < end;) { if (await f()) return true; await new Promise((r) => setTimeout(r, 500)); } return false; };

type Result = { n: number; scene: string; slot: string; ms: number; verdict: "PASS" | "FAIL"; url: string; chrome: string[]; errors: string[]; notes: string[]; shot: string };
const results: Result[] = [], setupNotes: string[] = [];
let code = 0, filmStart = 0, filmMs = 0;

try {
  // Always a fresh copy: the reset keeps front-office rows already on file, so an earlier run's retainer would stay.
  try { iso("stop"); } catch { /* none running */ }
  iso("start", ["--ttl", "90", "PLATFORM_IDENTITY=local", "AI_LIVE=off"]);
  if (!(await until(up, 90_000))) { console.log(`FAIL  the copy ${NAME} on :${PORT} does not answer`); process.exit(3); }
  console.log("reset: tools/demo-golden.sh (a few minutes)…");
  try { const g = sh("bash", [join(STUDIO, "tools", "demo-golden.sh"), String(PORT)]); setupNotes.push(...g.trim().split("\n").slice(-5)); }
  catch (e) { console.log(`FAIL  demo-golden.sh: ${String((e as { stdout?: string }).stdout ?? e).slice(-600)}`); process.exit(3); }
  const family = String(((await api("GET", "/api/demo/status")).body?.story as { cases?: { family?: string } } | undefined)?.cases?.family ?? "");
  const signIn = await api("POST", "/api/platform/session/local", { firmKey: "sample-firm", actorId: "user-R", secondStep: true });
  const token = String(signIn.body?.token ?? "");
  if (!family || !token) { console.log(`FAIL  set-up: family case ${family || "none"}, Owner sign-in ${signIn.status}`); process.exit(3); }

  const browser = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
  const ctxOpts = { viewport: { width: 1440, height: 900 }, locale: "en-CA", colorScheme: "light" as const, reducedMotion: "reduce" as const, acceptDownloads: true };
  const staffInit = (t: string) => { sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: t, expiresAt: Date.now() + 3_600_000 })); localStorage.setItem("xr-demo-recording", "on"); };

  // ---- set-up off the film: one retainer template (the golden copy has none, so "Prepare retainer" would have nothing to use)
  {
    const ctx = await browser.newContext(ctxOpts); await ctx.addInitScript(staffInit, token); const p = await ctx.newPage();
    try {
      await p.goto(`${BASE}/front-office/settings/retainer-templates`);
      await p.getByRole("heading", { name: "Retainer templates" }).waitFor({ timeout: 30_000 });
      if (!(await p.getByText("Standard retainer (Sample)").count())) {
        const dl = p.waitForEvent("download"); await p.getByRole("button", { name: "Download a starter template" }).click();
        const file = await (await dl).path();
        await p.getByRole("button", { name: "Upload template" }).click();
        const d = p.getByRole("dialog", { name: "Upload template" });
        await d.getByLabel("Name").fill("Standard retainer (Sample)"); await d.getByLabel("Template file (.docx)").setInputFiles(file);
        await d.getByRole("button", { name: "Upload template" }).click();
        await d.waitFor({ state: "detached", timeout: 30_000 }).catch(() => undefined);
        await p.reload(); await p.getByText("Standard retainer (Sample)").first().waitFor({ timeout: 30_000 });
      }
      setupNotes.push("off the film: a retainer template uploaded by screens (Download a starter template › Upload), as J-53 does");
    } catch (e) { setupNotes.push(`off the film: the retainer template upload failed: ${String(e).split("\n")[0]}`); }
    await ctx.close();
  }

  // ---- the film: one page, one video
  const ctx = await browser.newContext(noVideo ? ctxOpts : { ...ctxOpts, recordVideo: { dir: OUT, size: { width: 1440, height: 900 } } });
  if (!RECORDING_OFF) await ctx.addInitScript(() => localStorage.setItem("xr-demo-recording", "on"));   // IR-1, before the first page; signed out for scene 1 (IR-12: "/" sends firm staff to /home)
  await ctx.route(/stripe\.com|fake-rail\.example|signing\.fake\.invalid/, (r) => r.abort());   // no processor or vendor call
  const p = await ctx.newPage();
  let errors: string[] = [];
  p.on("pageerror", (e) => errors.push(String(e).slice(0, 300)));
  const hold = (ms = 2_500) => p.waitForTimeout(ms);   // time on screen for the viewer
  const go = async (path: string, wait?: () => Promise<unknown>) => { await p.goto(`${BASE}${path}`); if (wait) await wait(); await hold(1_200); };
  const asActor = (actor: string) => p.evaluate((a) => localStorage.setItem("xr-actor", a), actor);
  let prospectId = "", retainerId = "", signLink = "";
  const CLIENT_EMAIL = "daniel.haddad@example.com";

  // UI-9: open a case tab by its tab when the page has tabs (an older build has none: nothing to click).
  const tab = async (key: string) => { const t = p.locator(`[data-case-tab="${key}"]`).first(); if ((await t.count()) && (await t.getAttribute("aria-current")) !== "page") { await t.click(); await p.waitForTimeout(800); } };
  /** One step per scene number; each films its clicks and returns notes. A scene number with no step fails the run. */
  const steps: Record<number, () => Promise<string[]>> = {
    1: async () => {
      await go(RECORDING_OFF ? "/" : "/?recording=on", () => p.locator("main, [data-front-door]").first().waitFor({ timeout: 30_000 }));
      const pricing = p.getByRole("link", { name: /^Pricing$/ }).first();
      if (await pricing.count()) { await pricing.click(); await p.waitForURL(/\/pricing/, { timeout: 15_000 }); } else await p.goto(`${BASE}/pricing`);
      await hold();
      return [];
    },
    2: async () => {
      await go("/sign-up", () => p.locator("form").first().waitFor({ timeout: 30_000 })); await hold();
      await p.evaluate((t) => sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: t, expiresAt: Date.now() + 3_600_000 })), token);   // the Sample firm's Owner signs in
      await go("/home", () => p.getByText(/Get your firm ready/).first().waitFor({ timeout: 30_000 }).catch(() => undefined)); await hold();
      return ["sign-up shown, not submitted (the script's fallback: Home on the Sample firm)"];
    },
    3: async () => {
      await go("/front-office/pipeline", () => p.getByText("Daniel Haddad").first().waitFor({ timeout: 30_000 })); await hold();
      await p.getByText("Daniel Haddad").first().click(); await p.waitForURL(/\/front-office\/prospects\//, { timeout: 15_000 });
      prospectId = p.url().match(/prospects\/([^/?#]+)/)?.[1] ?? ""; await hold();
      const panel = p.locator("[data-conflict-panel]"); await panel.getByRole("button", { name: "Run a check" }).click({ timeout: 30_000 });
      const check = p.getByRole("dialog", { name: "Run a conflict check" }); await check.locator("[data-searched]").waitFor({ timeout: 15_000 }); await hold(1_500);
      await check.getByLabel("No conflict").check(); await check.getByRole("button", { name: "Save check" }).click(); await check.waitFor({ state: "detached", timeout: 15_000 });
      await hold();
      return [`prospect ${prospectId}: conflict check "No conflict" saved; its identity check is the seed's`];
    },
    4: async () => {
      await go(`/front-office/prospects/${prospectId}`);
      const card = p.locator("[data-retainer-card]"); await card.getByRole("button", { name: "Prepare retainer" }).click({ timeout: 30_000 });
      const prep = p.getByRole("dialog", { name: "Prepare retainer" }); await prep.getByRole("button", { name: "Prepare retainer" }).click();
      await p.waitForURL(/\/front-office\/retainers\//, { timeout: 15_000 }); retainerId = p.url().match(/retainers\/([^/?#]+)/)?.[1] ?? "";
      await p.getByLabel("Fee 1: amount").waitFor({ timeout: 30_000 }); await hold(2_000);
      await p.getByLabel("Fee 1: amount").fill("4500.00");   // Sample: the prospect's value in the seed (demo-front-office.json)
      await p.getByRole("button", { name: /^Save as version \d+$/ }).click(); await p.locator("[data-version]", { hasText: "Version 2" }).waitFor({ timeout: 15_000 });
      await p.locator("[data-retainer-card], [data-check-before-sending], main").first().evaluate((e) => e.scrollIntoView({ block: "start" })).catch(() => undefined); await hold(3_000);
      await p.locator("[data-check-and-send]").click(); const s = p.getByRole("dialog", { name: /^Send to .* to sign$/ }); await s.waitFor(); await hold(2_000);
      await s.getByRole("button", { name: /^Send to / }).click(); await p.locator("[data-retainer-status]").filter({ hasText: "Sent" }).waitFor({ timeout: 15_000 }); await hold();
      return [`retainer ${retainerId} prepared from the template, a Sample fee saved as version 2, sent`];
    },
    5: async () => {
      let mails: Mail[] = [];
      await until(async () => { mails = await inbox(CLIENT_EMAIL); return mails.some((m) => /\/sign\//.test(m.body)); }, 20_000);
      signLink = (mails.flatMap((m) => m.body.match(/https?:\/\/[^\s)>"]+\/sign\/[^\s)>"]+/g) ?? [])[0] ?? "").replace(/^https?:\/\/[^/]+/, BASE);
      if (!signLink) throw new Error("no signing link in the client's Sample inbox");
      await p.goto(signLink); await p.getByRole("button", { name: "Send me a code" }).waitFor({ timeout: 30_000 }); await hold(3_000);
      await p.getByRole("button", { name: "Send me a code" }).click();
      let otp = ""; await until(async () => { const m = (await inbox(CLIENT_EMAIL)).find((x) => /code/i.test(x.subject) && /\b\d{6}\b/.test(x.body)); otp = m?.body.match(/\b(\d{6})\b/)?.[1] ?? ""; return !!otp; }, 20_000);
      const box = p.getByLabel(/code/i).first(); await box.waitFor({ timeout: 15_000 }); await box.fill(otp); await hold(800);
      await p.getByRole("button", { name: "Confirm code" }).click();
      await p.getByText(/Agree to sign electronically/).first().waitFor({ timeout: 15_000 }); await hold(3_500);   // step 2 shows: the film stops before the vendor's signing page
      return ["the client's branded signing link opened, the emailed code entered; the film stops at step 2: step 3 opens the local copy's test signing page (\"Test signing page (no real signature)\"), which must not be filmed, and paying needs a connected payment account, which a local copy has not (the script's scene 5 fallback: the \"Signed\" status, R1.55)"];
    },
    6: async () => {
      await asActor("user-O");
      await go(`/cases/${family}`, () => p.locator("[data-case-section]").first().waitFor({ timeout: 60_000 })); await hold(3_000);
      return [];
    },
    7: async () => {
      const hand = p.locator(`[data-handoff-to="user-P"] [data-handoff-button], [data-handoff-to="user-Q"] [data-handoff-button]`).first();
      const byHandOff = (await hand.count()) > 0;   // read before the click: the click leaves the case page
      if (byHandOff) { await hand.scrollIntoViewIfNeeded(); await hold(1_000); await hand.click(); }
      else { await asActor("user-P"); await p.goto(`${BASE}/cases/${family}/questionnaire`); }
      await p.waitForURL(/\/questionnaire/, { timeout: 30_000 }); await p.getByText(/parts done/).first().waitFor({ timeout: 60_000 }).catch(() => undefined); await hold(3_500);
      return [byHandOff ? "reached by the officer's hand-off button" : "reached by address as the client (no hand-off button showed)"];
    },
    8: async () => {
      await asActor("user-O");
      await go(`/cases/${family}#forms`, () => p.locator("#forms").waitFor({ timeout: 60_000 }));
      await p.locator("#forms").scrollIntoViewIfNeeded(); await hold(4_000);
      return [];
    },
    9: async () => {
      await tab("documents");   // UI-9: the case page's sections are tabs with their own addresses
      const docs = p.locator("[data-case-section]").filter({ hasText: "Documents" }).first();
      if (await docs.count()) { await docs.scrollIntoViewIfNeeded(); await hold(2_500); }
      await tab("review"); await p.locator("#review").scrollIntoViewIfNeeded(); await hold(3_500);
      const replayed = await p.getByText(/Replayed|replayed: US\$0/).count();
      return [replayed ? `the replayed AI words show (${replayed})` : "no replayed AI review on the family case: the script's scene 9 fallback (Rules findings only) applies"];
    },
    10: async () => {
      await tab("review"); await p.locator("#review").scrollIntoViewIfNeeded(); await hold(2_000);
      await tab("submission");
      const sub = p.locator("[data-submission]"); await sub.first().waitFor({ timeout: 30_000 }); await sub.first().scrollIntoViewIfNeeded(); await hold(3_500);
      return [];
    },
    11: async () => {
      await go("/trust", () => p.getByRole("heading").first().waitFor({ timeout: 30_000 })); await hold(3_000);
      await go("/platform/trust", () => p.getByRole("button", { name: /Verify now/ }).first().waitFor({ timeout: 30_000 }));
      await p.getByRole("button", { name: /Verify now/ }).first().click().catch(() => undefined); await hold(4_000);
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

  const missing = SCENES.filter((s) => !steps[s.n]).map((s) => s.n);
  if (!SCENES.length || missing.length || SCENES.length !== Object.keys(steps).length) {
    console.log(`FAIL  the script's scenes (${SCENES.map((s) => s.n).join(", ")}) and this capture's steps (${Object.keys(steps).join(", ")}) differ: PL-6 adds no scene, update the capture`);
    code = 1;
  } else {
    filmStart = Date.now();
    for (const s of SCENES) {
      errors = []; let notes: string[] = [], failed = "";
      const t0 = Date.now();
      try { notes = await steps[s.n](); } catch (e) { failed = String(e).split("\n")[0].slice(0, 300); }
      const ms = Date.now() - t0;
      const text = await p.evaluate(() => document.body.innerText).catch(() => "");
      const chrome = chromeIn(text);
      const shot = `${String(s.n).padStart(2, "0")}-${s.scene.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}.png`;
      await p.screenshot({ path: join(OUT, shot) }).catch(() => undefined);
      const verdict = !failed && !chrome.length && !errors.length ? "PASS" : "FAIL";
      if (verdict === "FAIL") code = 1;
      results.push({ n: s.n, scene: s.scene, slot: s.slot, ms, verdict, url: p.url(), chrome, errors: [...errors], notes: failed ? [`step failed: ${failed}`, ...notes] : notes, shot });
      console.log(`${verdict}  scene ${s.n} ${s.scene} [${(ms/1000).toFixed(1)} s; slot ${s.slot}]${chrome.length ? ` — demo chrome: ${chrome.join(", ")}` : ""}${errors.length ? ` — page errors: ${errors.length}` : ""}${failed ? ` — ${failed}` : ""}`);
    }
  }
  filmMs = filmStart ? Date.now() - filmStart : 0;
  const video = p.video();
  await ctx.close();
  if (video) { await video.saveAs(join(OUT, "video.webm")); await video.delete(); }
  await browser.close();
} catch (e) {
  console.log(`FAIL  ${String(e).split("\n")[0]}`); code = code || 1;
} finally {
  writeFileSync(join(OUT, "capture.json"), JSON.stringify({ row: "DEMO-REHEARSAL (copy of PL-6 capture)", totalMs: filmMs, head, main, copy: `${NAME} :${PORT}`, at: new Date().toISOString(), viewport: "1440x900", recordingMode: RECORDING_OFF ? "off (mutation)" : "on", liveAi: "off", setup: setupNotes, chromeStrings: CHROME.map(([w]) => w), scenes: results, verdict: code ? "FAIL" : "PASS" }, null, 2));
  console.log(`total walk ${(filmMs/1000).toFixed(1)} s`);
  console.log(`${code ? "FAIL" : "PASS"}  ${results.filter((r) => r.verdict === "PASS").length} of ${SCENES.length} scenes; out: ${OUT}`);
  if (!KEEP) { try { iso("stop"); } catch { /* the copy stops itself at its ttl */ } }
}
process.exit(code);
