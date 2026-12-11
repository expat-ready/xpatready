// SA4-TAXNUM (R1.21; SA-4-60; QA-1068): the Sales tax numbers section of Plan and billing in a real browser, by keyboard,
// with axe-core. A pass and a fail each:
//   * before the address: the section says to add the address first and offers no edit (fail: no "Add numbers");
//   * the Owner reaches "Add numbers" by Tab, types a malformed number, Enter: the field's words name the format and focus
//     lands on the field (fail); a well-formed one saves: the saved note takes focus and the number shows (pass);
//   * "not registered" by keyboard (Space) hides the number fields and saves;
//   * an Admin (the Owner's grant swapped for the check) sees the numbers and no Edit;
//   * axe-core: no serious or critical WCAG A/AA violation with the form open and closed; 1440 and 390 px, no sideways scroll.
// Stripe's pages are stopped and counted (none expected). Wording Sample; Unconfirmed: no counsel. US$0.
// Run from prototype/:
//   zsh studio/tools/isolated.sh sa4taxb 4732 start PLATFORM_IDENTITY=local && tsx studio/tests/check_sa4_taxnum_browser.ts 4732 xr_studio_sa4taxb
import "reflect-metadata";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium, type Page } from "playwright";
import { TAX_WORDS } from "../web/src/modules/platform/saas/billing-contract.ts";
import { client, recorder } from "./runtime/api.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";

const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");
const PORT = Number(process.argv[2] ?? 4732), DB = process.argv[3] ?? "xr_studio_sa4taxb", BASE = `http://localhost:${PORT}`;
const STUDIO = join(import.meta.dirname, "..");
const SHOTS = join(STUDIO, "..", "..", "product", "screens", "PF-5s", "screenshots-sa4-taxnum"); mkdirSync(SHOTS, { recursive: true });
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DB);
const sql = (q: string) => rawSql(q).split("\n")[0].trim();
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));   // Flaky-reason: not a retry or a hidden red: sign-up silently drops a form filled under minFillSeconds (its anti-bot rule), and the verification mail is sent after the answer, so the inbox is polled
const run = Date.now().toString(36);
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- answers read loosely, as the journeys
const j = async (method: string, path: string, body?: unknown, token?: string): Promise<{ status: number; body: any }> => {
  const r = await fetch(`${BASE}${path}`, { method, headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  const t = await r.text(); let b: unknown = t; try { b = JSON.parse(t); } catch { /* text */ } return { status: r.status, body: b };
};

const email = `owner.sa4b.${run}@example.com`;
const pub = await j("GET", "/api/public/plans"); await wait(3300);
await j("POST", "/api/public/signup", { email, password: "Correct-horse-9!", firmName: `Sample Taxnum Browser ${run}`, countryCode: "CA", planCode: "team", acceptedTerms: (pub.body.terms ?? []).map((t: { id: string }) => t.id), formStamp: pub.body.formStamp });
let mail: { subject: string; body: string } | undefined;
for (let i = 0; i < 75 && !mail; i++) { await wait(200); mail = ((await j("GET", `/api/demo/platform-inbox?address=${encodeURIComponent(email)}`)).body.messages ?? []).find((m: { subject: string }) => m.subject === "Your ExpatReady verification code"); }
const mm = mail?.body.match(/sign-up\/verify#token=([A-Za-z0-9_-]{43})&code=(\d{6})/);
const made = mm ? await j("POST", "/api/public/signup/verify", { token: mm[1], code: mm[2] }) : { status: 0, body: {} };
if (!made.body.firmKey) throw new Error("STOP  no firm from the sign-up door: the check needs it");
const s = await j("POST", "/api/platform/session/local", { firmKey: made.body.firmKey, email, secondStep: true });
const tok: string = s.body?.token ?? "";
if (!tok) throw new Error(`STOP  no local session: ${JSON.stringify(s).slice(0, 200)}`);
const pending = await j("GET", "/api/platform/me/terms", undefined, tok), ids = (pending.body?.pending ?? []).map((t: { id: string }) => t.id);
if (ids.length) await j("POST", "/api/platform/me/terms/accept", { versionIds: ids }, tok);
const firmId = sql(`select id from platform_firm where key = '${made.body.firmKey}'`);

const browser = await chromium.launch(launchLib.chromiumOptions({ headless: !process.env.HEADED }));
const stripe: string[] = [], errors: string[] = [];
async function page(width = 1440): Promise<Page> {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: "light", reducedMotion: "reduce" }), p = await ctx.newPage();
  await ctx.addInitScript((t) => { if (!sessionStorage.getItem("xr-staff-session")) sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: t, expiresAt: Date.now() + 3_600_000 })); }, tok);
  await ctx.route(/stripe\.com/, (r) => { stripe.push(r.request().url()); return r.abort(); });
  p.on("pageerror", (e) => errors.push(String(e)));
  await p.goto(`${BASE}/settings/billing`); await p.locator("[data-billing-summary]").waitFor({ timeout: 30_000 });
  return p;
}
const axe = async (name: string, p: Page) => { const r = await new AxeBuilder({ page: p }).withTags(TAGS).analyze();
  const bad = r.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  ok(`${name}: axe finds no serious or critical WCAG A/AA violation`, bad.length === 0, bad.map((v) => `${v.id}: ${v.nodes[0]?.target?.join(" ")}`).join(" | ") || undefined); };
