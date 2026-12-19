// UI-9 (UI-SHELL-POLISH concept §11.3, P-1060; §13 G5, G12, G16; §11.5 F3): the case page's tabs, each its own address,
// walked on an isolated copy as the case officer on the configured checkpoint's family case. One row of 7 tabs (Steps
// joined Overview); a tab is a link, so the address changes and Back moves between tabs; a tab keeps its scroll and what
// was opened in it when you come back; IR-6's old addresses (#documents, #forms-h) and the Overview's own in-page links
// land on the right tab; the "On this tab" list is a vertical list whose mark follows the scroll while the tab row never
// does; "Next: <tab>" is one secondary button; at 375 and 320 px no sideways page scroll, and the tab row scrolls on its
// own and fades at its edge; the review-run page (/cases/:id/review) and an unknown tab keep their own pages; axe on the
// tab row and the list. Fails on main (no tab row, IR-6's index instead). Loads the configured checkpoint when the copy
// has no case (about 2 minutes). No model call (US$0).
//   zsh studio/tools/isolated.sh screens_ui9 4447 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_ui9_case_tabs_browser.ts 4447 xr_studio_screens_ui9
// (the form run-suites.sh reads; it starts and stops the copy itself. By hand, stop it after: isolated.sh screens_ui9 4447 stop)
import { createRequire } from "node:module";
import { request } from "node:http";
import { chromium, type Page } from "playwright";
import { PORT, call } from "../acceptance/lib/m3.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";

const BASE = `http://localhost:${PORT}`;
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");
let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 600)}` : ""}`); };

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
const id: string = c.id, CASE = `${BASE}/cases/${id}`;

const b = await chromium.launch(launchLib.launchOptions({ headless: true }));
const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
await ctx.addInitScript(() => { localStorage.setItem("xr-actor", "user-O"); });
const p = await ctx.newPage(); const errs: string[] = [];
p.on("pageerror", (e) => errs.push(e.message)); p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource|status of 4\d\d/.test(m.text())) errs.push(m.text()); });
const path = (pg: Page) => { const u = new URL(pg.url()); return `${u.pathname}${u.hash}`; };
const here = `/cases/${id}`;
const current = (pg: Page) => pg.locator("[data-case-tabs] [aria-current=page]").getAttribute("data-case-tab").catch(() => null);
const tabRow = async (pg: Page) => { await pg.locator("[data-case-tabs]").waitFor({ timeout: 60_000 }).catch(() => {}); return pg.locator("[data-case-tabs]").count(); };
const visible = (pg: Page, sel: string) => pg.locator(sel).first().isVisible().catch(() => false);
const waitFor = (pg: Page, sel: string, ms = 60_000) => pg.locator(sel).first().waitFor({ timeout: ms }).then(() => true, () => false);
const clickTab = async (pg: Page, key: string) => { await pg.locator(`[data-case-tab=${key}]`).click(); await pg.waitForTimeout(700); };

// ---------------------------------------------------------------- the row (§11.3, G16, P-1060, F3)
await p.goto(CASE);
const rows = await tabRow(p);
ok("UI-9 §11.3: the case page has one row of tabs", rows === 1, { rows, indexOfIR6: await p.locator("[data-case-index]").count() });
if (!rows) { console.log(`\n${pass} passed, ${fail} failed (no tab row: the rest of the walk needs it)`); await b.close(); process.exit(1); }
const labels = (await p.locator("[data-case-tabs] [data-case-tab]").allInnerTexts()).map((t) => t.replace(/\s+\d+.*$/s, "").trim());
ok("UI-9 G16: 7 tabs in order, Overview first, no Steps", JSON.stringify(labels) === JSON.stringify(["Overview", "People", "Documents", "Forms", "Review", "Submission and fees", "Notes"]), labels);
ok("UI-9: the case's own address opens Overview, marked aria-current=page", (await current(p)) === "overview");
ok("UI-9: IR-6's index is gone (no [data-case-index])", (await p.locator("[data-case-index]").count()) === 0);
ok("UI-9 §11.5 F3: the tab row is not sticky, so it never covers the open-tab strip", await p.evaluate(() => getComputedStyle(document.querySelector("[data-case-tabs]")!).position !== "sticky"));
ok("UI-9 §2.3: the tabs sit above the fold at 1440 × 900", await p.evaluate(() => document.querySelector("[data-case-tabs]")!.getBoundingClientRect().bottom < 900));
await waitFor(p, "#overview");
ok("UI-9: Overview shows its summary and Steps (Steps joined Overview)", await visible(p, "#overview") && await waitFor(p, "#stages-h, #gov-steps-h", 30_000));
ok("UI-9: Overview does not show the other tabs' panels (Documents, Forms)", !(await visible(p, "#documents-h")) && !(await visible(p, "#forms-h")));

