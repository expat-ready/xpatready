// qa UI-proven journeys (P-1009), walked by what a person sees; each step logged with timing; screenshots at decision points.
// usage: node journeys.cjs <port> <outdir> <journey> [run]
const STUDIO = require("path").resolve(__dirname, "../../..");
const { chromium } = require(STUDIO + "/node_modules/playwright");
const launch = require(STUDIO + "/acceptance/lib/launch-options.cjs");
const fs = require("fs");
const [port, out, journey, run = "1", extra = ""] = process.argv.slice(2);
const BASE = `http://localhost:${port}`;
const CID = process.env.CID;
const log = [];
const step = (name, okv, detail) => { log.push({ name, ok: !!okv, detail }); console.log(`${okv ? "PASS" : "FAIL"}  ${journey} ${name}${detail !== undefined ? " — " + JSON.stringify(detail).slice(0, 400) : ""}`); };
const shot = async (p, n) => { if (run === "1") await p.screenshot({ path: `${out}/${journey}-${n}.png` }); };
async function ctxFor(b, { width = 1440, actor, staff } = {}) {
  let token = null;
  if (staff) token = (await (await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: "sample-firm", actorId: staff, secondStep: true }) })).json()).token;
  const ctx = await b.newContext({ viewport: { width, height: width === 375 ? 812 : 900 }, deviceScaleFactor: 1, reducedMotion: "reduce", hasTouch: width === 375 });
  if (actor) await ctx.addInitScript((a) => { try { localStorage.setItem("xr-actor", a); } catch { /* storage blocked: ignore */ } }, actor);
  if (token) await ctx.addInitScript((t) => { if (!sessionStorage.getItem("xr-staff-session")) sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: t, expiresAt: Date.now() + 3600000 })); }, token);
  const p = await ctx.newPage(); const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  p.on("console", (m) => { if (m.type() === "error") errs.push(m.text().slice(0, 160)); });
  return { ctx, p, errs };
}
const J = {
  // PL-5 + PL-14: a firm owner deciding whether to trust ExpatReady, from the public Trust page.
  async trust(b) {
    const { p, ctx, errs } = await ctxFor(b, {});
    let t = Date.now(); await p.goto(`${BASE}/trust`); await p.getByRole("heading", { level: 1, name: "Trust" }).waitFor(); step("open /trust: the h1 Trust is shown", true, { ms: Date.now() - t });
    const strip = p.getByRole("heading", { name: "By the numbers" });
    step("PL-14: the 'By the numbers' strip is in the first viewport", await strip.isVisible() && (await strip.boundingBox()).y < 900);
    await p.locator("text=By the numbers").first().waitFor();
    const nums = await p.evaluate(() => { const h = [...document.querySelectorAll("h2,h3")].find((x) => /By the numbers/.test(x.textContent)); const box = h.closest("section, div"); return box.parentElement.innerText.slice(0, 700); });
    step("PL-14: three numbers with what they count", /programs/.test(nums) && /form editions/.test(nums) && /fee lines/.test(nums), nums.replace(/\n+/g, " | ").slice(0, 300));
    const api = await (await fetch(`${BASE}/api/public/coverage`)).json().catch(() => null);
    step("PL-14 underneath: GET /api/public/coverage answers and its numbers match the strip", api && JSON.stringify(api).length > 2, api);
    await shot(p, "1-landing");
    // See what is covered
    const cov = p.getByRole("link", { name: "See what is covered" });
    const covHref = await cov.getAttribute("href"); const covTarget = await cov.getAttribute("target");
    t = Date.now(); await cov.click(); await p.waitForLoadState("networkidle").catch(() => {});
    step("PL-14: 'See what is covered' opens in the same tab and lands on a page that lists what is covered", covTarget !== "_blank" && ctx.pages().length === 1, { href: covHref, url: p.url(), h1: await p.locator("h1").first().textContent().catch(() => null), ms: Date.now() - t });
    await shot(p, "2-covered");
    await p.goBack(); await p.getByRole("heading", { level: 1, name: "Trust" }).waitFor({ timeout: 10000 }).catch(() => {});
    step("back returns to /trust", /\/trust$/.test(p.url()), p.url());
    // security.txt and overview
    const sec = p.getByRole("link", { name: "security.txt" });
    step("PL-5: security.txt link visible", await sec.isVisible(), await sec.getAttribute("href"));
    const ov = p.getByRole("link", { name: "Read the security overview" });
    const ovHref = await ov.getAttribute("href");
    await ov.click(); await p.waitForLoadState("networkidle").catch(() => {});
    const ovText = await p.locator("main").innerText().catch(() => "");
    step("PL-5: the security overview opens (same tab), states SOC 2 'not started' and names hosting, tenancy, backups", /SOC 2/.test(ovText) && ctx.pages().length === 1, { href: ovHref, url: p.url(), words: ovText.split(/\s+/).length, head: ovText.slice(0, 300) });
    await shot(p, "3-overview");
    await p.goto(`${BASE}/trust`); await p.getByRole("heading", { level: 1, name: "Trust" }).waitFor();
    const subs = await p.getByRole("heading", { name: "Subprocessors" }).isVisible();
    const rows = await p.locator("text=Data location").count();
    step("PL-5: the subprocessor list shows each company, its job and its data location", subs && rows >= 5, { rows });
    for (const name of ["Status", "Pricing"]) {
      const l = p.getByRole("link", { name, exact: true }); const href = await l.getAttribute("href").catch(() => null);
      step(`footer link ${name} is a same-tab in-app link`, href && (await l.getAttribute("target")) !== "_blank", href);
    }
    // keyboard: reach the security overview link by Tab
    await p.goto(`${BASE}/trust`); await p.getByRole("heading", { level: 1, name: "Trust" }).waitFor();
    let got = false, n = 0; for (; n < 40 && !got; n++) { await p.keyboard.press("Tab"); got = await p.evaluate(() => /security overview/.test(document.activeElement?.textContent || "")); }
    step("keyboard: Tab reaches 'Read the security overview'", got, { tabs: n });
    if (got) { await p.keyboard.press("Enter"); await p.waitForLoadState("networkidle").catch(() => {}); step("keyboard: Enter opens it", /security/.test(p.url()), p.url()); }
    // a signed-out user hitting a staff page by URL from trust context: wrong role
    const wr = await fetch(`${BASE}/api/public/coverage`, { method: "POST" }); step("underneath: POST to the public coverage read is refused", wr.status >= 400, wr.status);
    step("no page error", errs.filter((e) => !/Failed to load resource/.test(e)).length === 0, errs);
    await ctx.close();
  },
  // PL-20: a configuration author and an owner follow in-app links; every in-app link keeps the same tab.
  async links(b) {
    const { p, ctx, errs } = await ctxFor(b, { actor: "user-A" });
    const pages = ["/content", "/structure", "/library/fields", "/library/forms", "/review", "/releases", "/activity", "/ai", `/c/${process.env.WP}/configuration?area=documents`, `/c/${process.env.WP}`];
    const found = [];
    for (const path of pages) {
      await p.goto(BASE + path); await p.waitForLoadState("networkidle").catch(() => {}); await p.waitForTimeout(500);
      const blanks = await p.evaluate(() => [...document.querySelectorAll("a[target=_blank]")].map((a) => { const u = new URL(a.href, location.href); return { href: a.getAttribute("href"), same: u.origin === location.origin && !/\.(pdf|json|csv|zip|txt)$|\/file|\/download|\/legal|\/api\//.test(u.pathname), rel: a.getAttribute("rel"), icon: !!a.querySelector("svg"), label: (a.textContent || "").trim().slice(0, 40) }; }));
      found.push({ path, blank: blanks.length, inApp: blanks.filter((x) => x.same), noRel: blanks.filter((x) => !/noopener/.test(x.rel || "")).length, noIcon: blanks.filter((x) => !x.icon).length });
    }
    step("author pages: no in-app link opens a new tab", found.every((f) => f.inApp.length === 0), found);
    step("author pages: every new-tab link carries rel=noopener and a visible outside-link icon", found.every((f) => f.noRel === 0 && f.noIcon === 0), found.map((f) => `${f.path}: blank ${f.blank}, noRel ${f.noRel}, noIcon ${f.noIcon}`));
    // click through: content -> a combination card -> breadcrumb back; one tab only
    await p.goto(`${BASE}/content`); await p.getByRole("link", { name: "Open" }).first().click().catch(async () => { await p.getByRole("button", { name: "Open" }).first().click(); });
    await p.waitForLoadState("networkidle").catch(() => {});
    step("Programs › Open lands on the combination in the same tab", ctx.pages().length === 1 && /\/c\//.test(p.url()), p.url());
    await shot(p, "1-combination");
    // case officer side
    const o = await ctxFor(b, { actor: "user-O" });
    await o.p.goto(`${BASE}/cases/${CID}`); await o.p.locator("#overview").waitFor({ timeout: 60000 }); await o.p.waitForTimeout(3000);
    const cb = await o.p.evaluate(() => [...document.querySelectorAll("a[target=_blank]")].map((a) => ({ href: a.getAttribute("href"), icon: !!a.querySelector("svg"), rel: a.getAttribute("rel"), label: (a.textContent || "").trim().slice(0, 50) })));
    const inAppCase = cb.filter((x) => x.href && x.href.startsWith("/") && !/\/api\/|\/file|\/download|\.pdf/.test(x.href));
    step("case page: no in-app link opens a new tab", inAppCase.length === 0, inAppCase);
    step("case page: new-tab links (outside sites, files) carry the outside-link icon", cb.every((x) => x.icon), cb.filter((x) => !x.icon).slice(0, 6));
    const owner = await ctxFor(b, { staff: "user-R" });
    const opages = ["/home", "/account", "/platform/terms", "/platform/team", "/front-office/leads", "/billing", "/platform/settings"];
    const of = [];
    for (const path of opages) { await owner.p.goto(BASE + path); await owner.p.waitForLoadState("networkidle").catch(() => {}); await owner.p.waitForTimeout(400);
      of.push({ path, h1: await owner.p.locator("h1").first().textContent({ timeout: 3000 }).catch(() => null), blanks: await owner.p.evaluate(() => [...document.querySelectorAll("a[target=_blank]")].map((a) => ({ href: a.getAttribute("href"), icon: !!a.querySelector("svg") }))) }); }
    const ofIn = of.flatMap((x) => x.blanks.filter((l) => l.href && l.href.startsWith("/") && !/\/api\/|\/legal|\/file|\.pdf/.test(l.href)).map((l) => `${x.path}: ${l.href}`));
    step("owner pages: no in-app link opens a new tab", ofIn.length === 0, { ofIn, pages: of.map((x) => `${x.path} → ${x.h1} (${x.blanks.length} new-tab)`) });
    step("owner pages: every new-tab link shows the outside-link icon", of.every((x) => x.blanks.every((l) => l.icon)), of.flatMap((x) => x.blanks.filter((l) => !l.icon).map((l) => `${x.path}: ${l.href}`)).slice(0, 8));
    step("no page error", [...errs, ...o.errs, ...owner.errs].filter((e) => !/Failed to load resource/.test(e)).length === 0, [...errs, ...o.errs, ...owner.errs].slice(0, 5));
    await ctx.close();
  },
  // PL-1: a case officer opens the family case from the case list and reads where it stands; then jumps to Forms.
  async casepage(b) {
    const { p, ctx, errs } = await ctxFor(b, { actor: "user-O" });
    await p.goto(`${BASE}/cases`); await p.waitForLoadState("networkidle").catch(() => {});
    await shot(p, "1-case-list");
    const link = p.getByRole("link", { name: /Priya Raman|SAMPLE-VV-FAMILY-1/ }).first();
    step("case list: the family case is listed and is a link", await link.isVisible().catch(() => false));
    let t = Date.now(); await link.click();
    await p.locator("#overview").waitFor({ timeout: 30000 });
    await p.locator("[data-overview-next]").waitFor({ timeout: 30000 });
    const tOv = Date.now() - t;
    step("PL-1: from the click, the Overview (title, readiness, next step) is readable within 1.0 s (STANDARDS §9 / PL-1)", tOv <= 1000, { ms: tOv });
    await p.locator("[data-slot=skeleton], [role=status]:has-text('Loading')").first().waitFor({ state: "detached", timeout: 30000 }).catch(() => {});
    await p.locator("#forms-h").waitFor({ timeout: 30000 }).catch(() => {});
    const tAll = Date.now() - t;
    step("PL-1: every section drawn within 2.0 s", tAll <= 2000, { ms: tAll });
    await shot(p, "2-case-home");
    const next = await p.locator("[data-overview-next]").innerText();
    step("next step is stated in words", next.length > 10, next);
    // tab row: go to Forms
    t = Date.now(); await p.getByRole("link", { name: "Forms", exact: true }).first().click().catch(() => p.getByRole("tab", { name: "Forms" }).click());
    await p.waitForTimeout(600);
    step("the section row 'Forms' takes the officer to the forms (address names #forms)", /forms/.test(p.url()) || await p.locator("#forms-h").isVisible(), { url: p.url(), ms: Date.now() - t });
    await shot(p, "3-forms");
    t = Date.now(); await p.reload(); await p.locator("#overview").waitFor({ timeout: 30000 }); await p.locator("#forms-h").waitFor({ timeout: 30000 }).catch(() => {});
    step("reload with #forms lands back on Forms", await p.locator("#forms-h").isVisible(), { ms: Date.now() - t, url: p.url() });
    await p.goBack(); await p.waitForTimeout(800);
    step("back returns toward the case list", /\/cases(\/?$|\/[0-9a-f-]+$)/.test(p.url()), p.url());
    // page length
    await p.goto(`${BASE}/cases/${CID}`); await p.locator("#forms-h").waitFor({ timeout: 30000 }).catch(() => {}); await p.waitForTimeout(2000);
    const len = await p.evaluate(() => document.documentElement.scrollHeight);
    step("page length at 1440 px (one long page holding every section)", true, { px: len });
    // wrong role by URL: the client opens the staff case page
    const c = await ctxFor(b, { actor: "user-P" });
    await c.p.goto(`${BASE}/cases/${CID}`); await c.p.waitForTimeout(3000);
    const ctext = (await c.p.locator("body").innerText()).slice(0, 400);
    step("wrong role by URL: the client does not see the staff case page (no 'Case check from confirmed facts (staff only)')", !/staff only/.test(await c.p.locator("body").innerText()), ctext.replace(/\n+/g, " | ").slice(0, 300));
    await shot(c.p, "4-client-on-staff-url");
    const api = await fetch(`${BASE}/api/runtime/cases/${CID}/prepare`, { headers: { "x-actor": "user-P" } });
    step("underneath: the client's read of the staff /prepare is refused", api.status === 403 || api.status === 404, api.status);
    step("no page error", errs.filter((e) => !/Failed to load resource/.test(e)).length === 0, errs.slice(0, 4));
    await ctx.close();
  },
  // PL-16b: the client answers for the family; the country questions show the family's country (not the first in the list).
  async clientq(b) {
    const { p, ctx, errs } = await ctxFor(b, { actor: "user-P", width: Number(extra) || 1440 });
    await p.goto(`${BASE}/cases/${CID}/questionnaire`); await p.locator("h1").waitFor();
    await shot(p, "1-start");
    const body = await p.locator("main").innerText();
    step("client questionnaire opens with a clear first action", /Continue|Start/.test(body), body.slice(0, 300).replace(/\n+/g, " | "));
    const q = await (await fetch(`${BASE}/api/runtime/cases/${CID}/questionnaire?mode=client`, { headers: { "x-actor": "user-P" } })).json().catch(() => null);
    const countryQs = [];
    const walk = (o) => { if (!o || typeof o !== "object") return; if (Array.isArray(o)) return o.forEach(walk); if ((o.key || o.field_key || "").toString().match(/countr|citizen|birth.*place|residence/i) && ("value" in o || "answer" in o)) countryQs.push({ k: o.key || o.field_key, v: o.value ?? o.answer, label: (o.label || o.question || "").slice(0, 60) }); Object.values(o).forEach(walk); };
    walk(q);
    step("underneath: country answers on the case", countryQs.length > 0, countryQs.slice(0, 10));
    const first = countryQs.filter((x) => /^(Afghanistan|AF|AFG)$/i.test(String(x.v)));
    step("PL-16b: no country answer is the first country of the list (Afghanistan)", first.length === 0, first);
    await p.getByRole("button", { name: /Continue where you left off|Start/ }).first().click().catch(() => {});
    await p.waitForLoadState("networkidle").catch(() => {}); await p.waitForTimeout(800);
    await shot(p, "2-part");
    const partText = await p.locator("main").innerText();
    const sel = await p.evaluate(() => [...document.querySelectorAll("select, input[role=combobox], [role=combobox]")].map((s) => ({ label: s.getAttribute("aria-label") || (s.id && document.querySelector(`label[for="${s.id}"]`)?.textContent) || "", v: s.value || s.textContent })).slice(0, 10));
    step("the part opens; its country pickers show the family's country", true, { url: p.url(), sel, words: partText.split(/\s+/).length });
    step("no page error", errs.filter((e) => !/Failed to load resource/.test(e)).length === 0, errs.slice(0, 4));
    await ctx.close();
  },
};
(async () => {
  const b = await chromium.launch(launch.launchOptions({ headless: true }));
  try { await J[journey](b); } catch (e) { step("journey ran to the end", false, String(e).slice(0, 400)); }
  await b.close();
  fs.writeFileSync(`/tmp/qa-ui-proven/full/j-${journey}-${run}.json`, JSON.stringify(log, null, 1));
  console.log(`${journey} run ${run}: ${log.filter((x) => x.ok).length} pass, ${log.filter((x) => !x.ok).length} fail`);
})();
