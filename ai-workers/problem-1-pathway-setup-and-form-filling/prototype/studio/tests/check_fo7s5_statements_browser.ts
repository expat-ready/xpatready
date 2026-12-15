// FO-7s5 (R1.111; concept screens/fo-7s-money/concept-payments.md (j); AG-6-28 rules 3, 8-10, §13; AG-6-31 rules 1-4, §8):
// Send statement on a client's Money view and Money › Exports, walked in a browser on an isolated copy (its own database and
// port, never :4400), against FO-7r's real routes, with the database and the stored files read underneath. Each line a pass
// and a fail:
//   S1 (trust movements, two currencies apart) trust off: the statement has no trust block and no trust word; trust on: it
//      lists the trust movements, one block per account and currency, each block's figures in its own currency only, never
//      a sum across them; the closing balances equal the API's;
//   S2 (no schedule control) the panel has no schedule, repeat or monthly control; fail: the scan catches a planted one;
//   S3 (sent by a person, period on purpose) Send sends period EVERYTHING by default and says "Statement sent to …"; Dates
//      with the to before the from sends nothing and says why;
//   E1 (empty period) an export of a period with no records gives header-only files and "No records in this period" on each;
//      fail: this month's Payments file has rows and no note;
//   E2 (the key) a person without agent/billing:export (a Case Officer) sees no Exports in the menu and the page refuses in
//      words; fail: the Billing person sees it;
//   E3 (links end, walls) once the link expired, Download says "This link has expired. Start the export again." (410) and the
//      export reads Expired; another firm's person gets "Export not found" and the file 404; fail: before expiry the file downloads;
//   K keyboard (the panel and the export by Tab and Enter, Escape returns focus), axe-core 0 serious (WCAG 2.2 A/AA),
//      375/1024/1440 px no sideways scroll, no page error.
// Sample firm and Sample figures only; re-runnable (each run makes its own clients; the firm's trust answer is put back). US$0,
// no model call; live AI off. Screenshots (deviceScaleFactor 1) in product/screens/fo-7s-money/build/. Run from prototype/:
//   zsh studio/tools/isolated.sh fo7s5 4441 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_fo7s5_statements_browser.ts 4441 xr_studio_fo7s5
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { chromium, type Browser, type Locator, type Page } from "playwright";
import { seedSampleFirmsFrontOffice } from "../api/src/front-office/firm-seed.ts";
import { money } from "../web/src/modules/client-money/invoices/contract.ts";
import { EXPIRED_WORDS, NO_RECORDS } from "../web/src/modules/client-money/exports/contract.ts";
import { moneyVisible } from "./lib/money-visible.ts";
import { client, recorder } from "./runtime/api.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const [PORT, DBNAME] = [Number(process.argv[2] ?? 4441), process.argv[3] ?? "xr_studio_fo7s5"];
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`, STUDIO = join(import.meta.dirname, "..");
// the copy's stored files (tools/isolated.sh: STUDIO_VAR = var/isolated-<name>; LocalFiles: <var>/front-office-files/<firm>/<key>)
const FILES = process.env.FO_FILES_DIR ?? join(STUDIO, "var", `isolated-${DBNAME.replace(/^xr_studio_/, "")}`, "front-office-files");
const SHOTS = join(STUDIO, "..", "..", "product", "screens", "fo-7s-money", "build"); mkdirSync(SHOTS, { recursive: true });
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

// ------------------------------------------------------------------------------------------------ setup (Sample)
await api(null, "GET", "/platform/me");   // the app seeds the Sample firms at start; this only waits for it
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });
await seedSampleFirmsFrontOffice(db); await db.$disconnect();
const A = sql(`select id from platform_firm where key = 'sample-firm'`), run = Date.now().toString(36).slice(-5);
if (sql(`select count(*) from money_payment_settings where firm_id = '${A}'`) === "0") sql(`insert into money_payment_settings (firm_id, updated_by, updated_at) values ('${A}', 'seed:FO-7s5', now())`);
// S1's fail needs trust Unanswered first; a copy another check answered is set back for the run and its answer restored at the end
const [answerBefore, byBefore, atBefore] = sql(`select trust_answer || '|' || coalesce(trust_answered_by, '') || '|' || coalesce(trust_answered_at::text, '') from money_payment_settings where firm_id = '${A}'`).split("|");
// the database refuses a move back to Unanswered (AG-6-59 §6); a fixture's reset, outside the product, skips its trigger
sql(`set session_replication_role = replica; update money_payment_settings set trust_answer = 'UNANSWERED', trust_answered_by = null, trust_answered_at = null where firm_id = '${A}'`);
const TOWNER = await signIn("sample-firm", "user-R");
const staffOf = (actor: string) => sql(`select id from platform_staff where actor_id = '${actor}' and firm_id = '${A}'`);
const role = await api(TOWNER, "PATCH", `/platform/staff/${staffOf("user-T")}/roles`, { roles: ["BILLING_FINANCE"], reason: "FO-7s5 check: a Billing person" });
const TBILL = await signIn("sample-firm", "user-T"), TOFFICER = await signIn("sample-firm", "user-O"), TSOLO = await signIn("sample-solo", "user-S");
const keyOf = (r: string, k: string) => sql(`select count(*) from platform_role_permission where role = '${r}' and permission_key = '${k}'`) !== "0";
const NAME = `ClientB${run} Sample`;
const PB = moneyVisible(sql, A, "person", sql(`insert into fo_person (id, firm_id, given_names, family_name, email, created_by, updated_at) values (gen_random_uuid(), '${A}', 'ClientB${run}', 'Sample', 'fo7s5.${run}.b@example.org', 'seed:FO-7s5', now()) returning id`));   // a won client the callers can see (C5)
const issue = async (currency: string, unitMinor: number) => {
  const d = await api(TOWNER, "POST", `${M}/invoices`, { personId: PB, currency });
  const l = await api(TOWNER, "POST", `${M}/invoices/${d.body?.id}/lines`, { kind: "FEE", description: "Fee (Sample)", unitMinor, ratePpm: 0 });
  const i = await api(TOWNER, "POST", `${M}/invoices/${d.body?.id}/issue`);
  return { id: d.body?.id as string, ok: d.status === 201 && l.status < 300 && i.status < 300, why: [d.status, l.status, i.status, i.body?.detail] };
};
const iC = await issue("CAD", 265550), iU = await issue("USD", 40000);
const pay = await api(TOWNER, "POST", `${M}/invoices/${iC.id}/payments`, { method: "CASH", amountMinor: 100000, currency: "CAD", reference: `S5-${run}-c`, idempotencyKey: `s5-${run}-pay` });
ok("FO-7s5 setup: user-T is a Billing person (invoice:issue, billing:export); a Case Officer has no billing:export; Client B has a CAD and a USD invoice and a CAD payment; trust Unanswered",
  role.status === 200 && keyOf("BILLING_FINANCE", "agent/invoice:issue") && keyOf("BILLING_FINANCE", "agent/billing:export") && !keyOf("CASE_OFFICER", "agent/billing:export") && iC.ok && iU.ok && pay.status < 300
    && sql(`select trust_answer from money_payment_settings where firm_id = '${A}'`) === "UNANSWERED", { role: role.status, iC: iC.why, iU: iU.why, pay: [pay.status, pay.body?.detail] });

// ------------------------------------------------------------------------------------------------ the browser
const browser: Browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
const errs: string[] = [];
const tab = async (token: string, width = 1440) => {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1, colorScheme: "light", reducedMotion: "reduce", acceptDownloads: true });
  await ctx.addInitScript((t) => { sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: t, expiresAt: Date.now() + 3_600_000 })); }, token);
  const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(e.message));
  return p;
};
const partyPage = async (p: Page) => { await p.goto(`${BASE}/money/parties/person/${PB}`); await p.locator("[data-party-money], [data-party-missing], [data-party-error]").first().waitFor({ timeout: 60_000 }); };
const preview = async (p: Page) => { await p.locator("[data-statement-preview], [data-statement-empty], [data-statement-error]").first().waitFor({ timeout: 30_000 }); };
const exportsPage = async (p: Page, q = "") => { await p.goto(`${BASE}/money/exports${q}`); await p.locator("[data-export-start], [data-export], [data-export-missing], [data-export-error], [data-exports-refused]").first().waitFor({ timeout: 60_000 }); };
const shot = (p: Page, name: string) => p.screenshot({ path: join(SHOTS, `fo7s5-${name}.png`), fullPage: true });
const serious = async (p: Page, scope = "body") => (await p.waitForTimeout(300), await new AxeBuilder({ page: p }).include(scope).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations
  .filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes[0]?.target}`);