// ---------------------------------------------------------------- addresses and Back
await clickTab(p, "documents");
ok("UI-9: Documents has its own address (/cases/:id/documents)", path(p) === `${here}/documents`, path(p));
ok("UI-9: Documents shows its panel; the Overview's summary is not shown", await waitFor(p, "#documents-h") && await visible(p, "#documents-h") && !(await visible(p, "#overview")));
ok("UI-9: Documents is marked current", (await current(p)) === "documents");
await clickTab(p, "forms");
ok("UI-9: Forms has its own address and shows Prepare application", path(p) === `${here}/forms` && await waitFor(p, "#forms-h") && await visible(p, "#forms-h"), path(p));
await p.goBack(); await p.waitForTimeout(700);
ok("UI-9: Back returns to Documents (address and tab)", path(p) === `${here}/documents` && (await current(p)) === "documents", path(p));
await p.goBack(); await p.waitForTimeout(700);
ok("UI-9: Back again returns to Overview", path(p) === here && (await current(p)) === "overview", path(p));
await p.goForward(); await p.waitForTimeout(700);
ok("UI-9: Forward moves to Documents again", path(p) === `${here}/documents`, path(p));
await clickTab(p, "review");
ok("UI-9: Review is /cases/:id/findings and shows the review panel", path(p) === `${here}/findings` && await waitFor(p, "#review-h") && await visible(p, "#review-h"), path(p));

// Each tab loads on its own address (a shared or saved link).
for (const [k, slug, sel] of [["people", "people", "#people"], ["submission", "submission", "#submission-h"], ["notes", "notes", "#case-notes-h"]] as const) {
  await p.goto(`${CASE}/${slug}`); await tabRow(p);
  ok(`UI-9: opened at /cases/:id/${slug}, the ${k} tab is current and shows its panel`, (await current(p)) === k && await waitFor(p, sel) && await visible(p, sel), { at: path(p), cur: await current(p) });
}
await p.goto(`${CASE}/overview`); await tabRow(p);
ok("UI-9: /cases/:id/overview is Overview too", (await current(p)) === "overview");

