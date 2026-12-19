// INVOICE-BUILDER (FO-7s1 part 2, R1.56, QA-1549; brief product/night/briefs/2026-12-19-20.md; concept
// screens/fo-7s-money/concept-invoices.md (b)): staff make an invoice by clicks only, walked in a browser on an isolated copy
// (its own database and port, never :4400) against the real routes and the copy's fake card rail. Each line a pass and a fail:
//   B1 (who) the Owner sees one "New invoice"; a person without agent/invoice:create sees no button (and the API answers 403);
//   B2 (Bill to) typing a client's name finds the client (a won prospect's subject); a prospect that is not won is not found;
//   B3 (typed draft) pick the client, Start draft → the draft's page; a double click on Start draft makes one draft;
//   B4 (lines, the firm registered for tax) a taxable Fee line gets the server's tax (above 0), an unticked Fee none, and the
//       totals shown are the server's; a Government fee line shows no tax control, says why, and gets no tax;
//   B5 (from a signed retainer) its page offers "Make an invoice"; the panel shows its rows and the deposit row's words; Start
//       draft copies the fee row and not the "On signing" deposit; the deposit's words follow the trust state (trust off:
//       billed later as a typed line; trust shows: request it from trust, with a link); an unsigned retainer's page offers none;
//   B6 (to Paid) Issue invoice… → INV-…; Copy pay link; the client pays on the fake rail; the staff invoice reads Paid;
//   K  keyboard to New invoice and through the panel; axe-core 0 serious; 390 and 1440 px with no sideways scroll.
// Sample firm only; US$0, no Stripe key or call (the fake rail), live AI off. Screenshots (deviceScaleFactor 1) in
// product/screens/INVOICE-BUILDER/build/. Run from prototype/:
//   zsh studio/tools/isolated.sh invbuild 4771 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_invoice_builder_browser.ts 4771 xr_studio_invbuild
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { chromium, type Browser, type Page } from "playwright";
import { seedSampleFirmsFrontOffice } from "../api/src/front-office/firm-seed.ts";
import { moneyVisible } from "./lib/money-visible.ts";
import { client, recorder } from "./runtime/api.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const [PORT, DBNAME] = [Number(process.argv[2] ?? 4771), process.argv[3] ?? "xr_studio_invbuild"];
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`, STUDIO = join(import.meta.dirname, "..");
const SHOTS = join(STUDIO, "..", "..", "product", "screens", "INVOICE-BUILDER", "build"); mkdirSync(SHOTS, { recursive: true });
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => (rawSql(q) ?? "").split("\n")[0].trim();
type Ans = { status: number; body: any; text: string };   // eslint-disable-line @typescript-eslint/no-explicit-any -- API answers are read loosely, as in the other checks
const api = async (t: string | null, method: string, path: string, body?: unknown): Promise<Ans> => {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { "content-type": "application/json", ...(t ? { authorization: `Bearer ${t}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await r.text(); let j: unknown = null; try { j = JSON.parse(text); } catch { /* not JSON */ }
  return { status: r.status, body: j, text };
};
const signIn = async (actorId: string) => {
  const r = await api(null, "POST", "/platform/session/local", { firmKey: "sample-firm", actorId, secondStep: true });
  if (r.body?.token) return r.body.token as string;
  console.error(`STOP  local sign-in refused for ${actorId} (start the copy with PLATFORM_IDENTITY=local): ${r.text.slice(0, 300)}`); process.exit(2);
};
const M = "/front-office/money", CREATE = "agent/invoice:create";