const sideways = (p: Page) => p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
const reach = async (p: Page, target: Locator, max = 80) => {
  for (let i = 0; i < max; i++) { if (await target.evaluate((el) => el === document.activeElement).catch(() => false)) return; await p.keyboard.press("Tab"); }
  throw new Error("not reached by Tab");
};
const focused = (l: Locator) => l.evaluate((el) => el === document.activeElement);
/** S2's scan: any control or label that offers a schedule, a repeat or automatic statements. */
const SCHEDULE = /schedul|repeat|recurr|monthly|every (day|week|month)|automatic/i;
const scheduleControls = (p: Page) => p.locator("[data-statement-panel]").evaluate((root) => [...root.querySelectorAll("input, select, button, label, [role=switch], [role=checkbox], [role=combobox]")]
  .map((el) => `${el.textContent ?? ""} ${el.getAttribute("aria-label") ?? ""} ${el.getAttribute("name") ?? ""} ${(el as HTMLInputElement).value ?? ""}`)).then((xs) => xs.filter((x) => SCHEDULE.test(x)));
const TRUST = /\btrust\b/i;
type Block = { account: string; currency: string; text: string; closing: string };
const blocks = (p: Page) => p.locator("[data-statement-account]").evaluateAll((els) => els.map((el) => ({ account: el.getAttribute("data-statement-account") ?? "", currency: el.getAttribute("data-currency") ?? "",
  text: el.textContent ?? "", closing: el.querySelector("[data-closing]")?.textContent ?? "" }))) as Promise<Block[]>;
