// BASICS-SWEEP-NAV N10 (qa basics sweep of navigation and the frame, 17 Dec; findings in
// product/qa/basics-sweep/BASICS-SWEEP-NAV.md): three empty lists said how a record appears but gave no way to go and do
// it, a dead end on a new firm's first day. With a pass and a fail per rule:
//   R1 (Owner, Case officer) empty Clients offers "Open Prospects", empty Prospects (the pipeline) "Open Leads", empty
//      Employers "Open corporate prospects"; each link opens that page (its heading) on the right view;
//   R2 fail guard: Clients searched for a name that matches nothing shows "Clear search", not the empty firm's next step.
// Sample firm (no clients, prospects or employers on a fresh copy) and Sample staff only; US$0, no model call; live AI off.
// Screenshots (deviceScaleFactor 1, git-ignored) in studio/var/basics-empty/. Run from prototype/:
//   zsh studio/tools/isolated.sh basicsempty 4478 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_basics_nav_empty_next_browser.ts 4478 xr_studio_basicsempty
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium, type Browser, type Page } from "playwright";
import { recorder } from "./runtime/api.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";

const [PORT, DBNAME] = [Number(process.argv[2] ?? 4478), process.argv[3] ?? "xr_studio_basicsempty"];
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`;
const SHOTS = join(import.meta.dirname, "..", "var", "basics-empty"); mkdirSync(SHOTS, { recursive: true });
const { ok, summary } = recorder();

const api = async (t: string | null, method: string, path: string, body?: unknown) => {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { "content-type": "application/json", ...(t ? { authorization: `Bearer ${t}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await r.text(); let j: { token?: string } | null = null; try { j = JSON.parse(text) as { token?: string }; } catch { /* not JSON */ }
  return { status: r.status, body: j, text };
};
const signIn = async (actorId: string): Promise<string> => {
  const r = await api(null, "POST", "/platform/session/local", { firmKey: "sample-firm", actorId, secondStep: true });
  if (!r.body?.token) { console.error(`STOP  local sign-in refused for ${actorId} (start the copy with PLATFORM_IDENTITY=local): ${r.text.slice(0, 300)}`); process.exit(2); }
  return r.body.token;
};
await api(null, "GET", "/platform/me");   // the app seeds the Sample firms at start; this only waits for it
const OWNER = await signIn("user-R"), OFFICER = await signIn("user-O");

const browser: Browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
const errs: string[] = [];
const tab = async (token: string) => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, colorScheme: "light", reducedMotion: "reduce" });
  await ctx.addInitScript((t) => sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: t, expiresAt: Date.now() + 3_600_000 })), token);
  const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(e.message)); return p;
};
const heading = async (p: Page) => { await p.locator("main h1").first().waitFor({ timeout: 20_000 }); return ((await p.locator("main h1").first().textContent()) ?? "").trim(); };

/** The empty page, the words it already says, the next step's link words, and where the link lands (address and heading). */
const CASES = [
  { path: "/clients", says: "A client appears when a prospect is won.", link: "Open Prospects", lands: /\/front-office\/pipeline$/, h1: "Pipeline" },
  { path: "/front-office/pipeline", says: "No prospects yet. Engage a lead to start one.", link: "Open Leads", lands: /\/front-office\/leads$/, h1: "Leads" },
  { path: "/corporate/employers", says: "No employers yet.", link: "Open corporate prospects", lands: /\/front-office\/pipeline\?type=corporate$/, h1: "Pipeline" },
] as const;

try {
  for (const [who, token] of [["Owner", OWNER], ["Case officer", OFFICER]] as const) {
    const p = await tab(token);
    for (const c of CASES) {
      await p.goto(BASE + c.path); await heading(p);
      const empty = p.getByText(c.says).first();
      await empty.waitFor({ timeout: 20_000 });
      const next = p.locator("main [data-empty-next]");
      const words = (await next.count()) ? ((await next.first().textContent()) ?? "").trim() : null;
      ok(`BASICS-NAV N10 R1 (${who}): empty ${c.path} says how a record appears and offers "${c.link}"`, words === c.link, { words });
      if (who === "Owner") await p.screenshot({ path: join(SHOTS, `owner${c.path.replace(/\//g, "-")}@1440.png`) });
      if (words === c.link) {
        await next.first().click();
        // An in-app move: no load event to wait for. No pause before the click: the list's search timer must not undo the move.
        const moved = await p.waitForFunction((re) => new RegExp(re).test(location.pathname + location.search), c.lands.source, { timeout: 20_000 }).then(() => true, () => false);   // a timeout is this check's FAIL
        // A move to another page is a transition (workspace.tsx): the old page stays drawn until the new one is ready.
        const landed = await p.locator("main h1").filter({ hasText: new RegExp(`^${c.h1}$`) }).first().waitFor({ timeout: 20_000 }).then(() => true, () => false);   // a timeout is this check's FAIL
        const h1 = await heading(p);
        ok(`BASICS-NAV N10 R1 (${who}): "${c.link}" opens ${c.lands.source.replace(/\\/g, "")} with its heading "${c.h1}"`, moved && landed && h1 === c.h1, { url: p.url().replace(BASE, ""), h1 });
        if (c.path === "/corporate/employers") ok(`BASICS-NAV N10 R1 (${who}): the corporate link opens the Corporate view of the pipeline`, await p.locator('[data-pipe="CORPORATE"]').first().getAttribute("aria-pressed") === "true", p.url().replace(BASE, ""));
      }
    }
    await p.context().close();
  }

  // R2: a search that finds nothing is not an empty firm: its own way on, not the next step.
  const p = await tab(OWNER);
  await p.goto(`${BASE}/clients`); await heading(p);
  await p.getByLabel("Search clients").fill("Zzyzx No Such Name"); await p.keyboard.press("Enter");
  await p.getByRole("button", { name: "Clear search" }).first().waitFor({ timeout: 20_000 });
  ok("BASICS-NAV N10 R2 fail guard: a search with no match shows Clear search and no next-step link", (await p.locator("main [data-empty-next]").count()) === 0);
  await p.context().close();
  ok("BASICS-NAV N10: no page error on the way", errs.length === 0, errs.slice(0, 3));
} finally {
  await browser.close();
}
process.exit(summary() ? 1 : 0);
