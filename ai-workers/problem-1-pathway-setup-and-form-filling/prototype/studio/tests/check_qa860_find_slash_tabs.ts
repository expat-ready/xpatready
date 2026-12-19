// QA-860 (R1.102 "find a person or case", PF-30s BR-1: "/" opens the top bar's find box from anywhere), with PF-31's
// workspace tabs: a page moved away from stays mounted in its hidden tab, its box out of the document. Only the shown
// tab's find box may listen for "/"; a hidden tab's listener would take the key first, prevent its default and focus
// nothing (the bug: "/" did nothing on Home after Account). Walked in a browser like a person, 1440 px, sample firm:
//   T1 signed in on the sign-in card (/account), "/" focuses the find box; Escape
//   T2 Home from the menu (no reload), click the page, "/" focuses Home's find box (FAILS without the hidden-tab cleanup)
//   T3 back to the Account tab by the menu, "/" focuses that tab's box again (its listener is back when it is shown)
//   T3s (UI-10: only records are tabs) Leads from the menu, a lead opened from the list in its own tab, "/" focuses its box
//   T4 "/" typed in another text field stays in that field (BR-1's fail side still holds)
// US$0, no model call, never :4400. Usage, from prototype/:
//   zsh studio/tools/isolated.sh screens_qa860 4475 start PLATFORM_IDENTITY=local && tsx studio/tests/check_qa860_find_slash_tabs.ts 4475 xr_studio_screens_qa860
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { chromium, type Page } from "playwright";
import launchLib from "../acceptance/lib/launch-options.cjs";
import shell from "./lib/shell.cjs"; // UI-SHELL-TESTS: the shell's moving parts, read in one place
const { openAccountSection } = shell;

const PORT = Number(process.argv[2] ?? 4475), DB = process.argv[3] ?? "xr_studio_screens_qa860", BASE = `http://localhost:${PORT}`;
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
const PSQL = existsSync("/opt/homebrew/opt/postgresql@18/bin/psql") ? "/opt/homebrew/opt/postgresql@18/bin/psql" : "psql";
const sql = (q: string) => execFileSync(PSQL, [`postgresql://xr_studio@127.0.0.1:54329/${DB}`, "-Atc", q], { encoding: "utf8" }).trim().split("\n")[0] ?? "";
let fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (!c) fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 300)}` : ""}`); };

/** Like a person: click an empty part of the page, press "/", and say where the focus is. */
const slash = async (p: Page) => {
  await p.locator("main").click({ position: { x: 600, y: 400 } });
  await p.keyboard.press("/");
  // Waits for the focus to reach the box (at most 3 s), never a fixed sleep; a box that never takes it is a FAIL below.
  await p.waitForFunction(() => !!document.activeElement?.hasAttribute("data-find-input"), undefined, { timeout: 3_000 }).catch(() => "not focused");
  return p.evaluate(() => ({ inBox: !!document.activeElement?.hasAttribute("data-find-input"), active: document.activeElement?.tagName ?? "" }));
};

