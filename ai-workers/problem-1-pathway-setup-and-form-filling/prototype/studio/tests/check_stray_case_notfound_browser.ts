// STRAY-CASE-NOTFOUND (QA-1343, Major, film path; IR-12 BR-6 "one not-found page for every unknown address"): an address
// under /cases whose id names no case shows the product's Page not found with "Back to cases", never the red notice
// "This case could not be opened", a page drawn for a case that does not exist, or a blank screen. In a real browser on
// an isolated copy at 1440 px, in three sign-in states: signed out (a fresh browser), a picker person (the simulated
// Case officer) and the Owner signed in to the firm (the firm's frame).
//   pass: each of the row's addresses (/cases/client, /cases/new, a made-up id, a real id with one letter added,
//         /cases/%20, a 300-letter id) shows the not-found body: the heading, the address asked, "Back to cases" → /cases,
//         with no word about a reset, and no read of that id is sent to the api;
//   pass: the same for the case's pages under a wrong id (eligibility, review, questionnaire, representative-review,
//         representative-review/1, sheet/x), and for an id of the right shape that names no case;
//   pass: "Back to cases" opens the case list;
//   fail side (the guard must not hide a real page): a real case opens as before for the officer and the Owner, its
//         its old eligibility address lands on the case (ELIG-OFF-CASE, P-1095 (3)); the case's own client keeps "This page is for the case officer" on the case address;
//   api:  a malformed id answers 404 "No such case." before any query (on main: the database's refusal, "it may have been
//         removed by a reset"); a real case still answers 200.
// Mutation (the PR body): the guard taken off the `:id` route → every "/cases/<x> shows Page not found" line fails.
// Sample firm and people; live AI off, US$0, no model or vendor call.
//   zsh studio/tools/isolated.sh screens_stray 4441 start PLATFORM_IDENTITY=local && tsx studio/tests/check_stray_case_notfound_browser.ts 4441 xr_studio_screens_stray
import { chromium, type BrowserContext, type Page } from "playwright";
import { call, CLIENT, firms, openCase, PORT, signInStaff, sql, yearsAgo } from "../acceptance/lib/m3.ts";
import { recorder } from "./runtime/api.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";

if (PORT === 4400) { console.log("refused: never the demo"); process.exit(2); }
const { ok, summary } = recorder();
const BASE = `http://localhost:${PORT}`;
const AUTHOR = "user-A", OWNER = "user-R";

// ------------------------------------------------------------------------------------------------ setup (Sample)
const comboId = (key: string) => sql(`select c.id from combination c where c.combination_key='${key}' and exists (select 1 from config_release r where r.combination_id=c.id)`);
if (!comboId("vv.single")) { const l = await call("POST", "/demo/load", { sample: "configured" }, AUTHOR); if (l.status >= 300) { console.error("STOP  the configured checkpoint did not load", l.status); process.exit(2); } }
const f = await firms();
const officer = f.officer ?? "user-O";
const real = await openCase(comboId("vv.single")!, [{ role: "principal", name: "Sample Stray Address", dob: yearsAgo(40) }], f.rep ? { representative: f.rep, caseOfficers: [officer] } : undefined);
const UNKNOWN = "00000000-0000-4000-8000-000000000000";   // the right shape, no such case
const LONG = "a".repeat(300);
/** The row's six addresses: what is typed after /cases/, and the id the page would have asked the api for. */
const STRAY: { name: string; typed: string; id: string }[] = [
  { name: "/cases/client", typed: "client", id: "client" },
  { name: "/cases/new", typed: "new", id: "new" },
  { name: "a made-up id", typed: "zz-not-real-1", id: "zz-not-real-1" },
  { name: "a real id with one letter added", typed: `${real.id}x`, id: `${real.id}x` },
  { name: "/cases/%20", typed: "%20", id: "%20" },
  { name: "a 300-letter id", typed: LONG, id: LONG },
];
const UNDER = ["eligibility", "review", "questionnaire", "representative-review", "representative-review/1", "sheet/x"];

