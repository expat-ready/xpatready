// qa after-merge 18 Dec (brief W1-1): a person's walk of the merged batch, by screens only, at 1440 and 390 px.
//   #7630 (QA-1342): /sign-in › "Case officer" (picker), then the firm's own pages open with no second sign-in.
//   #7572 (SETTINGS-NO-TAB): as the Owner, My account › Calendar and Email from the menu make no tab; the page shows.
//   #7708 (STAGING-RECORDING-CONFIG): on a local copy, ?recording=on hides the Sample band and "Acting as"; off shows it.
// Screenshots: <out>/<width>-<step>.png. Live AI off, US$0. Never :4400.
//   zsh studio/tools/isolated.sh qa_walk 4472 start --ttl 60 AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/qa/walk_after_merge_1218.ts 4472 <out dir>
import { chromium, type Page } from "playwright";
import { mkdirSync } from "node:fs";
import launchLib from "../../acceptance/lib/launch-options.cjs";

const PORT = Number(process.argv[2]);
const OUT = process.argv[3] ?? "/tmp/qa-walk";
if (!PORT || PORT === 4400) { console.log("refused: never the demo"); process.exit(2); }
mkdirSync(OUT, { recursive: true });
const BASE = `http://localhost:${PORT}`;
let pass = 0, fail = 0;
const ok = (name: string, cond: boolean, detail?: unknown) => { if (cond) pass++; else fail++; console.log(`${cond ? "PASS" : "FAIL"} ${name}${cond ? "" : ` · ${JSON.stringify(detail)}`}`); };
const browser = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
const errors: string[] = [];

async function pick(p: Page, id: string) {
  await p.goto(`${BASE}/sign-in`);
  if (!(await p.locator(`[data-sign-in-as="${id}"]`).isVisible())) await p.locator("[data-sign-in-more] summary").click();
  await p.locator(`[data-sign-in-as="${id}"]`).click();
  await p.waitForURL((u) => u.pathname !== "/sign-in", { timeout: 20_000 }).catch(() => {});
  await p.waitForLoadState("networkidle");
}
const shot = (p: Page, w: number, n: string) => p.screenshot({ path: `${OUT}/${w}-${n}.png` });
const tabs = (p: Page) => p.locator("[data-workspace]:visible [data-ws-strip] [data-ws-tab]:visible").count();
const tabLabels = (p: Page) => p.locator("[data-workspace]:visible [data-ws-strip] [data-ws-tab]:visible").allInnerTexts();

for (const w of [1440, 390]) {
  // #7630 / QA-1342: the picker's Case officer is signed in to the firm.
  {
    const ctx = await browser.newContext({ viewport: { width: w, height: 900 } });
    const p = await ctx.newPage(); p.on("pageerror", (e) => errors.push(`${w}: ${e.message}`));
    await pick(p, "user-O");
    ok(`QA-1342 (${w}): Case officer pick lands on /cases`, new URL(p.url()).pathname === "/cases", p.url());
    await shot(p, w, "qa1342-cases");
    for (const a of ["/clients", "/home", "/tasks", "/account", "/front-office/leads", "/money/invoices"]) {
      await p.goto(`${BASE}${a}`);
      await p.locator("[data-sign-in-card], main h1").first().waitFor({ timeout: 20_000 }).catch(() => {});
      await p.waitForLoadState("networkidle");
      const body = await p.locator("body").innerText();
      ok(`QA-1342 (${w}): ${a} opens with no second sign-in`, !/Sign in to your firm/.test(body) && (await p.locator("[data-sign-in-card]").count()) === 0, body.slice(0, 160));
      await shot(p, w, `qa1342${a.replace(/\//g, "_")}`);
    }
    await ctx.close();
  }
  // #7572: settings and My account pages make no tab (the Owner).
  {
    const ctx = await browser.newContext({ viewport: { width: w, height: 900 } });
    const p = await ctx.newPage(); p.on("pageerror", (e) => errors.push(`${w}: ${e.message}`));
    await pick(p, "user-R");
    await p.goto(`${BASE}/home`); await p.waitForLoadState("networkidle");
    const before = await tabs(p);
    const menu = w >= 1024 ? "[data-staff-menu]" : "[data-staff-menu-small]";
    if (w < 1024 && !(await p.locator(`${menu} [data-account-section]`).first().isVisible())) {
      const btn = p.getByRole("button", { name: /menu|account/i }).first();
      if (await btn.count()) await btn.click().catch(() => {});
    }
    for (const sec of ["/account/calendar", "/account/email"]) {
      const link = p.locator(`${menu} [data-account-section="${sec}"]`).first();
      const seen = await link.isVisible().catch(() => false);
      if (!seen) { ok(`SETTINGS-NO-TAB (${w}): menu entry ${sec} reachable`, false, "not visible"); await shot(p, w, `notab${sec.replace(/\//g, "_")}-missing`); continue; }
      await link.click(); await p.waitForURL((u) => u.pathname === sec, { timeout: 15_000 }).catch(() => {}); await p.waitForTimeout(500);
      const labels = await tabLabels(p);
      ok(`SETTINGS-NO-TAB (${w}): ${sec} shows its page`, new URL(p.url()).pathname === sec, p.url());
      // The row keeps Home's tab (the way back, check_tab_row S1); the rule is that no tab is made for the settings page.
      ok(`SETTINGS-NO-TAB (${w}): ${sec} made no tab of its own (row: ${labels.join(", ") || "none"}; before ${before})`, !labels.some((l) => /Calendar|Email|My account/.test(l)), labels);
      await shot(p, w, `notab${sec.replace(/\//g, "_")}`);
      if (w < 1024 && sec === "/account/calendar" && !(await p.locator(`${menu} [data-account-section]`).first().isVisible())) {
        const btn = p.getByRole("button", { name: /menu|account/i }).first();
        if (await btn.count()) await btn.click().catch(() => {});
      }
    }
    // #7708: recording on a local copy.
    await p.goto(`${BASE}/home?recording=on`); await p.waitForLoadState("networkidle"); await p.waitForTimeout(800);
    const onRib = await p.locator("[data-sample-ribbon]").count();
    const onActing = /Acting as/.test(await p.locator("body").innerText());
    ok(`STAGING-RECORDING-CONFIG (${w}, local): ?recording=on hides the Sample band and "Acting as"`, onRib === 0 && !onActing, { onRib, onActing });
    await shot(p, w, "recording-on");
    await p.goto(`${BASE}/home?recording=off`); await p.waitForLoadState("networkidle"); await p.waitForTimeout(800);
    const offRib = await p.locator("[data-sample-ribbon]").count();
    ok(`STAGING-RECORDING-CONFIG (${w}, local): ?recording=off shows the Sample band`, offRib === 1, { offRib });
    await shot(p, w, "recording-off");
    await ctx.close();
  }
}
ok("no page error", errors.length === 0, errors.slice(0, 5));
await browser.close();
console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
