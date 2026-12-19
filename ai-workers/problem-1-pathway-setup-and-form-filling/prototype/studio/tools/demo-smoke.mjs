// M4 (A19 (j), master plan 08-monitoring.md): the smoke walk run after every demo update (.github/workflows/demo-update.yml).
// A person's journey by screens, read-only: the copy's health (GET /api/health, M1), then by role — the Configuration
// author's Content; the Case officer's Cases, the finished-story case and its forms (Prepare application);
// Client A's questionnaire on that case; DEMO-LINK: the Release 1 screens (the staff Home, Leads and the Bookings
// calendar, which show the firm sign-in card to a visitor not signed in, and the Sample firm's public booking page with its
// Sample consultation type, "Introductory consultation" (before IR-2b "Free consultation (Sample)"), seeded by api/src/front-office/booking-seed.ts). It presses no button (no priced button, no write, live AI untouched) and only
// opens pages. Each screen fails on: a script error on the page, a server error (5xx) from /api, an error notice
// ("could not be loaded", "went wrong", …), or the screen's own content not appearing within 20 s. The first screen that
// breaks ends the walk, named in the output and in $GITHUB_STEP_SUMMARY, with a screenshot when --shots is given.
// The case: the finished story's (reference SAMPLE-VV-FAMILY-1, Demo › Load the finished story); with no finished story
// on the copy, the newest case; with no case at all, the case screens are skipped and said so (a reset demo is not broken).
//   node studio/tools/demo-smoke.mjs [--base http://localhost:4400] [--shots <dir>] [--timeout-ms 20000]
// Exit 0 every screen worked · 1 a screen broke (named) · 2 the walk could not run (no browser). US$0, no model call.
import { appendFileSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";
import { createRequire } from "node:module";

const arg = (name, dflt) => { const i = process.argv.indexOf(name); return i > 0 && process.argv[i + 1] ? process.argv[i + 1] : dflt; };
const BASE = arg("--base", "http://localhost:4400").replace(/\/$/, ""), SHOTS = arg("--shots", ""), WAIT = Number(arg("--timeout-ms", "20000"));
const STORY_REF = "SAMPLE-VV-FAMILY-1";
// IR-2b: the seed names it "Introductory consultation"; a demo seeded before keeps "Free consultation (Sample)" until its
// next Demo › Reset renames it (demo-reset.ts renameFormerSampleType), and the deploy does not reset, so either name counts.
const SAMPLE_TYPE = "Introductory consultation", BOOK = "/book/sample-firm";   // DEMO-LINK (booking-seed.ts SAMPLE_TYPE)
const SAMPLE_TYPE_TEXT = /Introductory consultation|Free consultation \(Sample\)/;   // the seed's name, or the one it gave before IR-2b
const AUTHOR = "user-A", OFFICER = "user-O";
const t0 = Date.now(), lines = [], writes = [];
const say = (l) => { lines.push(l); console.log(l); };
const summary = (title, rows) => {
  if (!process.env.GITHUB_STEP_SUMMARY) return;
  try { appendFileSync(process.env.GITHUB_STEP_SUMMARY, [`### ${title}`, ...rows.map((r) => `- ${r}`), ""].join("\n") + "\n"); } catch { /* the summary is a convenience */ }
};
/** One read of the API, given up after the screen wait (review M2: a copy that accepts and never answers is named, never
 *  waited on for the step's whole limit). A copy that does not answer throws, in words. */
const api = async (path, actor) => {
  const r = await fetch(`${BASE}/api${path}`, { headers: actor ? { "x-actor": actor } : {}, signal: AbortSignal.timeout(WAIT) })
    .catch((e) => { throw new Error(e?.name === "TimeoutError" ? `no answer within ${WAIT / 1000} s` : `no answer (${String(e?.cause?.code ?? e?.message ?? e)})`); });
  return { status: r.status, body: await r.json().catch(() => null) };
};
class Broke extends Error { constructor(screen, why) { super(`${screen}: ${why}`); this.screen = screen; this.why = why; } }

/** One screen: open `path` as `actor`, wait for `expect` (a locator maker), let the page's reads settle (at most 5 s),
 *  and fail on errors met on the way. `later`: what a later screen of the same page owns (its reads, by path, and its
 *  section), so a break there is named by that screen, not this one. */
async function screen(page, name, actor, path, expect, extra, later = null, missing = null) {
  const errors = [], server = [];
  const onError = (e) => errors.push(String(e?.message ?? e).split("\n")[0].slice(0, 200));
  const onResponse = (r) => { const u = new URL(r.url()); if (u.pathname.startsWith("/api/") && r.status() >= 500 && !later?.reads.test(u.pathname)) server.push(`${r.request().method()} ${u.pathname} answered ${r.status()}`); };
  page.on("pageerror", onError); page.on("response", onResponse);
  const started = Date.now();
  try {
    await page.evaluate((a) => localStorage.setItem("xr-actor", a), actor);
    const res = await page.goto(BASE + path, { waitUntil: "domcontentloaded", timeout: WAIT });
    if (!res || res.status() >= 400) throw new Broke(name, `the page answered ${res?.status() ?? "nothing"}`);
    const want = expect(page);
    const appeared = await want.first().waitFor({ state: "visible", timeout: WAIT }).then(() => true, () => false);
    // Let the page's other reads land before the error checks (at most 5 s; a page that keeps reading, as Prepare
    // application does while a copy is being made, never settles, and that is said, not a break).
    if (appeared && !(await page.waitForLoadState("networkidle", { timeout: 5000 }).then(() => true, () => false))) say(`NOTE  ${name}: the page was still reading after 5 s`);
    // A failed read shows as a danger notice (role=alert) with these words (web/src: "could not be loaded", "could not
    // be opened", "could not load", "went wrong"); a script error or a 5xx is a break even when the content appeared.
    const alertSel = later ? `[role="alert"]:not(${later.section} [role="alert"])` : '[role="alert"]';
    const alerts = (await page.locator(alertSel).allInnerTexts().catch(() => [])).map((t) => t.split("\n")[0].trim()).filter((t) => /could not|cannot be (loaded|opened)|went wrong|failed to/i.test(t));
    if (errors.length) throw new Broke(name, `a script error on the page: ${errors[0]}`);
    if (server.length) throw new Broke(name, `a server error: ${server[0]}`);
    if (alerts.length) throw new Broke(name, `the page shows "${alerts[0].slice(0, 160)}"`);
    if (!appeared) throw new Broke(name, `${missing ?? want.toString().replace(/^locator\(/, "").slice(0, 120) + " did not appear"} within ${WAIT / 1000} s`);
    if (extra) await extra(page);
    if (errors.length) throw new Broke(name, `a script error on the page: ${errors[0]}`);
    if (server.length) throw new Broke(name, `a server error: ${server[0]}`);
    say(`PASS  ${name} (${((Date.now() - started) / 1000).toFixed(1)} s)`);
  } catch (e) {
    if (SHOTS) { try { mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: join(SHOTS, "broke.png"), fullPage: false }); } catch { /* best effort */ } }
    throw e instanceof Broke ? e : new Broke(name, String(e?.message ?? e).split("\n")[0].slice(0, 200));
  } finally { page.off("pageerror", onError); page.off("response", onResponse); }
}

