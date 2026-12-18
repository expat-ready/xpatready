// PL-1 (G1, BACKLOG 'Third track' PL-1; design/production-look-research-2026-12-08.md §3): the case page settles in under
// 2 s on the finished story. In a real browser at 1440 px as the case officer, on the family case's page:
//  * Budget (STANDARDS §9 through tests/speed_budget.cjs, P-184/P-215: judged on a quiet machine and on the nightly run,
//    reported "not judged" on a busy or GitHub-hosted one): after one warm-up load, the median of 3 loads has the Overview
//    usable (readiness, next step and deadline cards out of loading) at <= 1.0 s and every call done at <= 2.0 s.
//  * Judged everywhere (the lazy load and the one Prepare read, whatever the machine):
//    D1 no call of a section below the Overview starts before the Overview's own reads answered, or before 1.5 s
//       (the page's longest wait for them) — mutation: load the sections at once and this fails;
//    D2 the page reads /prepare once (three panels read it again under another key before PL-1);
//    D3 while the Overview's reads are slow, each section below draws a skeleton ("Loading …", role=status), and every
//       section is drawn once they answer (none left loading, the panels' own content on the page);
//    D4 an address naming a place on the page (#forms) loads every section at once (a jump never waits).
// The story is loaded here (reset first) unless the copy already holds a done one. No model call (US$0). Never the demo.
//   zsh studio/tools/isolated.sh rt_pl1 4475 start && tsx studio/tests/check_pl1_case_page_speed_browser.ts 4475
import { createRequire } from "node:module";
import { chromium, type Page } from "playwright";
import launchLib from "../acceptance/lib/launch-options.cjs";

const { speed } = createRequire(import.meta.url)("./speed_budget.cjs") as typeof import("./speed_budget.cjs");
const PORT = Number(process.argv[2] ?? 4475), BASE = `http://localhost:${PORT}`;
if (PORT === 4400) { console.log("refused: this check may reset the demo and load the finished story; run it on an isolated copy, never the demo (:4400)"); process.exit(2); }
let pass = 0, fail = 0;
const ok = (name: string, c: boolean, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 400)}` : ""}`); };
const call = async (method: string, path: string, body?: unknown) => {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { "x-actor": "user-A", "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
  return { status: r.status, body: await r.json().catch(() => null) as Record<string, any> | null }; // eslint-disable-line @typescript-eslint/no-explicit-any -- route answers read loosely, as the other API checks do
};

// 1. The finished story (as check_ir2d_finished_story_browser.ts).
let story = (await call("GET", "/demo/status")).body?.story ?? null;
if (story?.state !== "done" || !story?.cases?.family) {
  const reset = await call("POST", "/demo/reset", { confirm: "RESET" });
  const started = await call("POST", "/demo/checkpoints/finished-story", { confirm: "RESET" });
  ok("PL1-B0 setup: the demo resets and the finished story starts", reset.status < 300 && started.status === 202, [reset.status, started.status]);
  for (const until = Date.now() + 900_000; Date.now() < until;) {
    await new Promise((res) => setTimeout(res, 3000));
    story = (await call("GET", "/demo/status")).body?.story ?? null;
    if (story?.state !== "running") break;
  }
}
const caseId: string | null = story?.cases?.family ?? null;
ok("PL1-B1 setup: the finished story is done and names its family case", story?.state === "done" && !!caseId, story?.error ?? story?.state);
if (!caseId) { console.log(`\n${pass} passed, ${fail} failed`); process.exit(1); }

// The Overview's own reads (case page and Overview cards) and the reads only a section below makes.
const OVERVIEW = /\/runtime\/cases\/[^/]+\/(prepare|stages|reviews|questionnaire)(\?|$)/;
const SECTION = /\/runtime\/cases\/[^/]+\/(forms|findings|checklist|release-update|people\/privacy|earlier-facts|filing-changes|checks)(\?|$)|\/runtime\/items\//;
type Call = { url: string; start: number; end?: number };
const usable = () => ["readiness", "next", "deadline"].every((k) => { const e = document.querySelector(`[data-overview-${k}]`); return !!e && e.getAttribute(`data-overview-${k}`) !== "loading"; });

const b = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "light", reducedMotion: "reduce" });
const errors: string[] = [];
async function load(hash = "", slow?: (p: Page) => Promise<void>) {
  const p = await ctx.newPage(); p.on("pageerror", (e) => errors.push(String(e)));
  await p.goto(BASE); await p.evaluate(() => localStorage.setItem("xr-actor", "user-O"));
  if (slow) await slow(p);
  const calls: Call[] = [], of = new Map<object, Call>(); let t0 = 0;
  p.on("request", (r) => { if (r.url().includes("/api/")) { const c = { url: r.url().slice(BASE.length), start: Date.now() - t0 }; of.set(r, c); calls.push(c); } });
  const done = (r: object) => { const c = of.get(r); if (c) c.end = Date.now() - t0; };
  p.on("requestfinished", done); p.on("requestfailed", done);
  t0 = Date.now();
  await p.goto(`${BASE}/cases/${caseId}${hash}`);
  await p.waitForFunction(usable, null, { timeout: 60_000, polling: 10 });
  const overview = Date.now() - t0;
  // Every call done: no call open and none started for 1.5 s (the page's last section opens by then).
  for (let quiet = 0, until = Date.now() + 30_000; quiet < 1500 && Date.now() < until; quiet = calls.every((c) => c.end !== undefined) ? quiet + 100 : 0) await p.waitForTimeout(100);
  const all = Math.max(0, ...calls.filter((c) => !/\/api\/(demo|platform|health)/.test(c.url)).map((c) => c.end ?? 1e9));
  return { p, calls, overview, all };
}

