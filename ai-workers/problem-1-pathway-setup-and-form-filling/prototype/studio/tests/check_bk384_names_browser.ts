// BK-384 (UX-N1, P-926 "ExpatReady everywhere"; EXPERIENCE §1, PRODUCT §4): the app's name on screen, walked in a browser
// on an isolated copy (never :4400), with a pass and a fail each:
//   N1  Content, Cases and Console: the header shows the ExpatReady logo with the area's name beside it, the header names
//       itself "ExpatReady · <area>", and the browser tab ends "ExpatReady · <area>" (the page's own name first, QA-80;
//       on the area's own first page, "Cases", the tab is "ExpatReady · Cases", not "Cases · ExpatReady · Cases");
//   N2  no page walked here shows "Product Studio", "Pathway Configurator" or "Release 1 screens" (sign-in page too);
//   N3  the staff Home has no "Release 1 screens" box, and its left menu reaches every Release 1 screen the box listed
//       (each link clicked: it lands on its own address and opens, never "page not found" nor a refusal); the two public
//       pages sit in a marked Demo group; no link to Content (firm staff are refused there); fail: signed out, no menu;
//   N4  leaving an area gives the tab back the app's name: Cases → Home never keeps "ExpatReady · Cases", Content → the
//       staff Home never keeps "· Content" (review I1).
// Sample firms, Sample staff and simulated people only; US$0, no model call; live AI off. Screenshots (deviceScaleFactor 1)
// in product/screens/BK-384/screenshots/. Run from prototype/:
//   zsh studio/tools/isolated.sh bk384 4466 start AI_LIVE=off PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local && tsx studio/tests/check_bk384_names_browser.ts 4466 xr_studio_bk384
// (the form run-suites.sh reads; it starts and stops the copy itself. By hand, stop it after: isolated.sh bk384 4466 stop)
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium, type Browser, type Page } from "playwright";
import { client, recorder } from "./runtime/api.ts";
import { SESSION_KEY } from "../web/src/modules/system/contract.ts";
import { DEMO_MENU, WORK_MENU } from "../web/src/modules/platform/home/release-one-menu.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
import shell from "./lib/shell.cjs"; // UI-SHELL-TESTS: the shell's moving parts, read in one place
const { SEL, staffMenu, otherAreaLink } = shell;

const [PORT, DBNAME] = [Number(process.argv[2] ?? 4466), process.argv[3] ?? "xr_studio_bk384"];
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`, STUDIO = join(import.meta.dirname, "..");
const SHOTS = join(STUDIO, "..", "..", "product", "screens", "BK-384", "screenshots"); mkdirSync(SHOTS, { recursive: true });
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => (rawSql(q) ?? "").split("\n")[0].trim();
const post = async (path: string, body: unknown) => {
  const r = await fetch(`${BASE}/api${path}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  return (await r.json().catch(() => null)) as { token?: string } | null;
};
const ourToken = async () => {
  const r = await post("/system/session/local", { email: "ops.sample@expatready.example.com", secondStep: true });
  if (!r?.token) { console.error(`STOP  our sign-in refused (start the copy with PLATFORM_SYSTEM_IDENTITY=local): ${JSON.stringify(r).slice(0, 300)}`); process.exit(2); }
  return r.token;
};
const firmToken = async () => {
  const email = sql(`select email from platform_staff where actor_id = 'user-R'`);
  const r = await post("/platform/session/local", { firmKey: "sample-firm", email, secondStep: true });
  if (!r?.token) { console.error(`STOP  firm sign-in refused (PLATFORM_IDENTITY=local): ${JSON.stringify(r).slice(0, 300)}`); process.exit(2); }
  return r.token;
};

