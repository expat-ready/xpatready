// IR-12 (concept screens/IR-12 §3, §6; Lead 52's answers Q1-Q3; P-942): the front door at `/`, Content's home at
// `/content`, one not-found page and one error page. In a real browser on an isolated copy, at 1440, 1024 and 400 px:
// BR-1 where `/` goes for each kind of visitor (fresh, firm staff session, the signed-in mark alone, a Content person, a
// case person, an unknown stored person) and the query kept on the hand-over; BR-3 the landing makes no /api/ request;
// BR-4 every Content address still opens Content, a fresh browser at /content is the Configuration author (BR-1b);
// BR-6 the not-found page signed out, signed in and inside Content; BR-7 the Local-only /_throw shows the error page and is
// the not-found page where /api/demo is not served; axe-core WCAG 2.2 A/AA on the landing, not-found and error pages.
// Mutation (the PR body): BR-1's firm-session branch removed → "a firm staff session at / lands on /home" fails.
// Sample firms; live AI off, US$0, no model or vendor call.
//   zsh studio/tools/isolated.sh screens_ir12 4441 start PLATFORM_IDENTITY=local && tsx studio/tests/check_ir12_front_door_browser.ts 4441 xr_studio_screens_ir12
import "reflect-metadata";
import { randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { chromium, type BrowserContext, type Page } from "playwright";
import { seedSampleFirms } from "../api/src/platform/seed-sample-firms.ts";
import { CARDS, HERO } from "../web/src/modules/front-door/claims.ts";
import { client, recorder } from "./runtime/api.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
import shell from "./lib/shell.cjs"; // UI-SHELL-TESTS: the shell's moving parts, read in one place
const { whereLine } = shell;
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const PORT = Number(process.argv[2]), DBNAME = process.argv[3] ?? "";
if (!PORT || !/^xr_studio_[a-z0-9_]+$/.test(DBNAME)) { console.log("usage: <port of an isolated copy, never 4400> <its database, xr_studio_<name>>"); process.exit(2); }
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo"); process.exit(2); }
const BASE = `http://localhost:${PORT}`;
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => rawSql(q).split("\n")[0].trim();
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

// ------------------------------------------------------------------------------------------------ setup (Sample)
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });
await seedSampleFirms(db);
await db.$disconnect();
const ownerEmail = sql(`select email from platform_staff where actor_id = 'user-R'`);
const session = await (await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: "sample-firm", email: ownerEmail, secondStep: true }) })).json() as { token?: string };
if (!session.token) { console.error("STOP  setup: the local sign-in is missing (start the copy with PLATFORM_IDENTITY=local)"); process.exit(2); }

const browser = await chromium.launch(launchLib.chromiumOptions());
const errors: string[] = [];
type Held = { actor?: string; staff?: boolean; mark?: boolean; width?: number };
async function open(h: Held = {}): Promise<{ ctx: BrowserContext; p: Page; api: string[] }> {
  const ctx = await browser.newContext({ viewport: { width: h.width ?? 1440, height: 900 }, colorScheme: "light", reducedMotion: "reduce" });
  await ctx.addInitScript(([actor, tok, mark]) => {
    if (actor) localStorage.setItem("xr-actor", actor);
    if (tok) sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: tok, expiresAt: Date.now() + 3_600_000 }));
    if (mark) localStorage.setItem("xr-staff-signed-in", "ir12-mark");
  }, [h.actor ?? "", h.staff ? session.token! : "", h.mark ? "1" : ""] as const);
  const p = await ctx.newPage(), api: string[] = [];
  p.on("request", (r) => { const u = new URL(r.url()); if (u.pathname.startsWith("/api/")) api.push(u.pathname); });
  p.on("pageerror", (e) => { if (!/IR-12: the Local-only \/_throw page fails on purpose/.test(e.message)) errors.push(e.message); });
  return { ctx, p, api };
}
const path = (p: Page) => { const u = new URL(p.url()); return u.pathname + u.search; };
const settle = async (p: Page, url: string, want: (u: URL) => boolean) => { await p.goto(`${BASE}${url}`); await p.waitForURL(want, { timeout: 15_000 }).catch(() => undefined); await p.waitForLoadState("networkidle").catch(() => undefined); };

