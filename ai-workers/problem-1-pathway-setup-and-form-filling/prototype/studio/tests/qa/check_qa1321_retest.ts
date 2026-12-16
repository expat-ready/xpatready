// qa retest of QA-1321 (16 Dec, after #7364 QA1321-INVOICE-CASE): walked as a person on an isolated copy reset with the golden
// copy (tools/demo-golden.sh), never :4400, live AI off, US$0. CP1-STILLNEEDED's Sample family gives Client A a portal login.
//   r1 (API)  the representative's POST /front-office/money/invoices with caseId answers 2xx and carries the case;
//             money_invoice.case_id holds it (read in the database).
//   r2 (screens) a second draft made without a case: the representative opens it on Money › invoice, chooses the case in
//             the "Case" list (mouse, as a person) and presses Save case; the page says it is saved; case_id holds it.
//   r3        both drafts get a Sample fee line and are issued through the firm's routes (issuing by screens is GJ4/GJ6's).
//   r4 (screens) Client A signs in on the portal: Home's To do shows "Pay Invoice INV-…" for each, with the amount; Pay
//             opens the no-login pay page for the same number.
//   r5        no money_invoice row was given its case by SQL (every walked invoice's case came by route or screen; audit lines read).
// Run from prototype/: zsh studio/tools/isolated.sh qa_r1321 4478 start --ttl 60 PLATFORM_IDENTITY=local AI_LIVE=off && trap '…stop' EXIT
//   && bash studio/tools/demo-golden.sh 4478 && tsx studio/tests/qa/check_qa1321_retest.ts 4478 xr_studio_qa_r1321
import { join } from "node:path";
import { chromium, type Page } from "playwright";
import launchLib from "../../acceptance/lib/launch-options.cjs";
import { recorder } from "../runtime/api.ts";
import { cp1Family, REP } from "../runtime/cp1-family.ts";
import { moneyVisible } from "../lib/money-visible.ts";

