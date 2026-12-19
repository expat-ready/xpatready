// CL-A (bug cluster A, R1.80; P-1114 "before Film 1"): the Shell's route guard (web/src/lib/shell-route-guard.ts), and the
// rows it closes. In a real browser on an isolated copy, at 1440 and at 390 px, one line per row (each with its fail side):
//   G        the guard's page list is the Shell's route table (App.tsx), path for path, so the two never drift apart;
//   QA-1345  as the Case officer, an address no Content page answers (/content/zz-unknown, /library, /c, /review/change,
//            /library/field) is Page not found (h1) with "Go to your home" → /cases, never "This page is for the
//            configuration people"; fail side: a real Content page (/content) still shows that notice with "Open your
//            cases", and the Configuration author at /library still gets Page not found with "Back to Content";
//   QA-1330  signed in as the Owner, a case page's Sign out lands on the front door `/` with a "Sign in" link, never the
//            simulated case area or "Your sign-in is no longer valid"; fail side: before Sign out the case page is the
//            firm's (the header offers Sign out); (Lead 21) signing in again as the same person and opening the same case shows
//            the firm's frame (Sign out, no simulated person stored, never the simulated case area);
//   QA-1351  as the Case officer, the case list, a case and its client questionnaire log no console error and no refused
//            GET /api/demo/status; the Owner signed in on Tasks neither; API: the case officer and the Owner read
//            /api/demo/status (200), nobody and an unknown name are still refused 401 (the error page's test switch);
//   L        (fresh whole-head review, Important 1) the platform session and a client-money page's state each load first in a
//            Node of their own without "before initialization" (the Sign out listener set is lib/sync/forget-bus.ts, which
//            imports nothing); fail side: the same probe throws on a head whose api.ts imports drafts.tsx;
//   K        axe-core 0 serious or critical (WCAG 2.2 A/AA) on the not-found page and the front door, no sideways scroll,
//            no page error.
// Mutation: on origin/main's web and api every QA-1345, QA-1330 and QA-1351 "pass" line fails. Sample firm and people; live
// AI off, US$0, no model or vendor call. Run from prototype/:
//   zsh studio/tools/isolated.sh cla 4471 start PLATFORM_IDENTITY=local AI_LIVE=off && tsx studio/tests/check_cluster_a_shell_route_guard.ts 4471 xr_studio_cla
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { chromium, type BrowserContext, type Page } from "playwright";
import { call, firms, openCase, PORT, signInStaff, sql, yearsAgo } from "../acceptance/lib/m3.ts";
import { recorder } from "./runtime/api.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
import shell from "./lib/shell.cjs";   // UI-3a: Sign out is in the user menu (the header's control opens it)
import { STUDIO_PAGES } from "../web/src/lib/shell-route-guard.ts";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

if (PORT === 4400) { console.log("refused: never the demo"); process.exit(2); }
const { ok, summary } = recorder();
const BASE = `http://localhost:${PORT}`;
const AUTHOR = "user-A", OFFICER = "user-O", OWNER = "user-R";

// ------------------------------------------------------------------------------------------------ G: one list
{
  const app = readFileSync(new URL("../web/src/App.tsx", import.meta.url), "utf8");
  const shell = app.slice(app.indexOf("function Shell()"), app.indexOf("</Routes>", app.indexOf("function Shell()")));
  const paths = [...shell.matchAll(/<Route path="([^"]+)"/g)].map((m) => m[1]).filter((p) => p !== "*");
  ok("CL-A G: the guard's page list is the Shell's route table, path for path", JSON.stringify(paths) === JSON.stringify([...STUDIO_PAGES]), { shell: paths.length, guard: STUDIO_PAGES.length, onlyShell: paths.filter((p) => !(STUDIO_PAGES as readonly string[]).includes(p)), onlyGuard: STUDIO_PAGES.filter((p) => !paths.includes(p)) });
}

