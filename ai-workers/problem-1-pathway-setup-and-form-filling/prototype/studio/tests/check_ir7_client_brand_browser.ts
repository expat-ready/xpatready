// IR-7 part A (concept product/screens/IR-7/concept.md §4, §7; Lead 49, P-939): the signing page /sign/:token in a browser,
// on an isolated copy (never :4400), against FO-6's real door. Each line has a pass and a fail:
//   CB-1 the firm's logo, its tagline, its colour on the header's rule and on the primary button ("Send me a code");
//        fail: with no brand set, ExpatReady's neutral colour and no logo;
//   CB-2 "What you are signing" (representative, licensing body, fees, total, dates) is above "Send me a code";
//        fail: the licence number is not on the page before the code;
//   CB-3 after the right code the licence number shows; fail: a wrong code shows no licence number;
//   CB-4 an expired link keeps the firm's brand and shows no summary; an unknown link shows no brand and no firm;
//   CB-6 the sent and open-until dates are the browser's own day (review I1): UTC+14 and UTC-11 each show their local day of
//        the same moments; fail: the two zones never show the same day (a UTC date would);
//   CB-7 a firm that is not active (payment hold): its image links answer 404 and the page shows no broken image (BR-7);
//   CB-8 a firm name of 64 letters with no space (break m1): no sideways scroll at 320 px, the footer included;
//   CB-5 axe-core WCAG 2.2 A/AA (serious or critical), no sideways scroll, at 375, 1024 and 1440 px; the keyboard reaches
//        "Send me a code" and the brand images take no focus.
// Sample values; US$0, no model call, no vendor call, no live mail. Screenshots (deviceScaleFactor 1) in
// product/screens/IR-7/screenshots/. Arguments: the isolated copy's port and database:
//   zsh studio/tools/isolated.sh screens_ir7 4617 start PLATFORM_IDENTITY=local && tsx studio/tests/check_ir7_client_brand_browser.ts 4617 xr_studio_screens_ir7
import "reflect-metadata";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium, type Page } from "playwright";
import { recorder } from "./runtime/api.ts";
import { ir7Setup, LICENCE, LICENSING_BODY, NEUTRAL_RGB, RGB, TAGLINE } from "./lib/ir7-signing.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const PORT = Number(process.argv[2]), DBNAME = process.argv[3] ?? "";
if (!PORT || !/^xr_studio_[a-z0-9_]+$/.test(DBNAME)) { console.log("usage: <port of an isolated copy, never 4400> <its database, xr_studio_<name>>"); process.exit(2); }
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo"); process.exit(2); }
const BASE = `http://localhost:${PORT}`;
const SHOTS = join(import.meta.dirname, "..", "..", "..", "product", "screens", "IR-7", "screenshots"); mkdirSync(SHOTS, { recursive: true });
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const { ok, summary } = recorder();
const browser = await chromium.launch(launchLib.chromiumOptions());
const errors: string[] = [];

const open = async (token: string, width = 1440, timezoneId?: string): Promise<Page> => {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: "light", reducedMotion: "reduce", ...(timezoneId ? { timezoneId } : {}) });
  await ctx.route(/boldsign\.com|signing\.fake\.invalid/, (r) => r.abort());
  const p = await ctx.newPage(); p.on("pageerror", (e) => errors.push(String(e)));
  await p.goto(`${BASE}/sign/${token}`);
  await p.locator("[data-sign-state]").first().waitFor({ timeout: 30_000 });
  return p;
};
const words = async (p: Page) => (await p.locator("body").innerText()).replace(/\s+/g, " ");
const ruleColour = (p: Page) => p.locator("[data-sign-page] header").first().evaluate((e) => getComputedStyle(e).borderBottomColor);
const buttonColour = (p: Page, name: string) => p.getByRole("button", { name }).evaluate((e) => getComputedStyle(e).backgroundColor);
const logoShown = (p: Page) => p.locator("[data-brand-logo]").evaluate((e) => (e as HTMLImageElement).complete && (e as HTMLImageElement).naturalWidth > 0 && e.getBoundingClientRect().width > 0).catch(() => false);
const sideways = (p: Page) => p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
const axe = async (p: Page, where: string) => {
  const r = await new AxeBuilder({ page: p }).withTags(TAGS).exclude("iframe").analyze(), bad = r.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  ok(`IR-7 CB-5 axe-core (WCAG 2.2 AA): no serious or critical finding — ${where}`, bad.length === 0, bad.map((v) => `${v.id}: ${v.nodes.map((x) => x.target.join(" ")).join(", ")}`));
};
const shot = (p: Page, name: string) => p.screenshot({ path: join(SHOTS, `${name}.png`), fullPage: true });

