// PL-22-K5 (PL-22a audit K5, founder A631; ledger K-16 "record home"): the case page is a case home. At 1440 px the first
// viewport holds the title, one status, the Next step panel (readiness · next step · deadline) and the people cards; the
// IDs (case number, reference, CICC number), the release, the client line, the case team, the employer link, the
// household's 485-question line and the notes line fold into Details: closed by default, opened by Tab and Enter (or
// Space), its state kept per case in this browser. Fails if a Details field is missing from the page, or if Details
// cannot be opened from the keyboard (mutation line in the PR: drop a field, or make the summary a mouse-only div).
// Also: words in the first viewport at 1440 px <= 120, no sideways scroll at 375 px, axe serious/critical 0 at both.
// Loads the configured checkpoint when the copy has no case (about 2 minutes). No model call (US$0).
//   zsh studio/tools/isolated.sh screens_k5 4447 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_pl22_k5_case_home_browser.ts 4447 xr_studio_screens_k5
// (the form run-suites.sh reads; it starts and stops the copy itself. By hand, stop it after: isolated.sh screens_k5 4447 stop)
import { createRequire } from "node:module";
import { request } from "node:http";
import { chromium, type Page } from "playwright";
import { PORT, call } from "../acceptance/lib/m3.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";

const BASE = `http://localhost:${PORT}`;
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");
let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 600)}` : ""}`); };

// ---------------------------------------------------------------- the walk
const post = (path: string, body: unknown) => new Promise<{ status: number }>((done) => {
  const data = JSON.stringify(body);
  const rq = request({ host: "127.0.0.1", port: PORT, path: `/api${path}`, method: "POST", timeout: 1_200_000, headers: { "content-type": "application/json", "x-actor": "user-A", "content-length": Buffer.byteLength(data) } }, (r) => { r.resume(); r.on("end", () => done({ status: r.statusCode ?? 0 })); });
  rq.on("timeout", () => rq.destroy(new Error("no answer in 20 minutes"))); rq.on("error", () => done({ status: 0 })); rq.end(data);
});
let cases = (await call("GET", "/runtime/cases")).body?.cases ?? [];
if (!cases.some((c: { reference: string }) => c.reference === "SAMPLE-VV-FAMILY-1")) {
  const r = await post("/demo/reset", { confirm: "RESET" }), l = r.status < 300 ? await post("/demo/load", { sample: "configured" }) : r;
  if (l.status >= 300) { console.log(`STOP  the configured checkpoint did not load: ${l.status}`); process.exit(2); }
  cases = (await call("GET", "/runtime/cases")).body?.cases ?? [];
}
const c = cases.find((x: { reference: string }) => x.reference === "SAMPLE-VV-FAMILY-1");
ok("setup: the configured checkpoint's family case (SAMPLE-VV-FAMILY-1) is on the copy", !!c, cases.map((x: { reference: string }) => x.reference));
if (!c) process.exit(1);
const id: string = c.id;

