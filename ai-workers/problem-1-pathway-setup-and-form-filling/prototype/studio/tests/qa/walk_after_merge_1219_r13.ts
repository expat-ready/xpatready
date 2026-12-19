// qa after-merge 19 Dec, round 13 (Lead 21): a person's walk of #7792 (CL-A, the shell's route guard) and #7793 (UI-5,
// Home and Leads to the mockups), on an isolated copy of today's main, live AI off, US$0, never :4400, nothing on staging.
//   #7792: each role on addresses it must not open, and on the ones it must:
//     the Case officer (simulated case area), the Client (simulated), the Configuration author, the Owner signed in, and a
//     visitor signed out; Sign out on a case lands on the front door with Sign in; no refused /api/demo/status on a page.
//   #7793: Home and Leads as the Owner at 1440, 390 and 375 px (Film 1 shows both): the page header (title, purpose line),
//     the actions (secondary, then the one filled primary, last at 1440), the work column beside "Get your firm ready" at
//     1440 and one column on a phone, Leads' one surface with the view switch, search and one Filters button (shut on
//     arrival, aria-expanded), its empty state's first action, no sideways scroll. Shots are compared to the mockups by eye.
//   zsh studio/tools/isolated.sh qa_walk13 4477 start --ttl 60 AI_LIVE=off PLATFORM_IDENTITY=local && npx tsx studio/tests/qa/walk_after_merge_1219_r13.ts 4477 <out dir>
import { chromium, type Browser, type Page } from "playwright";
import { mkdirSync } from "node:fs";
import launchLib from "../../acceptance/lib/launch-options.cjs";

const PORT = Number(process.argv[2]);
const OUT = process.argv[3] ?? "/tmp/qa-walk13";
if (!PORT || PORT === 4400) { console.log("refused: never the demo"); process.exit(2); }
mkdirSync(OUT, { recursive: true });
const BASE = `http://localhost:${PORT}`;
let pass = 0, fail = 0;
const ok = (name: string, cond: boolean, detail?: unknown) => { if (cond) pass++; else fail++; console.log(`${cond ? "PASS" : "FAIL"} ${name}${cond ? "" : ` · ${JSON.stringify(detail)}`}`); };
const note = (s: string) => console.log(`note ${s}`);
let known = 0;   // lines that show an open bug row (logged, not counted as this round's pass or fail)
const knownBug = (row: string, name: string, cond: boolean, detail?: unknown) => { if (cond) { pass++; console.log(`PASS ${name}`); } else { known++; console.log(`KNOWN ${row} ${name} · ${JSON.stringify(detail)}`); } };
const browser: Browser = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
const errors: string[] = [];
const OWNER = "representative@sample-firm.example.com";   // the Sample firm's Owner (Sample)
const shot = (p: Page, w: number, n: string) => p.screenshot({ path: `${OUT}/${w}-${n}.png` });

// Setup: the "configured" sample, so a case exists (a fresh copy has none).
const caseId: string = await (async () => {
  const ctx = await browser.newContext(); const p = await ctx.newPage();
  const get = async (path: string, method = "GET", data?: unknown, actor = "user-O") => { const r = await p.request.fetch(`${BASE}/api${path}`, { method, headers: { "x-actor": actor, "content-type": "application/json" }, ...(data ? { data } : {}), timeout: 600_000 }); try { return await r.json(); } catch { return null; } };
  if (!(await get("/runtime/cases"))?.cases?.length) await get("/demo/load", "POST", { sample: "configured" }, "user-A");
  const id: string = (await get("/runtime/cases"))?.cases?.[0]?.id ?? "";
  note(`setup: case ${id || "none"}`);
  await ctx.close();
  return id;
})();

