// UI-8b (UI-SHELL-POLISH concept §11.1 "Dialog pattern": "Applies to every panel and dialog: Add a lead, Change plan,
// Business address, Invite"; P-1078 look-OK, P-1086 mockups design/mockups/dialog-{1440,390}.png; gap G21; BIC-13): the
// other right panels take Open a case's pattern (UI-8). For each of the four panels, at 1440 and at 390 px:
//   Q1 the team's right panel: right edge is the window's, 560 px at 1440, the full width at 390.
//   Q2 sections as bordered groups (fieldset, legend, one line of purpose on the first group).
//   Q3 "(optional)" in words, in the muted tone (not part of the bold label); none on Change plan, which has no optional field.
//   Q4 pinned footer: Cancel (not Close) left of the one filled button.
//   Q5 a refusal shows "There is a problem" above the groups and focus moves to it; a line about a field carries the
//      field's own words and moves focus to that field; no two lines read the same (review I1: "This is required." three
//      times named no field). Refusals used: Add a lead saved empty (the panel's own checks), Business address with the
//      street number and the city left empty and postal code "12345" (the server's 422), Invite people with an email
//      already on the staff and the same email again on row 2 (review I2: the row's summary line and its field must say
//      the same), Change plan with a declined card (402 PAYMENT_FAILED from a stubbed route: no Stripe here).
//   Q6 no sideways scroll in the page at 390; axe WCAG 2.2 A/AA: no serious or critical violation in the panel, with the
//      summary shown, at both widths.
// Fails on origin/main (no groups, no summary, Close in the footer). Mutation (PR): drop the summary's focus move in
// components/ui/form-panel.tsx → every Q5 focus check fails.
// No model call, no Stripe (US$0). Shots go to SHOTS_DIR (default: the OS temp folder) as ui8b-<panel>-<state>-<width>.png.
//   zsh studio/tools/isolated.sh screens_ui8b 4451 start PLATFORM_IDENTITY=local && tsx studio/tests/check_ui8b_panels_browser.ts 4451 xr_studio_screens_ui8b
// (the form run-suites.sh reads; it starts and stops the copy itself. By hand, stop it after: isolated.sh screens_ui8b 4451 stop)
import "reflect-metadata";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium, type Browser, type Page, type Route } from "playwright";
import { seedSampleFirms } from "../api/src/platform/seed-sample-firms.ts";
import { client, recorder } from "./runtime/api.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";

const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");
const PORT = Number(process.argv[2] ?? 4451), DBNAME = process.argv[3] ?? "xr_studio_screens_ui8b";
const BASE = `http://localhost:${PORT}`;
const SHOTS = process.env.SHOTS_DIR ?? join(tmpdir(), "ui8b-shots"); mkdirSync(SHOTS, { recursive: true });
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => rawSql(q).split("\n")[0].trim();
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });
await seedSampleFirms(db);
const A = sql(`select id from platform_firm where key = 'sample-firm'`);
// The Owner (Change plan is the Owner's alone), who also invites, keeps the address and adds leads.
const OWNER = sql(`select s.email from platform_staff s join platform_role_grant g on g.staff_id = s.id and g.role = 'OWNER' and g.ended_at is null where s.firm_id = '${A}' and s.status = 'ACTIVE' order by s.created_at limit 1`);
const STAFF = sql(`select email from platform_staff where firm_id = '${A}' and status = 'ACTIVE' and email <> '${OWNER}' order by created_at limit 1`);