const b = await chromium.launch(launchLib.launchOptions({ headless: true }));
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
await ctx.addInitScript(() => { localStorage.setItem("xr-actor", "user-O"); });
const p = await ctx.newPage(); const errs: string[] = [];
p.on("pageerror", (e) => errs.push(e.message)); p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource|status of 4\d\d/.test(m.text())) errs.push(m.text()); });
// UI-9: Forms is its own tab, so the case home settles on the Overview alone.
const settle = async (pg: Page) => { await pg.locator("#overview").waitFor({ timeout: 60_000 }); await pg.locator("#overview [data-slot=skeleton]").first().waitFor({ state: "detached", timeout: 30_000 }).catch(() => {}); await pg.waitForTimeout(1200); };
const axe = async (pg: Page, name: string) => { const v = (await new AxeBuilder({ page: pg }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations.filter((x) => x.impact === "serious" || x.impact === "critical");
  ok(`K5 axe: ${name}: no serious or critical WCAG 2.2 A/AA violation on the case page`, v.length === 0, v.map((x) => `${x.id} (${x.nodes.length}): ${x.nodes[0]?.target}`)); };
// The PL-22a method's count (audit method.md, shoot.cjs): words of visible text inside main whose box meets the first viewport.
const wordsInView = (pg: Page) => pg.evaluate(() => { const main = document.querySelector("main")!; let n = 0; const tw = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
  while (tw.nextNode()) { const t = tw.currentNode, e = t.parentElement; if (!e) continue; const r = e.getBoundingClientRect(), s = getComputedStyle(e); if (!(r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none")) continue;
    if (r.top < innerHeight && r.bottom > 0) n += (t.textContent ?? "").trim().split(/\s+/).filter(Boolean).length; } return n; });
const inView = (pg: Page, sel: string) => pg.evaluate((s) => { const e = document.querySelector(s); if (!e) return false; const r = e.getBoundingClientRect(); return r.width > 0 && r.top < innerHeight && r.bottom > 0; }, sel);

// Every field the old header carried, now inside Details (one selector each; the employer line only where the case has one).
const FIELDS = ["[data-case-number-h]", "[data-case-own-reference]", "[data-case-release]", "[data-case-client-line]", "[data-testid=case-team]", "[data-case-team-open]", "[data-case-household-line]", "[data-household-to-confirm]", "[data-overview-notes]"];
if (c.employer_link ?? (await call("GET", `/runtime/cases/${id}/questionnaire?mode=agent`)).body?.case?.employer_link) FIELDS.push("[data-testid=employer-link]");

await p.goto(`${BASE}/cases/${id}`); await settle(p);
const words = await wordsInView(p);
ok("K5 pass: words in the first viewport at 1440 px <= 120 (before: 260 on origin/main)", words <= 120, words);
const home = await Promise.all(["h1 [data-case-title]", "h1 [data-case-title] ~ span", "[data-overview-next]", "[data-overview-readiness]", "[data-overview-deadline]", "[data-case-people-cards]", "[data-client-card], [data-case-people-cards] p.font-medium", "[data-case-details] > summary"].map((s) => inView(p, s)));
ok("K5 pass: the first viewport holds the title, its one status, the Next step panel, the people cards (with the client questionnaire card) and the Details line", home.every(Boolean), home);
ok("K5 pass: the panels start below the first viewport at 1440 px (People and filings is not in it; the index row closes the home)", !(await inView(p, "[data-people-filings]")));
const persons = await p.locator("[data-overview-person]").evaluateAll((xs) => xs.map((x) => x.textContent));
const want = c.people ?? (await call("GET", `/runtime/cases/${id}/questionnaire?mode=agent`)).body?.case?.people ?? [];
ok("K5 pass: one people card per person on the case (name and role), never the application row", persons.length === want.filter((x: { role: string }) => x.role !== "case").length && persons.length >= 1, persons);
ok("K5 pass: the h1 carries one status and no IDs (the case number, the reference and the release moved to Details)", (await p.locator("h1 [data-case-number-h], h1 [data-case-own-reference], h1 [data-case-release]").count()) === 0);

// Details: closed by default; every field on the page (once) but not shown.
const det = p.locator("[data-case-details]");
ok("K5 pass: Details is closed by default", (await det.getAttribute("data-case-details")) === "closed" && !(await det.evaluate((d) => (d as HTMLDetailsElement).open)));
const counts = await Promise.all(FIELDS.map((s) => p.locator(`[data-case-details-body] ${s}`).count()));
ok("K5 fail-guard: every Details field is on the page, inside Details, once (a field dropped fails here)", counts.every((n) => n === 1), Object.fromEntries(FIELDS.map((s, i) => [s, counts[i]])));
const hiddenNow = await Promise.all(FIELDS.map((s) => p.locator(`[data-case-details-body] ${s}`).isVisible()));
ok("K5 pass: closed, none of them is shown", hiddenNow.every((v) => !v), hiddenNow);
ok("K5 pass: the CICC number is inside Details, not in the first viewport", /CICC/.test(await p.locator("[data-case-details-body]").textContent() ?? "") && !(await p.evaluate(() => [...document.querySelectorAll("main *")].some((e) => e.closest("[data-case-details-body]") === null && /CICC/.test([...e.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join(""))))));

// Keyboard only: Tab from the title reaches the summary; Enter opens it, Space closes it, Enter opens it again.
await p.locator("h1").click({ position: { x: 2, y: 2 } }).catch(() => {});
let reached = false;
for (let i = 0; i < 15 && !reached; i++) { await p.keyboard.press("Tab"); reached = await p.evaluate(() => document.activeElement?.matches("[data-case-details] > summary") ?? false); }
ok("K5 fail-guard: Details is reachable by Tab (a mouse-only control fails here)", reached);
await p.keyboard.press("Enter"); await p.waitForTimeout(300);
const shown = await Promise.all(FIELDS.map((s) => p.locator(`[data-case-details-body] ${s}`).isVisible()));
ok("K5 pass: Enter opens Details and every field shows", (await det.getAttribute("data-case-details")) === "open" && shown.every(Boolean), Object.fromEntries(FIELDS.map((s, i) => [s, shown[i]])));
const tabTo = async (sel: string) => { for (let i = 0; i < 25; i++) { await p.keyboard.press("Tab"); if (await p.evaluate((s) => document.activeElement?.matches(s) ?? false, sel)) return true; } return false; };
ok("K5 pass: inside Details, the Case team button and the client's cases link are reached by Tab", await tabTo("[data-case-client], [data-case-client-name][href]") && await tabTo("[data-case-team-open]"));
await p.locator("[data-case-details] > summary").focus(); await p.keyboard.press("Space"); await p.waitForTimeout(300);
ok("K5 pass: Space closes it again", (await det.getAttribute("data-case-details")) === "closed");
await p.keyboard.press("Enter"); await p.waitForTimeout(300);

// Kept per case: open survives a reload; another case starts closed.
await p.reload(); await settle(p);
ok("K5 pass: its state is kept per case (still open after a reload)", (await p.locator("[data-case-details]").getAttribute("data-case-details")) === "open");
// A second case to move to (the configured checkpoint has only the family case): opened on the same combination.
let other = cases.find((x: { id: string; reference: string }) => x.id !== id) as { id: string } | undefined;
if (!other) { const made = await call("POST", "/runtime/cases", { combinationId: c.combination_id ?? (await call("GET", `/runtime/cases/${id}/questionnaire?mode=agent`)).body?.case?.combination_id, reference: `K5-${Date.now()}`, clientActor: "user-P", principal: { displayName: "Sample Client K5" } }); other = made.body?.id ? { id: made.body.id } : undefined; }
ok("setup: a second case to move to (for the per-case state)", !!other);
if (other) { await p.goto(`${BASE}/cases/${other.id}`); await settle(p); ok("K5 pass: another case's Details starts closed (the state is that case's)", (await p.locator("[data-case-details]").getAttribute("data-case-details")) === "closed"); }
await p.goto(`${BASE}/cases/${id}`); await settle(p);
// Review r1 I1: inside the app (no reload) the page keeps its component; each case still reads its own state.
if (other) {
  const inApp = async (to: string) => { await p.evaluate((u) => { window.history.pushState({}, "", u); window.dispatchEvent(new PopStateEvent("popstate")); }, to); await p.waitForFunction((u) => location.pathname === u, to); await settle(p); };
  await inApp(`/cases/${other.id}`);
  ok("K5 fail-guard (review I1): moving inside the app from an open case to another, that case's Details is closed", (await p.locator("[data-case-details]").getAttribute("data-case-details")) === "closed");
  await p.goBack(); await p.waitForFunction((u) => location.pathname === u, `/cases/${id}`); await settle(p);
  ok("K5 pass (review I1): Back inside the app to the first case, its Details is open again", (await p.locator("[data-case-details]").getAttribute("data-case-details")) === "open");
  // Both cases are now loaded in this page (no loading screen between them): the state must still follow the case.
  await inApp(`/cases/${other.id}`);
  ok("K5 fail-guard (review I1): again to the other case, already loaded: closed (never the open state of the case before)", (await p.locator("[data-case-details]").getAttribute("data-case-details")) === "closed");
  await inApp(`/cases/${id}`);
  ok("K5 fail-guard (review I1): again to the first case, already loaded: open (never the closed state of the case before)", (await p.locator("[data-case-details]").getAttribute("data-case-details")) === "open");
}
await axe(p, "1440 px, Details open");
await p.locator("[data-case-details] > summary").click(); await p.waitForTimeout(300);
await axe(p, "1440 px, Details closed");

await p.setViewportSize({ width: 375, height: 800 }); await p.goto(`${BASE}/cases/${id}`); await settle(p);
ok("K5 pass: 375 px: no sideways scroll", await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), await p.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]));
await axe(p, "375 px");
ok("K5: no page error or console error during the walk", errs.length === 0, errs.slice(0, 3));
await b.close();
console.log(`\n${pass}/${pass + fail} passed`);
process.exit(fail ? 1 : 0);