// ------------------------------------------------------------------------------------------------ BR-1, BR-3: the landing
for (const width of [1440, 1024, 400]) {
  const { ctx, p, api } = await open({ width });
  await p.goto(`${BASE}/`);
  const door = await p.locator("[data-front-door]").waitFor({ timeout: 15_000 }).then(() => true, () => false);
  await p.waitForLoadState("networkidle");
  ok(`IR-12 BR-1 pass (${width} px): a fresh browser at / sees the landing page, the address stays /`, door && path(p) === "/", path(p));
  if (width === 1440) {
    ok("IR-12 §4 pass: the H1 and the hero line are the claims file's words", (await p.getByRole("heading", { level: 1 }).innerText()).trim() === HERO.title && (await p.locator("body").innerText()).includes(HERO.words));
    const cards = await p.locator("[data-door-card]").allInnerTexts();
    ok("IR-12 §4 pass: the four cards, in order, with the claims file's words", cards.length === 4 && CARDS.every((c, i) => cards[i]?.includes(c.title!) && cards[i]?.includes(c.words)), cards.map((c) => c.slice(0, 40)));
    ok("IR-12 BR-3 pass: the landing makes no /api/ request (it opens with the API down)", api.length === 0, api);
    ok("IR-12 §4 pass: Start free trial → /sign-up, See pricing and Pricing → /pricing, Sign in → /home", await p.locator('[data-door-trial="hero"]').getAttribute("href") === "/sign-up" && await p.getByRole("link", { name: "See pricing" }).getAttribute("href") === "/pricing" && await p.locator("[data-door-sign-in]").getAttribute("href") === "/home");
    ok("IR-12 §4 pass: the site footer (IR-13) and the note \"Unconfirmed: no counsel\"", await p.locator("[data-public-footer]").count() === 1 && (await p.locator("body").innerText()).includes("Unconfirmed: no counsel"));
    ok("IR-12 BR-8 (Lead 52): no demo link on the landing until IR-1 lands", await p.locator("[data-door-demo]").count() === 0 && !(await p.locator("body").innerText()).includes("choose a simulated person"));
    ok("IR-12: the browser tab names the product", (await p.title()).startsWith("ExpatReady"), await p.title());
    await p.keyboard.press("Tab"); let reached = false;
    for (let i = 0; i < 12 && !reached; i++) { reached = await p.evaluate(() => document.activeElement?.getAttribute("data-door-trial") === "hero"); if (!reached) await p.keyboard.press("Tab"); }
    ok("IR-12 BIC-20 pass: the keyboard reaches the hero's Start free trial", reached);
    const axe = await new AxeBuilder({ page: p }).withTags(TAGS).analyze();
    ok("IR-12 BIC-20 pass: the landing has no axe-core (WCAG 2.2 A/AA) violation", axe.violations.length === 0, axe.violations.map((v) => `${v.id}: ${v.nodes.map((x) => x.target.join(" ")).join(", ")}`));
    // BR-3 fail side: the request watch does see an /api/ call when a page makes one (Content asks for the session).
    await settle(p, "/content", (u) => u.pathname === "/content");
    ok("IR-12 BR-3 fail side: the same watch sees Content's /api/ requests (the landing's zero is not a blind spot)", api.length > 0, api.slice(0, 3));
  } else {
    const wide = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    ok(`IR-12 BIC-20 pass (${width} px): no sideways scroll`, wide <= 1, wide);
  }
  await ctx.close();
}

// ------------------------------------------------------------------------------------------------ BR-1: signed-in hand-overs
const cases: { name: string; held: Held; url: string; want: string }[] = [
  { name: "a firm staff session at / lands on /home", held: { staff: true }, url: "/", want: "/home" },
  { name: "M1: only the signed-in mark (no token yet) at / goes to /home, never the landing", held: { mark: true }, url: "/", want: "/home" },
  { name: "m5: a firm session and a Content person: / opens /home", held: { staff: true, actor: "user-A" }, url: "/", want: "/home" },
  { name: "BR-5: a Content person's old root link opens /content", held: { actor: "user-A" }, url: "/", want: "/content" },
  { name: "BR-1: the query is kept on the hand-over (/?q=visa → /content?q=visa)", held: { actor: "user-A" }, url: "/?q=visa", want: "/content?q=visa" },
  { name: "BR-1: a case person at / goes to /cases", held: { actor: "user-O" }, url: "/", want: "/cases" },
  { name: "M2: an unknown stored person at / goes to /sign-in?unknown=1", held: { actor: "user-Z" }, url: "/", want: "/sign-in?unknown=1" },
];
for (const c of cases) {
  const { ctx, p } = await open(c.held);
  await settle(p, c.url, (u) => u.pathname + u.search === c.want);
  ok(`IR-12 BR-1 pass: ${c.name}`, path(p) === c.want && await p.locator("[data-front-door]").count() === 0, path(p));
  if (c.want === "/content") {
    ok("IR-12 BR-5: Back never returns to / (the hand-over replaced it)", await p.evaluate(() => history.length) <= 2);
  }
  await ctx.close();
}

