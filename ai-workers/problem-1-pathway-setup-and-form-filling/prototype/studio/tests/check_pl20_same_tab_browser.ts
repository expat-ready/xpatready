// PL-20 (P-993 (1): in-app links open in the same tab), walked in a real browser on an isolated copy. Each changed link,
// clicked and then reached by Tab and opened with Enter, keeps one page in the browser and changes the URL in place:
// (1) Configuration › Documents, the waiting new type's "Open To review › Proposals" (C3.6's dialog); (2) Settings › Terms,
// a recorded version's link to its /legal page. One kept link (the terms gate's text, read beside the gate) still opens
// beside the app, with target _blank, rel noopener noreferrer, its reason and a visible icon (WCAG G201). axe (WCAG 2.2
// A/AA, no serious or critical) and no sideways scroll at 375, 1024 and 1440 px. Demo › Reset to the six; Sample terms
// versions are published here and accepted by every Sample person at the end (the table is insert-only). US$0.
//   zsh studio/tools/isolated.sh screens_pl20 4447 start PLATFORM_IDENTITY=local && tsx studio/tests/check_pl20_same_tab_browser.ts 4447 xr_studio_screens_pl20
import "reflect-metadata";
import { createRequire } from "node:module";
import { chromium, type Browser, type BrowserContext, type Page } from "playwright";
import { client, recorder } from "./runtime/api.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");
const PORT = Number(process.argv[2] ?? 4447), DBNAME = process.argv[3] ?? "xr_studio_screens_pl20";
const BASE = `http://localhost:${PORT}`;
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const WIDTHS = [375, 1024, 1440];
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => rawSql(q).split("\n")[0].trim();
const run = Date.now().toString(36);
const errors: string[] = [];
const browser: Browser = await chromium.launch(launchLib.chromiumOptions({ headless: true }));

async function context(width: number, init: { actor?: string; token?: string }): Promise<{ ctx: BrowserContext; p: Page }> {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: "light", reducedMotion: "reduce" });
  if (init.actor) await ctx.addInitScript((a) => { try { localStorage.setItem("xr-actor", a); } catch { /* ignore */ } }, init.actor);
  if (init.token) await ctx.addInitScript((t) => { if (!sessionStorage.getItem("xr-staff-session")) sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: t, expiresAt: Date.now() + 3_600_000 })); }, init.token);
  const p = await ctx.newPage(); p.on("pageerror", (e) => errors.push(String(e)));
  // Review N2: console errors count, except the browser's own log of a 428 while the terms gate is up (TERMS_PENDING, the
  // server's designed answer that raises the gate; check_pf5t_terms_browser.ts DW6 asserts it).
  p.on("console", (m) => { if (m.type() === "error" && !/status of 428 \(Precondition Required\)/.test(m.text())) errors.push(`console: ${m.text()}`); });
  return { ctx, p };
}
const axe = async (name: string, p: Page, include?: string) => {
  const b = new AxeBuilder({ page: p }).withTags(TAGS); if (include) b.include(include);
  const bad = (await b.analyze()).violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  ok(`${name}: axe finds no serious or critical WCAG A/AA violation`, bad.length === 0, bad.length ? bad.map((v) => `${v.id}: ${v.nodes[0]?.target?.join(" ")}`).join(" | ") : undefined);
};
const noSideways = async (name: string, p: Page) => ok(`${name}: no sideways page scroll`, await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
/** Presses Tab until the element matching `sel` has the focus (at most `max` presses). */
async function tabTo(p: Page, sel: string, max = 120) {
  for (let i = 0; i < max; i++) { if (await p.evaluate((s) => !!document.activeElement?.matches(s), sel)) return true; await p.keyboard.press("Tab"); }
  return p.evaluate((s) => !!document.activeElement?.matches(s), sel);
}
/** Opens a changed link (click or Enter) and says whether the browser kept one page and moved the URL in place. */
async function sameTab(name: string, ctx: BrowserContext, p: Page, link: string, open: () => Promise<unknown>, path: RegExp) {
  const before = p.url(), target = await p.locator(link).first().getAttribute("target");
  // A new tab is the browser's "page" event: listened for from before the click, for 2 s (no fixed wait, LR-151).
  const popped = ctx.waitForEvent("page", { timeout: 2_000 }).then(() => true, () => false);
  await open();
  await p.waitForURL((u) => path.test(u.pathname), { timeout: 20_000 });   // no move: throws, and the run fails
  const pop = await popped;
  ok(`PL-20 ${name}: one page stays open, the URL changed in place (no target)`, !pop && ctx.pages().length === 1 && p.url() !== before && path.test(new URL(p.url()).pathname) && target === null,
    { pop, pages: ctx.pages().length, before, after: p.url(), target });
}

const staffOf = (where: string) => { const [id, email] = sql(`select id || '|' || email from platform_staff where ${where}`).split("|"); return { id, email }; };
async function signIn(email: string) {
  const r = await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: "sample-firm", email, secondStep: true }) });
  const b = await r.json() as { token?: string; detail?: string };
  if (!b.token) throw new Error(`STOP  local sign-in refused for ${email} (start the copy with PLATFORM_IDENTITY=local): ${b.detail}`);
  return b.token;
}

