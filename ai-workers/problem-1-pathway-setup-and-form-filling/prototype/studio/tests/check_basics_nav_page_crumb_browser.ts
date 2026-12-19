// BASICS-SWEEP-NAV (qa basics sweep of navigation and the frame, 17 Dec; findings in product/qa/basics-sweep/BASICS-SWEEP-NAV.md,
// N1): Clients and Cases named no crumb of their own, so the place line of both read "Clients and cases" alone, its last
// item never matched the page's heading (ADOPT-05 BR-5), and two workspace tabs, Clients and Cases, both read "Clients and
// cases". With a pass and a fail per rule:
//   R1 (Node) pageCrumb names a menu entry's page when its words differ from the group's crumb (/clients, /cases); fail: none
//      for the Settings hub (its entry and its crumb are both "Settings"), an address no entry names, or a planted entry
//      named as its group;
//   R2 (browser, Owner and Case officer) the place line of /clients and /cases ends with the page's heading, after the group
//      crumb; fail guard: Home, Tasks, Unmatched, the Settings hub and Team keep their trails unchanged;
//   R3 (browser, Owner) Clients then Cases from the side menu: each replaces the page and makes no open-item tab (UI-10,
//      P-1063: only clients, cases and leads open as tabs; before it, two tabs read "Clients and cases"), and Cases' place
//      line ends "Cases".
// Sample firm and Sample staff only; US$0, no model call; live AI off. Screenshots (deviceScaleFactor 1, git-ignored) in
// studio/var/basics-nav/. Run from prototype/:
//   zsh studio/tools/isolated.sh basicsnav 4476 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_basics_nav_page_crumb_browser.ts 4476 xr_studio_basicsnav
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium, type Browser, type Page } from "playwright";
import { recorder } from "./runtime/api.ts";
import { pageCrumb, placeCrumb } from "../web/src/modules/platform/nav-config.ts";
import type { AccountSection } from "../web/src/modules/platform/account-sections.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
import shell from "./lib/shell.cjs"; // UI-SHELL-TESTS: the shell's moving parts, read in one place
const { staffMenu, readCrumbs } = shell;

const [PORT, DBNAME] = [Number(process.argv[2] ?? 4476), process.argv[3] ?? "xr_studio_basicsnav"];
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`;
const SHOTS = join(import.meta.dirname, "..", "var", "basics-nav"); mkdirSync(SHOTS, { recursive: true });
const { ok, summary } = recorder();

// ------------------------------------------------------------------------------------------------ R1 in Node
ok("BASICS-NAV R1: /clients ends its trail with \"Clients\", after \"Clients and cases\"", placeCrumb("/clients").label === "Clients and cases" && pageCrumb("/clients")?.label === "Clients", pageCrumb("/clients"));
ok("BASICS-NAV R1: /cases ends its trail with \"Cases\" (also with a trailing slash)", pageCrumb("/cases")?.label === "Cases" && pageCrumb("/cases/")?.label === "Cases", pageCrumb("/cases"));
ok("BASICS-NAV R1 fail: no extra crumb for the Settings hub, an address no entry names, or a planted entry named as its group",
  pageCrumb("/platform/settings") === null && pageCrumb("/platform/no-such-page") === null
  && pageCrumb("/account", [{ label: "My account", path: "/account", key: null, group: "account" } as AccountSection], []) === null,
  { hub: pageCrumb("/platform/settings"), none: pageCrumb("/platform/no-such-page") });

// ------------------------------------------------------------------------------------------------ the copy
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
/** The place line's items, in order, and the page's heading, once both are drawn. */
const place = async (p: Page) => {
  await p.locator("main h1").first().waitFor({ timeout: 20_000 });
  await p.waitForTimeout(300);   // the trail is set in an effect after the page's first paint
  // UI-1b: the trail shown lists the parents only; the place (its old last item) is readCrumbs' `place`.
  const w = await readCrumbs(p);
  return { trail: w.crumbs, place: w.place ?? "", h1: ((await p.locator("main h1").first().textContent()) ?? "").trim() };
};

try {
  for (const [who, token] of [["Owner", OWNER], ["Case officer", OFFICER]] as const) {
    const p = await tab(token);
    for (const [path, want] of [["/clients", ["Clients and cases", "Clients"]], ["/cases", ["Clients and cases", "Cases"]]] as const) {
      await p.goto(BASE + path);
      const got = await place(p);
      // UI-1b: "Clients and cases" is a menu group, so no crumb is shown (a top-level page); the place still names the page.
      ok(`BASICS-NAV R2 (${who}): ${path}'s place is "${want.at(-1)}", the page's heading, with no menu group drawn as a crumb`, got.trail.length === 0 && got.place === want.at(-1) && got.place === got.h1, got);
      await p.screenshot({ path: join(SHOTS, `${who === "Owner" ? "owner" : "officer"}${path.replace(/\//g, "-")}@1440.png`) });
    }
    // Fail guard: the pages that already named themselves keep their trails.
    for (const [path, want] of [["/home", ["Work", "Home"]], ["/tasks", ["Work", "Tasks"]], ["/platform/unmatched", ["Clients and cases", "Unmatched"]], ["/platform/settings", ["Settings"]], ["/platform/firm-profile", ["Settings", "Firm profile"]]] as const) {
      await p.goto(BASE + path);
      const got = await place(p);
      // UI-1b: the trail drawn is the parents only (no menu group): Settings above Firm profile, none on the others.
      ok(`BASICS-NAV R2 fail guard (${who}): ${path} keeps its place "${want.at(-1)}" and draws "${want.slice(0, -1).filter((x) => x === "Settings").join(" › ")}"`,
        got.place === want.at(-1) && JSON.stringify(got.trail) === JSON.stringify(want.slice(0, -1).filter((x) => x === "Settings")), got);
    }
    await p.context().close();
  }

  // R3: Clients, then Cases, from the side menu: each replaces the page (UI-10: no tab for a menu page).
  const p = await tab(OWNER);
  await p.goto(`${BASE}/home`); await place(p);
  const menu = (name: string) => staffMenu(p).getByRole("link", { name, exact: true });
  await menu("Clients").click(); await p.waitForURL(/\/clients$/); await place(p);
  await menu("Cases").click(); await p.waitForURL(/\/cases$/); const onCases = await place(p);
  const tabs = (await p.locator("[data-ws-tab]").allTextContents()).map((s) => s.trim());
  ok("BASICS-NAV R3 (UI-10): after Clients and Cases from the menu, no open-item tab: each replaced the page", tabs.length === 0, tabs);
  // UI-1b: the trail lists the parents only, so the place line's last item is now the page's place name.
  ok("BASICS-NAV R3: Cases' place line ends \"Cases\", never \"Clients and cases\"", onCases.place === "Cases" && !onCases.trail.includes("Clients and cases"), onCases);
  await p.screenshot({ path: join(SHOTS, "owner-tabs-clients-cases@1440.png") });
  await p.context().close();
  ok("BASICS-NAV: no page error on the way", errs.length === 0, errs.slice(0, 3));
} finally {
  await browser.close();
}
process.exit(summary() ? 1 : 0);
