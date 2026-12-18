// QA-1313 (film path, first look at the Configurator; EXPERIENCE §5): combination cards show their whole path (wrapped,
// never cut), a combination page's place line starts with its Pathway type ("Retail"), and a Visitor visa reads in plain
// words (no "no page offers this yet", no "from the sample inputs; its setup has changed since they were loaded").
// Walked in a real browser at 1440 and 390 px as the configuration author; axe (WCAG 2.2 AA) on both pages. US$0.
//   zsh studio/tools/isolated.sh screens_c1313 4461 start && node studio/tests/check_qa1313_configurator_first_look_browser.cjs 4461 xr_studio_screens_c1313
const path = require("node:path"); const fs = require("node:fs"); const { execFileSync } = require("node:child_process");
const { chromium } = require("../node_modules/playwright");
const AxeBuilder = require("../node_modules/@axe-core/playwright").default;
const PORT = Number(process.argv[2] ?? 4461), DB = process.argv[3] ?? "xr_studio_screens_c1313";
const BASE = `http://localhost:${PORT}`;
const ROOT = path.resolve(__dirname, "..", "..", "..");
const SHOTS = path.join(ROOT, "product", "screens", "QA-1313", "screenshots"); fs.mkdirSync(SHOTS, { recursive: true });
const sql = (q) => execFileSync("/opt/homebrew/opt/postgresql@18/bin/psql", [`postgresql://xr_studio@127.0.0.1:54329/${DB}`, "-Atc", q], { encoding: "utf8" }).trim();
let fail = 0, pass = 0;
const step = (name, ok, detail) => { if (ok) pass++; else fail++; console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail !== undefined ? ` — ${typeof detail === "string" ? detail.slice(0, 240) : JSON.stringify(detail).slice(0, 240)}` : ""}`); };

(async () => {
  const b = await chromium.launch(require("../acceptance/lib/launch-options.cjs").chromiumOptions({ headless: true }));
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "light", reducedMotion: "reduce" });
  const p = await ctx.newPage(); const errs = [];
  p.on("pageerror", (e) => errs.push(e.message)); p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource|status of 4\d\d/.test(m.text())) errs.push(m.text()); });
  const api = async (pth, init = {}) => { const r = await p.request.fetch(`${BASE}/api${pth}`, { method: init.method ?? "GET", headers: { "x-actor": "user-A", "content-type": "application/json" }, data: init.data }); return { status: r.status(), body: await r.json().catch(() => null) }; };
  await p.goto(BASE); await p.evaluate(() => { try { localStorage.setItem("xr-actor", "user-A"); localStorage.removeItem("xr-programs-view"); } catch { /* ignore */ } });
  if (!(await api("/demo/status")).body?.loaded) step("setup: the sample loads", (await api("/demo/load", { method: "POST" })).status === 201);
  const axe = async (name) => { const r = await new AxeBuilder({ page: p }).include("main").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze(); step(`axe: ${name} has no WCAG A/AA violation`, r.violations.length === 0, r.violations.map((v) => `${v.id}: ${v.nodes[0]?.target?.join(" ")}`).join(" | ")); };
  const vv = sql("select id from combination where combination_key='vv.single'");
  const sv = sql("select id from combination where combination_key='sv.super_visa'");

  // ---------------------------------------------------------------- the words (set up once, read at both widths)
  const before = (await api(`/combinations/${vv}`)).body.combination.basis_note;
  const r = await api(`/combinations/${vv}/lines`, { method: "POST", data: { kind: "FORM", formKey: "IMM 1295" } });
  step("setup: a person changes Visitor visa (adds a form line)", r.status < 300 && /not set up yet/.test(before ?? ""), r.body?.detail ?? before);

  for (const width of [1440, 390]) {
    await p.setViewportSize({ width, height: width > 600 ? 900 : 844 });
    // ------------------------------------------------------------ cards: the whole path, wrapped, never cut
    await p.goto(`${BASE}/content`); await p.locator("article[data-node] [data-trail]").first().waitFor({ timeout: 15000 });
    const trails = await p.locator("article[data-node]").evaluateAll((els) => els.map((a) => { const t = a.querySelector("[data-trail]"); const cs = getComputedStyle(t);
      return { label: a.getAttribute("aria-label"), text: t.textContent, ellipsis: cs.textOverflow === "ellipsis", nowrap: cs.whiteSpace === "nowrap", cut: t.scrollWidth > t.clientWidth + 1 || t.getBoundingClientRect().right > a.getBoundingClientRect().right + 0.5, lines: Math.round(t.getBoundingClientRect().height / parseFloat(cs.lineHeight)) }; }));
    const vvCard = trails.find((t) => /Visitor visa/.test(t.text) && /Visitors/.test(t.text));
    step(`${width} px: every card's path is shown whole (no ellipsis, no one-line cut, nothing past the card's edge)`, trails.length > 0 && trails.every((t) => !t.ellipsis && !t.nowrap && !t.cut && t.label.startsWith(t.text)), trails.filter((t) => t.ellipsis || t.nowrap || t.cut || !t.label.startsWith(t.text)).slice(0, 3));
    step(`${width} px: the Visitor visa card reads its whole path, from Retail`, !!vvCard && /^Retail › Temporary residence › Visitors › Visitor visa/.test(vvCard.text), vvCard);
    if (width === 390) step("390 px fail check: a long path wraps to more than one line rather than being cut", trails.some((t) => t.lines >= 2), trails.map((t) => t.lines).slice(0, 8));
    step(`${width} px: the page never scrolls sideways`, await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
    await p.screenshot({ path: path.join(SHOTS, `cards-${width}.png`), fullPage: false });
    if (width === 1440) await axe("Content (cards)");

    // ------------------------------------------------------------ the place line keeps the Pathway type
    await p.goto(`${BASE}/c/${vv}/overview`); await p.locator("[data-setup-strip]").waitFor({ timeout: 15000 });
    const place = p.getByRole("navigation", { name: "Path" });
    const crumbs = await place.locator("a, span[data-place], span[aria-current]").evaluateAll((xs) => xs.map((x) => ({ text: x.textContent.trim(), href: x.getAttribute("href"), place: x.getAttribute("data-place") })));
    const words = crumbs.map((c) => c.text);
    step(`${width} px: the place line reads Content › Retail › Temporary residence › Visitors above the title Visitor visa`, words.slice(0, 4).join(" › ") === "Content › Retail › Temporary residence › Visitors" && !words.includes("Visitor visa") && (await p.locator("main h1").first().innerText()).split("\n")[0].trim() === "Visitor visa", words);   // UI-1b (review I3): the last level is the title
    const type = crumbs.find((c) => c.place === "Pathway type"), pathway = crumbs.find((c) => c.place === "Pathway");
    step(`${width} px: Retail opens every Retail combination; the Pathway opens only its own (two different lists)`, /\/content\?f=all&sel=/.test(type?.href ?? "") && /\/content\?p=[^&]+&sel=/.test(pathway?.href ?? ""), { type, pathway });

    // The Pathway type's level colour is --color-lv0 (the token file: a grey in light, a blue-grey in dark), as on the level marks.
    const tint = await place.evaluate((n) => { const t = n.querySelector('[data-place="Pathway type"]'), probe = document.createElement("span"); probe.style.color = "var(--color-lv0)"; n.appendChild(probe); const want = getComputedStyle(probe).color; probe.remove(); return { type: t && getComputedStyle(t).color, want, lv0: !!t?.classList.contains("text-lv0") }; });
    step(`${width} px: Retail carries the Pathway type's level colour (--color-lv0), as the other crumbs carry theirs (review N1)`, tint.lv0 && !!tint.type && tint.type === tint.want, tint);

    // ------------------------------------------------------------ plain words on Visitor visa (and the pages step)
    const main = await p.locator("main").textContent();
    step(`${width} px: Visitor visa says it is a Sample changed since loading, in plain words`, /Sample combination, changed since the sample was loaded\./.test(main) && !/from the sample inputs|since they were loaded/.test(main), main.match(/Sample[^.]*\./)?.[0]);
    await p.screenshot({ path: path.join(SHOTS, `visitor-visa-${width}.png`), fullPage: false });
    if (width === 1440) await axe("Visitor visa overview");
    await p.goto(`${BASE}/c/${sv}/overview`); await p.locator("[data-setup-strip]").waitFor({ timeout: 15000 });
    const pages = await p.locator('[data-step-row="pages"] [data-no-control]').allTextContents();
    step(`${width} px: a step no screen offers yet says so plainly ("… (available in a later update)"), never "no page offers this yet"`, pages.length > 0 && pages.every((t) => /\(available in a later update\)$/.test(t)) && !/no page offers/.test(await p.locator("main").textContent()), pages);
  }
  step("no page error or console error on the walk", errs.length === 0, errs.slice(0, 3));
  await b.close();
  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