// ------------------------------------------------------------------------------------------------ BR-5 m2: kept tabs
// Review I3(a): a Content person whose kept tabs are Content and `/` (shown) opens `/`: the `/` tab hands over
// to the tab already at /content, leaving one open item, never a second /content tab (Navigate replace would leave two).
const KEPT = "xr.workspace.v1:local";
const keptTabs = async (p: Page) => p.evaluate((k) => ((JSON.parse(sessionStorage.getItem(k) ?? "null") as { tabs?: { path: string }[] } | null)?.tabs ?? []).map((t) => t.path), KEPT);
{
  const { ctx, p } = await open({ actor: "user-A" });
  await ctx.addInitScript((k) => { if (!sessionStorage.getItem("ir12-seeded")) { sessionStorage.setItem("ir12-seeded", "1"); sessionStorage.setItem(k, JSON.stringify({ tabs: [{ id: "irA", path: "/content", title: "Content" }, { id: "irB", path: "/", title: "Home" }], active: "irB" })); } }, KEPT);
  await settle(p, "/", (u) => u.pathname === "/content");
  await p.waitForTimeout(500);
  const kept = await keptTabs(p);
  ok("IR-12 BR-5 m2 pass: kept tabs [/content, / shown] → one open item, at /content (no ghost tab)", path(p) === "/content" && kept.length === 1 && kept[0] === "/content" && await p.locator('[data-ws-tab="irB"]').count() === 0 && await p.locator("[data-ws-tab]").count() <= 1, { at: path(p), kept, live: await p.locator("[data-ws-tab]").count() });
  // Fail side: the same seed with no /content tab keeps two items only when they are different pages (the `/` tab moves).
  await ctx.close();
}

// Break m4: the author with no stored person and a kept Content tab opens `/`: the landing, and `/` is never kept as a tab.
{
  const { ctx, p } = await open();
  await ctx.addInitScript((k) => { if (!sessionStorage.getItem("ir12-seeded")) { sessionStorage.setItem("ir12-seeded", "1"); sessionStorage.setItem(k, JSON.stringify({ tabs: [{ id: "irA", path: "/structure", title: "Program structure" }], active: "irA" })); } }, KEPT);
  await settle(p, "/", (u) => u.pathname === "/");
  const door = await p.locator("[data-front-door]").waitFor({ timeout: 15_000 }).then(() => true, () => false);
  await p.waitForTimeout(500);
  const kept = await keptTabs(p);
  ok("IR-12 BR-3 pass (break m4): the landing shows, the kept Content tab is not taken over, and `/` is never a kept tab", door && kept.includes("/structure") && !kept.includes("/"), kept);
  await ctx.close();
}

