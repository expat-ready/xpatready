// ADOPT-19 (CR-884; R1.80 anchor): one shared "no access" state and a feature-off banner, walked in a browser on an
// isolated copy (its own database and port, never :4400). Each line a pass and a fail:
//   N1 (one state) a person without the page's key opening Trust (Read only), Booking types (Billing and finance) and Exports
//      (Case Officer) sees the same NoAccess state ([data-no-access], the same title) naming the missing permission in words
//      ("Invoice: show", "Booking event type: list", "Billing: export") and "Ask your firm's Owner or Admin."; fail: the Owner
//      opening the same three pages sees no NoAccess state. (The row named a Case Officer for all three; a Case Officer holds
//      Trust's and Booking types' keys on main, and no role's rule changes here: question for the tech lead on the PR.)
//   N2 (never the raw key) no page text holds a raw key such as "agent/";
//   F  (feature off) with trust off (sample-solo's Owner, trust Unanswered), Trust, To move and Monthly check each show the
//      one FeatureOff banner saying only "This page is not available for your firm.", no trust word (AG-6-59); fail: the
//      same scan catches a planted "Trust is turned off for your firm.";
//   N3 (one way home) "Go to your home" is reached by Tab and Enter leaves the refused page;
//   G  (no own words left) a grep of the 12 page files finds no refusal sentence of their own; fail: the grep catches a planted one;
//   K  axe-core 0 serious or critical (WCAG 2.2 A/AA) on the state, 375/1024/1440 px no sideways scroll, no page error.
// Sample firm only; re-runnable; US$0, no model call; live AI off. Run from prototype/:
//   zsh studio/tools/isolated.sh adopt19 4447 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_adopt19_no_access_browser.ts 4447 xr_studio_adopt19
import { readFileSync } from "node:fs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium, type Browser, type Page } from "playwright";
import { recorder } from "./runtime/api.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

// ------------------------------------------------------------------------------------------------ G: the grep (no copy needed)
const WEB = join(import.meta.dirname, "..", "web", "src", "modules");
const PAGES = ["client-money/monthly-check/page.tsx", "client-money/invoices/list.tsx", "client-money/exports/page.tsx", "client-money/payments/list.tsx",
  "client-money/to-move/page.tsx", "client-money/trust/home.tsx", "front-office/booking/settings/types-page.tsx", "front-office/booking/settings/timings-page.tsx",
  "front-office/booking/calendar/calendar-page.tsx", "front-office/booking/calendar/detail-panel.tsx", "front-office/booking/calendar/new-booking.tsx",
  "front-office/booking/calendar/consult-record.tsx"];
const OWN_WORDS = /don't have access|do not have (access|permission)|don't have permission|not available for your firm|cannot see the|Ask an Owner or Admin|Ask your firm's/i;
const ownWords = (src: string) => src.split("\n").filter((l) => OWN_WORDS.test(l));
const { ok, summary } = recorder();
const found = PAGES.map((f) => ({ f, lines: ownWords(readFileSync(join(WEB, f), "utf8")) })).filter((x) => x.lines.length);
ok("ADOPT-19 G pass: none of the 12 page files words its own refusal or feature-off sentence", found.length === 0, found);
ok("ADOPT-19 G fail: the grep catches a planted own refusal", ownWords(`<Notice title="You do not have permission to do this. Ask an Owner or Admin." />`).length === 1);
if (process.argv[2] === "--grep-only") process.exit(summary());

