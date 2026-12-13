// MINOR-BATCH-S4 (screens): QA-424 and QA-425 walked in a real browser, as the Configuration author, on the configured
// checkpoint. Immigration programs › Visitor visa › Documents, the list on the principal applicant:
//   QA-425: "Add a document" offers each library document type with how many combinations use it ("· used in N
//     combinations" or "· not used yet"), so near-twins such as "Marriage certificate copy" can be told apart;
//   QA-424: saving a marriage certificate line for the spouse or partner shows a toast naming the line and the person,
//     and the list moves to the spouse or partner, where the new line is in sight.
// Fails on main 9f1516ae9 (before MINOR-BATCH-S4): the options are bare names, the toast reads "Document requirement
// added to the draft" and the list stays on the principal applicant. US$0, never :4400.
//   zsh tools/isolated.sh screens_s4 4440 start && node tests/check_qa424_425_documents_browser.cjs 4440 xr_studio_screens_s4 [shots dir]
const path = require("path"); const { execFileSync } = require("child_process");
const { chromium } = require("../node_modules/playwright");
const port = process.argv[2], DB = process.argv[3], SHOTS = process.argv[4];
if (!port || port === "4400" || !/^xr_studio_(?!demo)/.test(DB ?? "")) { console.log("usage: <port of an isolated copy, never 4400> <its database> [shots]"); process.exit(2); }
const base = `http://localhost:${port}`;
const sql = (q) => execFileSync("psql", [`postgresql://xr_studio@127.0.0.1:54329/${DB}`, "-Atc", q], { encoding: "utf8" }).trim();
const call = async (method, p, actor, body) => { const r = await fetch(base + "/api" + p, { method, headers: { "x-actor": actor, "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined }); let b = null; try { b = await r.json(); } catch { /* empty */ } return { status: r.status, body: b }; };
let failed = 0, passed = 0; const ok = (name, pass, detail) => { if (pass) passed++; else failed++; console.log(`${pass ? "PASS" : "FAIL"} ${name}${!pass && detail !== undefined ? `: ${JSON.stringify(detail).slice(0, 500)}` : ""}`); };

(async () => {
  if (sql("select count(*) from config_release r join combination c on c.id=r.combination_id where c.combination_key='vv.single'") === "0") {
    const l = await call("POST", "/demo/load", "user-A", { sample: "configured" }); if (l.status >= 300) { console.log("STOP the configured checkpoint did not load", l.status); process.exit(2); }
  }
  const VV = sql("select id from combination where combination_key='vv.single'");
  const b = await chromium.launch(require("../acceptance/lib/launch-options.cjs").chromiumOptions({ headless: true }));
  const ctx = await b.newContext({ viewport: { width: 1440, height: 1000 }, reducedMotion: "reduce" });
  await ctx.addInitScript(() => { try { localStorage.setItem("xr-actor", "user-A"); } catch { /* ignore */ } });
  const p = await ctx.newPage(); const errs = []; p.on("pageerror", (e) => errs.push(e.message));
  const shot = (n) => SHOTS ? p.screenshot({ path: path.join(SHOTS, `s4-${n}-1440.png`) }) : null;
  try {
    await p.goto(`${base}/c/${VV}/documents`);
    const chips = p.locator("[data-doc-role-chip]");
    await chips.first().waitFor({ timeout: 60000 });
    const roles = await chips.evaluateAll((bs) => bs.map((x) => ({ role: x.getAttribute("data-doc-role-chip"), text: x.textContent, on: x.getAttribute("aria-pressed") === "true" })));
    const spouseRole = roles.find((r) => /spouse/i.test(r.text ?? ""))?.role;
    ok("setup: the list opens on the principal applicant, and a spouse or partner chip is there", /principal/i.test(roles.find((r) => r.on)?.text ?? "") && !!spouseRole, roles);

    await p.locator("[data-add-document]").click();
    const d = p.getByRole("dialog"); const type = d.getByLabel("Document type", { exact: true });
    await type.locator("option").nth(2).waitFor({ state: "attached", timeout: 20000 });
    const opts = await type.locator("option").evaluateAll((os) => os.map((o) => ({ v: o.value, t: o.textContent ?? "" })));
    const named = opts.filter((o) => o.v);
    ok("QA-425: every library type offered says how many combinations use it", named.length > 0 && named.every((o) => / · (used in \d+ combinations?|not used yet)$/.test(o.t)), named.slice(0, 4));
    const alt = await d.getByLabel("Add an alternative").locator("option").evaluateAll((os) => os.filter((o) => o.value).map((o) => o.textContent ?? ""));
    ok("QA-425: the alternatives choice says it too", alt.length > 0 && alt.every((t) => / · (used in \d+ combinations?|not used yet)$/.test(t)), alt.slice(0, 3));
    const pick = named.find((o) => /^Marriage certificate copy · /.test(o.t)) ?? named.find((o) => /marriage/i.test(o.t)) ?? named.at(-1);
    await type.selectOption(pick.v);
    const who = await d.getByLabel("Whose document", { exact: true }).locator("option").evaluateAll((os) => os.map((o) => ({ v: o.value, t: o.textContent })));
    await d.getByLabel("Whose document", { exact: true }).selectOption(who.find((o) => /spouse/i.test(o.t)).v);
    await shot("01-add-document");
    await d.getByRole("button", { name: "Save to draft" }).click();
    await d.waitFor({ state: "detached", timeout: 20000 });
    const name = pick.t.replace(/ · (used in \d+ combinations?|not used yet)$/, "");
    const toast = p.locator("[data-toaster]").getByText(`"${name}" added to the draft for the spouse or partner`);
    await toast.waitFor({ timeout: 10000 });
    ok(`QA-424: a toast names the line and the person ("${name}" … for the spouse or partner)`, await toast.count() > 0);
    await p.locator(`[data-doc-role-chip="${spouseRole}"][aria-pressed="true"]`).waitFor({ timeout: 15000 });
    ok("QA-424: the list moves to the spouse or partner", new URL(p.url()).searchParams.get("role") === spouseRole, p.url());
    const inList = p.locator("main").getByText(name, { exact: true }).first();
    await inList.waitFor({ timeout: 15000 });
    ok("QA-424: the new line is in sight", await inList.isVisible());
    await shot("02-saved-on-spouse");
    ok("no page error", errs.length === 0, errs);
  } catch (e) { ok("the walk finished", false, String(e).slice(0, 400)); }
  await b.close();
  console.log(`\n${passed} passed, ${failed} failed`);
  process.exit(failed ? 1 : 0);
})();
