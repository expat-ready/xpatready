// PF-5s-p3 (qa's R1.22 note on #5275): a firm on PAYMENT_HOLD shows the hold banner on Home and Tasks for EVERY staff
// member, and Home loads (no "Could not load what needs you."). On an isolated copy (the local stand-in sign-in; no
// Stripe call), a pass and a fail each:
//   H1 sample-solo on PAYMENT_HOLD: GET /api/platform/billing/hold answers { held: true } to the Owner and to a Case
//      Officer (not only subscription:pay); a paused route still answers 402 PAYMENT_HOLD (the hold is not widened).
//   H2 the Owner on Home: the banner (with "Go to Plan and billing"), the Home heading, "Needs you" says it is paused, and
//      no "Could not load what needs you."; on Tasks: the banner. The Case Officer: the banner on Home and Tasks, told
//      who can pay, no billing link. The words name no legal duty (SA-2-38).
//   H3 the same firm ACTIVE (fail side): { held: false } and no hold banner on Home or Tasks.
//   H5 the hold starts while a page is open: the next move to Home shows the banner, no reload (review N3, break m1).
//   H4 Home on hold at 1024 and 1440 px: no sideways scroll, axe WCAG 2.2 A/AA: no violation at all.
// The firm's status is put back at the end; the extra Case Officer's grant is ended. Wording Sample. US$0.
//   zsh studio/tools/isolated.sh screens_pf5sp3 4647 start PLATFORM_IDENTITY=local && tsx studio/tests/check_pf5sp3_hold_banner_browser.ts 4647 xr_studio_screens_pf5sp3
import "reflect-metadata";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium, type Browser, type Page } from "playwright";
import { seedSampleFirms } from "../api/src/platform/seed-sample-firms.ts";
import { client, recorder } from "./runtime/api.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
import shell from "./lib/shell.cjs"; // UI-SHELL-TESTS: the shell's moving parts, read in one place
const { openAccountSection } = shell;
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");
const PORT = Number(process.argv[2] ?? 4647), DBNAME = process.argv[3] ?? "xr_studio_screens_pf5sp3";
const BASE = `http://localhost:${PORT}`, STUDIO = join(import.meta.dirname, "..");
const SHOTS = join(STUDIO, "..", "..", "product", "screens", "PF-5s", "screenshots-hold-banner"); mkdirSync(SHOTS, { recursive: true });
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => rawSql(q).split("\n")[0].trim();
const run = Date.now().toString(36);
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });
await seedSampleFirms(db);
const SOLO = sql(`select id from platform_firm where key = 'sample-solo'`);
const keptStatus = sql(`select status from platform_firm where id = '${SOLO}'`);
const OWNER = sql(`select s.email from platform_staff s join platform_role_grant g on g.staff_id = s.id and g.ended_at is null where s.firm_id = '${SOLO}' and g.role = 'OWNER' order by s.created_at limit 1`);
const coEmail = `pf5sp3-co-${run}@sample-solo.example.com`;
const CO_ID = sql(`insert into platform_staff (id, firm_id, email, display_name, actor_id, updated_at) values (gen_random_uuid(), '${SOLO}', '${coEmail}', 'Sample case officer ${run}', 'pf5sp3-co-${run}', now()) returning id`);
sql(`insert into platform_role_grant (id, firm_id, staff_id, role, granted_by) values (gen_random_uuid(), '${SOLO}', '${CO_ID}', 'CASE_OFFICER', 'seed:PF-5s-p3-test')`);
const setStatus = (s: string) => sql(`update platform_firm set status = '${s}' where id = '${SOLO}' returning id`);

async function signIn(email: string) {
  const r = await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: "sample-solo", email, secondStep: true }) });
  const b = await r.json() as { token?: string; detail?: string };
  if (!b.token) throw new Error(`STOP  local sign-in refused for ${email} (start the copy with PLATFORM_IDENTITY=local): ${b.detail}`);
  const pend = await (await fetch(`${BASE}/api/platform/me/terms`, { headers: { authorization: `Bearer ${b.token}` } })).json() as { pending?: { id: string }[] };
  if (pend.pending?.length) await fetch(`${BASE}/api/platform/me/terms/accept`, { method: "POST", headers: { authorization: `Bearer ${b.token}`, "content-type": "application/json" }, body: JSON.stringify({ versionIds: pend.pending.map((p) => p.id) }) });
  return b.token;
}
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- answers read loosely, as the other checks
const get = async (tok: string, path: string): Promise<{ status: number; body: any }> => { const r = await fetch(`${BASE}${path}`, { headers: { authorization: `Bearer ${tok}` } }); return { status: r.status, body: await r.json().catch(() => null) }; };

