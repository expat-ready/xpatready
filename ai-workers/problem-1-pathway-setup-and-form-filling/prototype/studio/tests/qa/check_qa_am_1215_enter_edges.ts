// qa after-merge 15 Dec (#6885 MINOR-BATCH-S1, QA-118 retest): the edges the builder's check does not walk.
//   E1 C1.8: Copies "12" (out of 1 to 9) + Enter: the drawer stays open, the error shows on Copies, no new line version.
//   E2 C1.8: Copies "x" + Enter: same (never saved, never silently turned into 1).
//   E3 C1.8: Copies "4" and Enter pressed three times at once: exactly one new line version, copies 4, drawer closed.
//   E4 C1.8: Enter in the "Who fills it" select saves nothing (only marked one-line fields save).
// US$0, configured checkpoint, live AI off. Never the demo. Run from prototype/:
//   zsh studio/tools/isolated.sh qa_ee 4473 start --ttl 60 AI_LIVE=off PLATFORM_IDENTITY=local && npx tsx studio/tests/qa/check_qa_am_1215_enter_edges.ts 4473 xr_studio_qa_ee
import { chromium, type Page } from "playwright";
import { client, recorder } from "../runtime/api.ts";
import launchLib from "../../acceptance/lib/launch-options.cjs";

const PORT = Number(process.argv[2]), DB = process.argv[3] ?? "";
if (!PORT || PORT === 4400 || !/^xr_studio_(?!demo)[a-z0-9_]+$/.test(DB)) { console.log("usage: <port of an isolated copy, never 4400> <its database, xr_studio_<name>>"); process.exit(2); }
const BASE = `http://localhost:${PORT}`, AUTHOR = "user-A";
const { ok, summary } = recorder();
const { call, sql } = client(PORT, DB);

const has = sql(`select count(*) from config_release r join combination c on c.id=r.combination_id where c.combination_key='vv.single'`) !== "0";
const loaded = has ? { status: 200 } : await call("POST", "/demo/load", { sample: "configured" }, AUTHOR);
if (loaded.status >= 300) { ok("the configured checkpoint loads", false, loaded); process.exit(summary() ? 1 : 0); }
const vvId = sql(`select id from combination where combination_key='vv.single'`);
const code = sql(`select f.lineage_key from combination_form f join gov_form_def g on g.id=f.gov_form_def_id where f.combination_id='${vvId}' and f.status in ('PUBLISHED','DRAFT') and g.form_kind<>'document' order by f.lineage_key limit 1`);
const versions = () => Number(sql(`select count(*) from combination_form where combination_id='${vvId}' and lineage_key='${code}'`));
const latestCopies = () => sql(`select copies from combination_form where combination_id='${vvId}' and lineage_key='${code}' order by version desc limit 1`);

const browser = await chromium.launch(launchLib.chromiumOptions());
try {
  for (const width of [1440, 400]) {
    const ctx = await browser.newContext({ viewport: { width, height: 900 } });
    const page: Page = await ctx.newPage();
    await page.goto(BASE);
    await page.evaluate((a) => localStorage.setItem("xr-actor", a), AUTHOR);
    const open = async () => {
      await page.goto(`${BASE}/c/${vvId}/forms`);
      const change = page.getByRole("button", { name: `Change ${code}`, exact: true });
      await change.waitFor({ timeout: 30_000 }); await page.waitForLoadState("networkidle"); await change.click();
      const copies = page.getByRole("dialog").getByLabel("Copies");
      await copies.waitFor({ timeout: 15_000 });
      return copies;
    };
    for (const [label, typed] of [["E1 Copies \"12\"", "12"], ["E2 Copies \"x\"", "x"]] as const) {
      const copies = await open();
      const before = versions(), was = latestCopies();
      await copies.fill(typed); await copies.press("Enter");
      await page.waitForTimeout(1500);
      const still = await page.getByRole("dialog").count();
      const err = await page.getByRole("dialog").locator("text=/1 to 9|whole number|between/i").count();
      ok(`${label} + Enter at ${width}px: drawer stays open, an error shows, no new version`, still === 1 && err >= 1 && versions() === before && latestCopies() === was, { still, err, before, after: versions(), was, now: latestCopies() });
      await page.keyboard.press("Escape"); await page.waitForTimeout(300);
      const discard = page.getByRole("button", { name: /^Discard/ });
      if (await discard.count()) await discard.first().click();
    }
    {
      const copies = await open();
      const before = versions(), want = width === 1440 ? "4" : "5";
      await copies.fill(want);
      await copies.evaluate((el) => { for (let i = 0; i < 3; i++) el.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true })); });
      const closed = await page.getByRole("dialog").waitFor({ state: "detached", timeout: 15_000 }).then(() => true, () => false);
      await page.waitForTimeout(1000);
      ok(`E3 Enter three times at once at ${width}px: one new version, copies ${want}, drawer closed`, closed && versions() - before <= 1 && latestCopies() === want, { closed, before, after: versions(), copies: latestCopies() });
    }
    {
      await open();
      const before = versions();
      const who = page.getByRole("dialog").getByLabel("Who fills it");
      await who.focus(); await who.press("Enter");
      await page.waitForTimeout(1500);
      ok(`E4 Enter in "Who fills it" at ${width}px saves nothing and keeps the drawer`, versions() === before && (await page.getByRole("dialog").count()) === 1, { before, after: versions() });
    }
    await ctx.close();
  }
} finally { await browser.close(); }
process.exit(summary() ? 1 : 0);
