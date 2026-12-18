// Bulk Minor lane H (accessibility; night list 17 Dec, #7475 row 3): each qa/BUGS.md row this lane fixes, walked in a
// real browser on a copy with the configured checkpoint, with the line that fails on main 492972bc0c and passes with the
// fix. Rows: QA-394 (edition review: a scrollable panel keyboard users can reach),
// QA-1130 (/trust: the logo is a link home, Sign in offered), QA-292 (a refused Reason takes the focus to its field),
// QA-334 (the providers editor's refused reason is said once and cleared by typing), QA-1350 (the preview fits 375 px),
// QA-1111 and QA-1122 (filled buttons 44 px tall at phone width), QA-385 (a refusal toast closes on success and stays on its page). Each row's section says what it proves.
// The check loads the configured checkpoint itself when its copy has none. Sample data, no live AI, US$0; never :4400.
//   zsh studio/tools/isolated.sh scr_mbh 4441 start && node studio/tests/check_minor_batch_h_browser.cjs 4441
"use strict";
const { chromium } = require("../node_modules/playwright");
const AxeBuilder = require("../node_modules/@axe-core/playwright").default;

const PORT = process.argv[2] ?? "4441", BASE = `http://localhost:${PORT}`;
if (PORT === "4400") { console.log("refused: never the demo on :4400"); process.exit(2); }
let failed = 0, passed = 0;
const ok = (name, pass, detail) => { if (pass) passed++; else failed++; console.log(`${pass ? "PASS" : "FAIL"}  ${name}${!pass && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 400)}` : ""}`); };
const T = { timeout: 20000 };
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const api = async (path, actor = "user-A") => { const r = await fetch(`${BASE}/api${path}`, { headers: { "x-actor": actor } }); return { status: r.status, body: await r.json().catch(() => null) }; };
// node:http, not fetch: the checkpoint load can outlast fetch's 300 s header wait on a busy machine.
const post = (path, body, actor = "user-A") => new Promise((done, fail) => {
  const data = JSON.stringify(body);
  const rq = require("node:http").request({ host: "localhost", port: PORT, path: `/api${path}`, method: "POST", headers: { "x-actor": actor, "content-type": "application/json", "content-length": Buffer.byteLength(data) } }, (r) => {
    let t = ""; r.setEncoding("utf8"); r.on("data", (c) => (t += c)); r.on("end", () => { let b = null; try { b = JSON.parse(t); } catch { /* not JSON */ } done({ status: r.statusCode ?? 0, body: b }); });
  });
  rq.on("error", fail); rq.write(data); rq.end();
});

(async () => {
  const hasCheckpoint = async () => ((await api("/runtime/cases", "user-O")).body?.cases ?? []).some((c) => c.reference === "SAMPLE-VV-FAMILY-1");
  if (!(await hasCheckpoint())) {
    const l = await post("/demo/load", { sample: "configured" });
    if (l.status >= 300 || !(await hasCheckpoint())) { console.error("STOP  the configured checkpoint did not load", l.status, JSON.stringify(l.body).slice(0, 300)); process.exit(2); }
    console.log(`      loaded the configured checkpoint in ${Number(l.body?.seconds ?? 0).toFixed(1)} s`);
  }
  const browser = await chromium.launch(require("../acceptance/lib/launch-options.cjs").chromiumOptions({ headless: true }));
  const open = async (actor, path, width = 1440, height = 900) => {
    const ctx = await browser.newContext({ viewport: { width, height } });
    await ctx.addInitScript((a) => localStorage.setItem("xr-actor", a), actor);
    const p = await ctx.newPage(); const errors = []; p.on("pageerror", (e) => errors.push(e.message));
    await p.goto(BASE + path); await p.waitForLoadState("networkidle");
    return { p, ctx, errors };
  };
  const axe = async (p, include) => { let b = new AxeBuilder({ page: p }).withTags(TAGS); if (include) b = b.include(include); return (await b.analyze()).violations; };
  const tabTo = async (p, sel, max = 80) => { for (let i = 0; i < max; i++) { await p.keyboard.press("Tab"); if (await p.evaluate((s) => document.activeElement?.matches(s) ?? false, sel)) return true; } return false; };

  try {
    // ───────── QA-394: To review › New edition at 375 px. The comparison panel scrolls sideways and holds nothing focusable;
    // fail on main: axe "scrollable-region-focusable" (serious) and Tab never reaches it.
    {
      const rv = await open("user-A", "/review");
      const href = await rv.p.locator('a[href^="/review/edition/"]').first().getAttribute("href", T).catch(() => null);
      await rv.ctx.close();
      ok("QA-394 setup: To review lists a new edition to review (the checkpoint's IMM 5476 (11-2025))", !!href, href);
      if (href) {
        const x = await open("user-A", href, 375, 812);
        await x.p.locator("[role=tabpanel]").first().waitFor(T);
        const v = await axe(x.p);
        ok("QA-394 pass: the edition review page at 375 px has no WCAG A/AA violation (no scrollable-region-focusable)", v.length === 0, v.map((y) => `${y.id}: ${y.nodes[0]?.target?.join(" ")}`));
        const facts = await x.p.locator("[role=tabpanel]").first().evaluate((e) => ({ scrolls: e.scrollWidth > e.clientWidth, name: e.getAttribute("aria-label") }));
        ok("QA-394 fail side: the panel really scrolls sideways at 375 px (so a keyboard user needs to reach it)", facts.scrolls, facts);
        const reached = await tabTo(x.p, "[role=tabpanel]");
        ok("QA-394 pass: Tab reaches the comparison panel, which has a name", reached && /^Impact: Comparison$/.test(facts.name ?? ""), { reached, name: facts.name });
        if (reached) {
          await x.p.keyboard.press("ArrowRight"); await x.p.keyboard.press("ArrowRight"); await x.p.waitForTimeout(200);
          const left = await x.p.locator("[role=tabpanel]").first().evaluate((e) => e.scrollLeft);
          ok("QA-394 pass: with the panel focused, the arrow keys scroll it to its hidden columns", left > 0, left);
        }
        ok("QA-394: no page error", x.errors.length === 0, x.errors);
        await x.ctx.close();
      }
    }

    // ───────── QA-1130: /trust, signed out. Fail on main: the logo is a span, the first Tab stop is "See what is covered",
    // and the page has no way to the home page or to sign in but Back.
    {
      const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
      const p = await ctx.newPage(); await p.goto(`${BASE}/trust`); await p.waitForLoadState("networkidle");
      await p.locator("[data-public-trust]").waitFor(T);
      await p.keyboard.press("Tab");
      const first = await p.evaluate(() => ({ tag: document.activeElement?.tagName, href: document.activeElement?.getAttribute("href"), img: document.activeElement?.querySelector("img")?.getAttribute("alt") ?? null }));
      ok("QA-1130 pass: the first Tab stop on /trust is the ExpatReady logo, a link to the home page", first.tag === "A" && first.href === "/" && first.img === "ExpatReady", first);
      const signIn = p.locator("header").getByRole("link", { name: "Sign in" });
      ok("QA-1130 pass: the header offers Sign in", (await signIn.count()) === 1 && (await signIn.getAttribute("href")) === "/home");
      await p.keyboard.press("Enter"); await p.waitForURL(`${BASE}/`, T).catch(() => {});
      ok("QA-1130 pass: Enter on the logo opens the home page", new URL(p.url()).pathname === "/", p.url());
      await ctx.close();
    }

    // ───────── QA-292: case page › Documents › a line's ⋯ › Not applicable… › Mark not applicable with no Reason, by
    // keyboard. Fail on main: the refusal is on the field, but focus stays on the button pressed.
    {
      const fam = ((await api("/runtime/cases", "user-O")).body?.cases ?? []).find((c) => c.reference === "SAMPLE-VV-FAMILY-1");
      const x = await open("user-O", `/cases/${fam.id}/documents`);
      await x.p.locator("[data-line-menu]").first().waitFor({ timeout: 60000 });
      let found = false;
      for (const m of await x.p.locator("[data-line-menu]").all()) {
        await m.scrollIntoViewIfNeeded(); await m.click();
        const item = x.p.locator("[role=menuitem][data-action=not-applicable]");
        if (await item.count()) { await item.click(); found = true; break; }
        await x.p.keyboard.press("Escape");
      }
      ok("QA-292 setup: a Documents line offers Not applicable…", found);
      if (found) {
        const dlg = x.p.getByRole("dialog"); await dlg.locator("[data-na-reason]").waitFor(T);
        await dlg.locator("[data-na-save]").focus(); await x.p.keyboard.press("Enter");
        await dlg.locator("[data-na-reason][aria-invalid=true]").waitFor(T).catch(() => {});
        await x.p.waitForTimeout(300);
        const f = await x.p.evaluate(() => { const a = document.activeElement; return { na: a?.hasAttribute("data-na-reason") ?? false, invalid: a?.getAttribute("aria-invalid"), note: a?.getAttribute("aria-describedby") ? document.getElementById(a.getAttribute("aria-describedby"))?.textContent : null, tag: a?.tagName, text: a?.textContent?.slice(0, 40) }; });
        ok("QA-292 pass: after a refused empty Reason, focus is on the Reason field, which is invalid and names its message", f.na && f.invalid === "true" && /reason/i.test(f.note ?? ""), f);
        await dlg.locator("[data-na-reason]").fill("Sample reason: not needed for this family");
        await dlg.locator("[data-na-reason]").press("Escape");
        ok("QA-292 fail side: nothing was marked (the dialog closed with Escape, no second Save)", (await x.p.getByRole("dialog").count()) === 0);
      }
      ok("QA-292: no page error", x.errors.length === 0, x.errors);
      await x.ctx.close();
    }

    // ───────── QA-334: Visitor visa › Documents › a line's details › "Who provides it when shared" › Send with no reason.
    // Fail on main: the refusal shows twice (under the field and in a box below) and stays after a reason is typed.
    {
      const id = ((await api("/catalogue?pathway=INDIVIDUAL&filter=all&q=Visitor&program=&under=&sort=path&pathwayKey=")).body?.rows ?? []).find((r) => r.label === "Visitor visa")?.combinationId;
      ok("QA-334 setup: the checkpoint's Visitor visa combination is found", !!id, id);
      const x = await open("user-A", `/c/${id}/documents?role=spouse_or_partner`);
      await x.p.getByRole("button", { name: /Details of: Marriage certificate copy/ }).first().click(T);
      const panel = x.p.locator("[data-drawer-providers]"); await panel.waitFor(T);
      const start = panel.getByRole("button", { name: /(Set|Change) who provides it/ });
      ok("QA-334 setup: the editor can be opened (no change waits)", await start.isEnabled(T).catch(() => false));
      if (await start.isEnabled().catch(() => false)) {
        await start.click();
        await panel.getByRole("button", { name: "Send for a second person" }).click();
        await panel.locator("[data-providers-why-error]").waitFor(T).catch(() => {});
        await x.p.waitForTimeout(300);
        const said = await panel.locator("[data-providers-said]").count(), under = await panel.locator("[data-providers-why-error]").count();
        ok("QA-334 pass: the refused reason is said once, under its field (no second box below)", under === 1 && said === 0, { under, said });
        ok("QA-334 pass: focus is on the reason field, invalid", await x.p.evaluate(() => document.activeElement?.hasAttribute("data-providers-why") && document.activeElement.getAttribute("aria-invalid") === "true"));
        await x.p.keyboard.type("Sample: the principal holds the original");
        ok("QA-334 pass: typing a reason clears the refusal (no red words, the field no longer invalid)", (await panel.locator("[data-providers-why-error]").count()) === 0 && (await panel.locator("[data-providers-why]").getAttribute("aria-invalid")) === null);
        await panel.getByRole("button", { name: "Cancel" }).click();
        ok("QA-334 fail side: nothing was sent (no change waits for a second person)", (await panel.locator("[data-providers-open]").count()) === 0);
      }
      ok("QA-334: no page error", x.errors.length === 0, x.errors);
      await x.ctx.close();
    }

    // ───────── QA-1350: Visitor visa › Preview (and ?view=studio) as the author. Fail on main: 421 px wide at 375 px (the
    // Documents and Forms sections), 393 px with ?view=studio (the tab row).
    {
      const id = ((await api("/catalogue?pathway=INDIVIDUAL&filter=all&q=Visitor&program=&under=&sort=path&pathwayKey=")).body?.rows ?? []).find((r) => r.label === "Visitor visa")?.combinationId;
      for (const [view, ready] of [["", "[data-preview] #pv-d"], ["?view=studio", "main button"]]) {
        for (const width of [375, 400]) {
          const x = await open("user-A", `/c/${id}/preview${view}`, width, 812);
          await x.p.locator(ready).first().waitFor(T); await x.p.waitForTimeout(500);
          const w = await x.p.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }));
          ok(`QA-1350 pass: Preview${view} at ${width} px is no wider than the screen`, w.scroll <= w.client, w);
          await x.ctx.close();
        }
      }
      const x = await open("user-A", `/c/${id}/preview`, 1440);
      await x.p.locator("#pv-d").waitFor(T);
      const side = await x.p.evaluate(() => { const d = document.getElementById("pv-d")?.closest("section")?.getBoundingClientRect(), f = document.getElementById("pv-f")?.closest("section")?.getBoundingClientRect(); return { sameRow: !!d && !!f && Math.abs(d.top - f.top) < 2, docs: d?.width }; });
      ok("QA-1350 fail side: at 1440 px Documents and Forms still sit side by side", side.sameRow, side);
      await x.ctx.close();
    }

    // ───────── QA-1111, QA-1122: at 375 px every visible filled (primary) button is at least 44 px tall (the founder's
    // 44 px). Fail on main: Programs "Add combination" 36 and card "Open" 32; Configuration › Documents 32; case page 32-36.
    {
      const id = ((await api("/catalogue?pathway=INDIVIDUAL&filter=all&q=Visitor&program=&under=&sort=path&pathwayKey=")).body?.rows ?? []).find((r) => r.label === "Visitor visa")?.combinationId;
      const fam = ((await api("/runtime/cases", "user-O")).body?.cases ?? []).find((c) => c.reference === "SAMPLE-VV-FAMILY-1");
      const filled = (p) => p.evaluate(() => [...document.querySelectorAll("[data-slot=button]")].filter((b) => /(^|\s)bg-primary(\s|$)/.test(b.className) && b.getBoundingClientRect().height > 0)
        .map((b) => ({ words: (b.textContent ?? "").trim().slice(0, 30), h: Math.round(b.getBoundingClientRect().height) })));
      for (const [actor, path, ready] of [["user-A", "/", "main"], ["user-A", `/c/${id}/configuration?area=documents`, "main"], ["user-O", `/cases/${fam.id}/documents`, "[data-line-menu]"]]) {
        const x = await open(actor, path, 375, 812);
        await x.p.locator(ready).first().waitFor({ timeout: 60000 }); await x.p.waitForTimeout(800);
        const b = await filled(x.p);
        // UI-9: the case page is one tab at a time; its filled buttons are read on every tab.
        if (path.startsWith("/cases/")) for (const k of ["overview", "people", "forms", "review", "submission", "notes"]) {
          await x.p.locator(`[data-case-tab=${k}]`).click(); await x.p.locator(`[data-case-tab-panel=${k}]:not([hidden])`).waitFor({ timeout: 30000 }); await x.p.waitForTimeout(1500);
          b.push(...(await filled(x.p)).filter((y) => !b.some((z) => z.words === y.words)));
        }
        ok(`QA-1111 pass: at 375 px every filled button on ${path} is at least 44 px tall`, b.length > 0 && b.every((y) => y.h >= 44), b.filter((y) => y.h < 44).slice(0, 6).concat(b.length ? [] : [{ none: true }]));
        await x.ctx.close();
        if (path === "/") {
          const y = await open(actor, path, 1440);
          await y.p.locator(ready).first().waitFor(T); await y.p.waitForTimeout(500);
          const big = await filled(y.p);
          ok("QA-1111 fail side: at 1440 px a filled button keeps its own size (36 px for the default size, 32 for sm)", big.length > 0 && big.every((z) => z.h < 44), big.slice(0, 6));
          await y.ctx.close();
        }
      }
    }

    // ───────── QA-385: case page › Review › a finding's Acknowledge… with no reason (refused: a 9 s toast), then with a
    // reason (accepted). Fail on main: the refusal toast stays beside "Finding acknowledged", and a refusal still shows on
    // the next page, over its buttons. Two Sample findings are added by hand through the API (MINOR, "QA-385 Sample …").
    {
      const fam = ((await api("/runtime/cases", "user-O")).body?.cases ?? []).find((c) => c.reference === "SAMPLE-VV-FAMILY-1");
      const principal = ((await api(`/runtime/cases/${fam.id}`, "user-O")).body?.people ?? []).find((y) => y.role === "principal")?.subject_id;
      const tag = Date.now().toString(36);
      for (const n of [1, 2]) await post(`/runtime/cases/${fam.id}/findings`, { subject: principal, severity: "MINOR", note: `QA-385 Sample finding ${n} ${tag}` }, "user-O");
      const x = await open("user-O", `/cases/${fam.id}#review`, 400, 900);   // the row's width: Review, then Ready to file
      const toasts = () => x.p.locator("[data-toaster] p").allInnerTexts();
      const row = (n) => x.p.locator("[data-finding]", { hasText: `QA-385 Sample finding ${n} ${tag}` });
      await row(1).waitFor({ timeout: 60000 }); await row(1).scrollIntoViewIfNeeded();
      await row(1).getByRole("button", { name: "Acknowledge…" }).click();
      let dlg = x.p.getByRole("dialog"); await dlg.getByRole("button", { name: "Acknowledge", exact: true }).click();
      await x.p.locator("[data-toaster] p").first().waitFor(T).catch(() => {});
      const refused = await toasts();
      ok("QA-385 fail side: an empty reason is refused, in a toast too", refused.some((t) => /reason/i.test(t)), refused);
      await dlg.getByRole("textbox").fill("Sample: checked against the passport");
      await dlg.getByRole("button", { name: "Acknowledge", exact: true }).click();
      await x.p.locator("[data-toaster] p", { hasText: "Finding acknowledged" }).waitFor(T).catch(() => {});
      const after = await toasts();
      ok("QA-385 pass: once the reason is accepted, only \"Finding acknowledged\" shows; the refusal toast closed", after.includes("Finding acknowledged") && !after.some((t) => /reason/i.test(t)), after);
      // The row's own journey (review I1): Review and Ready to file are sections of one page; on to Ready to file, no refusal.
      await x.p.locator("#readiness-h").scrollIntoViewIfNeeded(T).catch(() => {});
      const onReady = await toasts();
      ok("QA-385 pass (the row's journey, 400 px): going on to Ready to file, no refusal toast is left over it", !onReady.some((t) => /reason/i.test(t)), onReady);
      await row(2).getByRole("button", { name: "Dismiss…" }).click();
      dlg = x.p.getByRole("dialog"); await dlg.getByRole("button", { name: "Dismiss", exact: true }).click();
      await x.p.locator("[data-toaster] p", { hasText: /reason/i }).waitFor(T).catch(() => {});
      await dlg.getByRole("button", { name: "Cancel" }).click();
      ok("QA-385 fail side: a refusal left on its own page still shows there", (await toasts()).some((t) => /reason/i.test(t)), await toasts());
      await x.p.locator("main a[href='/cases']").first().click(); await x.p.waitForURL(`${BASE}/cases`, T);
      await x.p.getByRole("heading", { level: 1 }).first().waitFor(T); await x.p.waitForTimeout(500);
      const next = await toasts();
      ok("QA-385 pass: on the next page (Cases, same tab) the earlier page's refusal is not shown", !next.some((t) => /reason/i.test(t)), next);
      ok("QA-385: no page error", x.errors.length === 0, x.errors);
      await x.ctx.close();
    }
  } catch (e) { ok(`no step stopped: ${e.message}`, false); }
  await browser.close();
  console.log(`${passed} passed, ${failed} failed`); process.exit(failed ? 1 : 0);
})();