const browser: Browser = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
const errors: string[] = [], stripeHits: string[] = [];
async function newPage(tok: string, width = 1440): Promise<Page> {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: "light", reducedMotion: "reduce" }), p = await ctx.newPage();
  await ctx.addInitScript((t) => { if (!sessionStorage.getItem("xr-staff-session")) sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: t, expiresAt: Date.now() + 3_600_000 })); }, tok);
  ctx.on("request", (r) => { if (/stripe\.com/.test(r.url())) stripeHits.push(r.url()); });
  p.on("pageerror", (e) => errors.push(String(e)));
  return p;
}
const visit = async (p: Page, path: string, ready: string) => { await p.goto(`${BASE}${path}`); await p.locator(ready).first().waitFor({ timeout: 30_000 }); await p.waitForLoadState("networkidle"); };
const bannerText = async (p: Page) => (await p.locator("[data-hold-banner]").count()) ? (await p.locator("[data-hold-banner]").innerText()).replace(/\s+/g, " ") : null;
const HOME = ["/home", "[data-home]"] as const, TASKS = ["/tasks", "[data-tasks-page]"] as const;
/** Waits for Needs you's paused line; a timeout is a recorded FAIL in the check that reads it (never swallowed). */
const pausedShows = (p: Page) => p.locator("[data-needs-you-paused]").waitFor({ timeout: 15_000 }).then(() => true, () => false);
const DUTY = /\b(must|required by law|legal(ly)?|obliged|obligation|regulat)/i;