// 2. The budget: one warm-up load (the copy's first compile of each route), then the median of 3.
await (await load()).p.close();
const runs: { overview: number; all: number }[] = [];
let sample: Awaited<ReturnType<typeof load>> | null = null;
for (let i = 0; i < 3; i++) { const r = await load(); runs.push({ overview: r.overview, all: r.all }); if (sample) await r.p.close(); else sample = r; }
const median = (xs: number[]) => [...xs].sort((x, y) => x - y)[1];
const ov = median(runs.map((r) => r.overview)), all = median(runs.map((r) => r.all));
const s1 = speed("PL1-S1 budget: the Overview is usable within 1.0 s (median of 3 loads)", ov <= 1000, { median_ms: ov, runs });
ok(s1.label, s1.ok, s1.detail);
const s2 = speed("PL1-S2 budget: every call of the case page is done within 2.0 s (median of 3 loads)", all <= 2000, { median_ms: all, runs });
ok(s2.label, s2.ok, s2.detail);

// 3. D1, D2 on a timed load.
const c = sample!.calls, overviewReads = c.filter((x) => OVERVIEW.test(x.url));
const readsDone = Math.max(...overviewReads.map((x) => x.end ?? 1e9)), sectionCalls = c.filter((x) => SECTION.test(x.url));
const early = sectionCalls.filter((x) => x.start < Math.min(readsDone, 1500) - 5);
ok("PL1-D1 fail: no section below the Overview reads anything before the Overview's reads answered (the lazy load)", sectionCalls.length > 0 && early.length === 0,
  { overview_reads_done_ms: readsDone, early: early.map((x) => `${x.url.replace(/[0-9a-f-]{36}/g, ":id")} @${x.start}`), sections: sectionCalls.length });