const tabTo = async (p: Page, sel: string, max = 80) => { for (let i = 0; i < max; i++) { await p.keyboard.press("Tab"); if (await p.evaluate((q) => document.activeElement?.matches(q) ?? false, sel)) return true; } return false; };
const focused = (p: Page) => p.evaluate(() => document.activeElement?.getAttribute("data-tax-field") ?? document.activeElement?.closest("[data-tax-saved], [tabindex='-1']")?.textContent ?? document.activeElement?.tagName ?? "");

try {
  // Before the address.
  let p = await page();
  ok("SA4 browser fail: before the business address the section says to add it first, and offers no edit", (await p.locator("[data-tax-address-first]").innerText()).includes("business address first") && await p.locator("[data-tax-edit]").count() === 0);
  await p.context().close();
  await j("PUT", "/api/platform/billing/address", { street_number: "100", street_name: "King Street West", city: "Toronto", province_state: "ON", postal_code: "M5V 2T6" }, tok);

  p = await page();
  ok("SA4 browser: with the address saved, the section asks for the numbers (Needed before your first invoice)", (await p.locator("[data-tax-numbers]").innerText()).includes("Needed before your first invoice") && await p.locator("[data-tax-needed]").count() === 1);
  await axe("SA4 browser, section closed (1440 px)", p);
  ok("SA4 browser: the Owner reaches Add numbers by Tab", await tabTo(p, "[data-tax-edit]"));
  await p.keyboard.press("Enter"); await p.locator("[data-tax-form]").waitFor();
  await p.waitForFunction(() => document.activeElement?.getAttribute("data-tax-field") === "notRegistered", undefined, { timeout: 5_000 });
  ok("SA4 browser: the form opens on its first field", (await focused(p)) === "notRegistered");
  await p.keyboard.press("Tab"); await p.keyboard.type("12345678 RT 0001"); await p.keyboard.press("Enter");
  await p.locator("[data-tax-error]").waitFor({ timeout: 10_000 });
  const fieldWords = await p.locator("[role=alert]").allInnerTexts();
  ok("SA4 browser fail: a malformed number is refused in words naming the format, and focus lands on the field", fieldWords.some((w) => /9 digits, RT and 4 digits/.test(w)) && (await focused(p)) === "gstHstNumber" && sql(`select coalesce((select coalesce(gst_hst_number, '-') from platform_firm_tax where firm_id = '${firmId}'), '-')`) === "-", { fieldWords, focus: await focused(p) });
  await axe("SA4 browser, form open with a refused field (1440 px)", p); await p.screenshot({ path: join(SHOTS, "refused-1440.png"), fullPage: true });
  await p.keyboard.press("ControlOrMeta+a"); await p.keyboard.type("123456789 RT 0001"); await p.keyboard.press("Enter");
  await p.locator("[data-tax-saved]").waitFor({ timeout: 10_000 });
  await p.locator("[data-tax-gst]", { hasText: "123456789 RT 0001" }).waitFor({ timeout: 10_000 });
  ok("SA4 browser: a well-formed number saves; the saved note takes focus and the number shows", (await p.locator("[data-tax-gst]").innerText()) === "123456789 RT 0001" && /next invoice/.test(await focused(p)) && sql(`select coalesce((select gst_hst_number from platform_firm_tax where firm_id = '${firmId}'), '-')`) === "123456789 RT 0001", { focus: await focused(p) });
  await p.screenshot({ path: join(SHOTS, "saved-1440.png"), fullPage: true });

  // Not registered, by keyboard.
  await p.locator("[data-tax-edit]").focus(); await p.keyboard.press("Enter"); await p.locator("[data-tax-form]").waitFor();
  await p.waitForFunction(() => document.activeElement?.getAttribute("data-tax-field") === "notRegistered", undefined, { timeout: 5_000 });
  await p.keyboard.press("Space");
  ok("SA4 browser: ticking \"not registered\" (Space) hides the number fields", await p.locator("[data-tax-field=gstHstNumber]").count() === 0);
  await p.locator("[data-tax-save]").focus(); await p.keyboard.press("Enter"); await p.locator("[data-tax-saved]").waitFor();
  ok("SA4 browser: \"not registered\" saves and shows", (await p.locator("[data-tax-shown]").innerText()).includes("not registered") && sql(`select coalesce((select not_registered::text from platform_firm_tax where firm_id = '${firmId}'), '-')`) === "true");
  await p.context().close();

  // Phone width.
  p = await page(390);
  await p.locator("[data-tax-edit]").click(); await p.locator("[data-tax-form]").waitFor();
  ok("SA4 browser (390 px): no sideways page scroll with the form open", await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  await axe("SA4 browser, form open (390 px)", p); await p.screenshot({ path: join(SHOTS, "form-390.png"), fullPage: true });
  await p.context().close();

  // An Admin: reads, no Edit.
  const owner = sql(`select id from platform_staff where firm_id = '${firmId}' and lower(email) = lower('${email}')`);
  sql(`update platform_role_grant set role = 'ADMIN' where staff_id = '${owner}' and role = 'OWNER' and ended_at is null`);
  try {
    p = await page();
    ok("SA4 browser fail: an Admin who is not the Owner sees the numbers and no Edit", await p.locator("[data-tax-shown]").count() === 1 && await p.locator("[data-tax-edit]").count() === 0 && (await p.locator("[data-tax-numbers]").innerText()).includes(TAX_WORDS.ownerOnly));
    await p.context().close();
  } finally { sql(`update platform_role_grant set role = 'OWNER' where staff_id = '${owner}' and role = 'ADMIN' and ended_at is null`); }
  ok("SA4 browser: no page error and no request to stripe.com", errors.length === 0 && stripe.length === 0, { errors, stripe });
} finally {
  await browser.close();
}
process.exit(summary() ? 1 : 0);
