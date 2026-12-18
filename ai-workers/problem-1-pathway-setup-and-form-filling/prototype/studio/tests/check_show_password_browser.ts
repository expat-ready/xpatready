// SHOW-PASSWORD (founder, 18 Dec; Lead 13's brief; FILM-1-READY lines 15 and 27): the staff sign-up, sign-in and
// set-password screens each have a "Show password" button on every password field. In a real browser, on the built
// web/dist served by this process (the studio's own fallback to index.html), with the few API answers these screens read
// given by the browser itself (page.route; no database, no server, no AWS, no mail, no model call, US$0):
//   sign-up      /sign-up            GET /api/public/plans (a Sample plan)
//   sign-in      /home, signed out   the firm's sign-in card; POST session/sign-in is refused (the check never signs in)
//   set-password /sign-in/callback#code=…   POST session/callback answers {step: "set-password"} for a made-up address
// On each screen, for each password field, a pass and a fail:
//   (1) a button named "Show password" by its own words (no aria-label), aria-pressed="false", type="button", aria-controls
//       naming the field; the field is type="password"; the field's label, not exact, still finds the field alone (fail: no
//       button, the field shown before it is asked for, or getByLabel("Password") finding two elements);
//   (2) by keyboard: Tab from the field reaches it; Enter shows the value (type="text", aria-pressed="true", name "Hide
//       password"); Space hides it again; a click does the same;
//   (3) autocomplete, name and the typed value are the same before, while shown and after (fail: a change);
//   (4) the typed value is never in the console, nor in any request before the form is sent;
//   (5) the form sent while shown hides the field again (sign-in: the refused try);
//   (6) axe (WCAG 2.0/2.1/2.2 A and AA, as check_pl11_a11y.ts) finds no serious or critical issue at 1440 and 390 px,
//       shown and hidden; at 390 px the button sits inside the screen beside its field;
//   (7) screenshots at 1440 and 390 (product/screens/SHOW-PASSWORD/screenshots/, git-ignored test output).
// Fails on main before SHOW-PASSWORD: no such button on sign-up or sign-in; set-password had a "Show password" checkbox.
// web/dist must be built (CI builds it first; on a copy: bash studio/tools/web-fresh.sh ensure).
//   tsx studio/tests/check_show_password_browser.ts
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { createRequire } from "node:module";
import { extname, join, normalize } from "node:path";
import { chromium, type Browser, type BrowserContext, type Locator, type Page } from "playwright";
import launchLib from "../acceptance/lib/launch-options.cjs";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const STUDIO = join(import.meta.dirname, ".."), DIST = join(STUDIO, "web", "dist");
const SHOTS = join(STUDIO, "..", "..", "product", "screens", "SHOW-PASSWORD", "screenshots"); mkdirSync(SHOTS, { recursive: true });
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const WIDTHS = [1440, 390] as const;
/** A made-up value typed into the fields: never printed by this check (each line says only whether it was found). */
const TYPED = `Sample-Toggle-${Math.random().toString(36).slice(2, 8)}A1`;
let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 500)}` : ""}`); };

if (!existsSync(join(DIST, "index.html"))) { console.log("STOP  web/dist is not built (bash studio/tools/web-fresh.sh ensure)"); process.exit(2); }
const TYPES: Record<string, string> = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".woff2": "font/woff2", ".png": "image/png", ".json": "application/json", ".wasm": "application/wasm", ".ico": "image/x-icon" };
const web = createServer((req, res) => {
  const url = (req.url ?? "/").split("?")[0];
  if (url.startsWith("/api/")) { res.writeHead(404, { "content-type": "application/json" }); res.end("{}"); return; }   // every API answer is the browser's own (below)
  const file = normalize(join(DIST, decodeURIComponent(url)));
  const real = file.startsWith(DIST) && existsSync(file) && !file.endsWith("/") && extname(file) ? file : join(DIST, "index.html");
  res.writeHead(200, { "content-type": TYPES[extname(real)] ?? "application/octet-stream" }); res.end(readFileSync(real));
});

/** Sample plans and terms: only their shape matters here (Plans in signup/api.ts). */
const PLANS = {
  plans: [{ code: "SAMPLE_TEAM", name: "Team", seatsLimit: 5, trialDays: 14, monthly: { amountCents: 9900, currency: "CAD", interval: "month" }, yearly: { amountCents: 99000, currency: "CAD", interval: "year" }, limits: [] }],
  pricesAvailable: true, taxNote: "Prices exclude tax.", defaultPlan: "SAMPLE_TEAM", defaultPeriod: "MONTHLY",
  terms: [{ id: "t1", kind: "TERMS_OF_SERVICE", version: "2026-12-01", url: "/legal/terms" }, { id: "t2", kind: "PRIVACY_NOTICE", version: "2026-12-01", url: "/legal/privacy" }, { id: "t3", kind: "DATA_PROCESSING", version: "2026-12-01", url: "/legal/data-processing" }],
  formStamp: "sample-stamp",
};
const json = (status: number, body: unknown) => ({ status, contentType: "application/json", body: JSON.stringify(body) });
type Seen = { console: string[]; requests: { url: string; body: string }[] };
async function answers(ctx: BrowserContext) {
  await ctx.route("**/api/**", (r) => {
    const u = new URL(r.request().url()), m = r.request().method();
    if (u.pathname === "/api/public/plans") return r.fulfill(json(200, PLANS));
    if (u.pathname === "/api/platform/session/callback" && m === "POST") {
      const b = JSON.parse(r.request().postData() ?? "{}") as { password?: string };
      return r.fulfill(b.password === undefined ? json(200, { step: "set-password", email: "owner@example.test" }) : json(401, { code: "SIGN_IN_CODE_REFUSED", detail: "This link was already used." }));
    }
    if (u.pathname === "/api/platform/session/sign-in" && m === "POST") return r.fulfill(json(401, { code: "SIGN_IN_REFUSED", detail: "The email or password is not right." }));
    return r.fulfill(json(404, { code: "NOT_FOUND" }));   // demo/status included: not a local copy, so no stand-in card
  });
}

