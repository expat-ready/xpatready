// qa milestone M3-UI, round 5: PL-12 "Bring your clients" (#7101) walked like a person on an isolated copy (never the demo).
// Run the builder's check_pl12_bring_clients.ts first on the same copy: it leaves two new firms, A (one import finished)
// and B (only a FAILED run). As a visitor: Pricing's new line. As firm B's Owner: Home's "Get your firm ready" with
// "Import your clients" not done, its link to Import by mouse and by keyboard, Back. As firm A's Owner: the item done.
// As the Sample firm's Owner (a firm that existed before PL-12): what the checklist shows now. Each page at 1440, 1024,
// 390 and 375 px: axe-core WCAG 2.2 A/AA, sideways scroll, screenshot.
//   node walks-pl12.cjs <port> <db> <outdir> <run>
const STUDIO = require("path").resolve(__dirname, "../../..");
const { chromium } = require(STUDIO + "/node_modules/playwright");
const { default: AxeBuilder } = require(STUDIO + "/node_modules/@axe-core/playwright");
const { execFileSync } = require("child_process");
const fs = require("fs");
const [port, DB, out, run] = process.argv.slice(2);
if (!port || port === "4400" || !/^xr_studio_(?!demo)\w+$/.test(DB || "")) { console.log("usage: <port, never 4400> <db> <outdir> <run>"); process.exit(2); }
const BASE = `http://localhost:${port}`;
fs.mkdirSync(out, { recursive: true });
const R = "PL-12";
const note = (k, v) => console.log(`${R} | ${k} | ${typeof v === "string" ? v : JSON.stringify(v)}`);
const sql = (q) => execFileSync("psql", [`postgresql://xr_studio@127.0.0.1:54329/${DB}`, "-Atc", q], { encoding: "utf8" }).trim();
const axe = async (p) => (await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations.map((v) => `${v.impact} ${v.id} (${v.nodes.length}): ${v.nodes[0]?.target}`);
const signIn = async (firmKey, email) => (await (await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey, email, secondStep: true }) })).json()).token;
let browser;
const ctxFor = async (width, tok) => {
  const ctx = await browser.newContext({ viewport: { width, height: width <= 390 ? 844 : 900 }, reducedMotion: "reduce" });
  if (tok) await ctx.addInitScript((t) => sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: t, expiresAt: Date.now() + 3600000 })), tok);
  const p = await ctx.newPage(); p._errs = [];
  p.on("pageerror", (e) => p._errs.push("pageerror: " + e.message.slice(0, 160)));
  p.on("response", (r) => { if (r.status() >= 500) p._errs.push(`${r.status()} ${new URL(r.url()).pathname}`); });
  return { ctx, p };
};
const settle = async (p) => { await p.waitForLoadState("networkidle").catch(() => {}); await p.locator("[data-page-loading]").first().waitFor({ state: "detached", timeout: 30000 }).catch(() => {}); await p.waitForTimeout(300); };
const sizes = (p) => p.evaluate(() => { const s = new Set(); const tw = document.createTreeWalker(document.querySelector("main") || document.body, NodeFilter.SHOW_TEXT); while (tw.nextNode()) { const e = tw.currentNode.parentElement; if (e && tw.currentNode.textContent.trim() && e.getBoundingClientRect().width) s.add(getComputedStyle(e).fontSize); } return [...s].sort(); });
const checklist = (p) => p.evaluate(() => { const s = document.querySelector("[data-firm-ready]"); if (!s) return null; return { count: s.querySelector("[data-firm-ready-count]")?.textContent.trim(), items: [...s.querySelectorAll("[data-firm-ready-item]")].map((li) => ({ key: li.getAttribute("data-firm-ready-item"), done: li.getAttribute("data-firm-ready-done"), text: li.innerText.replace(/\s+/g, " ").trim().slice(0, 120), link: li.querySelector("a")?.getAttribute("href") || null })) }; });
(async () => {
  browser = await chromium.launch(require(STUDIO + "/acceptance/lib/launch-options.cjs").chromiumOptions());
  let bad = 0; const must = (k, ok, v) => { if (!ok) bad++; note(`${ok ? "OK" : "NOT"} ${k}`, v); };
  try {
    const firms = sql("select f.key || '|' || s.email from platform_firm f join platform_staff s on s.firm_id = f.id where f.key like 'pl12-%' and s.email like 'pl12-%-owner-%' order by f.key").split("\n").filter(Boolean).map((l) => l.split("|"));
    const A = firms.find(([k]) => k.startsWith("pl12-a-")), B = firms.find(([k]) => k.startsWith("pl12-b-"));
    const sample = sql("select f.key || '|' || s.email from platform_firm f join platform_staff s on s.firm_id = f.id join platform_role_grant g on g.staff_id = s.id where f.key = 'sample-firm' and g.role = 'OWNER' limit 1").split("|");
    const tA = await signIn(...A), tB = await signIn(...B), tS = await signIn(...sample);
    note("signed in: firm A Owner, firm B Owner, Sample firm Owner", [!!tA, !!tB, !!tS]);
    // 1. A visitor on Pricing: the one new line, where it sits, at each width.
    for (const w of [1440, 1024, 390, 375]) {
      const { ctx, p } = await ctxFor(w); await p.goto(BASE + "/pricing"); await settle(p);
      const line = await p.evaluate(() => { const hits = [...document.querySelectorAll("main *")].filter((e) => e.children.length === 0 && /Bring your clients/.test(e.textContent)); const e = hits[0]; const blk = e?.closest("p, li, div"); return { n: hits.length, text: blk?.innerText.replace(/\s+/g, " ").trim().slice(0, 140), inPlanCard: !!e?.closest("[data-plan], [data-plan-card], article"), setupTime: /\b(minutes?|hours?|days?)\b/i.test(blk?.innerText || "") }; });
      const a = await axe(p); const sideways = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
      await p.screenshot({ path: `${out}/pl12-pricing-${w}-run${run}.png`, fullPage: true });
      note(`Pricing @${w}`, { line, axe: a, sideways, sizes: w === 1440 ? await sizes(p) : undefined, errs: p._errs });
      if (a.length || sideways || line.n !== 1) bad++;
      await ctx.close();
    }
    // 2. Firm B's Owner: not done; the link; keyboard; Back.
    for (const w of [1440, 390]) {
      const { ctx, p } = await ctxFor(w, tB); const t0 = Date.now(); await p.goto(BASE + "/home"); await p.locator("[data-firm-ready]").waitFor({ timeout: 30000 }); const ms = Date.now() - t0; await settle(p);
      const cl = await checklist(p); const imp = cl?.items.find((i) => i.key === "import");
      must(`firm B @${w}: "Import your clients" shows, not done, with its reason and a link to Import`, imp && imp.done === "no" && imp.link === "/platform/import" && /Bring your clients and open matters/.test(imp.text), { ms, count: cl?.count, imp, n: cl?.items.length });
      const link = p.locator('[data-firm-ready-item="import"] a'); await link.scrollIntoViewIfNeeded();
      if (w === 1440) {
        await p.locator("body").click({ position: { x: 1, y: 1 } }).catch(() => {});
        let found = false; for (let i = 0; i < 60 && !found; i++) { await p.keyboard.press("Tab"); found = await p.evaluate(() => !!document.activeElement?.closest('[data-firm-ready-item="import"]')); }
        const ring = await p.evaluate(() => { const s = getComputedStyle(document.activeElement); return `${s.outlineStyle} ${s.boxShadow.slice(0, 60)}`; });
        await p.screenshot({ path: `${out}/pl12-home-B-focus-${w}-run${run}.png` });
        await p.keyboard.press("Enter"); await settle(p);
        const imp1 = { url: p.url().replace(BASE, ""), h1: (await p.locator("h1").first().textContent().catch(() => "")).trim(), fileInput: await p.locator('input[type="file"]').count(), body: (await p.locator("main").innerText().catch(() => "")).replace(/\s+/g, " ").slice(0, 220) };
        note("firm B by keyboard: Tab reaches the link, its focus, Enter opens", { found, ring, imp1, errs: p._errs });
        must("keyboard: Tab reaches \"Import your clients\" and Enter opens Import", found && /\/platform\/import/.test(imp1.url) && !!imp1.h1, null);
        await p.goBack(); await settle(p);
        note("Back from Import", { url: p.url().replace(BASE, ""), checklist: !!(await p.locator("[data-firm-ready]").count()) });
      } else {
        await link.click(); await settle(p);
        note(`firm B @${w}: a tap on the link`, { url: p.url().replace(BASE, ""), h1: (await p.locator("h1").first().textContent().catch(() => "")).trim() });
      }
      await ctx.close();
    }
    // 3. Firm A's Owner: done. 4. The Sample firm's Owner (an older firm). Each at four widths, with axe.
    for (const [who, tok] of [["firm A (one import finished)", tA], ["Sample firm (existed before PL-12)", tS], ["firm B (only a FAILED run)", tB]]) {
      for (const w of [1440, 1024, 390, 375]) {
        const { ctx, p } = await ctxFor(w, tok); await p.goto(BASE + "/home"); await settle(p);
        const cl = await checklist(p); const a = await axe(p); const sideways = await p.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
        await p.screenshot({ path: `${out}/pl12-home-${who.startsWith("firm A") ? "A" : who.startsWith("firm B") ? "B" : "S"}-${w}-run${run}.png`, fullPage: true });
        const imp = cl?.items.find((i) => i.key === "import");
        note(`${who} Home @${w}`, { count: cl?.count, import: imp, shown: !!cl, axe: a, sideways, sizes: w === 1440 ? await sizes(p) : undefined, errs: p._errs });
        if (a.length || sideways) bad++;
        if (who.startsWith("firm A") && w === 1440) must("firm A: \"Import your clients\" done, said in words", (imp && imp.done === "yes") || (!cl), { imp, shown: !!cl });
        await ctx.close();
      }
    }
  } catch (e) { bad++; note("walk error", e.message.slice(0, 300)); }
  await browser.close();
  note("NOT lines", bad); process.exit(bad ? 1 : 0);
})();
