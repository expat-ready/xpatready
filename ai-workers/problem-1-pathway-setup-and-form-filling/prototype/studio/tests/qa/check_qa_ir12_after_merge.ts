// qa after-merge 12 Dec: IR-12 (#5855) front door, not-found and error pages, probed beyond the builder's check.
// Run: zsh studio/tools/isolated.sh qa_ir12 4471 start PLATFORM_IDENTITY=local && tsx studio/tests/qa/check_qa_ir12_after_merge.ts 4471
import { createRequire } from "node:module";
import { chromium, type Page } from "playwright";
import launchLib from "../../acceptance/lib/launch-options.cjs";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");
const PORT = Number(process.argv[2]);
if (!PORT || PORT === 4400) { console.log("usage: <port of an isolated copy, never 4400>"); process.exit(2); }
const BASE = `http://localhost:${PORT}`;
let pass = 0, fail = 0;
const ok = (label: string, cond: boolean, got?: unknown) => { if (cond) { pass++; console.log(`PASS  ${label}`); } else { fail++; console.log(`FAIL  ${label}  got: ${JSON.stringify(got)}`); } };
const browser = await chromium.launch(launchLib.chromiumOptions());
const fresh = async (width = 1440, height = 900) => { const ctx = await browser.newContext({ viewport: { width, height }, reducedMotion: "reduce" }); const p = await ctx.newPage(); const errs: string[] = []; p.on("pageerror", (e) => errs.push(e.message)); return { ctx, p, errs }; };
const body = (p: Page) => p.locator("body").innerText();
const nf = async (p: Page) => (await body(p)).includes("It may have moved, or the link may be old.");

// p1: odd addresses get the one not-found page, the address shown as text (never run as markup), no script error
for (const addr of ["/no-such-page", "/%3Cimg%20src%3Dx%20onerror%3Dwindow.__x%3D1%3E", "/डेटा/सूची", "/" + "a".repeat(2000), "/content/no-such", "/Content"]) {
  const { ctx, p, errs } = await fresh();
  await p.goto(`${BASE}${addr}`); await p.waitForLoadState("networkidle").catch(() => undefined);
  const x = await p.evaluate(() => (window as unknown as { __x?: number }).__x);
  const wide = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  const nodes = await p.locator("[data-not-found]").count();
  const shown = nodes ? (await p.locator("[data-not-found-address]").innerText()).trim() : "";
  const raw = new URL(p.url()).pathname, asked = [raw, decodeURIComponent(raw)];
  const markup = await p.locator("[data-not-found-address] img").count();
  ok(`IR-12 p1 not-found for ${addr.slice(0, 40)}${addr.length > 40 ? "…" : ""}: one not-found page showing the address asked as text, no markup run, no script error, no sideways scroll`, nodes === 1 && await nf(p) && asked.includes(shown) && markup === 0 && x === undefined && errs.length === 0 && wide <= 1, { nodes, shown: shown.slice(0, 60), x, errs, wide, at: raw.slice(0, 40) });
  await ctx.close();
}
// p2: the landing at 200% zoom (640 css px wide) and 320 px: no sideways scroll, H1 and Sign in visible
for (const [w, h] of [[640, 450], [320, 640]] as const) {
  const { ctx, p } = await fresh(w, h);
  await p.goto(`${BASE}/`); await p.locator("[data-front-door]").waitFor({ timeout: 15_000 });
  const wide = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  ok(`IR-12 p2 landing at ${w} px: no sideways scroll, sign-in reachable`, wide <= 1 && await p.locator("[data-door-sign-in]").count() > 0, wide);
  await ctx.close();
}
// p3: a query string or hash on / signed out keeps the landing; reload keeps it; Start free trial opens sign-up; Back returns to the landing
{
  const { ctx, p } = await fresh();
  await p.goto(`${BASE}/?utm_source=x#cards`); await p.locator("[data-front-door]").waitFor({ timeout: 15_000 });
  await p.reload(); const still = await p.locator("[data-front-door]").waitFor({ timeout: 15_000 }).then(() => true, () => false);
  ok("IR-12 p3 / with a query and hash, then reload: still the landing", still);
  await p.locator('[data-door-trial="hero"]').click(); await p.waitForURL((u) => u.pathname === "/sign-up", { timeout: 15_000 }).catch(() => undefined);
  const at = new URL(p.url()).pathname;
  await p.goBack(); const back = await p.locator("[data-front-door]").waitFor({ timeout: 15_000 }).then(() => true, () => false);
  ok("IR-12 p3 Start free trial → /sign-up; Back → the landing again", at === "/sign-up" && back, at);
  await ctx.close();
}
// p4: the not-found page's way on works by keyboard: Enter on "Go to the home page" lands on the landing; axe clean
{
  const { ctx, p } = await fresh(1024);
  await p.goto(`${BASE}/old/bookmark`); await p.waitForLoadState("networkidle").catch(() => undefined);
  const axe = await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
  ok("IR-12 p4 not-found at 1024 px axe clean", axe.violations.length === 0, axe.violations.map((v) => v.id));
  const link = p.getByRole("link", { name: "Go to the home page" });
  await link.focus(); await p.keyboard.press("Enter");
  const door = await p.locator("[data-front-door]").waitFor({ timeout: 15_000 }).then(() => true, () => false);
  ok("IR-12 p4 keyboard Enter on \"Go to the home page\" → the landing at /", door && new URL(p.url()).pathname === "/", p.url());
  await ctx.close();
}
// p5: the error page (Local-only /_throw): plain words, Reload, a reference line, never a stack or file path
{
  const { ctx, p } = await fresh();
  await p.goto(`${BASE}/_throw`); await p.waitForLoadState("networkidle").catch(() => undefined);
  await p.getByText("This page could not be shown").waitFor({ timeout: 15_000 }).catch(() => undefined);
  const t = await body(p);
  ok("IR-12 p5 error page: plain heading, Reload, no stack (no 'at ' frames, no .tsx/.js paths)", t.includes("This page could not be shown") && /Reload/.test(t) && !/\bat \S+ \(|\.tsx|\.js:\d|Error:/.test(t), t.slice(0, 300));
  await ctx.close();
}
// p6: the server: unknown paths answer the app (200, html), the API's unknown path stays a JSON 404 (not swallowed by the not-found page)
{
  const r = await fetch(`${BASE}/no-such-page`); const a = await fetch(`${BASE}/api/no-such-thing`);
  const act = a.headers.get("content-type") ?? "", rct = r.headers.get("content-type") ?? "";
  ok("IR-12 p6 /api/<unknown> answers 404 in JSON (problem details), not the app's html", a.status === 404 && /json/.test(act) && !act.includes("text/html"), { status: a.status, ct: act });
  ok("IR-12 p6 an unknown page answers 200 text/html (known: no real 404 status, concept §6b, not built)", r.status === 200 && rct.includes("text/html"), { status: r.status, ct: rct });
}
await browser.close();
console.log(`\n${pass}/${pass + fail} passed`); process.exit(fail ? 1 : 0);
