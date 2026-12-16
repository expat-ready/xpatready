// CP1-PORTAL-SWITCH-UI (QA-1265, R1.62; Lead 2 on #7144): the case page's "Client portal" switch and Settings › Advanced's
// "Client portal for new cases", walked in a browser on an isolated copy (its own database and port, never :4400), with the
// API read underneath. Each step with a pass and a fail:
//   U1 a key-holder (the Owner, agent/portal:configure-visibility) turns the case's switch on by keyboard, and the client's
//      portal Home then lists the case's to-dos; fail: before, with the switch off, Home lists none.
//   U2 without the key (a Case Officer) the switch is absent from the case page; fail: the same change through the API with
//      that session is 403 and the stored value is unchanged.
//   U3 another firm's Owner on the case's address sees "This case could not be opened" (the server's 404 words) and no
//      switch, and the switch's routes answer 404; fail: the first firm's Owner sees the switch. The switch itself shows the
//      server's words for a 404 read and a 403 change (the real answers, replayed onto the Owner's page).
//   U4 an Owner sets the firm default on in Settings › Advanced by keyboard; a case opened after it follows it (on, not set
//      on the case), on the page and in the API; fail: a case opened before keeps off; a Case Officer sees no default
//      section, and its PUT is 403.
//   U5 keyboard only (above); axe-core WCAG 2.2 A/AA on main of the case page (switch drawn) and Advanced; no sideways
//      scroll at 400, 1024 and 1440 px.
// Sample people only; US$0, live AI off. Screenshots (deviceScaleFactor 1) in product/screens/CP1-PORTAL-SWITCH-UI/screenshots/.
// Run from prototype/:
//   zsh studio/tools/isolated.sh cp1swui 4442 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_cp1_portal_switch_ui_browser.ts 4442 xr_studio_cp1swui
import "reflect-metadata";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium, type Locator, type Page } from "playwright";
import launchLib from "../acceptance/lib/launch-options.cjs";
import { seedSampleFirms } from "../api/src/platform/seed-sample-firms.ts";
import { recorder } from "./runtime/api.ts";
import { cp1Family, OFFICER, REP } from "./runtime/cp1-family.ts";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const PORT = Number(process.argv[2] ?? 4442), DBNAME = process.argv[3] ?? "xr_studio_cp1swui";
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const SHOTS = join(import.meta.dirname, "..", "..", "..", "product", "screens", "CP1-PORTAL-SWITCH-UI", "screenshots"); mkdirSync(SHOTS, { recursive: true });
const { ok, summary } = recorder();
const VIS = "agent/portal:configure-visibility", POL = "agent/portal:configure-policy";

