// FO-7s3r part 2 (R1.60 j_60 W4-W9 by screens; screens/R1.60/rules.md R6, R7, R9-R11, B7; AG-6-61 §5.4, §5.6, §5.11, §8;
// Lead 3's total due = amount + estimated tax, 7269055139 on #3681): a client's Money page lists their trust requests, and a
// Prepared deposit request offers Send, Edit amount and Don't send to a holder of agent/payment:record, walked in a browser on
// an isolated copy (never :4400) against the real routes (#4480, FO-7s3r part 1), with the database read underneath.
// Each line a pass and a fail:
//   L  Ada's page lists her deposit request "Prepared, waiting for you", CAD 1,000.00 + 130.00 = 1,130.00, with the three
//      actions for the Owner / a colleague without agent/payment:record (a Case Officer) reads the same row with no Send, Edit amount or Don't send;
//   B7 Send with the trust details empty shows "Add your trust payment details" and names Getting paid in plain text, no link (Lead 10 on #4837); the request
//      stays PREPARED with no number / (pass) the details filled, Send numbers it DR-… and the row reads Sent;
//   E  Edit amount stores CAD 1,200.00 + 156.00 and the row shows 1,356.00 / a typed "abc" is refused on the field and
//      nothing is stored;
//   D  Don't send with no reason is refused in the API's words and it stays PREPARED / with a reason, Cancelled, no number;
//   P  the request page offers the same three while PREPARED (and no "Cancel request…") / not to the Case Officer;
//   R17 Send on a retainer no longer signed shows the API's words and offers Don't send, stays PREPARED / that Don't send
//      with a reason cancels it, no number;
//   A  (review part 2 round 1, Important 1) after Send or Don't send, on the list and on the request page, the answer
//      stays once the row has refreshed and focus is on it (fails on dc5f87a63: the answer went with the row, focus on BODY);
//   K  keyboard only (Tab to Edit amount, Enter, type, Enter); then one line (not a pass/fail pair): axe-core 0 serious
//      on the page, the refusal, the dialogs and the request page at 1024 and 1440, no sideways scroll.
// Requests are prepared by the app itself: a retainer sent and signed on paper through FO-5's routes (as j_60 does).
// Stand-ins, said and not hidden: the firm's tax registration, province and trust details are written by SQL (Getting paid,
// FO-7s1 part 3, is not a screen on main), as j_60 does. Sample firm and figures only (Ontario 13 %: Sample; Unconfirmed: no
// accountant); legal readings Unconfirmed: no counsel. US$0, no model call; live AI off. Re-runnable. Run from prototype/:
//   zsh studio/tools/isolated.sh fo7s3r2 4561 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_fo7s3r_trust_request_list_browser.ts 4561 xr_studio_fo7s3r2
import "reflect-metadata";
import { createRequire } from "node:module";
import { randomUUID } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { chromium, type Locator, type Page } from "playwright";
import { seedSampleFirmsFrontOffice } from "../api/src/front-office/firm-seed.ts";
import { seedSampleFirms } from "../api/src/platform/seed-sample-firms.ts";
import { platformAuditWorkspaceId } from "../api/src/platform/audit/audit-event.ts";
import { EVERYONE_SEES_ALL, writeSetting } from "../api/src/platform/settings.ts";
import { client, recorder } from "./runtime/api.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const [PORT, DBNAME] = [Number(process.argv[2] ?? 4561), process.argv[3] ?? "xr_studio_fo7s3r2"];
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`;
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
/** The first value a query answers (psql's command tags are skipped). */
const sql = (q: string) => (rawSql(q) ?? "").split("\n").map((l) => l.trim()).find((l) => l && !/^(BEGIN|COMMIT|ROLLBACK|INSERT \d+ \d+|UPDATE \d+|DELETE \d+)$/.test(l)) ?? "";
type Ans = { status: number; body: any; text: string };   // eslint-disable-line @typescript-eslint/no-explicit-any -- API answers are read loosely, as in the other checks
const api = async (t: string | null, method: string, path: string, body?: unknown): Promise<Ans> => {
  const form = body instanceof FormData;
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { ...(t ? { authorization: `Bearer ${t}` } : {}), ...(body !== undefined && !form ? { "content-type": "application/json" } : {}) }, body: body === undefined ? undefined : form ? body : JSON.stringify(body) });
  const text = await r.text(); let b: unknown = null; try { b = JSON.parse(text); } catch { /* not JSON */ }
  return { status: r.status, body: b, text };
};
const run = `${Date.now().toString(36)}${randomUUID().slice(0, 4)}`;
const PDF = new Blob([Buffer.from("%PDF-1.4\n1 0 obj << /Type /Catalog >> endobj\n% Sample signed retainer (FO-7s3r), not a real signature\ntrailer << /Root 1 0 R >>\n%%EOF\n", "latin1")], { type: "application/pdf" });

// ------------------------------------------------------------------------------------------------ setup (Sample)
await api(null, "GET", "/platform/me");
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });
await seedSampleFirms(db);
const fo = await seedSampleFirmsFrontOffice(db);
const A = sql(`select id from platform_firm where key = 'sample-firm'`);
await writeSetting(db, { firmId: A, key: EVERYONE_SEES_ALL.key, value: true, by: "system:test", workspaceId: await platformAuditWorkspaceId(db as never) });
await db.$disconnect();
sql(`insert into money_payment_settings (firm_id, updated_by, updated_at) values ('${A}', 'seed:FO-7s3r', now()) on conflict (firm_id) do nothing`);
const detailsBefore = sql(`select coalesce(trust_details, '') from money_payment_settings where firm_id = '${A}'`);
sql(`update money_payment_settings set tax_registered = true, tax_number = coalesce(tax_number, '123456789RT0001'), trust_details = null where firm_id = '${A}'`);
sql(`update platform_firm set business_address = coalesce(business_address, '{}'::jsonb) || '{"province_state": "ON"}'::jsonb where id = '${A}'`);
const staffOf = (actor: string) => { const [id, email] = sql(`select id || '|' || email from platform_staff where actor_id = '${actor}' and firm_id = '${A}'`).split("|"); return { id, email }; };
const R = staffOf("user-R");
const CO = staffOf("user-O");   // a Case Officer: reads money (agent/invoice:show), never agent/payment:record
const coKeys = sql(`select string_agg(permission_key, ',' order by permission_key) from platform_role_permission where role::text = 'CASE_OFFICER' and permission_key in ('agent/invoice:show', 'agent/payment:record')`);
const signIn = async (email: string): Promise<string> => {
  const r = await api(null, "POST", "/platform/session/local", { firmKey: "sample-firm", email, secondStep: true });
  if (r.body?.token) return r.body.token as string;
  console.error(`STOP  local sign-in refused for ${email} (start the copy with PLATFORM_IDENTITY=local): ${r.text.slice(0, 300)}`); process.exit(2);
};
const tR = await signIn(R.email), tRO = await signIn(CO.email);
const ans = await api(tR, "PUT", "/front-office/money/trust/answer", { answer: "YES" });
let n = 0;
const prospect = (given: string) => {
  const name = `${given}${run}`, email = `fo7s3r.${++n}.${run}@example.com`;
  const pid = sql(`insert into fo_person (id, firm_id, given_names, family_name, email, created_by, updated_at) values (gen_random_uuid(), '${A}', '${name}', 'Sample', '${email}', 'seed:FO-7s3r', now()) returning id`);
  sql(`insert into fo_lead (id, firm_id, person_id, door, source, owner_staff_id, state, engaged_at, engaged_by, created_by, updated_at) values (gen_random_uuid(), '${A}', '${pid}', 'MANUAL', 'WEBSITE', '${R.id}', 'ENGAGED', now(), 'seed:FO-7s3r', 'seed:FO-7s3r', now())`);
  const id = sql(`insert into fo_prospect (id, firm_id, lead_id, type, stage_id, subject_person_id, primary_contact_person_id, owner_staff_id, created_by, updated_at)
    select gen_random_uuid(), '${A}', l.id, 'INDIVIDUAL', (select id from fo_stage where firm_id = '${A}' and pipeline = 'INDIVIDUAL' and key = 'ENGAGED'), '${pid}', '${pid}', '${R.id}', 'seed:FO-7s3r', now() from fo_lead l where l.person_id = '${pid}' returning id`);
  sql(`insert into fo_stage_move (firm_id, prospect_id, to_stage_id, cause, by_actor) select firm_id, id, stage_id, 'PERSON', 'seed:FO-7s3r' from fo_prospect where id = '${id}'`);
  return { id, pid, name: `${name} Sample` };
};
sql(`update fo_retainer_template set active = false where firm_id = '${A}'`);
const starter = await fetch(`${BASE}/api/front-office/retainer-templates/starter`, { headers: { authorization: `Bearer ${tR}` } });
const up = new FormData(); up.set("name", `Standard retainer FO-7s3r ${run}`); up.set("file", new Blob([await starter.arrayBuffer()]), "starter.docx");
const TPL = String((await api(tR, "POST", "/front-office/retainer-templates", up)).body?.id ?? "");
/** A new prospect's retainer (first row Deposit on signing CAD 1,000.00), sent and signed on paper: its PREPARED request. */
const prepared = async (given: string) => {
  const p = prospect(given);
  await api(tR, "POST", "/front-office/conflict-checks", { requestId: randomUUID(), prospectId: p.id, result: "NO_CONFLICT" });
  const d = await api(tR, "POST", `/front-office/prospects/${p.id}/retainers`, { templateId: TPL, fees: [{ label: "Deposit on signing", amountMinor: 100000, when: "ON_SIGNING" }, { label: "On filing", amountMinor: 50000, when: "WHEN_SUBMITTED" }] });
  if (d.body?.id) await api(tR, "POST", `/front-office/retainers/${d.body.id}/send`, { expectedVersion: 1 });
  const f = new FormData(); f.set("file", PDF, "signed.pdf"); f.set("reason", "Signed at the office (Sample)"); f.set("expectedVersion", "1");
  if (d.body?.id) await api(tR, "POST", `/front-office/retainers/${d.body.id}/signed-offline`, f);
  const q = sql(`select coalesce((select q.id::text from money_trust_request q join fo_retainer_version v on v.id = q.retainer_version_id where v.retainer_id = '${d.body?.id ?? randomUUID()}'), '')`);
  return { ...p, q };
};
const ada = await prepared("Ada"), ben = await prepared("Ben"), cy = await prepared("Cy"), dee = await prepared("Dee"), eve = await prepared("Eve"), fay = await prepared("Fay");
const state = (q: string) => sql(`select coalesce(number, 'none') || ':' || (sent_at is not null)::text || ':' || (cancelled_at is not null)::text || ':' || amount_minor || ':' || coalesce(estimated_tax_minor::text, '-') from money_trust_request where id = '${q}'`);
ok("FO-7s3r p2 setup: trust Yes, tax registered (Ontario, Sample), trust details empty; a Case Officer holds agent/invoice:show and not agent/payment:record; Ada, Ben, Cy and Dee each have one PREPARED deposit request, CAD 1,000.00 + 130.00, no number",
  coKeys === "agent/invoice:show" && ans.status === 200 && fo.failed.length === 0 && !!TPL && [ada, ben, cy, dee].every((x) => !!x.q && state(x.q) === "none:false:false:100000:13000"), [coKeys, ans.status, TPL, state(ada.q), state(ben.q), state(cy.q)]);

// ------------------------------------------------------------------------------------------------ the browser
const browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
const errs: string[] = [];
const tab = async (token: string, width = 1440) => {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1, colorScheme: "light", reducedMotion: "reduce" });
  await ctx.addInitScript((t) => { sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: t, expiresAt: Date.now() + 3_600_000 })); }, token);
  const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(e.message));
  return p;
};
const partyPage = async (p: Page, pid: string) => { await p.goto(`${BASE}/money/parties/person/${pid}`); await p.locator("[data-trust-requests] table, [data-requests-empty], [data-requests-error], [data-party-missing]").first().waitFor({ timeout: 60_000 }); };
const requestPage = async (p: Page, q: string) => { await p.goto(`${BASE}/money/trust/requests/${q}`); await p.locator("[data-request-status], [data-request-missing]").first().waitFor({ timeout: 60_000 }); };
const row = (p: Page, q: string) => p.locator("tr", { has: p.locator(`[data-prepared-actions="${q}"], a[href$="${q}"]`) }).first();
const rowText = async (p: Page, q: string) => (await row(p, q).innerText().catch(() => "")).replace(/\s+/g, " ");
const serious = async (p: Page, scope = "main") => (await p.waitForTimeout(300), await new AxeBuilder({ page: p }).include(scope).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations
  .filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes[0]?.target}`);
