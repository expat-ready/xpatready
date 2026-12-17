// DEMO-READY (founder ask via desk 3, 17 Dec 07:4x IST; qa report qa/reports/demo-ready-2026-12-17.md): "Work" and the
// ExpatReady logo must take the firm Owner to the ExpatReady home (/home) from every staff area the guided tours show.
// For each area page: the header's brand link (aria-label "… home") resolves to /home and a click lands on /home; every
// link named "Work" (crumb or menu) does the same; the side menu's "Work" group heading is a link to /home (a person
// clicks the word they see). Exits 1 on any miss (the bug), 0 when all hold, 2 when it cannot start.
// Walked on an isolated copy with the local sign-in (never :4400), as the Sample firm's Owner (user-R); clicks only,
// nothing saved; US$0, no model call, live AI off. Screenshots (deviceScaleFactor 1, git-ignored) in
// product/qa/reports/demo-ready-2026-12-17/. Run from prototype/:
//   zsh studio/tools/isolated.sh demoready 4461 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_demo_ready_nav.ts 4461
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium, type Page } from "playwright";
import launchLib from "../acceptance/lib/launch-options.cjs";

const PORT = Number(process.argv[2] ?? 4461);
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`;
const SHOTS = join(import.meta.dirname, "..", "..", "..", "product", "qa", "reports", "demo-ready-2026-12-17"); mkdirSync(SHOTS, { recursive: true });
const HOME = "/home";

const r = await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: "sample-firm", actorId: "user-R", secondStep: true }) });
const token = ((await r.json().catch(() => ({}))) as { token?: string }).token;
if (!token) { console.log("STOP  local sign-in refused (start the copy with PLATFORM_IDENTITY=local)"); process.exit(2); }

// The areas the six tours open (Console is our own staff's plane, not the Owner's: its own home /system is right there).
const AREAS: [string, string][] = [["Home", "/home"], ["Prospects (Work)", "/front-office/pipeline"], ["Bookings (Work)", "/front-office/bookings"],
  ["Leads / Sales (Work)", "/front-office/leads"], ["Clients", "/clients"], ["Cases list", "/cases"],
  ["Studio / set-up", "/content"], ["Settings", "/platform/settings"]];

const browser = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, colorScheme: "light", reducedMotion: "reduce" });
await ctx.addInitScript((t) => sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: t, expiresAt: Date.now() + 3_600_000 })), token);
const p: Page = await ctx.newPage();
// The case page: the first case the Cases list links to (a click, as a person would).
await p.goto(`${BASE}/cases`); await p.locator("main a[href^='/cases/']").first().waitFor({ timeout: 60_000 }).catch(() => {});
const caseHref = await p.locator("main a[href^='/cases/']").first().getAttribute("href").catch(() => null);
if (caseHref) AREAS.splice(6, 0, ["Case page", new URL(caseHref, BASE).pathname]); else console.log("INFO  no case link on /cases: the case page is not walked");
const path = (h: string | null) => (h ? new URL(h, BASE).pathname : "(none)");
let fails = 0;
const row = (good: boolean, line: string) => { if (!good) fails++; console.log(`${good ? "PASS" : "FAIL"}  ${line}`); };
const open = async (to: string) => { await p.goto(`${BASE}${to}`); await p.locator("header").first().waitFor({ timeout: 60_000 }); await p.waitForTimeout(1500); };

for (const [name, to] of AREAS) {
  await open(to);
  const slug = name.toLowerCase().replace(/[^a-z]+/g, "-").replace(/-$/, "");
  await p.screenshot({ path: join(SHOTS, `nav-${slug}.png`) });
  const logo = p.locator("header a[aria-label$=' home']").first();
  const href = (await logo.count()) ? await logo.getAttribute("href") : null;
  let landed = "(no link)";
  if (href) { await logo.click(); await p.waitForTimeout(1200); landed = new URL(p.url()).pathname; }
  row(path(href) === HOME && landed === HOME, `${name} ${to}: the ExpatReady logo links to ${path(href)} and a click opens ${landed} (want ${HOME})`);
  await open(to);
  const works = await p.locator("a", { hasText: /^\s*Work\s*$/ }).evaluateAll((as) => as.map((a) => (a as HTMLAnchorElement).getAttribute("href")));
  // The side menu's group heading "Work" (the first line of the Work group): a link, or plain words.
  const heads = await p.locator('nav[data-nav-group="work"]').evaluateAll((ns) => ns.map((n) => {
    const first = n.firstElementChild; return first ? { tag: first.tagName, text: (first.textContent ?? "").trim(), href: first.getAttribute("href") } : null; }));
  const head = (heads as ({ tag: string; text: string; href: string | null } | null)[]).find((h) => h?.text === "Work") ?? null;
  if (head) row(head.tag === "A" && path(head.href) === HOME, `${name} ${to}: the side menu's "Work" heading is ${head.tag === "A" ? `a link to ${path(head.href)}` : "plain words, not a link (a click opens nothing)"} (want a link to ${HOME})`);
  for (const h of works) row(path(h) === HOME, `${name} ${to}: a "Work" link (crumb) goes to ${path(h)} (want ${HOME})`);
  const homeLinks = await p.locator(`a[href="${HOME}"]`).count();
  if (!head && !works.length) row(homeLinks > 0, `${name} ${to}: no "Work" here (no staff side menu, no Work crumb); links to ${HOME} on the page: ${homeLinks}`);
}
await browser.close();
console.log(`${fails ? "FAIL" : "PASS"}  DEMO-READY nav: ${fails} miss(es)`);
process.exit(fails ? 1 : 0);