const OLD = /Product Studio|Pathway Configurator|Release 1 screens/;
const browser: Browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
const errs: string[] = [];
const tab = async (init: { actor?: string; staff?: string; system?: string } = {}) => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, colorScheme: "light", reducedMotion: "reduce" });
  await ctx.addInitScript(([x, k]) => {
    if (x.actor) localStorage.setItem("xr-actor", x.actor);
    if (x.staff) sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: x.staff, expiresAt: Date.now() + 3_600_000 }));
    if (x.system) sessionStorage.setItem(k, JSON.stringify({ token: x.system, expiresAt: Date.now() + 3_600_000 }));
  }, [init, SESSION_KEY] as const);
  const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(e.message)); return p;
};
/** Every word the page shows, the browser tab and the header's own name included (hover tips too: title attributes). */
const allWords = async (p: Page) => `${await p.title()}\n${await p.locator("body").innerText()}\n${(await p.locator("[title], [aria-label], img[alt]").evaluateAll((els) => els.map((e) => `${e.getAttribute("title") ?? ""} ${e.getAttribute("aria-label") ?? ""} ${e.getAttribute("alt") ?? ""}`))).join("\n")}`;
const header = async (p: Page) => ({
  area: (await p.locator("header [data-area-name]").innerText()).trim(),
  named: await p.locator("header[data-app-name]").getAttribute("data-app-name"),
  logo: await p.locator("header img:visible").first().getAttribute("alt"),
});

