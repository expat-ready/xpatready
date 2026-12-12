// PL-3 (G12, Lead 56's third track; design/production-look-research-2026-12-08.md §3): Pricing proof in a real browser
// on an isolated copy (never :4400), over the real GET /api/public/plans and the copy's own plan table. Done when:
//   P1 each plan card lists >= 3 "What's included" items, and they are exactly the plan's stored seats and its
//      platform_plan_limit rows in words (pricing-included.ts); fails on the fake (P-606): a limit changed in the table
//      shows after a reload with no deploy, and the page did not show it before the change.
//   P2 the trust strip shows Canada hosting, walls between firms and audit chain; every strip link goes to /trust, the
//      address answers 200 and opening it raises no page error (the page itself is IR-8, #5631).
//   P3 five questions; the data, walls and leaving answers carry "Unconfirmed: no counsel."; each text is the claims
//      file's (check_pl3_pricing_claims.ts proves the claims against qa's rows).
//   P4 no plan name on the page carries "(Sample)" (the page's Sample data ribbon labels them, IR-2a).
//   P5 1440 and 375 px: no sideways scroll, axe (WCAG 2.2 A/AA) no serious or critical; no page error.
// Every change to the plan table is put back. Values Sample. US$0, no model call, no Stripe call, no priced button.
//   zsh studio/tools/isolated.sh screens_pl3 4597 start PLATFORM_IDENTITY=local && tsx studio/tests/check_pl3_pricing_browser.ts screens_pl3 4597
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium, type Page } from "playwright";
import { recorder } from "./runtime/api.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
import { included } from "../web/src/modules/platform/signup/pricing-included.ts";
import { COUNSEL, FAQ, STRIP } from "../web/src/modules/platform/signup/pricing-claims.ts";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const NAME = process.argv[2] ?? "screens_pl3", PORT = Number(process.argv[3] ?? 4597), DBNAME = `xr_studio_${NAME}`, BASE = `http://localhost:${PORT}`;
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
const SHOTS = join(import.meta.dirname, "..", "..", "..", "product", "screens", "PL-3", "screenshots"); mkdirSync(SHOTS, { recursive: true });
const { ok, summary } = recorder();
const PSQL = existsSync("/opt/homebrew/opt/postgresql@18/bin/psql") ? "/opt/homebrew/opt/postgresql@18/bin/psql" : "psql";
const sql = (q: string) => execFileSync(PSQL, [`postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, "-Atc", q], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
type Row = { code: string; seats: number | null; limits: { metric: string; limit: number | null }[] };
/** The plan table as stored: active plans, fewest seats first, their limits in the enum's order. */
const stored = (): Row[] => JSON.parse(sql(`select coalesce(json_agg(json_build_object('code', p.code, 'seats', p.seats_limit, 'limits',
  (select coalesce(json_agg(json_build_object('metric', l.metric::text, 'limit', l.limit_value) order by l.metric), '[]') from platform_plan_limit l where l.plan_id = p.id)) order by p.seats_limit), '[]') from platform_plan p where p.active`));
const want = (r: Row) => included({ seatsLimit: r.seats, limits: r.limits }).map((i) => i.words);
const seen = (p: Page) => p.locator("[data-plan]").evaluateAll((els) => els.map((e) => ({ code: e.getAttribute("data-plan") ?? "", name: e.querySelector("h2")?.textContent ?? "",
  items: [...e.querySelectorAll("[data-included-item]")].map((li) => (li.textContent ?? "").trim()) })));
const open = async (p: Page) => { await p.goto(`${BASE}/pricing`); await p.locator("[data-plan]").first().waitFor({ timeout: 20_000 }); };
const shot = (p: Page, name: string) => p.screenshot({ path: join(SHOTS, `${name}.png`), fullPage: true });
const axe = async (p: Page) => (await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id);

const browser = await chromium.launch(launchLib.chromiumOptions({ headless: !process.env.HEADED, slowMo: process.env.HEADED ? 200 : 0 }));
const errors: string[] = [];
const before = sql(`select coalesce(json_agg(json_build_object('plan', plan_id, 'metric', metric::text, 'limit', limit_value))::text, '[]') from platform_plan_limit`);
const restore = () => { for (const r of JSON.parse(before) as { plan: string; metric: string; limit: number | null }[]) sql(`update platform_plan_limit set limit_value = ${r.limit ?? "null"} where plan_id = '${r.plan}' and metric = '${r.metric}'`); };
try {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "light", reducedMotion: "reduce" });
  const p = await ctx.newPage(); p.on("pageerror", (e) => errors.push(String(e)));

  // ---------------------------------------------------------------------------------------------- P1: from the plan table
  const rows0 = stored(); await open(p); const cards0 = await seen(p);
  ok(`PL-3 P1: every plan card lists >= 3 What's included items, exactly the plan table's seats and limits (${cards0.map((c) => `${c.code} ${c.items.length}`).join(", ")})`,
    rows0.length > 0 && cards0.length === rows0.length && rows0.every((r, i) => cards0[i].code === r.code && cards0[i].items.length >= 3 && JSON.stringify(cards0[i].items) === JSON.stringify(want(r))),
    { cards0, want: rows0.map(want) });
  await shot(p, "p1-pricing-1440");
  const team = rows0.find((r) => r.code === "team") ?? rows0[0];
  ok("PL-3 P1 fail (before the change, P-606): the page does not show 4,321 active individual cases yet", !cards0.some((c) => c.items.some((t) => t.includes("4,321"))));
  sql(`update platform_plan_limit set limit_value = 4321 where metric = 'ACTIVE_INDIVIDUAL_CASES' and plan_id = (select id from platform_plan where code = '${team.code}')`);
  sql(`update platform_plan_limit set limit_value = null where metric = 'STORAGE_MB' and plan_id = (select id from platform_plan where code = '${team.code}')`);
  await p.reload(); await p.locator("[data-plan]").first().waitFor({ timeout: 20_000 });
  const rows1 = stored(), cards1 = await seen(p), t1 = cards1.find((c) => c.code === team.code);
  ok(`PL-3 P1: a limit changed in the table shows after a reload, no deploy ('${team.code}': "Up to 4,321 active individual cases", "Unlimited file storage")`,
    !!t1 && t1.items.includes("Up to 4,321 active individual cases") && t1.items.includes("Unlimited file storage") && rows1.every((r, i) => JSON.stringify(cards1[i]?.items) === JSON.stringify(want(r))), t1);
  restore();

  // ---------------------------------------------------------------------------------------------- P2: the trust strip
  await open(p);
  const strip = await p.locator("[data-trust-item]").evaluateAll((els) => els.map((e) => ({ id: e.getAttribute("data-trust-item"), title: e.querySelector("a")?.textContent, href: e.querySelector("a")?.getAttribute("href") })));
  ok("PL-3 P2: the trust strip shows Canada hosting, Walls between firms and Audit chain, each a link to /trust",
    strip.map((s) => s.title).join("|") === "Canada hosting|Walls between firms|Audit chain" && strip.every((s) => s.href === "/trust"), strip);
  const hrefs = [...new Set(strip.map((s) => s.href ?? ""))];
  const codes = await Promise.all(hrefs.map(async (h) => (await fetch(`${BASE}${h}`)).status));
  ok(`PL-3 P2: every trust-strip link resolves (${hrefs.map((h, i) => `${h} ${codes[i]}`).join(", ")})`, hrefs.length > 0 && codes.every((c) => c === 200), codes);
  const errs0 = errors.length;
  await p.locator('[data-trust-link="canada"]').click(); await p.waitForURL(`${BASE}/trust`, { timeout: 10_000 }); await p.waitForTimeout(500);
  ok("PL-3 P2: pressing a strip link opens /trust with no page error", new URL(p.url()).pathname === "/trust" && errors.length === errs0, { url: p.url(), errors: errors.slice(errs0) });
  // /trust is IR-8's page (#5631). Once a module routes it, the link must land on it, never on "Page not found"; before
  // that the link is in place and this line says so (Lead 56's brief: link it and note the dependency).
  const routed = readFileSync(join(import.meta.dirname, "..", "web", "src", "modules", "platform", "routes.tsx"), "utf8").includes('path: "/trust"');
  const notFound = await p.getByText("Page not found").count();
  ok(routed ? "PL-3 P2: /trust is routed (IR-8), and the strip's link lands on the Trust page, not \"Page not found\"" : "PL-3 P2 (dependency): /trust is not routed on this head yet (IR-8 #5631 unmerged); the link is in place and shows \"Page not found\" until it merges",
    routed ? notFound === 0 : notFound > 0, { routed, notFound });
  await shot(p, "p2-trust-after-link");

  // ---------------------------------------------------------------------------------------------- P3 + P4
  await open(p);
  const faq = await p.locator("[data-faq-item]").evaluateAll((els) => els.map((e) => ({ id: e.getAttribute("data-faq-item"), q: e.querySelector("dt")?.textContent, a: e.querySelector("dd")?.textContent ?? "", counsel: !!e.querySelector("[data-counsel]") })));
  ok("PL-3 P3: five questions, each the claims file's text; the legal ones carry \"Unconfirmed: no counsel.\" and only they do",
    faq.length === 5 && FAQ.every((f, i) => faq[i].id === f.id && faq[i].q === f.title && faq[i].a.includes(f.text) && faq[i].counsel === f.legal && (!f.legal || faq[i].a.includes(COUNSEL))), faq);
  ok("PL-3 P3: the strip's words are the claims file's", (await p.locator("[data-trust-item] p").allTextContents()).join("|") === STRIP.map((s) => s.text).join("|"));
  const names = cards0.map((c) => c.name);
  ok(`PL-3 P4: no plan name carries "(Sample)" (${names.join(", ")}); the page's Sample data ribbon shows`, names.length > 0 && names.every((n) => !/\(Sample\)/.test(n)) && (await p.locator("[data-sample-ribbon]").count()) === 1, names);
  // PL-3b (Lead 58): Sign up uses the same plain names (plan line and the Change list), one name per plan everywhere.
  await p.goto(`${BASE}/sign-up?plan=${encodeURIComponent(cards0[0].code)}&period=YEARLY`);
  const line = p.locator("[data-signup-plan-line]"); await line.waitFor({ timeout: 20_000 }); const lineText = (await line.textContent()) ?? "";
  await p.locator("[data-signup-plan-change]").click(); const options = await p.locator("[data-signup-plan] option").allTextContents();
  ok(`PL-3b: Sign up shows the Pricing names, no "(Sample)" (line "${lineText}"; list ${options.join(", ")})`,
    lineText.startsWith(`${names[0]}, `) && !/\(Sample\)/.test(lineText) && names.every((n) => options.includes(n)) && options.every((o) => !/\(Sample\)/.test(o)), { lineText, options, names });

  // ---------------------------------------------------------------------------------------------- P5
  for (const w of [1440, 375]) {
    await p.setViewportSize({ width: w, height: 900 }); await open(p);
    const wide = await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
    const v = await axe(p);
    ok(`PL-3 P5 ${w} px: no sideways scroll, axe no serious or critical`, !wide && v.length === 0, { wide, v });
    await shot(p, `p5-pricing-${w}`);
  }
  ok("PL-3 P5: no page error on the whole walk", errors.length === 0, errors);
} finally { restore(); await browser.close(); }
process.exit(summary() ? 1 : 0);