// ---------------------------------------------------------------- kept on return: scroll and what was opened
// The tab row is not sticky (§11.5 F3), so a tab is left either from the top (its row) or from lower down by a link in the
// tab (Next: Documents at its end). Back returns to where the reader was; the tab is not drawn again.
await p.goto(`${CASE}/people`); await waitFor(p, "#agent-view-h"); await waitFor(p, "[data-case-next-tab=documents]"); await p.waitForTimeout(1500);
// Something opened in the tab: the first closed fold-out (details) on People, opened by the reader.
const opened = await p.evaluate(() => { const d = [...document.querySelectorAll<HTMLDetailsElement>("[data-case-tab-panel=people] details")].find((x) => !x.open && x.offsetParent); if (!d) return null; d.open = true; return [...document.querySelectorAll("[data-case-tab-panel=people] details")].indexOf(d); });
const nextBtn = p.locator("[data-case-next-tab=documents] [data-slot=button]");
await nextBtn.evaluate((e) => e.scrollIntoView({ block: "center" })); await p.waitForTimeout(400);
const want = await p.evaluate(() => Math.round(window.scrollY));
await nextBtn.click(); await p.waitForTimeout(900);
const onDocs = path(p) === `${here}/documents`;
await p.goBack(); await p.waitForTimeout(900);
const back = await p.evaluate(() => Math.round(window.scrollY));
ok("UI-9 §11.3: Back from a tab left low on the page returns to People where it was (scroll kept)", onDocs && want > 300 && Math.abs(back - want) <= 4, { onDocs, want, back, at: path(p) });
ok("UI-9 §11.3: what was opened on People is still open (the tab is kept, not drawn again)", opened === null || await p.evaluate((i) => document.querySelectorAll<HTMLDetailsElement>("[data-case-tab-panel=people] details")[i]?.open === true, opened), { opened });
// By its tab: the reader scrolled up to the row, so the tab opens where it was then (the row), never the page's foot.
await p.locator("[data-case-tab=notes]").click(); await p.waitForTimeout(700);
await p.locator("[data-case-tab=people]").click(); await p.waitForTimeout(700);
ok("UI-9: back by its tab, People is at the row the reader clicked (in view)", await p.evaluate(() => { const r = document.querySelector("[data-case-tabs]")!.getBoundingClientRect(); return r.bottom > 0 && r.top < window.innerHeight; }));

// ---------------------------------------------------------------- IR-6's old addresses
await p.goto(`${CASE}#documents`); await tabRow(p); await p.waitForTimeout(800);
ok("UI-9: an old link /cases/:id#documents lands on the Documents tab", path(p) === `${here}/documents` && (await current(p)) === "documents", path(p));
await p.goBack(); await p.waitForTimeout(600);
ok("UI-9: the old address was replaced (Back does not bounce to it)", !path(p).endsWith("#documents"), path(p));
await p.goto(`${CASE}#forms-h`); await tabRow(p); await waitFor(p, "#forms-h"); await p.waitForTimeout(2000);
// In view: near the top, or as near as the page allows (a short tab cannot scroll its heading higher than its end),
// or already in the first screen with the page at its top (nothing to scroll).
const placed = await p.evaluate(() => ({ top: document.getElementById("forms-h")?.getBoundingClientRect().top ?? -1, atEnd: Math.ceil(scrollY + innerHeight) >= document.documentElement.scrollHeight - 2, y: scrollY, h: innerHeight }));
ok("UI-9: an old link to a place (#forms-h) lands on Forms with the place kept and in view", path(p) === `${here}/forms#forms-h` && placed.top >= 0 && placed.top < placed.h - 100 && (placed.top < 300 || placed.atEnd || placed.y === 0), { at: path(p), ...placed });
await p.goto(`${CASE}#agent-view`); await tabRow(p); await p.waitForTimeout(800);
ok("UI-9: #agent-view lands on People", path(p) === `${here}/people#agent-view`, path(p));
await p.goto(`${CASE}#%E0%A4%A`); await tabRow(p);
ok("UI-9 (IR-6 break I1): a malformed address opens Overview as usual", (await current(p)) === "overview");
// The Overview's own in-page link to a place on another tab ("How this is worked out" → #readiness-h on Forms).
await p.goto(CASE); await waitFor(p, "#overview [data-overview-how]");
if (await p.locator("#overview [data-overview-how]").count()) {
  await p.locator("#overview [data-overview-how]").click(); await p.waitForTimeout(1500);
  ok("UI-9: the Overview's \"How this is worked out\" opens Forms at Ready to file", path(p) === `${here}/forms#readiness-h` && (await current(p)) === "forms", path(p));
}

