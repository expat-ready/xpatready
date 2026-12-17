// qa walk, PL-22c whole row (parts 1-4: #7245, #7326, #7369, #7443): PL-21's five screens, the Studio pages, the runtime
// case pages, front office, front door and the platform pages, at 375, 1024 and 1440 px. Same measures as
// walk_pl22c_part1.cjs: axe (WCAG 2.0/2.1/2.2 A and AA) serious, critical and colour-contrast counts, sideways scroll,
// every computed corner radius that is not a token (0, 4, 8, 12 px or a full round), console errors, a shot.
// After part 4 every page is swept, so an off-token radius fails on every page.
// Needs an isolated copy with the finished story (never :4400):
//   zsh studio/tools/isolated.sh qa_pl22c 4472 start AI_LIVE=off PLATFORM_IDENTITY=local && bash studio/tools/demo-golden.sh 4472 && node studio/tests/qa/walk_pl22c.cjs 4472 <out-dir> [light|dark]
// Sample values only; no model call, US$0. Exit 0 when no page fails; 1 otherwise.
// Known open rows (not PL-22c's Done when): QA-1350 (configuration preview at 375), QA-1351 (403 in the console on case screens).
"use strict";
const { mkdirSync, writeFileSync } = require("node:fs");
const { join } = require("node:path");
const { chromium } = require("playwright");
const { default: AxeBuilder } = require("@axe-core/playwright");
const { launchOptions } = require("../../acceptance/lib/launch-options.cjs");