const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });
await seedSampleFirms(db);   // the second firm (sample-solo) for U3
await db.$disconnect();
const browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
const errs: string[] = [];
try {
  const F = await cp1Family(PORT, DBNAME, "swui");
  const { caseId, A, api, call, sql } = F;
  const BASE = `http://localhost:${PORT}`, home = `${BASE}/portal/sample-firm`;
  const signIn = async (actorId: string, firmKey = "sample-firm") => (await api(null, "POST", "/platform/session/local", { firmKey, actorId, secondStep: true })).body?.token as string ?? "";
  const TR = await signIn(REP), TO = await signIn(OFFICER), TS = await signIn("user-S", "sample-solo");
  const keysOf = async (t: string) => ((await api(t, "GET", "/platform/me")).body?.keys ?? []) as string[];
  const [kR, kO, kS] = [await keysOf(TR), await keysOf(TO), await keysOf(TS)];
  ok("U setup: the Sample family and Client A's portal; the Owner holds both portal keys, the Case Officer neither, another firm's Owner the visibility key",
    !!caseId && !!A.token && kR.includes(VIS) && kR.includes(POL) && !kO.includes(VIS) && !kO.includes(POL) && kS.includes(VIS), { A: A.detail, kO: kO.filter((k) => k.includes("portal")) });
  await api(TR, "PUT", "/platform/portal/default", { on: false });   // a re-used copy starts from the Sample default
  const swApi = (t: string, id: string, on?: boolean) => api(t, on === undefined ? "GET" : "PUT", `/platform/cases/${id}/portal-switch`, on === undefined ? undefined : { on });

  const staffTab = async (token: string, actor: string, width = 1440, openDetails: string[] = []) => {
    const ctx = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1, colorScheme: "light", reducedMotion: "reduce" });
    await ctx.addInitScript((x) => {
      sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: x.token, expiresAt: Date.now() + 3_600_000 })); localStorage.setItem("xr-actor", x.actor);
      for (const id of x.open) localStorage.setItem(`xr-case-details:${id}`, "open");
    }, { token, actor, open: openDetails });
    const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(e.message)); return p;
  };
  const portalTab = async () => {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
    await ctx.addInitScript((t) => { sessionStorage.setItem("xr-portal-session", JSON.stringify({ token: t, firmKey: "sample-firm", expiresAt: Date.now() + 3_000_000 })); }, A.token);
    const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(e.message)); return p;
  };
  const todos = async (p: Page) => {
    await p.goto(home);
    await p.waitForFunction(() => { const s = document.querySelector("[data-portal-todos]")?.getAttribute("data-portal-todos"); return s === "todos" || s === "empty" || s === "error"; }, undefined, { timeout: 30_000 });
    return { state: await p.locator("[data-portal-todos]").getAttribute("data-portal-todos"), mine: await p.locator(`[data-portal-todo^="${caseId}~"]`).count() };
  };
  const reach = async (p: Page, target: Locator, max = 300) => {
    for (let i = 0; i < max; i++) { if (await target.evaluate((el) => el === document.activeElement).catch(() => false)) return true; await p.keyboard.press("Tab"); }
    return false;
  };
  const casePage = async (p: Page, id: string) => { await p.goto(`${BASE}/cases/${id}`); await p.locator("[data-case-details-body]").waitFor({ state: "attached", timeout: 60_000 }); };
  const settled = (p: Page) => p.waitForFunction(() => { const s = document.querySelector("[data-case-portal-switch]")?.getAttribute("data-case-portal-switch"); return s === "on" || s === "off" || s === "error"; }, undefined, { timeout: 30_000 }).then(() => true, () => false);
  const axe = async (p: Page) => (await new AxeBuilder({ page: p }).include("main").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0]?.target}`);
  const fits = async (p: Page, what: string, shot: string) => {
    for (const w of [400, 1024, 1440]) {
      await p.setViewportSize({ width: w, height: 900 }); await p.waitForTimeout(250);
      const side = await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1), v = await axe(p);
      ok(`U5 ${what} at ${w} px: no WCAG 2.2 A/AA violation in main, no sideways scroll`, v.length === 0 && !side, { v, side });
      await p.screenshot({ path: join(SHOTS, `cp1-portal-switch-${shot}-${w}.png`) });
    }
    await p.setViewportSize({ width: 1440, height: 900 });
  };

  // ------------------------------------------------------------------------------------------------ U1 a key-holder turns it on
  const client = await portalTab();
  const before = await todos(client);
  ok("U1 fail: with the switch off (the firm default) the client's portal Home lists none of the case's to-dos", before.state === "empty" && before.mine === 0, before);
  const owner = await staffTab(TR, REP, 1440, [caseId]);
  await casePage(owner, caseId);
  const s1 = await settled(owner);
  const sw = owner.locator("[data-case-portal-switch]"), ctl = sw.locator("[data-portal-switch-control]");
  ok("U1 pass: the Owner's case page draws the Client portal switch, off, following the firm's default, with its state in words",
    s1 && (await sw.getAttribute("data-case-portal-switch")) === "off" && (await ctl.getAttribute("aria-checked")) === "false" && (await sw.locator("[data-portal-switch-state]").innerText()) === "Off"
      && (await sw.locator("[data-portal-switch-words]").innerText()).includes("Follows the firm's default (off)"), await sw.innerText().catch(() => ""));
  await fits(owner, "the case page with the switch (Owner)", "case-off");
  await owner.goto(`${BASE}/cases/${caseId}`); await settled(owner);
  const reached = await reach(owner, ctl);
  if (reached) await owner.keyboard.press("Space");
  const on = await owner.waitForFunction(() => document.querySelector("[data-case-portal-switch]")?.getAttribute("data-case-portal-switch") === "on", undefined, { timeout: 15_000 }).then(() => true, () => false);
  const stored = await swApi(TR, caseId);
  ok("U1/U5 pass: by keyboard only (Tab to the switch, Space) the Owner turns it on; the server stores it on the case, and the page says it is set on this case",
    reached && on && stored.body?.portalOn === true && stored.body?.setOnCase === true && (await sw.locator("[data-portal-switch-words]").innerText()).includes("Set on this case"), { reached, on, stored: stored.text.slice(0, 160) });
  const after = await todos(client);
  ok("U1 pass: the client's portal Home now lists the case's to-dos", after.state === "todos" && after.mine > 0, after);
  await fits(owner, "the case page with the switch on (Owner)", "case-on");

  // ------------------------------------------------------------------------------------------------ U2 without the key
  const officer = await staffTab(TO, OFFICER, 1440, [caseId]);
  await casePage(officer, caseId);
  await officer.locator("[data-case-portal-switch]").waitFor({ timeout: 5_000 }).catch(() => undefined);   // give a wrongly drawn switch its time
  await officer.waitForLoadState("networkidle").catch(() => undefined);
  ok("U2 pass: a Case Officer (no agent/portal:configure-visibility) sees the case's Details but no Client portal switch, and no Tab stop on it",
    (await officer.locator("[data-case-details-body]").isVisible()) && (await officer.locator("[data-case-portal-switch], [data-portal-switch-control]").count()) === 0);
  const refused = await swApi(TO, caseId, false), still = await swApi(TR, caseId);
  ok("U2 fail: the same change through the API with the Case Officer's session is 403, and the case stays on", refused.status === 403 && still.body?.portalOn === true, { refused: refused.status, still: still.body?.portalOn });

  // ------------------------------------------------------------------------------------------------ U3 another firm's case
  const other = await staffTab(TS, REP, 1440, [caseId]);
  await other.goto(`${BASE}/cases/${caseId}`);
  // STRAY-CASE-NOTFOUND (QA-1343, IR-12 BR-6): another firm's case is answered 404, as a case that does not exist (QA-896),
  // so its address shows the one Page not found, the same as an unknown case's (never a word that tells the two apart).
  const page404 = await other.locator("[data-not-found]").waitFor({ timeout: 60_000 }).then(() => true, () => false);
  const api404 = await swApi(TS, caseId), put404 = await swApi(TS, caseId, false), afterOther = await swApi(TR, caseId);
  ok("U3 pass: another firm's Owner opening the case's address sees Page not found (as for a case that does not exist), and no switch; the switch's own read and write answer 404 and change nothing",
    page404 && (await other.locator("[data-not-found-back]").getAttribute("href")) === "/cases" && (await other.locator("[data-case-portal-switch], [data-portal-switch-control]").count()) === 0
      && api404.status === 404 && put404.status === 404 && afterOther.body?.portalOn === true, { api404: api404.status, put404: put404.status });
  ok("U3 fail: the first firm's Owner on the same address sees the case and its switch, no refusal",
    (await owner.locator("[data-portal-switch-control]").count()) === 1 && (await owner.locator("[data-portal-switch-problem]").count()) === 0);
  // The switch shows the server's own words for a 404 or a 403 where the person acted: the real answers above (another firm's
  // 404, the Case Officer's 403) are replayed onto the Owner's page, as when a case or a key is taken away while it is open.
  const words = (x: { body: Record<string, unknown> | null }) => String(x.body?.detail ?? x.body?.title ?? "");
  const w404 = words(api404), w403 = words(refused);
  const fake = (status: number, body: string) => ({ status, contentType: "application/problem+json", body });
  await owner.route(`**/api/platform/cases/${caseId}/portal-switch`, (r) => r.request().method() === "GET" ? r.fulfill(fake(404, api404.text)) : r.continue());
  await owner.reload(); await settled(owner);
  const shown404 = (await owner.locator("[data-portal-switch-problem]").innerText().catch(() => "")).trim();
  ok("U3 pass: a 404 on the switch's read shows the server's words (role alert) and no switch control",
    !!w404 && shown404 === w404 && (await owner.locator("[data-portal-switch-problem]").getAttribute("role")) === "alert" && (await owner.locator("[data-portal-switch-control]").count()) === 0, { shown404, w404 });
  await owner.unroute(`**/api/platform/cases/${caseId}/portal-switch`);
  await owner.route(`**/api/platform/cases/${caseId}/portal-switch`, (r) => r.request().method() === "PUT" ? r.fulfill(fake(403, refused.text)) : r.continue());
  await owner.reload(); await settled(owner);
  // Meanwhile someone else turns it off (the page still shows on): after the refusal the switch must show the stored value.
  await swApi(TR, caseId, false);
  await owner.locator("[data-portal-switch-control]").click();
  await owner.locator("[data-portal-switch-problem]").waitFor({ timeout: 15_000 }).catch(() => undefined);
  const shown403 = (await owner.locator("[data-portal-switch-problem]").innerText().catch(() => "")).trim();
  ok("U3 pass: a 403 on the switch's change shows the server's words where the person acted",
    !!w403 && shown403 === w403 && (await owner.locator("[data-portal-switch-problem]").getAttribute("role")) === "alert", { shown403, w403 });
  const reread = await owner.waitForFunction(() => document.querySelector("[data-case-portal-switch]")?.getAttribute("data-case-portal-switch") === "off", undefined, { timeout: 10_000 }).then(() => true, () => false);
  ok("U3 fail: after the refusal the switch does not keep the value the page had (on): it re-reads and shows the stored value (off)", reread);
  await owner.unroute(`**/api/platform/cases/${caseId}/portal-switch`);
  // A double click sends one change, not two (which would end where it started).
  await swApi(TR, caseId, true); await owner.reload(); await settled(owner);
  let puts = 0; const count = (q: import("playwright").Request) => { if (q.method() === "PUT" && q.url().includes("/portal-switch")) puts++; };
  owner.on("request", count);
  await owner.locator("[data-portal-switch-control]").dblclick();
  await owner.waitForFunction(() => document.querySelector("[data-case-portal-switch]")?.getAttribute("data-case-portal-switch") === "off", undefined, { timeout: 10_000 }).catch(() => undefined);
  await owner.waitForTimeout(1_500); owner.off("request", count);
  const dbl = await swApi(TR, caseId);
  ok("U3 fail (double click): a double click on the switch sends one PUT and the case ends off, not back on", puts === 1 && dbl.body?.portalOn === false, { puts, stored: dbl.body?.portalOn });
  await swApi(TR, caseId, true); await owner.reload(); await settled(owner);

  // ------------------------------------------------------------------------------------------------ U4 the firm default
  const VV = sql(`select id from combination where combination_key = 'vv.single'`);
  const openCase = async (ref: string) => (await call("POST", "/runtime/cases", { combinationId: VV, reference: ref, clientActor: "user-P", principal: { displayName: `Sample Client ${ref}` }, representative: REP, caseOfficers: [OFFICER] }, OFFICER)).body?.id as string;
  const OLD = await openCase(`SWUI-OLD-${F.run}`);
  await officer.goto(`${BASE}/platform/advanced`);
  await officer.locator("[data-firm-switch]").first().waitFor({ timeout: 60_000 }); await officer.waitForLoadState("networkidle").catch(() => undefined);
  const offRefused = await api(TO, "PUT", "/platform/portal/default", { on: true });
  ok("U4 fail: a Case Officer's Settings › Advanced has no Client portal default, and its PUT is 403", (await officer.locator("[data-portal-default]").count()) === 0 && offRefused.status === 403, offRefused.status);
  await owner.goto(`${BASE}/platform/advanced`);
  const dflt = owner.locator("[data-portal-default]");
  await owner.waitForFunction(() => document.querySelector("[data-portal-default]")?.getAttribute("data-portal-default") === "off", undefined, { timeout: 30_000 });
  await fits(owner, "Settings › Advanced with the portal default (Owner)", "advanced");
  await owner.goto(`${BASE}/platform/advanced`); await dflt.locator("[data-portal-default-control]").waitFor({ timeout: 30_000 });
  const reachedD = await reach(owner, dflt.locator("[data-portal-default-control]"));
  if (reachedD) await owner.keyboard.press("Space");
  const dOn = await owner.waitForFunction(() => document.querySelector("[data-portal-default]")?.getAttribute("data-portal-default") === "on", undefined, { timeout: 15_000 }).then(() => true, () => false);
  const NEW = await openCase(`SWUI-NEW-${F.run}`);
  const [n, o] = [await swApi(TR, NEW), await swApi(TR, OLD)];
  ok("U4/U5 pass: by keyboard the Owner sets the firm default on; a case opened after it is on and follows the default (not set on the case)",
    reachedD && dOn && (await api(TR, "GET", "/platform/portal/default")).body?.on === true && n.body?.portalOn === true && n.body?.setOnCase === false, { reachedD, dOn, n: n.text.slice(0, 160) });
  ok("U4 fail: a case opened before the change keeps off", o.body?.portalOn === false, o.text.slice(0, 160));
  await casePage(owner, NEW);
  await localStorageOpen(owner, NEW);
  const s4 = await settled(owner);
  ok("U4 pass: the new case's page shows the switch on, following the firm's default (on)",
    s4 && (await owner.locator("[data-case-portal-switch]").getAttribute("data-case-portal-switch")) === "on" && (await owner.locator("[data-portal-switch-words]").innerText()).includes("Follows the firm's default (on)"));
  await api(TR, "PUT", "/platform/portal/default", { on: false });   // the Sample default again, for later checks on this copy
  ok("U browser: no page error", errs.length === 0, errs.slice(0, 3));
} catch (e) {
  ok(`U browser: the check ran to its end (crashed: ${(e as Error).message})`, false);
} finally {
  await browser.close();
}
process.exit(summary() ? 1 : 0);

/** Opens the case's Details fold (kept per case) and reloads, as a person who opened it before would see it. */
async function localStorageOpen(p: Page, id: string) {
  if ((await p.locator("[data-case-details]").getAttribute("data-case-details")) === "open") return;
  await p.evaluate((x) => localStorage.setItem(`xr-case-details:${x}`, "open"), id); await p.reload();
  await p.locator("[data-case-details-body]").waitFor({ state: "attached", timeout: 60_000 });
}
