// PRICING-APPLY (P-1044, founder 17 Dec 08:1x IST, Option B; BACKLOG row PRICING-APPLY): /pricing shows the founder's
// pricing shape, per-firm bands with an allowance and a per-application price, read from the plan table. In a real
// browser on an isolated copy (never :4400), over the real GET /api/public/plans and the copy's own plan table. Done when:
//   PA1 four plan cards, in band order: Solo, Up to 4 users, Up to 10 users, Above 10 users (AIW-D142's bands);
//   PA2 each card shows its band (the card's name) and its seat line and its allowance line: 1 / 4 / 10 / 25 seats (25 is
//       the Sample edge of "above 10"), "Up to 8 / 20 / 40 / 80 prepared applications a month, then CAD 29 each";
//   PA3 P-1044's monthly figures on the cards: $149, $279, $449, $599 per month, CAD; the plan table holds the same cents,
//       allowance and overage (14900 / 27900 / 44900 / 59900; 8 / 20 / 40 / 80; 2900), and the API answers them;
//   PA4 no Sample label on the monthly prices (no "Sample" anywhere on a card or in the lead line); the yearly prices,
//       not decided, carry "(Sample)" on every card and the lead line says so; one note under the plans labels the limits
//       Sample (the top band's 25-user edge and the case and storage limits; review r1 I2);
//   PA5 the allowance is read from the plan table, never typed (P-606 fail first): 'firm' set to 41 in the table shows
//       "Up to 41 prepared applications a month, then CAD 29 each" after a reload, and did not before;
//   PA6 the seats followed the bands through PF-15's change rows (platform_limit_change, SA-3-43), not a bare update;
//   PA7 1440 and 375 px, monthly and yearly: no sideways scroll, axe (WCAG 2.2 A/AA) no serious or critical; no page error.
// Every change to the plan table is put back. US$0, no model call, live AI off, no Stripe call, no priced button.
//   zsh studio/tools/isolated.sh screens_pricing 4598 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_pricing_apply.ts screens_pricing 4598
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium, type Page } from "playwright";
import { recorder } from "./runtime/api.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
import { included, limitsSample } from "../web/src/modules/platform/signup/pricing-included.ts";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const NAME = process.argv[2] ?? "screens_pricing", PORT = Number(process.argv[3] ?? 4598), DBNAME = `xr_studio_${NAME}`, BASE = `http://localhost:${PORT}`;
if (PORT === 4400 || NAME === "demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const SHOTS = join(import.meta.dirname, "..", "..", "..", "product", "screens", "PRICING-APPLY", "screenshots"); mkdirSync(SHOTS, { recursive: true });
const { ok, summary } = recorder();
const PSQL = existsSync("/opt/homebrew/opt/postgresql@18/bin/psql") ? "/opt/homebrew/opt/postgresql@18/bin/psql" : "psql";
const sql = (q: string) => execFileSync(PSQL, [`postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, "-Atc", q], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();

/** P-1044 (DECISIONS.md, Option B), word for word in figures: the spec this check holds the page to. */
const P1044 = [
  { code: "solo", band: "Solo", seats: 1, monthly: 14900, apps: 8 },
  { code: "team", band: "Up to 4 users", seats: 4, monthly: 27900, apps: 20 },
  { code: "firm", band: "Up to 10 users", seats: 10, monthly: 44900, apps: 40 },
  { code: "large", band: "Above 10 users", seats: 25, monthly: 59900, apps: 80 },
] as const;
const OVERAGE = 2900;
const dollars = (c: number) => `$${(c / 100).toLocaleString("en-CA")}`;
const allowanceLine = (n: number) => `Up to ${n} prepared applications a month, then CAD 29 each`;

type Card = { code: string; name: string; price: string; per: string; items: string[]; sample: number; text: string };
const cards = (p: Page): Promise<Card[]> => p.locator("[data-plan]").evaluateAll((els) => els.map((e) => ({
  code: e.getAttribute("data-plan") ?? "", name: (e.querySelector("h2")?.textContent ?? "").trim(),
  price: (e.querySelector("[data-price]")?.textContent ?? "").trim(), per: (e.querySelector("[data-price]")?.parentElement?.textContent ?? "").trim(),
  items: [...e.querySelectorAll("[data-included-item]")].map((li) => (li.textContent ?? "").trim()),
  sample: e.querySelectorAll("[data-price-sample]").length, text: e.textContent ?? "" })));
const open = async (p: Page) => { await p.goto(`${BASE}/pricing`); await p.locator("[data-plan]").first().waitFor({ timeout: 20_000 }); };
const period = async (p: Page, w: "Monthly" | "Yearly") => { await p.locator("[data-period] label", { hasText: w }).click(); await p.waitForTimeout(150); };
const lead = (p: Page) => p.locator("[data-pricing] > p").first().innerText();
const shot = (p: Page, name: string) => p.screenshot({ path: join(SHOTS, `${name}.png`), fullPage: true });
const axe = async (p: Page) => (await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations.filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => v.id);

const browser = await chromium.launch(launchLib.chromiumOptions({ headless: !process.env.HEADED, slowMo: process.env.HEADED ? 200 : 0 }));
const errors: string[] = [];
// Read through to_jsonb so the check runs on main too (no allowance columns there) and fails on its lines, not a crash.
const hasCols = sql(`select count(*) from information_schema.columns where table_name = 'platform_plan' and column_name in ('included_applications', 'overage_price_cents')`) === "2";
const firmApps = sql(`select coalesce(to_jsonb(p) ->> 'included_applications', 'null') from platform_plan p where code = 'firm'`);
const restore = () => { if (hasCols && firmApps) sql(`update platform_plan set included_applications = ${firmApps} where code = 'firm'`); };
try {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "light", reducedMotion: "reduce" });
  const p = await ctx.newPage(); p.on("pageerror", (e) => errors.push(String(e)));

  // --------------------------------------------------------------------------------------------- PA1-PA3: the cards
  await open(p); const c0 = await cards(p);
  ok(`PA1: four plan cards in band order (${c0.map((c) => `${c.code} "${c.name}"`).join(", ")})`,
    c0.length === 4 && P1044.every((b, i) => c0[i]?.code === b.code && c0[i]?.name === b.band), c0.map((c) => [c.code, c.name]));
  for (const b of P1044) {
    const c = c0.find((x) => x.code === b.code);
    ok(`PA2 ${b.band}: its band, a seat line "Up to ${b.seats} seat${b.seats === 1 ? "" : "s"}" and an allowance line "${allowanceLine(b.apps)}"`,
      !!c && c.name === b.band && c.items.includes(`Up to ${b.seats} seat${b.seats === 1 ? "" : "s"}`) && c.items.includes(allowanceLine(b.apps)), c?.items);
    ok(`PA3 ${b.band}: P-1044's monthly figure on the card, ${dollars(b.monthly)} per month, CAD`, !!c && c.price === dollars(b.monthly) && /per month, CAD/.test(c.per), c && { price: c.price, per: c.per });
  }
  const rows = JSON.parse(sql(`select coalesce(json_agg(json_build_object('code', code, 'seats', seats_limit, 'monthly', monthly_price_cents, 'apps', (to_jsonb(p) ->> 'included_applications')::int, 'over', (to_jsonb(p) ->> 'overage_price_cents')::int, 'cur', currency) order by seats_limit), '[]') from platform_plan p where active`)) as { code: string; seats: number; monthly: number; apps: number; over: number; cur: string }[];
  ok("PA3: the plan table holds P-1044's cents, allowance and overage (CAD 29 = 2900 cents) on the four active plans",
    rows.length === 4 && P1044.every((b, i) => rows[i].code === b.code && rows[i].seats === b.seats && rows[i].monthly === b.monthly && rows[i].apps === b.apps && rows[i].over === OVERAGE && rows[i].cur === "CAD"), rows);
  const api = await (await fetch(`${BASE}/api/public/plans`)).json() as { plans: { code: string; monthly: { amountCents: number } | null; includedApplications: number | null; overage: { amountCents: number; currency: string } | null }[] };
  ok("PA3: GET /api/public/plans answers the same figures (monthly, allowance, overage)",
    api.plans.length === 4 && P1044.every((b, i) => api.plans[i].code === b.code && api.plans[i].monthly?.amountCents === b.monthly && api.plans[i].includedApplications === b.apps && api.plans[i].overage?.amountCents === OVERAGE && api.plans[i].overage?.currency === "CAD"), api.plans);
  ok("PA2: every card's What's included is exactly the plan table's facts in words (pricing-included.ts)",
    P1044.every((b) => { const r = rows.find((x) => x.code === b.code), c = c0.find((x) => x.code === b.code);
      return !!r && !!c && c.items.slice(0, 2).join("|") === included({ seatsLimit: r.seats, includedApplications: r.apps, overage: { amountCents: r.over, currency: r.cur } }).map((i) => i.words).join("|"); }));
  await shot(p, "pa1-pricing-monthly-1440");

  // --------------------------------------------------------------------------------------------- PA4: Sample only on yearly
  const lead0 = await lead(p);
  ok(`PA4: no Sample label on the monthly prices (lead line "${lead0}"; no "Sample" on any card)`,
    !/sample/i.test(lead0) && c0.every((c) => c.sample === 0 && !/sample/i.test(c.text)), { lead0, cards: c0.map((c) => c.text) });
  await period(p, "Yearly"); const cy = await cards(p), leadY = await lead(p);
  ok(`PA4: the yearly prices, not decided, carry "(Sample)" on every card, and the lead line says so ("${leadY}")`,
    cy.length === 4 && cy.every((c) => c.sample === 1 && /per year, CAD/.test(c.per)) && /Yearly prices are Sample/.test(leadY), cy.map((c) => c.per));
  await shot(p, "pa4-pricing-yearly-1440");
  await period(p, "Monthly");
  ok("PA4: back on Monthly, the Sample tag is gone again", (await p.locator("[data-price-sample]").count()) === 0);
  // Review r1 I2 (AGENTS rule 4): the above-10 band's 25-user edge (a Proposal in AIW-D142) and the case and storage limits
  // are Sample, not P-1044's: one note under the plans says so, outside every card, naming no price.
  const limitsNote = (await p.locator("[data-limits-sample]").allInnerTexts()).join("|");
  ok(`PA4 (review I2): one note under the plans labels the limits Sample, not the prices ("${limitsNote}")`,
    limitsNote === limitsSample(false) && (await p.locator("[data-plan] [data-limits-sample]").count()) === 0 && !/price/i.test(limitsNote), limitsNote);

  // --------------------------------------------------------------------------------------------- PA5: from the table
  ok("PA5 fail first (P-606): before the change the page does not show 41 prepared applications", !c0.some((c) => c.items.some((t) => t.includes("41 prepared"))));
  ok("PA5: the plan table carries the allowance and overage columns (included_applications, overage_price_cents)", hasCols);
  if (hasCols) sql(`update platform_plan set included_applications = 41 where code = 'firm'`);
  await p.reload(); await p.locator("[data-plan]").first().waitFor({ timeout: 20_000 });
  const f1 = (await cards(p)).find((c) => c.code === "firm");
  ok(`PA5: an allowance changed in the plan table shows after a reload, no deploy ("${allowanceLine(41)}")`, !!f1 && f1.items.includes(allowanceLine(41)), f1?.items);
  restore();

  // --------------------------------------------------------------------------------------------- PA6: seats by change rows
  const changes = sql(`select string_agg(p.code || ':' || coalesce(c.old_value::text, '-') || '->' || c.new_value, ',' order by p.code) from platform_limit_change c join platform_plan p on p.id = c.plan_id where c.metric = 'SEATS' and c.approved_by = 'system:migration-pricing-apply'`) || "none";
  ok(`PA6: the seats followed the bands through PF-15's change rows (${changes})`, changes === "firm:20->10,team:5->4", changes);

  // --------------------------------------------------------------------------------------------- PA7: widths, axe
  for (const w of [1440, 375]) {
    await p.setViewportSize({ width: w, height: 900 }); await open(p);
    for (const per of ["Monthly", "Yearly"] as const) {
      await period(p, per);
      const wide = await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
      const v = await axe(p);
      ok(`PA7 ${w} px ${per}: no sideways scroll, axe no serious or critical`, !wide && v.length === 0, { wide, v });
    }
    await shot(p, `pa7-pricing-${w}`);
  }
  ok("PA7: no page error on the whole walk", errors.length === 0, errors);
} finally { restore(); await browser.close(); }
process.exit(summary() ? 1 : 0);