type Screen = { name: string; path: string; ready: (p: Page) => Promise<unknown>; fields: (p: Page) => Locator; send?: (p: Page) => Promise<void> };
const SCREENS: Screen[] = [
  { name: "sign-up", path: "/sign-up", ready: (p) => p.locator('input[name="password"]').waitFor({ timeout: 30_000 }), fields: (p) => p.locator('input[name="password"]') },
  { name: "sign-in", path: "/home", ready: (p) => p.locator("[data-password-field]").waitFor({ timeout: 30_000 }), fields: (p) => p.locator("[data-password-field]"),
    send: async (p) => { await p.locator("[data-email-field]").fill("owner@example.test"); await p.getByRole("button", { name: "Next" }).click(); await p.locator("[data-sign-in-error]").waitFor({ timeout: 15_000 }); } },
  { name: "set-password", path: "/sign-in/callback#code=sample-set-password-code", ready: (p) => p.locator("[data-set-password]").waitFor({ timeout: 30_000 }), fields: (p) => p.locator("[data-new-password], [data-confirm-password]") },
];

/** The toggle beside one field: the button its wrapper holds, else the one whose aria-controls names it. */
const toggleOf = async (p: Page, field: Locator): Promise<Locator> => {
  const id = await field.getAttribute("id");
  return id ? p.locator(`button[aria-controls="${id}"]`) : field.locator("xpath=following-sibling::button[1]");
};
const attrs = (f: Locator) => f.evaluate((e: HTMLInputElement) => ({ type: e.type, autocomplete: e.getAttribute("autocomplete"), name: e.getAttribute("name"), same: e.value }));
/** The button's accessible name (from its own words: visible "Show", " password" for screen readers), its state and type. */
const named = async (b: Locator) => (await b.count()) === 1 ? { name: ((await b.textContent()) ?? "").replace(/\s+/g, " ").trim(), ariaLabel: await b.getAttribute("aria-label"), pressed: await b.getAttribute("aria-pressed"), type: await b.getAttribute("type") } : null;
const axe = async (p: Page) => (await new AxeBuilder({ page: p }).withTags(TAGS).analyze()).violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes.slice(0, 2).map((n) => n.target.join(" ")).join(", ")}`);

let browser: Browser | null = null;
try {
  await new Promise<void>((r) => web.listen(0, "127.0.0.1", () => r()));
  const BASE = `http://127.0.0.1:${(web.address() as AddressInfo).port}`;
  browser = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
  for (const s of SCREENS) {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "light", reducedMotion: "reduce" });
    await answers(ctx);
    const p = await ctx.newPage(), seen: Seen = { console: [], requests: [] }, errors: string[] = [];
    p.on("console", (m) => seen.console.push(m.text())); p.on("pageerror", (e) => errors.push(String(e)));
    p.on("request", (r) => seen.requests.push({ url: r.url(), body: r.postData() ?? "" }));
    await p.goto(`${BASE}${s.path}`);
    const drawn = await s.ready(p).then(() => true, () => false);
    ok(`SHOW-PASSWORD ${s.name}: the screen draws its password field`, drawn);
    if (!drawn) { await ctx.close(); continue; }
    const fields = s.fields(p), n = await fields.count();
    for (let i = 0; i < n; i++) {
      const f = fields.nth(i), label = `${s.name}${n > 1 ? ` field ${i + 1} of ${n}` : ""}`;
      await f.fill(TYPED);
      const before = await attrs(f), b = await toggleOf(p, f), b0 = await named(b);
      const controls = (await b.count()) === 1 ? await b.getAttribute("aria-controls") : null;
      ok(`SHOW-PASSWORD (1) pass ${label}: a "Show password" button, aria-pressed false, type button, aria-controls naming the field`,
        b0?.name === "Show password" && b0.ariaLabel === null && b0.pressed === "false" && b0.type === "button" && !!controls && controls === (await f.getAttribute("id"))
          && (await p.getByRole("button", { name: "Show password", exact: true }).count()) >= 1, b0);
      // Walks fill the field by its label (getByLabel("Password"), not exact: j_19, j_90, j_100, check_signup_soon): the label
      // still finds the field alone, never the button too (getByLabel also matches an aria-label).
      const labelText = ((await p.locator(`label[for="${await f.getAttribute("id")}"]`).textContent()) ?? "").trim();
      ok(`SHOW-PASSWORD (1) fail ${label}: the field's label "${labelText}", not exact, finds the field alone`, !!labelText && (await p.getByLabel(labelText).count()) === 1, await p.getByLabel(labelText).count());
      ok(`SHOW-PASSWORD (1) fail ${label}: the field is hidden (type password) until asked`, before.type === "password", before.type);
      if (!b0) continue;
      // (2) keyboard: Tab from the field reaches the button; Enter shows, Space hides; a click shows.
      await f.focus(); await p.keyboard.press("Tab");
      const reached = await b.evaluate((e) => e === document.activeElement);
      await p.keyboard.press("Enter");
      const shown = await attrs(f), b1 = await named(b);
      ok(`SHOW-PASSWORD (2) pass ${label}: Tab from the field reaches the button; Enter shows the value (type text, aria-pressed true, "Hide password")`,
        reached && shown.type === "text" && b1?.pressed === "true" && b1.name === "Hide password", { reached, type: shown.type, b1 });
      ok(`SHOW-PASSWORD (3) ${label}: autocomplete, name and the value stay the same while shown`, shown.autocomplete === before.autocomplete && shown.name === before.name && shown.same === TYPED && !!before.autocomplete,
        { before: before.autocomplete, shown: shown.autocomplete });
      await p.keyboard.press("Space");
      const hidden = await attrs(f), b2 = await named(b);
      ok(`SHOW-PASSWORD (2) fail ${label}: Space hides it again (type password, aria-pressed false, "Show password")`, hidden.type === "password" && b2?.pressed === "false" && b2.name === "Show password", { type: hidden.type, b2 });
      await b.click();
      ok(`SHOW-PASSWORD (2) ${label}: a click shows it too`, (await attrs(f)).type === "text");
      await b.click();
      ok(`SHOW-PASSWORD (3) ${label}: after hiding, autocomplete and the value are unchanged`, (await attrs(f)).autocomplete === before.autocomplete && (await attrs(f)).same === TYPED);
    }
    // (4) the value never in the console, nor in a request, before the form is sent
    ok(`SHOW-PASSWORD (4) ${s.name}: the typed value is in no console line and no request before the form is sent`,
      !seen.console.some((c) => c.includes(TYPED)) && !seen.requests.some((r) => r.url.includes(TYPED) || r.body.includes(TYPED)), { consoleLines: seen.console.length, requests: seen.requests.length });
    // (6, 7) axe and the screenshots, at both widths, shown then hidden
    const first = fields.first(), t = await toggleOf(p, first);
    for (const w of WIDTHS) {
      await p.setViewportSize({ width: w, height: w === 390 ? 844 : 900 }); await p.waitForTimeout(200);
      if ((await t.count()) === 1 && (await t.getAttribute("aria-pressed")) !== "true") await t.click();
      const shownIssues = await axe(p);
      await p.screenshot({ path: join(SHOTS, `${s.name}-shown-${w}.png`), fullPage: true });
      if ((await t.count()) === 1) await t.click();
      const hiddenIssues = await axe(p);
      await p.screenshot({ path: join(SHOTS, `${s.name}-${w}.png`), fullPage: true });
      ok(`SHOW-PASSWORD (6) ${s.name} at ${w} px: axe finds no serious or critical issue, the value shown and hidden`, shownIssues.length === 0 && hiddenIssues.length === 0, { shownIssues, hiddenIssues });
      if (w === 390) {
        const [fb, bb] = [await first.boundingBox(), (await t.count()) === 1 ? await t.boundingBox() : null];
        ok(`SHOW-PASSWORD (6) ${s.name} at 390 px: the button sits inside the screen, on the field's line, at least 24 px square`,
          !!fb && !!bb && bb.x + bb.width <= 390 && Math.abs(bb.y - fb.y) < 4 && bb.width >= 24 && bb.height >= 24 && fb.width >= 150, { fb, bb });
      }
    }
    // (5) the form sent while shown hides the field again
    if (s.send && (await t.count()) === 1) {
      await p.setViewportSize({ width: 1440, height: 900 });
      await first.fill(TYPED); await t.click();
      const wasShown = (await attrs(first)).type === "text";
      await s.send(p);
      ok(`SHOW-PASSWORD (5) ${s.name}: a form sent while the value is shown hides the field again`, wasShown && (await attrs(first)).type === "password" && (await t.getAttribute("aria-pressed")) === "false");
      ok(`SHOW-PASSWORD (4) ${s.name}: the typed value is in no console line after the form is sent`, !seen.console.some((c) => c.includes(TYPED)));
    }
    ok(`SHOW-PASSWORD ${s.name}: no page error`, errors.length === 0, errors.slice(0, 3));
    await ctx.close();
  }
} catch (e) { ok("SHOW-PASSWORD: the check ran to its end", false, String(e).slice(0, 300)); }
finally { await browser?.close(); web.close(); }
console.log(`\n${pass}/${pass + fail} passed`);
process.exit(fail ? 1 : 0);
