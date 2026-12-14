// IR-8 (concept product/screens/IR-8/concept.md BR-2, BR-5, BR-6, BR-8, BR-9, §4 boards A to C, §5): both Trust pages walked
// in a browser on an isolated copy (its own database and port, never :4400), a pass and a fail each:
//   A  the Owner opens My account › Trust from the menu: the banner and five cards from claims.ts, each with the counsel
//      line; the live box (numbers equal the API's, "Wall holds"), See which lists the names; "Local copy: not hosted";
//      Verify now by keyboard (a Sample firm: the Sample-chain words), then the button waits with its reason; the Activity
//      log and export links (BR-9 pass); fail: the Case Officer sees no names and neither link;
//   C  the states, each answer stood in: the live read failing (the words, no numbers), a mismatch (Needs attention, from
//      line n, no content), stopped at the deadline, too soon (the server's words, the button disabled);
//   B  public /trust with no session: four cards, the banner, "As of", no request to /api but PL-14's open coverage read (BR-8); fail: the same recorder
//      catches a planted fetch; Pricing links to it;
//   PL-5 (R1.80): the security card (the SOC 2 line, security.txt, the overview link), the subprocessors card from the one list,
//   the printable overview page /trust/security (no /api request, the print button hidden in print), axe at 375, 1024, 1440;
//   axe-core (WCAG 2.2 A/AA) on both pages at 400, 1024 and 1440 px, no sideways scroll; fail: axe finds a planted
//   unlabelled button. Sample firms only. US$0, no model call; live AI off. Screenshots (deviceScaleFactor 1, JPEG) in
//   product/screens/IR-8/screenshots/. Run from prototype/:
//   zsh studio/tools/isolated.sh ir8 4498 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_ir8_trust_browser.ts 4498 xr_studio_ir8
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium, type Browser, type Page } from "playwright";
import { recorder } from "./runtime/api.ts";
import { ACCOUNT_SECTIONS, visibleSections } from "../web/src/modules/platform/account-sections.ts";
import { AS_OF, CLAIMS, COUNSEL } from "../web/src/modules/platform/trust/claims.ts";
import { SECURITY, SUBPROCESSORS, SUBPROCESSORS_AS_OF } from "../api/src/platform/trust/subprocessors.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
import { hubItem, openHub } from "./lib/settings-hub.ts";   // ADOPT-13: the firm entries sit in the settings hub
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const [PORT, DBNAME] = [Number(process.argv[2] ?? 4498), process.argv[3] ?? "xr_studio_ir8"];
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`, STUDIO = join(import.meta.dirname, "..");
const SHOTS = join(STUDIO, "..", "..", "product", "screens", "IR-8", "screenshots"); mkdirSync(SHOTS, { recursive: true });
const { ok, summary } = recorder();
type Ans = { status: number; body: any };   // eslint-disable-line @typescript-eslint/no-explicit-any -- API answers are read loosely, as in the other checks
const api = async (t: string | null, method: string, path: string): Promise<Ans> => {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { "content-type": "application/json", ...(t ? { authorization: `Bearer ${t}` } : {}) }, body: method === "POST" ? "{}" : undefined });
  const text = await r.text(); let j: unknown = null; try { j = JSON.parse(text); } catch { /* not JSON */ }
  return { status: r.status, body: j };
};
const signIn = async (actorId: string): Promise<string> => {
  const s = await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: "sample-firm", actorId, secondStep: true }) });
  const b = await s.json() as { token?: string };
  if (b.token) return b.token;
  console.error(`STOP  local sign-in refused for ${actorId} (start the copy with PLATFORM_IDENTITY=local)`); process.exit(2);
};
const browser: Browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
const errs: string[] = [];
const staffPage = async (token: string, actor: string, width = 1440): Promise<Page> => {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1, colorScheme: "light", reducedMotion: "reduce" });
  await ctx.addInitScript(([t, a]) => { if (!sessionStorage.getItem("xr-staff-session")) sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: t, expiresAt: Date.now() + 3_600_000 })); localStorage.setItem("xr-actor", a); }, [token, actor]);
  const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(e.message)); return p;
};
const shot = (p: Page, name: string) => p.screenshot({ path: join(SHOTS, `${name}.jpg`), type: "jpeg", quality: 70, fullPage: true });
const axe = async (p: Page) => (await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations.map((v) => `${v.id}: ${v.nodes.length}`);
const noSideways = (p: Page) => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
let failed = 0;
try {
  const tR = await signIn("user-R"), tO = await signIn("user-O");
  const me = (await api(tR, "GET", "/platform/me")).body, meO = (await api(tO, "GET", "/platform/me")).body;
  ok("setup: an Owner and a Case Officer of the Sample firm", me?.roles?.includes("OWNER") && !meO?.roles?.includes("OWNER") && !meO?.roles?.includes("ADMIN"), { me: me?.roles, meO: meO?.roles });

  // ------------------------------------------------------------------------------------ A: the Owner
  const p = await staffPage(tR, "user-R");
  await p.goto(`${BASE}/home`);
  await openHub(p);   // ADOPT-13: Trust is in the settings hub (Settings in the side menu)
  const entry = hubItem(p, "/platform/trust");
  await entry.waitFor({ timeout: 20_000 });
  ok("BR-9: the Trust entry is in My account for everyone (no key), right after Security & your data",
    visibleSections(ACCOUNT_SECTIONS, []).some((s) => s.path === "/platform/trust") && ACCOUNT_SECTIONS.findIndex((s) => s.path === "/platform/trust") === ACCOUNT_SECTIONS.findIndex((s) => s.path === "/platform/your-data") + 1);
  await entry.click();
  await p.waitForURL(/\/platform\/trust$/);
  await p.locator("[data-trust-walled]").waitFor({ timeout: 20_000 });
  const live = (await api(tR, "GET", "/platform/trust/live")).body;
  const cards = await p.locator("[data-trust-card]").count(), counsel = await p.locator("[data-trust-counsel]").allTextContents();
  ok("A: the banner and five cards, in claims.ts's order, each with the counsel line (BR-2)",
    cards === 5 && counsel.length === 5 && counsel.every((c) => c.includes(COUNSEL)) && (await p.locator("[data-trust-banner]").textContent())?.includes(COUNSEL)
      && JSON.stringify(await p.locator("[data-trust-card]").evaluateAll((els) => els.map((e) => e.getAttribute("data-trust-card")))) === JSON.stringify(CLAIMS.map((c) => c.id)), { cards, counsel });
  const walledText = await p.locator("[data-trust-walled]").textContent();
  ok("A: the live box shows the API's own numbers and \"Wall holds\"", walledText?.includes(`${live.walls.walled} of ${live.walls.firmTables - live.walls.platformWide} firm tables walled`) && (await p.locator('[data-trust-probe="ok"]').count()) === 1, { walledText, live: live.walls });
  ok("A: the walls card says In progress (R1.3 is not Works yet: Lead 44 on #5594)", (await p.locator('[data-trust-card="walls"] h2 [data-trust-status]').textContent()) === "In progress");
  await p.locator("[data-trust-see-which]").click();
  const names = await p.locator("[data-trust-still-names] li").allTextContents();
  ok("A: See which lists the tables still to wall (Owner)", names.length > 0 && JSON.stringify(names) === JSON.stringify(live.walls.stillToWallNames), names.length);
  ok("BR-5: a copy with no AWS_REGION says \"Local copy: not hosted\"", (await p.locator('[data-trust-region="none"]').textContent()) === "Local copy: not hosted");
  ok("BR-9 pass: the Owner sees the Activity log and export links", (await p.locator('[data-trust-link="activity-log"]').count()) === 1 && (await p.locator('[data-trust-link="export"]').count()) === 1);
  await shot(p, "A-owner-1440");
  await p.locator("[data-trust-verify]").focus(); await p.keyboard.press("Enter");
  await p.locator('[data-trust-verify-result="sample"]').waitFor({ timeout: 10_000 });
  ok("BR-6 (keyboard): Verify now on the Sample firm says its changes are on the demo's own chain; then the button waits with its reason",
    (await p.locator('[data-trust-verify-result="sample"]').textContent())?.includes("Sample firm: its changes are on the demo's own chain") && await p.locator("[data-trust-verify]").isDisabled() && ((await p.locator("[data-trust-verify-wait]").textContent()) ?? "").length > 0);
  for (const w of [400, 1024, 1440]) {
    await p.setViewportSize({ width: w, height: 900 }); await p.waitForTimeout(200);
    const v = await axe(p), side = await noSideways(p);
    ok(`axe (WCAG 2.2 A/AA) on the firm page at ${w} px: no violation, no sideways scroll`, v.length === 0 && side, { v, side });
    if (w === 400) await shot(p, "A-owner-400");
  }
  // ------------------------------------------------------------------------------------ A fail: the Case Officer
  const o = await staffPage(tO, "user-O");
  await o.goto(`${BASE}/platform/trust`); await o.locator("[data-trust-walled]").waitFor({ timeout: 20_000 });
  ok("BR-9 fail: the Case Officer reads the page but sees no table names, no Activity log link and no export link",
    (await o.locator("[data-trust-see-which]").count()) === 0 && (await o.locator('[data-trust-link="activity-log"]').count()) === 0 && (await o.locator('[data-trust-link="export"]').count()) === 0 && ((await o.locator("[data-trust-still]").textContent()) ?? "").includes("Still to wall"));
  await shot(o, "A-case-officer-1440");

  // ------------------------------------------------------------------------------------ C: the states, stood in
  const s = await staffPage(tR, "user-R");
  await s.route("**/api/platform/trust/live", (r) => r.fulfill({ status: 500, contentType: "application/problem+json", body: JSON.stringify({ title: "Stood in", status: 500 }) }));
  await s.goto(`${BASE}/platform/trust`); await s.locator("[data-trust-live-failed]").waitFor({ timeout: 20_000 });
  ok("C: the live read failing says the check did not answer (claiming nothing about the walls, break m-4) and shows no number", (await s.locator("[data-trust-live-failed]").textContent())?.includes("couldn't run the live check") && !((await s.locator("[data-trust-live-failed]").textContent()) ?? "").includes("still on") && (await s.locator("[data-trust-walled]").count()) === 0);
  await shot(s, "C-live-failed");
  await s.unroute("**/api/platform/trust/live");
  // Break R2-3: only the walls read failing (walls: null) fails only the walls box; region and sign-in still answer.
  const real = (await api(tR, "GET", "/platform/trust/live")).body;
  /** Stands in the live answer: `first` for the first read after this call, `then` (default: the same) for every later one. */
  const liveAs = async (first: unknown, then: unknown = first) => { let n = 0; await s.unroute("**/api/platform/trust/live").catch(() => undefined); await s.route("**/api/platform/trust/live", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(n++ === 0 ? first : then) })); };
  await liveAs({ ...real, walls: null }); await s.reload(); await s.locator("[data-trust-live-failed]").waitFor();
  ok("C (break R2-3): the walls read alone failing fails the walls box only; the region and sign-in boxes still answer",
    (await s.locator("[data-trust-live-failed]").count()) === 1 && (await s.locator("[data-trust-region]").count()) === 1 && (await s.locator("[data-trust-signed-in]").count()) === 1);
  // Break m-2, R2-1: Verify's last answer and wait come with the live read, so a reload shows them.
  const lastAt = new Date(Date.now() - 40_000).toISOString();
  await liveAs({ ...real, verify: { last: { result: "no-break", linesRead: 3738, checkedAt: lastAt }, retryAfter: 20, running: false } }); await s.reload();
  await s.locator('[data-trust-verify-result="no-break"]').waitFor();
  ok("C (break m-2, R2-1): after a reload the firm's last answer shows, and the button waits the server's seconds with its reason",
    ((await s.locator('[data-trust-verify-result="no-break"]').textContent()) ?? "").includes("No break found in 3,738 lines read") && await s.locator("[data-trust-verify]").isDisabled()
      && /check again in (19|20) seconds/.test((await s.locator("[data-trust-verify-wait]").textContent()) ?? ""));
  await shot(s, "C-too-soon");
  await liveAs({ ...real, verify: { last: null, retryAfter: 55, running: true } }); await s.reload();
  await s.locator("[data-trust-verify-wait]").waitFor();
  ok("C (break R2-2): while the firm's own run is going the page says so, with no older answer shown as this one",
    ((await s.locator("[data-trust-verify-wait]").textContent()) ?? "").includes("being checked now") && (await s.locator('[data-trust-verify-result=""]').count()) === 1);
  // Reviewer R3-I1, break R3-1: the run ends while the page is open; the page re-reads by itself and shows the answer.
  const doneAt = new Date().toISOString();
  await liveAs({ ...real, verify: { last: null, retryAfter: 55, running: true } }, { ...real, verify: { last: { result: "no-break", linesRead: 812, checkedAt: doneAt }, retryAfter: 55, running: false } });
  await s.reload(); await s.locator("[data-trust-verify-wait]").waitFor();
  const wasRunning = ((await s.locator("[data-trust-verify-wait]").textContent()) ?? "").includes("being checked now");
  await s.locator('[data-trust-verify-result="no-break"]').waitFor({ timeout: 10_000 }).catch(() => undefined);
  ok("C (reviewer R3-I1): when the firm's own run ends, the page re-reads by itself: the answer shows and the button waits the server's seconds",
    wasRunning && ((await s.locator('[data-trust-verify-result="no-break"]').textContent()) ?? "").includes("No break found in 812 lines read")
      && await s.locator("[data-trust-verify]").isDisabled() && /check again in 5[0-5] seconds/.test((await s.locator("[data-trust-verify-wait]").textContent()) ?? ""));
  await liveAs(real);
  const verifyAs = async (body: unknown, status = 200) => {
    await s.unroute("**/api/platform/trust/verify-chain").catch(() => undefined);
    await s.route("**/api/platform/trust/verify-chain", (r) => r.fulfill({ status, contentType: status === 200 ? "application/json" : "application/problem+json", body: JSON.stringify(body) }));
    await s.reload(); await s.locator("[data-trust-verify]").click();
  };
  await verifyAs({ result: "mismatch", linesRead: 1204, fromSeq: 1204, checkedAt: new Date().toISOString() });
  await s.locator('[data-trust-verify-result="mismatch"]').waitFor();
  const mm = (await s.locator('[data-trust-verify-result="mismatch"]').textContent()) ?? "";
  ok("C: a mismatch says Needs attention, from line 1,204, and contact support", mm.includes("Needs attention") && mm.includes("from line 1,204") && mm.includes("contact support"), mm);
  await shot(s, "C-mismatch");
  await verifyAs({ result: "stopped", linesRead: 50000, checkedAt: new Date().toISOString() });
  await s.locator('[data-trust-verify-result="stopped"]').waitFor();
  ok("C: stopped at the deadline says how many lines and that the platform's check covers the rest", ((await s.locator('[data-trust-verify-result="stopped"]').textContent()) ?? "").includes("Stopped after 50,000 lines"));
  // A press refused 429 re-reads the live state (the live answer, stood in, says 20 s and the last answer).
  await liveAs(real, { ...real, verify: { last: { result: "stopped", linesRead: 50000, checkedAt: lastAt }, retryAfter: 20, running: false } });
  await verifyAs({ title: "Checked a moment ago", status: 429, code: "TOO_SOON", retryAfter: 20, detail: "Your firm's chain was checked 40 seconds ago. You can check again in 20 seconds." }, 429);
  await s.waitForFunction(() => document.querySelector("[data-trust-verify-wait]")?.textContent?.includes("seconds"));
  ok("C: a press refused as too soon re-reads the state: the wait in seconds, the button disabled", /check again in (19|20) seconds/.test((await s.locator("[data-trust-verify-wait]").textContent()) ?? "") && await s.locator("[data-trust-verify]").isDisabled());

  // ------------------------------------------------------------------------------------ B: public /trust
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, reducedMotion: "reduce" });
  const q = await ctx.newPage(); q.on("pageerror", (e) => errs.push(e.message));
  const calls: string[] = []; q.on("request", (r) => { if (new URL(r.url()).pathname.startsWith("/api/")) calls.push(r.url()); });
  await q.goto(`${BASE}/pricing`);
  const link = q.locator("[data-pricing-trust]"); await link.waitFor({ timeout: 20_000 });
  ok("B: Pricing links to the Trust page (\"How we protect your data\")", (await link.textContent()) === "How we protect your data" && (await link.getAttribute("href")) === "/trust");
  await link.click(); await q.waitForURL(/\/trust$/); await q.locator("[data-public-trust]").waitFor();
  calls.length = 0; await q.reload(); await q.locator("[data-public-trust]").waitFor(); await q.waitForTimeout(800);
  const pubCards = await q.locator("[data-trust-card]").count();
  ok("B: the public page needs no sign-in: the banner, four cards (no Your data), the counsel line on each, and the claims file's date",
    pubCards === 4 && (await q.locator('[data-trust-card="data"]').count()) === 0 && (await q.locator("[data-trust-counsel]").allTextContents()).every((c) => c.includes(COUNSEL))
      && ((await q.locator("[data-trust-asof]").textContent()) ?? "").includes(AS_OF) && (await q.locator("[data-trust-proof]").count()) === 0, pubCards);
  // PL-14 (R1.80): the "By the numbers" strip makes the page's one read, IR-14's open coverage read of the published
  // releases (no person, no firm or case data); any other /api request still fails BR-8 here.
  const OPEN_READ = "/api/public/coverage";
  ok("BR-8 pass: the public page sends no request to /api but PL-14's open coverage read", calls.every((c) => new URL(c).pathname === OPEN_READ), calls);
  await q.evaluate(() => fetch("/api/platform/trust/live").catch(() => undefined)); await q.waitForTimeout(300);
  ok("BR-8 fail: the same recorder catches a planted fetch to /api", calls.some((c) => c.includes("/api/platform/trust/live")), calls);
  await shot(q, "B-public-1440");
  for (const w of [400, 1024, 1440]) {
    await q.setViewportSize({ width: w, height: 900 }); await q.waitForTimeout(200);
    const v = await axe(q), side = await noSideways(q);
    ok(`axe (WCAG 2.2 A/AA) on the public page at ${w} px: no violation, no sideways scroll`, v.length === 0 && side, { v, side });
    if (w === 400) await shot(q, "B-public-400");
  }
  // ------------------------------------------------------------------------------------ PL-5: the Trust page's extras
  await q.setViewportSize({ width: 1440, height: 900 }); calls.length = 0; await q.reload(); await q.locator("[data-trust-security]").waitFor();
  const soc2 = (await q.locator("[data-trust-soc2]").textContent()) ?? "";
  ok("PL-5: the security card shows the SOC 2 line with its date and no claim, the security.txt link and the overview link, with the counsel line",
    soc2.includes(SECURITY.soc2.line) && soc2.includes(`As of ${SECURITY.soc2.asOf}`) && soc2.includes("no certification claim")
      && (await q.locator("[data-trust-security-txt]").getAttribute("href")) === "/.well-known/security.txt" && (await q.locator("[data-trust-overview-link]").getAttribute("href")) === SECURITY.policyPath
      && ((await q.locator("[data-trust-security] [data-trust-counsel]").textContent()) ?? "").includes(COUNSEL), soc2);
  const subs = await q.locator("[data-subprocessor]").evaluateAll((els) => els.map((e) => e.getAttribute("data-subprocessor")));
  ok("PL-5: the subprocessors card lists every entry of the one list, in order, each with its location, and the counsel line",
    JSON.stringify(subs) === JSON.stringify(SUBPROCESSORS.map((x) => x.id)) && (await q.locator("[data-subprocessor-location]").allTextContents()).every((t, i) => t.includes(SUBPROCESSORS[i].location))
      && ((await q.locator("[data-trust-subprocessors] [data-trust-counsel]").textContent()) ?? "").includes(COUNSEL), subs);
  ok("PL-5 fail: a list with one entry fewer would not match the page", JSON.stringify(subs) !== JSON.stringify(SUBPROCESSORS.slice(1).map((x) => x.id)));
  await shot(q, "PL5-public-1440");
  // PL-14: the /trust strip's open coverage read is recorded above; the overview page is judged on its own requests.
  await q.locator("[data-proof] [data-proof-value]").first().waitFor(); calls.length = 0;
  await q.locator("[data-trust-overview-link]").click(); await q.waitForURL(/\/trust\/security$/); await q.locator("[data-security-overview]").waitFor();
  await q.waitForTimeout(500);
  ok("PL-5: the overview page shows the banner, the SOC 2 line, the four public cards, the subprocessors and Print or save as PDF; no request to /api",
    (await q.locator("[data-trust-banner]").count()) === 1 && (await q.locator("[data-trust-soc2]").count()) === 1 && (await q.locator("[data-trust-card]").count()) === 4
      && (await q.locator("[data-subprocessor]").count()) === SUBPROCESSORS.length && (await q.locator("[data-security-print]").textContent()) === "Print or save as PDF"
      && (await q.locator("[data-trust-overview-link]").count()) === 0 && calls.length === 0, calls);
  ok("PL-5 (breaker m1, m3): the overview opens at its top and names both dates", (await q.evaluate(() => window.scrollY)) === 0
    && ((await q.locator("[data-security-dates]").textContent()) ?? "").includes(AS_OF) && ((await q.locator("[data-security-dates]").textContent()) ?? "").includes(SUBPROCESSORS_AS_OF));
  await q.evaluate(() => window.scrollTo(0, 600));
  await q.emulateMedia({ media: "print" });
  ok("PL-5: in print the Print button is hidden, the security.txt address is printed in full, and the app header is not sticky (breaker M3, m2)",
    !(await q.locator("[data-security-print]").isVisible()) && ((await q.locator("[data-trust-security-txt-print]").textContent()) ?? "").includes(`${BASE}/.well-known/security.txt`)
      && (await q.locator("[data-app-name]").first().evaluate((e) => getComputedStyle(e).position)) === "static");
  await q.emulateMedia({ media: "screen" });
  for (const w of [375, 1024, 1440]) {
    await q.setViewportSize({ width: w, height: 900 }); await q.waitForTimeout(200);
    const v = await axe(q), side = await noSideways(q);
    ok(`axe (WCAG 2.2 A/AA) on the security overview at ${w} px: no violation, no sideways scroll`, v.length === 0 && side, { v, side });
    await shot(q, `PL5-overview-${w}`);
  }
  await q.goto(`${BASE}/trust`); await q.locator("[data-trust-subprocessors]").waitFor();
  for (const w of [375]) {
    await q.setViewportSize({ width: w, height: 900 }); await q.waitForTimeout(200);
    const v = await axe(q), side = await noSideways(q);
    ok(`axe (WCAG 2.2 A/AA) on the public page with the PL-5 cards at ${w} px: no violation, no sideways scroll`, v.length === 0 && side, { v, side });
    await shot(q, "PL5-public-375");
  }
  await q.evaluate(() => { const b = document.createElement("button"); b.id = "planted"; document.querySelector("[data-public-trust]")!.appendChild(b); });
  ok("axe fail: a planted unlabelled button is found", (await axe(q)).some((v) => v.startsWith("button-name")));
  ok("no page error on any page", errs.length === 0, errs);
} catch (e) {
  ok("the check ran to the end", false, String((e as Error).stack ?? e)); failed++;
} finally { await browser.close(); }
process.exit(summary() + failed ? 1 : 0);
