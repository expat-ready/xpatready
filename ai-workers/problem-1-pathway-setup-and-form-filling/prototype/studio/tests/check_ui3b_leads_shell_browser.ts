// UI-3b (UI-SHELL-POLISH, R1.80; concept product/screens/UI-SHELL-POLISH/concept.md §2 "Leads stays in the one shell", §8
// row UI-3 "Leads keeps the staff menu", §11.5 F1): Leads, Prospects and Bookings open inside the staff shell, walked as the
// Sample firm's Owner with recording on (the film's view), on an isolated copy (never :4400). Done-when, as the checks below:
//   L1 at 1440, on Leads, Pipeline (the menu's Prospects) and Bookings: the side column is the staff menu ([data-staff-menu])
//      with Home (the Work heading) and Cases, Leads and Prospects among its entries;
//   L2 the header names the firm (the Sample firm's name), never "Sales" or "Bookings";
//   L3 the area's own pages sit beside the page: Sales' menu (Unassigned leads or People to merge, Message many (its sends),
//      Retainer templates, Lead assignment) on Leads; Bookings' (Calendar, Booking types, Timings) on Bookings;
//   L4 at 390 the staff menu's rows are there (Cases reachable) and the header names the firm; no sideways scroll;
//   L5 a click on Cases from Leads opens the cases list in the same shell;
//   L7 (break M1) at 768 and 1024 the area's menu sits above the page, the page keeps the window less the staff column
//      and there is no sideways scroll; at 1440 the menu sits beside it;
//   L6 axe-core (WCAG 2.0/2.1/2.2 A and AA): 0 serious or critical on each page at 1440 and 390.
//   Fail side: on origin/main (the Sales frame) L1, L2 and L5 fail: its header reads "Sales" and it has no staff menu.
// Sample firm and Sample staff only; US$0, no model call, live AI off. Shots (deviceScaleFactor 1) to SHOTS if set.
//   zsh studio/tools/isolated.sh screens_ui3b 4461 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_ui3b_leads_shell_browser.ts 4461
import { createRequire } from "node:module";
import { chromium, type Browser, type Page } from "playwright";
import { recorder } from "./runtime/api.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
import shell from "./lib/shell.cjs";   // UI-4b: below 768 px the staff menu's rows are in the phone drawer
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const PORT = Number(process.argv[2] ?? 4461);
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`, OWNER = "representative@sample-firm.example.com";   // the Sample firm's Owner (Sample)
const { ok, summary } = recorder();
const PAGES = [["Leads", "/front-office/leads", "Sales"], ["Pipeline", "/front-office/pipeline", "Sales"], ["Bookings", "/front-office/bookings", "Bookings"]] as const;

async function signedIn(b: Browser, width: number) {
  const c = await b.newContext({ viewport: { width, height: width > 500 ? 900 : 844 }, deviceScaleFactor: 1 });
  await c.addInitScript({ content: "window.__name = (f) => f;" });   // tsx names the helpers inside page.evaluate with __name
  const p = await c.newPage();
  await p.goto(`${BASE}/account`, { waitUntil: "networkidle" });
  await p.getByLabel("Firm key").fill("sample-firm"); await p.getByLabel("Work email").fill(OWNER);
  await p.getByRole("button", { name: "Sign in", exact: true }).click();
  await p.getByLabel("Firm key").waitFor({ state: "detached", timeout: 20_000 });
  await p.goto(`${BASE}/home?recording=on`, { waitUntil: "networkidle" });
  return { c, p };
}
async function open(p: Page, path: string) {
  await p.goto(BASE + path, { waitUntil: "networkidle" });
  await p.locator("main h1").first().waitFor({ timeout: 20_000 });
}
const firmName = async (p: Page) => (await p.locator("[data-area-name]:visible, [data-area-name-phone]:visible").first().textContent().catch(() => null))?.trim() ?? "";
const links = (p: Page, box: string) => p.locator(`${box} a:visible`).evaluateAll((as) => as.map((a) => ({ text: (a.textContent ?? "").trim(), href: a.getAttribute("href") })));

async function main() {
  const b = await chromium.launch(launchLib.launchOptions());
  try {
    // The firm's name as Home's header shows it: the name every staff page should carry.
    const wide = await signedIn(b, 1440), p = wide.p;
    await open(p, "/home"); const firm = await firmName(p);
    ok("UI-3b setup: Home names the firm in the header", !!firm && firm !== "Sales" && firm !== "Bookings", firm);
    for (const [name, path, area] of PAGES) {
      await open(p, path);
      const menu = await links(p, "[data-staff-menu]");
      const hrefs = menu.map((l) => l.href);
      ok(`UI-3b L1: ${name} at 1440: the side column is the staff menu, with Home, Leads, Prospects and Cases`,
        ["/home", "/front-office/leads", "/front-office/pipeline", "/cases"].every((h) => hrefs.includes(h)), hrefs);
      const head = await firmName(p);
      ok(`UI-3b L2: ${name} at 1440: the header names the firm ("${firm}"), not "${area}"`, head === firm, head);
      const own = await links(p, `[data-area-menu="${area}"] nav[aria-label="${area}"]`);
      const words = own.map((l) => l.text).join(" | ");
      ok(`UI-3b L3: ${name} at 1440: ${area}' own pages sit in a menu beside the page`, area === "Sales"
        ? ["Message many", "Retainer templates", "Lead assignment"].every((w) => words.includes(w)) && /People to merge|Unassigned leads/.test(words)
        : ["Calendar", "Booking types", "Timings"].every((w) => words.includes(w)), words);
      if (name === "Leads") {
        // UI-1b (#7785): one trail, without the area's word ("Sales") or the page itself, so Sales' first page has none; the title names it
        const crumb = (await p.locator("[data-page-crumbs]").allInnerTexts()).join(" ").replace(/\s+/g, " ").trim();
        const h1 = (await p.locator("main h1").first().innerText().catch(() => "")).trim();
        ok("UI-3b L1: Leads is titled Leads, and no trail repeats Sales or Leads (UI-1b's single trail)", h1 === "Leads" && !/\b(Sales|Leads)\b/.test(crumb), { h1, crumb });
        // A link in the area's menu opens like the staff menu's (data-workspace-open="menu": the view tab, never the record's tab)
        ok("UI-3b L8: the Sales menu opens its links like the staff menu", (await p.locator('[data-area-menu="Sales"] [data-workspace-open="menu"] nav[aria-label="Sales"]').count()) === 1);
      }
      const axe = await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
      const bad = axe.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
      ok(`UI-3b L6: ${name} at 1440: axe finds 0 serious or critical`, bad.length === 0, bad.map((v) => `${v.id}: ${v.nodes.length}`));
      if (process.env.SHOTS) await p.screenshot({ path: `${process.env.SHOTS}/ui3b-${name.toLowerCase()}-1440.png` });
    }
    // L5: from Leads, Cases in the staff menu opens the cases list in the same shell.
    await open(p, "/front-office/leads");
    const cases = p.locator('[data-staff-menu] a[href="/cases"]');
    if (await cases.count()) { await cases.click(); await p.waitForURL(/\/cases$/, { timeout: 20_000 }); await p.locator("main h1").first().waitFor({ timeout: 20_000 }); }
    ok("UI-3b L5: Cases from Leads' staff menu opens the cases list, the firm still named", /\/cases$/.test(p.url()) && (await firmName(p)) === firm && (await p.locator("[data-staff-menu]").count()) === 1, p.url());
    // L7 (break M1): from 768 to 1279 px the area's menu sits above the page, never beside it, so the page keeps its width
    // beside the staff column (at 1024: 1024 - 248 - the gutters); from 1280 it sits beside the page, as the hub's.
    for (const [name, path, area] of PAGES) {
      for (const w of [768, 1024, 1440]) {
        await p.setViewportSize({ width: w, height: 900 }); await open(p, path);
        const box = await p.evaluate((a) => { const m = document.querySelector(`[data-area-menu="${a}"] > [data-workspace-open] > nav`), pg = document.querySelector(`[data-area-menu="${a}"] > div:last-child`);
          if (!m || !pg) return null; const mr = m.getBoundingClientRect(), pr = pg.getBoundingClientRect(); return { page: Math.round(pr.width), menuBottom: Math.round(mr.bottom), pageTop: Math.round(pr.top), menuRight: Math.round(mr.right), pageLeft: Math.round(pr.left) }; }, area);
        // Below 1280 the page has the window less the 248 px staff column and at most 2 x 32 px of gutter (768: 456, 1024: 712).
        const sideways = await p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        ok(w < 1280 ? `UI-3b L7 (break M1): ${name} at ${w}: ${area}' menu sits above the page, which keeps the window's width less the staff column, and no sideways scroll` : `UI-3b L7: ${name} at ${w}: ${area}' menu sits beside the page`,
          !!box && (w < 1280 ? box.menuBottom <= box.pageTop + 1 && box.page >= w - 248 - 64 && sideways <= 1 : box.menuRight <= box.pageLeft), { ...box, sideways });
      }
    }
    await wide.c.close();

    const narrow = await signedIn(b, 390), q = narrow.p;
    for (const [name, path, area] of PAGES) {
      await open(q, path);
      // UI-4b (#7786): at 390 the rows are the phone drawer's content; "Open menu" opens it, and it is closed again for the rest.
      await shell.openPhoneMenu(q);
      const rows = await links(q, "[data-staff-menu-small]");
      await shell.closePhoneMenu(q);
      ok(`UI-3b L4: ${name} at 390: the staff menu's rows are there, Cases and Home among them`, ["/cases", "/home"].every((h) => rows.some((l) => l.href === h)), rows.map((l) => l.href));
      const head = await firmName(q);
      ok(`UI-3b L4: ${name} at 390: the header names the firm, not "${area}"`, head === firm, head);
      const wide390 = await q.evaluate(() => document.documentElement.scrollWidth);
      ok(`UI-3b L4: ${name} at 390: no sideways scroll`, wide390 <= 390, wide390);
      const axe = await new AxeBuilder({ page: q }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
      const bad = axe.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
      ok(`UI-3b L6: ${name} at 390: axe finds 0 serious or critical`, bad.length === 0, bad.map((v) => `${v.id}: ${v.nodes.length}`));
      if (process.env.SHOTS) await q.screenshot({ path: `${process.env.SHOTS}/ui3b-${name.toLowerCase()}-390.png` });
    }
    await narrow.c.close();
  } finally { await b.close(); }
  process.exit(summary() ? 1 : 0);
}
void main();
