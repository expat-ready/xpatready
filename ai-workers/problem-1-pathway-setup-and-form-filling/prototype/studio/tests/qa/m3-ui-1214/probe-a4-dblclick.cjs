// qa M3-UI round 5, ADOPT-04: a double click on Home's "Leads" link. Where does the person end up, with the Leads code
// held back 2.5 s and without? Run on main and on main before ADOPT-04 to see whose behaviour it is. Isolated copy only.
//   node probe-a4-dblclick.cjs <port> <db>   (Sample firms seeded, e.g. by check_adopt04_split_browser.ts or check_pf30s)
const STUDIO = require("path").resolve(__dirname, "../../..");
const { chromium } = require(STUDIO + "/node_modules/playwright");
const { execFileSync } = require("child_process");
const [port, DB] = process.argv.slice(2);
if (!port || port === "4400" || !/^xr_studio_(?!demo)\w+$/.test(DB || "")) { console.log("usage: <port, never 4400> <db>"); process.exit(2); }
const BASE = `http://localhost:${port}`;
(async () => {
  const email = execFileSync("psql", [`postgresql://xr_studio@127.0.0.1:54329/${DB}`, "-Atc", "select email from platform_staff where actor_id = 'user-R' limit 1"], { encoding: "utf8" }).trim();
  const tok = (await (await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: "sample-firm", email, secondStep: true }) })).json()).token;
  const browser = await chromium.launch(require(STUDIO + "/acceptance/lib/launch-options.cjs").chromiumOptions());
  let wrong = 0;
  for (const held of [false, true]) for (const how of ["click", "dblclick"]) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
    await ctx.addInitScript((t) => sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: t, expiresAt: Date.now() + 3600000 })), tok);
    const p = await ctx.newPage(); const urls = [];
    p.on("framenavigated", (f) => { if (f === p.mainFrame()) urls.push(new URL(f.url()).pathname); });
    await p.goto(BASE + "/home"); await p.waitForLoadState("networkidle"); await p.locator("h1").first().waitFor();
    let release = () => {}; if (held) { const gate = new Promise((r) => { release = r; }); await p.route(/assets\/leads-page-.*\.js$/, async (r) => { await gate; await r.continue(); }); }
    const link = p.locator("a[data-work-link]").filter({ hasText: /Leads/i }).first();
    const info = { text: (await link.innerText()).replace(/\s+/g, " ").trim(), href: await link.getAttribute("href") };
    const box = await link.boundingBox();
    if (how === "click") await link.click(); else await link.dblclick();
    await p.waitForTimeout(300);
    const under = await p.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y)?.closest("a, button"); return e ? `${e.tagName} ${e.textContent.trim().slice(0, 30)} ${e.getAttribute("href") || ""}` : null; }, [box.x + box.width / 2, box.y + box.height / 2]);
    setTimeout(() => release(), 2500);
    await p.waitForLoadState("networkidle"); await p.waitForTimeout(3000);
    console.log(`held=${held} ${how} | link ${JSON.stringify(info)} | under the pointer 300 ms later: ${under} | ends on ${new URL(p.url()).pathname} h1 "${(await p.locator("h1").first().textContent().catch(() => "")).trim()}" | in-app moves ${JSON.stringify(urls)}`);
    if (new URL(p.url()).pathname !== "/front-office/leads") wrong++;
    await ctx.close();
  }
  await browser.close();
  console.log(wrong ? `FAIL QA-1291: ${wrong} of 4 ended away from Leads` : "PASS QA-1291: every click and double click ends on Leads"); process.exit(wrong ? 1 : 0);
})();
