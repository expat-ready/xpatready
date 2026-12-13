// IR-13 (design/second-track-IR-rows-2026-12-07.md): the public Terms of Service, Privacy Notice and Data Processing
// Terms and the site footer, in a real browser on an isolated copy, over PF-5's real GET /api/public/plans (no fake API).
// A pass and a fail each:
//   L1 Sign up's three terms links each land (new tab) on the page at the url the current version records, and the page
//      shows that recorded version; a version published while the site runs → sign-up names it and the page says its
//      text is not here yet; a version recorded at another url → the page points there and claims no version (break F1).
//   L2 every section of each page carries "Unconfirmed: no counsel"; the page says its wording is Sample.
//   L3 /terms and /privacy land on /legal/terms and /legal/privacy; the five paths are not App.tsx routes.
//   L4 the footer on Pricing, Sign up and the legal pages links to Pricing and the three pages, and each link lands.
//   L5 axe-core (no serious or critical) on each page; 375 and 1440 with no sideways scroll; no page error.
// Publishes one Sample terms version (insert-only table). Wording Sample; Unconfirmed: no counsel. US$0.
//   zsh studio/tools/isolated.sh screens_ir13 4613 start && tsx studio/tests/check_ir13_legal_browser.ts 4613 xr_studio_screens_ir13
import "reflect-metadata";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium, type Browser, type Page } from "playwright";
import { client, recorder } from "./runtime/api.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");
const PORT = Number(process.argv[2] ?? 4613), DBNAME = process.argv[3] ?? "xr_studio_screens_ir13";
// IR-9 (#5590) shows a date-like version as words ("sample-2026-11-15" → "15 Nov 2026"): the same rule as its
// `versionWords` (web/src/modules/platform/terms/contract.ts there), copied so this check passes with either wording
// whichever of the two merges first (Lead 49 on #5628).
const versionWords = (version: string) => {
  const m = /^(?:sample-)?(\d{4})-(\d{2})-(\d{2})$/.exec(version.trim()), d = m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])) : null;
  return !m || !d || d.getUTCDate() !== +m[3] ? version : d.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).replace("Sept", "Sep");
};
const BASE = `http://localhost:${PORT}`, STUDIO = join(import.meta.dirname, "..");
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const NO_COUNSEL = "Unconfirmed: no counsel";
const KINDS = ["TERMS_OF_SERVICE", "PRIVACY_NOTICE", "DATA_PROCESSING"] as const;
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => rawSql(q).split("\n")[0].trim();
/** The version and url sign-up records for a kind: the newest published at or before now (PF-5's currentTerms). */
const recorded = (kind: string) => {
  const [version, url] = sql(`select version || '|' || url from platform_terms_version where kind = '${kind}' and published_at <= now() order by published_at desc, version desc, id desc limit 1`).split("|");
  return { version, url };
};
const browser: Browser = await chromium.launch(launchLib.chromiumOptions({ headless: !process.env.HEADED }));
const errors: string[] = [];
async function newPage(width = 1440): Promise<Page> {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: "light", reducedMotion: "reduce" }), p = await ctx.newPage();
  p.on("pageerror", (e) => errors.push(String(e)));
  return p;
}
const axe = async (name: string, p: Page) => { const r = await new AxeBuilder({ page: p }).withTags(TAGS).analyze();
  const bad = r.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  ok(`IR-13 L5: ${name}: axe finds no serious or critical WCAG A/AA violation`, bad.length === 0, bad.map((v) => `${v.id}: ${v.nodes[0]?.target?.join(" ")}`).join(" | ") || undefined); };