async function walk() {
  // 1. The copy's health (M1): a database down, a full disk or a stuck fill queue named before any page opens.
  const h = await api("/health").catch((e) => ({ status: 0, body: { error: e.message } }));
  // (a copy that does not answer at all, or not within the wait, is named here: "Health: the copy does not answer")
  if (h.status !== 200) {
    const parts = (h.body?.failing ?? []).map((k) => `${k} — ${h.body?.checks?.[k]?.words ?? ""}`).join("; ");
    throw new Broke("Health (/api/health)", h.status === 0 ? `the copy does not answer (${h.body?.error})` : `${h.status}: ${parts || JSON.stringify(h.body).slice(0, 200)}`);
  }
  say(`PASS  Health (/api/health): commit ${String(h.body?.sha ?? "").slice(0, 9)}, ${h.body?.checks?.disk?.free_gb} GB free, ${h.body?.checks?.fill_queue?.waiting ?? 0} copies in the fill queue`);

  // The case to walk, from the case officer's own list (the same read as the Cases screen), every page of it (review m5:
  // the list is 50 a page, newest first, so an older finished story is on a later page).
  const rows = [];
  for (let after = "", pages = 0; pages < 20; pages++) {
    const list = await api(`/runtime/cases?take=100${after ? `&after=${encodeURIComponent(after)}` : ""}`, OFFICER).catch((e) => { throw new Broke("Cases (/cases), as the Case officer", `the case list read: ${e.message}`); });
    if (list.status !== 200 || !Array.isArray(list.body?.cases)) throw new Broke("Cases (/cases), as the Case officer", `the case list read answered ${list.status}`);
    rows.push(...list.body.cases);
    if (rows.some((c) => c.reference === STORY_REF) || !list.body.next) break;
    after = list.body.next;
  }
  const story = rows.find((c) => c.reference === STORY_REF) ?? null;
  const theCase = story ?? [...rows].sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)))[0] ?? null;

  let browser;   // LR-183: the studio's shared rule for the older checks (acceptance/lib/launch-options.cjs chromiumOptions)
  try { browser = await chromium.launch(createRequire(import.meta.url)("../acceptance/lib/launch-options.cjs").chromiumOptions({ headless: true })); }
  catch (e) { const err = new Error(`no browser could start: ${String(e?.message ?? e).split("\n")[0]}`); err.cannotRun = true; throw err; }
  try {
    const page = await (await browser.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
    // Read-only: every write a page makes is listed (none expected); none is pressed by the walk itself.
    page.on("request", (r) => { const u = new URL(r.url()); if (u.pathname.startsWith("/api/") && !["GET", "HEAD"].includes(r.method())) writes.push(`${r.method()} ${u.pathname}`); });
    await page.goto(`${BASE}/api/session`, { timeout: WAIT }); // the origin, so the simulated person can be chosen

    // 2. Configuration author: Content.
    await screen(page, "Content (/), as the Configuration author", AUTHOR, "/", (p) => p.getByRole("heading", { level: 1, name: "Content" }));
    // DEMO-LINK, BK-384: the staff Home, reached from the Studio's menu ("Staff home" → /home; its left menu lists the
    // Release 1 screens once someone is signed in, the "Release 1 screens" box is gone). Staff pages show the
    // firm sign-in card to a visitor not signed in (the walk signs in to nothing: no write); either heading is the page working.
    const staffPage = (h1) => (p) => p.getByRole("heading", { level: 1 }).filter({ hasText: new RegExp(`^(${h1}|Sign in to your firm)$`) });
    await screen(page, "Staff home (/home)", AUTHOR, "/home", staffPage("Home"));
    await screen(page, "Leads (/front-office/leads)", AUTHOR, "/front-office/leads", staffPage("Leads"));
    await screen(page, "Bookings calendar (/front-office/bookings)", AUTHOR, "/front-office/bookings", staffPage("Bookings"));
    await screen(page, `Public booking page (${BOOK})`, AUTHOR, BOOK, (p) => p.locator("[data-type-card]").filter({ hasText: SAMPLE_TYPE_TEXT }), undefined, null, `the Sample consultation type "${SAMPLE_TYPE}" is not on the page`);
    await screen(page, `Booking times (${BOOK}/sample-free-consultation)`, AUTHOR, `${BOOK}/sample-free-consultation`, (p) => p.getByRole("heading", { level: 1, name: "Choose a time" }));
    // 3. Case officer: Cases.
    await screen(page, "Cases (/cases), as the Case officer", OFFICER, "/cases", (p) => p.getByRole("heading", { level: 1, name: "Cases" }),
      theCase ? async (p) => { if (!(await p.getByText(theCase.reference, { exact: true }).first().waitFor({ state: "visible", timeout: WAIT }).then(() => true, () => false))) throw new Broke("Cases (/cases), as the Case officer", `the case ${theCase.reference} is not in the list`); } : undefined);
    if (!theCase) { say("SKIP  Case page, Forms and Client questionnaire: no case on this copy (Demo › Load the finished story adds one)"); return { story: false, skipped: true }; }
    if (!story) say(`NOTE  no finished story on this copy: walking the newest case, ${theCase.reference}`);
    // 4. The case page.
    const casePath = `/cases/${theCase.id}`;
    const FORMS = 'section[aria-labelledby="forms-h"]';
    await screen(page, `Case page (${casePath}, ${theCase.reference})`, OFFICER, casePath, (p) => p.locator("[data-case-home]").filter({ has: p.getByRole("heading", { level: 1 }) }).filter({ hasText: theCase.reference }),   // PL-22-K5: the reference is in the case home's Details (text, not shown until opened)
      undefined, { reads: /^\/api\/runtime\/cases\/[^/]+\/forms$/, section: FORMS });
    // 5. Its forms: Prepare application on the case page's Forms tab (UI-9: each tab its own address), loaded with at least one
    //    form (or the words that none applies).
    await screen(page, `Forms (Prepare application on ${theCase.reference})`, OFFICER, `${casePath}/forms`, (p) => p.locator(`${FORMS} li, ${FORMS} p:has-text("No form applies")`),
      async (p) => {
        const sec = p.locator(FORMS);
        const forms = await sec.locator("li").count();
        if (story && forms === 0) throw new Broke(`Forms (Prepare application on ${theCase.reference})`, "the finished story's case lists no form");
        say(`NOTE  ${forms} form rows on ${theCase.reference}`);
      });
    // 6. The client: the questionnaire on that case, as the case's own client login.
    const view = await api(`/runtime/cases/${theCase.id}/questionnaire?mode=agent`, OFFICER).catch((e) => ({ status: 0, body: { error: e.message } }));
    const client = view.body?.case?.client;
    if (typeof client === "string" && client) {
      const qPath = `/cases/${theCase.id}/questionnaire`;
      await screen(page, `Client questionnaire (${qPath}), as the case's client`, client, qPath, (p) => p.getByRole("heading", { level: 1, name: "Client questionnaire" }), undefined, null, "the questionnaire did not open for the client");
    } else say(`SKIP  Client questionnaire: the case view names no client (${view.status})`);
    return { story: !!story, skipped: false };
  } finally { await browser.close().catch(() => {}); }
}