// ------------------------------------------------------------------------------------------------ setup (Sample)
await api(null, "GET", "/platform/me");
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });
await seedSampleFirmsFrontOffice(db); await db.$disconnect();
const A = sql(`select id from platform_firm where key = 'sample-firm'`), run = Date.now().toString(36).slice(-5);
if (sql(`select count(*) from money_payment_settings where firm_id = '${A}'`) === "0") sql(`insert into money_payment_settings (firm_id, updated_by, updated_at) values ('${A}', 'seed:INVOICE-BUILDER', now())`);
sql(`update money_payment_settings set operating_details = 'Interac e-Transfer to billing@sample-firm.example (Sample)' where firm_id = '${A}'`);
// review I2: registered for tax, so a taxable line's rate is the province's (Sample HST), not 0; restored at the end
const TAX_BEFORE = sql(`select tax_registered::text || '|' || coalesce(tax_number, '') from money_payment_settings where firm_id = '${A}'`);
sql(`update money_payment_settings set tax_registered = true, tax_number = '123456789RT0001' where firm_id = '${A}'`);
const restoreTax = () => { const [reg, num] = TAX_BEFORE.split("|"); sql(`update money_payment_settings set tax_registered = ${reg === "true"}, tax_number = ${num ? `'${num}'` : "null"} where firm_id = '${A}'`); };
// the copy's fake rail pays only for an ACTIVE account (FO-7c2b part 2), as check_fo7s2_pay_browser.ts sets it
sql(`insert into money_payment_account (firm_id, stripe_account_id, status, charges_enabled, payouts_enabled, updated_at) values ('${A}', 'acct_1SampleInvBuild', 'ACTIVE', true, true, now()) on conflict (firm_id) do update set stripe_account_id = excluded.stripe_account_id, status = 'ACTIVE', charges_enabled = true, payouts_enabled = true, updated_at = now()`);
const TOWNER = await signIn("user-R");
// a person without agent/invoice:create: user-O with the Sales/Intake role for this check (restored at the end), as
// check_corp_hide_retail.ts does; the role's keys are read back, so the line fails if the role ever gains the key
const STAFF_O = sql(`select id from platform_staff where firm_id = '${A}' and actor_id = 'user-O'`);
const ROLE_O = sql(`select role::text from platform_role_grant where staff_id = '${STAFF_O}' and ended_at is null`);
sql(`update platform_role_grant set role = 'SALES_INTAKE' where staff_id = '${STAFF_O}' and ended_at is null`);
const restoreO = () => sql(`update platform_role_grant set role = '${ROLE_O}' where staff_id = '${STAFF_O}' and ended_at is null`);
const TNO = await signIn("user-O"), NO_ACTOR = "user-O as Sales/Intake";
const noKeys: string[] = (await api(TNO, "GET", "/platform/me")).body?.keys ?? [];
const NAME = `Builder${run}`;
const PB = moneyVisible(rawSql, A, "person", sql(`insert into fo_person (id, firm_id, given_names, family_name, email, created_by, updated_at) values (gen_random_uuid(), '${A}', 'Client B', '${NAME}', 'invbuild.${run}@example.org', 'seed:INVOICE-BUILDER', now()) returning id`));
// a prospect that is not won: its subject is no client (FO-7q part 3)
const PP = sql(`insert into fo_person (id, firm_id, given_names, family_name, email, created_by, updated_at) values (gen_random_uuid(), '${A}', 'Client P', 'Prospect${run}', 'invbuild.p.${run}@example.org', 'seed:INVOICE-BUILDER', now()) returning id`);
sql(`set session_replication_role = replica; insert into fo_prospect (id, firm_id, number, lead_id, type, stage_id, subject_person_id, primary_contact_person_id, created_by, updated_at) values (gen_random_uuid(), '${A}', 'P-8${Date.now()}', gen_random_uuid(), 'INDIVIDUAL', gen_random_uuid(), '${PP}', '${PP}', 'seed:INVOICE-BUILDER', now())`);
const staffR = sql(`select id from platform_staff where firm_id = '${A}' and actor_id = 'user-R'`);
// A retainer fixture (Sample), written as check_fo7w1_retainer_invoice.ts writes it (FO-5's checks prove its own path).
const retainer = (status: string, rows: { label: string; amount: number; when: string }[], signer = PB) => {
  const R = sql(`select gen_random_uuid()`), V = sql(`select gen_random_uuid()`), Tm = sql(`select gen_random_uuid()`);
  sql(`set session_replication_role = replica;
    insert into fo_retainer (id, firm_id, kind, prospect_id, signer_person_id, representative_staff_id, template_id, template_version, template_file_key, status, created_by, updated_at) values ('${R}', '${A}', 'RETAINER', gen_random_uuid(), '${signer}', '${staffR}', '${Tm}', 1, 'retainer-templates/${Tm}/v1.docx', '${status}', 'seed:INVOICE-BUILDER', now());
    insert into fo_retainer_version (id, firm_id, retainer_id, n, merge_values, file_key, original_sha256, created_by) values ('${V}', '${A}', '${R}', 1, '{"client.name": "Client B ${NAME}"}', 'retainers/${R}/v1.pdf', repeat('b', 64), 'seed:INVOICE-BUILDER');
    ${rows.map((r, i) => `insert into fo_retainer_fee_row (id, firm_id, version_id, position, label, amount_minor, currency, "when") values (gen_random_uuid(), '${A}', '${V}', ${i + 1}, '${r.label}', ${r.amount}, 'CAD', '${r.when}');`).join("\n")}`);
  return R;
};
const RS = retainer("SIGNED", [{ label: "Deposit (Sample)", amount: 50000, when: "ON_SIGNING" }, { label: `Professional fee ${run} (Sample)`, amount: 150000, when: "WHEN_SUBMITTED" }]);
const RU = retainer("SENT", [{ label: "Fee (Sample)", amount: 10000, when: "WHEN_DONE" }]);
const RP = retainer("SENT", [{ label: "Fee (Sample)", amount: 10000, when: "WHEN_DONE" }], PP);   // break M1: its signer is a prospect, not won
const drafts = () => Number(sql(`select count(*) from money_invoice where firm_id = '${A}' and person_id = '${PB}' and issued_at is null`));
ok("INVOICE-BUILDER setup: a won client, a prospect that is not won, a signed and an unsent retainer, a staff member without the key, the fake rail's account ACTIVE",
  !!PB && !!PP && !!RS && !!RU && !!RP && noKeys.length > 0 && !noKeys.includes(CREATE) && sql(`select status from money_payment_account where firm_id = '${A}'`) === "ACTIVE", { NO_ACTOR });