const noSideways = async (name: string, p: Page) => ok(`IR-13 L5: ${name}: no sideways page scroll`, await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
const shownVersion = async (p: Page) => { await p.locator("[data-legal-version-name]").waitFor({ timeout: 20_000 }); return (await p.locator("[data-legal-version-name]").textContent())?.trim(); };
const terms = async (p: Page) => { await p.goto(`${BASE}/sign-up`); await p.locator("[data-signup-term]").first().waitFor({ timeout: 20_000 }); };

try {
  // ------------------------------------------------------------------------------------------- L3: module routes, short addresses
  const app = readFileSync(join(STUDIO, "web", "src", "modules.tsx"), "utf8").match(/APP_ROUTES = \[([\s\S]*?)\]/)?.[1] ?? "";
  ok("IR-13 L3: /legal/*, /terms and /privacy are not App.tsx routes (APP_ROUTES)", app.includes("\"/sign-in\"") && !["\"/legal", "\"/terms", "\"/privacy"].some((s) => app.includes(s)));
  const p = await newPage();
  for (const [short, to] of [["/terms", "/legal/terms"], ["/privacy", "/legal/privacy"]]) {
    await p.goto(`${BASE}${short}`); await p.locator("[data-legal]").waitFor({ timeout: 20_000 });
    ok(`IR-13 L3: ${short} lands on ${to}`, new URL(p.url()).pathname === to, p.url());
  }
  await p.goto(`${BASE}/legal/nothing-here`); await p.waitForTimeout(800);
  ok("IR-13 L3 fail: an address that is not a legal page shows no legal page", (await p.locator("[data-legal]").count()) === 0);

  // ------------------------------------------------------------------------------- L1: sign-up's links land on the recorded page
  for (const kind of KINDS) {
    const rec = recorded(kind);
    await terms(p);
    const link = p.locator(`[data-signup-term="${kind}"] a`);
    const item = (await p.locator(`[data-signup-term="${kind}"]`).textContent()) ?? "";
    ok(`IR-13 L1: sign-up names ${kind}'s recorded version (${rec.version})`, item.includes(rec.version) || item.includes(versionWords(rec.version)), item);
    const [tab] = await Promise.all([p.context().waitForEvent("page"), link.click()]);
    tab.on("pageerror", (e) => errors.push(String(e)));
    await tab.locator("[data-legal]").waitFor({ timeout: 20_000 });
    ok(`IR-13 L1: sign-up's ${kind} link lands on its recorded url ${rec.url}`, new URL(tab.url()).pathname === rec.url && (await tab.locator(`[data-legal="${kind}"]`).count()) === 1, tab.url());
    const v = await shownVersion(tab);
    ok(`IR-13 L1: the ${kind} page shows the recorded version`, v === rec.version, { shown: v, recorded: rec.version });
    // L2: every section is marked, and the page says the wording is Sample.
    const sections = await tab.locator("[data-legal-section]").count();
    const marked = await tab.locator("[data-legal-section] [data-no-counsel]").evaluateAll((els, w) => els.filter((e) => e.textContent?.includes(w as string)).length, NO_COUNSEL);
    ok(`IR-13 L2: every section of ${kind} (${sections}) carries "${NO_COUNSEL}"`, sections > 0 && marked === sections, { sections, marked });
    ok(`IR-13 L2: the ${kind} page says its wording is Sample`, ((await tab.locator("[data-legal-sample]").textContent()) ?? "").includes(NO_COUNSEL));
    await axe(`${kind} page`, tab); await noSideways(`${kind} page at 1440`, tab);
    await tab.setViewportSize({ width: 375, height: 800 }); await noSideways(`${kind} page at 375`, tab);
    await tab.close();
  }

  // ----------------------------------------------------------------- L1 fail: a new version published → both name the new one
  const v2 = `sample-ir13-${Date.now().toString(36)}`;
  sql(`insert into platform_terms_version (id, kind, version, url, published_at) values (gen_random_uuid(), 'TERMS_OF_SERVICE', '${v2}', '/legal/terms', now() - interval '1 second') returning id`);
  await terms(p);
  ok("IR-13 L1 fail: after a new version, sign-up names it", ((await p.locator('[data-signup-term="TERMS_OF_SERVICE"]').textContent()) ?? "").includes(v2));
  await p.goto(`${BASE}/legal/terms`); await p.locator("[data-legal-not-here]").waitFor({ timeout: 20_000 });
  const notHere = (await p.locator("[data-legal-not-here]").textContent()) ?? "";
  ok("IR-13 L1 fail (break F1): after a new version at the same url, the Terms page names it and says its text is not here yet, never the old words under the new name",
    recorded("TERMS_OF_SERVICE").version === v2 && notHere.includes(v2) && notHere.includes("sample-2026-11-15") && (await p.locator("[data-legal-version-name]").count()) === 0, notHere);
  const v3 = `sample-ir13-out-${Date.now().toString(36)}`, away = `https://example.com/ir13-privacy/${v3}`;
  sql(`insert into platform_terms_version (id, kind, version, url, published_at) values (gen_random_uuid(), 'PRIVACY_NOTICE', '${v3}', '${away}', now() - interval '1 second') returning id`);
  await p.goto(`${BASE}/legal/privacy`); await p.locator("[data-legal-elsewhere]").waitFor({ timeout: 20_000 });
  const elsewhere = p.locator("[data-legal-elsewhere]");
  ok("IR-13 L1 fail (break F1): a current version recorded at another url → the Privacy page names it, links its address and claims no version of its own",
    ((await elsewhere.textContent()) ?? "").includes(v3) && (await elsewhere.locator("a").getAttribute("href")) === away && (await p.locator("[data-legal-version-name]").count()) === 0);

  // ------------------------------------------------------------------------------------------------------------- L4: footer
  for (const where of ["/pricing", "/sign-up", "/legal/privacy"]) {
    await p.goto(`${BASE}${where}`); await p.locator("[data-public-footer]").waitFor({ timeout: 20_000 });
    const hrefs = await p.locator("[data-public-footer] a").evaluateAll((els) => els.map((e) => new URL((e as HTMLAnchorElement).href).pathname));
    ok(`IR-13 L4: ${where} has the footer linking Pricing, the three legal pages, Status (PL-8) and Accessibility (PL-11)`, hrefs.join(",") === "/pricing,/legal/terms,/legal/privacy,/legal/data-processing,/status,/accessibility", hrefs);
    ok(`IR-13 L4: ${where}'s footer says the legal wording is Sample (${NO_COUNSEL})`, ((await p.locator("[data-public-footer]").textContent()) ?? "").includes(NO_COUNSEL));
  }
  for (const [to, mark] of [["/pricing", "[data-pricing]"], ["/legal/terms", '[data-legal="TERMS_OF_SERVICE"]'], ["/legal/privacy", '[data-legal="PRIVACY_NOTICE"]'], ["/legal/data-processing", '[data-legal="DATA_PROCESSING"]']]) {
    await p.goto(`${BASE}/sign-up`); await p.locator("[data-public-footer]").waitFor({ timeout: 20_000 });
    await p.locator(`[data-footer-link="${to}"]`).click(); await p.locator(mark).waitFor({ timeout: 20_000 });
    ok(`IR-13 L4: the footer's ${to} link, clicked on Sign up, lands on its page`, new URL(p.url()).pathname === to);
  }
  ok("IR-13 L4 fail: a page outside the public ones (/home, the staff Home's address, here with no session) has no public footer", await (async () => { await p.goto(`${BASE}/home`); await p.waitForTimeout(1500); return (await p.locator("[data-public-footer]").count()) === 0; })());

  ok("IR-13 L5: no page error on any page", errors.length === 0, errors.slice(0, 3));
} catch (e) {
  ok(`IR-13: the run stopped: ${(e as Error).message}`, false);
} finally {
  await browser.close();
}
process.exit(summary() ? 1 : 0);