try {
  // ───────────────────────────────────────────── (1) Configuration › Documents: the waiting type's link to To review › Proposals
  const reset = await fetch(`${BASE}/api/demo/reset-to-six`, { method: "POST", headers: { "x-actor": "user-A", "content-type": "application/json" }, body: JSON.stringify({ confirm: "RESET" }) });
  ok("setup: Demo › Reset to the six", reset.status < 300, reset.status);
  const wp = sql("select id from combination where combination_key like 'wp.%' order by combination_key limit 1");
  const waitingDialog = async (p: Page, name: string) => {
    await p.goto(`${BASE}/c/${wp}/configuration?area=documents`);
    const add = p.getByRole("button", { name: "Add a document", exact: true }); await add.waitFor({ timeout: 30_000 }); await add.click();
    const dlg = p.getByRole("dialog"); await dlg.waitFor();
    await dlg.getByLabel("New document type name").fill(name);
    await dlg.getByLabel("Whose document").selectOption("principal_applicant");
    await dlg.getByLabel("Source quote").fill("Sample: a booking for the whole stay (not an official quote).");
    await dlg.getByRole("button", { name: "Save to draft" }).click();
    await dlg.locator("[data-requirement-type-proposals]").waitFor({ timeout: 20_000 });
  };
  for (const w of WIDTHS) {
    const { ctx, p } = await context(w, { actor: "user-A" });
    await waitingDialog(p, `PL-20 stay type ${run} ${w} (Sample)`);
    await axe(`PL-20 Configuration › waiting dialog (${w} px)`, p, "[role=dialog]"); await noSideways(`PL-20 Configuration › waiting dialog (${w} px)`, p);
    if (w === 1440) await sameTab("pass (click): Configuration › Open To review › Proposals", ctx, p, "[data-requirement-type-proposals]", () => p.locator("[data-requirement-type-proposals]").click(), /^\/review\/proposals$/);
    else await sameTab(`pass (click, ${w} px): Configuration › Open To review › Proposals`, ctx, p, "[data-requirement-type-proposals]", () => p.locator("[data-requirement-type-proposals]").click(), /^\/review\/proposals$/);
    ok(`PL-20 pass (${w} px): the link lands on the waiting type's group in To review › Proposals`, new URL(p.url()).searchParams.get("group") === `combination:${wp}`, p.url());
    await p.getByRole("heading").first().waitFor({ timeout: 20_000 });
    await axe(`PL-20 To review › Proposals, landed (${w} px)`, p); await noSideways(`PL-20 To review › Proposals, landed (${w} px)`, p);
    await ctx.close();
  }
  {
    const { ctx, p } = await context(1440, { actor: "user-A" });
    await waitingDialog(p, `PL-20 keyboard type ${run} (Sample)`);
    ok("PL-20 keyboard: Tab reaches Open To review › Proposals in the waiting dialog", await tabTo(p, "[data-requirement-type-proposals]", 60));
    await sameTab("pass (keyboard Enter): Configuration › Open To review › Proposals", ctx, p, "[data-requirement-type-proposals]", () => p.keyboard.press("Enter"), /^\/review\/proposals$/);
    await ctx.close();
  }

  // ───────────────────────────────────────────── (2) Settings › Terms: a recorded version's link to its /legal page
  const R = staffOf("actor_id = 'user-R' and firm_id = (select id from platform_firm where key = 'sample-firm')");   // Owner
  const O = staffOf("actor_id = 'user-O' and firm_id = (select id from platform_firm where key = 'sample-firm')");   // Case Officer
  const rTok = await signIn(R.email);
  for (const w of WIDTHS) {
    const { ctx, p } = await context(w, { token: rTok });
    await p.goto(`${BASE}/platform/terms`); await p.locator("[data-acceptance]").first().waitFor({ timeout: 20_000 });
    const links = p.locator("[data-terms-version-link]");
    ok(`PL-20 pass (${w} px): Settings › Terms shows the in-app versions as same-tab links`, (await links.count()) > 0 && (await p.locator("[data-acceptance] a[target]").count()) === await p.locator("[data-acceptance] [data-new-tab]").count());
    await axe(`PL-20 Settings › Terms (${w} px)`, p); await noSideways(`PL-20 Settings › Terms (${w} px)`, p);
    const href = (await links.first().getAttribute("href")) ?? "";
    await sameTab(`pass (click, ${w} px): Settings › Terms › a version's text`, ctx, p, "[data-terms-version-link]", () => links.first().click(), /^\/legal\//);
    ok(`PL-20 pass (${w} px): the version's page is the recorded address`, new URL(p.url()).pathname === href, { href, url: p.url() });
    await p.getByRole("heading").first().waitFor({ timeout: 20_000 });
    await axe(`PL-20 /legal page, landed (${w} px)`, p); await noSideways(`PL-20 /legal page, landed (${w} px)`, p);
    if (w === 1440) { await p.goBack(); await p.locator("[data-acceptance]").first().waitFor({ timeout: 20_000 }); ok("PL-20 pass: Back returns to Settings › Terms in the same tab", new URL(p.url()).pathname === "/platform/terms"); }
    await ctx.close();
  }
  {
    const { ctx, p } = await context(1440, { token: rTok });
    await p.goto(`${BASE}/platform/terms`); await p.locator("[data-acceptance]").first().waitFor({ timeout: 20_000 });
    ok("PL-20 keyboard: Tab reaches a version's link on Settings › Terms", await tabTo(p, "[data-terms-version-link]"));
    await sameTab("pass (keyboard Enter): Settings › Terms › a version's text", ctx, p, "[data-terms-version-link]", () => p.keyboard.press("Enter"), /^\/legal\//);
    await ctx.close();
  }

  // ───────────────────────────────────────────── A kept link: the terms gate's text opens beside the gate (G201)
  sql(`insert into platform_terms_version (id, kind, version, url, published_at) values (gen_random_uuid(), 'PRIVACY_NOTICE', 'pl20-${run}', '/legal/privacy', now() - interval '1 second')`);
  const oTok = await signIn(O.email);
  {
    const { ctx, p } = await context(1440, { token: oTok });
    await p.goto(`${BASE}/account`); await p.locator("[data-terms-page]").waitFor({ timeout: 20_000 });
    const kept = p.locator("[data-terms-item] a").first();
    const [target, rel, reason] = [await kept.getAttribute("target"), await kept.getAttribute("rel"), await kept.getAttribute("data-new-tab")];
    ok("PL-20 kept (G201): the gate's link keeps target _blank, rel noopener noreferrer, its reason, a visible icon and says so in words",
      target === "_blank" && rel === "noopener noreferrer" && /^in-app page beside an unfinished task: /.test(reason ?? "") && await kept.locator("[data-new-tab-hint]").isVisible() && /opens in a new tab/.test(await kept.innerText()), { target, rel, reason });
    const [tab] = await Promise.all([ctx.waitForEvent("page", { timeout: 10_000 }), kept.click()]);
    ok("PL-20 kept: the text opens beside the gate and the gate stays where it was", !!tab && ctx.pages().length === 2 && new URL(p.url()).pathname === "/account" && (await p.locator("[data-terms-page]").count()) === 1);
    await ctx.close();
  }
  ok("PL-20: no page error or console error in any browser", errors.length === 0, errors);
} catch (e) {
  ok("PL-20: the journey ran to its end", false, String(e));
} finally {
  // Every Sample person accepts this run's privacy notice, so the copy (and a rerun) is not left asking (insert-only table).
  sql(`insert into platform_terms_acceptance (id, firm_id, staff_id, version_id, accepted_at) select gen_random_uuid(), s.firm_id, s.id, v.id, now() from platform_staff s cross join platform_terms_version v where v.version = 'pl20-${run}' on conflict do nothing`);
  await browser.close();
}
process.exit(summary() ? 1 : 0);