const prepares = c.filter((x) => /\/prepare(\?|$)/.test(x.url)).length;
ok("PL1-D2 fail: the page reads /prepare once (one shared read for the Overview and every panel)", prepares === 1, prepares);
// UI-9 (UI-SHELL-POLISH §11.3): the sections are tabs; the Overview tab draws its own (Steps), each other tab when opened.
const sp = sample!.p, tabTo = async (k: string) => { await sp.locator(`[data-case-tab=${k}]`).click(); await sp.waitForFunction(() => document.querySelectorAll("[data-case-tab-panel]:not([hidden]) [data-case-section-loading]").length === 0, null, { timeout: 30_000 }).catch(() => {}); };
const overviewLoading = await sp.evaluate(() => document.querySelectorAll("[data-case-section-loading]").length);
await tabTo("forms"); const forms = await sp.locator("#forms-h").waitFor({ timeout: 30_000 }).then(() => 1, () => 0);
await tabTo("notes"); const notes = await sp.locator("#notes").waitFor({ timeout: 30_000 }).then(() => 1, () => 0);
await tabTo("people"); await sp.locator("#agent-view").waitFor({ timeout: 30_000 }).catch(() => {}); await sp.waitForTimeout(1500);
const drawn = { overviewLoading, forms: forms === 1, notes: notes === 1, agent: await sp.evaluate(() => document.querySelectorAll("#agent-view [data-case-section-loading]").length) };
ok("PL1-D3 pass (UI-9): once loaded, the Overview tab has no skeleton left; Forms, Notes and the Agent view draw on their tabs", drawn.overviewLoading === 0 && drawn.forms && drawn.notes && drawn.agent === 0, drawn);
await sample!.p.close();

// 4. D3: a slow Overview read: each section waits on its skeleton, then draws.
{
  let release: () => void = () => {}; const held = new Promise<void>((res) => { release = res; });
  const p = await ctx.newPage(); p.on("pageerror", (e) => errors.push(String(e)));
  await p.goto(BASE); await p.evaluate(() => localStorage.setItem("xr-actor", "user-O"));
  await p.route(/\/runtime\/cases\/[^/]+\/stages$/, async (r) => { await held; await r.continue(); });
  await p.goto(`${BASE}/cases/${caseId}`);
  await p.locator("[data-case-section-loading]").first().waitFor({ timeout: 30_000 });
  const skeletons = await p.locator("[data-case-section-loading]").evaluateAll((els) => els.map((e) => ({ label: e.getAttribute("aria-label"), role: e.getAttribute("role") })));
  // UI-9: on the Overview tab the section below the Overview is Steps; the other tabs draw when opened.
  ok("PL1-D3 pass: while the Overview reads, each section below it on its tab shows its skeleton (role=status, \"Loading <section>\")",
    skeletons.length >= 1 && skeletons.every((x) => x.role === "status" && /^Loading /.test(x.label ?? "")), skeletons.map((x) => x.label));
  const formsEarly = await p.locator("#forms-h").count();
  ok("PL1-D3 fail: the Forms panel is not drawn while the Overview still reads", formsEarly === 0, formsEarly);
  release();
  await p.locator("[data-case-tab=forms]").click();   // UI-9: Forms is its own tab
  await p.locator("#forms-h").waitFor({ timeout: 30_000 });
  await p.waitForFunction(() => document.querySelectorAll("[data-case-section-loading]").length === 0, null, { timeout: 30_000 });
  ok("PL1-D3 pass: once it answers, every section draws (no skeleton left)", true);
  await p.close();
}

// 5. D4: an address naming a place on the page loads every section at once.
{
  const r = await load("#forms");
  const forms = r.calls.find((x) => /\/forms(\?|$)/.test(x.url)), prep = r.calls.find((x) => /\/prepare(\?|$)/.test(x.url));
  ok("PL1-D4 pass: with #forms in the address the sections load with the Overview (Forms is read before /prepare answers)", !!forms && !!prep && forms.start <= (prep.end ?? 0), { forms: forms?.start, prepare_done: prep?.end });
  const inView = await r.p.evaluate(() => { const t = document.getElementById("forms")?.getBoundingClientRect().top ?? 1e9; return t >= 0 && t < window.innerHeight; });
  ok("PL1-D4 pass: the page lands on Forms", inView);
  await r.p.close();
}

ok("PL1-B2 pass: no page error on any load", errors.length === 0, errors.slice(0, 3));
await b.close();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
