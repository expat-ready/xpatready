// qa capability R1.60 (4 Dec, cloud qa, after FO-7s3r part 2 #4837): what check_fo7s3r_trust_request_list_browser.ts and
// j_60 do not try, by the client's Money page as a person (the Owner, agent/payment:record) and underneath:
//   V  Edit amount: empty, "-5", "0.00", three decimals, too large, a bad tax: each refused on its own field, nothing stored;
//      Keep it stores nothing; the API refuses the same shapes (Problem Details, no 500) and a Case Officer (403), no token (401);
//   U  Don't send with a non-English reason keeps it exactly as typed; a reason of spaces only is refused;
//   D  a double click on Send gives one DR- number, one sent audit line;
//   T  two tabs: tab 2 cancels, tab 1 (stale) then clicks Send and Edit amount: refused in plain words, nothing changes;
//   R  reload with the Edit dialog open and typed: nothing stored;
//   W  400 px and 720 px (1440 at 200 % zoom): no sideways scroll, all three actions visible; axe at 400.
// Setup copied from check_fo7s3r_trust_request_list_browser.ts (Sample; SQL stand-ins said there). US$0, live AI off.
// Run from prototype/: zsh studio/tools/isolated.sh qa60x 4472 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/qa/qa_r160_explore.ts 4472 xr_studio_qa60x
import { createRequire } from "node:module";
import { randomUUID } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { chromium, type Page } from "playwright";
import { seedSampleFirmsFrontOffice } from "../../api/src/front-office/firm-seed.ts";
import { seedSampleFirms } from "../../api/src/platform/seed-sample-firms.ts";
import { platformAuditWorkspaceId } from "../../api/src/platform/audit/audit-event.ts";
import { EVERYONE_SEES_ALL, writeSetting } from "../../api/src/platform/settings.ts";
import { client, recorder } from "../runtime/api.ts";
import launchLib from "../../acceptance/lib/launch-options.cjs";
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
await seedSampleFirmsFrontOffice(db);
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
const state = (q: string) => sql(`select coalesce(number, 'none') || ':' || (sent_at is not null)::text || ':' || (cancelled_at is not null)::text || ':' || amount_minor || ':' || coalesce(estimated_tax_minor::text, '-') from money_trust_request where id = '${q}'`);
const ada = await prepared("Ada"), ben = await prepared("Ben"), cy = await prepared("Cy"), dee = await prepared("Dee"), eve = await prepared("Eve");
ok("qa R1.60 setup: five PREPARED deposit requests, CAD 1,000.00 + 130.00, no number; the Case Officer has no agent/payment:record", coKeys === "agent/invoice:show" && ans.status === 200 && [ada, ben, cy, dee, eve].every((x) => !!x.q && state(x.q) === "none:false:false:100000:13000"), [coKeys, state(ada.q)]);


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
const row = (p: Page, q: string) => p.locator("tr", { has: p.locator(`[data-prepared-actions="${q}"], a[href$="${q}"]`) }).first();
const rowText = async (p: Page, q: string) => (await row(p, q).innerText().catch(() => "")).replace(/\s+/g, " ");
const serious = async (p: Page, scope = "main") => (await p.waitForTimeout(300), await new AxeBuilder({ page: p }).include(scope).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations
  .filter((v) => v.impact === "serious" || v.impact === "critical").map((v) => `${v.id}: ${v.nodes[0]?.target}`);
const sideways = (p: Page) => p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
const dialog = (p: Page) => p.locator('[role="dialog"]');
const until = async (f: () => boolean | Promise<boolean>, ms = 10_000) => { for (const t = Date.now(); Date.now() - t < ms; await new Promise((r) => setTimeout(r, 250))) if (await f()) return true; return false; };

const audits = (q: string, action: string) => Number(sql(`select count(*) from audit_event where entity_key = '${q}' and action = '${action}'`) || -1);
const UNCHANGED = "none:false:false:100000:13000";
const shot = async (p: Page, name: string) => { if (process.env.QA_SHOTS) await p.screenshot({ path: `${process.env.QA_SHOTS}/${name}.png`, fullPage: true }).catch(() => {}); };
const acts = (p: Page, q: string) => p.locator(`[data-prepared-actions="${q}"] button`);
const fieldErr = async (p: Page, sel: string) => (await p.locator(sel).locator("xpath=ancestor::*[2]").innerText().catch(() => "")).replace(/\s+/g, " ");
let failed = 0;
try {
  const po = await tab(tR);
  // ---------------------------------------------------------------------------------------------- V: Edit amount, wrong input
  await partyPage(po, ada.pid);
  await acts(po, ada.q).filter({ hasText: "Edit amount" }).click();
  await po.locator("[data-edit-amount]").waitFor();
  const tries: [string, string, RegExp, "amount" | "tax"][] = [
    ["", "130.00", /Enter an amount/, "amount"], ["-5", "130.00", /Write the amount/, "amount"], ["0.00", "130.00", /above 0\.00/, "amount"],
    ["10.005", "130.00", /Write the amount/, "amount"], ["1234567890", "130.00", /too large/, "amount"], ["1 000", "130.00", /Write the amount/, "amount"],
    ["1000.00", "abc", /Write the amount/, "tax"], ["1000.00", "-1", /Write the amount/, "tax"],
  ];
  const vOut: string[] = [];
  for (const [a, t, re, f] of tries) {
    await po.locator("[data-edit-amount]").fill(a); await po.locator("[data-edit-tax]").fill(t); await po.locator("[data-edit-submit]").click();
    await po.waitForTimeout(300);
    const e = await fieldErr(po, f === "amount" ? "[data-edit-amount]" : "[data-edit-tax]");
    if (!re.test(e) || state(ada.q) !== UNCHANGED) vOut.push(`${JSON.stringify(a)}/${JSON.stringify(t)} → ${e.slice(0, 140)} · ${state(ada.q)}`);
  }
  await shot(po, "V-edit-refused");
  ok("qa R1.60 V fail: Edit amount refuses empty, -5, 0.00, three decimals, too large and a space-grouped amount on the deposit field, and abc or -1 on the tax field, in words; nothing is stored", vOut.length === 0, vOut);
  await po.locator("[data-edit-amount]").fill("1,500.00");
  await dialog(po).getByRole("button", { name: "Keep it" }).click();
  await po.waitForTimeout(300);
  const guardTxt = (await dialog(po).innerText().catch(() => "")).replace(/\s+/g, " ");
  if (await dialog(po).count()) { const leave = dialog(po).getByRole("button", { name: /discard|leave|close|don.t keep|yes/i }).first(); if (await leave.count()) await leave.click(); else await po.keyboard.press("Escape"); }
  await po.waitForTimeout(300);
  ok("qa R1.60 V pass: Keep it after typing 1,500.00 stores nothing; the row still reads CAD 1,130.00", state(ada.q) === UNCHANGED && /CAD 1,130\.00/.test(await rowText(po, ada.q)), [guardTxt.slice(0, 160), state(ada.q)]);
  // the API itself
  const P = `/front-office/money/trust/requests/${ada.q}`;
  const bad = [{ amountMinor: -100, estimatedTaxMinor: 0 }, { amountMinor: 0, estimatedTaxMinor: 0 }, { amountMinor: "100", estimatedTaxMinor: 0 }, { amountMinor: 10.5, estimatedTaxMinor: 0 },
    { amountMinor: 1e15, estimatedTaxMinor: 0 }, { amountMinor: 100000, estimatedTaxMinor: -1 }, {}, { amountMinor: 100000, estimatedTaxMinor: 13000, extra: 1 }];
  const apiOut: string[] = [];
  for (const b of bad) { const r = await api(tR, "PATCH", P, b); if (!(r.status === 400 || r.status === 422) || !r.body?.title || !(r.body?.detail || r.body?.errors)) apiOut.push(`${JSON.stringify(b)} → ${r.status} ${r.text.slice(0, 120)}`); }
  ok("qa R1.60 V fail (API): PATCH refuses a negative, zero, string, fractional, huge or missing amount, a negative tax and an unknown field with a 400/422 Problem Details in words; nothing stored", apiOut.length === 0 && state(ada.q) === UNCHANGED, [apiOut, state(ada.q)]);
  const co = await api(tRO, "PATCH", P, { amountMinor: 90000, estimatedTaxMinor: 0 }), none = await api(null, "PATCH", P, { amountMinor: 90000, estimatedTaxMinor: 0 });
  const coSend = await api(tRO, "POST", `${P}/send`, {}), noneSend = await api(null, "POST", `${P}/send`, {});
  ok("qa R1.60 V fail (roles): a Case Officer is refused Edit amount and Send (403), no session is refused (401); nothing stored", co.status === 403 && coSend.status === 403 && none.status === 401 && noneSend.status === 401 && state(ada.q) === UNCHANGED, [co.status, coSend.status, none.status, noneSend.status]);

  // ---------------------------------------------------------------------------------------------- U: Don't send reason
  await partyPage(po, ben.pid);
  await acts(po, ben.q).filter({ hasText: "Don't send" }).click();
  await po.locator("[data-dont-send-reason]").fill("     "); await po.locator("[data-dont-send-submit]").click();
  await po.waitForTimeout(800);
  const spaces = await fieldErr(po, "[data-dont-send-reason]");
  ok("qa R1.60 U fail: Don't send with a reason of spaces only is refused on the field and the request stays PREPARED", state(ben.q) === UNCHANGED && /required|reason/i.test(spaces), [spaces.slice(0, 160), state(ben.q)]);
  const why = "Le client paiera à la réunion — 客户会在会面时付款 — क्लाइंट मीटिंग में भुगतान करेगा";
  if (state(ben.q) === UNCHANGED) { await po.locator("[data-dont-send-reason]").fill(why); await po.locator("[data-dont-send-submit]").click(); }
  await until(() => state(ben.q).includes(":true:"));
  const kept = sql(`select coalesce(cancel_reason, '') from money_trust_request where id = '${ben.q}'`);
  ok("qa R1.60 U pass: a non-English reason is kept exactly as typed and the request reads Cancelled with no number", state(ben.q) === "none:false:true:100000:13000" && kept === why && /Cancelled/.test(await rowText(po, ben.q)), [kept, state(ben.q)]);

  // ---------------------------------------------------------------------------------------------- D: double click Send
  sql(`update money_payment_settings set trust_details = 'Trust account (Sample qa R1.60): transit 00011, institution 001, account 1234567' where firm_id = '${A}'`);
  await partyPage(po, cy.pid);
  await acts(po, cy.q).filter({ hasText: /^Send$/ }).dblclick();
  await until(() => /^DR-/.test(state(cy.q)), 15_000); await po.waitForTimeout(1500);
  const numbers = sql(`select count(*) from money_trust_request where id = '${cy.q}' and number is not null`);
  ok("qa R1.60 D pass: a double click on Send numbers the request once, with one sent audit line and the page shows Sent once", /^DR-\d+:true/.test(state(cy.q)) && numbers === "1" && audits(cy.q, "trust_money.request_sent") === 1 && await po.locator("[data-prepared-refused]").count() === 0, [state(cy.q), audits(cy.q, "trust_money.request_sent"), await po.locator("[data-prepared-refused]").allInnerTexts()]);
  await shot(po, "D-sent");

  // ---------------------------------------------------------------------------------------------- T: two tabs
  const p1 = await tab(tR), p2 = await tab(tR);
  await partyPage(p1, dee.pid); await partyPage(p2, dee.pid);
  await acts(p2, dee.q).filter({ hasText: "Don't send" }).click();
  await p2.locator("[data-dont-send-reason]").fill("Paid at the office instead (Sample)"); await p2.locator("[data-dont-send-submit]").click();
  await until(() => state(dee.q) === "none:false:true:100000:13000");
  await acts(p1, dee.q).filter({ hasText: /^Send$/ }).click();
  await p1.locator(`[data-prepared-actions="${dee.q}"] [data-prepared-refused], [data-prepared-said]`).first().waitFor({ timeout: 10_000 }).catch(() => {});
  await p1.waitForTimeout(800);
  await shot(p1, "T-stale-send");
  const apiStale = await api(tR, "POST", `/front-office/money/trust/requests/${dee.q}/send`, {});
  const said = (await p1.locator("[data-prepared-said], [data-prepared-refused], [data-requests-error]").allInnerTexts()).join(" | ");
  ok("qa R1.60 T fail (QA-845): in a stale tab, Send on a request cancelled in another tab says in words that it was not sent (the row turning Cancelled alone leaves the person unsure); still no number, no email",
    state(dee.q) === "none:false:true:100000:13000" && audits(dee.q, "trust_money.request_sent") === 0 && /not sent|was cancelled|already cancelled|cannot be sent|can.t be sent/i.test(said),
    { said, row: await rowText(p1, dee.q), api: [apiStale.status, apiStale.body?.code, apiStale.body?.detail], state: state(dee.q) });
  // ---------------------------------------------------------------------------------------------- R: reload mid-dialog
  await partyPage(po, eve.pid);
  await acts(po, eve.q).filter({ hasText: "Edit amount" }).click();
  await po.locator("[data-edit-amount]").fill("2,000.00");
  await po.reload(); await po.locator("[data-trust-requests] table").waitFor({ timeout: 60_000 });
  ok("qa R1.60 R pass: a reload with Edit amount open and 2,000.00 typed stores nothing; the row reads CAD 1,130.00, Prepared, with its three actions", state(eve.q) === UNCHANGED && /CAD 1,130\.00/.test(await rowText(po, eve.q)) && await acts(po, eve.q).count() === 3, [state(eve.q), await rowText(po, eve.q)]);
  // Back mid-action: open Don't send, go back, come forward: still Prepared.
  await acts(po, eve.q).filter({ hasText: "Don't send" }).click(); await po.locator("[data-dont-send-reason]").fill("half typed");
  await po.goBack().catch(() => {}); await po.goForward().catch(() => {}); await po.waitForTimeout(500);
  ok("qa R1.60 R pass: back and forward with Don't send open and half typed cancels nothing", state(eve.q) === UNCHANGED, state(eve.q));

  // ---------------------------------------------------------------------------------------------- W: widths and zoom
  const wOut: string[] = [];
  for (const w of [400, 720]) {
    const pw = await tab(tR, w); await partyPage(pw, eve.pid);
    const sw = await sideways(pw), vis = await acts(pw, eve.q).evaluateAll((bs) => bs.filter((b) => { const r = b.getBoundingClientRect(), box = b.closest('[role="region"]')?.getBoundingClientRect(); return r.width > 0 && r.right <= Math.min(window.innerWidth, box?.right ?? 1e9) + 1; }).length);
    const total = /CAD 1,130\.00/.test(await rowText(pw, eve.q));
    if (sw || vis !== 3 || !total) wOut.push(`${w}px: sideways ${sw}, actions visible ${vis}, total shown ${total}`);
    if (w === 400) { const ax = await serious(pw); if (ax.length) wOut.push(`axe 400: ${ax.join("; ")}`); await shot(pw, "W-400"); }
    await pw.context().close();
  }
  ok("qa R1.60 W pass (QA-846): at 400 px and at 720 px (1440 at 200 % zoom) the row shows its total and all three actions in view without scrolling the table, nothing scrolls sideways; axe clean at 400", wOut.length === 0, wOut);
  ok("qa R1.60: no script error on any page", errs.length === 0, errs.slice(0, 3));
} catch (e) {
  failed++; console.log(`FAIL  qa R1.60 stopped: ${(e as Error).stack?.slice(0, 600)}`);
} finally {
  sql(`update money_payment_settings set trust_details = ${detailsBefore ? `'${detailsBefore.replace(/'/g, "''")}'` : "null"} where firm_id = '${A}'`);
  await browser.close();
}
process.exit(summary() || failed ? 1 : 0);