const browser = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
const errors: string[] = [];
type State = { name: string; actor?: string; staff?: string };
const STATES: State[] = [
  { name: "signed out" },
  { name: "a picker person (Case officer)", actor: officer },
  { name: "the Owner, signed in", staff: OWNER },
];
async function open(s: State): Promise<{ ctx: BrowserContext; p: Page; api: string[] }> {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "light", reducedMotion: "reduce" });
  if (s.actor) await ctx.addInitScript((a) => { try { if (!localStorage.getItem("xr-actor")) localStorage.setItem("xr-actor", a); } catch { /* private window */ } }, s.actor);
  if (s.staff && !(await signInStaff(ctx, BASE, s.staff))) { console.error("STOP  setup: the local sign-in is missing (start the copy with PLATFORM_IDENTITY=local)"); process.exit(2); }
  const p = await ctx.newPage(), api: string[] = [];
  p.on("request", (r) => { const u = new URL(r.url()); if (u.pathname.startsWith("/api/runtime/cases/")) api.push(u.pathname); });
  p.on("pageerror", (e) => errors.push(`${s.name}: ${e.message}`));
  return { ctx, p, api };
}
/** What the page shows once it has settled: the not-found body's parts, and the words that must not be there. */
async function seen(p: Page, address: string) {
  await p.goto(`${BASE}${address}`);
  const found = await p.locator("[data-not-found]").waitFor({ timeout: 15_000 }).then(() => true, () => false);
  await p.waitForLoadState("networkidle");
  const text = await p.locator("body").innerText();
  const back = p.locator("[data-not-found-back]");
  return {
    found,
    heading: found ? (await p.getByRole("heading", { level: 1 }).allInnerTexts()).map((t) => t.trim()) : [],
    asked: found ? (await p.locator("[data-not-found-address]").innerText()).trim() : "",
    back: (await back.count()) === 1 ? `${(await back.innerText()).trim()} → ${await back.getAttribute("href")}` : "",
    red: /could not be opened|could not be loaded|No such case|No such client|No such answer sheet|removed by a reset|Client questionnaire|This page is for the case officer/.test(text),
    title: await p.title(),
  };
}
const good = (v: Awaited<ReturnType<typeof seen>>) => v.found && v.heading.length === 1 && v.heading[0] === "Page not found" && v.back === "Back to cases → /cases" && !v.red && /^(Page not found|No such page) · /.test(v.title);   // the tab: the not-found page's name, or the case area's own catch-all name

// ------------------------------------------------------------------------------------------------ the three states
for (const s of STATES) {
  const { ctx, p, api } = await open(s);
  for (const a of STRAY) {
    api.length = 0;
    const v = await seen(p, `/cases/${a.typed}`);
    ok(`QA-1343 pass (${s.name}): ${a.name} shows Page not found with "Back to cases", no red notice, no word of a reset`, good(v), { ...v, asked: v.asked.slice(0, 60) });
    ok(`QA-1343 pass (${s.name}): ${a.name} sends no read of that id to the api`, api.length === 0, api.map((x) => x.slice(0, 80)));
  }
  for (const u of UNDER) {
    const v = await seen(p, `/cases/zz-not-real-1/${u}`);
    ok(`QA-1343 pass (${s.name}): /cases/<wrong id>/${u} shows Page not found with "Back to cases"`, good(v), v);
  }
  // An id of the right shape that names no case: asked once, answered 404, the same page (signed out too: on a local
  // copy a fresh browser works cases as the simulated Case officer).
  for (const u of ["", "/eligibility", "/questionnaire"]) {
    const v = await seen(p, `/cases/${UNKNOWN}${u}`);
    ok(`QA-1343 pass (${s.name}): /cases/<an unknown case id>${u} shows Page not found with "Back to cases"`, good(v), v);
  }
  // The way back works.
  await p.goto(`${BASE}/cases/new`);
  // A missing link is a FAIL line here, never a thrown wait (the lines above already say the page is not there).
  const went = await p.locator("[data-not-found-back]").click({ timeout: 15_000 }).then(() => p.waitForURL((u) => u.pathname === "/cases", { timeout: 15_000 })).then(() => true, () => false);
  const gone = went && await p.locator("[data-not-found]").waitFor({ state: "detached", timeout: 15_000 }).then(() => true, () => false);
  ok(`QA-1343 pass (${s.name}): "Back to cases" opens the case list`, gone && new URL(p.url()).pathname === "/cases" && !(await p.title()).startsWith("Page not found"), p.url());
  // Fail side: the guard never hides a real case.
  api.length = 0;
  await p.goto(`${BASE}/cases/${real.id}`);
  const index = await p.locator("[data-case-tabs]"  /* UI-9: the case page's tab row (was IR-6's index) */).waitFor({ timeout: 30_000 }).then(() => true, () => false);
  ok(`QA-1343 fail side (${s.name}): a real case opens as before (its page, not Page not found)`, index && (await p.locator("[data-not-found]").count()) === 0 && (await p.locator("[data-known-case]").isVisible()), { index, reads: api.length });
  await p.goto(`${BASE}/cases/${real.id}/eligibility`);
  // ELIG-OFF-CASE (P-1095 (3)): the eligibility page is switched off on the case; its old address lands on the case itself.
  const landed = await p.waitForURL((u) => u.pathname === `/cases/${real.id}`, { timeout: 15_000 }).then(() => true, () => false);
  await p.waitForLoadState("networkidle");
  ok(`QA-1343 fail side (${s.name}): the real case's old eligibility address lands on the case (ELIG-OFF-CASE), never Page not found`, landed && (await p.locator("[data-not-found]").count()) === 0 && !/could not be opened/.test(await p.locator("body").innerText()), p.url());
  await ctx.close();
}