let code = 0;
try {
  const r = await walk();
  const secs = ((Date.now() - t0) / 1000).toFixed(1);
  say(`SMOKE PASS in ${secs} s${r.story ? "" : r.skipped ? " (no case on the copy)" : " (no finished story: newest case)"}`);
  if (writes.length) say(`NOTE  the pages made ${writes.length} write(s) by themselves: ${[...new Set(writes)].slice(0, 5).join(", ")}`);
  summary("Smoke walk: every screen works", [...lines.filter((l) => !l.startsWith("SMOKE")).map((l) => l.replace(/^(\w+)\s+/, "$1 · ")), `${secs} s`]);
} catch (e) {
  if (e?.cannotRun) { code = 2; say(`SMOKE NOT RUN: ${e.message}`); summary("Smoke walk: not run", [e.message]); }
  else {
    code = 1;
    const screenName = e instanceof Broke ? e.screen : "the walk", why = e instanceof Broke ? e.why : String(e?.message ?? e);
    say(`BROKE  ${screenName} — ${why}`);
    say(`SMOKE FAIL: broke at ${screenName}`);
    summary(`Smoke walk: BROKE at ${screenName}`, [why, ...lines.filter((l) => l.startsWith("PASS")).map((l) => `worked · ${l.slice(6)}`), SHOTS ? `screenshot: ${join(SHOTS, "broke.png")}` : ""].filter(Boolean));
  }
}
process.exit(code);
