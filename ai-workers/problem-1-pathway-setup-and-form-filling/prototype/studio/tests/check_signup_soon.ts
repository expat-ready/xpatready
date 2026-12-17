// SIGNUP-SOON (founder, 17 Dec; R1.1): a server whose sign-up door is not set up (503 SIGNUP_NOT_SET_UP; staging until
// PF-5cog builds the Cognito sign-up) shows a calm "Sign-ups open soon" note on the sign-up page, never an error, and the
// person's typed values stay. GET /api/public/plans carries no readiness, so the note shows on the first refusal.
// The 503 is stubbed in the browser (page.route) over an isolated copy whose own door is open; a pass and a fail each:
//   SS1 stubbed 503 → the note's words, no "Not sent" / "Something went wrong" / the door's own words, the three typed
//       values and the tick kept, focus on the note; axe clean (no serious or critical) at 390 px and 1440 px, no
//       sideways scroll at 390 px.
//       A later send with the email cleared shows the form's own check and clears the note.
//   SS2 fail: the same page with the door open (no stub) → no note; "Check your email" as before (sign-up unchanged).
// Firm and people Sample/fictional. US$0.
//   zsh studio/tools/isolated.sh screens_soon 4594 start PLATFORM_IDENTITY=local && tsx studio/tests/check_signup_soon.ts 4594
import "reflect-metadata";
import { createRequire } from "node:module";
import { chromium, type Browser, type Page } from "playwright";
import { recorder } from "./runtime/api.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
import { SIGNUP_SOON_TITLE, SIGNUP_SOON_WORDS } from "../web/src/modules/platform/signup/soon.ts";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");
const PORT = Number(process.argv[2] ?? 4594), BASE = `http://localhost:${PORT}`;
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const PASS_WORDS = "Correct-horse-soon-9!";   // Sample sign-up password
const { ok, summary } = recorder();
const run = Date.now().toString(36);
const browser: Browser = await chromium.launch(launchLib.chromiumOptions({ headless: !process.env.HEADED }));
const pageErrors: string[] = [];
async function newPage(width: number): Promise<Page> {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: "light", reducedMotion: "reduce" }), p = await ctx.newPage();
  p.on("pageerror", (e) => pageErrors.push(String(e)));
  return p;
}
const stub503 = (p: Page) => p.route("**/api/public/signup", (r) => r.request().method() !== "POST" ? r.continue() : r.fulfill({
  status: 503, contentType: "application/problem+json",
  body: JSON.stringify({ status: 503, code: "SIGNUP_NOT_SET_UP", title: "Sign-up is not open here", detail: "Sign-up is not set up on this server yet.", reason: "stub" }),
}));
async function fill(p: Page, email: string) {
  await p.goto(`${BASE}/sign-up`); await p.locator("[data-signup-submit]").waitFor({ timeout: 20_000 });
  await p.getByLabel("Work email").fill(email); await p.getByLabel("Password").fill(PASS_WORDS); await p.getByLabel("Firm name").fill("Maple Sample Immigration");
  await p.locator("[data-signup-agree]").check();
}
const axe = async (name: string, p: Page) => { const r = await new AxeBuilder({ page: p }).withTags(TAGS).analyze();
  const bad = r.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  ok(`SIGNUP-SOON SS1: ${name}: axe finds no serious or critical WCAG A/AA violation`, bad.length === 0, bad.map((v) => `${v.id}: ${v.nodes[0]?.target?.join(" ")}`).join(" | ") || undefined); };

try {
  for (const width of [390, 1440]) {
    const p = await newPage(width); await stub503(p);
    const email = `soon-${width}-${run}@firm.example.com`;
    await fill(p, email);
    await p.locator("[data-signup-submit]").click();
    const note = p.locator("[data-signup-soon]");
    await note.waitFor({ timeout: 20_000 });
    const text = await note.innerText(), body = await p.locator("main, body").first().innerText();
    ok(`SIGNUP-SOON SS1 (${width} px): the 503 SIGNUP_NOT_SET_UP shows "${SIGNUP_SOON_TITLE}" and "${SIGNUP_SOON_WORDS}"`, text.includes(SIGNUP_SOON_TITLE) && text.includes(SIGNUP_SOON_WORDS), text);
    ok(`SIGNUP-SOON SS1 (${width} px): no error text (no error summary, no "Not sent", no "Something went wrong", not the door's own words, no alert)`,
      await p.locator("[data-signup-summary]").count() === 0 && !/Not sent|Something went wrong|not set up on this server|Please check the form/i.test(body) && await p.locator("[role=alert]").count() === 0, body.slice(0, 400));
    const kept = { email: await p.getByLabel("Work email").inputValue(), password: await p.getByLabel("Password").inputValue(), firm: await p.getByLabel("Firm name").inputValue(), agree: await p.locator("[data-signup-agree]").isChecked() };
    ok(`SIGNUP-SOON SS1 (${width} px): no lost input (email, password, firm name and the tick kept)`, kept.email === email && kept.password === PASS_WORDS && kept.firm === "Maple Sample Immigration" && kept.agree, { ...kept, password: kept.password ? "(kept)" : "" });
    ok(`SIGNUP-SOON SS1 (${width} px): focus moves to the note (a screen reader hears it)`, await p.evaluate(() => document.activeElement?.hasAttribute("data-signup-soon") ?? false));
    ok(`SIGNUP-SOON SS1 (${width} px): still on Sign up, not Check your email`, await p.locator("[data-signup-check]").count() === 0 && new URL(p.url()).pathname === "/sign-up");
    if (width === 390) ok("SIGNUP-SOON SS1 (390 px): no sideways page scroll", await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
    await axe(`Sign up (sign-ups open soon) at ${width} px`, p);
    if (width === 1440) {   // review round 1 Nit: a later send clears the note, so it never sits beside "Please check the form"
      await p.getByLabel("Work email").fill(""); await p.locator("[data-signup-submit]").click();
      await p.locator("[data-signup-summary]").waitFor({ timeout: 10_000 });
      ok("SIGNUP-SOON SS1 (1440 px): a later send clears the note (the form's own check shows alone)", await p.locator("[data-signup-soon]").count() === 0);
    }
    await p.context().close();
  }

  // SS2 fail: the door open (no stub) → no note; sign-up goes on to Check your email as before.
  const q = await newPage(1440);
  await fill(q, `open-${run}@firm.example.com`);
  ok("SIGNUP-SOON SS2 fail: before sending, no note shows on an open server", await q.locator("[data-signup-soon]").count() === 0);
  await q.locator("[data-signup-submit]").click();
  await q.locator("[data-signup-check]").waitFor({ timeout: 20_000 });
  ok("SIGNUP-SOON SS2 fail: where sign-up is open, Check your email shows and no note", await q.locator("[data-signup-soon]").count() === 0);
  ok("SIGNUP-SOON: no page error on any page", pageErrors.length === 0, pageErrors);
} finally { await browser.close(); }
process.exit(summary() ? 1 : 0);
