// NAV-HOME-FIX (R1.80; founder report via desk 3, 17 Dec; P-1045; review I2 and break M1, M2, m3 on #7525): the ways home
// that DEMO-READY's check (check_demo_ready_nav.ts) does not prove on their own.
//   1. Sales (Leads, Pipeline) signed in: the menu's Elsewhere links go to Home, Clients and Cases at 1440 px (side column)
//      and at 390 px (its own row named "Elsewhere", break m3), and a click on Cases opens the cases list.
//   2. Sales signed out: no Elsewhere links, and the logo keeps the Sales sign-in page (/front-office/leads).
//   3. The Studio logo follows the firm sign-in, not the simulated Studio person: signed in with any simulated person,
//      /home (break M1); not signed in, /content (break M2: never a sign-in card with no way back).
//   4. The side menu's "Work" heading is the menu's one /home link, highlighted (aria-current) on /home only.
//   5. Review I1: the logo's accessible name says where it goes: "ExpatReady home" when it opens /home, else "<area> home".
// Exits 1 on any miss, 0 when all hold, 2 when it cannot start. Clicks only, nothing saved; US$0, live AI off. Run from prototype/:
//   zsh studio/tools/isolated.sh navhome 4494 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_nav_home_fix_browser.ts 4494
import { chromium, type Browser, type Page } from "playwright";
import launchLib from "../acceptance/lib/launch-options.cjs";
import shell from "./lib/shell.cjs"; // UI-SHELL-TESTS: the shell's moving parts, read in one place
const { staffMenu, waitForStaffMenu } = shell;

const PORT = Number(process.argv[2] ?? 4494);
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`;
const r = await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: "sample-firm", actorId: "user-R", secondStep: true }) });
const token = ((await r.json().catch(() => ({}))) as { token?: string }).token;
if (!token) { console.log("STOP  local sign-in refused (start the copy with PLATFORM_IDENTITY=local)"); process.exit(2); }

let fails = 0;
const ok = (name: string, good: boolean, detail: unknown) => { if (!good) fails++; console.log(`${good ? "PASS" : "FAIL"}  ${name} — ${JSON.stringify(detail)}`); };
const path = (h: string | null) => (h ? new URL(h, BASE).pathname : null);
const browser: Browser = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
async function tab(width: number, signedIn: boolean, actor?: string): Promise<Page> {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1, reducedMotion: "reduce" });
  await ctx.addInitScript(([t, a]) => {
    if (a) localStorage.setItem("xr-actor", a);
    if (t) sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: t, expiresAt: Date.now() + 3_600_000 }));
  }, [signedIn ? token! : "", actor ?? ""] as const);
  return ctx.newPage();
}
const open = async (p: Page, to: string) => { await p.goto(`${BASE}${to}`); await p.locator("header").first().waitFor({ timeout: 60_000 }); await p.waitForTimeout(1500); };
const logo = (p: Page) => p.locator("header a[aria-label$=' home']").first().getAttribute("href").then(path).catch(() => null);
const WANT = ["/home", "/clients", "/cases"];
const label = (p: Page) => p.locator("header a[aria-label$=' home']").first().getAttribute("aria-label").catch(() => null);
const named = async (p: Page, where: string) => { const [h, l] = [await logo(p), await label(p)];
  ok(`5 ${where}: the logo's name says where it goes`, h === "/home" ? l === "ExpatReady home" : l !== "ExpatReady home" && !!l, { href: h, name: l }); };

// 1. Sales, signed in.
for (const width of [1440, 390]) {
  for (const to of ["/front-office/leads", "/front-office/pipeline"]) {
    const p = await tab(width, true); await open(p, to);
    const box = width < 768 ? 'nav[aria-label="Elsewhere"]' : 'nav[aria-label="Sales"]';
    const links = await p.locator(`${box} a[data-elsewhere-link]:visible`).evaluateAll((as) => as.map((a) => ({ text: (a.textContent ?? "").trim(), href: a.getAttribute("href") })));
    ok(`1 Sales ${to} @${width}: Elsewhere shows Home, Clients and Cases${width < 768 ? ", in its own row named Elsewhere" : " in the side menu"}`,
      JSON.stringify(links.map((l) => path(l.href))) === JSON.stringify(WANT) && JSON.stringify(links.map((l) => l.text)) === JSON.stringify(["Home", "Clients", "Cases"]), links);
    if (width < 768) {
      const inSales = await p.locator('nav[aria-label="Sales pages"] a[data-elsewhere-link]').count();
      ok(`1 Sales ${to} @${width}: no Elsewhere link is read as a Sales page (break m3)`, inSales === 0, { inSalesPages: inSales });
    }
    ok(`1 Sales ${to} @${width}: the logo opens /home`, (await logo(p)) === "/home", await logo(p));
    await named(p, `Sales ${to} @${width} signed in`);
    if (to === "/front-office/leads") {
      await p.locator(`${box} a[data-elsewhere-link="/cases"]:visible`).first().click(); await p.waitForTimeout(1500);
      ok(`1 Sales ${to} @${width}: a click on Elsewhere › Cases opens the cases list`, new URL(p.url()).pathname === "/cases", p.url().replace(BASE, ""));
    }
    await p.context().close();
  }
}
// 2. Sales, signed out.
{
  const p = await tab(1440, false); await open(p, "/front-office/leads");
  const n = await p.locator("a[data-elsewhere-link]").count();
  ok("2 Sales signed out: no Elsewhere links, and the logo keeps the Sales sign-in page", n === 0 && (await logo(p)) === "/front-office/leads", { links: n, logo: await logo(p) });
  await named(p, "Sales signed out");
  await p.context().close();
}
// 3. The Studio logo follows the firm sign-in, not the simulated Studio person.
for (const [signedIn, actor, want] of [[true, "user-A", "/home"], [true, "user-R", "/home"], [true, "user-O", "/home"], [false, "user-A", "/content"], [false, "user-B", "/content"]] as const) {
  const p = await tab(1440, signedIn, actor); await open(p, "/content");
  const got = await logo(p);
  ok(`3 Studio /content, ${signedIn ? "signed in" : "not signed in"}, simulated ${actor}: the logo opens ${want}${signedIn ? " (break M1)" : " (break M2)"}`, got === want, got);
  await named(p, `Studio ${signedIn ? "signed in" : "not signed in"} ${actor}`);
  await p.context().close();
}
// 4. The "Work" heading: the menu's one /home link, current on /home only.
for (const width of [1440, 390]) {
  for (const [to, current] of [["/home", true], ["/tasks", false]] as const) {
    const p = await tab(width, true); await open(p, to);
    // UI-4b: below 768 px the menu is in the phone drawer; waitForStaffMenu opens it ("Open menu") before reading.
    await waitForStaffMenu(p, 60_000, { narrow: width < 768 });
    const box = staffMenu(p, { narrow: width < 768 });
    await box.locator('nav[data-nav-group="work"]').first().waitFor({ timeout: 60_000 });
    const homes = await box.locator('a[href="/home"]').evaluateAll((as) => as.map((a) => ({ text: (a.textContent ?? "").trim(), current: a.getAttribute("aria-current") })));
    ok(`4 ${to} @${width}: the menu's one /home link is the "Work" heading${current ? ", marked current" : ", not marked current"}`,
      homes.length === 1 && homes[0].text === "Work" && (homes[0].current === "page") === current, homes);
    await p.context().close();
  }
}
await browser.close();
console.log(`${fails ? "FAIL" : "PASS"}  NAV-HOME-FIX: ${fails} miss(es)`);
process.exit(fails ? 1 : 0);