// ------------------------------------------------------------------------------------------------ breaker m1: a hung read
// The guard's own read (GET /api/runtime/cases/<id>, nothing after the id) never answers: the real case page still shows,
// at the latest a little after WAIT_AT_MOST_MS (4 s), never a skeleton for good and never Page not found.
{
  const { ctx, p } = await open({ name: "a picker person, the guard's read hung", actor: officer });
  await p.route((u) => u.pathname === `/api/runtime/cases/${real.id}`, () => { /* never answered */ });
  const t0 = Date.now();
  await p.goto(`${BASE}/cases/${real.id}`);
  const shown = await p.locator("[data-case-tabs]"  /* UI-9: the case page's tab row (was IR-6's index) */).waitFor({ state: "visible", timeout: 12_000 }).then(() => true, () => false);
  ok("QA-1343 breaker m1 fail side: a real case whose guard read hangs still shows its page (not a skeleton for good, not Page not found)", shown && (await p.locator("[data-not-found]").count()) === 0, { shown, ms: Date.now() - t0 });
  await ctx.close();
}

// ------------------------------------------------------------------------------------------------ a refusal stays a refusal
{
  const { ctx, p } = await open({ name: "the case's own client", actor: CLIENT });
  await p.goto(`${BASE}/cases/${real.id}`);
  const own = await p.getByText("This page is for the case officer").waitFor({ timeout: 15_000 }).then(() => true, () => false);
  ok("QA-1343 fail side: the case's own client keeps \"This page is for the case officer\" on the case address", own && (await p.locator("[data-not-found]").count()) === 0);
  const v = await seen(p, "/cases/zz-not-real-1");
  ok("QA-1343 pass: a client at a wrong case address sees Page not found", v.found && v.heading[0] === "Page not found" && !v.red, v);
  await ctx.close();
}
await browser.close();

// ------------------------------------------------------------------------------------------------ the api
for (const a of STRAY) {
  const id = a.id === "%20" ? "%20" : encodeURIComponent(a.id);
  for (const sub of ["", "/questionnaire?mode=agent", "/prepare"]) {
    const r = await call("GET", `/runtime/cases/${id}${sub}`, undefined, officer);
    ok(`QA-1343 api pass: GET /runtime/cases/<${a.name}>${sub} is 404 "No such case.", not the database's refusal`, r.status === 404 && r.body?.detail === "No such case.", { status: r.status, detail: String(r.body?.detail).slice(0, 80) });
  }
}
const unknown = await call("GET", `/runtime/cases/${UNKNOWN}`, undefined, officer);
ok("QA-1343 api pass: an unknown case id of the right shape is the same 404", unknown.status === 404 && unknown.body?.detail === "No such case.", unknown.status);
const still = await call("GET", `/runtime/cases/${real.id}`, undefined, officer);
ok("QA-1343 api fail side: a real case still answers 200", still.status === 200, still.status);
const author = await call("GET", "/runtime/cases/zz-not-real-1", undefined, AUTHOR);
ok("QA-1343 api fail side: a Configuration person is still refused (403) before the id is looked at", author.status === 403, author.status);

ok("no page error in any state", errors.length === 0, errors.slice(0, 3));
process.exit(summary() ? 1 : 0);