type Who = { label: string; actor?: string; owner?: boolean };
async function as(who: Who, width: number) {
  const ctx = await browser.newContext({ viewport: { width, height: width > 500 ? 900 : 812 } });
  if (who.actor) await ctx.addInitScript((a) => { try { if (!sessionStorage.getItem("w13")) { localStorage.setItem("xr-actor", a); sessionStorage.setItem("w13", "1"); } } catch { /* */ } }, who.actor);
  const p = await ctx.newPage();
  const refused: string[] = [], consoleErr: string[] = [];
  p.on("pageerror", (e) => errors.push(`${who.label} ${width}: ${e.message}`));
  p.on("console", (m) => { if (m.type() === "error") consoleErr.push(m.text().slice(0, 140)); });
  p.on("response", (r) => { if (r.status() >= 400 && /\/api\/demo\/status(\?|$)/.test(r.url())) refused.push(`${r.status()}`); });
  if (who.owner) {
    await p.goto(`${BASE}/account`, { waitUntil: "networkidle" });
    await p.getByLabel("Firm key").fill("sample-firm"); await p.getByLabel("Work email").fill(OWNER);
    await p.getByRole("button", { name: "Sign in", exact: true }).click();
    await p.getByLabel("Firm key").waitFor({ state: "detached", timeout: 20_000 });
  }
  return { ctx, p, refused, consoleErr };
}
/** What a person reads on an address: the page's h1, whether it is "Page not found", the configuration notice, a sign-in ask, and firm data. */
async function read(p: Page, at: string) {
  await p.goto(`${BASE}${at}`, { waitUntil: "domcontentloaded" }).catch(() => undefined);
  await p.locator("h1").first().waitFor({ timeout: 15_000 }).catch(() => undefined);
  await p.waitForTimeout(1200);
  const body = (await p.locator("body").innerText().catch(() => "")).replace(/\s+/g, " ");
  return { at, path: new URL(p.url()).pathname, h1: (await p.locator("h1").first().innerText({ timeout: 1000 }).catch(() => "")).trim(), nf: (await p.locator("[data-not-found]").count()) > 0,
    home: await p.locator("[data-not-found-home]").first().getAttribute("href", { timeout: 1000 }).catch(() => null), back: (await p.locator("[data-not-found-back]").first().innerText({ timeout: 1000 }).catch(() => "")).trim(),
    cfg: /This page is for the configuration people/.test(body), signIn: /\bSign in\b/.test(body), noLonger: /no longer valid|could not be opened|Something went wrong/i.test(body), body: body.slice(0, 600) };
}

