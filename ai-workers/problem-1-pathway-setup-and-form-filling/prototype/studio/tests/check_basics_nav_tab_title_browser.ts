// BASICS-SWEEP-NAV N2 = QA-1314 (qa basics sweep of navigation and the frame, 17 Dec; findings in
// product/qa/basics-sweep/BASICS-SWEEP-NAV.md): every firm page's browser tab read "ExpatReady" whatever the page (only
// Trust named itself), so two browser tabs of the firm could not be told apart. With a pass and a fail per rule:
//   R1 (Owner, Case officer) a signed-in firm page names the browser tab after its place line's last item: "<page> ·
//      ExpatReady" (Home, Tasks, Clients, Team, Profile, Trust, and Leads in the Sales frame); fail: never "ExpatReady" alone;
//   R2 (Owner) the title follows the shown page: Tasks, then the menu's Home, reads "Home · ExpatReady" (UI-10, P-1063: a menu
//      click replaces the page; before it, Home was a tab of its own);
//   R3 fail guard: an address no route matches still reads "Page not found · ExpatReady".
// Sample firm and Sample staff only; US$0, no model call; live AI off. Run from prototype/:
//   zsh studio/tools/isolated.sh basicstitle 4477 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_basics_nav_tab_title_browser.ts 4477 xr_studio_basicstitle
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium, type Browser, type Page } from "playwright";
import { recorder } from "./runtime/api.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
import shell from "./lib/shell.cjs"; // UI-SHELL-TESTS: the shell's moving parts, read in one place
const { staffMenu } = shell;

const [PORT, DBNAME] = [Number(process.argv[2] ?? 4477), process.argv[3] ?? "xr_studio_basicstitle"];
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`;
const SHOTS = join(import.meta.dirname, "..", "var", "basics-title"); mkdirSync(SHOTS, { recursive: true });
const { ok, summary } = recorder();

const api = async (t: string | null, method: string, path: string, body?: unknown) => {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { "content-type": "application/json", ...(t ? { authorization: `Bearer ${t}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await r.text(); let j: { token?: string } | null = null; try { j = JSON.parse(text) as { token?: string }; } catch { /* not JSON */ }
  return { status: r.status, body: j, text };
};
const signIn = async (actorId: string): Promise<string> => {
  const r = await api(null, "POST", "/platform/session/local", { firmKey: "sample-firm", actorId, secondStep: true });
  if (!r.body?.token) { console.error(`STOP  local sign-in refused for ${actorId} (start the copy with PLATFORM_IDENTITY=local): ${r.text.slice(0, 300)}`); process.exit(2); }
  return r.body.token as string;
};
await api(null, "GET", "/platform/me");   // the app seeds the Sample firms at start; this only waits for it
const OWNER = await signIn("user-R"), OFFICER = await signIn("user-O");

const browser: Browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
const errs: string[] = [];
const tab = async (token: string) => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, colorScheme: "light", reducedMotion: "reduce" });
  await ctx.addInitScript((t) => sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: t, expiresAt: Date.now() + 3_600_000 })), token);
  const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(e.message)); return p;
};
/** The place line's last item and the browser tab's title, once the page is drawn. */
const read = async (p: Page) => {
  await p.locator("main h1").first().waitFor({ timeout: 20_000 });
  await p.locator('nav[aria-label="Path"]').first().waitFor({ timeout: 20_000 });
  await p.waitForTimeout(400);   // the trail and the title are set in effects after the first paint
  const items = (await p.locator('nav[aria-label="Path"]').first().locator("a, span:not([aria-hidden])").allTextContents()).map((s) => s.trim());
  return { last: items.at(-1) ?? "", title: await p.title() };
};

try {
  for (const [who, token, paths] of [["Owner", OWNER, ["/home", "/tasks", "/clients", "/platform/team", "/account", "/platform/trust", "/front-office/leads"]],
    ["Case officer", OFFICER, ["/home", "/cases", "/platform/firm-profile", "/account/notifications"]]] as const) {
    const p = await tab(token);
    for (const path of paths) {
      await p.goto(BASE + path);
      const got = await read(p);
      ok(`BASICS-NAV N2 R1 (${who}): ${path}'s browser tab reads "<page> · ExpatReady" after its place line`, got.title === `${got.last} · ExpatReady`, got);
      ok(`BASICS-NAV N2 R1 fail (${who}): ${path}'s browser tab is not "ExpatReady" alone`, got.title !== "ExpatReady", got.title);
    }
    if (who === "Owner") await p.screenshot({ path: join(SHOTS, "owner-leads@1440.png") });
    await p.context().close();
  }

  // R2: the title follows the shown workspace tab.
  const p = await tab(OWNER);
  await p.goto(`${BASE}/home`); await read(p);
  await staffMenu(p).getByRole("link", { name: "Tasks", exact: true }).click(); await p.waitForURL(/\/tasks$/);
  const onTasks = await read(p);
  ok("BASICS-NAV N2 R2: Tasks from the menu reads \"Tasks · ExpatReady\"", onTasks.title === "Tasks · ExpatReady", onTasks);
  await p.locator('[data-staff-menu] a[href="/home"]:visible').first().click(); await p.waitForURL(/\/home$/);
  const back = await read(p);
  ok("BASICS-NAV N2 R2: the menu's Home gives the browser tab \"Home · ExpatReady\" again", back.title === "Home · ExpatReady", back);

  // R3: a page not found keeps its own words.
  await p.goto(`${BASE}/platform/no-such-page`);
  await p.locator("[data-not-found]").first().waitFor({ timeout: 20_000 }); await p.waitForTimeout(400);
  ok("BASICS-NAV N2 R3 fail guard: an address no route matches reads \"Page not found · ExpatReady\"", (await p.title()) === "Page not found · ExpatReady", await p.title());
  await p.context().close();
  ok("BASICS-NAV N2: no page error on the way", errs.length === 0, errs.slice(0, 3));
} finally {
  await browser.close();
}
process.exit(summary() ? 1 : 0);