// ---------------------------------------------------------------- On this tab (a list, never tabs) and P-1060
await p.goto(`${CASE}/people`); await waitFor(p, "#agent-view-h"); await p.waitForTimeout(1500);
const list = p.locator("[data-on-this-tab]");
ok("UI-9 §11.3: People has an \"On this tab\" list on the left", (await list.count()) === 1 && await list.isVisible(), await list.count());
ok("UI-9 §11.3: the list is drawn as a vertical list of links (no tab roles)", await p.evaluate(() => { const n = document.querySelector("[data-on-this-tab]"); const ul = n?.querySelector("ul"); return !!ul && getComputedStyle(ul).flexDirection === "column" && !n!.querySelector("[role=tab], [role=tablist]"); }));
const listLeft = await p.evaluate(() => document.querySelector("[data-on-this-tab]")!.getBoundingClientRect().left), bodyLeft = await p.evaluate(() => document.querySelector("#people")!.getBoundingClientRect().left);
ok("UI-9 §11.3: the list is left of the tab's sections", listLeft < bodyLeft, { listLeft, bodyLeft });
const markAt = async () => p.locator("[data-on-this-tab] [aria-current=location]").getAttribute("data-on-this-tab-link").catch(() => null);
await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(400);
const m0 = await markAt(), t0 = await current(p);
await p.evaluate(() => document.getElementById("agent-view-h")!.scrollIntoView({ block: "start" })); await p.waitForTimeout(600);
const m1 = await markAt(), t1 = await current(p);
ok("UI-9 §11.3: the list's mark follows the scroll (scroll-spy)", !!m0 && !!m1 && m0 !== m1, { m0, m1 });
ok("UI-9 P-1060: the tab row's current tab never changes on scroll", t0 === "people" && t1 === "people", { t0, t1 });
ok("UI-9: the list stays in view while the tab scrolls (sticky)", await p.evaluate(() => { const r = document.querySelector("[data-on-this-tab] ul")!.getBoundingClientRect(); return r.top >= 0 && r.top < 200; }));
await p.locator("[data-on-this-tab-link=people]").click(); await p.waitForTimeout(700);
ok("UI-9: a list link jumps to its section, marks it and keeps the address on the tab", path(p) === `${here}/people#people` && (await markAt()) === "people" && (await current(p)) === "people", { at: path(p), mark: await markAt() });