try {
  // ---------------------------------------------------------------------------------------------- N1, N2: three areas
  const areas: { area: string; init: Parameters<typeof tab>[0]; path: string; ready: string; page?: string }[] = [
    { area: "Content", init: { actor: "user-A" }, path: "/library/fields", ready: "main h1", page: "Fields" },
    { area: "Cases", init: { actor: "user-O" }, path: "/cases", ready: "main h1" },
    { area: "Console", init: { system: await ourToken() }, path: "/system/firms", ready: "main h1", page: "Firms" },
  ];
  for (const a of areas) {
    const p = await tab(a.init);
    await p.goto(`${BASE}${a.path}`); await p.locator(a.ready).first().waitFor({ timeout: 60_000 }); await p.waitForTimeout(300);
    const h = await header(p), title = await p.title();
    ok(`BK-384 N1 pass (${a.area}): the header shows the ExpatReady logo with "${a.area}" beside it, and names itself "ExpatReady · ${a.area}"`,
      h.logo === "ExpatReady" && h.area === a.area && h.named === `ExpatReady · ${a.area}`, h);
    ok(`BK-384 N1 pass (${a.area}): the browser tab reads "<page> · ExpatReady · ${a.area}"`,
      (a.page ? title === `${a.page} · ExpatReady · ${a.area}` : title === `ExpatReady · ${a.area}`), title);
    ok(`BK-384 N1 fail (${a.area}): the old names are not in the header or the tab`, !OLD.test(`${title} ${await p.locator("header[data-app-name]").innerText()}`), title);
    const words = await allWords(p);
    ok(`BK-384 N2 (${a.area}): the page shows no "Product Studio", "Pathway Configurator" or "Release 1 screens"`, !OLD.test(words), words.match(OLD)?.[0]);
    await p.screenshot({ path: join(SHOTS, `bk384-${a.area.toLowerCase()}@1440.png`) });
    await p.context().close();
  }
  // The case area's other way back reads "Content" (it named "Product Studio"), and only for a Studio person (QA-1303:
  // the firm's pages never link firm staff to it); the sign-in page has no subtitle.
  {
    const p = await tab({ actor: "user-B" });
    await p.goto(`${BASE}/cases`); await otherAreaLink(p).waitFor({ timeout: 60_000 });
    const other = (await otherAreaLink(p).innerText()).trim();
    ok("BK-384 N2 pass: the case area's link to the set-up screens reads \"Content\" for a Studio person", other === "Content", other);
    const o = await tab({ actor: "user-O" });
    await o.goto(`${BASE}/cases`); await o.locator("main h1").first().waitFor({ timeout: 60_000 }); await o.waitForTimeout(300);
    ok("QA-1303 pass: the case officer's case pages have no link to Content", await otherAreaLink(o).count() === 0, await otherAreaLink(o).count());
    await o.context().close();
    await p.goto(`${BASE}/sign-in`); await p.locator("[data-sign-in]").waitFor({ timeout: 60_000 });
    const words = await allWords(p);
    ok("BK-384 N2 pass: the sign-in page shows no \"Pathway Configurator\" (nor the other old names)", !OLD.test(words), words.match(OLD)?.[0]);
    await p.context().close();
  }

  // ---------------------------------------------------------------------------------------------- N3: staff Home
  {
    const out = await tab();
    await out.goto(`${BASE}/home`); await out.locator("[data-sign-in-card]").waitFor({ timeout: 60_000 });
    ok("BK-384 N3 fail: signed out, the staff Home shows the sign-in card, no box and no Work menu",
      (await out.locator("[data-release-one-menu]").count()) === 0 && (await out.locator('nav[aria-label="Work"]').count()) === 0 && !OLD.test(await out.locator("body").innerText()));
    await out.context().close();

    const p = await tab({ staff: await firmToken(), actor: "user-R" });
    await p.goto(`${BASE}/home`); await p.locator("[data-home]").waitFor({ timeout: 60_000 });
    const work = p.locator('nav[aria-label="Work"]');
    await work.waitFor({ timeout: 30_000 });
    const hrefs = await work.locator("a").evaluateAll((as) => as.map((a) => new URL((a as HTMLAnchorElement).href).pathname));
    ok("BK-384 N3 pass: the staff Home has no \"Release 1 screens\" box", (await p.locator("[data-release-one-menu]").count()) === 0 && !OLD.test(await p.locator("body").innerText()));
    // ADOPT-05 (the tech lead on #6626, Q1 (A)): the Work list's entries now sit in their groups (Clients and Cases under
    // "Clients and cases", Web form under "Firm settings"); every one is still in the staff menu, exactly once, and the
    // Work group lists exactly these, in this order (a fixed table, never read from the nav config).
    const menuHrefs = await staffMenu(p).locator('a').evaluateAll((as) => as.map((a) => new URL((a as HTMLAnchorElement).href).pathname));
    ok("BK-384 N3 pass: the Home's left menu lists every Release 1 screen the box listed beyond My account's own entries, each once",
      WORK_MENU.every((l) => menuHrefs.filter((h) => h === l.to).length === 1), menuHrefs);
    ok("BK-384 N3 pass (ADOPT-05): the Work group lists Home, Tasks, Leads, Prospects, Bookings, Reports and Complaints, in that order",
      JSON.stringify(hrefs) === JSON.stringify(["/home", "/tasks", "/front-office/leads", "/front-office/pipeline", "/front-office/bookings", "/platform/reports", "/platform/complaints"]), hrefs);
    const demo = p.locator('nav[aria-label="Demo"]');
    const demoHrefs = await demo.locator("a").evaluateAll((as) => as.map((a) => new URL((a as HTMLAnchorElement).href).pathname));
    ok("BK-384 N3 pass: the public booking page and Pricing sit in their own marked Demo group (EXPERIENCE §1 demo chrome)",
      JSON.stringify(demoHrefs) === JSON.stringify(DEMO_MENU.map((l) => l.to)) && /Demo/.test(await demo.innerText()), demoHrefs);
    const all = await p.locator(`nav[aria-label="Work"] a, ${SEL.staffMenu} a, nav[aria-label="Demo"] a`).evaluateAll((as) => as.map((a) => new URL((a as HTMLAnchorElement).href).pathname));
    ok("BK-384 N3 fail: the staff menu has no link to Content (\"/\"), where firm staff are refused", !all.includes("/"), all);
    // ADOPT-05 (Q1 (A)): the box's firm-settings entries are in "Firm settings", its account entries still in "My account".
    const paths = (name: string) => p.getByRole("navigation", { name, exact: true }).locator("a").evaluateAll((as) => as.map((a) => new URL((a as HTMLAnchorElement).href).pathname));
    // ADOPT-13 (the tech lead's Q1 (A), Q3): the group is named "Settings"; Team, Licences, Security and Terms moved into the
    // settings hub its one "Settings" entry opens (check_adopt13_settings_hub_browser.ts proves where they are).
    const firm = await paths("Firm");   // QA-1315: the group is "Firm", its entry "Settings"
    // UI-3a: My account's entries are in the user menu under the person's name, read with it open.
    await shell.openUserMenu(p);
    const mine = await p.locator(`${SEL.userMenu} [data-account-section]`).evaluateAll((as) => as.map((a) => a.getAttribute("data-account-section") ?? ""));
    await shell.closeUserMenu(p);
    ok("BK-384 N3 pass: the box's firm-settings entries are reached through Settings (its hub entry, none of Team, Licences, Security, Terms in the side menu) and its account entries in the user menu's My account (Profile, Availability)",
      firm.includes("/platform/settings") && ["/platform/team", "/platform/licences", "/platform/security", "/platform/terms"].every((x) => !firm.includes(x)) && ["/account", "/account/availability"].every((x) => mine.includes(x)), { firm, mine });
    await p.screenshot({ path: join(SHOTS, "bk384-staff-home@1440.png") });
    for (const l of [...WORK_MENU, ...DEMO_MENU]) {
      await p.goto(`${BASE}/home`); await work.waitFor({ timeout: 30_000 });
      await staffMenu(p).locator(`a[data-work-link="${l.to}"]`).click();   // the side menu, any group (ADOPT-05; the Demo group is in it too; the 375 px rows repeat each link)
      await p.waitForURL((u) => u.pathname === l.to, { timeout: 30_000 }).catch(() => undefined);
      await p.locator("main").first().waitFor({ timeout: 30_000 }); await p.waitForTimeout(400);
      const path = new URL(p.url()).pathname, body = await p.locator("body").innerText();
      ok(`BK-384 N3 pass: ${l.label} opens ${l.to}, not "page not found" nor a refusal`, path === l.to && !/page not found|no page here|this page is for|not allowed|you do not have|did not accept/i.test(body), { path, start: body.slice(0, 120) });
    }
    await p.context().close();
  }
  // ---------------------------------------------------------------------------------------------- N4: leaving an area
  {
    // QA-1302: a signed-in browser works cases in the firm's own frame, so the case area's own frame (and its "· Cases" tab
    // name) is the local copy's simulated one: walked with no one signed in, leaving for the staff pages (their sign-in card).
    const p = await tab({ actor: "user-O" });
    await p.goto(`${BASE}/cases`); await p.locator("main h1").first().waitFor({ timeout: 60_000 }); await p.waitForTimeout(300);
    const inCases = await p.title();
    await p.locator('header a[aria-label="Cases home"]').waitFor({ timeout: 30_000 });
    await p.evaluate(() => { history.pushState({}, "", "/home"); dispatchEvent(new PopStateEvent("popstate")); });
    await p.locator("[data-sign-in-card]").waitFor({ timeout: 60_000 }); await p.waitForTimeout(300);
    const after = await p.title();
    ok("BK-384 N4 pass (review I1): Cases → the staff Home gives the tab back the app's name, never \"ExpatReady · Cases\"", inCases === "ExpatReady · Cases" && after === "ExpatReady", { inCases, after });
    await p.context().close();
    const q = await tab({ actor: "user-A", staff: await firmToken() });
    await q.goto(`${BASE}/library/fields`); await q.locator("main h1").first().waitFor({ timeout: 60_000 }); await q.waitForTimeout(300);
    const inContent = await q.title();
    await q.locator('nav[aria-label="Studio"] a[href="/home"]').click();
    await q.locator("[data-home]").waitFor({ timeout: 60_000 }); await q.waitForTimeout(300);
    const left = await q.title();
    // QA-1314 (BASICS-SWEEP-NAV N2): the signed-in staff Home names its own tab now, "Home · ExpatReady"; still never "· Content".
    ok("BK-384 N4 pass (review I1): Content › Elsewhere › Staff home gives the tab the staff page's name, never \"· Content\"", inContent === "Fields · ExpatReady · Content" && left === "Home · ExpatReady", { inContent, left });
    await q.context().close();
  }
  ok("BK-384: no page error in any page walked", errs.length === 0, errs.slice(0, 3));
} finally {
  await browser.close();
}
process.exit(summary() ? 1 : 0);