// ------------------------------------------------------------------------------------------------ #7792 CL-A
for (const w of [1440, 390]) {
  // The Case officer: stray Content addresses are Page not found with "Go to your home" → /cases; the real Content page
  // keeps the notice; the case list, a case and its questionnaire open, with no refused /api/demo/status.
  {
    const { ctx, p, refused } = await as({ label: "officer", actor: "user-O" }, w);
    for (const at of ["/library", "/content/zz-unknown", "/review/change", "/library/field", "/c"]) {
      const r = await read(p, at);
      ok(`CL-A (${w}) Case officer must not open ${at}: Page not found, "Go to your home" → /cases, not the configuration notice`, r.nf && r.h1 === "Page not found" && r.home === "/cases" && !r.cfg, r);
    }
    await shot(p, w, "cla-officer-library");
    let r = await read(p, "/content");
    ok(`CL-A (${w}) Case officer at /content (a real Content page): "This page is for the configuration people"`, r.cfg && !r.nf, r);
    for (const at of ["/home", "/platform/settings", "/platform/team", "/front-office/leads"]) {
      r = await read(p, at);
      ok(`CL-A (${w}) Case officer (simulated) must not open the firm's ${at}: "Sign in to your firm", no firm data`, r.h1 === "Sign in to your firm" && !/Needs you|Message many/.test(r.body), r);
    }
    refused.length = 0;
    for (const at of ["/cases", `/cases/${caseId}`]) {
      r = await read(p, at);
      ok(`CL-A (${w}) Case officer must open ${at.replace(caseId, ":id")} ("${r.h1}")`, !r.nf && !r.noLonger && r.h1.length > 0, r);
    }
    r = await read(p, `/cases/${caseId}/questionnaire`);
    ok(`CL-A (${w}) Case officer at the client's questionnaire: told it is the Client questionnaire, with the way back to the case`, /This is the Client questionnaire/.test(r.body) && !r.nf && !r.noLonger, r);
    knownBug("QA-1492", `(${w}) that notice page has a page heading (h1)`, r.h1.length > 0, r.h1);
    ok(`CL-A (${w}) Case officer: no refused GET /api/demo/status on the case pages`, refused.length === 0, refused);
    await ctx.close();
  }
  // The Client (simulated): its own questionnaire opens; the firm's pages and Content do not show firm data.
  {
    const { ctx, p, refused } = await as({ label: "client", actor: "user-P" }, w);
    const q = await read(p, `/cases/${caseId}/questionnaire`);
    ok(`CL-A (${w}) Client must open their questionnaire ("${q.h1}")`, !q.nf && !q.noLonger && q.h1.length > 0, q);
    let r = await read(p, "/library");
    ok(`CL-A (${w}) Client must not open /library: Page not found`, r.nf && r.h1 === "Page not found", r);
    r = await read(p, "/content");
    ok(`CL-A (${w}) Client must not open /content: "This page is for the configuration people"`, r.cfg && !r.nf, r);
    for (const at of ["/home", "/platform/settings", "/front-office/leads"]) {
      r = await read(p, at);
      ok(`CL-A (${w}) Client must not open the firm's ${at}: "Sign in to your firm", no firm data`, r.h1 === "Sign in to your firm" && !/Needs you|Message many/.test(r.body), r);
    }
    r = await read(p, "/cases");
    ok(`CL-A (${w}) Client must not open the case list: "Cases are for the case officer"`, /Cases are for the case officer/.test(r.body) && !/C-2026-00001/.test(r.body), r);
    knownBug("QA-1492", `(${w}) that notice page has a page heading (h1)`, r.h1.length > 0, r.h1);
    ok(`CL-A (${w}) Client: no refused GET /api/demo/status`, refused.length === 0, refused);
    await shot(p, w, "cla-client-library");
    await ctx.close();
  }
  // The Configuration author: /library is not a page (Back to Content); Content opens.
  {
    const { ctx, p } = await as({ label: "author", actor: "user-A" }, w);
    let r = await read(p, "/library");
    ok(`CL-A (${w}) Configuration author at /library: Page not found with "Back to Content"`, r.nf && r.back === "Back to Content", r);
    r = await read(p, "/content");
    ok(`CL-A (${w}) Configuration author must open /content ("${r.h1}")`, !r.nf && !r.cfg && !r.noLonger && r.h1.length > 0, r);
    await ctx.close();
  }
  // The Owner signed in: the firm's pages open; a stray address is Page not found; Sign out on a case lands on the front door.
  {
    const { ctx, p, refused } = await as({ label: "owner", owner: true }, w);
    for (const at of ["/home", "/front-office/leads", "/platform/settings", "/platform/team", "/cases", `/cases/${caseId}`]) {
      const r = await read(p, at);
      ok(`CL-A (${w}) Owner must open ${at.replace(caseId, ":id")} ("${r.h1}")`, !r.nf && !r.cfg && !r.noLonger && r.h1.length > 0, r);
    }
    ok(`CL-A (${w}) Owner: no refused GET /api/demo/status`, refused.length === 0, refused);
    let r = await read(p, "/no-such-page-qa");
    ok(`CL-A (${w}) Owner at a stray address: Page not found`, r.nf && r.h1 === "Page not found", r);
    r = await read(p, "/library");
    ok(`CL-A (${w}) Owner at /library (Content's address): told it is not one of the firm's pages ("${r.h1}")`, /not one of your firm's pages/.test(r.h1) || r.nf, r);
    await read(p, `/cases/${caseId}`);
    const out = p.locator("header").getByRole("button", { name: "Sign out", exact: true }).first();
    await out.click();
    await p.locator("[data-door-sign-in]").first().waitFor({ timeout: 30_000 }).catch(() => undefined);
    await p.waitForTimeout(800);
    const body = await p.locator("body").innerText();
    ok(`CL-A (${w}) Owner's Sign out on a case lands on the front door / with "Sign in", never the simulated case area or an error`,
      new URL(p.url()).pathname === "/" && (await p.locator("[data-door-sign-in]").first().isVisible().catch(() => false)) && !/no longer valid|could not be opened/i.test(body) && (await p.locator('[data-frame="cases"]').count()) === 0, { url: p.url(), body: body.slice(0, 200) });
    await shot(p, w, "cla-after-signout");
    // Signed out now: the firm's pages must not open.
    for (const at of ["/home", "/front-office/leads", "/platform/settings"]) {
      const s = await read(p, at);
      ok(`CL-A (${w}) signed out, the firm's ${at}: "Sign in to your firm", no firm data`, s.h1 === "Sign in to your firm" && !/Priya Raman|Needs you|Message many/.test(s.body), s);
    }
    // A local copy only: the case area with no person chosen falls back to the simulated Case officer (App.tsx KnownPerson,
    // STRAY-SIGNIN-GATE: "on a local copy only"); off a local copy it is a sign-in gate (check_stray_signin_gate_browser).
    const typed = await read(p, `/cases/${caseId}`);
    note(`(${w}) signed out, a typed case address on this local copy: h1 "${typed.h1.split("\n")[0]}", simulated picker shown ${/Acting as/.test(typed.body)} (local-copy design, STRAY-SIGNIN-GATE)`);
    await ctx.close();
  }
}

// ------------------------------------------------------------------------------------------------ #7793 UI-5
for (const w of [1440, 390, 375]) {
  const { ctx, p } = await as({ label: "owner-ui5", owner: true }, w);
  const head = () => p.evaluate(() => {
    const sc = document.querySelector<HTMLElement>("[data-page-scaffold]"), h1 = sc?.querySelector<HTMLElement>("h1");
    const acts = [...(sc?.querySelectorAll<HTMLElement>("[data-page-actions] a, [data-page-actions] button") ?? [])].filter((e) => e.offsetParent !== null);
    const probe = document.createElement("span"); probe.style.color = "var(--color-primary)"; document.body.append(probe); const primary = getComputedStyle(probe).color; probe.remove();
    const main = document.querySelector("main")!;
    const filled = [...main.querySelectorAll<HTMLElement>("a, button")].filter((e) => e.offsetParent !== null && getComputedStyle(e).backgroundColor === primary).map((e) => (e.textContent ?? "").trim());
    return { h1: h1?.innerText.trim() ?? "", h1px: h1 ? getComputedStyle(h1).fontSize : "", purpose: sc?.querySelector("[data-page-purpose]")?.textContent?.trim() ?? "",
      acts: acts.map((a) => { const r = a.getBoundingClientRect(); return { t: (a.textContent ?? "").trim(), x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), filled: getComputedStyle(a).backgroundColor === primary }; }),
      filled, sw: document.documentElement.scrollWidth };
  });
  // Home
  await p.goto(`${BASE}/home`, { waitUntil: "networkidle" }); await p.locator("[data-page-scaffold] h1").first().waitFor({ timeout: 20_000 }).catch(() => undefined); await p.waitForTimeout(600);
  let h = await head();
  ok(`UI-5 (${w}) Home: the page header, "Home" in 24 px, with its purpose line ("${h.purpose}")`, h.h1 === "Home" && h.h1px === "24px" && h.purpose.length > 10, h);
  const names = h.acts.map((a) => a.t);
  ok(`UI-5 (${w}) Home: actions "Add a lead" (secondary) and "Open a case" (the one filled button)`, names.includes("Add a lead") && names.includes("Open a case") && h.filled.length === 1 && h.filled[0] === "Open a case", { acts: h.acts, filled: h.filled });
  if (w === 1440) ok(`UI-5 (1440) Home: the primary is last, at the right`, h.acts.length === 2 && h.acts[1].t === "Open a case" && h.acts[1].x > h.acts[0].x, h.acts);
  else ok(`UI-5 (${w}) Home: actions full width, primary first`, h.acts.length === 2 && h.acts.every((a) => a.w >= w - 64) && h.acts.find((a) => a.t === "Open a case")!.y < h.acts.find((a) => a.t === "Add a lead")!.y, h.acts);
  const grid = await p.evaluate(() => { const m = document.querySelector<HTMLElement>("[data-home-main]")?.getBoundingClientRect(), s = document.querySelector<HTMLElement>("[data-home-side]")?.getBoundingClientRect(); return m && s ? { mw: Math.round(m.width), sw: Math.round(s.width), sideRight: s.left > m.left + 10, sideBelow: s.top > m.bottom - 2 } : null; });
  if (grid) ok(`UI-5 (${w}) Home: ${w === 1440 ? "the work about twice as wide as Get your firm ready, beside it" : "one column, Get your firm ready below the work"}`, w === 1440 ? grid.sideRight && grid.mw / grid.sw > 1.6 && grid.mw / grid.sw < 2.4 : grid.sideBelow, grid);
  else note(`(${w}) Home: no "Get your firm ready" column on this copy (checklist done), the work takes the full width`);
  ok(`UI-5 (${w}) Home: no sideways scroll`, h.sw <= w, h.sw);
  await p.screenshot({ path: `${OUT}/${w}-ui5-home.png`, fullPage: true });
  // Add a lead from Home opens the panel; focus returns to the button.
  await p.locator("[data-home-add-lead]").first().click();
  const panelOpen = await p.getByRole("dialog").getByRole("heading", { name: "Add a lead" }).waitFor({ timeout: 10_000 }).then(() => true, () => false);
  await p.keyboard.press("Escape"); await p.waitForTimeout(400);
  const back = await p.evaluate(() => document.activeElement?.hasAttribute("data-home-add-lead") ?? false);
  ok(`UI-5 (${w}) Home: "Add a lead" opens the Add a lead panel, and focus returns to it on close`, panelOpen && back, { panelOpen, back });
  await p.locator("[data-home-open-case]").first().click(); await p.waitForURL(/\/cases(\?|$)/, { timeout: 15_000 }).catch(() => undefined);
  ok(`UI-5 (${w}) Home: "Open a case" goes to Cases`, new URL(p.url()).pathname === "/cases", p.url());

  // Leads
  await p.goto(`${BASE}/front-office/leads`, { waitUntil: "networkidle" }); await p.locator("[data-page-scaffold] h1").first().waitFor({ timeout: 20_000 }).catch(() => undefined); await p.waitForTimeout(600);
  h = await head();
  ok(`UI-5 (${w}) Leads: the page header "Leads" with "Message many" and the one filled "Add a lead"`, h.h1 === "Leads" && h.acts.some((a) => /Message many/.test(a.t)) && h.filled.length === 1 && /Add a lead/.test(h.filled[0]), { acts: h.acts, filled: h.filled });
  const surf = await p.evaluate(() => { const s = document.querySelector<HTMLElement>("[data-leads-surface]"); const t = document.querySelector<HTMLElement>("[data-lead-filters-toggle]");
    return { surface: !!s, views: !!s?.querySelector("[data-leads-views]"), search: !!s?.querySelector("input[type=search], input[placeholder*='Search' i], [role=searchbox]"), toggle: t?.textContent?.trim() ?? "", expanded: t?.getAttribute("aria-expanded") ?? null,
      panel: !!document.querySelector("[data-lead-filters]"), rows: document.querySelectorAll("[data-lead-row]").length, sw: document.documentElement.scrollWidth }; });
  ok(`UI-5 (${w}) Leads: one surface with the view switch, search and one Filters button (shut on arrival)`, surf.surface && surf.views && surf.search && /Filters/.test(surf.toggle) && surf.expanded === "false" && !surf.panel, surf);
  ok(`UI-5 (${w}) Leads: no sideways scroll (${surf.rows} rows)`, surf.sw <= w, surf.sw);
  await p.screenshot({ path: `${OUT}/${w}-ui5-leads.png`, fullPage: true });
  await p.locator("[data-leads-views]").getByText(/All open/).first().click().catch(() => undefined); await p.waitForTimeout(700);   // the Owner filter is All open's
  if ((await p.locator("[data-lead-filters-toggle]").getAttribute("aria-expanded")) !== "true") await p.locator("[data-lead-filters-toggle]").first().click();
  await p.waitForTimeout(400);
  const opened = await p.evaluate(() => ({ expanded: document.querySelector("[data-lead-filters-toggle]")?.getAttribute("aria-expanded"), text: document.querySelector<HTMLElement>("[data-lead-filters]")?.innerText ?? "" }));
  ok(`UI-5 (${w}) Leads, All open: Filters opens Source, Owner and Arrived (aria-expanded true)`, opened.expanded === "true" && /Source/.test(opened.text) && /Owner/.test(opened.text) && /Arrived/.test(opened.text), opened);
  await shot(p, w, "ui5-leads-filters");
  // An empty view: the first view with no rows shows the empty state and its first action.
  const views = p.locator("[data-leads-views] button, [data-leads-views] a, [data-leads-views] [role=radio], [data-leads-views] [role=tab]");
  let empty: { line: string; text: string; web: string | null; icon: number } | null = null;
  for (let i = 0; i < await views.count(); i++) {
    await views.nth(i).click(); await p.waitForTimeout(700);
    if (await p.locator("[data-empty]").count()) {
      empty = await p.evaluate(() => { const e = document.querySelector<HTMLElement>("[data-empty]")!; const svg = e.querySelector("svg"); return { line: e.querySelector("p, h2, h3")?.textContent?.trim() ?? "", text: e.innerText.replace(/\s+/g, " "), web: e.querySelector("[data-empty-web-form]")?.getAttribute("href") ?? null, icon: svg ? Math.round(svg.getBoundingClientRect().width) : 0 }; });
      note(`(${w}) Leads: view ${i + 1} ("${(await views.nth(i).innerText()).trim()}") is empty`);
      await shot(p, w, "ui5-leads-empty");
      break;
    }
  }
  if (empty) ok(`UI-5 (${w}) Leads empty state: a line, a sentence and "Set up your web form" as its first action ("${empty.text.slice(0, 120)}")`, empty.text.length > 20 && !!empty.web, empty);
  else note(`(${w}) Leads: every view has rows on this copy; the empty state is the PR's own check (L2)`);
  await ctx.close();
}
ok("no page error in any browser", errors.length === 0, errors);
await browser.close();
console.log(`\n${pass}/${pass + fail} passed${known ? ` (+${known} lines showing open bug QA-1492, not counted)` : ""}`);
process.exit(fail ? 1 : 0);