// ---------------------------------------------------------------- Next: <tab> (G12)
await p.goto(`${CASE}/documents`); await waitFor(p, "[data-case-next-tab]");
const next = p.locator("[data-case-next-tab=forms]");
ok("UI-9 §11.3 G12: Documents ends with \"Next: Forms\" and one secondary button", (await next.count()) === 1 && /Next: Forms/.test(await next.innerText()) && (await next.locator("[data-slot=button]").count()) === 1);
// Breaker M2: the Documents badge says what the tab says ("Request all missing for everyone (n)", or per person when one).
await waitFor(p, "[data-documents-panel] [data-request-case], [data-documents-panel] [data-request-all]", 30_000);
// (no named function inside evaluate: tsx would wrap it in a helper the page does not have)
const missingOnTab = await p.evaluate(() => {
  const all = document.querySelector("[data-documents-panel] [data-request-case]");
  const els = all ? [all] : [...document.querySelectorAll("[data-documents-panel] [data-request-all]")];
  return els.reduce((t, b) => t + Number(/\((\d+)\)/.exec(b.textContent ?? "")?.[1] ?? 0), 0);
});
const badgeN = Number(await p.locator("[data-case-tab=documents] [data-case-tab-count]").getAttribute("data-case-tab-count", { timeout: 5_000 }).catch(() => "0"));
ok("UI-9 §11.3 (breaker M2): the Documents badge counts the documents the tab says are missing", missingOnTab > 0 && badgeN === missingOnTab, { badgeN, missingOnTab });
// Breaker m1: by keyboard, "Go to Forms" leaves focus on the Forms tab in the row (its own panel is hidden then).
await next.locator("[data-slot=button]").focus(); await p.keyboard.press("Enter"); await p.waitForTimeout(700);
ok("UI-9: its button opens the Forms tab", path(p) === `${here}/forms` && (await current(p)) === "forms", path(p));
ok("UI-9 (breaker m1): after \"Go to Forms\" by keyboard, focus is on the Forms tab, not lost to the page", await p.evaluate(() => document.activeElement?.getAttribute("data-case-tab")) === "forms", await p.evaluate(() => document.activeElement?.outerHTML.slice(0, 120)));
// Breaker M1: the Documents tab's links to an answer line (/cases/:id#a-<subject>-<fact>, the checklist's "Answer first";
// Eligibility's card is gone from the case, ELIG-OFF-CASE) land on People at that line.
await p.goto(`${CASE}/documents`);
await waitFor(p, "[data-case-tab-panel=documents] a[href*='#a-']", 30_000); // drawn once the checklist's read answers
const lineLinks = await p.evaluate(() => [...document.querySelectorAll<HTMLAnchorElement>("[data-case-tab-panel=documents] a[href*='#a-']")].map((a) => a.getAttribute("href")!));
// Each link once (at most 6); one line (custody) is not drawn on People at all, which predates UI-9 (breaker M1's note).
const visits: { id: string; at: string; tab: string | null; top: number | null; h: number; focused: boolean }[] = [];
for (const href of [...new Set(lineLinks)].slice(0, 6)) {
  await p.goto(`${CASE}/documents`); await waitFor(p, `[data-case-tab-panel=documents] a[href="${href}"]`, 30_000);
  await p.locator(`[data-case-tab-panel=documents] a[href="${href}"]`).first().click(); await p.waitForTimeout(2500);
  const lid = decodeURIComponent(href.split("#")[1]);
  const el = await p.evaluate((i) => { const e = document.getElementById(i); return { top: e ? Math.round(e.getBoundingClientRect().top) : null, h: window.innerHeight, focused: !!e && document.activeElement === e }; }, lid);
  visits.push({ id: lid, at: path(p), tab: await current(p), ...el });
}
const drawn = visits.filter((v) => v.top !== null);
ok("UI-9 (breaker M1): every Documents link to an answer line opens the People tab", lineLinks.length > 0 && visits.every((v) => v.tab === "people" && v.at.startsWith(`${here}/people`)), visits);
// C6.4 (a) and its break m5: the Agent view brings the line into view, focuses it, then clears the used address.
ok("UI-9 (breaker M1): a line People draws is reached: in view and focused", drawn.length > 0 && drawn.every((v) => v.at.startsWith(`${here}/people`) && v.top! >= 0 && v.top! < v.h - 40 && v.focused), drawn);
await p.goto(CASE); await tabRow(p);
ok("UI-9 G12: Overview has no Next card (the header's primary is the next step)", (await p.locator("[data-case-next-tab]").count()) === 0);

// ---------------------------------------------------------------- other pages keep their addresses
await p.goto(`${CASE}/review`); await p.waitForTimeout(2500);
ok("UI-9: /cases/:id/review is still the review-run page (no tab row there)", (await p.locator("[data-case-tabs]").count()) === 0 && !/not found/i.test(await p.locator("main").innerText().catch(() => "")));
await p.goto(`${CASE}/nope`); await p.waitForTimeout(2500);
ok("UI-9: an unknown tab address shows Page not found", /not found/i.test(await p.locator("body").innerText()) && (await p.locator("[data-case-tabs]").count()) === 0);