async function signIn(email: string) {
  const r = await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: "sample-firm", email, secondStep: true }) });
  const b = await r.json() as { token?: string; detail?: string };
  if (!b.token) { console.log(`STOP  local sign-in refused for the Owner (start the copy with PLATFORM_IDENTITY=local): ${b.detail}`); process.exit(2); }
  const pend = await (await fetch(`${BASE}/api/platform/me/terms`, { headers: { authorization: `Bearer ${b.token}` } })).json() as { pending?: { id: string }[] };
  if (pend.pending?.length) await fetch(`${BASE}/api/platform/me/terms/accept`, { method: "POST", headers: { authorization: `Bearer ${b.token}`, "content-type": "application/json" }, body: JSON.stringify({ versionIds: pend.pending.map((p) => p.id) }) });
  return b.token;
}
const token = await signIn(OWNER);
ok("setup: the Owner signs in (local stand-in) and another active staff member exists", !!token && !!STAFF, { OWNER: !!OWNER, STAFF: !!STAFF });
const plans = (await (await fetch(`${BASE}/api/public/plans`)).json()) as { plans: { code: string; name: string }[] };

// Change plan has no billing provider on a copy: the billing read says it is ready, the preview is Sample, and the
// change itself is declined, so the refusal path is the one shown.
async function billingRead(route: Route) {
  const r = await route.fetch(), b = await r.json();
  await route.fulfill({ response: r, json: { ...b, status: b.status === "ENDED" || b.status === "PAYMENT_HOLD" || b.status === "OVERDUE" ? "ACTIVE" : b.status, firmStatus: "ACTIVE", cardOnFile: true, cancelAtPeriodEnd: false, billingAvailable: true, planChangeReady: true } });
}
async function changePlan(route: Route) {
  const req = route.request(), path = new URL(req.url()).pathname;
  if (req.method() === "GET") return route.fulfill({ json: { period: "month", cancelAtPeriodEnd: false, booked: null } });
  const body = req.postDataJSON() as { plan: string; period: "month" | "year" };
  if (path.endsWith("/preview")) return route.fulfill({ json: { kind: "now", plan: { code: body.plan, name: plans.plans.find((p) => p.code === body.plan)?.name ?? body.plan }, period: body.period,
    prorationDate: new Date().toISOString(), effectiveAt: null, renewsAt: null, amountDueNowCents: 1000, nextPriceCents: 5000, currency: "CAD", refund: false, taxNote: "Sales tax is added on the invoice (Sample).", conflicts: [] } });
  return route.fulfill({ status: 402, contentType: "application/problem+json", body: JSON.stringify({ status: 402, code: "PAYMENT_FAILED", title: "Card declined", detail: "Your card was declined. Nothing was changed." }) });
}

const browser: Browser = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
async function newPage(width: number): Promise<{ p: Page; errs: string[] }> {
  const ctx = await browser.newContext({ viewport: { width, height: width < 600 ? 844 : 900 }, colorScheme: "light", reducedMotion: "reduce" }), p = await ctx.newPage();
  await ctx.addInitScript((t) => { if (!sessionStorage.getItem("xr-staff-session")) sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: t, expiresAt: Date.now() + 3_600_000 })); }, token);
  await ctx.route(/^https:\/\/[^/]*stripe\.com\//, (rt) => rt.abort());
  await p.route("**/api/platform/billing", billingRead);
  await p.route("**/api/platform/billing/change-plan**", changePlan);
  const errs: string[] = [];
  p.on("pageerror", (e) => errs.push(String(e)));
  return { p, errs };
}