/** A block's figures are all in its own currency (two currencies apart). */
const ownCurrency = (b: Block) => { const curs = [...b.text.matchAll(/\b(CAD|USD)\s[0-9]/g)].map((m) => m[1]); return curs.length > 0 && curs.every((c) => c === b.currency); };
const axeAll: string[] = [];

let failed = 0;
try {
  // ---------------------------------------------------------------------------------------------- S1 fail side: trust off
  const pb = await tab(TBILL);
  await partyPage(pb);
  const open = pb.locator("[data-send-statement]");
  await reach(pb, open); await pb.keyboard.press("Enter");
  await pb.locator("[data-statement-panel]").waitFor({ timeout: 30_000 }); await preview(pb);
  const off = await blocks(pb), offText = await pb.locator("[data-statement-panel]").innerText();
  ok("FO-7s5 S1 fail: trust Unanswered: the statement has invoice blocks (CAD, USD) and no trust block, no trust word",
    off.length === 2 && off.every((b) => b.account === "INVOICES") && !TRUST.test(offText), { off: off.map((b) => `${b.account} ${b.currency}`), offText: offText.slice(0, 300) });
  ok("FO-7s5 K: Send statement opens by the keyboard (Tab, Enter), starting on its first field", await focused(pb.locator('[data-period="EVERYTHING"]')));
  await pb.keyboard.press("Escape");
  await pb.locator("[data-statement-panel]").waitFor({ state: "detached", timeout: 10_000 });
  // Radix's FocusScope (1.1.12) gives focus back in a setTimeout after the panel unmounts, so the panel can be gone a tick
  // before focus is back: wait for focus to land (5 s), never read it the moment the panel detaches (batch 5035, run 47464236135).
  const backOnOpener = await pb.waitForFunction(() => document.activeElement?.hasAttribute("data-send-statement") ?? false, undefined, { timeout: 5_000 }).then(() => true, () => false);
  ok("FO-7s5 K: Escape closes the panel and focus returns to \"Send statement…\"", backOnOpener && await focused(open));

  // ---------------------------------------------------------------------------------------------- data: trust on (API, Sample)
  const yes = await api(TOWNER, "PUT", `${M}/trust/answer`, { answer: "YES" });
  const dep = (amountMinor: number, currency: string, n: string) => api(TOWNER, "POST", `${M}/trust/deposits`, { personId: PB, amountMinor, currency, method: "E_TRANSFER", reference: `S5-${run}-${n}`, idempotencyKey: `s5-${run}-${n}` });
  const d1 = await dep(150000, "CAD", "t1"), d2 = await dep(5000, "USD", "t2");
  ok("FO-7s5 setup (trust on): Yes recorded; Client B holds CAD 1,500.00 and USD 50.00 in trust", yes.status === 200 && d1.status === 201 && d2.status === 201, { yes: yes.status, d1: [d1.status, d1.body?.detail], d2: d2.status });

  // ---------------------------------------------------------------------------------------------- S1, S2, S3: the statement
  await partyPage(pb);
  await pb.locator("[data-send-statement]").click();
  await pb.locator("[data-statement-panel]").waitFor({ timeout: 30_000 }); await preview(pb);
  const on = await blocks(pb), st = await api(TBILL, "GET", `${M}/parties/person/${PB}/statement?pageSize=200`);
  const apiClosing = (account: string, cur: string) => (st.body?.accounts ?? []).find((a: { account: string; currency: string }) => a.account === account && a.currency === cur)?.closingMinor as number | undefined;
  const trustBlocks = on.filter((b) => b.account === "TRUST");
  ok("FO-7s5 S1 pass: trust on: the statement lists the trust movements (a Trust block per currency, each with its deposit)",
    trustBlocks.length === 2 && trustBlocks.some((b) => b.currency === "CAD" && b.text.includes("Received into trust") && b.text.includes(money(150000, "CAD")))
      && trustBlocks.some((b) => b.currency === "USD" && b.text.includes(money(5000, "USD"))), on.map((b) => `${b.account} ${b.currency}: ${b.text.slice(0, 120)}`));
  ok("FO-7s5 S1 pass: two currencies apart: four blocks, each block's figures only in its own currency, closings equal the API's",
    on.length === 4 && on.every(ownCurrency) && on.every((b) => b.closing.includes(money(apiClosing(b.account, b.currency) ?? NaN, b.currency))), on.map((b) => [b.account, b.currency, b.closing]));
  const allText = await pb.locator("[data-statement-panel]").innerText();
  ok("FO-7s5 S1 fail: no sum across currencies (CAD 1,655.50 + USD 400.00 = 2,055.50 appears nowhere) and a mixed block is caught by the same test",
    !allText.includes("2,055.50") && !ownCurrency({ account: "INVOICES", currency: "CAD", text: "CAD 1.00 USD 2.00", closing: "" }));
  ok("FO-7s5 S1: To is the client (Bill to), read-only, and the wording is the fixed \"Your statement\"",
    (await pb.locator("[data-statement-to]").innerText()).trim() === NAME && (await pb.locator("[data-statement-wording]").innerText()).trim() === "Your statement"
      && (await pb.locator("[data-statement-panel] input:not([type=radio]):not([type=date])").count()) === 0);
  const sched = await scheduleControls(pb);
  ok("FO-7s5 S2 pass: no schedule, repeat or monthly control in the panel", sched.length === 0, sched);
  await pb.locator("[data-statement-panel]").evaluate((root) => { const l = document.createElement("label"); l.dataset.planted = "1"; l.innerHTML = '<input type="checkbox"> Send monthly'; root.appendChild(l); });
  const planted = await scheduleControls(pb);
  ok("FO-7s5 S2 fail: the same scan catches a planted \"Send monthly\" control", planted.length === 1, planted);
  await pb.locator("[data-planted]").evaluate((el) => el.remove());
  axeAll.push(...(await serious(pb, "[role=dialog]")).map((x) => `panel: ${x}`)); await shot(pb, "statement-panel-1440");
  // the PDF preview downloads (FO-7r's statement.pdf)
  const [pdf] = await Promise.all([pb.waitForEvent("download", { timeout: 30_000 }), pb.locator("[data-statement-pdf]").click()]);
  const pdfHead = readFileSync(await pdf.path()).subarray(0, 5).toString();
  ok("FO-7s5 S1: Download PDF saves FO-7r's statement PDF of the same period", pdfHead === "%PDF-" && pdf.suggestedFilename() === "statement.pdf", { pdfHead, name: pdf.suggestedFilename() });
  // S3 fail: Dates with the to before the from sends nothing
  const sends: string[] = []; pb.on("request", (r) => { if (r.url().endsWith("/statement/send")) sends.push(r.postData() ?? ""); });
  await pb.locator('[data-period="DATES"]').check();
  await pb.locator("[data-period-from]").fill("2026-11-20"); await pb.locator("[data-period-to]").fill("2026-11-01");
  const sendBtn = pb.locator("[data-statement-send]");
  await sendBtn.click({ force: true, timeout: 5000 }).catch(() => undefined);
  const why = await pb.locator("[data-statement-panel] [role=alert]").allInnerTexts();
  ok("FO-7s5 S3 fail: Dates with the to before the from: Send is off, the words say why, and nothing is sent",
    (await sendBtn.isDisabled()) && why.some((w) => w.includes("before the from")) && sends.length === 0, { why, sends });
  // S3 pass: back to Everything, Send by the keyboard
  await pb.locator('[data-period="EVERYTHING"]').check(); await preview(pb);
  const audits = () => Number(sql(`select count(*) from audit_event where firm_id = '${A}' and action = 'statement.sent' and entity_key = '${PB}'`));
  const before = audits();
  await reach(pb, sendBtn); await pb.keyboard.press("Enter");
  const sent = pb.locator("[data-statement-sent]"); await sent.waitFor({ timeout: 30_000 });
  const sentState = await sent.getAttribute("data-statement-sent"), sentText = await sent.innerText();
  ok("FO-7s5 S3 pass: Send sends period EVERYTHING by default, once; the panel says \"Statement sent to <client>\" (or held by the daily limit) and one statement.sent line is audited",
    sends.length === 1 && JSON.parse(sends[0]).period === "EVERYTHING" && Object.keys(JSON.parse(sends[0])).length === 1
      && ((sentState === "SENT" && sentText.includes(`Statement sent to ${NAME}`)) || (sentState === "HELD" && sentText.includes("waiting"))) && audits() === before + 1,
    { sends, sentState, sentText, audits: [before, audits()] });
  // fresh review N1: wait for focus (it moves after the result is drawn), failing loudly at 5 s
  const hasFocus = await pb.waitForFunction(() => document.activeElement?.hasAttribute("data-statement-sent"), undefined, { timeout: 5000 }).then(() => true, () => false);
  ok("FO-7s5 S3: after sending, the result has focus and there is no second Send", hasFocus && (await sendBtn.count()) === 0);
  axeAll.push(...(await serious(pb, "[role=dialog]")).map((x) => `panel sent: ${x}`)); await shot(pb, "statement-sent-1440");
  // review I1: the API refuses a client with no email address (422 naming `to`): with the default Everything period the
  // panel says so in words and nothing is sent or audited
  const PN = moneyVisible(sql, A, "person", sql(`insert into fo_person (id, firm_id, given_names, family_name, created_by, updated_at) values (gen_random_uuid(), '${A}', 'ClientN${run}', 'Sample', 'seed:FO-7s5', now()) returning id`));
  await pb.goto(`${BASE}/money/parties/person/${PN}`); await pb.locator("[data-party-money]").waitFor({ timeout: 30_000 });
  await pb.locator("[data-send-statement]").click(); await pb.locator("[data-statement-panel]").waitFor({ timeout: 30_000 }); await preview(pb);
  await pb.locator("[data-statement-send]").click();
  const refused = pb.locator("[data-statement-refusal]"); await refused.waitFor({ timeout: 30_000 });
  const noMail = Number(sql(`select count(*) from audit_event where firm_id = '${A}' and action = 'statement.sent' and entity_key = '${PN}'`));
  ok("FO-7s5 S3 fail (review I1): a client with no email address, Everything: the panel says \"… has no email address on file … Nothing was sent.\" and no statement.sent line is written",
    (await refused.innerText()).includes("has no email address on file") && (await pb.locator("[data-statement-sent]").count()) === 0 && noMail === 0 && (await pb.locator("[data-statement-send]").isEnabled()), { text: await refused.innerText(), noMail });
  await pb.context().close();

  // ---------------------------------------------------------------------------------------------- E2: the key
  const po = await tab(TOFFICER);
  await exportsPage(po);
  const oMenu = await po.locator('nav[aria-label="Money"] [data-money-menu]').allInnerTexts();
  ok("FO-7s5 E2 pass: a Case Officer (no agent/billing:export) has no Exports in the menu and the page shows the shared no-access state (ADOPT-19)",
    !oMenu.includes("Exports") && (await po.locator("[data-exports-refused]").count()) === 1 && (await po.locator("[data-export-start]").count()) === 0, { oMenu });
  await po.context().close();

  // ---------------------------------------------------------------------------------------------- E1: an empty period, then this month
  const p = await tab(TBILL);
  await p.goto(`${BASE}/money/invoices`);
  const link = p.locator('nav[aria-label="Money"] [data-money-menu="Exports"]'); await link.waitFor({ timeout: 30_000 });
  ok("FO-7s5 E2 fail: the Billing person (with agent/billing:export) has Exports in the Money menu", await link.isVisible());
  await reach(p, link); await p.keyboard.press("Enter");
  await p.locator("[data-export-start]").waitFor({ timeout: 30_000 });
  const kinds = await p.locator("[data-export-kind]").evaluateAll((els) => els.map((e) => e.getAttribute("data-export-kind")));
  ok("FO-7s5 E1: the files offered are Invoices, Payments, Refunds, Credit notes, Write-offs, Credits and (trust on) Trust ledger, all ticked",
    JSON.stringify(kinds) === JSON.stringify(["INVOICES", "PAYMENTS", "REFUNDS", "CREDIT_NOTES", "WRITE_OFFS", "CREDITS", "TRUST_LEDGER"]) && (await p.locator("[data-export-kind]:checked").count()) === 7, kinds);
  axeAll.push(...(await serious(p)).map((x) => `exports start: ${x}`)); await shot(p, "exports-start-1440");
  await p.locator("[data-export-from]").fill("2001-01-01"); await p.locator("[data-export-to]").fill("2001-01-31");
  await reach(p, p.locator("[data-export-go]")); await p.keyboard.press("Enter");
  await p.locator('[data-export="READY"], [data-export="FAILED"]').waitFor({ timeout: 60_000 });
  const emptyId = new URL(p.url()).searchParams.get("export") ?? "";
  const notes = await p.locator("[data-export-file]").evaluateAll((els) => els.map((e) => [e.getAttribute("data-export-file"), e.querySelector("[data-export-rows]")?.textContent ?? ""]));
  const [csv] = await Promise.all([p.waitForEvent("download", { timeout: 30_000 }), p.locator('[data-export-download="PAYMENTS"]').click()]);
  const csvText = readFileSync(await csv.path(), "utf8").replace(/^\uFEFF/, "");
  ok("FO-7s5 E1 pass: an export of January 2001 (no records) is Ready with one Download per file, each saying \"No records in this period\", and the Payments file is its header only",
    notes.length === 7 && notes.every(([, t]) => t === NO_RECORDS) && csvText.trim().split(/\r?\n/).length === 1 && csvText.startsWith("date,") && csv.suggestedFilename() === "payments-2001-01-01-to-2001-01-31.csv", { notes, csvText: csvText.slice(0, 200), name: csv.suggestedFilename() });
  axeAll.push(...(await serious(p)).map((x) => `exports ready: ${x}`)); await shot(p, "exports-empty-1440");
  await p.locator("[data-export-again]").click(); await p.locator("[data-export-start]").waitFor({ timeout: 30_000 });
  const today = await p.locator("[data-export-to]").inputValue();   // QA-881 (P-1026): the form opens on the firm's today (GET exports/period), the day the export cuts
  await p.locator("[data-export-from]").fill(`${today.slice(0, 8)}01`); await p.locator("[data-export-to]").fill(today);
  // break m1: five clicks in one task (faster than any person) still start one export
  // PF-14's jobs live in pg-boss's own schema (platform_jobs), one row per key, never deleted (pgboss-jobs.ts)
  const jobs = () => Number(sql(`select count(*) from platform_jobs.job where name = 'client_money.export'`)), jobsBefore = jobs();
  await p.locator("[data-export-go]").evaluate((b) => { for (let i = 0; i < 5; i++) (b as HTMLButtonElement).click(); });
  await p.locator('[data-export="READY"], [data-export="FAILED"]').waitFor({ timeout: 60_000 });
  const fullId = new URL(p.url()).searchParams.get("export") ?? "";
  ok("FO-7s5 E1 (break m1): five clicks on Start export in one go start exactly one export", jobs() === jobsBefore + 1, { before: jobsBefore, after: jobs() });
  const payRow = p.locator('[data-export-file="PAYMENTS"] [data-export-rows]'), payRows = Number(await payRow.getAttribute("data-export-rows"));
  ok("FO-7s5 E1 fail: this month's Payments file has rows and no \"No records\" note", payRows >= 1 && !(await payRow.innerText()).includes(NO_RECORDS), { payRows, text: await payRow.innerText() });
  const [fresh] = await Promise.all([p.waitForEvent("download", { timeout: 30_000 }), p.locator('[data-export-download="PAYMENTS"]').click()]);
  const freshText = readFileSync(await fresh.path(), "utf8");
  ok("FO-7s5 E3 fail: before it expires the link downloads the file (with this run's payment in its own currency)", freshText.includes(`S5-${run}-c`) && /,1000\.00,,CAD,/.test(freshText), freshText.split(/\r?\n/).filter((l) => l.includes(run)));
  await shot(p, "exports-ready-1440");

  // ---------------------------------------------------------------------------------------------- E3: the link ends, and walls
  // the stored request is dated 8 days back (EXPORT_DAYS is 7, Sample): a fixture's change to the stored file, outside the product
  const reqPath = join(FILES, A, "money-exports", fullId, "request.json");
  const req = JSON.parse(readFileSync(reqPath, "utf8")); req.at = new Date(Date.now() - 8 * 86_400_000).toISOString(); writeFileSync(reqPath, JSON.stringify(req));
  await p.locator('[data-export-download="PAYMENTS"]').click();
  const words = p.locator("[data-export-words]");
  await p.locator('[data-export="EXPIRED"]').waitFor({ timeout: 30_000 });
  const fileAfter = await api(TBILL, "GET", `${M}/exports/${fullId}/payments.csv`);
  ok("FO-7s5 E3 pass: once the link expired, Download says in words \"This link has expired. Start the export again.\" (the file answers 410) and the export reads Expired",
    (await words.innerText()).trim() === EXPIRED_WORDS && fileAfter.status === 410 && (await p.locator("[data-export-download]").count()) === 0, { words: await words.innerText(), file: fileAfter.status });
  await exportsPage(p, `?export=${fullId}`);
  ok("FO-7s5 E3 pass: a later visit to the expired export says the same words", (await p.locator('[data-export="EXPIRED"] [data-export-words]').innerText()).trim() === EXPIRED_WORDS);
  axeAll.push(...(await serious(p)).map((x) => `exports expired: ${x}`)); await shot(p, "exports-expired-1440");
  await exportsPage(p, "?export=not-an-id");
  ok("FO-7s5 E3 (break m3): a damaged export address says \"Export not found\", never a blank form", (await p.locator("[data-export-missing]").count()) === 1 && (await p.locator("[data-export-start]").count()) === 0);
  const ps = await tab(TSOLO);
  await exportsPage(ps, `?export=${emptyId}`);
  const soloFile = await api(TSOLO, "GET", `${M}/exports/${emptyId}/payments.csv`), ownFile = await api(TBILL, "GET", `${M}/exports/${emptyId}/payments.csv`);
  ok("FO-7s5 E3 pass: another firm's person opening firm A's export gets \"Export not found\" and its file link 404; fail: firm A's own link answers 200",
    (await ps.locator("[data-export-missing]").count()) === 1 && !(await ps.locator("main").innerText()).includes("2001") && soloFile.status === 404 && ownFile.status === 200, { solo: soloFile.status, own: ownFile.status });
  await ps.context().close();

  // ---------------------------------------------------------------------------------------------- K: widths
  const wide: string[] = [];
  for (const w of [375, 1024, 1440]) {
    const q = await tab(TBILL, w);
    await exportsPage(q); if (await sideways(q)) wide.push(`exports@${w}`);
    if (w !== 1440) { axeAll.push(...(await serious(q)).map((x) => `exports@${w}: ${x}`)); await shot(q, `exports-start-${w}`); }
    await exportsPage(q, `?export=${emptyId}`); if (await sideways(q)) wide.push(`exports-ready@${w}`);
    await partyPage(q); await q.locator("[data-send-statement]").click(); await q.locator("[data-statement-panel]").waitFor({ timeout: 30_000 }); await preview(q);
    if (await sideways(q)) wide.push(`panel@${w}`);
    if (w !== 1440) { axeAll.push(...(await serious(q, "[role=dialog]")).map((x) => `panel@${w}: ${x}`)); await shot(q, `statement-panel-${w}`); }
    await q.context().close();
  }
  // QA-813 (MINOR-BATCH-S7): at 400 px every statement line's Balance is inside its table's visible box (no sideways scroll
  // inside the table to read it), and the Entry words wrap at spaces, never inside a word.
  {
    // Breaker M2 (round 1): one trust deposit with a 100-character unbroken reference (the API takes it) must not widen Entry.
    const longRef = await api(TOWNER, "POST", `${M}/trust/deposits`, { personId: PB, amountMinor: 1, currency: "CAD", method: "E_TRANSFER", reference: `LONG${run}`.padEnd(100, "X"), idempotencyKey: `s5-${run}-long` });
    ok("FO-7s5 QA-813 setup (breaker M2): a CAD 0.01 trust deposit with a 100-character reference", longRef.status === 201, longRef.status);
    const q = await tab(TBILL, 400);
    await partyPage(q); await q.locator("[data-send-statement]").click(); await q.locator("[data-statement-panel]").waitFor({ timeout: 30_000 }); await preview(q);
    const lines = await q.locator("[data-statement-panel] [data-statement-line]").evaluateAll((rows) => rows.map((tr) => {
      const box = tr.closest('[role="region"]')!.getBoundingClientRect(), cells = [...tr.querySelectorAll("td")].filter((c) => c.getClientRects().length);
      const last = cells[cells.length - 1].getBoundingClientRect(), entry = cells[cells.length - 3];   // Entry, Amount, Balance are the last three
      return { balance: cells[cells.length - 1].innerText, inside: last.right <= box.right + 1, wrap: entry ? getComputedStyle(entry).overflowWrap : "none" };
    }));
    ok("FO-7s5 QA-813 pass: at 400 px each line's Balance is in view inside its table, and Entry's words never break inside (only a reference may)",
      lines.length > 0 && lines.every((l) => l.inside && l.wrap !== "anywhere"), lines.slice(0, 4));
    await q.setViewportSize({ width: 1024, height: 900 }); await q.waitForTimeout(400);
    const out1024 = await q.locator("[data-statement-panel] [data-statement-line]").evaluateAll((rows) => rows.filter((tr) => {
      const box = tr.closest('[role="region"]')!.getBoundingClientRect(), cells = [...tr.querySelectorAll("td")].filter((c) => c.getClientRects().length);
      return cells[cells.length - 1].getBoundingClientRect().right > box.right + 1; }).length);
    ok("FO-7s5 QA-813 breaker M2: the 100-character reference is on the statement and every Balance is still in view at 400 and 1024 px",
      (await q.locator("[data-statement-panel]").innerText()).replace(/\s+/g, "").includes(`LONG${run}`.padEnd(100, "X")) && lines.every((l) => l.inside) && out1024 === 0, { at400: lines.filter((l) => !l.inside).slice(0, 3), out1024 });
    await q.context().close();
  }
  ok("FO-7s5 K: no sideways scroll at 375, 1024 and 1440 px on Exports and the Send statement panel", !wide.length, wide);
  ok("FO-7s5 K: axe-core finds 0 serious or critical issues (WCAG 2.2 A/AA) on the panel and the export states, three widths", !axeAll.length, axeAll);
  ok("FO-7s5 K: no page error in the browser", !errs.length, errs);
  await p.context().close();
} catch (e) { failed++; console.log(`FAIL  FO-7s5: the walk stopped: ${(e as Error).message}`); }
finally { if (answerBefore !== "UNANSWERED") sql(`set session_replication_role = replica; update money_payment_settings set trust_answer = '${answerBefore}', trust_answered_by = '${byBefore.replace(/'/g, "''")}', trust_answered_at = '${atBefore}' where firm_id = '${A}'`); await browser.close(); }

process.exit(summary() || failed ? 1 : 0);