const email = sql("select email from platform_staff where actor_id = 'user-O'");
if (!email) { console.log("FAIL  setup: the sample firm's Owner (user-O) has no email"); process.exit(1); }
const browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
try {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce", colorScheme: "light" });
  const p = await ctx.newPage();
  const errors: string[] = []; p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(`${BASE}/account`);
  await p.getByLabel("Firm key").fill("sample-firm"); await p.getByLabel("Work email").fill(email); await p.getByRole("button", { name: "Sign in", exact: true }).click();
  await p.getByLabel("Firm key").waitFor({ state: "detached", timeout: 20_000 });
  await p.locator("[data-find-input]").waitFor({ timeout: 30_000 });

  const t1 = await slash(p); await p.keyboard.press("Escape");
  ok("QA-860 T1 (R1.102 BR-1): signed in on /account, \"/\" focuses the find box", t1.inBox, t1);

  await openAccountSection(p, "/home");
  await p.waitForURL(/\/home$/, { timeout: 20_000 }); await p.locator("[data-find-input]").waitFor({ state: "visible", timeout: 30_000 });
  const t2 = await slash(p); await p.keyboard.press("Escape");
  ok("QA-860 T2 (R1.102 BR-1): after Home from the menu (no reload), \"/\" focuses Home's find box", t2.inBox, t2);

  await openAccountSection(p, "/account");
  await p.waitForURL(/\/account$/, { timeout: 20_000 }); await p.locator("[data-find-input]").waitFor({ state: "visible", timeout: 30_000 });
  const t3 = await slash(p); await p.keyboard.press("Escape");
  ok("QA-860 T3 (R1.102 BR-1): back on the Account tab by the menu, \"/\" focuses its find box again", t3.inBox, t3);

  // UI-10 (P-1063): only a record opens a tab, so the hidden tab is the view: Leads from the menu, a lead opened from the
  // list (its own tab; the list stays mounted, hidden), then the list again from the row's way back, "/" in each.
  // A fresh copy has no lead: one is made through the API with this page's own session (the Owner's), so the list shows it.
  const made = await p.evaluate(async () => { const t = (JSON.parse(sessionStorage.getItem("xr-staff-session") ?? "{}") as { token?: string }).token;
    const r = await fetch("/api/front-office/leads", { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${t}` }, body: JSON.stringify({ requestId: crypto.randomUUID(), source: "Phone call", givenNames: "Slash", familyName: "Sample", email: `slash${Date.now()}@qa860.example`, confirmedNew: true }) });
    return r.status; });
  ok("QA-860 set-up: a lead made for T3s", made === 201 || made === 200, made);
  await p.locator('a[data-work-link="/front-office/leads"]:visible').first().click();
  await p.waitForURL(/\/front-office\/leads$/, { timeout: 20_000 });
  await p.locator('[data-chip="all"]').click().catch(() => undefined);   // every lead, not only the Owner's own
  const lead = p.locator('main a[href^="/front-office/leads/"]').first(); await lead.waitFor({ timeout: 30_000 });
  const leadAt = (await lead.getAttribute("href")) ?? ""; await lead.click();
  await p.waitForURL((u) => u.pathname === leadAt, { timeout: 20_000 }); await p.locator("[data-ws-strip] [data-ws-tab]").first().waitFor({ timeout: 20_000 });
  await p.locator("[data-find-input]").waitFor({ state: "visible", timeout: 30_000 });
  const t3s = await slash(p); await p.keyboard.press("Escape");
  ok("QA-860 T3s (R1.102 BR-1): on a lead's own tab (the list hidden behind it), \"/\" focuses its find box", t3s.inBox, t3s);

  // The other field lives in a fixed box on <body>, outside anything React renders: since routes load lazily (ADOPT-04,
  // #6866) the route can remount <main> after T3s, and a field put inside <main> was dropped (TimeoutError at #qa860-other).
  // The "/" listener is on the document, so a field on <body> still tests BR-1's fail side.
  await p.evaluate(() => { const box = document.createElement("div"); box.id = "qa860-other-box"; box.style.cssText = "position:fixed;left:8px;bottom:8px;z-index:2147483647"; const i = document.createElement("input"); i.id = "qa860-other"; i.setAttribute("aria-label", "Other field"); box.append(i); document.body.append(box); });
  await p.locator("#qa860-other").focus(); await p.keyboard.press("/");
  const t4 = { value: await p.locator("#qa860-other").inputValue(), inBox: await p.evaluate(() => !!document.activeElement?.hasAttribute("data-find-input")) };
  ok("QA-860 T4 (R1.102 BR-1 fail side): \"/\" typed in another text field stays in that field", t4.value === "/" && !t4.inBox, t4);

  await p.evaluate(() => document.getElementById("qa860-other-box")?.remove());
  ok("QA-860: no page error", errors.length === 0, errors);
} finally { await browser.close(); }
process.exit(fail ? 1 : 0);