const sideways = (p: Page) => p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
const reach = async (p: Page, target: Locator, max = 120) => {
  for (let i = 0; i < max; i++) { if (await target.evaluate((el) => el === document.activeElement).catch(() => false)) return true; await p.keyboard.press("Tab"); }
  return false;
};
const dialog = (p: Page) => p.locator('[role="dialog"]');
const until = async (f: () => boolean | Promise<boolean>, ms = 10_000) => { for (const t = Date.now(); Date.now() - t < ms; await new Promise((r) => setTimeout(r, 250))) if (await f()) return true; return false; };
const axeAll: string[] = [];
/** Review part 2 round 1, Important 1: the answer stays on the page after the refresh, and focus is on it. */
const kept = async (p: Page, q: string, re: RegExp) => {
  // Review round 2, N2: wait for the refreshed read (the request's actions gone), never a fixed time.
  await until(async () => await p.locator(`[data-prepared-actions="${q}"]`).count() === 0, 15_000);
  const line = (await p.locator("[data-prepared-said]").first().innerText().catch(() => "")).replace(/\s+/g, " ");
  const focus = await p.evaluate(() => { const a = document.activeElement; return a?.getAttribute("role") === "status" && !!a.querySelector("[data-prepared-said]") ? "answer" : a?.tagName ?? "none"; });
  return { ok: re.test(line) && focus === "answer", line, focus };
};

