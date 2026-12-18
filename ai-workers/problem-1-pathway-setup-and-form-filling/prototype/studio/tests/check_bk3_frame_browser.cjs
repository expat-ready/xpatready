// BK-3 PR 1 (P-447 (2), Bake plan row 3) walked in a real browser: one frame around every screen. On the configured
// checkpoint (C10.1) it opens every route of the Studio, the case area (as the case officer, and the questionnaire as
// Client A), the adult's link page and the demo inbox, at 1440 and 375 px, and fails on a screen without its "where am I"
// line (one, at the top, naming the place) or, but on an area's first page, without Back; every Back target is opened and
// must be a real page, and Back is clicked on three screens. Staff see the other area on the line at both widths and it
// takes them there (qa baseline dead ends 2 and 3). No sideways scroll at 375. axe (WCAG 2.2 AA) on the line. Screenshots
// of three set-up and three case screens into product/screens/BK-3-one-frame/screenshots/. No model call (US$0).
//   COPY_PREFIX=screens zsh studio/tools/isolated.sh screens_bk3 4441 start && node studio/tests/check_bk3_frame_browser.cjs 4441
const path = require("node:path"); const fs = require("node:fs");
const { chromium } = require("../node_modules/playwright");
const AxeBuilder = require("../node_modules/@axe-core/playwright").default;
const { SEL, whereLine, goBack, otherAreaLink } = require("./lib/shell.cjs"); // UI-SHELL-TESTS: the shell's moving parts, read in one place
const PORT = Number(process.argv[2] ?? 4441);
const BASE = `http://localhost:${PORT}`;
const ROOT = path.resolve(__dirname, "..", "..", "..");
const SHOTS = path.join(ROOT, "product", "screens", "BK-3-one-frame", "screenshots"); fs.mkdirSync(SHOTS, { recursive: true });
let fail = 0, pass = 0;
const step = (name, ok, detail) => { ok ? pass++ : fail++; console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail !== undefined && !ok ? ` — ${String(typeof detail === "string" ? detail : JSON.stringify(detail)).slice(0, 300)}` : ""}`); };

(async () => {
  const b = await chromium.launch(require("../acceptance/lib/launch-options.cjs").chromiumOptions({ headless: true }));
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "light", reducedMotion: "reduce" });
  const p = await ctx.newPage(); const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  const api = async (pth, init = {}) => { const r = await p.request.fetch(`${BASE}/api${pth}`, { method: init.method ?? "GET", headers: { "x-actor": init.actor ?? "user-A", "content-type": "application/json" }, ...(init.data ? { data: init.data } : {}), timeout: 600000 }); let body = null; try { body = await r.json(); } catch { /* no body */ } return { status: r.status(), body }; };

  await p.goto(BASE);
  await api("/demo/reset", { method: "POST", data: { confirm: "RESET" } });
  const loaded = await api("/demo/load", { method: "POST", data: { sample: "configured" } });
  step("setup: the configured checkpoint loads", loaded.status < 300, loaded.status);
  const combos = loaded.body?.combinations ?? [];
  const vv = (combos.find((c) => /visitor visa/i.test(c.label ?? "")) ?? combos[0])?.id;
  const job = (await api(`/combinations/${vv}`)).body?.jobs?.find((j) => j.id)?.id;
  const field = (await api("/library/fields?retired=all")).body?.[0]?.key;
  const batch = (await api("/ai/batches")).body?.[0]?.id;
  const firstCase = (await api("/runtime/cases", { actor: "user-O" })).body?.cases?.[0], caseId = firstCase?.id, ref = firstCase?.case_number; // F-10 (QA-1305): the line names the case by its number
  const item = (await api(`/runtime/cases/${caseId}/prepare`, { actor: "user-O" })).body?.items?.find((i) => i.id)?.id;
  step("setup: a combination, an AI job, a field, an AI run, a case and a case form item to open", !!(vv && job && field && batch && caseId && item), { vv, job, field, batch, caseId, item });

  // Every route of App.tsx and runtime/cases.tsx (tests/check_bk3_frame.ts reads them from the source); review items with an
  // id no item has: the page's error state must keep the frame's line and Back too.
  const S = "user-A", O = "user-O", C = "user-P";
  const ROUTES = [
    ["/", S, "home"], ["/structure", S], ["/review", S], ["/review/proposals", S], ["/review/change/x1", S], ["/review/batch/x1", S], ["/review/merge/x1", S],
    ["/review/held/x1", S], ["/review/edition/x1", S], ["/review/form-fields/x1", S], [`/c/${vv}`, S],
    ...["overview", "forms", "questionnaires", "documents", "preview", "tests", "review"].map((t) => [`/c/${vv}/${t}`, S]),
    [`/c/${vv}/jobs/${job}`, S], ["/library/fields", S], [`/library/fields/${encodeURIComponent(field)}`, S], ["/library/sections", S], ["/library/documents", S],
    ["/library/forms", S], ["/library/checks", S], ["/library/rules", S], ["/release", S], ["/ai", S], [`/ai/${batch}`, S], ["/releases", S], ["/activity", S],
    ["/library/no-such-page", S, "not found"],   // IR-12: an unknown Content address (a bare unknown one is the outside not-found page)
    ["/cases", O, "home"], [`/cases/${caseId}`, O], [`/cases/${caseId}/questionnaire`, O], [`/cases/${caseId}/eligibility`, O], [`/cases/${caseId}/review`, O],
    [`/cases/${caseId}/representative-review`, O], [`/cases/${caseId}/sheet/${item}`, O], [`/cases/${caseId}/no-such-page`, O, "not found"],
    [`/cases/${caseId}/questionnaire`, C, "home"], [`/cases/${caseId}`, C], ["/link", null, "home"], ["/inbox", null],
  ];
  const as = async (actor) => { await p.evaluate((a) => { try { if (a) localStorage.setItem("xr-actor", a); } catch { /* ignore */ } }, actor); };
  /** Opens a route as a person and waits, failing loudly, for the frame's line and the page under it. */
  const open = async (url, actor) => {
    if (actor) { await p.goto(`${BASE}/inbox`); await as(actor); }
    await p.goto(`${BASE}${url}`);
    // UI-1b: the crumbs are a row above the page's title (none on a top-level page with no Back): wait for the page itself.
    await p.locator("main[data-place-name]").first().waitFor({ timeout: 30000 });
    await p.waitForFunction((S) => { const m = document.querySelector("main"), w = document.querySelector(S.where); return !!m && m.innerText.trim().length > (w ? w.innerText.trim().length : 0) + 5 && !document.querySelector('[aria-busy="true"]') && !document.querySelector("main .animate-spin"); }, SEL, { timeout: 30000 });
    await p.waitForTimeout(300);
  };
  /** The line as the page shows it. */
  const line = () => p.evaluate((S) => {
    const w = [...document.querySelectorAll(S.where)], el = w[0];
    const paths = document.querySelectorAll('nav[aria-label="Path"]');
    const crumbs = el ? [...el.querySelectorAll('nav[aria-label="Path"] a, nav[aria-label="Path"] span:not([aria-hidden])')].map((x) => x.textContent.trim()).filter(Boolean) : [];
    const back = el?.querySelector(S.whereBack), backName = back?.getAttribute("aria-label") ?? null, other = el?.querySelector(S.whereArea);
    const seen = (x) => !!x && x.getClientRects().length > 0 && x.getBoundingClientRect().width > 0;
    const r = el?.getBoundingClientRect(), h1 = document.querySelector("main h1")?.getBoundingClientRect();
    return { place: document.querySelector("main[data-place-name]")?.getAttribute("data-place-name") ?? "", aboveTitle: !r || !h1 || r.bottom <= h1.top + 1, lines: w.length, paths: paths.length, inLine: el ? el.querySelectorAll('nav[aria-label="Path"]').length : 0, crumbs, top: r ? Math.round(r.top) : null, titleGap: r && h1 ? Math.round(h1.top - r.bottom) : null,
      back: seen(back) ? back.getAttribute("href") : null, backName, other: seen(other) ? other.textContent.trim() : null, here: location.pathname, sideways: document.documentElement.scrollWidth > window.innerWidth + 1, scrollWidth: document.documentElement.scrollWidth,
      lineFits: !r || (r.right <= window.innerWidth + 1 && el.scrollWidth <= el.clientWidth + 1), // UI-1b: a top-level page draws no row
      // LR-188: what runs past the right edge (the three deepest elements by right edge, none inside a parent that clips
      // or scrolls sideways, which cannot widen the page), so a 375 px failure names it
      wide: [...document.querySelectorAll("body *")].filter((n) => { const past = (e) => e.getBoundingClientRect().right > window.innerWidth + 1;
        if (!past(n) || [...n.children].some(past)) return false;
        for (let a = n.parentElement; a && a !== document.body; a = a.parentElement) if (getComputedStyle(a).overflowX !== "visible") return false;
        return true; })
        .sort((m, n) => n.getBoundingClientRect().right - m.getBoundingClientRect().right).slice(0, 3)
        .map((n) => `${n.tagName.toLowerCase()}${[...n.attributes].filter((t) => t.name.startsWith("data-")).map((t) => `[${t.name}]`).join("")}${typeof n.className === "string" && n.className ? "." + n.className.trim().split(/\s+/).slice(0, 3).join(".") : ""} →${Math.round(n.getBoundingClientRect().right)}px "${(n.textContent ?? "").trim().slice(0, 30)}"`),
      notFound: /Page not found|No such page/.test(document.querySelector("main")?.innerText ?? ""), notFoundTimes: (document.body.innerText.match(/Page not found/g) ?? []).length };
  }, SEL);

  // Seen on origin/main 3a9b91743 before this change (473 px wide at 375): page content, not the frame; in the PR as a finding.
  const SIDEWAYS_ON_MAIN = [[/^\/structure$/, "the tree rows' Archive buttons run past the edge (473 px)"], [/^\/c\/[^/]+\/preview$/, "a Preview section runs past the edge once it loads (394 px)"]];
  const onMain = (url) => SIDEWAYS_ON_MAIN.find(([re]) => re.test(url))?.[1];
  const targets = new Map();
  for (const width of [1440, 375]) {
    await p.setViewportSize({ width, height: width === 375 ? 812 : 900 });
    for (const [url, actor, kind] of ROUTES) {
      await open(url, actor);
      // A case page names the case once its data is in (fails loudly when it never does).
      if (actor === O && url.startsWith(`/cases/${caseId}`) && kind !== "not found") await p.waitForFunction(([r, S]) => `${document.querySelector(`${S.where} nav`)?.textContent ?? ""} ${document.querySelector("main[data-place-name]")?.getAttribute("data-place-name") ?? ""}`.includes(r), [ref, SEL], { timeout: 15000 });
      const x = await line();
      const name = `BK-3 ${width} ${url}${actor ? ` as ${actor}` : ""}`;
      // UI-1b (concept §2.3, §13 G8): no band; at most one crumb row, above the page's title, listing the parents only (a
      // trail never ends with the page itself); the place is still named (main[data-place-name], the browser tab's words).
      step(`${name}: at most one crumb row, above the title (${x.crumbs.join(" › ") || "no crumbs"}), and the place named (${x.place})`, x.lines <= 1 && x.inLine === (x.crumbs.length ? 1 : 0) && x.paths === x.inLine && x.aboveTitle && (x.lines === 0 || (x.top !== null && (x.titleGap !== null ? x.titleGap >= 0 && x.titleGap <= 64 : x.top < 300))) && !!x.place && !x.crumbs.includes(x.place)
        && (kind === "not found" ? x.place === "No such page" : x.place !== "No such page"), x);
      if (kind === "not found") step(`${name}: "Page not found" once, in the page's notice (the line does not repeat it)`, x.notFoundTimes === 1, x.notFoundTimes);
      if (kind === "home") step(`${name}: an area's first page (no Back needed)`, x.back === null, x.back);
      else {
        step(`${name}: Back, one level up (${x.back})`, !!x.back && x.back.split("?")[0] !== x.here, x); if (x.back) targets.set(x.back, actor);
        step(`${name}: Back's name says where it goes (${x.backName})`, /^Back: \S/.test(x.backName ?? ""), x.backName);
      }
      // Every case page names the case by its number (F-10, QA-1305; was its reference, review m3), and never "No such page" for the client (m2).
      if (actor === O && url.startsWith(`/cases/${caseId}`) && kind !== "not found") step(`${name}: the place names the case ${ref} (a crumb above a case's own page, the place on the case)`, x.crumbs[0] === "Cases" && (x.crumbs[1] === ref || (x.crumbs.length === 1 && x.place === ref)), { crumbs: x.crumbs, place: x.place });
      const staff = actor === S || actor === O;
      if (actor === S) step(`${name}: the other area is on the line (${x.other})`, x.other === "Cases (as Case officer)", x.other); // BK-4a: the link names who it acts as
      // QA-1303: the firm's pages never link firm staff to Content (our own staff's area).
      else if (staff) step(`${name}: no link to Content for firm staff (QA-1303)`, x.other === null, x.other);
      else step(`${name}: no other area for a client or an outside page`, x.other === null, x.other);
      if (width === 375 && onMain(url)) step(`${name}: the line itself fits at 375 px (the page's own sideways scroll is on main too: ${onMain(url)})`, x.lineFits, x);
      else if (width === 375) {
        const ok = !x.sideways && x.lineFits;
        // LR-188: a failure says what runs past the edge (short fields first: the detail is cut at 300 characters) and keeps a screenshot per user
        if (!ok) await p.screenshot({ path: path.join(SHOTS, `fail-375-${actor ?? "anon"}-${url.replace(/[^a-z0-9]+/gi, "-").slice(0, 60)}.png`), fullPage: true }).catch(() => {});
        step(`${name}: no sideways scroll at 375 px`, ok, { scrollWidth: x.scrollWidth, sideways: x.sideways, lineFits: x.lineFits, wide: x.wide });
      }
      // axe on the band at both widths (target size bites only when the trail wraps at phone width).
      if (url === "/" || url === `/c/${vv}/forms` || url === `/cases/${caseId}` || url === `/cases/${caseId}/review`) {
        const r = await new AxeBuilder({ page: p }).include(SEL.where).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
        step(`BK-3 ${width} ${url}: axe finds no WCAG A/AA violation on the line`, r.violations.length === 0, r.violations.map((v) => `${v.id}: ${v.nodes[0]?.target?.join(" ")}`).join(" | "));
      }
    }
  }
  // Every Back leads to a real page (never "Page not found" or "No such page"), which has its own line.
  await p.setViewportSize({ width: 1440, height: 900 });
  for (const [to, actor] of targets) {
    await open(to, actor); const x = await line();
    step(`BK-3 Back target ${to}: a real page, its place named (${x.place})`, !x.notFound && x.lines <= 1 && !!x.place, x);
  }
  // Back clicked like a person, on three screens.
  for (const [url, actor, to] of [[`/c/${vv}/forms`, S, "/content"], [`/library/fields/${encodeURIComponent(field)}`, S, "/library/fields"], [`/cases/${caseId}/review`, O, `/cases/${caseId}`]]) {
    await open(url, actor); await goBack(p); await p.waitForURL((u) => u.pathname === to, { timeout: 15000 }).catch(() => {});
    step(`BK-3 Back clicked on ${url} lands on ${to}`, new URL(p.url()).pathname === to, p.url());
  }
  // The other area, at phone width (dead end 3: the case area's way to the Studio was hidden below 768 px).
  await p.setViewportSize({ width: 375, height: 812 });
  // QA-1303: only a Studio person (here the Approver) has the way back to Content from a case page.
  await open(`/cases/${caseId}`, "user-B"); await otherAreaLink(p).click(); await whereLine(p, "studio").waitFor({ timeout: 15000 }).catch(() => {});
  step("BK-3 375: Content → on a case page opens the Studio", new URL(p.url()).pathname === "/content" && await whereLine(p, "studio").count() === 1, p.url());
  // BK-3 PR 2: as the Studio person, never the case officer (the case area switched straight back: "This page is for the configuration people").
  await p.waitForFunction(() => !!document.querySelector("main h1"), null, { timeout: 30000 }).catch(() => {});
  step("BK-3 375: Content → keeps the Studio person, so the Studio opens its programs (not a refusal)", await p.evaluate(() => localStorage.getItem("xr-actor")) === "user-B" && !/for the configuration people/.test(await p.locator("main").innerText()), await p.evaluate(() => localStorage.getItem("xr-actor")));
  await otherAreaLink(p).click(); await p.waitForURL(/\/cases$/, { timeout: 15000 }).catch(() => {});
  // UI-1b: Cases is a top-level page, so it draws no crumb row (no parents, no Back) and, as the case officer, no other area.
  await p.waitForFunction(() => !!document.querySelector("main[data-place-name] h1"), null, { timeout: 30000 }).catch(() => {});
  step("BK-3 375: Cases → in the Studio opens the case list (dead end 2: no longer only the Demo menu)", new URL(p.url()).pathname === "/cases" && await whereLine(p).count() <= 1 && await p.locator("main[data-place-name='Cases'] h1").count() === 1, `${p.url()} rows ${await whereLine(p).count()} place ${await p.locator("main").getAttribute("data-place-name")}`);

  // Screenshots: three set-up and three case screens, at 1440 and 375.
  const SHOT = [["setup-programs", "/", S], ["setup-combination-forms", `/c/${vv}/forms`, S], ["setup-field", `/library/fields/${encodeURIComponent(field)}`, S],
    ["case-list", "/cases", O], ["case-page", `/cases/${caseId}`, O], ["case-client-questionnaire", `/cases/${caseId}/questionnaire`, C]];
  for (const width of [1440, 375]) {
    await p.setViewportSize({ width, height: width === 375 ? 812 : 900 });
    for (const [n, url, actor] of SHOT) { await open(url, actor); await p.screenshot({ path: path.join(SHOTS, `${n}-${width}.png`) }); }
  }
  step("no page error on the way", errs.length === 0, errs.join(" | "));
  await b.close();
  console.log(`${pass}/${pass + fail} passed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
