// R1.52-F3 (QA-927; PF-19mi part 3's routes, SA-11-39 rules 1 and 3, AG-10-83): Move and Un-file on a filed email, from
// the record's Emails section, walked in a browser on an isolated copy (never :4400), on MailboxPort's fake (the copy's
// stand-in consent page and "deliver + sync now" door, local only), with the API and the database read underneath:
//   M1  pass: an Owner opens a lead's thread; each message has Move… and Un-file; Move → search "Client F" → the prospect →
//       Move: the message leaves the lead, a toast names the prospect, the focus is on the Emails heading; underneath the
//       email is filed to the prospect by STAFF and one mail.refiled line (action move, from the lead, to the prospect);
//       the prospect's page shows it;
//   M3  pass: a company's prospect is offered (accent- and space-free search) and the email moves to it;
//   M4  more than 20 matches: 20 shown and a line says so; M5 fail: a server 409 shows its words and the list is read again;
//   F3b (R1.52-F3b): Move and Un-file send `from`, the record the screen shows the email on; the stale cases (M2, U3) are
//       stopped by the server's 409 CHANGED (the screen's read before the write is gone);
//   M6  fail: a chosen record that is gone (404 RECORD_NOT_FOUND) is not taken for the email having left;
//   M2  fail: Move with nothing chosen says "Choose a record first." and changes nothing; the record the email is on is
//       never offered; an email a colleague moved meanwhile is not moved again from the stale screen, and the panel says so;
//   U1  fail: Un-file → Cancel changes nothing and gives the focus back to the Un-file button; U3 fail: the stale-screen
//       guard on Un-file too;
//   U2  pass: Un-file → confirm: the message leaves the record, "Un-filed. It is back in Unmatched.", one mail.refiled line
//       (action unfile), an OPEN Unmatched entry, and Unmatched lists it;
//   R1  fail: a Read-only person (agent/communication:view, no agent/communication:resolve-unmatched) reads the thread but
//       has no Move or Un-file; the API refuses them 403;
//   and axe-core (WCAG 2.2 A/AA) on the open thread, the Move panel and the Un-file confirmation; no sideways scroll at 400.
// Sample data only, US$0, no model call, live AI off. Screenshots (deviceScaleFactor 1) in product/screens/R1.52/screenshots/.
// Run from prototype/:
//   zsh studio/tools/isolated.sh r152f3 4441 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_r152f3_refile_browser.ts 4441 xr_studio_r152f3
// (the form run-suites.sh reads; it starts and stops the copy itself. By hand, stop it after: isolated.sh r152f3 4441 stop)
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium, type Page } from "playwright";
import { client, recorder } from "./runtime/api.ts";