try {
  const s = await ir7Setup(PORT, DBNAME, "b");
  ok("IR-7 setup: brand, logo and template set (PF-13, FO-5)", s.brandSet.status < 300 && s.logoSet.status < 300 && !!s.tpl.body?.id);
  s.codeOn();

  // ------------------------------------------------------------------------------------------- CB-1, CB-2, CB-5 per width
  for (const w of [375, 1024, 1440]) {
    const a = await s.sent(`W${w}`);
    const p = await open(a.token, w);
    await p.getByRole("button", { name: "Send me a code" }).waitFor();
    await p.locator("[data-brand-logo]").waitFor({ timeout: 10_000 }).catch(() => undefined);
    ok(`IR-7 CB-1 pass: the firm's logo, tagline, colour on the header's rule and on "Send me a code" — ${w}`,
      await logoShown(p) && (await p.locator("[data-brand-tagline]").innerText()) === TAGLINE && (await ruleColour(p)) === RGB && (await buttonColour(p, "Send me a code")) === RGB,
      { rule: await ruleColour(p), button: await buttonColour(p, "Send me a code") });
    const sum = await p.locator("[data-sign-summary]").boundingBox(), send = await p.getByRole("button", { name: "Send me a code" }).boundingBox();
    const t = await words(p);
    ok(`IR-7 CB-2 pass: "What you are signing" with representative, licensing body, fees, total and dates is above "Send me a code" — ${w}`,
      !!sum && !!send && sum.y + sum.height <= send.y && t.includes(s.ownerName) && t.includes(LICENSING_BODY) && t.includes("Deposit on signing") && t.includes("Amount not stated") && /Total/.test(t) && /Sent \d{1,2} [A-Z][a-z]{2} \d{4}/.test(t) && /Open until \d{1,2} [A-Z][a-z]{2} \d{4}/.test(t),
      { missing: [s.ownerName, LICENSING_BODY, "Deposit on signing", "Amount not stated", "Total"].filter((x) => !t.includes(x)), dates: t.match(/Sent [^·]*· Open until \S+/)?.[0] ?? t.slice(0, 300) });
    ok(`IR-7 CB-2 fail line: no licence number before the code — ${w}`, !t.includes(LICENCE) && (await p.locator("[data-sign-licence]").count()) === 0);
    await axe(p, `waiting, branded, at ${w}`);
    ok(`IR-7 CB-5: no sideways scroll — waiting at ${w}`, !(await sideways(p)));
    await shot(p, `waiting-${w}`);
    await p.context().close();
  }

  // ------------------------------------------------------------------------------------------- CB-3: the licence after the code
  const c = await s.sent("C");
  const q = await open(c.token);
  const before = (await s.inbox(c.p.email)).length;
  await q.getByRole("button", { name: "Send me a code" }).click();
  await q.getByLabel("Code from the email").fill("000000"); await q.getByRole("button", { name: "Confirm code" }).click();
  await q.locator("[role=alert]").first().waitFor({ timeout: 10_000 }).catch(() => undefined);
  ok("IR-7 CB-3 fail line: a wrong code shows no licence number", !(await words(q)).includes(LICENCE));
  const code = await s.codeFor(c.p.email, before);
  await q.getByLabel("Code from the email").fill(code); await q.getByRole("button", { name: "Confirm code" }).click();
  await q.getByRole("checkbox").waitFor({ timeout: 15_000 });
  const licence = await q.locator("[data-sign-licence]").first().waitFor({ timeout: 10_000 }).then(() => q.locator("[data-sign-licence]").first().innerText(), () => "");
  ok("IR-7 CB-3 pass: after the right code the licence number shows in the summary", licence.includes(LICENCE), licence);
  await axe(q, "after the code, at 1440"); await shot(q, "after-code-1440");
  await q.context().close();

  // ------------------------------------------------------------------------------------------- CB-5 keyboard
  const k0 = await s.sent("K");
  const k = await open(k0.token);
  await k.getByRole("button", { name: "Send me a code" }).waitFor();   // tab only once the step has drawn
  let reached = false, imgFocus = false;
  for (let i = 0; i < 15 && !reached; i++) {
    await k.keyboard.press("Tab");
    const f = await k.evaluate(() => ({ text: document.activeElement?.textContent?.trim() ?? "", brand: !!document.activeElement?.closest("[data-brand-logo],[data-brand-banner]") || document.activeElement?.tagName === "IMG" }));
    if (f.brand) imgFocus = true;
    if (f.text === "Send me a code") reached = true;
  }
  ok("IR-7 CB-5: the keyboard reaches \"Send me a code\" and no brand image takes focus", reached && !imgFocus, { reached, imgFocus });
  await k.context().close();

  // ------------------------------------------------------------------------------------------- CB-4: expired and unknown
  const e = await open(s.expired());
  ok("IR-7 CB-4 pass: an expired link keeps the firm's brand (rule colour, logo) and shows no summary",
    (await ruleColour(e)) === RGB && (await e.locator("[data-brand-logo]").count()) === 1 && (await e.locator("[data-sign-summary]").count()) === 0, await ruleColour(e));
  await axe(e, "expired, at 1440"); await shot(e, "expired-1440"); await e.context().close();
  const u = await open(`${s.firmA.replace(/-/g, "")}.${"x".repeat(43)}`);
  ok("IR-7 CB-4 fail line: an unknown link shows no brand, no logo and no firm name",
    (await u.locator("[data-brand-rule],[data-brand-logo],[data-brand-tagline]").count()) === 0 && !(await words(u)).includes(s.firmName) && (await ruleColour(u)) !== RGB);
  await u.context().close();

  // ------------------------------------------------------------------------------------------- CB-6: the browser's own day
  const z = await s.sent("Z"), zs = (await s.door(z.token)).body?.summary ?? {};
  const local = (iso: string, zone: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: zone });
  const shown: Record<string, string> = {};
  for (const zone of ["Pacific/Kiritimati", "Pacific/Pago_Pago"]) {
    const zp = await open(z.token, 1440, zone);
    shown[zone] = (await zp.locator("[data-sign-dates]").innerText()).replace(/\s+/g, " ");
    ok(`IR-7 CB-6 pass: the dates are the browser's own day of the sent and end times — ${zone}`,
      shown[zone].includes(`Sent ${local(zs.sentAt, zone)}`) && shown[zone].includes(`Open until ${local(zs.expiresAt, zone)}`), { shown: shown[zone], sentAt: zs.sentAt, expiresAt: zs.expiresAt });
    await zp.context().close();
  }
  ok("IR-7 CB-6 fail line: UTC+14 and UTC-11 (25 hours apart) never show the same day, so the page never prints the UTC date", shown["Pacific/Kiritimati"] !== shown["Pacific/Pago_Pago"], shown);

  // ------------------------------------------------------------------------------------------- CB-7: a firm not active
  const status = s.sql(`select status from platform_firm where id = '${s.firmA}'`).trim();
  const h0 = await s.sent("H");
  s.sql(`update platform_firm set status = 'PAYMENT_HOLD' where id = '${s.firmA}' returning id`);
  try {
    const hb = (await s.door(h0.token)).body?.brand ?? {};
    const logoAnswer = hb.logo ? (await fetch(new URL(hb.logo, BASE))).status : 0;
    const hp = await open(h0.token);
    await hp.waitForLoadState("networkidle").catch(() => undefined);
    const broken = await hp.evaluate(() => [...document.images].filter((i) => i.complete && i.naturalWidth === 0 && i.getBoundingClientRect().width > 0).length);
    ok("IR-7 CB-7 (BR-7): a firm on payment hold: its logo link answers 404 and the page shows no broken image; the header keeps the firm's colour",
      logoAnswer === 404 && broken === 0 && (await ruleColour(hp)) === RGB, { logoAnswer, broken, rule: await ruleColour(hp) });
    await hp.context().close();
  } finally {
    s.sql(`update platform_firm set status = '${status || "ACTIVE"}' where id = '${s.firmA}' returning id`);
  }

  // ------------------------------------------------------------------------------------------- CB-8: a long unbroken name
  const name = s.sql(`select operating_name from platform_firm where id = '${s.firmA}'`).trim();
  const L0 = await s.sent("L");
  s.sql(`update platform_firm set operating_name = '${"Q".repeat(64)}' where id = '${s.firmA}' returning id`);
  try {
    const lp = await open(L0.token, 320);
    ok("IR-7 CB-8 (break m1): a 64-letter firm name with no space scrolls nothing sideways at 320 px, the footer included", (await lp.locator("[data-sign-footer]").count()) === 1 && !(await sideways(lp)),
      await lp.evaluate(() => document.documentElement.scrollWidth));
    await lp.context().close();
  } finally {
    s.sql(`update platform_firm set operating_name = '${name.replace(/'/g, "''")}' where id = '${s.firmA}' returning id`);
  }

  // ------------------------------------------------------------------------------------------- CB-1 fail: neutral, no logo
  await s.clearBrand();
  for (const w of [375, 1440]) {
    const n0 = await s.sent(`N${w}`);
    const n = await open(n0.token, w);
    await n.getByRole("button", { name: "Send me a code" }).waitFor();
    ok(`IR-7 CB-1 fail line: no brand set → the neutral colour on the rule and the button, no logo, no tagline — ${w}`,
      (await ruleColour(n)) === NEUTRAL_RGB && (await buttonColour(n, "Send me a code")) === NEUTRAL_RGB && (await n.locator("[data-brand-logo],[data-brand-tagline]").count()) === 0,
      { rule: await ruleColour(n), button: await buttonColour(n, "Send me a code") });
    await axe(n, `waiting, neutral, at ${w}`);
    ok(`IR-7 CB-5: no sideways scroll — neutral at ${w}`, !(await sideways(n)));
    await shot(n, `neutral-${w}`); await n.context().close();
  }
  await s.restoreBrand();

  ok("IR-7: no page error in any run", errors.length === 0, errors.slice(0, 5));
} catch (e) {
  ok(`IR-7: the run stopped: ${(e as Error).message}`, false);
}
await browser.close();
process.exit(summary() ? 1 : 0);