const [PORT, DBNAME] = [Number(process.argv[2] ?? 4447), process.argv[3] ?? "xr_studio_adopt19"];
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`;
const signIn = async (firmKey: string, who: { actorId: string } | { email: string }): Promise<string> => {
  const r = await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey, ...who, secondStep: true }) });
  const j = await r.json().catch(() => null) as { token?: string } | null;
  if (j?.token) return j.token;
  console.error(`STOP  local sign-in refused for ${JSON.stringify(who)} (start the copy with PLATFORM_IDENTITY=local)`); process.exit(2);
};

// ------------------------------------------------------------------------------------------------ setup (Sample)
await fetch(`${BASE}/api/platform/me`).catch(() => null);   // the app seeds the Sample firms at start; this only waits for it
// each refused page is opened by a role without its key (a new Sample person per run, as check_fo3st3_types_browser.ts does)
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}` }) });
const firm = await db.platformFirm.findUniqueOrThrow({ where: { key: "sample-firm" } }), run = Date.now().toString(36).slice(-5);
const person = async (role: string) => {
  const s = await db.platformStaff.create({ data: { firmId: firm.id, email: `adopt19-${role.toLowerCase()}-${run}@sample-firm.example.com`, displayName: `Sample ${role.toLowerCase()} ${run}`, status: "ACTIVE" } });
  await db.platformRoleGrant.create({ data: { firmId: firm.id, staffId: s.id, role: role as never, grantedBy: "test:adopt19" } });
  const t = await signIn("sample-firm", { email: s.email });
  const pending = await (await fetch(`${BASE}/api/platform/me/terms`, { headers: { authorization: `Bearer ${t}` } })).json().catch(() => ({})) as { pending?: { id?: string; versionId?: string }[] };
  const ids = (pending.pending ?? []).map((x) => x.versionId ?? x.id).filter(Boolean);   // PF-5t: a new person accepts the privacy notice first
  if (ids.length) await fetch(`${BASE}/api/platform/me/terms/accept`, { method: "POST", headers: { authorization: `Bearer ${t}`, "content-type": "application/json" }, body: JSON.stringify({ versionIds: ids }) });
  return t;
};
const [TREAD, TBILL, TOFFICER] = [await person("READ_ONLY"), await person("BILLING_FINANCE"), await person("CASE_OFFICER")];
await db.$disconnect();
const TOWNER = await signIn("sample-firm", { actorId: "user-R" }), TSOLO = await signIn("sample-solo", { actorId: "user-S" });
const PAGESEEN = [
  { name: "Trust", who: "Read only", tok: TREAD, path: "/money/trust", key: "agent/invoice:show", words: "Invoice: show" },
  { name: "Booking types", who: "Billing and finance", tok: TBILL, path: "/front-office/settings/booking-types", key: "agent/booking-event-type:list", words: "Booking event type: list" },
  { name: "Exports", who: "Case Officer", tok: TOFFICER, path: "/money/exports", key: "agent/billing:export", words: "Billing: export" },
];
type Me = { roles?: string[]; keys?: string[] };
const me = async (t: string) => (await (await fetch(`${BASE}/api/platform/me`, { headers: { authorization: `Bearer ${t}` } })).json().catch(() => ({}))) as Me;
const mr = await me(TOWNER), lacks = await Promise.all(PAGESEEN.map(async (x) => !(await me(x.tok)).keys?.includes(x.key)));
ok("ADOPT-19 setup: each page's person lacks its key; user-R is the Owner with all three",
  lacks.every(Boolean) && !!mr.roles?.includes("OWNER") && PAGESEEN.every((x) => mr.keys?.includes(x.key)), { lacks, owner: mr.roles });