type Kind = { key: string; title: string; url: string; open: (p: Page) => Promise<void>; optional?: string; refuse: (p: Page) => Promise<void>; linked: boolean; primary: RegExp };
const panel = (p: Page) => p.getByRole("dialog").last();
const KINDS: Kind[] = [
  { key: "add-lead", title: "Add a lead", url: "/front-office/leads", open: async (p) => { await p.locator("[data-add-lead-open]").click(); },
    optional: "Last name", linked: true, primary: /^Save lead$/,
    refuse: async (p) => { await panel(p).getByRole("button", { name: "Save lead" }).click(); } },
  { key: "address", title: "Business address", url: "/settings/billing", open: async (p) => { await p.locator("[data-address-edit]").click(); },
    optional: "Unit", linked: true, primary: /^Save address$/,
    refuse: async (p) => {
      const d = panel(p), fill = (k: string, v: string) => d.locator(`[data-address-field=${k}]`).fill(v);
      await fill("street_number", ""); await fill("street_name", "Sample Street"); await fill("city", "");
      await d.locator("[data-address-field=province_state]").selectOption("ON"); await fill("postal_code", "12345");
      await d.locator("[data-address-save]").click();
    } },
  { key: "plan-change", title: "Change plan", url: "/settings/billing", open: async (p) => { await p.locator("[data-change-plan]").click(); await panel(p).locator("[data-plan]").first().waitFor({ timeout: 20_000 }); },
    linked: false, primary: /./,
    refuse: async (p) => {
      const d = panel(p);
      await d.locator("[data-plan]:not([disabled])").first().click();
      await d.locator("[data-what-line]").first().waitFor({ timeout: 20_000 });
      await d.locator("[data-change-confirm]").click();
    } },
  { key: "invite", title: "Invite people", url: "/platform/team", open: async (p) => { await p.locator("[data-invite-open]").click(); },
    optional: "Name, person 1", linked: true, primary: /^Send invitation$/,
    refuse: async (p) => {
      const d = panel(p);
      await d.getByLabel("Email, person 1").fill(STAFF); await d.locator("[data-add-row]").click();
      await d.getByLabel("Email, person 2").fill(STAFF); await d.locator("[data-send-invites]").click();
    } },
];

const axe = async (p: Page, name: string) => {
  const v = (await new AxeBuilder({ page: p }).include("[role=dialog]").withTags(TAGS).analyze()).violations.filter((x) => x.impact === "serious" || x.impact === "critical");
  ok(`${name}: axe finds no serious or critical WCAG 2.2 A/AA violation in the panel`, v.length === 0, v.map((x) => `${x.id}: ${x.nodes.map((n) => n.target.join(" ")).join(", ")}`).join(" | ") || undefined);
};