// Review I3(b), BR-7: a failing page stays in its place. UI-10 (P-1063): only records are tabs, so Content and /_throw are no
// longer two tabs: a list kept before UI-10 with both loads as one view (Content), and /_throw opened from Content shows the
// error page there; Back gives Content again with its search (kept in the address) and no error page, without a reload.
{
  const { ctx, p } = await open({ actor: "user-A" });
  await ctx.addInitScript((k) => { if (!sessionStorage.getItem("ir12-seeded")) { sessionStorage.setItem("ir12-seeded", "1"); sessionStorage.setItem(k, JSON.stringify({ tabs: [{ id: "irA", path: "/content", title: "Content" }, { id: "irT", path: "/_throw", title: "Fails" }], active: "irA" })); } }, KEPT);
  await settle(p, "/content", (u) => u.pathname === "/content");
  const box = p.getByPlaceholder("Search names, forms, documents");
  await box.waitFor({ timeout: 15_000 }); await box.fill("kept words ir12");
  await p.waitForURL((u) => u.searchParams.get("q") === "kept words ir12", { timeout: 15_000 }).catch(() => undefined);   // the list keeps its search in the address
  await p.waitForTimeout(300);
  const kept = await keptTabs(p);
  ok("IR-12 BR-7 (UI-10): a list kept with Content and /_throw loads as one view, Content, with no error page", kept.length === 1 && kept[0].startsWith("/content") && await p.locator("[data-error-page]").count() === 0 && await p.locator("[data-ws-tab]").count() === 0, kept);
  await p.evaluate(() => { (window as unknown as { __ir12?: number }).__ir12 = 1; });
  await p.evaluate(() => { history.pushState(null, "", "/_throw"); dispatchEvent(new PopStateEvent("popstate")); });   // an in-app move, as a link inside the page makes
  const failed = await p.locator("[data-error-page]").waitFor({ timeout: 15_000 }).then(() => true, () => false);
  await p.goBack(); await p.waitForURL((u) => u.pathname === "/content", { timeout: 15_000 }).catch(() => undefined);
  const same = await p.evaluate(() => (window as unknown as { __ir12?: number }).__ir12 === 1);   // no reload on the way
  await p.getByPlaceholder("Search names, forms, documents").waitFor({ timeout: 15_000 }).catch(() => undefined); await p.waitForTimeout(300);
  ok("IR-12 BR-7 pass: the error page in its place, then Back gives Content with its search and no error page, without a reload", failed && same && await p.getByPlaceholder("Search names, forms, documents").inputValue() === "kept words ir12" && await p.locator("[data-error-page]").count() === 0);
  await ctx.close();
}
// Review I3 on c2f59a7 (UI-10): "Your other open items are as you left them". A record's tab (a lead, the phone being typed)
// keeps its typing while the view fails: the same element, never remounted, and no reload.
{
  const made = await (await fetch(`${BASE}/api/front-office/leads`, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${session.token}` }, body: JSON.stringify({ requestId: randomUUID(), source: "Phone call", givenNames: "Kept", familyName: "Ir12", email: `kept${Date.now()}@ir12.example`, phone: "+1 416 555 0100", confirmedNew: true }) })).json() as { id?: string };
  const { ctx, p } = await open({ staff: true });
  await settle(p, `/front-office/leads/${made.id}`, (u) => u.pathname === `/front-office/leads/${made.id}`);
  await p.locator("[data-ws-panel]:not([hidden]) [data-phone-edit-open]").click({ timeout: 30_000 });
  const phone = p.locator("[data-ws-panel]:not([hidden]) [data-phone-input]");
  await phone.fill("+14165550177");
  await phone.evaluate((el) => { (el as unknown as { __ir12kept?: number }).__ir12kept = 1; });
  await p.evaluate(() => { (window as unknown as { __ir12?: number }).__ir12 = 1; });
  await p.evaluate(() => { history.pushState(null, "", "/_throw"); dispatchEvent(new PopStateEvent("popstate")); });   // the view moves to a failing page
  const failed = await p.locator("[data-error-page]").waitFor({ timeout: 15_000 }).then(() => true, () => false);
  await p.goBack(); await p.waitForURL((u) => u.pathname === `/front-office/leads/${made.id}`, { timeout: 15_000 }).catch(() => undefined); await p.waitForTimeout(300);
  const same = await p.evaluate(() => (window as unknown as { __ir12?: number }).__ir12 === 1);
  const sameBox = await phone.evaluate((el) => (el as unknown as { __ir12kept?: number }).__ir12kept === 1).catch(() => false);
  ok("IR-12 BR-7 pass (UI-10): the view fails, and the lead's tab keeps its typing (the same field, never remounted, no reload)", failed && same && sameBox && await phone.inputValue() === "+14165550177" && await p.locator("[data-error-page]").count() === 0, { failed, same, sameBox });
  await ctx.close();
}

// ------------------------------------------------------------------------------------------------ BR-4: Content's addresses
{
  const { ctx, p } = await open();
  await settle(p, "/content", (u) => u.pathname === "/content");
  const h1 = await p.getByRole("heading", { level: 1, name: "Content" }).waitFor({ timeout: 15_000 }).then(() => true, () => false);
  ok("IR-12 BR-1b pass: a fresh browser at /content is the Configuration author on Content (P-484 (3))", h1 && await p.locator("[data-front-door]").count() === 0);
  ok("IR-12 BR-4: the menu's Content links to /content", await p.locator("[data-menu-column]").getByRole("link", { name: "Content", exact: true }).getAttribute("href") === "/content");
  for (const a of ["/structure", "/review", "/library/fields", "/library/forms", "/release", "/releases", "/ai", "/activity", "/start"]) {
    await settle(p, a, (u) => u.pathname === a);
    ok(`IR-12 BR-4 pass: the old Content address ${a} still opens Content`, path(p) === a && await whereLine(p, "studio").count() === 1 && await p.locator("[data-not-found]").count() === 0, path(p));
  }
  await settle(p, "/library/nope", (u) => u.pathname === "/library/nope");
  const back = p.locator("[data-not-found-back]");
  ok("IR-12 BR-6 pass: an unknown Content address shows the not-found body inside Content, back to /content", await p.locator("[data-not-found]").count() === 1 && await whereLine(p, "studio").count() === 1 && await back.getAttribute("href") === "/content", path(p));
  await ctx.close();
}

// ------------------------------------------------------------------------------------------------ BR-6: not found
{
  const { ctx, p } = await open();
  await settle(p, "/no-such-page", (u) => u.pathname === "/no-such-page");
  const nf = p.locator("[data-not-found]");
  ok("IR-12 BR-6 pass: signed out, /no-such-page shows the not-found page with the address asked", await nf.count() === 1 && (await p.locator("[data-not-found-address]").innerText()) === "/no-such-page" && await whereLine(p, "studio").count() === 0);
  ok("IR-12 BR-6 pass: signed out, its ways on are Go to the home page (/) and Sign in", await p.locator("[data-not-found-home]").getAttribute("href") === "/" && (await p.locator("[data-not-found-home]").innerText()).includes("Go to the home page") && await p.locator("[data-not-found-sign-in]").count() === 1);
  ok("IR-12 BR-6 pass: the browser tab reads \"Page not found · ExpatReady\"; the place says \"Page not found\", the heading's own words (copy audit C-1 row 25; was \"No such page\"; UI-1b: the place, no crumb row), and the notice says it once (BK-3)", await p.title() === "Page not found · ExpatReady" && (await p.locator("main[data-place-name]").getAttribute("data-place-name")) === "Page not found" && (await whereLine(p, "outside").count()) === 0 && !(await p.locator("body").innerText()).includes("No such page") && ((await p.locator("[data-not-found]").innerText()).match(/Page not found/g) ?? []).length === 1, await p.title());
  const axe = await new AxeBuilder({ page: p }).withTags(TAGS).analyze();
  ok("IR-12 BIC-20 pass: the not-found page has no axe-core violation", axe.violations.length === 0, axe.violations.map((v) => v.id));
  await ctx.close();
  const s = await open({ actor: "user-A" });
  await settle(s.p, "/no-such-page", (u) => u.pathname === "/no-such-page");
  ok("IR-12 BR-6 pass: signed in, the one way on is \"Go to your home\" (BR-1's target, /content)", (await s.p.locator("[data-not-found-home]").innerText()).includes("Go to your home") && await s.p.locator("[data-not-found-home]").getAttribute("href") === "/content" && await s.p.locator("[data-not-found-sign-in]").count() === 0);
  ok("IR-12 BR-6 fail side: a listed route (/pricing) is never the not-found page", await (async () => { await settle(s.p, "/pricing", (u) => u.pathname === "/pricing"); return await s.p.locator("[data-not-found]").count() === 0; })());
  await s.ctx.close();
}

// Review I1: the case area's and the Clients area's unknown addresses use the same not-found body, with their own way back.
{
  const { ctx, p } = await open({ actor: "user-O", staff: true });   // the Clients pages are for the firm's signed-in staff
  for (const [a, back] of [["/cases/nope/x/y", "/cases"], ["/clients/nope/x", "/clients"]] as const) {
    await settle(p, a, (u) => u.pathname === a);
    await p.locator("[data-not-found]").waitFor({ timeout: 15_000 }).catch(() => undefined);
    ok(`IR-12 BR-6 pass: ${a} shows the not-found body with the address and the way back to ${back}`, await p.locator("[data-not-found]").count() === 1 && (await p.locator("[data-not-found-address]").innerText()) === a && await p.locator("[data-not-found-back]").getAttribute("href") === back, path(p));
  }
  await ctx.close();
}

// Review I2: leaving the landing or the not-found page gives the browser tab back the app's name.
{
  const { ctx, p } = await open();
  await settle(p, "/", (u) => u.pathname === "/");
  await p.locator("[data-door-sign-in]").click(); await p.waitForURL((u) => u.pathname === "/home", { timeout: 15_000 }).catch(() => undefined); await p.waitForTimeout(500);
  const t1 = await p.title();
  await settle(p, "/no-such-page", (u) => u.pathname === "/no-such-page");
  await p.locator("[data-not-found-sign-in]").click(); await p.waitForURL((u) => u.pathname === "/home", { timeout: 15_000 }).catch(() => undefined); await p.waitForTimeout(500);
  const t2 = await p.title();
  ok("IR-12 review I2 pass: after the landing or the not-found page, the sign-in tab never keeps their title", !t1.includes("Practice software") && !t2.includes("Page not found"), { t1, t2 });
  await ctx.close();
}

// ------------------------------------------------------------------------------------------------ BR-7: the error page
{
  const { ctx, p } = await open();
  await settle(p, "/_throw", (u) => u.pathname === "/_throw");
  const shown = await p.locator("[data-error-page]").waitFor({ timeout: 15_000 }).then(() => true, () => false);
  const text = shown ? await p.locator("[data-error-page]").innerText() : "";
  ok("IR-12 BR-7 pass: on a local copy /_throw shows the error page: its words, Reload, the way home and a reference", shown && text.includes("This page could not be shown") && await p.locator("[data-error-reload]").count() === 1 && await p.locator("[data-error-home]").getAttribute("href") === "/" && /Reference: \d{4}-\d\d-\d\d \d\d:\d\d:\d\d UTC · \/_throw/.test(text), text);
  ok("IR-12 BR-7 pass: never a stack or the code's message on the page", !/at [A-Za-z]+ \(|Error:|fails on purpose/.test(text));
  ok("IR-12 BR-7 (break m3): the browser tab names the error page", await p.title() === "This page could not be shown · ExpatReady", await p.title());
  const axe = await new AxeBuilder({ page: p }).include("[data-error-page]").withTags(TAGS).analyze();
  ok("IR-12 BIC-20 pass: the error page has no axe-core violation", axe.violations.length === 0, axe.violations.map((v) => v.id));
  await settle(p, "/content", (u) => u.pathname === "/content");
  ok("IR-12 BR-7 pass: moving to another address clears it", await p.locator("[data-error-page]").count() === 0 && await p.getByRole("heading", { level: 1, name: "Content" }).count() === 1);
  await ctx.close();
  // Off a local copy /api/demo is a 404 (DEMO-MENU): stood in here by answering 404 to the demo status.
  const prod = await open();
  await prod.p.route("**/api/demo/status", (r) => r.fulfill({ status: 404, body: "" }));
  await settle(prod.p, "/_throw", (u) => u.pathname === "/_throw");
  await prod.p.waitForTimeout(500);
  ok("IR-12 BR-7 fail side: where /api/demo is not served, /_throw is the not-found page, never the error page", await prod.p.locator("[data-not-found]").count() === 1 && await prod.p.locator("[data-error-page]").count() === 0);
  await prod.ctx.close();
  // Break m5: a failing API (a 502 on the demo status) is not a local copy either.
  const down = await open();
  await down.p.route("**/api/demo/status", (r) => r.fulfill({ status: 502, body: "" }));
  await settle(down.p, "/_throw", (u) => u.pathname === "/_throw");
  await down.p.waitForTimeout(500);
  ok("IR-12 BR-7 fail side (break m5): a 502 on the demo status keeps /_throw the not-found page", await down.p.locator("[data-not-found]").count() === 1 && await down.p.locator("[data-error-page]").count() === 0);
  await down.ctx.close();
}

ok("IR-12 pass: no page error on the walk (other than /_throw's own)", errors.length === 0, errors.slice(0, 5));
await browser.close();
process.exit(summary() ? 1 : 0);