// ------------------------------------------------------------------------------------------------ the browser
const browser: Browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
const errs: string[] = [];
const tab = async (token: string, width = 1440) => {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1, colorScheme: "light", reducedMotion: "reduce" });
  await ctx.addInitScript((t) => { sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: t, expiresAt: Date.now() + 3_600_000 })); }, token);
  const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(e.message));
  return p;
};
const visit = async (p: Page, path: string) => { await p.goto(`${BASE}${path}`); await p.locator("main h1").first().waitFor({ timeout: 60_000 }); await p.waitForTimeout(500); };
const serious = async (p: Page) => (await new AxeBuilder({ page: p }).include("main").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations
  .filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes[0]?.target}`);
const sideways = (p: Page) => p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);

let failed = 0;
try {
  const titles: string[] = [];
  for (const x of PAGESEEN) {
    const p = await tab(x.tok);
    await visit(p, x.path);
    await p.locator("main [data-no-access]").waitFor({ timeout: 30_000 });
    const state = p.locator("main [data-no-access]"), n = await state.count(), text = n ? await state.innerText() : "", main = await p.locator("main").innerText();
    titles.push(n ? await state.locator("[data-no-access-title]").innerText() : "");
    ok(`ADOPT-19 N1 pass: ${x.who} at ${x.name} sees the NoAccess state naming "${x.words}" and "Ask your firm's Owner or Admin."`,
      n === 1 && text.includes(`"${x.words}"`) && text.includes("Ask your firm's Owner or Admin."), { n, text });
    ok(`ADOPT-19 N2: ${x.name}'s page text holds no raw key (no "agent/")`, !main.includes("agent/") && !(await p.locator("body").innerText()).includes("agent/"));
    const axe = await serious(p);
    ok(`ADOPT-19 K: axe-core 0 serious or critical on ${x.name}'s NoAccess state`, axe.length === 0, axe);
    if (x.name === "Trust") {
      const home = p.locator("[data-no-access-home]");
      let reached = false;
      for (let i = 0; i < 80 && !reached; i++) { await p.keyboard.press("Tab"); reached = await home.evaluate((el) => el === document.activeElement).catch(() => false); }
      await p.keyboard.press("Enter"); await p.waitForURL((u) => !u.pathname.startsWith("/money/trust"), { timeout: 15_000 });
      ok("ADOPT-19 N3: \"Go to your home\" is reached by Tab and Enter leaves the refused page", reached && !new URL(p.url()).pathname.startsWith("/money/trust"), { url: p.url() });
    }
    await p.context().close();
  }
  ok("ADOPT-19 N1: the three pages show the same state (one title)", titles.length === 3 && titles.every((t) => t && t === titles[0]), titles);
  for (const width of [375, 1024, 1440]) {
    const p = await tab(TOFFICER, width); await visit(p, "/money/exports");
    ok(`ADOPT-19 K: ${width} px, the NoAccess state shows and nothing scrolls sideways`, (await p.locator("main [data-no-access]").count()) === 1 && !(await sideways(p)));
    await p.context().close();
  }
  // F: the feature-off banner (trust Unanswered at sample-solo, as check_fo7m_monthly_check_browser.ts B6 reads it)
  const TRUSTWORD = /\btrust\b/i, solo = await tab(TSOLO);
  for (const path of ["/money/trust", "/money/to-move", "/money/monthly-check"]) {
    await solo.goto(`${BASE}${path}`); await solo.locator("main [data-feature-off]").waitFor({ timeout: 60_000 });
    const banner = (await solo.locator("main [data-feature-off] [data-feature-off-title]").innerText()).trim(), main = await solo.locator("main").innerText();
    ok(`ADOPT-19 F pass: trust off, ${path} shows the one FeatureOff banner, its one sentence "This page is not available for your firm." (QA-1162: and its way home), no trust word`,
      banner === "This page is not available for your firm." && (await solo.locator("main [data-feature-off] [data-feature-off-home]").count()) === 1 && !TRUSTWORD.test(main) && (await solo.locator("main [data-no-access]").count()) === 0, { banner, main: main.slice(0, 200) });
  }
  ok("ADOPT-19 F fail: the same scan catches a planted trust word", TRUSTWORD.test("Trust is turned off for your firm."));
  await solo.context().close();
  const own = await tab(TOWNER);
  const seen: number[] = [];
  for (const x of PAGESEEN) { await visit(own, x.path); seen.push(await own.locator("main [data-no-access]").count()); }
  ok("ADOPT-19 N1 fail: the Owner opening the same three pages sees no NoAccess state", seen.every((c) => c === 0), seen);
  await own.context().close();
  ok("ADOPT-19 K: no page error", errs.length === 0, errs);
} catch (e) { failed++; console.error("FAIL  ", e); }
finally { await browser.close(); }
process.exit(summary() || failed ? 1 : 0);