// ------------------------------------------------------------------------------------------------ L: load order
{
  const studio = fileURLToPath(new URL("..", import.meta.url));
  const dir = mkdtempSync(join(tmpdir(), "cla-load-"));
  for (const m of ["modules/platform/session.ts", "modules/client-money/trust/state.ts"]) {
    const probe = join(dir, m.replace(/\W/g, "_") + ".mts");
    writeFileSync(probe, `import(${JSON.stringify(join(studio, "web/src", m))}).then(() => { console.log("LOADED"); process.exit(0); }, (e) => { console.log("ERR " + String(e).slice(0, 200)); process.exit(1); });\n`);
    let out: string;
    try { out = execFileSync("npx", ["tsx", "--tsconfig", join(studio, "web/tsconfig.json"), probe], { cwd: studio, encoding: "utf8", timeout: 180_000 }); } catch (e) { out = String((e as { stdout?: string }).stdout ?? e); }
    ok(`CL-A L: ${m} loads first with no "before initialization" (no import cycle through the Sign out listeners)`, out.includes("LOADED") && !/before initialization/.test(out), { out: out.trim().slice(0, 200) });
  }
}

// ------------------------------------------------------------------------------------------------ setup (Sample)
const comboId = (key: string) => sql(`select c.id from combination c where c.combination_key='${key}' and exists (select 1 from config_release r where r.combination_id=c.id)`);
if (!comboId("vv.single")) { const l = await call("POST", "/demo/load", { sample: "configured" }, AUTHOR); if (l.status >= 300) { console.error("STOP  the configured checkpoint did not load", l.status); process.exit(2); } }
const f = await firms();
const officer = f.officer ?? OFFICER;
const real = await openCase(comboId("vv.single")!, [{ role: "principal", name: "Sample Cluster A", dob: yearsAgo(40) }], f.rep ? { representative: f.rep, caseOfficers: [officer] } : undefined);
if (!real.id) { console.error("STOP  setup: no case opened"); process.exit(2); }

// ------------------------------------------------------------------------------------------------ QA-1351: the API
{
  const as = async (actor: string | null) => (await fetch(`${BASE}/api/demo/status`, { headers: actor === null ? {} : { "x-actor": actor } })).status;
  const o = await as(OFFICER), r = await as(OWNER), a = await as(AUTHOR), none = await as(null), unknown = await as("zz-nobody");
  ok("CL-A QA-1351 pass (API): the Case officer and the Owner read GET /api/demo/status (200), as the Configuration author does", o === 200 && r === 200 && a === 200, { officer: o, owner: r, author: a });
  { const body = async (actor: string) => (await (await fetch(`${BASE}/api/demo/status`, { headers: { "x-actor": actor } })).json()) as Record<string, unknown>;
    const caseSide = await body(OFFICER), client = await body("user-P"), author = await body(AUTHOR);
    ok("CL-A QA-1351 pass (API, breaker S2): a case person or a client gets only { local: true }, never the demo's counts, folder or file hashes; the Configuration author still gets the demo's state", JSON.stringify(caseSide) === "{\"local\":true}" && JSON.stringify(client) === "{\"local\":true}" && "scope" in author && "loaded" in author, { caseSide, client, author: Object.keys(author) }); }
  ok("CL-A QA-1351 fail side (API): nobody and an unknown name are still refused 401 (the error page's test switch reads it)", none === 401 && unknown === 401, { none, unknown });
}

const browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
const pageErrors: string[] = [];
type Watch = { consoleErrors: string[]; refused: string[] };
async function open(width: number, who: { actor?: string; staff?: string }): Promise<{ ctx: BrowserContext; p: Page; w: Watch }> {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1, colorScheme: "light", reducedMotion: "reduce" });
  if (who.actor) await ctx.addInitScript((a) => { try { if (!sessionStorage.getItem("cla-init")) { localStorage.setItem("xr-actor", a); sessionStorage.setItem("cla-init", "1"); } } catch { /* private window */ } }, who.actor);
  if (who.staff && !(await signInStaff(ctx, BASE, who.staff))) { console.error("STOP  setup: the local sign-in is missing (start the copy with PLATFORM_IDENTITY=local)"); process.exit(2); }
  const p = await ctx.newPage();
  const w: Watch = { consoleErrors: [], refused: [] };
  p.on("pageerror", (e) => pageErrors.push(`${width}: ${e.message}`));
  p.on("console", (m) => { if (m.type() === "error") w.consoleErrors.push(m.text().slice(0, 160)); });
  p.on("response", (r) => { if (r.status() >= 400 && /\/api\/demo\/status(\?|$)/.test(r.url())) w.refused.push(`${r.status()} ${new URL(r.url()).pathname}`); });
  return { ctx, p, w };
}
/** Signs in as the Owner through the local stand-in on its own page (recording off shows it, IR-1), as a person does. */
const OWNER_EMAIL = sql(`select email from platform_staff where actor_id = '${OWNER}' limit 1`);
async function signInHere(p: Page): Promise<boolean> {
  if (!OWNER_EMAIL) return false;
  await p.goto(`${BASE}/account?recording=off`, { waitUntil: "networkidle" });
  const key = p.getByLabel("Firm key");
  if (!(await key.waitFor({ timeout: 30_000 }).then(() => true, () => false))) return false;
  await key.fill("sample-firm"); await p.getByLabel("Work email").fill(OWNER_EMAIL);
  await p.getByRole("button", { name: "Sign in", exact: true }).click();
  return key.waitFor({ state: "detached", timeout: 30_000 }).then(() => true, () => false);
}
const h1s = async (p: Page) => (await p.locator("h1").allInnerTexts()).map((t) => t.trim()).filter(Boolean);
const sideways = (p: Page) => p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
async function axe(p: Page, name: string) {
  const r = await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
  const bad = r.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  ok(`CL-A K: axe 0 serious or critical on ${name}`, bad.length === 0, bad.map((v) => `${v.id}: ${v.nodes.length}`));
}

