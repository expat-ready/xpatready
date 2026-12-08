// IR-15 (Lead 44, design/second-track-IR-rows-2026-12-07.md; second track): the app asks its own confirm dialog
// (web/src/components/ui/confirm-dialog.tsx) where it called the browser's window.confirm. Walked in a browser on an
// isolated copy (its own database and port, never :4400), one area at a time, with the database read underneath:
//   S  scan: `window.confirm(` is left only in the three files skipped for a follow-up (workspace.tsx: open PR #5631;
//      template-page.tsx: its check is on the 13's touch list; address-panel.tsx: billing, on the 13's touch list); fail:
//      any other file still calls it;
//   P  platform, "?" Ask for help: Escape with a typed message asks "Discard your message?" in an alertdialog whose focus
//      starts on "Keep editing" (axe clean); Enter keeps the panel and the text; Escape on the question also keeps them; the
//      corner X then Discard closes it and sends nothing; the browser's own confirm is never called;
//   F  front office, Add a lead: Escape asks "Discard this lead?" with its second line; Keep editing keeps the name; Discard
//      closes and saves no lead; focus goes back to Add a lead;
//   M  client money, Record payment: the footer's Close asks "Discard this payment?"; Keep editing keeps the amount; Discard
//      closes and records no payment;
//   C  client money, Use a credit note (Lead 53 on #5775: one test per client-money panel): Escape with a typed amount asks
//      "Discard this credit note?"; Keep editing keeps the amount and issues nothing; Discard closes and issues no credit note;
//   D  client money, Record trust deposit: the footer's Close asks "Discard this deposit?"; Keep editing keeps the amount and
//      records nothing; Discard closes and records no deposit.
// Sample firm only. US$0, no model call; live AI off. From prototype/:
//   zsh studio/tools/isolated.sh screens_ir15 4781 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_ir15_confirm_dialog_browser.ts 4781 xr_studio_screens_ir15
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { join } from "node:path";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { chromium, type Browser, type Page } from "playwright";
import { seedSampleFirmsFrontOffice } from "../api/src/front-office/firm-seed.ts";
import { client, recorder } from "./runtime/api.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
import { answerConfirm, confirmQuestion, confirmWords } from "./lib/confirm-dialog.ts";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const [PORT, DBNAME] = [Number(process.argv[2] ?? 4781), process.argv[3] ?? "xr_studio_screens_ir15"];
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`, STUDIO = join(import.meta.dirname, "..");
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => (rawSql(q) ?? "").split("\n")[0].trim();
type Ans = { status: number; body: any; text: string };   // eslint-disable-line @typescript-eslint/no-explicit-any -- API answers are read loosely, as in the other checks
const api = async (t: string | null, method: string, path: string, body?: unknown): Promise<Ans> => {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { "content-type": "application/json", ...(t ? { authorization: `Bearer ${t}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await r.text(); let j: unknown = null; try { j = JSON.parse(text); } catch { /* not JSON */ }
  return { status: r.status, body: j, text };
};
const signIn = async (firmKey: string, actorId: string): Promise<string> => {
  const r = await api(null, "POST", "/platform/session/local", { firmKey, actorId, secondStep: true });
  if (r.body?.token) return r.body.token as string;
  console.error(`STOP  local sign-in refused for ${actorId} (start the copy with PLATFORM_IDENTITY=local): ${r.text.slice(0, 300)}`); process.exit(2);
};
const M = "/front-office/money";

// ------------------------------------------------------------------------------------------------ S the scan (no server)
const left = (() => {
  try { return execFileSync("git", ["grep", "-l", "window\\.confirm(", "--", "web/src"], { cwd: STUDIO, encoding: "utf8" }).trim().split("\n").filter(Boolean).sort(); }
  catch { return []; }   // git grep exits 1 when nothing matches
})();
const SKIPPED = ["web/src/components/workspace.tsx", "web/src/modules/platform/saas/address-panel.tsx", "web/src/modules/system/template-page.tsx"];
ok("IR-15 S: window.confirm( is left only in the three skipped files (workspace.tsx: #5631; template-page.tsx: the 13's check; address-panel.tsx: billing, on the 13's touch list)", JSON.stringify(left) === JSON.stringify(SKIPPED), left);

