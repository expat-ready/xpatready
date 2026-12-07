// qa I (R1.91, 3 Dec): what a firm's Owner and a non-Owner can do today about their plan, on screen and underneath, after
// R1.91 part 1 (#4658: Stripe set-up script and event relay; no screen). Clause 1 needs our own screens: plan change with
// proration first, yearly, card, cancel, invoices. Nothing priced is clicked (Stripe hand-off buttons are only looked at);
// the plan-change preview is read on the copy's fake BillingPort. US$0.
//   zsh studio/tools/isolated.sh qai_b 4472 start PLATFORM_IDENTITY=local && tsx studio/tests/qa/check_qa_r1_91_plan_walk.ts 4472 xr_studio_qai_b
import "reflect-metadata";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";
import { client, recorder } from "../runtime/api.ts";
import launchLib from "../../acceptance/lib/launch-options.cjs";
import { repoPath } from "../../engine/repo-paths.ts"; // clean-up stage 5: paths outside the studio through packages/repo-paths
const PORT = Number(process.argv[2] ?? 4472), DBNAME = process.argv[3] ?? "xr_studio_qai_b", BASE = `http://localhost:${PORT}`;
const SHOTS = repoPath("product", "qa", "reports", "2026-12-03-capability-R1.5-R1.36-R1.91"); mkdirSync(SHOTS, { recursive: true });
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => rawSql(q).split("\n")[0].trim();
const W = "R1.91 qa I";
async function local(email: string) {
  const b = await (await fetch(`${BASE}/api/platform/session/local`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ firmKey: "sample-firm", email, secondStep: true }) })).json() as { token?: string; detail?: string };
  if (!b.token) throw new Error(`STOP local sign-in refused for ${email}: ${b.detail}`); return b.token;
}
const api = async (token: string, method: string, path: string, body?: unknown) => {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { authorization: `Bearer ${token}`, ...(body !== undefined ? { "content-type": "application/json" } : {}) }, body: body !== undefined ? JSON.stringify(body) : undefined });
  return { status: r.status, body: await r.json().catch(() => null) as Record<string, unknown> | null };
};
const owner = sql(`select s.email from platform_staff s join platform_role_grant g on g.staff_id = s.id join platform_firm f on f.id = s.firm_id where f.key = 'sample-firm' and g.role = 'OWNER' and g.ended_at is null and s.status = 'ACTIVE' limit 1`);
const officer = sql(`select s.email from platform_staff s join platform_role_grant g on g.staff_id = s.id join platform_firm f on f.id = s.firm_id where f.key = 'sample-firm' and g.role = 'CASE_OFFICER' and g.ended_at is null and s.status = 'ACTIVE' and not exists (select 1 from platform_role_grant h where h.staff_id = s.id and h.role in ('OWNER','ADMIN') and h.ended_at is null) limit 1`);
const current = sql(`select p.code || '|' || coalesce(s.billing_period::text, '') from platform_subscription s join platform_plan p on p.id = s.plan_id join platform_firm f on f.id = s.firm_id where f.key = 'sample-firm' and s.status <> 'ENDED' limit 1`);
const other = sql(`select code from platform_plan where code <> '${current.split("|")[0]}' and active order by seats_limit desc nulls first limit 1`);
console.log({ owner, officer, current, other });
async function standIn(p: import("playwright").Page, email: string) {
  await p.goto(`${BASE}/account`); await p.getByLabel("Firm key").fill("sample-firm"); await p.getByLabel("Work email").fill(email);
  await p.getByRole("button", { name: "Sign in", exact: true }).click(); await p.locator("[data-account]", { hasText: email }).waitFor({ timeout: 20_000 });
}
const browser = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
try {
  // ---- on screen as the Owner
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const p = await ctx.newPage(); await standIn(p, owner); await p.goto(`${BASE}/settings/billing`); await p.waitForLoadState("networkidle");
  await p.screenshot({ path: join(SHOTS, "r1.91-owner-billing-1440.png"), fullPage: true });
  const text = await p.locator("body").innerText();
  ok(`${W} W1: the Owner's Plan and billing page shows the plan`, /plan/i.test(text), text.slice(0, 300));
  const buttons = await p.getByRole("button").allInnerTexts(), links = await p.getByRole("link").allInnerTexts();
  console.log("Owner buttons:", buttons, "links:", links.filter((l) => /plan|bill|card|cancel|invoice|year/i.test(l)));
  ok(`${W} W1 gap: our own Change plan screen (proration shown first, monthly/yearly) is offered to the Owner`, /change plan/i.test([...buttons, ...links].join(" ")));
  // P-916 (5 Dec): card, invoices and cancel go through Stripe's hosted portal from Plan and billing; our own screens are R1.91-later.
  ok(`${W} W1: card, invoices and cancel are offered through "Manage plan and billing" (Stripe's hosted portal, P-916)`, /manage plan and billing/i.test([...buttons, ...links].join(" ")));
  // ---- on screen as a non-Owner
  const c2 = await browser.newContext({ viewport: { width: 1024, height: 900 } });
  const q = await c2.newPage(); await standIn(q, officer); await q.goto(`${BASE}/settings/billing`); await q.waitForLoadState("networkidle");
  await q.screenshot({ path: join(SHOTS, "r1.91-officer-billing-1024.png"), fullPage: true });
  const qt = await q.locator("body").innerText();
  ok(`${W} W2 fail: a Case Officer opening Plan and billing by URL is refused in words, sees no plan button`,
    /are for the firm.s Owner and Admin|not available|not allowed/i.test(qt) && !(await q.getByRole("button", { name: /manage plan|card/i }).count()), qt.slice(qt.indexOf('›'), qt.indexOf('›') + 400));
  // ---- underneath: the plan-change routes (PF-16 part 1a); signed in here, after the screens (one session at a time)
  const ot = await local(owner), ct = await local(officer);
  // the Sample firm has no billing account (no trial started through sign-up): its preview is 409 NO_BILLING_ACCOUNT;
  // the preview with proration on a trial firm is PF-16's own suite (check_pf16_billing_rules) and j_90 W5.
  const pv = await api(ot, "POST", "/platform/billing/change-plan/preview", { plan: other, period: "year" });
  console.log("Owner preview:", pv.status, JSON.stringify(pv.body).slice(0, 600));
  // 503 in words is right on a keyless copy since R1.91-2 (#4781, NO_KEY): the preview needs the billing provider.
  ok(`${W} U1: the Owner's preview is answered (200 with amounts, or 409 in words for a firm with no billing account)`, (pv.status === 200 && /cents|amount|due/i.test(JSON.stringify(pv.body))) || (pv.status === 409 && typeof pv.body?.detail === "string") || (pv.status === 503 && /billing provider/i.test(String(pv.body?.detail))), pv.status);
  const pc = await api(ct, "POST", "/platform/billing/change-plan/preview", { plan: other, period: "year" });
  ok(`${W} U2 fail: a Case Officer's preview is refused 403 in words`, pc.status === 403 && typeof pc.body?.detail === "string", { s: pc.status, d: pc.body?.detail });
  const chg = await api(ct, "POST", "/platform/billing/change-plan", { plan: other, period: "year", prorationDate: new Date().toISOString(), kind: "now", amountDueNowCents: 0 });
  ok(`${W} U2 fail: a Case Officer's change is refused 403`, chg.status === 403, chg.status);
  const bad = await api(ot, "POST", "/platform/billing/change-plan/preview", { plan: "", period: "week" });
  ok(`${W} U3 fail: an empty plan and a "week" period are a 422 naming the fields`, bad.status === 422 && /plan/.test(JSON.stringify(bad.body)) && /period/.test(JSON.stringify(bad.body)), JSON.stringify(bad.body).slice(0, 300));
  const unknown = await api(ot, "POST", "/platform/billing/change-plan/preview", { plan: "no-such-plan", period: "month" });
  ok(`${W} U3 fail: an unknown plan is refused in words`, ((unknown.status >= 400 && unknown.status < 500) || (unknown.status === 503 && /billing provider/i.test(String(unknown.body?.detail)))) && typeof unknown.body?.detail === "string", { s: unknown.status, d: unknown.body?.detail });
  const inv = await api(ot, "GET", "/platform/billing/invoices"), invC = await api(ct, "GET", "/platform/billing/invoices");
  ok(`${W} U4: the Owner reads invoices; a Case Officer is refused`, inv.status === 200 && invC.status === 403, { o: inv.status, c: invC.status });
} finally { await browser.close(); }
process.exitCode = summary() ? 1 : 0;