let failed = 0;
try {
  // ---------------------------------------------------------------------------------------------- L: the list
  const po = await tab(tR);
  await partyPage(po, ada.pid);
  const adaRow = await rowText(po, ada.q);
  const acts = (p: Page, q: string) => p.locator(`[data-prepared-actions="${q}"] button`);
  ok("FO-7s3r p2 L pass (j_60 W4): Ada's Money page lists her deposit request, Prepared, waiting for you, CAD 1,000.00 + 130.00 = 1,130.00, with Send, Edit amount and Don't send",
    /Deposit request \(not sent\)/.test(adaRow) && /Prepared, waiting for you/.test(adaRow) && /CAD 1,000\.00/.test(adaRow) && /CAD 130\.00/.test(adaRow) && /CAD 1,130\.00/.test(adaRow)
    && JSON.stringify(await acts(po, ada.q).allInnerTexts()) === JSON.stringify(["Send", "Edit amount…", "Don't send…"]), adaRow);
  axeAll.push(...(await serious(po)).map((x) => `party-1440: ${x}`));
  // QA-846 (MINOR-BATCH-S7): at 400 px Send, Edit amount and Don't send are all inside the table's visible box (none past
  // its edge, reachable only by scrolling the table sideways), and there is one set of them.
  {
    const narrow = await tab(tR, 400); await partyPage(narrow, ada.pid);
    const seen = await narrow.locator(`[data-prepared-actions="${ada.q}"] button`).evaluateAll((bs) => bs.map((b) => {
      const box = b.closest('[role="region"]')!.getBoundingClientRect(), r = b.getBoundingClientRect();
      return { t: (b as HTMLElement).innerText, inside: r.width > 0 && r.left >= box.left - 1 && r.right <= box.right + 1 && r.right <= window.innerWidth };
    }));
    ok("FO-7s3r QA-846 pass: at 400 px Ada's three actions show inside the table's visible box, one set only",
      JSON.stringify(seen.map((x) => x.t)) === JSON.stringify(["Send", "Edit amount…", "Don't send…"]) && seen.every((x) => x.inside) && await narrow.locator(`[data-prepared-actions="${ada.q}"]`).count() === 1, seen);
    // Breaker m3 (round 1): between 768 and 900 px (where round 1 put the actions in their own column) they stay in view.
    const mid: unknown[] = [];
    for (const w of [768, 820, 900]) {
      await narrow.setViewportSize({ width: w, height: 900 }); await narrow.waitForTimeout(400);
      const at = await narrow.locator(`[data-prepared-actions="${ada.q}"] button`).evaluateAll((bs) => bs.map((b) => { const box = b.closest('[role="region"]')!.getBoundingClientRect(), r = b.getBoundingClientRect(); return r.width > 0 && r.left >= box.left - 1 && r.right <= box.right + 1 && r.right <= window.innerWidth; }));
      if (at.length !== 3 || !at.every(Boolean)) mid.push({ w, at });
    }
    await narrow.setViewportSize({ width: 400, height: 900 }); await narrow.waitForTimeout(400);
    ok("FO-7s3r QA-846 breaker m3: at 768, 820 and 900 px Ada's three actions are inside the table's visible box", mid.length === 0, mid);
    // Review I1 (round 1): a width change across 768 px (a phone turned, a window zoomed) keeps an open Edit amount dialog
    // and its typed value; nothing is remounted.
    await narrow.locator(`[data-prepared-actions="${ada.q}"] [data-action="EDIT_AMOUNT"]`).click();
    await narrow.locator("[data-edit-amount]").waitFor({ timeout: 15_000 }); await narrow.locator("[data-edit-amount]").fill("1500.00");
    await narrow.setViewportSize({ width: 1024, height: 900 }); await narrow.waitForTimeout(600);
    const kept1024 = (await dialog(narrow).count()) === 1 && (await narrow.locator("[data-edit-amount]").inputValue().catch(() => "")) === "1500.00";
    await narrow.setViewportSize({ width: 400, height: 900 }); await narrow.waitForTimeout(600);
    const kept400 = (await dialog(narrow).count()) === 1 && (await narrow.locator("[data-edit-amount]").inputValue().catch(() => "")) === "1500.00";
    ok("FO-7s3r QA-846 review I1: 400 → 1024 → 400 px with Edit amount open and 1500.00 typed: the dialog stays open with 1500.00 (nothing saved)", kept1024 && kept400, { kept1024, kept400 });
    await narrow.context().close();
  }
  const pr = await tab(tRO);
  await partyPage(pr, ada.pid);
  const roRow = await rowText(pr, ada.q);
  ok("FO-7s3r p2 L fail (R9): a colleague without agent/payment:record (a Case Officer) reads the same row and sees no Send, Edit amount or Don't send",
    /Prepared, waiting for you/.test(roRow) && /CAD 1,130\.00/.test(roRow) && await pr.locator("[data-prepared-actions]").count() === 0 && await pr.getByRole("button", { name: /^(Send|Edit amount|Don.t send)/ }).count() === 0, roRow);

  // ---------------------------------------------------------------------------------------------- B7: Send with no trust details
  await acts(po, ada.q).filter({ hasText: /^Send$/ }).click();
  const refused = po.locator(`[data-prepared-actions="${ada.q}"] [data-prepared-refused]`);
  await refused.waitFor({ timeout: 15_000 }).catch(() => {});
  // Lead 10 on #4837: Getting paid in plain text, no link, until FO-7s1 part 3 builds /money/settings/getting-paid.
  const notice = po.locator(`[data-prepared-actions="${ada.q}"] [role="status"]`).filter({ has: refused });
  const gp = (await po.locator(`[data-prepared-actions="${ada.q}"] [data-getting-paid]`).innerText().catch(() => "")).trim(), links = await notice.locator("a").count();
  ok("FO-7s3r p2 B7 fail (R7): Send with the trust details empty shows \"Add your trust payment details\" and names Getting paid in plain text, no link (Lead 10: no link to a page not built yet), and the request stays PREPARED with no number",
    /Add your trust payment details/.test(await refused.innerText().catch(() => "")) && await refused.getAttribute("data-prepared-refused") === "NO_TRUST_DETAILS"
    && /Getting paid/.test(gp) && links === 0 && state(ada.q) === "none:false:false:100000:13000", [await refused.innerText().catch(() => ""), gp, links, state(ada.q)]);
  axeAll.push(...(await serious(po)).map((x) => `party-refused: ${x}`));

  // ---------------------------------------------------------------------------------------------- E: Edit amount
  await acts(po, ada.q).filter({ hasText: "Edit amount" }).click();
  await po.locator("[data-edit-amount]").waitFor();
  axeAll.push(...(await serious(po, '[role="dialog"]')).map((x) => `edit-dialog: ${x}`));
  await po.locator("[data-edit-amount]").fill("abc"); await po.locator("[data-edit-submit]").click();
  const amountErr = (await dialog(po).innerText().catch(() => "")).replace(/\s+/g, " ");
  ok("FO-7s3r p2 E fail: \"abc\" as the deposit is refused on the field in words and nothing is stored", /Write the amount|Enter an amount/.test(amountErr) && state(ada.q) === "none:false:false:100000:13000", [amountErr.slice(0, 200), state(ada.q)]);
  await po.locator("[data-edit-amount]").fill("1,200.00"); await po.locator("[data-edit-tax]").fill("156.00"); await po.locator("[data-edit-submit]").click();
  await dialog(po).waitFor({ state: "detached", timeout: 15_000 }).catch(() => {});
  const edited = await until(async () => /CAD 1,356\.00/.test(await rowText(po, ada.q)));
  ok("FO-7s3r p2 E pass (R10): Edit amount stores CAD 1,200.00 + 156.00 and the row shows the total CAD 1,356.00, still Prepared",
    edited && state(ada.q) === "none:false:false:120000:15600" && /Prepared, waiting for you/.test(await rowText(po, ada.q)), [state(ada.q), await rowText(po, ada.q)]);

  // ---------------------------------------------------------------------------------------------- Send with the details filled
  sql(`update money_payment_settings set trust_details = 'Trust account (Sample FO-7s3r): transit 00011, institution 001, account 1234567' where firm_id = '${A}'`);
  await acts(po, ada.q).filter({ hasText: /^Send$/ }).click();
  const sentOk = await until(async () => /^DR-\d+:true:false:120000:15600$/.test(state(ada.q)) && /Sent/.test(await rowText(po, ada.q)), 15_000);
  const num = state(ada.q).split(":")[0];
  ok("FO-7s3r p2 B7 pass (B5): with the trust details filled, Send numbers it and the row reads Sent with its DR- number and no actions",
    sentOk && (await rowText(po, ada.q)).includes(num) && await po.locator(`[data-prepared-actions="${ada.q}"]`).count() === 0, [state(ada.q), await rowText(po, ada.q)]);
  const sentKept = await kept(po, ada.q, new RegExp(`Sent as ${num}: CAD 1,356\\.00\\. Emailed to`));
  ok("FO-7s3r p2 A pass (review round 1, Important 1): after Send the answer \"Sent as DR-…, emailed\" stays on the page once the row has refreshed, and focus is on it (never the page's body)", sentKept.ok, sentKept);

  // ---------------------------------------------------------------------------------------------- D: Don't send
  await partyPage(po, ben.pid);
  await acts(po, ben.q).filter({ hasText: "Don't send" }).click();
  await po.locator("[data-dont-send-reason]").waitFor();
  axeAll.push(...(await serious(po, '[role="dialog"]')).map((x) => `dont-send-dialog: ${x}`));
  await po.locator("[data-dont-send-submit]").click();
  const noReason = await until(async () => /This is required|reason is needed/i.test(await po.locator("[data-dont-send-reason]").locator("xpath=ancestor::*[2]").innerText().catch(() => "")));
  ok("FO-7s3r p2 D fail (R11): Don't send with no reason is refused in the API's words on the field, and the request stays PREPARED",
    noReason && state(ben.q) === "none:false:false:100000:13000", [(await dialog(po).innerText().catch(() => "")).slice(0, 200), state(ben.q)]);
  await po.locator("[data-dont-send-reason]").fill("The client will pay at the first meeting (Sample)"); await po.locator("[data-dont-send-submit]").click();
  const dontOk = await until(async () => state(ben.q) === "none:false:true:100000:13000" && /Cancelled/.test(await rowText(po, ben.q)));
  ok("FO-7s3r p2 D pass (R11): with a reason, the row reads Cancelled with no number, and no action is left on it",
    dontOk && /Deposit request \(not sent\)/.test(await rowText(po, ben.q)) && await po.locator(`[data-prepared-actions="${ben.q}"]`).count() === 0, [state(ben.q), await rowText(po, ben.q)]);
  const dontKept = await kept(po, ben.q, /^Not sent: .*cancelled, with no number/);
  ok("FO-7s3r p2 A pass (review round 1, Important 1): after Don't send the answer stays on the page and focus is on it, not on the page's body", dontKept.ok, dontKept);

  // ---------------------------------------------------------------------------------------------- R17: no longer signed
  // Stand-in (as check_r160_deposit_send's contract case): Dee's retainer is withdrawn by SQL, the state R17 reads
  // (AG-05's "Marked signed by mistake" has no route on main, gap G5).
  sql(`set session_replication_role = replica; update fo_retainer set status = 'WITHDRAWN', withdrawn_reason = 'Sample: R17 check', withdrawn_at = now(), withdrawn_by = 'seed:FO-7s3r', offline_at = null, offline_reason = null, offline_by = null, offline_file_key = null, offline_file_sha256 = null where id = (select v.retainer_id from fo_retainer_version v join money_trust_request q on q.retainer_version_id = v.id where q.id = '${dee.q}')`);
  await partyPage(po, dee.pid);
  await acts(po, dee.q).filter({ hasText: /^Send$/ }).click();
  const r17 = po.locator(`[data-prepared-actions="${dee.q}"] [data-prepared-refused]`);
  await r17.waitFor({ timeout: 15_000 }).catch(() => {});
  ok("FO-7s3r p2 R17 fail: Send on a retainer no longer signed shows the API's words and offers Don't send; the request stays PREPARED with no number",
    /This retainer is no longer signed/.test(await r17.innerText().catch(() => "")) && await r17.getAttribute("data-prepared-refused").catch(() => null) === "RETAINER_NOT_SIGNED"
    && await po.locator(`[data-prepared-actions="${dee.q}"] [data-refused-dont-send]`).count() === 1 && state(dee.q) === "none:false:false:100000:13000", [await r17.innerText().catch(() => ""), state(dee.q)]);
  await po.locator(`[data-prepared-actions="${dee.q}"] [data-refused-dont-send]`).click();
  await po.locator("[data-dont-send-reason]").fill("The retainer was withdrawn (Sample)"); await po.locator("[data-dont-send-submit]").click();
  const r17Done = await until(async () => state(dee.q) === "none:false:true:100000:13000" && /Cancelled/.test(await rowText(po, dee.q)));
  ok("FO-7s3r p2 R17 pass: the refusal's Don't send opens the reason dialog, and with a reason the request reads Cancelled with no number", r17Done, [state(dee.q), await rowText(po, dee.q)]);

  // ---------------------------------------------------------------------------------------------- P: the request page
  await requestPage(po, cy.q);
  const page = (await po.locator("main").innerText()).replace(/\s+/g, " ");
  ok("FO-7s3r p2 P pass: Cy's request page, while PREPARED, offers Send, Edit amount and Don't send (no \"Cancel request…\"), with the estimated tax and total due",
    JSON.stringify(await acts(po, cy.q).allInnerTexts()) === JSON.stringify(["Send", "Edit amount…", "Don't send…"]) && await po.locator('[data-action="CANCEL_REQUEST"]').count() === 0
    && /Prepared, waiting for you/.test(page) && /CAD 130\.00/.test(page) && /CAD 1,130\.00/.test(page), page.slice(0, 300));
  axeAll.push(...(await serious(po)).map((x) => `request-1440: ${x}`));
  await requestPage(pr, cy.q);
  ok("FO-7s3r p2 P fail (R9): the Case Officer reads Cy's request with no Send, Edit amount or Don't send",
    /Prepared, waiting for you/.test(await pr.locator("main").innerText()) && await pr.locator("[data-prepared-actions]").count() === 0);

  // ---------------------------------------------------------------------------------------------- K: keyboard, axe, widths
  const pk = await tab(tR, 1024);
  await partyPage(pk, cy.pid);
  const editBtn = pk.locator(`[data-prepared-actions="${cy.q}"] [data-action="EDIT_AMOUNT"]`);
  const reached = await reach(pk, editBtn);
  if (reached) { await pk.keyboard.press("Enter"); await pk.locator("[data-edit-amount]").waitFor({ timeout: 5_000 }).catch(() => {}); }
  const focusIn = await pk.evaluate(() => !!document.activeElement?.closest('[role="dialog"]'));
  if (focusIn) { await pk.keyboard.press("Control+A"); await pk.keyboard.type("1,100.00"); await pk.keyboard.press("Enter"); }
  const kSaved = await until(() => state(cy.q) === "none:false:false:110000:13000");
  ok("FO-7s3r p2 K pass: keyboard only, Tab reaches Edit amount, Enter opens the dialog with focus in it, typing and Enter save CAD 1,100.00", reached && focusIn && kSaved, { reached, focusIn, state: state(cy.q) });
  axeAll.push(...(await serious(pk)).map((x) => `party-1024: ${x}`));
  const wide = await sideways(pk) || await sideways(po);
  // The request page's own Send (Cy, now CAD 1,100.00 + 130.00): its answer stays there too (review round 1, Important 1).
  await requestPage(po, cy.q);
  // Fresh review of part 2, Important 1: a colleague changes the amount after this page was read (CAD 1,230.00 shown);
  // the answer says what was sent, the server's figure, never the page's old one.
  sql(`update money_trust_request set amount_minor = 120000, estimated_tax_minor = 15600 where id = '${cy.q}'`);
  await acts(po, cy.q).filter({ hasText: /^Send$/ }).click();
  await until(() => /^DR-\d+:true/.test(state(cy.q)), 15_000);
  const pageKept = await kept(po, cy.q, /^Sent as DR-\d+: CAD 1,356\.00\./);
  ok("FO-7s3r p2 A pass (request page): after Send there, the answer stays once the page has read Sent, and focus is on it",
    pageKept.ok && /Sent/.test(await po.locator("[data-request-status]").innerText()), pageKept);
  ok("FO-7s3r p2 S fail (fresh review, Important 1): with the amount changed by a colleague after the page was read (CAD 1,230.00 shown), the Sent answer names the total sent, CAD 1,356.00, never the old one",
    /CAD 1,356\.00/.test(pageKept.line) && !/CAD 1,230\.00/.test(pageKept.line) && state(cy.q).endsWith(":120000:15600"), [pageKept.line, state(cy.q)]);
  // QA-845: a stale tab. Eve's request is cancelled elsewhere (Don't send in another tab, here its route); Send on this
  // page's old row gets 409 CANCELLED, and its words stay on the page once the row has refreshed to Cancelled.
  await partyPage(po, eve.pid);
  const elsewhere = await api(tR, "POST", `/front-office/money/trust/requests/${eve.q}/cancel`, { reason: "Not needed after all (Sample)" });
  await acts(po, eve.q).filter({ hasText: /^Send$/ }).click();
  const staleKept = await kept(po, eve.q, /is cancelled: it is not sent\. Nothing was changed\./);
  ok("QA-845 fail (stale tab): Send on a request cancelled in another tab says the API's words, which stay once the row reads Cancelled, focus on them; nothing sent, no number",
    elsewhere.status === 200 && staleKept.ok && await po.locator('[data-prepared-said="warn"]').count() === 1 && state(eve.q).startsWith("none:false:true"), [elsewhere.status, staleKept, state(eve.q)]);
  // QA-845 break B1: Fay's request is sent from another tab; Don't send on this page's old row must not cancel it (it
  // has a number and the client was emailed), and the page says why.
  await partyPage(po, fay.pid);
  const sentElsewhere = await api(tR, "POST", `/front-office/money/trust/requests/${fay.q}/send`, {});
  await acts(po, fay.q).filter({ hasText: /^Don.t send/ }).click();
  await po.locator("[data-dont-send-reason]").waitFor();
  await po.locator("[data-dont-send-reason]").fill("Not needed after all (Sample)"); await po.locator("[data-dont-send-submit]").click();
  const sentKeptWords = await kept(po, fay.q, /is already sent, so Don't send no longer applies and it was not cancelled\./);
  ok("QA-845 fail (break B1): Don't send in a stale tab on a request sent meanwhile cancels nothing (it stays sent, with its number) and says so, as a warning, focus on it",
    sentElsewhere.status === 200 && sentKeptWords.ok && /^DR-\d+:true:false/.test(state(fay.q)) && await po.locator('[data-prepared-said="warn"]').count() === 1, [sentElsewhere.status, sentKeptWords, state(fay.q)]);
  ok("FO-7s3r p2 K (axe and widths): axe-core finds no serious or critical issue on the page, the refusal, both dialogs and the request page (1024 and 1440), and nothing scrolls sideways",
    axeAll.length === 0 && !wide, { axeAll, wide });
  ok("FO-7s3r p2 K: no script error on any page", errs.length === 0, errs.slice(0, 3));
} catch (e) {
  failed++; console.log(`FAIL  FO-7s3r p2 stopped: ${(e as Error).stack?.slice(0, 600)}`);
} finally {
  sql(`update money_payment_settings set trust_details = ${detailsBefore ? `'${detailsBefore.replace(/'/g, "''")}'` : "null"} where firm_id = '${A}'`);
  await browser.close();
}
process.exit(summary() || failed ? 1 : 0);
