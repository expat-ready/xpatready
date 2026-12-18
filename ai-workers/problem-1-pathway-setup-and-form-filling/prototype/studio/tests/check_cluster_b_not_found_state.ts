// CL-B (bug cluster B: not-found and failed-read states; QA-393, QA-1423; P-1114 "before Film 1"): one shared set of
// whole-page states (web/src/components/page-states.tsx) with a heading, true words and a way on. In a real browser on an
// isolated copy, at 1440 and at 390 px, one line per row part (each a pass and its fail side):
//   QA-393 a  the case officer opening a review round that does not exist on a real case reads "This review round was not
//             found" (h1), never "This review could not be loaded" or "No such case.", with "Back to the case" → the case;
//   QA-393 b1 the same round page when the read fails (the api answers 500) has an h1 "This review could not be loaded",
//             plain words (no "500", no raw title) and Try again, which reads the round again (fail side: after Try again
//             with the api answering, the page moves on to the not-found state, so the button really re-reads);
//   QA-393 b2 a Studio page (/content) opened by the case officer has the h1 "This page is for the configuration people"
//             and "Open your cases" → /cases;
//   QA-1423   Team with the staff read failing (500 "Internal Server Error") reads "Your team could not be loaded" (h1),
//             plain words, never "Not available", "500" or "Internal Server Error", and Try again loads the team once the
//             api answers again (the seat line shows);
//   QA-1423 w an answer of the wrong shape (no status) shows the plain words, never the parse error's text; a 403 (the case
//             officer) shows the no-access state with the server's sentence, a way home and no Try again;
//   K         axe-core 0 serious or critical (WCAG 2.2 A/AA) on each state, no sideways scroll, no page error.
// QA-393's other parts (case not found, the case page as Client A, its words in (c)) and QA-1423's Cases list live in
// runtime/cases.tsx, which this PR may not touch (the #7627 → #7634 → #7679 chain): asked on the PR, not checked here.
// Mutation: on origin/main's web (the old notices) every "pass" line below fails. Sample firm and people; live AI off,
// US$0, no model or vendor call. Run from prototype/:
//   zsh studio/tools/isolated.sh clb 4493 start PLATFORM_IDENTITY=local AI_LIVE=off && tsx studio/tests/check_cluster_b_not_found_state.ts 4493 xr_studio_clb
import { chromium, type BrowserContext, type Page } from "playwright";
import { createRequire } from "node:module";
import { call, firms, openCase, PORT, signInStaff, sql, yearsAgo } from "../acceptance/lib/m3.ts";
import { recorder } from "./runtime/api.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

if (PORT === 4400) { console.log("refused: never the demo"); process.exit(2); }
const { ok, summary } = recorder();
const BASE = `http://localhost:${PORT}`;
const AUTHOR = "user-A", OWNER = "user-R";

// ------------------------------------------------------------------------------------------------ setup (Sample)
const comboId = (key: string) => sql(`select c.id from combination c where c.combination_key='${key}' and exists (select 1 from config_release r where r.combination_id=c.id)`);
if (!comboId("vv.single")) { const l = await call("POST", "/demo/load", { sample: "configured" }, AUTHOR); if (l.status >= 300) { console.error("STOP  the configured checkpoint did not load", l.status); process.exit(2); } }
const f = await firms();
const officer = f.officer ?? "user-O";
const real = await openCase(comboId("vv.single")!, [{ role: "principal", name: "Sample Cluster B", dob: yearsAgo(40) }], f.rep ? { representative: f.rep, caseOfficers: [officer] } : undefined);
const UNKNOWN_ROUND = "00000000-0000-4000-8000-0000000000b1";
const ROUND = `/cases/${real.id}/representative-review/${UNKNOWN_ROUND}`;

const browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
const errors: string[] = [];
async function open(width: number, who: { actor?: string; staff?: string }): Promise<{ ctx: BrowserContext; p: Page }> {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1, colorScheme: "light", reducedMotion: "reduce" });
  if (who.actor) await ctx.addInitScript((a) => { try { localStorage.setItem("xr-actor", a); } catch { /* private window */ } }, who.actor);
  if (who.staff && !(await signInStaff(ctx, BASE, who.staff))) { console.error("STOP  setup: the local sign-in is missing (start the copy with PLATFORM_IDENTITY=local)"); process.exit(2); }
  const p = await ctx.newPage();
  p.on("pageerror", (e) => errors.push(`${width}: ${e.message}`));
  return { ctx, p };
}
/** The state the page shows: which one, its h1s, its words, its way on, Try again, and the page's text. */
async function state(p: Page, kind: "not-found" | "error" | "no-access") {
  const box = p.locator(`[data-page-state="${kind}"]`);
  const found = await box.waitFor({ timeout: 30_000 }).then(() => true, () => false);
  const way = box.locator("[data-page-state-way]");
  return {
    found,
    h1: (await p.locator("main h1, h1").allInnerTexts()).map((t) => t.trim()).filter(Boolean),
    title: found ? (await box.locator("[data-page-state-title]").innerText()).trim() : "",
    titleIsHeading: found ? await box.locator("[data-page-state-title]").evaluate((e) => /^H[12]$/.test(e.tagName)) : false,
    words: found ? (await box.locator("[data-page-state-words]").innerText()).trim() : "",
    way: (await way.count()) === 1 ? `${(await way.innerText()).trim()} → ${await way.getAttribute("href")}` : "",
    retry: await box.locator("[data-page-state-retry]").count(),
    text: await p.locator("body").innerText(),
  };
}
const serious = async (p: Page) => (await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations
  .filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes[0]?.target}`);
const sideways = (p: Page) => p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
const RAW = /\b500\b|Internal Server Error|No such case|Not available\b/;

for (const W of [1440, 390]) {
  // ---------------------------------------------------------------------------------------------- QA-393 a: unknown round
  {
    const { ctx, p } = await open(W, { actor: officer });
    await p.goto(`${BASE}${ROUND}`);
    const s = await state(p, "not-found");
    ok(`CL-B QA-393 a pass (${W}px): an unknown review round on a real case reads "This review round was not found" as its h1, with "Back to the case"`,
      s.found && s.titleIsHeading && s.title === "This review round was not found" && s.h1.includes("This review round was not found") && s.way === `Back to the case → /cases/${real.id}`, { ...s, text: undefined });
    ok(`CL-B QA-393 a fail side (${W}px): never "This review could not be loaded" nor the server's "No such case."`, !/This review could not be loaded|No such case/.test(s.text), s.text.slice(0, 300));
    const axe = await serious(p);
    ok(`CL-B K (${W}px) QA-393 a: axe 0 serious or critical, no sideways scroll`, axe.length === 0 && !(await sideways(p)), axe);
    if (s.way) { await p.locator("[data-page-state-way]").click(); await p.waitForURL((u) => u.pathname === `/cases/${real.id}`, { timeout: 30_000 }).catch((e) => errors.push(`${W}: ${(e as Error).message}`)); }
    ok(`CL-B QA-393 a way (${W}px): "Back to the case" opens the case`, new URL(p.url()).pathname === `/cases/${real.id}`, p.url());
    await ctx.close();
  }
  // ---------------------------------------------------------------------------------------------- QA-393 b1: failed round read
  {
    const { ctx, p } = await open(W, { actor: officer });
    let failing = true, reads = 0;
    await p.route("**/api/runtime/reviews/**", async (r) => {
      if (r.request().method() !== "GET") return r.continue();
      reads++;
      return failing ? r.fulfill({ status: 500, contentType: "application/problem+json", body: JSON.stringify({ title: "Internal Server Error", status: 500 }) }) : r.continue();
    });
    await p.goto(`${BASE}${ROUND}`);
    const s = await state(p, "error");
    ok(`CL-B QA-393 b1 pass (${W}px): a failed round read has the h1 "This review could not be loaded", plain words and Try again`,
      s.found && s.titleIsHeading && s.h1.includes("This review could not be loaded") && s.retry === 1 && !RAW.test(s.words) && s.words.length > 20, { ...s, text: undefined });
    ok(`CL-B QA-393 b1 fail side (${W}px): no raw status or title on the page`, !RAW.test(s.text), s.text.slice(0, 300));
    const axe = await serious(p);
    ok(`CL-B K (${W}px) QA-393 b1: axe 0 serious or critical, no sideways scroll`, axe.length === 0 && !(await sideways(p)), axe);
    failing = false; const before = reads;
    if (s.retry) await p.locator("[data-page-state-retry]").click();
    const moved = s.retry > 0 && await p.locator('[data-page-state="not-found"]').waitFor({ timeout: 30_000 }).then(() => true, () => false);
    ok(`CL-B QA-393 b1 Try again (${W}px): it reads the round again, and the page shows what the api now answers`, moved && reads > before, { moved, reads, before });
    await ctx.close();
  }
  // ---------------------------------------------------------------------------------------------- QA-393 b2: Studio as officer
  {
    const { ctx, p } = await open(W, { actor: officer });
    await p.goto(`${BASE}/content`);
    const s = await state(p, "no-access");
    ok(`CL-B QA-393 b2 pass (${W}px): a Studio page opened by the case officer has the h1 "This page is for the configuration people" and "Open your cases"`,
      s.found && s.titleIsHeading && s.h1.includes("This page is for the configuration people") && s.way === "Open your cases → /cases" && s.retry === 0, { ...s, text: undefined });
    const axe = await serious(p);
    ok(`CL-B K (${W}px) QA-393 b2: axe 0 serious or critical, no sideways scroll`, axe.length === 0 && !(await sideways(p)), axe);
    await ctx.close();
  }
  // ---------------------------------------------------------------------------------------------- QA-1423: Team's failed read
  {
    const { ctx, p } = await open(W, { staff: OWNER });
    let failing = true;
    await p.route((u) => u.pathname === "/api/platform/staff", async (r) => failing && r.request().method() === "GET"
      ? r.fulfill({ status: 500, contentType: "application/problem+json", body: JSON.stringify({ title: "Internal Server Error", status: 500 }) }) : r.continue());
    await p.goto(`${BASE}/platform/team`);
    const s = await state(p, "error");
    ok(`CL-B QA-1423 pass (${W}px): Team's failed read has the h1 "Your team could not be loaded", plain words and Try again`,
      s.found && s.titleIsHeading && s.h1.includes("Your team could not be loaded") && s.retry === 1 && s.words.length > 20, { ...s, text: undefined });
    ok(`CL-B QA-1423 fail side (${W}px): never "Not available" (the no-permission words), "500" or "Internal Server Error"`, !RAW.test(s.text) && !/Not available/.test(s.text), s.text.slice(0, 300));
    const axe = await serious(p);
    ok(`CL-B K (${W}px) QA-1423: axe 0 serious or critical, no sideways scroll`, axe.length === 0 && !(await sideways(p)), axe);
    failing = false;
    if (s.retry) await p.locator("[data-page-state-retry]").click();
    const back = s.retry > 0 && await p.locator("[data-seat-line]").waitFor({ timeout: 30_000 }).then(() => true, () => false);
    ok(`CL-B QA-1423 Try again (${W}px): once the api answers, Try again loads the team (the seat line shows)`, back && (await p.locator('[data-page-state="error"]').count()) === 0);
    await ctx.close();
  }
  // ---------------------------------------------------------------------------------------------- QA-1423 words: no raw error text
  {
    const { ctx, p } = await open(W, { staff: OWNER });
    await p.route((u) => u.pathname === "/api/platform/staff", async (r) => r.request().method() === "GET"
      ? r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ unexpected: true }) }) : r.continue());
    await p.goto(`${BASE}/platform/team`);
    const s = await state(p, "error");
    ok(`CL-B QA-1423 words (${W}px): an answer of the wrong shape (no status) shows the plain words, never the parse error's text (review I1)`,
      s.found && s.words === "Something went wrong on our side. Nothing was changed. Try again in a moment." && !/expected|invalid_type|"path"|\[\{/.test(s.text), { ...s, text: s.text.slice(0, 200) });
    await ctx.close();
  }
  // ---------------------------------------------------------------------------------------------- QA-1423 403: never Try again
  {
    const { ctx, p } = await open(W, { staff: officer });
    await p.goto(`${BASE}/platform/team`);
    const s = await state(p, "no-access");
    const refusal = (await p.locator("[data-team-refused]").count()) === 1 ? (await p.locator("[data-team-refused]").innerText()).trim() : "";
    ok(`CL-B QA-1423 403 (${W}px): the case officer opening Team gets the no-access state with a heading, the server's sentence, a way home and no Try again`,
      s.found && s.titleIsHeading && s.retry === 0 && refusal.length > 10 && s.way.length > 0, { ...s, refusal, text: undefined });
    await ctx.close();
  }
}
ok("CL-B K: no page error at either width", errors.length === 0, errors);
await browser.close();
process.exit(summary());