const PORT = Number(process.argv[2]), OUT = process.argv[3], THEME = process.argv[4] || "light";
if (!PORT || !OUT) { console.log("usage: walk_pl22c.cjs <port> <out-dir> [light|dark]"); process.exit(2); }
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`;
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const WIDTHS = [375, 1024, 1440];
const api = async (path, actor = "user-A") => (await fetch(`${BASE}/api${path}`, { headers: { "x-actor": actor } })).json();

const RADII_JS = String.raw`(() => {
  var bad = {}, n = 0;
  document.querySelectorAll("body *").forEach(function (el) {
    var cs = getComputedStyle(el);
    ["borderTopLeftRadius", "borderTopRightRadius", "borderBottomLeftRadius", "borderBottomRightRadius"].forEach(function (k) {
      var v = cs[k]; if (!v || v === "0px") return;
      var px = parseFloat(v);
      if (v.indexOf("%") >= 0 || px === 4 || px === 8 || px === 12 || px >= 999) return;
      var r = el.getBoundingClientRect(); if (r.width === 0 || r.height === 0) return;
      n++; var key = v + " " + el.tagName.toLowerCase() + "." + String(el.className && el.className.baseVal !== undefined ? el.className.baseVal : el.className).split(/\s+/).filter(function (c) { return /rounded/.test(c); }).join(".");
      bad[key] = (bad[key] || 0) + 1;
    });
  });
  return { n: n, kinds: bad };
})()`;

(async () => {
  const status = await api("/demo/status");
  const family = status.story && status.story.cases && status.story.cases.family;
  if (!family) { console.log("FAIL  no finished story on this copy (run demo-golden.sh first)"); process.exit(3); }
  const browser = await chromium.launch(launchOptions({ headless: true }));

  // a combination and a job to open, found the way a person would: the first program link on /content, the first job on /ai
  const probe = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const pp = await probe.newPage();
  await pp.goto(`${BASE}/content`, { waitUntil: "networkidle" });
  await pp.waitForTimeout(1500);
  const fromApi = async () => { const d = await api("/structure"); const n = (d.nodes || []).find((x) => x.combination && x.combination.id); return n ? n.combination.id : null; };
  const combo = process.env.COMBO || await fromApi() || await pp.evaluate(() => { const a = [...document.querySelectorAll('a[href^="/c/"]')][0]; return a ? a.getAttribute("href").split("/")[2] : null; });
  let job = process.env.JOB || null;
  if (combo && !job) {
    await pp.goto(`${BASE}/ai`, { waitUntil: "networkidle" }); await pp.waitForTimeout(1200);
    job = await pp.evaluate(() => { const a = [...document.querySelectorAll('a[href*="/jobs/"]')][0]; return a ? a.getAttribute("href") : null; });
  }
  await probe.close();

  const PAGES = [
    { id: "S-A", name: "Immigration programs", path: "/", actor: "user-A", swept: true, pl21: true },
    { id: "S-B", name: "Program structure", path: "/structure", actor: "user-A", swept: true, pl21: true },
    { id: "S-C", name: "Cases", path: "/cases", actor: "user-O", swept: true, pl21: true },
    { id: "S-D", name: "The family case", path: `/cases/${family}`, actor: "user-O", swept: true, pl21: true },
    { id: "S-E", name: "Client questionnaire", path: `/cases/${family}/questionnaire`, actor: "user-O", swept: true, pl21: true },
    { id: "P-content", name: "Immigration programs (/content)", path: "/content", actor: "user-A", swept: true },
    { id: "P-ai", name: "AI work (/ai)", path: "/ai", actor: "user-A", swept: true },
    ...(combo ? [
      { id: "P-combination", name: "Combination, Overview", path: `/c/${combo}`, actor: "user-A", swept: true },
      { id: "P-forms", name: "Combination, Forms", path: `/c/${combo}/forms`, actor: "user-A", swept: true },
      { id: "P-questionnaires", name: "Combination, Smart questionnaire", path: `/c/${combo}/questionnaires`, actor: "user-A", swept: true },
      { id: "P-documents", name: "Combination, Documents", path: `/c/${combo}/documents`, actor: "user-A", swept: true },
      { id: "P-preview", name: "Combination, Preview by person", path: `/c/${combo}/preview`, actor: "user-A", swept: true },
      { id: "P-preview-studio", name: "Combination, Preview (studio view)", path: `/c/${combo}/preview?view=studio`, actor: "user-A", swept: true },
      { id: "P-review", name: "Combination, Review and release", path: `/c/${combo}/review`, actor: "user-A", swept: true },
    ] : []),
    ...(job ? [{ id: "P-job", name: "AI job", path: job, actor: "user-A", swept: true }] : []),
    // part 2: runtime/ (the case pages beyond S-D and S-E)
    { id: "R-inbox", name: "Inbox", path: "/inbox", actor: "user-O", swept: true },
    // part 3: front-office/ and front-door/
    { id: "F-leads", name: "Leads", path: "/front-office/leads", actor: "user-R", swept: true, signin: true },
    { id: "F-pipeline", name: "Pipeline", path: "/front-office/pipeline", actor: "user-R", swept: true, signin: true },
    { id: "F-bookings", name: "Bookings", path: "/front-office/bookings", actor: "user-R", swept: true, signin: true },
    { id: "F-webform", name: "Web form settings", path: "/front-office/settings/web-form", actor: "user-R", swept: true, signin: true },
    { id: "D-coverage", name: "Coverage (front door)", path: "/coverage", actor: "user-R", swept: true },
    // part 4: platform/
    { id: "L-signin", name: "Sign in", path: "/sign-in", actor: "", swept: true },
    { id: "L-pricing", name: "Pricing", path: "/pricing", actor: "", swept: true },
    { id: "L-activity", name: "Activity log", path: "/platform/activity-log", actor: "user-R", swept: true, signin: true },
    { id: "L-branding", name: "Branding", path: "/platform/branding", actor: "user-R", swept: true, signin: true },
    { id: "L-notifications", name: "Notifications", path: "/account/notifications", actor: "user-R", swept: true, signin: true },
    { id: "L-billing", name: "Plan and billing", path: "/settings/billing", actor: "user-R", swept: true, signin: true },
    { id: "L-tasks", name: "Tasks", path: "/tasks", actor: "user-R", swept: true, signin: true },
    { id: "L-export", name: "Firm export", path: "/platform/your-data/export", actor: "user-R", swept: true, signin: true },
  ];

  // platform and front-office pages need a staff session: the local sign-in (copy started with PLATFORM_IDENTITY=local)
  const tokens = {};
  const tokenFor = async (actorId) => {
    if (tokens[actorId] !== undefined) return tokens[actorId];
    const r = await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: "sample-firm", actorId, secondStep: true }) });
    const j = await r.json().catch(() => ({}));
    if (!j.token) console.log(`NOTE  local sign-in refused for ${actorId} (${r.status}); start the copy with PLATFORM_IDENTITY=local`);
    return (tokens[actorId] = j.token || null);
  };
  const out = {}; let bad = 0;
  for (const w of WIDTHS) {
    mkdirSync(join(OUT, String(w)), { recursive: true });
    for (const p of PAGES) {
      const ctx = await browser.newContext({ viewport: { width: w, height: 900 }, colorScheme: THEME });
      await ctx.addInitScript(([a, t]) => { try { if (a) localStorage.setItem("xr-actor", a); if (t === "dark") localStorage.setItem("xr-theme", "dark"); } catch { /* */ } }, [p.actor, THEME]);
      if (p.signin) { const t = await tokenFor(p.actor); if (t) await ctx.addInitScript((tk) => { sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: tk, expiresAt: Date.now() + 3_600_000 })); }, t); }
      const page = await ctx.newPage();
      const errors = [];
      page.on("pageerror", (e) => errors.push(String(e.message).slice(0, 160)));
      page.on("console", (m) => { if (m.type() === "error") errors.push(m.text().slice(0, 160)); });
      await page.goto(BASE + p.path, { waitUntil: "networkidle" }).catch((e) => errors.push("goto: " + e.message.slice(0, 120)));
      await page.waitForTimeout(1500);
      const title = await page.evaluate(() => (document.querySelector("h1") || {}).innerText || document.title).catch(() => "");
      const dark = await page.evaluate(() => document.documentElement.classList.contains("dark") || document.documentElement.dataset.theme === "dark");
      const r = await new AxeBuilder({ page }).withTags(TAGS).analyze();
      const sev = (i) => r.violations.filter((v) => v.impact === i);
      const contrast = r.violations.filter((v) => v.id === "color-contrast").reduce((n, v) => n + v.nodes.length, 0);
      const dims = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
      const radii = await page.evaluate(RADII_JS);
      const row = {
        path: p.path.replace(family, "<family>").replace(combo || "\u0000", "<combination>"), actor: p.actor, title: String(title).replace(/\s+/g, " ").slice(0, 80), dark,
        serious: sev("serious").length, critical: sev("critical").length, contrast,
        rules: r.violations.map((v) => `${v.impact} ${v.id} (${v.nodes.length}): ${v.nodes.slice(0, 2).map((n) => n.target.join(" ")).join(" , ")}`),
        sideways: dims.sw > dims.cw + 1, scrollWidth: dims.sw, clientWidth: dims.cw,
        offTokenRadii: radii.n, offTokenKinds: radii.kinds, pageErrors: [...new Set(errors)],
      };
      const fail = row.serious + row.critical + row.contrast > 0 || row.sideways || (p.swept && row.offTokenRadii > 0) || row.pageErrors.length > 0;
      if (fail) bad++;
      out[`${p.id}@${w}`] = row;
      const h = Math.min(await page.evaluate(() => document.documentElement.scrollHeight), 2700);
      await page.screenshot({ path: join(OUT, String(w), `${p.id}.jpg`), type: "jpeg", quality: 60, fullPage: true, clip: { x: 0, y: 0, width: w, height: h } }).catch(async () => { await page.screenshot({ path: join(OUT, String(w), `${p.id}.jpg`), type: "jpeg", quality: 60 }); });
      console.log(`${fail ? "FAIL" : "PASS"}  ${p.id}@${w} ${p.name} [${row.title}] serious ${row.serious} critical ${row.critical} contrast ${row.contrast} sideways ${row.sideways ? `YES ${dims.sw}>${dims.cw}` : "no"} off-token radii ${row.offTokenRadii}${row.pageErrors.length ? ` console errors ${row.pageErrors.length}` : ""}`);
      await ctx.close();
    }
  }
  await browser.close();
  writeFileSync(join(OUT, `axe-${THEME}.json`), JSON.stringify(out, null, 1));
  console.log(`\n${Object.keys(out).length - bad} passed, ${bad} failed (${PAGES.length} pages x ${WIDTHS.length} widths, ${THEME})`);
  process.exit(bad ? 1 : 0);
})().catch((e) => { console.log("ERROR " + (e && e.stack || e)); process.exit(3); });