// ---------------------------------------------------------------- axe at 1440
await p.goto(`${CASE}/people`); await waitFor(p, "[data-on-this-tab]"); await p.waitForTimeout(1500);
const v = (await new AxeBuilder({ page: p }).include("[data-case-tabs]").include("[data-on-this-tab]").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations;
ok("UI-9 axe at 1440: no WCAG 2.2 A/AA violation in the tab row and the list", v.length === 0, v.map((x) => `${x.id} (${x.nodes.length}): ${x.nodes[0]?.target}`));

// ---------------------------------------------------------------- phones (G5, WCAG 1.4.10)
for (const w of [375, 320]) {
  const ph = await b.newContext({ viewport: { width: w, height: 800 }, isMobile: true, hasTouch: true });
  await ph.addInitScript(() => { localStorage.setItem("xr-actor", "user-O"); });
  const q = await ph.newPage();
  for (const slug of ["", "/documents", "/notes"]) {
    await q.goto(`${CASE}${slug}`); await tabRow(q); await q.waitForTimeout(1500);
    ok(`UI-9 ${w} px ${slug || "/"}: no sideways page scroll`, await q.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), await q.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]));
  }
  const r = await q.evaluate(() => { const ul = document.querySelector("[data-case-tabs] ul")!, cur = ul.querySelector("[aria-current=page]")!.getBoundingClientRect(), box = ul.getBoundingClientRect(); return { scrolls: ul.scrollWidth > ul.clientWidth, inView: cur.left >= box.left - 1 && cur.right <= box.right + 1, fadeLeft: getComputedStyle(document.querySelector("[data-case-tabs-fade=left]")!).opacity }; });
  ok(`UI-9 ${w} px G5: the tab row scrolls on its own, and opened on Notes the current tab is in view`, r.scrolls && r.inView, r);
  ok(`UI-9 ${w} px G5: at the row's end the left edge fades to show more before it`, r.fadeLeft === "1", r);
  await q.goto(CASE); await tabRow(q); await q.waitForTimeout(800);
  ok(`UI-9 ${w} px G5: on Overview the right edge fades to show more tabs`, await q.evaluate(() => getComputedStyle(document.querySelector("[data-case-tabs-fade=right]")!).opacity === "1"));
  ok(`UI-9 ${w} px: no "On this tab" list on a phone (casedocs-390)`, !(await q.locator("[data-on-this-tab]").first().isVisible().catch(() => false)));
  const va = (await new AxeBuilder({ page: q }).include("[data-case-tabs]").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations;
  ok(`UI-9 axe at ${w}: no WCAG 2.2 A/AA violation in the tab row`, va.length === 0, va.map((x) => `${x.id} (${x.nodes.length}): ${x.nodes[0]?.target}`));
  await ph.close();
}

// Lead 21 (read of 1f7da14bb0): the Agent view's section list sticks below the frame's 56 px bar, as IR-6 (#5777) had it
// with the old index; CaseIndex set --case-jump, so the tabs set it on #agent-view. At 1440, scrolled well into the Agent view.
await p.setViewportSize({ width: 1440, height: 900 });
await p.goto(`${CASE}/people`); await waitFor(p, "#agent-view nav[aria-label=Sections] .sticky", 60_000); await p.waitForTimeout(1500);
await p.evaluate(() => { const a = document.getElementById("agent-view")!; window.scrollTo(0, window.scrollY + a.getBoundingClientRect().top + 900); });
await p.waitForTimeout(500);
const stuck = await p.evaluate(() => {
  const list = document.querySelector<HTMLElement>("#agent-view nav[aria-label=Sections] .sticky"), bar = document.querySelector<HTMLElement>("header");
  const css = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--header-h")) || 56;
  return { listTop: list ? Math.round(list.getBoundingClientRect().top) : null, barBottom: bar ? Math.round(bar.getBoundingClientRect().bottom) : null, css, agentTop: Math.round(document.getElementById("agent-view")!.getBoundingClientRect().top) };
});
ok("UI-9 (Lead read): on People at 1440, scrolled into the Agent view, its section list sticks at or below the header's bottom, never under it",
  stuck.listTop !== null && stuck.agentTop < 0 && stuck.listTop >= Math.max(stuck.barBottom ?? 0, stuck.css), stuck);

ok("UI-9: no script error on the walk", errs.length === 0, errs.slice(0, 5));
await b.close();
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