try {
  for (const k of KINDS) for (const w of [1440, 390]) {
    const name = `UI-8b ${k.title} (${w})`;
    const { p, errs } = await newPage(w);
    await p.goto(`${BASE}${k.url}`);
    await p.waitForLoadState("networkidle").catch(() => undefined);
    await k.open(p);
    const d = panel(p);
    await d.getByRole("heading", { name: k.title }).waitFor({ timeout: 20_000 });
    await p.waitForTimeout(300);

    const r = await d.evaluate((el) => { const b = el.getBoundingClientRect(); return { left: b.left, right: b.right, width: b.width, vw: document.documentElement.clientWidth }; });
    ok(`${name} Q1: a right panel, ${w > 600 ? "560 px wide" : "the full width"}, against the window's right edge`,
      Math.abs(r.right - r.vw) <= 1 && (w > 600 ? Math.abs(r.width - 560) <= 1 : r.left <= 0.5), r);

    const groups = await d.locator("fieldset[data-panel-group]").evaluateAll((fs) => fs.map((f) => ({ legend: f.querySelector(":scope > legend")?.textContent?.trim() ?? "",
      purpose: f.querySelector(":scope > [data-panel-group-purpose]")?.textContent?.trim() ?? "", border: getComputedStyle(f).borderTopWidth })));
    ok(`${name} Q2: the fields sit in bordered groups, each with a legend; the first says its purpose in one line`,
      groups.length >= (k.key === "invite" ? 1 : 2) && groups.every((g) => g.legend.length > 0 && g.border !== "0px") && groups[0].purpose.length > 8, groups);

    if (k.optional) {
      const label = d.getByLabel(`${k.optional} (optional)`, { exact: true });
      const muted = await label.evaluate((el) => { const l = document.querySelector(`label[for="${el.id}"]`); const s = [...(l?.querySelectorAll("span") ?? [])].find((x) => x.textContent === "(optional)"); return !!s && getComputedStyle(s).fontWeight !== getComputedStyle(l!).fontWeight; }).catch(() => false);
      ok(`${name} Q3: "(optional)" is said in words, in the muted tone, on "${k.optional}"`, muted);
    }

    const foot = await d.evaluate((el) => {
      const bs = [...el.querySelectorAll<HTMLElement>("button")].filter((b) => b.getBoundingClientRect().width > 0);
      const cancel = bs.find((b) => b.textContent?.trim() === "Cancel"), filled = bs.filter((b) => b.className.includes("text-primary-foreground") && !b.closest("[role=radiogroup]"));
      return { cancelRight: cancel?.getBoundingClientRect().right ?? -1, filledLeft: filled[0]?.getBoundingClientRect().left ?? -1, filled: filled.map((b) => b.textContent?.trim()), close: bs.filter((b) => b.textContent?.trim() === "Close").length };
    });
    ok(`${name} Q4: the footer has Cancel (no "Close" button) left of the one filled button`,
      foot.cancelRight > 0 && foot.cancelRight < foot.filledLeft && foot.filled.length === 1 && k.primary.test(foot.filled[0] ?? "") && foot.close === 0, foot);
    await p.screenshot({ path: join(SHOTS, `ui8b-${k.key}-open-${w}.png`) });

    await k.refuse(p);
    const sum = d.locator("[data-error-summary]");
    const shown = await sum.waitFor({ timeout: 20_000 }).then(() => true, () => false);
    await p.waitForTimeout(250);
    const where = shown ? await p.evaluate(() => {
      const s = document.querySelector("[data-error-summary]")!, top = s.getBoundingClientRect().top;
      return { focused: document.activeElement === s, title: s.querySelector("h3")?.textContent?.trim(), above: [...document.querySelectorAll("[role=dialog] fieldset[data-panel-group]")].every((f) => f.getBoundingClientRect().top > top) };
    }) : null;
    ok(`${name} Q5: the refusal shows "There is a problem" above the groups, and focus moves to it`, !!where && where.focused && where.title === "There is a problem" && where.above, where);
    if (k.linked) {
      // Every line: the words under its field (an invite line starts "Person N: "), no two lines the same.
      const lines = await sum.locator("[data-error-summary-link]").evaluateAll((as) => as.map((a) => { const target = a.getAttribute("href")?.slice(1) ?? "";
        return { words: a.textContent?.trim() ?? "", target, note: document.getElementById(`${target}-note`)?.textContent?.trim() ?? "" }; }));
      const same = lines.length >= (k.key === "add-lead" ? 3 : 2) && lines.every((l) => l.note.length > 0 && l.words.endsWith(l.note)) && new Set(lines.map((l) => l.words)).size === lines.length;
      ok(`${name} Q5 (BIC-13): each summary line carries the words under its field, and no two lines read the same`, same, lines);
      const link = sum.locator("[data-error-summary-link]").first(), target = lines[0]?.target ?? "";
      await link.click().catch(() => undefined);
      const focused = await p.evaluate((id) => document.activeElement?.id === id, target);
      ok(`${name} Q5: following a summary line focuses its field`, !!target && focused, { target, focused });
    } else ok(`${name} Q5: the refusal says nothing was changed`, /Nothing was changed/.test(await sum.innerText().catch(() => "")));
    await p.screenshot({ path: join(SHOTS, `ui8b-${k.key}-problem-${w}.png`) });
    if (w < 600) ok(`${name} Q6: no sideways page scroll`, await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
    await axe(p, `${name} Q6 with the summary`);
    ok(`${name}: no page error`, errs.length === 0, errs);
    await p.context().close();
  }
} finally { await browser.close(); await db.$disconnect(); }

const failed = summary();
console.log(`${failed ? "FAIL" : "PASS"}  UI-8b panels: ${failed} failed`);
process.exit(failed ? 1 : 0);
