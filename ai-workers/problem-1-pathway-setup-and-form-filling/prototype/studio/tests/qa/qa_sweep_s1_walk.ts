// Sweep S1 (qa, 15 Dec): screen walks for Minor rows QA-160, QA-280, QA-284 on an isolated copy (configured checkpoint).
//   zsh studio/tools/isolated.sh qa_w 4472 start && tsx studio/tests/qa/qa_sweep_s1_walk.ts 4472 xr_studio_qa_w <width>
import { fileURLToPath } from "node:url";
import { chromium, type Page } from "playwright";
import { client, recorder } from "../runtime/api.ts";
import launchLib from "../../acceptance/lib/launch-options.cjs";
const PORT = Number(process.argv[2]), DB = process.argv[3] ?? "", W = Number(process.argv[4] ?? 1024);
if (!PORT || PORT === 4400 || !/^xr_studio_(?!demo)[a-z0-9_]+$/.test(DB)) { console.log("usage: <port> <db> [width]"); process.exit(2); }
const BASE = `http://localhost:${PORT}`; const { call, sql } = client(PORT, DB); const { ok, summary } = recorder();
const shot = (n: string) => fileURLToPath(new URL(`../../var/qa-sweep-s1-${W}-${n}.png`, import.meta.url));
const as = async (p: Page, a: string, path: string) => { await p.goto(BASE); await p.evaluate((x) => localStorage.setItem("xr-actor", x), a); await p.goto(`${BASE}${path}`); await p.waitForLoadState("networkidle"); };
if (sql(`select count(*) from combination`) === "0") { const l = await call("POST", "/demo/load", { sample: "configured" }, "user-A"); ok("setup: configured checkpoint loads", l.status < 300, l.status); }
const browser = await chromium.launch(launchLib.chromiumOptions()); const page = await browser.newPage({ viewport: { width: W, height: 900 } });
try {
  // QA-160: the author's Questions tab repeats "No question written yet" on every unwritten row.
  const lmia = sql(`select id from combination where combination_key like '%lmia%' order by combination_key limit 1`);
  await as(page, "user-A", `/c/${lmia}/questionnaires`);
  await page.getByRole("button", { name: /^Details of: / }).first().waitFor({ timeout: 30_000 });
  const rows = await page.getByRole("button", { name: /^Details of: / }).count();
  const body = await page.locator("main").innerText();
  const repeats = (body.match(/No question written yet/g) ?? []).length;
  await page.screenshot({ path: shot("qa160-questions"), fullPage: false });
  ok("QA-160 the note 'No question written yet' is not repeated on every unwritten row", repeats <= 1 || repeats < rows / 2, { rows, repeats, sample: body.slice(0, 600) });

  // QA-284: Add sponsor offered after the one sponsor allowed.
  const kase = sql(`select c.id from runtime_case c where exists (select 1 from case_participant s where s.case_id=c.id and s.role ilike '%sponsor%') limit 1`);
  if (kase) {
    await as(page, "user-O", `/cases/${kase}`);
    await page.waitForTimeout(1500);
    const addSponsor = await page.getByRole("button", { name: /Add sponsor/i }).count();
    const txt = (await page.locator("main").innerText()).match(/.{0,60}sponsor.{0,60}/gi)?.slice(0, 6);
    await page.screenshot({ path: shot("qa284-case"), fullPage: true });
    ok("QA-284 a case that has its one sponsor does not offer Add sponsor as if it could add one", addSponsor === 0 || /1 of 1/.test(JSON.stringify(txt)), { kase, addSponsor, txt });
  } else ok("QA-284 setup: a case with a sponsor on the checkpoint", false, "none");

  // QA-280: Demo › Reset demo… twice in the same page.
  await as(page, "user-A", "/content");
  const openReset = async () => { await page.getByRole("button", { name: /^Demo/ }).first().click(); await page.getByRole("menuitem", { name: /Reset demo/ }).click(); await page.getByRole("dialog").waitFor(); };
  await openReset();
  await page.getByLabel("Type RESET to confirm").fill("RESET");
  await page.getByRole("dialog").getByRole("button", { name: /^Reset/ }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Close" }).waitFor({ timeout: 120_000 });
  await page.getByRole("dialog").getByRole("button", { name: "Close" }).click();
  await page.getByRole("dialog").waitFor({ state: "detached" });
  await openReset();
  await page.waitForTimeout(1000);
  const confirmField = await page.getByLabel("Type RESET to confirm").count();
  const dlg = await page.getByRole("dialog").innerText();
  await page.screenshot({ path: shot("qa280-reset-second-open") });
  ok("QA-280 opening Reset demo… a second time asks to type RESET again, not the earlier result", confirmField === 1 && !/working files removed in/.test(dlg), { confirmField, dlg: dlg.slice(0, 300) });
} catch (e) { ok("walk ran to its end", false, String(e).slice(0, 400)); await page.screenshot({ path: shot("error") }); }
await browser.close(); process.exit(summary() ? 1 : 0);
