// qa after-merge 12 Dec (PL-16c, #6513): the client wording panel at 400 and 1024 px, as the author and as an officer by
// URL; keyboard reach; double click saves one version; the audit line. Never the demo.
//   zsh studio/tools/isolated.sh qa_pl16cp 4478 start && tsx studio/tests/qa/probe_pl16c_panel.ts 4478 xr_studio_qa_pl16cp
import { createRequire } from "node:module";
import { chromium } from "playwright";
import { DRAFTED } from "../../engine/runtime/client-words.ts";
import { client, recorder } from "../runtime/api.ts";
import launchLib from "../../acceptance/lib/launch-options.cjs";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const PORT = Number(process.argv[2]), DB = process.argv[3] ?? "";
if (!PORT || PORT === 4400 || !/^xr_studio_(?!demo)[a-z0-9_]+$/.test(DB)) { console.log("usage: <port, never 4400> <xr_studio_<name>>"); process.exit(2); }
const BASE = `http://localhost:${PORT}`;
const { ok, summary } = recorder();
const { sql, call } = client(PORT, DB);
// the configured checkpoint (P-322) is where the seed runs; load it through the product's own load when absent
if (sql(`select count(*) from combination where combination_key='vv.single'`) === "0") { const l = await call("POST", "/demo/load", { sample: "configured" }, "user-A"); ok("setup: the configured checkpoint loads", l.status < 300, l.status); }
const keys = Object.keys(DRAFTED).map((k) => `'${k}'`).join(",");
const list = sql(`select distinct canonical_field_key from section_question where canonical_field_key in (${keys}) and client_words_status is not null and status<>'RETIRED'`).split("\n").map((s) => s.trim()).filter(Boolean);
const F = list[0] ?? "";
ok("setup: a field with seeded client wording exists on a fresh copy", !!F, list);

const browser = await chromium.launch(launchLib.chromiumOptions());
try {
  for (const [w, actor] of [[400, "user-A"], [1024, "user-A"], [1024, "user-B"], [1024, "user-O"]] as const) {
    const ctx = await browser.newContext({ viewport: { width: w, height: 900 } }), page = await ctx.newPage();
    await page.goto(BASE); await page.evaluate((a) => localStorage.setItem("xr-actor", a), actor);
    await page.goto(`${BASE}/library/fields/${encodeURIComponent(F)}`);
    const panel = page.locator("[data-client-words]");
    const shown = await panel.waitFor({ timeout: 30_000 }).then(() => true, () => false);
    if (actor === "user-O") { ok("officer by URL: the field page says it is for the configuration people, no panel", !shown && (await page.getByText(/This page is for the configuration people/).count()) > 0); await ctx.close(); continue; }
    if (!shown) { await page.screenshot({ path: `var/qa-pl16c-${actor}-${w}.png`, fullPage: true }); ok(`${w}px ${actor}: the field page shows the client wording panel`, false, (await page.locator("main").innerText().catch(() => "")).slice(0, 400)); await ctx.close(); continue; }
    const sideways = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    ok(`${w}px ${actor}: no sideways scroll`, sideways <= 1, sideways);
    const axe = await new AxeBuilder({ page }).include("[data-client-words]").analyze();
    const bad = axe.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    ok(`${w}px ${actor}: axe 0 serious/critical in the panel`, bad.length === 0, bad.map((v) => v.id));
    const btn = panel.getByRole("button", { name: /Accept this wording/ });
    if (actor === "user-B") {
      ok("approver (not the author): Read only notice and the Accept button is disabled", (await panel.getByText(/Read only/).count()) > 0 && (await btn.isDisabled()), await panel.innerText());
    } else {
      ok(`${w}px author: the panel names the wording's state (Drafted or Accepted) and shows how the client reads it`, (await panel.getByText(/Drafted · Sample: not shown to clients|Accepted/).count()) > 0 && (await panel.getByText(/The client reads:/).count()) > 0, await panel.getAttribute("data-client-words"));
      if (w === 400) {
        // keyboard: focus the box, Tab reaches the button
        const auditN = () => Number(sql(`select count(*) from audit_event where entity_key='${F}' and summary like '%accepted the client wording%'`));
        const auditBefore = auditN();
        await panel.getByLabel(/The question as the client reads it/).fill("Were {you} there in person, qa?");
        await panel.getByLabel(/The question as the client reads it/).focus();
        let reached = false;
        for (let i = 0; i < 6 && !reached; i++) { await page.keyboard.press("Tab"); reached = await btn.evaluate((b) => b === document.activeElement); }
        ok("400px keyboard: Tab from the box reaches Accept this wording", reached);
        const before = (sql(`select count(*) from section_question where canonical_field_key='${F}'`)) as unknown;
        await btn.dblclick();
        await page.getByText(/Were you there in person, qa\?/).first().waitFor({ timeout: 15_000 });
        await page.waitForTimeout(1500);
        const after = (sql(`select count(*) from section_question where canonical_field_key='${F}'`)) as unknown;
        const n = (x: unknown) => Number(String(JSON.stringify(x)).match(/\d+/)?.[0]);
        const lineages = n(sql(`select count(distinct lineage_key) from section_question where canonical_field_key='${F}'`));
        ok("double click on Accept saves one draft version per placement, not two", n(after) - n(before) <= lineages, { before, after, lineages });
        const audit = sql(`select summary from audit_event where entity_key='${F}' and summary like '%accepted the client wording%'`);
        ok("audit: the double click adds one line saying who accepted which wording", auditN() - auditBefore === 1, { auditBefore, after: auditN(), audit });
        await page.screenshot({ path: `var/qa-pl16c-accepted-400.png`, fullPage: true }).catch(() => undefined);
      }
    }
    await ctx.close();
  }
} finally { await browser.close(); }
process.exit(summary() ? 1 : 0);
