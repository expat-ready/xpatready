// QA-1342 (STRAY-PICKER-SESSION, Major, film path) and the signed-in half of QA-1341 on a local copy (FILM-MAJORS-FIX).
// QA-1342: the sign-in page's "Case officer" (Firm) landed on /cases but was not signed in to the firm, so /clients, /home,
// /tasks, /account and every /platform/…, /front-office/…, /money/… page showed "Sign in to your firm" again. Now one pick
// signs a firm person with a Sample staff row in to their firm (as the Front office person already was, SE-2).
// QA-1341 (signed in): the firm's Owner signed in at /home who typed a Content address got the Studio as the simulated
// Configuration author; on a local copy too, they now get the firm's frame and "Content is not one of your firm's pages".
// In a real browser on an isolated local copy, at 1440 and 390 px:
//   pass: /sign-in › Case officer lands on /cases (the case list); each firm address then opens (its heading) with no
//         sign-in card and no "Sign in to your firm"; the same for the Representative (the Owner) and the Solo representative (their own firm);
//   pass: back at /cases the case area is still the local demo's (the person picker in the header; P-484 (3) unchanged);
//   pass: the Owner signed in by the staff sign-in, at /content and /library/fields: the firm's frame, the Content body;
//   fail side: Client A picked has no firm session (/home asks for the firm sign-in); the Configuration author picked on
//         /sign-in still opens Content (no gate); a signed-out browser at /content is the local demo's Content (no card).
// Mutation (the PR body): staffPages taken off the case people → every "opens with no sign-in card" line fails.
// Sample firm and people; live AI off, US$0, no model or vendor call.
//   zsh studio/tools/isolated.sh screens_q1342 4442 start PLATFORM_IDENTITY=local && tsx studio/tests/check_qa1342_picker_session_browser.ts 4442 xr_studio_screens_q1342
import { chromium, type Page } from "playwright";
import { PORT, signInStaff } from "../acceptance/lib/m3.ts";
import { recorder } from "./runtime/api.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";

if (PORT === 4400) { console.log("refused: never the demo"); process.exit(2); }
const { ok, summary } = recorder();
const BASE = `http://localhost:${PORT}`;
/** The row's firm addresses: one of each kind (its table has 114, each also with a trailing slash and a capital letter). */
const FIRM = ["/clients", "/home", "/tasks", "/account", "/platform/team", "/platform/firm-profile", "/front-office/leads", "/front-office/pipeline", "/money/invoices", "/clients/", "/Home"];
const WIDTHS = [1440, 390];
const browser = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
const errors: string[] = [];

async function page(width: number) {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: "light", reducedMotion: "reduce" });
  const p = await ctx.newPage();
  p.on("pageerror", (e) => errors.push(`${width}: ${e.message}`));
  return { ctx, p };
}
async function pick(p: Page, id: string) {
  await p.goto(`${BASE}/sign-in`);
  const more = p.locator("[data-sign-in-more] summary");
  if (!(await p.locator(`[data-sign-in-as="${id}"]`).isVisible())) await more.click();
  await p.locator(`[data-sign-in-as="${id}"]`).click();
  await p.waitForURL((u) => u.pathname !== "/sign-in", { timeout: 20_000 }).catch(() => {});
}
/** What a firm address shows once settled: the firm's sign-in card, or the page (its heading) with no card. */
async function firm(p: Page, address: string) {
  await p.goto(`${BASE}${address}`);
  await p.locator("[data-sign-in-card], main h1").first().waitFor({ timeout: 20_000 }).catch(() => {});
  await p.waitForLoadState("networkidle");
  const text = await p.locator("body").innerText();
  const h1 = (await p.locator("main h1").allInnerTexts()).map((t) => t.trim());
  return { h1: h1.slice(0, 2), card: await p.locator("[data-sign-in-card], #fo-sign-in").count(), again: /Sign in to your firm/.test(text), signOut: /Sign out/.test(text) || (await p.locator("header [data-user-menu-button]").count()) > 0 };   // UI-3a: Sign out is in the user menu
}
// A page the role may not use (the Case officer at /platform/team) is still signed in: its frame offers Sign out.
const opened = (v: Awaited<ReturnType<typeof firm>>) => (v.h1.length > 0 || v.signOut) && v.card === 0 && !v.again;

for (const width of WIDTHS) {
  for (const who of [{ id: "user-O", name: "Case officer" }, { id: "user-R", name: "Representative (the Owner)" }, { id: "user-S", name: "Solo representative" }]) {
    const { ctx, p } = await page(width);
    await pick(p, who.id);
    await p.waitForLoadState("networkidle");
    ok(`QA-1342 pass (${who.name}, ${width} px): the pick lands on the case list`, new URL(p.url()).pathname === "/cases", p.url());
    for (const a of who.id === "user-O" ? FIRM : FIRM.slice(0, 3)) {
      const v = await firm(p, a);
      ok(`QA-1342 pass (${who.name}, ${width} px): ${a} opens with no second sign-in`, opened(v), v);
    }
    await p.goto(`${BASE}/cases`);
    const demo = await p.locator("[data-person-picker]").waitFor({ timeout: 20_000 }).then(() => true, () => false);
    ok(`QA-1342 fail side (${who.name}, ${width} px): back at /cases the case area is still the local demo's (the person picker)`, demo);
    await ctx.close();
  }
  // Fail side: a client picked has no firm session.
  {
    const { ctx, p } = await page(width);
    await pick(p, "user-P");
    const v = await firm(p, "/home");
    ok(`QA-1342 fail side (Client A, ${width} px): no firm session (/home asks for the firm sign-in)`, v.card > 0 || v.again, v);
    await ctx.close();
  }
  // QA-1341, signed in: the Owner by the staff sign-in, on the local copy.
  {
    const { ctx, p } = await page(width);
    if (!(await signInStaff(ctx, BASE, "user-R"))) { console.error("STOP  setup: the local sign-in is missing (start the copy with PLATFORM_IDENTITY=local)"); process.exit(2); }
    for (const a of ["/content", "/library/fields", "/review"]) {
      await p.goto(`${BASE}${a}`);
      const gate = await p.locator("[data-gate-content]").waitFor({ timeout: 20_000 }).then(() => true, () => false);
      ok(`QA-1341 pass (the Owner signed in, local copy, ${width} px): ${a} is the firm's frame with "Content is not one of your firm's pages", not the simulated Studio`,
        gate && (await p.locator("[data-staff-name]").count()) > 0 && (await p.locator("[data-person-picker]").count()) === 0 && !/Acting as Configuration author/.test(await p.locator("body").innerText()));
    }
    await ctx.close();
  }
  // Fail side: the Configuration author picked on purpose opens Content; a signed-out browser at /content is the demo's.
  for (const s of [{ name: "the Configuration author picked", id: "user-A" }, { name: "signed out", id: null }]) {
    const { ctx, p } = await page(width);
    if (s.id) await pick(p, s.id);
    await p.goto(`${BASE}/content`);
    await p.waitForLoadState("networkidle");
    const content = await p.getByRole("heading", { level: 1 }).first().waitFor({ timeout: 20_000 }).then(() => true, () => false);
    ok(`QA-1341 fail side (${s.name}, local copy, ${width} px): /content opens Content as before (no gate, no card)`, content && (await p.locator("[data-gate-content]").count()) === 0 && (await p.locator("[data-sign-in-card]").count()) === 0);
    await ctx.close();
  }
}
await browser.close();
ok("no page error", errors.length === 0, errors.slice(0, 3));
process.exit(summary() ? 1 : 0);