// ------------------------------------------------------------------------------------------------ setup (Sample)
await api(null, "GET", "/platform/me");   // the app seeds the Sample firms at start; this only waits for it
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });
await seedSampleFirmsFrontOffice(db); await db.$disconnect();
const A = sql(`select id from platform_firm where key = 'sample-firm'`), run = Date.now().toString(36).slice(-5);
if (sql(`select count(*) from money_payment_settings where firm_id = '${A}'`) === "0") sql(`insert into money_payment_settings (firm_id, updated_by, updated_at) values ('${A}', 'seed:IR-15', now())`);
// D needs the firm's trust answer Yes with trust details (Sample), as check_fo7s3a_p3 sets them
sql(`set session_replication_role = replica; update money_payment_settings set trust_answer = 'YES', trust_answered_by = 'seed:IR-15', trust_answered_at = now(), trust_details = coalesce(trust_details, 'Trust account (Sample): transit 00011, institution 001, account 1234567') where firm_id = '${A}'`);
const TOWNER = await signIn("sample-firm", "user-R");
const OWN = sql(`select id from platform_staff where actor_id = 'user-R' and firm_id = '${A}'`);
const PB = sql(`insert into fo_person (id, firm_id, given_names, family_name, email, created_by, updated_at) values (gen_random_uuid(), '${A}', 'Client IR15', 'Sample', 'ir15.${run}@example.org', 'seed:IR-15', now()) returning id`);
sql(`set session_replication_role = replica; insert into fo_prospect (id, firm_id, number, lead_id, type, stage_id, subject_person_id, subject_company_id, primary_contact_person_id, owner_staff_id, created_by, updated_at)
    values (gen_random_uuid(), '${A}', 'P-${String(10000 + (Date.now() % 89999))}', gen_random_uuid(), 'INDIVIDUAL', gen_random_uuid(), '${PB}', null, '${PB}', '${OWN}', 'seed:IR-15', now())`);
const inv = await api(TOWNER, "POST", `${M}/invoices`, { personId: PB, currency: "CAD" });
const INV = inv.body?.id as string;
await api(TOWNER, "POST", `${M}/invoices/${INV}/lines`, { kind: "FEE", description: `Work permit ${run} (Sample)`, unitMinor: 100000, ratePpm: 0 });
const issued = await api(TOWNER, "POST", `${M}/invoices/${INV}/issue`);
const tickets = () => Number(sql(`select count(*) from platform_support_ticket where raised_by = '${OWN}'`));
const leads = (given: string) => sql(`select count(*) from fo_lead l join fo_person p on p.id = l.person_id where p.given_names = '${given}'`);
const pays = () => sql(`select count(*) from money_payment where invoice_id = '${INV}'`);
const credits = () => sql(`select count(*) from money_credit_note where invoice_id = '${INV}'`);
const deposits = () => sql(`select count(*) from money_payment where firm_id = '${A}' and received_into = 'TRUST' and reference = 'IR15-${run}'`);
ok("IR-15 setup: the Sample firm's Owner signed in; one issued invoice (Sample) for a client the Owner sees", !!A && !!OWN && !!PB && !!INV && issued.status < 300, { inv: inv.status, issued: issued.status });