const PORT = Number(process.argv[2] ?? 4478), DBNAME = process.argv[3] ?? "xr_studio_qa_r1321";
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const SHOTS = process.env.QA_SHOTS ?? "/tmp", M = "/front-office/money/invoices";
const { ok, summary } = recorder();
const errs: string[] = [];
const browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
try {
  const F = await cp1Family(PORT, DBNAME, "r1321");
  const { caseId, A, api, sql, run } = F;
  const BASE = `http://localhost:${PORT}`, email = `client.cp1sn.${run}@example.com`;
  const golden = sql(`select count(*) from runtime_case`);
  ok("setup: the golden copy's cases are there and the Sample family is added (Client A invited, password set)", Number(golden) > 1 && !!caseId && !!A.token, { cases: golden });
  const TR = (await api(null, "POST", "/platform/session/local", { firmKey: "sample-firm", actorId: REP, secondStep: true })).body?.token as string;
  await api(TR, "PUT", `/platform/cases/${caseId}/portal-switch`, { on: true });
  const firm = sql(`select id from platform_firm where key = 'sample-firm'`);
  sql(`insert into money_payment_settings (firm_id, updated_by, updated_at) values ('${firm}', 'seed:qa-r1321', now()) on conflict (firm_id) do nothing`);
  const person = sql(`select cc.fo_person_id from case_client cc join runtime_case k on k.client_id = cc.id where k.id = '${caseId}'`);
  moneyVisible((q) => sql(q), firm, "person", person);
  const label = sql(`select case_number from runtime_case where id = '${caseId}'`);
  const stored = (id: string) => sql(`select coalesce(case_id::text, '') from money_invoice where id = '${id}'`);

  // r1 API
  const probe = await api(TR, "POST", M, { personId: person, currency: "CAD", caseId });
  const D1 = String(probe.body?.id ?? "");
  console.log(`API ANSWER r1: HTTP ${probe.status} ${probe.text.slice(0, 600)}`);
  console.log(`DB r1: money_invoice ${D1} case_id = ${D1 ? stored(D1) || "(null)" : "-"}; the case = ${caseId} (${label})`);
  const got = D1 ? await api(TR, "GET", `${M}/${D1}`) : { status: 0, body: null, text: "" };
  console.log(`API ANSWER r1 GET: HTTP ${got.status} caseId=${String(got.body?.caseId ?? "(absent)")} caseLabel=${String(got.body?.caseLabel ?? "(absent)")}`);
  ok("QA-1321 r1 (API): POST …/money/invoices {personId, currency:CAD, caseId} answers 201 and money_invoice.case_id holds the case",
    probe.status === 201 && !!D1 && stored(D1) === caseId, { status: probe.status, stored: D1 ? stored(D1) : "" });
  ok("QA-1321 r1 (API): GET …/money/invoices/:id reads the case back (caseId, caseLabel)", got.status === 200 && got.body?.caseId === caseId && got.body?.caseLabel === label, { caseId: got.body?.caseId, caseLabel: got.body?.caseLabel });
  console.log(`NOTE r1: the POST answer ${JSON.stringify(probe.body).includes(caseId) ? "includes" : "does not include"} the case (the draft view has no caseId field)`);
  const bad = await api(TR, "POST", M, { personId: person, currency: "CAD", caseId: "00000000-0000-0000-0000-000000000000" });
  ok("QA-1321 r1 (API, wrong case): a case that is not the client's is refused, nothing stored for it", bad.status >= 400 && bad.status < 500, { status: bad.status, answer: bad.text.slice(0, 200) });

  // r2 screens
  const d2 = await api(TR, "POST", M, { personId: person, currency: "CAD" }), D2 = String(d2.body?.id ?? "");
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, reducedMotion: "reduce" });
  await ctx.addInitScript((t) => { sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: t, expiresAt: Date.now() + 3_600_000 })); }, TR);
  const s = await ctx.newPage(); s.on("pageerror", (e) => errs.push(e.message));
  await s.goto(`${BASE}/money/invoices/${D2}`); await s.locator("[data-invoice-number]").waitFor({ timeout: 60_000 });
  const sel = s.getByLabel("Case", { exact: true }); await sel.waitFor({ timeout: 30_000 });
  const opts = await sel.locator("option").allInnerTexts();
  await s.screenshot({ path: join(SHOTS, "r1321-r2-draft-no-case.png"), fullPage: true });
  await sel.selectOption({ label });
  ok("QA-1321 r2 (screens): choosing the case alone saves nothing", stored(D2) === "", { opts });
  await s.getByRole("button", { name: "Save case" }).click();
  await s.waitForFunction(() => /^Saved/.test(document.querySelector("[data-case-done]")?.textContent ?? ""), undefined, { timeout: 30_000 }).catch(() => undefined);
  const said = await s.locator("[data-case-done]").innerText().catch(() => "");
  await s.screenshot({ path: join(SHOTS, "r1321-r2-draft-case-saved.png"), fullPage: true });
  console.log(`DB r2: money_invoice ${D2} case_id = ${stored(D2) || "(null)"}`);
  ok("QA-1321 r2 (screens): the draft page's Case list offers the client's case; Save case says it is saved; money_invoice.case_id holds it",
    opts.includes(label) && said === `Saved: this draft is for case ${label}.` && stored(D2) === caseId, { opts, said, stored: stored(D2) });

  // r3 issue
  const nums: Record<string, string> = {};
  for (const [id, cents] of [[D1, 138500], [D2, 52000]] as const) {
    await api(TR, "POST", `${M}/${id}/lines`, { kind: "FEE", description: "Professional fee: application review (Sample)", unitMinor: cents });
    const iss = await api(TR, "POST", `${M}/${id}/issue`); nums[id] = String((iss.body?.invoice as { number?: string } | undefined)?.number ?? "");
  }
  ok("QA-1321 r3: both drafts issued (INV-…) and still carry the case", /^INV-/.test(nums[D1]!) && /^INV-/.test(nums[D2]!) && stored(D1) === caseId && stored(D2) === caseId, nums);

  // r4 portal by screens
  const c = await (await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, reducedMotion: "reduce" })).newPage(); c.on("pageerror", (e) => errs.push(e.message));
  await c.goto(`${BASE}/portal/sample-firm/sign-in`);
  await c.getByLabel("Email", { exact: true }).fill(email); await c.getByLabel("Password", { exact: true }).fill("a sample twelve");
  await c.locator("[data-portal-submit]").click();
  await c.waitForURL((u) => u.pathname === "/portal/sample-firm", { timeout: 30_000 }).catch(() => undefined);
  const row1 = c.locator(`[data-portal-todo="${caseId}~pay:${D1}"]`), row2 = c.locator(`[data-portal-todo="${caseId}~pay:${D2}"]`);
  await row1.waitFor({ timeout: 60_000 }).catch(() => undefined);
  const t1 = (await row1.innerText().catch(() => "")).replace(/\s+/g, " "), t2 = (await row2.innerText().catch(() => "")).replace(/\s+/g, " ");
  await c.screenshot({ path: join(SHOTS, "r1321-r4-portal-home-pay.png"), fullPage: true });
  ok("QA-1321 r4 (screens): Client A's portal Home shows \"Pay Invoice <number>\" with the amount due for the API-made draft (CAD 1,385.00)",
    t1.includes(`Pay Invoice ${nums[D1]}`) && t1.includes("Amount due CAD 1,385.00"), t1);
  ok("QA-1321 r4 (screens): … and for the draft whose case was chosen on screen (CAD 520.00)", t2.includes(`Pay Invoice ${nums[D2]}`) && t2.includes("Amount due CAD 520.00"), t2);
  await row1.locator("[data-todo-door=pay]").click();
  await c.waitForURL(/\/money\/pay\//, { timeout: 30_000 }).catch(() => undefined); await c.locator("[data-pay-number]").waitFor({ timeout: 30_000 }).catch(() => undefined);
  await c.screenshot({ path: join(SHOTS, "r1321-r4-pay-page.png"), fullPage: true });
  ok("QA-1321 r4 (screens): Pay opens the no-login pay page for the same invoice and amount", (await c.locator("[data-pay-number]").textContent().catch(() => "")) === nums[D1] && (await c.locator("[data-pay-due]").textContent().catch(() => "")) === "CAD 1,385.00" && (await c.locator("input[type=password]").count()) === 0);

  // r5 underneath: audit lines, and no SQL workaround in this walk
  const audits = sql(`select count(*) from audit_event where action = 'invoice.case_changed' and entity_key = '${D2}' and summary = 'Case of a draft invoice set.'`);
  console.log(`DB r5: case-set audit lines for ${D2}: ${audits}`);
  ok("QA-1321 r5: the screen's save left its audit line (\"Case of a draft invoice set.\"); this walk sets no case by SQL", Number(audits) >= 1, audits);
  ok("no page error", errs.length === 0, errs.slice(0, 3));
} catch (e) { ok("the walk ran to the end", false, String(e).slice(0, 400)); }
finally { await browser.close(); }
process.exit(summary() ? 1 : 0);