const STRAY = ["/content/zz-unknown", "/library", "/c", "/review/change", "/library/field"];
try {
  for (const width of [1440, 390]) {
    // ---------------------------------------------------------------------------------------- QA-1345
    {
      const { ctx, p } = await open(width, { actor: OFFICER });
      const seen: Record<string, unknown> = {};
      let good = 0;
      for (const at of STRAY) {
        await p.goto(`${BASE}${at}`);
        const nf = await p.locator("[data-not-found]").waitFor({ timeout: 30_000 }).then(() => true, () => false);
        const home = await p.locator("[data-not-found-home]").getAttribute("href").catch(() => null);
        const notice = await p.getByText("This page is for the configuration people").count();
        const h = await h1s(p);
        seen[at] = { nf, home, notice, h1: h, title: await p.title() };
        const words = (await p.locator("[data-not-found-home]").innerText().catch(() => "")).trim();   // review Nit 1
        seen[at] = { ...(seen[at] as object), words };
        if (nf && h.includes("Page not found") && home === "/cases" && words === "Go to your home" && notice === 0 && /Page not found/.test(await p.title())) good++;
        if (at === "/library") { await axe(p, `the Case officer's Page not found at ${width} px`); ok(`CL-A K: no sideways scroll on the Case officer's Page not found at ${width} px`, !(await sideways(p))); }
      }
      ok(`CL-A QA-1345 pass @${width}: as the Case officer, every stray Content address (${STRAY.length}) is Page not found (h1, tab) with "Go to your home" → /cases, never the configuration people's notice`, good === STRAY.length, seen);
      await p.goto(`${BASE}/content`);
      const kept = await p.getByText("This page is for the configuration people").waitFor({ timeout: 30_000 }).then(() => true, () => false);
      ok(`CL-A QA-1345 fail side @${width}: a real Content page (/content) still tells the Case officer it is for the configuration people, with "Open your cases"`, kept && (await p.getByRole("link", { name: "Open your cases" }).count()) === 1 && (await p.locator("[data-not-found]").count()) === 0);
      await ctx.close();
    }
    {
      const { ctx, p } = await open(width, { actor: AUTHOR });
      await p.goto(`${BASE}/library`);
      const back = await p.locator("[data-not-found-back]").waitFor({ timeout: 30_000 }).then(async () => p.locator("[data-not-found-back]").innerText(), () => null);
      ok(`CL-A QA-1345 fail side @${width}: the Configuration author at /library still gets Page not found with "Back to Content" (unchanged)`, back?.trim() === "Back to Content", back);
      await ctx.close();
    }

    // ---------------------------------------------------------------------------------------- QA-1351
    {
      const { ctx, p, w } = await open(width, { actor: OFFICER });
      const walked: Record<string, unknown> = {};
      for (const [name, at, ready] of [["the case list", "/cases", "[data-case-number]"], ["the case", `/cases/${real.id}`, "main h1"], ["its client questionnaire", `/cases/${real.id}/questionnaire`, "main h1"]] as const) {
        w.consoleErrors.length = 0; w.refused.length = 0;
        await p.goto(`${BASE}${at}`, { waitUntil: "networkidle" });
        await p.locator(ready).first().waitFor({ timeout: 30_000 }).catch(() => undefined);
        await p.waitForTimeout(500);
        walked[name] = { console: [...w.consoleErrors], refused: [...w.refused] };
      }
      const clean = Object.values(walked).every((x) => (x as { console: string[]; refused: string[] }).console.length === 0 && (x as { refused: string[] }).refused.length === 0);
      ok(`CL-A QA-1351 pass @${width}: as the Case officer, the case list, a case and its client questionnaire log no console error and no refused GET /api/demo/status`, clean, walked);
      await ctx.close();
    }
    {
      const { ctx, p, w } = await open(width, { actor: OWNER, staff: OWNER });
      await p.goto(`${BASE}/tasks`, { waitUntil: "networkidle" });
      await p.locator("main h1").first().waitFor({ timeout: 30_000 }).catch(() => undefined);
      await p.waitForTimeout(500);
      ok(`CL-A QA-1351 pass @${width}: the Owner, signed in, on Tasks: no refused GET /api/demo/status and no console error`, w.refused.length === 0 && w.consoleErrors.length === 0, { refused: w.refused, console: w.consoleErrors });
      await ctx.close();
    }

    // ---------------------------------------------------------------------------------------- QA-1330
    {
      const { ctx, p } = await open(width, {});
      if (!(await signInHere(p))) { console.error("STOP  setup: the local sign-in page did not sign in (start the copy with PLATFORM_IDENTITY=local)"); process.exit(2); }
      await p.goto(`${BASE}/cases/${real.id}`, { waitUntil: "networkidle" });
      // UI-3a (#7789): Sign out is in the user menu; the header's control is its button (shell.signOutControl).
      const out = shell.signOutControl(p);
      const before = await out.first().waitFor({ timeout: 30_000 }).then(() => true, () => false);
      ok(`CL-A QA-1330 fail side @${width}: before Sign out the case page is the firm's (the header offers Sign out)`, before && (await out.count()) === 1);
      if (before) await shell.signOutViaUserMenu(p);
      await p.locator("[data-door-sign-in]").first().waitFor({ timeout: 30_000 }).catch(() => undefined);
      await p.waitForTimeout(1000);
      const at = new URL(p.url()).pathname;
      const body = await p.locator("body").innerText();
      const signIn = p.locator("[data-door-sign-in]").first();
      const link = (await signIn.count()) ? { text: (await signIn.innerText()).trim(), href: await signIn.getAttribute("href"), shown: await signIn.isVisible() } : null;
      ok(`CL-A QA-1330 pass @${width}: Sign out on a case page lands on the front door / with a "Sign in" link, never the simulated case area or "no longer valid"`,
        at === "/" && link?.text === "Sign in" && !!link.href && link.shown && !/no longer valid|could not be opened/i.test(body) && (await p.locator('[data-frame="cases"]').count()) === 0 && (await out.count()) === 0,
        { at, link, frames: await p.locator("[data-frame]").evaluateAll((ns) => ns.map((n) => n.getAttribute("data-frame"))), body: body.slice(0, 160) });
      if (at === "/") { await axe(p, `the front door after Sign out at ${width} px`); ok(`CL-A K: no sideways scroll on the front door after Sign out at ${width} px`, !(await sideways(p))); }
      // Lead 21 (comment 7845538196): sign in again as the same person, open the same case: the firm's frame, no simulated person.
      const again = await signInHere(p);
      await p.goto(`${BASE}/cases/${real.id}`, { waitUntil: "networkidle" });
      const back = await out.first().waitFor({ timeout: 30_000 }).then(() => true, () => false);
      const actor = await p.evaluate(() => localStorage.getItem("xr-actor"));
      ok(`CL-A QA-1330 pass @${width} (Lead 21): signed in again as the same person, the same case shows the firm's frame (Sign out), no simulated person stored, never the simulated case area`,
        again && back && (await out.count()) === 1 && actor === null && (await p.locator('[data-frame="cases"]').count()) === 0 && !/no longer valid|could not be opened/i.test(await p.locator("body").innerText()),
        { again, back, actor, frames: await p.locator("[data-frame]").evaluateAll((ns) => ns.map((n) => n.getAttribute("data-frame"))) });
      await ctx.close();
    }
  }
  ok("CL-A K: no page error on any walked page", pageErrors.length === 0, pageErrors.slice(0, 5));
} finally {
  await browser.close();
}
process.exit(summary());
