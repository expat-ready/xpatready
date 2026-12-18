// QA-1343, the last 2 of its 16 addresses (after-merge retest 17 Dec, main 33580de4e: `/cases/clients/zz-not-real-1` and
// `/cases/clients/zz-unknown` showed "No such client · Back to cases" in the simulated case frame, signed out). A client key
// under /cases/clients that names no client is the area's one Page not found (IR-12 BR-6), as every other unknown
// address under /cases. In a real browser on an isolated copy at 1440 and 390 px, in three sign-in states: signed out
// (a fresh browser), a picker person (the simulated Case officer) and the Owner signed in to the firm.
//   pass: each address shows the not-found body: one heading "Page not found", the address asked, "Back to cases" → /cases,
//         no "No such client"; the tab reads "Page not found · …" or "No such page · …" (the area's catch-all words); no sideways scroll at 390 px;
//   pass: "Back to cases" opens the case list;
//   fail side (the change must not hide a real page): a real client's page (Client A) still opens for the Case officer.
// Mutation (the PR body): the old "No such client" notice put back → every "shows Page not found" line fails.
// Sample firm and people; live AI off, US$0, no model or vendor call.
//   zsh studio/tools/isolated.sh screens_q1343 4441 start PLATFORM_IDENTITY=local && tsx studio/tests/check_qa1343_clients_notfound_browser.ts 4441 xr_studio_screens_q1343
import { chromium, type BrowserContext, type Page } from "playwright";
import { CLIENT, firms, PORT, signInStaff } from "../acceptance/lib/m3.ts";
import { recorder } from "./runtime/api.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";

if (PORT === 4400) { console.log("refused: never the demo"); process.exit(2); }
const { ok, summary } = recorder();
const BASE = `http://localhost:${PORT}`;
const OWNER = "user-R";
const f = await firms();
const officer = f.officer ?? "user-O";
/** The row's two addresses, and two more of the same kind (a near miss of a real key, a 300-letter key). */
const ADDRESSES = ["/cases/clients/zz-not-real-1", "/cases/clients/zz-unknown", `/cases/clients/${CLIENT}x`, `/cases/clients/${"a".repeat(300)}`];
const WIDTHS = [1440, 390];

const browser = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
const errors: string[] = [];
type State = { name: string; actor?: string; staff?: string };
const STATES: State[] = [
  { name: "signed out" },
  { name: "a picker person (Case officer)", actor: officer },
  { name: "the Owner, signed in", staff: OWNER },
];
async function open(s: State, width: number): Promise<{ ctx: BrowserContext; p: Page }> {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: "light", reducedMotion: "reduce" });
  if (s.actor) await ctx.addInitScript((a) => { try { if (!localStorage.getItem("xr-actor")) localStorage.setItem("xr-actor", a); } catch { /* private window */ } }, s.actor);
  if (s.staff && !(await signInStaff(ctx, BASE, s.staff))) { console.error("STOP  setup: the local sign-in is missing (start the copy with PLATFORM_IDENTITY=local)"); process.exit(2); }
  const p = await ctx.newPage();
  p.on("pageerror", (e) => errors.push(`${s.name} ${width}: ${e.message}`));
  return { ctx, p };
}
async function seen(p: Page, address: string) {
  await p.goto(`${BASE}${address}`);
  const found = await p.locator("[data-not-found]").waitFor({ timeout: 15_000 }).then(() => true, () => false);
  await p.waitForLoadState("networkidle");
  const text = await p.locator("body").innerText();
  const back = p.locator("[data-not-found-back]");
  return {
    found,
    heading: found ? (await p.getByRole("heading", { level: 1 }).allInnerTexts()).map((t) => t.trim()) : [],
    asked: found ? (await p.locator("[data-not-found-address]").innerText()).trim().slice(0, 60) : "",
    back: (await back.count()) === 1 ? `${(await back.innerText()).trim()} → ${await back.getAttribute("href")}` : "",
    noSuch: /No such client/.test(text),
    title: await p.title(),
    sideways: await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1),
  };
}

for (const width of WIDTHS) {
  for (const s of STATES) {
    const { ctx, p } = await open(s, width);
    for (const a of ADDRESSES) {
      const v = await seen(p, a);
      const good = v.found && v.heading.length === 1 && v.heading[0] === "Page not found" && v.back === "Back to cases → /cases" && !v.noSuch && /^(Page not found|No such page) · /.test(v.title) && !v.sideways;
      ok(`QA-1343 pass (${s.name}, ${width} px): ${a.slice(0, 40)} shows Page not found with "Back to cases", no "No such client"`, good, v);
    }
    await p.goto(`${BASE}${ADDRESSES[0]}`);
    const went = await p.locator("[data-not-found-back]").click({ timeout: 15_000 }).then(() => p.waitForURL((u) => u.pathname === "/cases", { timeout: 15_000 })).then(() => true, () => false);
    const gone = went && await p.locator("[data-not-found]").waitFor({ state: "detached", timeout: 15_000 }).then(() => true, () => false);
    ok(`QA-1343 pass (${s.name}, ${width} px): "Back to cases" opens the case list`, gone && new URL(p.url()).pathname === "/cases", p.url());
    await ctx.close();
  }
  // Fail side: a real client's page still opens for the Case officer (a picker person on the local copy).
  const { ctx, p } = await open({ name: "a picker person (Case officer)", actor: officer }, width);
  await p.goto(`${BASE}/cases/clients/${CLIENT}`);
  const shown = await p.locator(`[data-client-page="${CLIENT}"]`).waitFor({ timeout: 20_000 }).then(() => true, () => false);
  ok(`QA-1343 fail side (${width} px): a real client's page (Client A) still opens, not Page not found`, shown && (await p.locator("[data-not-found]").count()) === 0, { shown });
  await ctx.close();
}
await browser.close();
ok("no page error in any state", errors.length === 0, errors.slice(0, 3));
process.exit(summary() ? 1 : 0);