const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");
const launchLib = createRequire(import.meta.url)("../acceptance/lib/launch-options.cjs") as { chromiumOptions: (o: Record<string, unknown>) => Record<string, unknown> };
const [PORT, DBNAME] = [Number(process.argv[2] ?? 4441), process.argv[3] ?? "xr_studio_r152f3"];
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`;
const SHOTS = join(import.meta.dirname, "..", "..", "..", "product", "screens", "R1.52", "screenshots"); mkdirSync(SHOTS, { recursive: true });
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => rawSql(q).split("\n")[0]!.trim();
type Ans = { status: number; body: any };   // eslint-disable-line @typescript-eslint/no-explicit-any -- API answers are read loosely, as in the other checks
const api = async (t: string | null, method: string, path: string, body?: unknown): Promise<Ans> => {
  const r = await fetch(`${BASE}/api${path}`, { method, redirect: "manual", headers: { "content-type": "application/json", ...(t ? { authorization: `Bearer ${t}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await r.text(); let b: unknown = text; try { b = JSON.parse(text); } catch { /* text */ }
  return { status: r.status, body: b };
};
const axe = async (p: Page, scope: string) => (await p.waitForTimeout(250), await new AxeBuilder({ page: p }).include(scope).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations;
const ids = (v: { id: string }[]) => v.map((x) => x.id);
const shot = (p: Page, name: string) => p.screenshot({ path: join(SHOTS, `${name}.png`), fullPage: true });
const focused = (p: Page, selector: string) => p.evaluate((s) => !!document.activeElement?.matches(s), selector);

const A = sql(`select id from platform_firm where key = 'sample-firm'`);
if (!A) { console.error("STOP  no Sample firm on this copy (start it with isolated.sh)"); process.exit(2); }
if (sql(`select count(*) from msg_mailbox`) !== "0") { console.error("STOP  this copy already holds a mailbox: start a fresh isolated copy"); process.exit(2); }
const staffOfRole = (role: string) => sql(`select s.id || '|' || s.email from platform_staff s join platform_role_grant g on g.staff_id = s.id and g.ended_at is null where s.firm_id = '${A}' and g.role = '${role}' order by s.email limit 1`).split("|");
const [, ownerEmail] = staffOfRole("OWNER"), [officerId, officerEmail] = staffOfRole("CASE_OFFICER");
// The second person is Read-only (agent/communication:view and the prospect read, never resolve-unmatched), as in pf19ms.
sql(`update platform_role_grant set role = 'READ_ONLY' where staff_id = '${officerId}' and ended_at is null`);
const tokenOf = (q: Page) => q.evaluate(() => String((JSON.parse(sessionStorage.getItem("xr-staff-session") ?? "{}") as { token?: string }).token ?? ""));
const refiled = (email: string) => sql(`select count(*) || '|' || coalesce(string_agg(detail->>'action', ',' order by at), '') from audit_event where firm_id = '${A}' and action = 'mail.refiled' and entity_key = '${email}'`);

const browser = await chromium.launch(launchLib.chromiumOptions({ headless: !process.env.HEADED }));
const page = async (email: string, width = 1440) => {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: "reduce", deviceScaleFactor: 1 }), p = await ctx.newPage();
  await p.goto(`${BASE}/account`);
  await p.getByLabel("Firm key").fill("sample-firm"); await p.getByLabel("Work email").fill(email); await p.getByRole("button", { name: "Sign in", exact: true }).click();
  await p.locator("[data-account], [data-terms-page]").first().waitFor({ timeout: 20_000 }).catch(() => undefined);
  return p;
};
try {
  // Set-up as a person: connect the firm mailbox (the stand-in's Allow), then Sample records and two emails from Client E.
  const p = await page(ownerEmail!);
  await p.goto(`${BASE}/platform/connections`);
  await p.getByRole("button", { name: "Connect your email" }).click();
  await p.getByRole("button", { name: "Gmail" }).click();
  await p.getByRole("button", { name: "Allow (test mailbox)" }).click({ timeout: 20_000 });
  await p.locator("[data-mailbox-card]").waitFor({ timeout: 20_000 });
  const O = await tokenOf(p);
  const MB = sql(`select id from msg_mailbox where firm_id = '${A}' and owner_staff_id is null and status = 'CONNECTED'`);
  const newLead = async (given: string, email: string) => (await api(O, "POST", "/front-office/leads", { requestId: crypto.randomUUID(), givenNames: given, familyName: "Sample", email, source: "Referral" })).body as { id: string; number: string };
  const lead = await newLead("Client E", "client-e@sample.example");
  const pf = (await api(O, "POST", `/front-office/leads/${(await newLead("Client F", "client-f@sample.example")).id}/engage`)).body as { id: string; number: string };
  const other = await newLead("Client G", "client-g@sample.example");
  // A company's prospect (break r1 M1): engaged as CORPORATE, named by its company.
  await api(O, "POST", `/front-office/leads/${(await newLead("Client H", "client-h@sample.example")).id}/engage/corporate`, { companyName: "Zoë Øster-Straße Works Ltd", newCompany: true });
  const CO = sql(`select p.id from fo_prospect p join fo_company c on c.id = p.subject_company_id where c.operating_name = 'Zoë Øster-Straße Works Ltd'`);
  for (const subject of ["Passport scan", "Bank letter", "Job offer", "Study plan", "Contract draft"]) await api(O, "POST", "/platform/fake-mailbox/deliver", { mailboxId: MB, from: "client-e@sample.example", subject, text: `About my ${subject.toLowerCase()}.` });
  const E = (s: string) => sql(`select id from msg_email where subject = '${s}'`);
  const [E1, E2, E3, E4, E5] = [E("Passport scan"), E("Bank letter"), E("Job offer"), E("Study plan"), E("Contract draft")];
  if (!CO || !MB || !lead?.id || !pf?.id || !other?.id || ![E1, E2, E3, E4, E5].every((e) => sql(`select filed_id from msg_email where id = '${e}'`) === lead.id)) { console.error("STOP  set-up failed", { MB, lead, pf, other }); process.exit(2); }

  // ---------------------------------------------------------------------------------------------------- M1 Move (pass)
  const openThread = async (q: Page, subject: string) => {
    await q.locator(`[data-email-thread]`, { hasText: subject }).locator("[data-email-thread-toggle]").click({ timeout: 20_000 });
  };
  await p.goto(`${BASE}/front-office/leads/${lead.id}`); await p.locator("[data-email-section]").waitFor({ timeout: 20_000 });
  await openThread(p, "Passport scan");
  const vT = await axe(p, "[data-email-section]"); await shot(p, "f3-01-lead-thread-actions-1440");
  ok("R1.52-F3 M1: an open message on the lead carries Move… and Un-file, named in a group; no WCAG 2.2 A/AA violation in the section",
    (await p.locator(`[data-email-move="${E1}"]`).count()) === 1 && (await p.locator(`[data-email-unfile="${E1}"]`).count()) === 1
    && (await p.getByRole("group", { name: "Actions for the email Passport scan" }).count()) === 1 && vT.length === 0, ids(vT));
  await p.locator(`[data-email-move="${E1}"]`).click();
  await p.getByRole("dialog").waitFor({ timeout: 20_000 });
  // M2 fail: nothing chosen
  await p.locator("[data-move-submit]").click();
  const pickWords = await p.locator("[data-move-problem]").innerText({ timeout: 10_000 });
  ok("R1.52-F3 M2 fail: Move with no record chosen says \"Choose a record first.\" and changes nothing",
    pickWords === "Choose a record first." && sql(`select filed_id from msg_email where id = '${E1}'`) === lead.id && refiled(E1) === "0|", pickWords);
  // M2 fail: the record it is on is never offered
  await p.locator("[data-move-search]").fill("Client E");
  await p.locator("[data-move-none]").waitFor({ timeout: 20_000 });
  ok("R1.52-F3 M2 fail: the record the email is on is not offered (searching its own name finds nothing)", (await p.locator(`[data-move-option="${lead.id}"]`).count()) === 0);
  await p.locator("[data-move-search]").fill("Client F");
  await p.locator(`[data-move-option="${pf.id}"]`).check({ timeout: 20_000 });
  const vM = await axe(p, "[role=dialog]"); await shot(p, "f3-02-move-panel-1440");
  ok("R1.52-F3 M1: the Move panel lists the prospect found by name; no WCAG 2.2 A/AA violation", vM.length === 0, ids(vM));
  await p.locator("[data-move-submit]").click();
  await p.getByRole("dialog").waitFor({ state: "detached", timeout: 20_000 });
  await p.locator(`[data-email-thread]`, { hasText: "Passport scan" }).waitFor({ state: "detached", timeout: 20_000 });
  const toast1 = await p.getByText("Moved to Client F Sample", { exact: false }).count();
  const onHeading = await focused(p, "[data-email-section] h2");
  const m1 = sql(`select filed_kind || ':' || filed_id || ':' || filed_by from msg_email where id = '${E1}'`);
  const a1 = sql(`select detail->>'fromKind' || ':' || (detail->>'fromId') || '>' || (detail->>'toKind') || ':' || (detail->>'toId') || '|' || actor from audit_event where action = 'mail.refiled' and entity_key = '${E1}'`);
  await shot(p, "f3-03-after-move-1440");
  ok("R1.52-F3 M1 pass: Move files the email to the prospect by STAFF; it leaves the lead's list; a toast names the prospect; the focus is on the Emails heading",
    m1 === `fo-prospect:${pf.id}:STAFF` && toast1 >= 1 && onHeading, { m1, toast1, onHeading });
  ok("R1.52-F3 M1 audit: one mail.refiled line, action move, from the lead to the prospect, by the Owner",
    refiled(E1) === "1|move" && a1.startsWith(`fo-lead:${lead.id}>fo-prospect:${pf.id}|staff:`), { r: refiled(E1), a1 });
  await p.goto(`${BASE}/front-office/prospects/${pf.id}`);
  const onProspect = await p.locator(`[data-email-thread]`, { hasText: "Passport scan" }).waitFor({ timeout: 20_000 }).then(() => true, () => false);
  ok("R1.52-F3 M1: the prospect's Emails section now shows the moved email", onProspect);

  // M2 fail: moved by a colleague meanwhile → the server's 409 words in the panel, nothing changed by this person
  await p.goto(`${BASE}/front-office/leads/${lead.id}`); await openThread(p, "Bank letter");
  await p.locator(`[data-email-move="${E2}"]`).click(); await p.getByRole("dialog").waitFor({ timeout: 20_000 });
  await p.locator("[data-move-search]").fill("Client F"); await p.locator(`[data-move-option="${pf.id}"]`).check({ timeout: 20_000 });
  const meanwhile = await api(O, "POST", `/platform/emails/${E2}/move`, { record: { kind: "fo-lead", id: other.id } });
  await p.locator("[data-move-submit]").click();
  const staleWords = await p.locator("[data-move-problem]").innerText({ timeout: 20_000 }).catch(() => "");
  ok("R1.52-F3 M2 fail: an email a colleague moved elsewhere meanwhile is not moved again from the stale screen; the panel says so",
    meanwhile.status === 200 && staleWords.startsWith("This email was moved or un-filed after this page was opened.") && sql(`select filed_id from msg_email where id = '${E2}'`) === other.id && refiled(E2) === "1|move", { staleWords, s: meanwhile.status, r: refiled(E2) });
  await p.keyboard.press("Escape"); await p.getByRole("dialog").waitFor({ state: "detached", timeout: 20_000 });

  // M4 (review r2 Nit 5, break m7): more than 20 matches → 20 shown and a line that says so
  for (let i = 1; i <= 21; i++) await newLead(`Bulk ${String(i).padStart(2, "0")}`, `bulk-${i}@sample.example`);
  await p.reload(); await p.locator("[data-email-section]").waitFor({ timeout: 20_000 }); await openThread(p, "Study plan");
  await p.locator(`[data-email-move="${E4}"]`).click(); await p.getByRole("dialog").waitFor({ timeout: 20_000 });
  await p.locator("[data-move-search]").fill("bulk");
  const moreLine = await p.locator("[data-move-more]").waitFor({ timeout: 20_000 }).then(() => true, () => false);
  const shownBulk = await p.locator("[data-move-option]").count();
  ok("R1.52-F3 M4: 21 matches show the first 20 and say \"Showing the first 20 matches\"", moreLine && shownBulk === 20
    && (await p.locator("[data-move-more]").innerText()).startsWith("Showing the first 20 matches."), { moreLine, shownBulk });
  // M5 fail (review r2 Nit 5, break m1): the server answers 409 → its words, and the list is read again.
  // R1.52-F3b: the screen sends `from`, the record it shows the email on (the server's guard; no read before the write).
  let listReads = 0, moveSent: unknown = null;
  p.on("request", (r) => { if (r.method() === "GET" && /\/api\/platform\/emails\?/.test(r.url())) listReads++; });
  await p.route("**/api/platform/emails/*/move", (r) => { moveSent = r.request().postDataJSON(); return r.fulfill({ status: 409, contentType: "application/problem+json", body: JSON.stringify({ title: "Changed", detail: "This email's filing changed meanwhile. Reload and try again.", code: "CHANGED" }) }); });
  await p.locator("[data-move-option]").first().check(); listReads = 0;
  await p.locator("[data-move-submit]").click();
  const raceWords = await p.locator("[data-move-problem]").innerText({ timeout: 20_000 }).catch(() => "");
  for (let i = 0; i < 50 && listReads < 1; i++) await p.waitForTimeout(100);   // the refresh follows the words; a miss is a FAIL below
  ok("R1.52-F3 M5 fail: a 409 from the server says the email moved (break r2 N2) and reads the list again (the refresh); nothing moved",
    raceWords.startsWith("This email was moved or un-filed after this page was opened.") && listReads >= 1 && sql(`select filed_id from msg_email where id = '${E4}'`) === lead.id, { raceWords, listReads });
  ok("R1.52-F3b M5: the Move request carries `from`, the record the screen shows the email on",
    JSON.stringify((moveSent as { from?: unknown } | null)?.from) === JSON.stringify({ kind: "fo-lead", id: lead.id }), { moveSent });
  await p.unroute("**/api/platform/emails/*/move");
  // M6 fail (break r2 N5): the chosen record is gone (404 RECORD_NOT_FOUND) → the server's words; the email stays, its Move too
  await p.route("**/api/platform/emails/*/move", (r) => r.fulfill({ status: 404, contentType: "application/problem+json", body: JSON.stringify({ title: "Not found", detail: "No such record in your firm.", code: "RECORD_NOT_FOUND" }) }));
  await p.locator("[data-move-option]").first().check(); await p.locator("[data-move-submit]").click();
  const goneRecord = await p.locator("[data-move-problem]").filter({ hasText: "No such record in your firm." }).waitFor({ timeout: 20_000 }).then(() => true, () => false);
  await p.unroute("**/api/platform/emails/*/move");
  ok("R1.52-F3 M6 fail: a chosen record that is gone shows the server's words, not \"moved\"; the email stays on the lead with its Move",
    goneRecord && (await p.locator(`[data-email-move="${E4}"]`).count()) === 1 && sql(`select filed_id from msg_email where id = '${E4}'`) === lead.id, { goneRecord });
  await p.keyboard.press("Escape"); await p.getByRole("dialog").waitFor({ state: "detached", timeout: 20_000 });

  // U3 fail (review r1 Nit 2): the same guard on Un-file: moved by a colleague meanwhile → not un-filed, the dialog says so
  await p.reload(); await p.locator("[data-email-section]").waitFor({ timeout: 20_000 }); await openThread(p, "Study plan");
  await p.locator(`[data-email-unfile="${E4}"]`).click(); await p.getByRole("dialog").waitFor({ timeout: 20_000 });
  const meanwhile4 = await api(O, "POST", `/platform/emails/${E4}/move`, { record: { kind: "fo-lead", id: other.id } });
  const unfileSent = p.waitForRequest((r) => r.method() === "POST" && /\/api\/platform\/emails\/[^/]+\/unfile\?/.test(r.url()), { timeout: 20_000 });
  await p.locator("[data-unfile-confirm]").click();
  const unfileUrl = new URL((await unfileSent).url()), unfileFrom = { kind: unfileUrl.searchParams.get("fromKind"), id: unfileUrl.searchParams.get("fromId") };
  const staleUnfile = await p.locator("[data-unfile-problem]").innerText({ timeout: 20_000 }).catch(() => "");
  ok("R1.52-F3 U3 fail: an email a colleague moved meanwhile is not un-filed from the stale screen; the confirmation says so",
    meanwhile4.status === 200 && staleUnfile.startsWith("This email was moved or un-filed after this page was opened.") && sql(`select filed_id from msg_email where id = '${E4}'`) === other.id && refiled(E4) === "1|move", { staleUnfile, r: refiled(E4) });
  ok("R1.52-F3b U3: the Un-file request carries `from` (?fromKind=&fromId=), the record the screen shows the email on; the server's 409 CHANGED is what stops it",
    JSON.stringify(unfileFrom) === JSON.stringify({ kind: "fo-lead", id: lead.id }), { unfileFrom });
  await p.keyboard.press("Escape"); await p.getByRole("dialog").waitFor({ state: "detached", timeout: 20_000 });

  // M3 (break r1 M1, m6): a company's prospect is found (by an accent-free, spaced-out search) and the email moves there
  await p.reload(); await p.locator("[data-email-section]").waitFor({ timeout: 20_000 }); await openThread(p, "Contract draft");
  await p.locator(`[data-email-move="${E5}"]`).click(); await p.getByRole("dialog").waitFor({ timeout: 20_000 });
  await p.locator("[data-move-search]").fill("  zoe   oster-strasse ");
  const coOption = await p.locator(`[data-move-option="${CO}"]`).waitFor({ timeout: 20_000 }).then(() => true, () => false);
  const coLabel = coOption ? await p.locator("label", { has: p.locator(`[data-move-option="${CO}"]`) }).innerText() : "";
  if (coOption) { await p.locator(`[data-move-option="${CO}"]`).check(); await p.locator("[data-move-submit]").click(); await p.getByRole("dialog").waitFor({ state: "detached", timeout: 20_000 }); }
  ok("R1.52-F3 M3 pass: a company's prospect is offered (\"zoe oster-strasse\" finds \"Zoë Øster-Straße\", extra spaces ignored) and Move files the email to it, audited",
    coOption && coLabel.startsWith("Company prospect · Zoë Øster-Straße Works Ltd") && sql(`select filed_kind || ':' || filed_id from msg_email where id = '${E5}'`) === `fo-prospect:${CO}` && refiled(E5) === "1|move", { coOption, coLabel, r: refiled(E5) });

  // ------------------------------------------------------------------------------------------------- U1, U2 Un-file
  await p.reload(); await p.locator("[data-email-section]").waitFor({ timeout: 20_000 }); await openThread(p, "Job offer");
  await p.locator(`[data-email-unfile="${E3}"]`).click(); await p.getByRole("dialog").waitFor({ timeout: 20_000 });
  // Cancel takes the focus one frame after the dialog shows (requestAnimationFrame): wait for it (a miss is a FAIL below).
  const cancelFirst = await p.waitForFunction(() => !!document.activeElement?.matches("[data-unfile-keep]"), undefined, { timeout: 5_000 }).then(() => true, () => false);
  const vU = await axe(p, "[role=dialog]"); await shot(p, "f3-04-unfile-confirm-1440");
  await p.keyboard.press("Enter");   // Cancel has the focus
  await p.getByRole("dialog").waitFor({ state: "detached", timeout: 20_000 });
  // Radix gives the focus back a tick after the dialog leaves: wait for it (a miss is a FAIL below).
  const backOnButton = await p.waitForFunction((s) => !!document.activeElement?.matches(s), `[data-email-unfile="${E3}"]`, { timeout: 5_000 }).then(() => true, () => false);
  ok("R1.52-F3 U1 fail: Un-file asks first (Cancel has the focus); Cancel changes nothing and gives the focus back to Un-file; no WCAG violation",
    cancelFirst && backOnButton && sql(`select filed_id from msg_email where id = '${E3}'`) === lead.id && refiled(E3) === "0|" && vU.length === 0, { cancelFirst, backOnButton, v: ids(vU) });
  await p.locator(`[data-email-unfile="${E3}"]`).click(); await p.locator("[data-unfile-confirm]").click();
  await p.getByRole("dialog").waitFor({ state: "detached", timeout: 20_000 });
  await p.locator(`[data-email-thread]`, { hasText: "Job offer" }).waitFor({ state: "detached", timeout: 20_000 });
  const toast2 = await p.getByText("Un-filed. It is back in Unmatched.").count();
  const u2 = sql(`select coalesce(e.filed_id::text, '-') || '|' || u.state from msg_email e join msg_unmatched u on u.email_id = e.id where e.id = '${E3}'`);
  ok("R1.52-F3 U2 pass: Un-file sends the email back to Unmatched (OPEN), it leaves the lead, a toast says so, the focus is on the Emails heading",
    u2 === "-|OPEN" && toast2 >= 1 && (await focused(p, "[data-email-section] h2")), { u2, toast2 });
  ok("R1.52-F3 U2 audit: one mail.refiled line, action unfile, from the lead", refiled(E3) === "1|unfile"
    && sql(`select detail->>'fromId' from audit_event where action = 'mail.refiled' and entity_key = '${E3}'`) === lead.id);
  await p.goto(`${BASE}/platform/unmatched`);
  const inUnmatched = await p.locator("[data-unmatched-row]", { hasText: "Job offer" }).waitFor({ timeout: 20_000 }).then(() => true, () => false);
  ok("R1.52-F3 U2: Unmatched lists the un-filed email", inUnmatched);

  // ------------------------------------------------------------------------------------------ R1 fail: no key, no control
  const po = await page(officerEmail!);
  await po.goto(`${BASE}/front-office/prospects/${pf.id}`);
  const reads = await po.locator(`[data-email-thread]`, { hasText: "Passport scan" }).waitFor({ timeout: 20_000 }).then(() => true, () => false);
  if (reads) await openThread(po, "Passport scan");
  const RO = await tokenOf(po);
  const roMove = await api(RO, "POST", `/platform/emails/${E1}/move`, { record: { kind: "fo-lead", id: lead.id } });
  ok("R1.52-F3 R1 fail: a Read-only person reads the thread but has no Move or Un-file; the API refuses them 403",
    reads && (await po.locator("[data-email-refile]").count()) === 0 && (await po.getByRole("button", { name: /Move|Un-file/ }).count()) === 0 && roMove.status === 403, { reads, s: roMove.status });

  // ------------------------------------------------------------------------------------------ 400 px: no sideways scroll
  const n = await page(ownerEmail!, 400);
  await n.goto(`${BASE}/front-office/prospects/${pf.id}`); await openThread(n, "Passport scan");
  await n.locator(`[data-email-move="${E1}"]`).waitFor({ timeout: 20_000 }); await shot(n, "f3-05-prospect-thread-400");
  ok("R1.52-F3: at 400 px the open thread with Move… and Un-file has no sideways scroll",
    !(await n.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1)));
} catch (e) {
  ok("R1.52-F3 check ran to its end", false, String(e).slice(0, 400));
} finally {
  await browser.close();
}
process.exit(summary() ? 1 : 0);