const browser: Browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
const errs: string[] = [];
const tab = async (token: string) => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, colorScheme: "light", reducedMotion: "reduce" });
  await ctx.addInitScript((t) => {
    sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: t, expiresAt: Date.now() + 3_600_000 }));
    // The browser's own confirm must never be called: count it (and answer no, as a closed box would).
    const w = window as unknown as { __nativeConfirms: number }; w.__nativeConfirms = 0;
    window.confirm = () => { w.__nativeConfirms++; return false; };
  }, token);
  const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => { errs.push(`native dialog: ${d.message()}`); void d.dismiss(); });
  return p;
};
const native = (p: Page) => p.evaluate(() => (window as unknown as { __nativeConfirms: number }).__nativeConfirms);
const box = (p: Page) => p.locator("[data-confirm-dialog]");
const panel = (p: Page) => p.locator('[role="dialog"]');
const focusIs = (p: Page, sel: string) => p.locator(sel).first().evaluate((el) => el === document.activeElement).catch(() => false);
const focusInside = (p: Page, sel: string) => p.locator(sel).first().evaluate((el) => el.contains(document.activeElement)).catch(() => false);
const axe = async (p: Page, scope: string) => (await new AxeBuilder({ page: p }).include(scope).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0]?.target}`);

let failed = 0;
try {
  // ---------------------------------------------------------------------------------------------- P platform: Ask for help
  const p = await tab(TOWNER);
  await p.goto(`${BASE}/home`); await p.locator("[data-help-button]").first().waitFor({ timeout: 60_000 });
  await p.locator("[data-help-button]").first().click(); await panel(p).waitFor();
  const before = tickets();
  await p.locator("[data-raise-body]").fill(`half a thought ${run}`);
  await p.keyboard.press("Escape");
  const q1 = await confirmQuestion(p);
  const role = await box(p).getAttribute("role").catch(() => null);
  const startsOnKeep = await focusIs(p, "[data-confirm-no]");
  const words = await box(p).innerText().catch(() => "");
  const v = await axe(p, "[data-confirm-dialog]");
  ok("IR-15 P pass: Escape with a typed message asks \"Discard your message?\" in the app's alertdialog; focus starts on Keep editing; buttons say Keep editing and Discard; axe clean",
    q1 === "Discard your message?" && role === "alertdialog" && startsOnKeep && /Keep editing/.test(words) && /Discard/.test(words) && v.length === 0, { q1, role, startsOnKeep, words, v });
  await p.keyboard.press("Enter");   // on Keep editing
  await box(p).waitFor({ state: "detached", timeout: 5_000 }).catch(() => undefined);
  await p.waitForTimeout(300);
  ok("IR-15 P fail: Enter on the question (focus on Keep editing) keeps the panel and the text; focus is back in the panel",
    (await box(p).count()) === 0 && (await panel(p).count()) === 1 && (await p.locator("[data-raise-body]").inputValue()) === `half a thought ${run}` && await focusInside(p, '[role="dialog"]'));
  // Escape on the question is no, five times over: the same key press must not also reach the panel below and ask again
  // (a race found while building: Radix may count the panel as the top layer).
  let left = 0;
  for (let i = 0; i < 5; i++) {
    await p.keyboard.press("Escape"); await confirmQuestion(p);
    await p.keyboard.press("Escape");
    await box(p).waitFor({ state: "detached", timeout: 5_000 }).catch(() => undefined); await p.waitForTimeout(300);
    left += await box(p).count();
    if (await box(p).count()) await answerConfirm(p, false);
  }
  ok("IR-15 P fail: Escape on the question is no (5 of 5): no question is left or asked again; the panel and the text stay",
    left === 0 && (await panel(p).count()) === 1 && (await p.locator("[data-raise-body]").inputValue()) === `half a thought ${run}` && await focusInside(p, '[role="dialog"]'), { left });
  await panel(p).getByRole("button", { name: "Close" }).first().click();   // the corner X
  const q2 = await answerConfirm(p, true);
  await panel(p).waitFor({ state: "detached", timeout: 5_000 }).catch(() => undefined);
  ok("IR-15 P pass: the corner X asks too, and Discard closes the panel and sends nothing; the browser's own confirm was never called",
    q2 === "Discard your message?" && (await panel(p).count()) === 0 && tickets() === before && (await native(p)) === 0, { q2, tickets: tickets(), before });

  // ---------------------------------------------------------------------------------------------- F front office: Add a lead
  const f = await tab(TOWNER);
  await f.goto(`${BASE}/front-office/leads`); await f.locator("[data-add-lead-open]").waitFor({ timeout: 60_000 });
  await f.locator("[data-add-lead-open]").click(); await f.getByLabel("First name", { exact: true }).waitFor({ timeout: 20_000 });
  const given = `Ir15${run}`;
  await f.getByLabel("First name", { exact: true }).fill(given);
  await f.keyboard.press("Escape");
  const fw = await confirmWords(f);
  await answerConfirm(f, false); await f.waitForTimeout(300);
  ok("IR-15 F fail: Escape on a typed lead asks \"Discard this lead?\" with \"What you typed is not saved.\"; Keep editing keeps the name",
    /^Discard this lead\? What you typed is not saved\./.test(fw) && (await f.locator("[data-add-lead]").count()) === 1 && (await f.getByLabel("First name", { exact: true }).inputValue()) === given, fw);
  await f.keyboard.press("Escape"); await answerConfirm(f, true);
  await f.locator("[data-add-lead]").waitFor({ state: "detached", timeout: 5_000 }).catch(() => undefined);
  await f.waitForFunction(() => document.activeElement?.hasAttribute("data-add-lead-open"), null, { timeout: 5_000 }).catch(() => undefined);
  ok("IR-15 F pass: Discard closes the panel, saves no lead, and focus is back on Add a lead",
    (await f.locator("[data-add-lead]").count()) === 0 && leads(given) === "0" && await focusIs(f, "[data-add-lead-open]") && (await native(f)) === 0);

  // ---------------------------------------------------------------------------------------------- M client money: Record payment
  const m = await tab(TOWNER);
  await m.goto(`${BASE}/money/invoices/${INV}`); await m.getByRole("button", { name: "Record payment…" }).waitFor({ timeout: 60_000 });
  await m.getByRole("button", { name: "Record payment…" }).click(); await m.locator("[data-pay-method]").waitFor();
  await m.locator("[data-pay-method]").selectOption("CASH"); await m.locator("[data-pay-amount]").fill("5.00");
  await panel(m).getByRole("button", { name: "Close", exact: true }).last().click();   // the footer's Close
  const mq = await answerConfirm(m, false); await m.waitForTimeout(300);
  ok("IR-15 M fail: the footer's Close with a typed amount asks \"Discard this payment?\"; Keep editing keeps the amount",
    mq === "Discard this payment?" && (await panel(m).count()) === 1 && (await m.locator("[data-pay-amount]").inputValue()) === "5.00", mq);
  await panel(m).getByRole("button", { name: "Close", exact: true }).last().click(); await answerConfirm(m, true);
  await panel(m).waitFor({ state: "detached", timeout: 5_000 }).catch(() => undefined);
  ok("IR-15 M pass: Discard closes the panel and records no payment", (await panel(m).count()) === 0 && pays() === "0" && (await native(m)) === 0);

  // ---------------------------------------------------------------------------------------------- C client money: credit note
  await m.goto(`${BASE}/money/invoices/${INV}`); await m.locator('[data-action="CREDIT_NOTE"]').waitFor({ timeout: 60_000 });
  await m.locator('[data-action="CREDIT_NOTE"]').click(); await m.locator("[data-credit-amount]").waitFor();
  await m.locator("[data-credit-amount]").fill("10.00");
  await m.keyboard.press("Escape");
  const cq = await answerConfirm(m, false); await m.waitForTimeout(300);
  ok("IR-15 C fail: Escape with a typed amount asks \"Discard this credit note?\"; Keep editing keeps the amount and issues nothing",
    cq === "Discard this credit note?" && (await panel(m).count()) === 1 && (await m.locator("[data-credit-amount]").inputValue()) === "10.00" && credits() === "0", cq);
  await m.keyboard.press("Escape"); await answerConfirm(m, true);
  await panel(m).waitFor({ state: "detached", timeout: 5_000 }).catch(() => undefined);
  ok("IR-15 C pass: Discard closes the panel and issues no credit note", (await panel(m).count()) === 0 && credits() === "0" && (await native(m)) === 0);

  // ---------------------------------------------------------------------------------------------- D client money: trust deposit
  await m.goto(`${BASE}/money/parties/person/${PB}`); await m.locator("[data-record-deposit]").waitFor({ timeout: 60_000 });
  await m.locator("[data-record-deposit]").click(); await m.locator("[data-dep-method]").waitFor();
  await m.locator("[data-dep-amount]").fill("25.00"); await m.locator("[data-dep-reference]").fill(`IR15-${run}`);
  await panel(m).getByRole("button", { name: "Close", exact: true }).last().click();   // the footer's Close
  const dq = await answerConfirm(m, false); await m.waitForTimeout(300);
  ok("IR-15 D fail: the footer's Close with a typed amount asks \"Discard this deposit?\"; Keep editing keeps the amount and records nothing",
    dq === "Discard this deposit?" && (await panel(m).count()) === 1 && (await m.locator("[data-dep-amount]").inputValue()) === "25.00" && deposits() === "0", dq);
  await panel(m).getByRole("button", { name: "Close", exact: true }).last().click(); await answerConfirm(m, true);
  await panel(m).waitFor({ state: "detached", timeout: 5_000 }).catch(() => undefined);
  ok("IR-15 D pass: Discard closes the panel and records no deposit", (await panel(m).count()) === 0 && deposits() === "0" && (await native(m)) === 0);

  ok("IR-15: no page error and no native dialog on any page", errs.length === 0, errs);
} catch (e) {
  failed++; console.log(`FAIL  IR-15 stopped: ${(e as Error).message}`);
} finally {
  await browser.close();
}
process.exit(summary() + failed ? 1 : 0);