try {
  const tO = await signIn(OWNER), tC = await signIn(coEmail);
  // ------------------------------------------------------------------------------------------------ H1: the read
  setStatus("PAYMENT_HOLD");
  const [hO, hC, paused] = [await get(tO, "/api/platform/billing/hold"), await get(tC, "/api/platform/billing/hold"), await get(tC, "/api/platform/me/needs-you")];
  ok("PF-5s-p3 H1 pass: on PAYMENT_HOLD the hold read answers held: true to the Owner AND to a Case Officer", hO.status === 200 && hO.body?.held === true && hC.status === 200 && hC.body?.held === true, { hO, hC });
  ok("PF-5s-p3 H1: a paused route still answers 402 PAYMENT_HOLD (the hold is not widened)", paused.status === 402 && paused.body?.code === "PAYMENT_HOLD", paused);

  // ------------------------------------------------------------------------------------------------ H2: on screen
  const pO = await newPage(tO);
  await visit(pO, ...HOME);
  const homeO = await bannerText(pO);
  const pausedO = await pausedShows(pO);
  const failedText = await pO.getByText("Could not load what needs you.").count();
  const heading = await pO.getByRole("heading", { level: 1, name: "Home" }).count();
  ok("PF-5s-p3 H2 pass: sample-solo's Owner on Home on hold: the banner with the billing link, Home loads, no \"Could not load what needs you.\"",
    !!homeO?.includes("subscription is on hold") && (await pO.locator("[data-hold-banner-link]").count()) === 1 && heading === 1 && failedText === 0 && pausedO, { homeO, failedText, heading, pausedO });
  await pO.screenshot({ path: join(SHOTS, "home-hold-owner-1440.png"), fullPage: true });
  await visit(pO, ...TASKS);
  const tasksO = await bannerText(pO);
  ok("PF-5s-p3 H2: the Owner on Tasks on hold sees the banner", !!tasksO?.includes("subscription is on hold"), { tasksO });
  await pO.locator("[data-hold-banner-link]").click(); await pO.waitForURL(/\/settings\/billing/, { timeout: 30_000 });
  // ADOPT-04: the address changes first and Tasks stays drawn until the billing page's code arrives; count on that page.
  await pO.locator("[data-hold-banner-link]").waitFor({ state: "detached", timeout: 30_000 }).catch(() => undefined);
  ok("PF-5s-p3 H2: \"Go to Plan and billing\" opens Plan and billing, where the banner keeps no link to itself", (await pO.locator("[data-hold-banner]").count()) === 1 && (await pO.locator("[data-hold-banner-link]").count()) === 0);
  const pC = await newPage(tC);
  await visit(pC, ...HOME);
  const homeC = await bannerText(pC);
  const pausedC = await pausedShows(pC);
  await visit(pC, ...TASKS);
  const tasksC = await bannerText(pC);
  ok("PF-5s-p3 H2 pass: a Case Officer (no billing key) sees the banner on Home and Tasks, sent to the Owner or an Admin, no billing link; Home's Needs you says paused",
    pausedC && !!homeC?.includes("Owner or an Admin") && !!tasksC?.includes("subscription is on hold") && (await pC.locator("[data-hold-banner-link]").count()) === 0, { homeC, tasksC });
  await pC.screenshot({ path: join(SHOTS, "tasks-hold-case-officer-1440.png"), fullPage: true });
  ok("PF-5s-p3 H2: the banner's words name no legal duty (SA-2-38)", ![homeO, homeC].some((t) => !t || DUTY.test(t)), { homeO, homeC });

  // ------------------------------------------------------------------------------------------------ H4: sizes and axe
  for (const width of [1024, 1440]) {
    const p = await newPage(tC, width);
    await visit(p, ...HOME); const paused = await pausedShows(p);
    const wide = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    const axe = await new AxeBuilder({ page: p }).withTags(TAGS).analyze();
    ok(`PF-5s-p3 H4: Home on hold at ${width} px: the banner and the paused line show, no sideways scroll, axe clean (no violation)`, paused && (await p.locator("[data-hold-banner]").count()) === 1 && wide <= 1 && axe.violations.length === 0, { wide, axe: axe.violations.map((x) => `${x.id}: ${x.nodes[0]?.target?.join(" ")}`) });
    await p.context().close();
  }

  // ------------------------------------------------------------------------------------------------ H3: active (fail side)
  setStatus("ACTIVE");
  const aO = await get(tO, "/api/platform/billing/hold"), aC = await get(tC, "/api/platform/billing/hold");
  ok("PF-5s-p3 H3 fail side: an active firm's hold read answers held: false", aO.body?.held === false && aC.body?.held === false, { aO, aC });
  const pA = await newPage(tC);
  await visit(pA, ...HOME); const homeA = await pA.locator("[data-hold-banner]").count(), paus = await pA.locator("[data-needs-you-paused]").count();
  await visit(pA, ...TASKS); const tasksA = await pA.locator("[data-hold-banner]").count();
  ok("PF-5s-p3 H3 fail side: an active firm shows no hold banner on Home or Tasks, and Needs you is not paused", homeA === 0 && tasksA === 0 && paus === 0, { homeA, tasksA, paus });
  // H5 (review N3, break m1): the hold starts while a page is open; moving inside the app (no reload) to Home shows the
  // banner at once (Needs you meets the 402 and asks the banner again), not after its one-minute cache.
  setStatus("PAYMENT_HOLD"); await pA.waitForTimeout(2_500);   // past the app's 2 s staleTime, so Home reads again
  await openAccountSection(pA, "/home");
  const lagSeen = await pA.locator("[data-hold-banner]").waitFor({ timeout: 10_000 }).then(() => true, () => false);
  ok("PF-5s-p3 H5: a hold that starts while the page is open shows on the next move to Home, with no reload", lagSeen && (await pausedShows(pA)));
  setStatus("ACTIVE");
  ok("PF-5s-p3: no Stripe page or call from the browser, and no page error", stripeHits.length === 0 && errors.length === 0, { stripeHits, errors: errors.slice(0, 3) });
} finally {
  setStatus(keptStatus);
  sql(`update platform_role_grant set ended_at = now(), ended_by = 'seed:PF-5s-p3-test' where staff_id = '${CO_ID}' and ended_at is null returning id`);
  await browser.close(); await db.$disconnect();
}
process.exitCode = summary() ? 1 : 0;