const browser: Browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
const errs: string[] = [];
const tab = async (token: string | null, width = 1440) => {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1, colorScheme: "light", reducedMotion: "reduce", permissions: ["clipboard-read", "clipboard-write"] });
  if (token) await ctx.addInitScript((t) => { sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: t, expiresAt: Date.now() + 3_600_000 })); }, token);
  const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(e.message));
  return p;
};
const shot = (p: Page, name: string) => p.screenshot({ path: join(SHOTS, `invbuild-${name}.png`), fullPage: true });
const serious = async (p: Page, scope = "main") => (await p.waitForTimeout(300), await new AxeBuilder({ page: p }).include(scope).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations
  .filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes[0]?.target}`);
const sideways = (p: Page) => p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
const axeAll: string[] = [];
const list = async (p: Page, q = "") => { await p.goto(`${BASE}/money/invoices${q}`); await p.locator("h1", { hasText: "Invoices" }).waitFor({ timeout: 60_000 }); };
const detail = async (p: Page) => { await p.waitForURL(/\/money\/invoices\/[0-9a-f-]{36}$/, { timeout: 30_000 }); await p.locator("[data-invoice-number]").waitFor({ timeout: 60_000 }); return p.url().split("/").pop()!; };

let failed = 0;
try {
  // ---------------------------------------------------------------------------------------------- B1: who sees New invoice
  const s = await tab(TOWNER);
  await list(s);
  ok("INVOICE-BUILDER B1 pass: the Owner sees one \"New invoice\"", (await s.locator("[data-new-invoice]").count()) === 1 && (await s.locator("[data-new-invoice]").innerText()) === "New invoice");
  const n = await tab(TNO); await list(n);
  const refused = await api(TNO, "POST", `${M}/invoices`, { personId: PB, currency: "CAD" });
  ok(`INVOICE-BUILDER B1 fail: a person without ${CREATE} (${NO_ACTOR}) sees no New invoice, and the API answers 403`, (await n.locator("[data-new-invoice]").count()) === 0 && refused.status === 403, refused.status);

  // ---------------------------------------------------------------------------------------------- K: keyboard to the panel
  await s.locator("h1", { hasText: "Invoices" }).focus();
  let reached = false;
  for (let i = 0; i < 40 && !reached; i++) { await s.keyboard.press("Tab"); reached = await s.evaluate(() => document.activeElement?.hasAttribute("data-new-invoice") ?? false); }
  if (reached) await s.keyboard.press("Enter");
  await s.locator("[data-builder-search]").waitFor({ timeout: 10_000 }).catch(() => undefined);
  ok("INVOICE-BUILDER K pass: Tab reaches New invoice and Enter opens the panel with the focus inside it", reached && (await s.locator("[data-builder-search]").count()) === 1 && await s.evaluate(() => !!document.activeElement?.closest("[role=dialog]")));

  // ---------------------------------------------------------------------------------------------- B2: Bill to search
  await s.keyboard.type(NAME.slice(0, 6));
  await s.locator(`[data-builder-hit="Client B ${NAME}"]`).waitFor({ timeout: 15_000 }).catch(() => undefined);
  ok("INVOICE-BUILDER B2 pass: typing the client's name finds the client", (await s.locator(`[data-builder-hit="Client B ${NAME}"]`).count()) === 1);
  await s.locator("[data-builder-search]").fill(`Prospect${run}`);
  await s.locator("[data-builder-no-match]").waitFor({ timeout: 15_000 }).catch(() => undefined);   // the earlier answer shows until the new search (250 ms after typing) answers
  ok("INVOICE-BUILDER B2 fail: a prospect that is not won is not found (\"No client matches\")", (await s.locator("[data-builder-no-match]").count()) === 1 && (await s.locator("[data-builder-hit^='Client P']").count()) === 0);
  axeAll.push(...(await serious(s, "[role=dialog]")).map((x) => `panel-1440: ${x}`)); await shot(s, "panel-1440");

  // ---------------------------------------------------------------------------------------------- B3: typed draft, one per double click
  await s.locator("[data-builder-search]").fill(NAME);
  await s.locator(`[data-builder-hit="Client B ${NAME}"]`).click();
  await s.waitForTimeout(200);
  ok("INVOICE-BUILDER K pass (review Nit 3): after a client is picked, the focus is on its Change button, not lost", await s.evaluate(() => document.activeElement?.hasAttribute("data-builder-party-change") ?? false));
  await s.keyboard.press("Enter"); await s.waitForTimeout(200);
  const backInSearch = await s.evaluate(() => document.activeElement?.hasAttribute("data-builder-search") ?? false);
  ok("INVOICE-BUILDER K pass (re-check N3): Enter on Change puts the focus back in the Bill to search", backInSearch);
  await s.locator("[data-builder-search]").fill(NAME); await s.locator(`[data-builder-hit="Client B ${NAME}"]`).click();
  const before = drafts();
  await s.locator("[data-new-invoice-create]").dblclick();
  const D1 = await detail(s);
  await s.waitForTimeout(1500);
  ok("INVOICE-BUILDER B3 pass: Start draft opens the new draft's page (Draft, Bill to the client)", (await s.locator("[data-invoice-number]").innerText()) === "Draft" && (await s.locator("[data-bill-to]").innerText()).includes(NAME));
  ok("INVOICE-BUILDER B3 fail: a double click on Start draft makes one draft, not two", drafts() === before + 1, { before, after: drafts() });

  // ---------------------------------------------------------------------------------------------- B4: lines (registered for tax)
  const shown = async () => ({ total: await s.locator("[data-total]").innerText(), rows: await s.locator("[data-line]").count() });
  const cad = (m: number) => `CAD ${(m / 100).toLocaleString("en-CA", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  const addLine = async (kind: string, text: string, qty: string, unit: string, taxable: boolean, rows: number) => {
    await s.locator("[data-line-kind]").selectOption(kind);
    await s.locator("[data-line-description]").fill(text);
    await s.locator("[data-line-quantity]").fill(qty);
    await s.locator("[data-line-unit]").fill(unit);
    if (kind !== "GOVERNMENT_FEE" && (await s.locator("[data-line-taxable]").isChecked()) !== taxable) await s.locator("[data-line-taxable]").click();
    await s.locator("[data-line-add]").click();
    await s.waitForFunction((n) => document.querySelectorAll("[data-line]").length === n, rows, { timeout: 15_000 });
  };
  await addLine("FEE", `Consultation ${run}`, "2", "100.00", true, 1);
  await addLine("FEE", `Translation ${run}`, "1", "50.00", false, 2);
  const govNoTax = await (async () => { await s.locator("[data-line-kind]").selectOption("GOVERNMENT_FEE"); return (await s.locator("[data-line-taxable]").count()) === 0 && (await s.locator("[data-line-gov-hint]").innerText()) === "Government fees are never taxed."; })();
  await addLine("GOVERNMENT_FEE", `Processing fee ${run} (Sample)`, "1", "155.00", true, 3);
  const d = (await api(TOWNER, "GET", `${M}/invoices/${D1}/detail`)).body?.invoice;
  const [taxed, plain, gov] = [0, 1, 2].map((i) => d?.lines?.[i]);
  const seen = await shown();
  ok("INVOICE-BUILDER B4 pass: a taxable Fee (2 × CAD 100.00) gets the server's tax, above 0; the totals shown are the server's",
    taxed?.kind === "FEE" && taxed.amountMinor === 20000 && taxed.taxMinor > 0 && taxed.ratePpm > 0 && seen.total === cad(d.totalMinor) && d.totalMinor === d.subtotalMinor + d.taxMinor, { taxed, total: [seen.total, d?.totalMinor] });
  ok("INVOICE-BUILDER B4 fail: an unticked Fee gets no tax, and a Government fee line has no tax control, says why and gets no tax (the invoice's tax is the taxable line's alone)",
    plain?.taxMinor === 0 && plain.ratePpm === 0 && govNoTax && gov?.kind === "GOVERNMENT_FEE" && gov.taxMinor === 0 && gov.ratePpm === 0 && d.taxMinor === taxed.taxMinor, { plain, gov, govNoTax, tax: d?.taxMinor });
  axeAll.push(...(await serious(s)).map((x) => `draft-1440: ${x}`)); await shot(s, "draft-lines-1440");
  ok("INVOICE-BUILDER K pass: the draft page at 1440 px has no sideways scroll", !(await sideways(s)));

  // ---------------------------------------------------------------------------------------------- B6: issue, pay link, paid
  await s.locator('[data-action="ISSUE"]').click();
  await s.locator("[data-issue-save]").waitFor({ timeout: 15_000 });
  await s.locator("[data-issue-save]").click();
  await s.locator("[data-invoice-number]", { hasText: /^INV-/ }).waitFor({ timeout: 30_000 });
  const number = await s.locator("[data-invoice-number]").innerText();
  await s.locator('[data-action="COPY_PAY_LINK"]').click(); await s.locator("[data-pay-link-url]").waitFor({ timeout: 20_000 });
  const url = await s.locator("[data-pay-link-url]").inputValue(), token = url.split("/money/pay/")[1] ?? "";
  const c = await tab(null, 390);
  await c.goto(`${BASE}/money/pay/${token}`); await c.locator("[data-pay-state]:not([data-pay-state=loading])").first().waitFor({ timeout: 60_000 });
  await c.getByRole("button", { name: /by card/i }).click();
  await c.waitForURL(/\/api\/public\/fake-rail\/pay\//, { timeout: 30_000 });
  await c.getByRole("button", { name: "Pay (test card)" }).click();
  await c.waitForURL(/\/money\/pay\/.+\/done$/, { timeout: 30_000 });
  const paid = () => sql(`select count(*) from money_payment where firm_id = '${A}' and invoice_id = '${D1}'`);
  for (let i = 0; paid() === "0" && i < 30; i++) await new Promise((r) => setTimeout(r, 500));
  await s.reload(); await s.locator("[data-invoice-status]").waitFor({ timeout: 30_000 });
  ok(`INVOICE-BUILDER B6 pass: issued as ${number}, its pay link copied and paid on the fake rail, and the staff invoice reads Paid with nothing due`,
    /^INV-/.test(number) && token.length > 40 && (await s.locator("[data-invoice-status]").innerText()) === "Paid" && (await s.locator("[data-balance]").innerText()) === "CAD 0.00", { number, status: await s.locator("[data-invoice-status]").innerText() });
  ok("INVOICE-BUILDER B6 fail: the paid invoice offers no Add a line and no Copy pay link", (await s.locator("[data-add-line]").count()) === 0 && (await s.locator('[data-action="COPY_PAY_LINK"]').count()) === 0);
  await shot(s, "paid-1440");

  // ---------------------------------------------------------------------------------------------- B5: from a signed retainer
  await s.goto(`${BASE}/front-office/retainers/${RS}`); await s.locator("[data-retainer-status]").waitFor({ timeout: 60_000 });
  const offer = await s.locator("[data-retainer-invoice]").count();
  await s.locator("[data-retainer-invoice]").click();
  await s.locator("[data-builder-fees]").waitFor({ timeout: 20_000 });
  const depositWords = await s.locator('[data-builder-deposit="no-trust"]').innerText().catch(() => "");
  const before5 = drafts();
  await s.locator("[data-new-invoice-create]").click();
  const D2 = await detail(s);
  const r2 = (await api(TOWNER, "GET", `${M}/invoices/${D2}/detail`)).body?.invoice;
  ok("INVOICE-BUILDER B5 pass: a signed retainer's page offers Make an invoice; the panel shows its rows; Start draft copies the fee row (CAD 1,500.00) and not the deposit",
    offer === 1 && /typed Fee line/.test(depositWords) && drafts() === before5 + 1 && r2?.lines?.length === 1 && r2.lines[0].amountMinor === 150000 && r2.currency === "CAD", { offer, lines: r2?.lines });
  await shot(s, "from-retainer-1440");
  // trust shows (FO-7v's shortfall read answers): stubbed in this tab, as check_fo7s2_pay_browser.ts stubs its refusals
  const t = await tab(TOWNER);
  await t.route("**/api/front-office/money/trust/shortfall", (r) => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ items: [] }) }));
  await list(t, `?retainer=${RS}`); await t.locator('[data-builder-deposit="trust"]').waitFor({ timeout: 20_000 }).catch(() => undefined);
  const trustWords = await t.locator('[data-builder-deposit="trust"]').innerText().catch(() => ""), link = await t.locator("[data-builder-deposit-link]").getAttribute("href").catch(() => null);
  ok("INVOICE-BUILDER B5 pass (review I1): while trust shows, the deposit row says to request it from trust, with a link to the client's Money page",
    /request it from trust instead/.test(trustWords) && link === `/money/parties/person/${PB}`, { trustWords, link });
  ok("INVOICE-BUILDER B5 fail (review I1): with trust off the deposit row never mentions trust (it is billed later as a typed line)", depositWords !== "" && !/trust/i.test(depositWords), depositWords);
  await s.goto(`${BASE}/front-office/retainers/${RU}`); await s.locator("[data-retainer-status]").waitFor({ timeout: 60_000 });
  ok("INVOICE-BUILDER B5 fail: an unsigned (sent) retainer's page offers no Make an invoice", (await s.locator("[data-retainer-invoice]").count()) === 0);
  // break M1: opened by address on an unsigned retainer whose signer is a prospect, nothing can start a draft for that person
  const prospectDrafts = () => Number(sql(`select count(*) from money_invoice where firm_id = '${A}' and person_id = '${PP}'`));
  await list(s, `?retainer=${RP}`); await s.locator("[data-builder-unsigned]").waitFor({ timeout: 20_000 });
  const m1Disabled = await s.locator("[data-new-invoice-create]").isDisabled();
  await s.locator("[data-new-invoice-create]").click({ force: true }).catch(() => undefined); await s.waitForTimeout(800);
  ok("INVOICE-BUILDER B5 fail (break M1): an unsigned retainer whose signer is a prospect can't start a draft: Start draft is off, no box to untick, and no invoice is made for the prospect",
    m1Disabled && (await s.locator("[data-builder-from-retainer]").count()) === 0 && prospectDrafts() === 0 && /New invoice on Invoices/.test(await s.locator("[data-builder-unsigned]").innerText()), { m1Disabled, n: prospectDrafts() });
  // break m3: a unit amount over the server's limit is refused here, said as an amount
  await s.goto(`${BASE}/money/invoices/${D2}`); await s.locator("[data-add-line]").waitFor({ timeout: 60_000 });
  const linesBefore = Number(sql(`select count(*) from money_invoice_line where invoice_id = '${D2}'`));
  await s.locator("[data-line-description]").fill("Too big (Sample)"); await s.locator("[data-line-unit]").fill("30000000.00"); await s.locator("[data-line-add]").click();
  const bigWords = await s.locator("[data-add-line]").innerText();
  ok("INVOICE-BUILDER B4 fail (break m3): a unit amount over 21,474,836.47 is refused in amounts, not cents, and adds no line",
    /At most 21,474,836\.47\./.test(bigWords) && Number(sql(`select count(*) from money_invoice_line where invoice_id = '${D2}'`)) === linesBefore, bigWords.slice(0, 300));
  await s.locator("[data-line-quantity]").fill("2"); await s.locator("[data-line-unit]").fill("20000000.00"); await s.locator("[data-line-add]").click();
  await s.locator("[data-add-line-problem]").waitFor({ timeout: 20_000 });
  const overWords = await s.locator("[data-add-line]").innerText();
  ok("INVOICE-BUILDER B4 fail (re-review Nit A, re-check N1/N2): 2 × 20,000,000.00 is refused with the server's reason, never the unit limit the amount does not break, no toast, no line",
    !/At most 21,474,836\.47/.test(overWords) && (await s.locator("[role=status], [role=alert]").filter({ hasText: "Line not added:" }).count()) === 0 && Number(sql(`select count(*) from money_invoice_line where invoice_id = '${D2}'`)) === linesBefore, overWords.slice(0, 300));

  // ---------------------------------------------------------------------------------------------- K: 390 px
  const m = await tab(TOWNER, 390); await list(m);
  await m.locator("[data-new-invoice]").click(); await m.locator("[data-builder-search]").waitFor({ timeout: 10_000 });
  ok("INVOICE-BUILDER K pass: at 390 px the list and the open panel have no sideways scroll", !(await sideways(m)));
  axeAll.push(...(await serious(m, "[role=dialog]")).map((x) => `panel-390: ${x}`)); await shot(m, "panel-390");
  await m.goto(`${BASE}/money/invoices/${D2}`); await m.locator("[data-add-line]").waitFor({ timeout: 60_000 });
  ok("INVOICE-BUILDER K pass: at 390 px the draft with Add a line has no sideways scroll", !(await sideways(m)));
  axeAll.push(...(await serious(m)).map((x) => `draft-390: ${x}`)); await shot(m, "draft-390");
  ok("INVOICE-BUILDER K pass: axe-core finds 0 serious or critical issues (panel and draft, 390 and 1440 px)", axeAll.length === 0, axeAll);
  ok("INVOICE-BUILDER K fail: no page error in any tab", errs.length === 0, errs);
} catch (e) {
  failed++; console.log(`FAIL  INVOICE-BUILDER: the walk stopped: ${(e as Error).message.slice(0, 400)}`);
} finally {
  restoreO(); restoreTax();
  await browser.close();
}
const f = summary();
process.exitCode = failed || f ? 1 : 0;
