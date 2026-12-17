// qa capability R1.52 (8 Dec; re-walked 9 Dec after R1.52-F1, F2, F3): "A connected mailbox sends from the staff address and files replies on the record;
// WhatsApp sends a template only with consent; no SMS anywhere". A person's walk through the screens on an isolated copy
// (never :4400), on MailboxPort's fake and the copy's stand-in consent page, with the API and the database read underneath:
//   P1 the Owner connects the firm mailbox from Settings → Connections (Gmail → Allow), card masked, Connected;
//   P2 a lead's own email comes in → filed on the lead by rule; the lead's page shows it under Emails;
//   P3 the lead's owner is told: the lead-replied notice in their bell (PF-19mi part 3, #5692, merged 8 Dec);
//   P4 a stranger's email → Unmatched → Link to the prospect with "Add this address" → the next one files itself;
//   P5 a reply to the lead's email: from the record's page (a person, R1.52-F2) and through the API (the send underneath):
//      sent as the firm mailbox, To the lead, its threading kept, the outbox row and one audit line of ids;
//   P6 a reply is on the record's timeline (filed under the lead);
//   P7 no SMS: the channel enum has no SMS, no screen offers SMS;
//   P8 WhatsApp is Release 2 (P-960 (1)): no WhatsApp page reaches a person (built code stays switched off);
//   P13 Move and Un-file a filed email through the screens (R1.52-F3): one audit type mail.refiled; back in Unmatched;
//   P9 wrong role by URL: a Case officer opening Connections is refused in words, the API 403;
//   P10 reload Unmatched after Link: the row stays gone; back keeps the page whole;
//   P11 at 400, 1024 and 1440 px no sideways scroll on Connections, Unmatched and the lead page;
//   P12 Disconnect → confirmation → gone; the next step (Connect your email) is there; filed mail kept.
// Run from prototype/ (fresh copy each run):
//   zsh studio/tools/isolated.sh qa152 4471 start --ttl 45 AI_LIVE=off PLATFORM_IDENTITY=local && \
//     tsx --tsconfig studio/api/tsconfig.json studio/tests/qa/check_qa_r152_walk.ts 4471 xr_studio_qa152
// Sample data only, US$0, live AI off.
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium, type Page } from "playwright";
import { client, recorder } from "../runtime/api.ts";
import { openFromHub } from "../lib/settings-hub.ts";   // ADOPT-13: the firm entries sit in the settings hub

const launchLib = createRequire(import.meta.url)("../../acceptance/lib/launch-options.cjs") as { chromiumOptions: (o: Record<string, unknown>) => Record<string, unknown> };
const [PORT, DBNAME] = [Number(process.argv[2] ?? 4471), process.argv[3] ?? "xr_studio_qa152"];
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`;
const SHOTS = process.env.QA_SHOTS ?? join(import.meta.dirname, "..", "..", "..", "..", "product", "qa", "reports", process.env.QA_DAY ?? "2026-12-09-capability-R1.52"); mkdirSync(SHOTS, { recursive: true });
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => rawSql(q).split("\n")[0]!.trim();
type Ans = { status: number; body: any };   // eslint-disable-line @typescript-eslint/no-explicit-any -- loose API reads
const api = async (t: string | null, method: string, path: string, body?: unknown): Promise<Ans> => {
  const r = await fetch(`${BASE}/api${path}`, { method, redirect: "manual", headers: { "content-type": "application/json", ...(t ? { authorization: `Bearer ${t}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await r.text(); let b: unknown = text; try { b = JSON.parse(text); } catch { /* text */ }
  return { status: r.status, body: b };
};
const shot = (p: Page, name: string) => p.screenshot({ path: join(SHOTS, `${name}.png`), fullPage: true });
const sideways = (p: Page) => p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);

const A = sql(`select id from platform_firm where key = 'sample-firm'`);
if (!A || sql(`select count(*) from msg_mailbox`) !== "0") { console.error("STOP  start a fresh isolated copy"); process.exit(2); }
const staffOfRole = (role: string) => sql(`select s.id || '|' || s.email from platform_staff s join platform_role_grant g on g.staff_id = s.id and g.ended_at is null where s.firm_id = '${A}' and g.role = '${role}' order by s.email limit 1`).split("|");
const [ownerId, ownerEmail] = staffOfRole("OWNER"), [, officerEmail] = staffOfRole("CASE_OFFICER");
const browser = await chromium.launch(launchLib.chromiumOptions({ headless: !process.env.HEADED }));
const page = async (email: string, width = 1440) => {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: "reduce", deviceScaleFactor: 1 }), p = await ctx.newPage();
  await p.goto(`${BASE}/account`);
  await p.getByLabel("Firm key").fill("sample-firm"); await p.getByLabel("Work email").fill(email); await p.getByRole("button", { name: "Sign in", exact: true }).click();
  await p.locator("[data-account], [data-terms-page]").first().waitFor({ timeout: 20_000 }).catch(() => undefined);
  return p;
};
const tokenOf = (q: Page) => q.evaluate(() => String((JSON.parse(sessionStorage.getItem("xr-staff-session") ?? "{}") as { token?: string }).token ?? ""));

try {
  // P1 connect, as a person
  const p = await page(ownerEmail!);
  await p.goto(`${BASE}/account`); await p.waitForLoadState("networkidle").catch(() => undefined);
  const O = await tokenOf(p);
  await openFromHub(p, "/platform/connections");   // ADOPT-13: Settings in the side menu, then Connections on the hub
  await p.getByRole("button", { name: "Connect your email" }).click();
  await p.getByRole("button", { name: "Gmail" }).click();
  await p.getByRole("button", { name: "Allow (test mailbox)" }).click({ timeout: 20_000 });
  await p.locator("[data-mailbox-card]").waitFor({ timeout: 20_000 }); await shot(p, "p1-connected");
  const MB = sql(`select id from msg_mailbox where firm_id = '${A}' and owner_staff_id is null and status = 'CONNECTED'`);
  const mbAddr = sql(`select address from msg_mailbox where id = '${MB}'`);
  ok("R1.52 P1: Connections → Connect your email → Gmail → Allow: the card says Connected, masked; one firm mailbox CONNECTED underneath",
    !!MB && (await p.locator("[data-mailbox-address]").innerText()).startsWith("••••@") && !(await p.locator("main").innerText()).includes(mbAddr));

  // P2 a lead's email files itself on the lead
  const lead = (await api(O, "POST", "/front-office/leads", { requestId: crypto.randomUUID(), givenNames: "Client C", familyName: "Sample", email: "client-c@sample.example", source: "Referral" })).body as { id: string };
  const d1 = await api(O, "POST", "/platform/fake-mailbox/deliver", { mailboxId: MB, from: "client-c@sample.example", subject: "My documents for the work permit", text: "Hello, attached is my list.\nÉté — 夏 — ok." });
  const filed = sql(`select filed_kind || ':' || filed_id || ':' || filed_by from msg_email where subject = 'My documents for the work permit'`);
  await p.goto(`${BASE}/front-office/leads/${lead.id}`);
  const seen = await p.locator("[data-email-thread]").first().waitFor({ timeout: 20_000 }).then(() => true, () => false);
  await shot(p, "p2-lead-emails");
  ok("R1.52 P2: a lead's email is brought in and filed on the lead by rule; the lead's page shows it under Emails",
    d1.body?.outcome === "filed" && filed === `fo-lead:${lead.id}:RULE` && seen && (await p.locator("[data-email-section]").innerText()).includes("My documents for the work permit"), { d1: d1.body, filed });

  // P3 the owner is told
  const told = sql(`select count(*) from msg_notification where staff_id = '${ownerId}' and kind = 'lead-replied' and item_id = '${lead.id}'`);
  const bell = await api(O, "GET", "/platform/me/notifications/unread-count");
  ok("R1.52 P3: the lead's owner gets one lead-replied notice for the lead, and their bell counts it (PF-19mi part 3, #5692)", told === "1" && Number(bell.body?.count ?? bell.body?.unread ?? 0) >= 1, { told, bell: bell.body });

  // P4 Unmatched → Link → learn → the next files itself
  const pr = (await api(O, "POST", `/front-office/leads/${(await api(O, "POST", "/front-office/leads", { requestId: crypto.randomUUID(), givenNames: "Client D", familyName: "Sample", email: "client-d@sample.example", source: "Referral" })).body.id}/engage`)).body as { id: string; number: string };
  const d2 = await api(O, "POST", "/platform/fake-mailbox/deliver", { mailboxId: MB, from: "cousin-d@sample.example", subject: "For Client D", text: "Sending this for my cousin." });
  await p.goto(`${BASE}/account`); await p.getByRole("link", { name: "Unmatched emails", exact: true }).first().click();
  await p.locator("[data-unmatched-row]").first().waitFor({ timeout: 20_000 });
  await p.locator("[data-unmatched-link]").first().click();
  await p.getByRole("dialog").waitFor({ timeout: 20_000 });
  await p.locator("[data-link-search]").fill("Client D");
  await p.locator(`[data-link-option="${pr.id}"]`).click({ timeout: 20_000 });
  await p.locator("[data-link-learn]").check(); await shot(p, "p4-link-panel");
  await p.locator("[data-link-submit]").click();
  await p.locator("[data-unmatched-empty]").waitFor({ timeout: 20_000 });
  const d3 = await api(O, "POST", "/platform/fake-mailbox/deliver", { mailboxId: MB, from: "cousin-d@sample.example", subject: "For Client D again", text: "One more." });
  ok("R1.52 P4: a stranger's email goes to Unmatched; Link to the prospect with the address learned; the next one files itself",
    d2.body?.outcome === "unmatched" && d3.body?.outcome === "filed" && sql(`select filed_kind || ':' || filed_by from msg_email where subject = 'For Client D again'`) === "fo-prospect:RULE", { d2: d2.body, d3: d3.body });

  // P10 reload and back keep the page whole
  await p.reload(); await p.locator("[data-unmatched-empty]").waitFor({ timeout: 20_000 });
  await p.goBack(); await p.waitForLoadState("networkidle").catch(() => undefined);
  ok("R1.52 P10: reload after Link keeps the row gone; back lands on a whole page (no error)", (await p.locator("main").count()) === 1 && (await p.locator("[data-route-error], [data-error-page]").count()) === 0);

  // P5 reply: from the page (a person, R1.52-F2), then the send underneath
  await p.goto(`${BASE}/front-office/leads/${lead.id}`); await p.locator("[data-email-thread-toggle]").first().click({ timeout: 20_000 });
  const replyButton = p.locator("[data-email-reply]").first();
  await replyButton.waitFor({ timeout: 20_000 }).catch(() => undefined);
  await shot(p, "p5-lead-thread-open");
  const E1 = sql(`select id from msg_email where subject = 'My documents for the work permit'`);
  let p5a = false, p5aInfo: unknown = {};
  if (await replyButton.count()) {
    await replyButton.click();
    const from = await p.locator("[data-email-reply-from]").innerText().catch(() => "");
    await p.locator("[data-email-reply-send]").click();   // empty first: named on the field
    const emptyMsg = await p.locator("[data-email-reply-form]").innerText();
    await shot(p, "p5-reply-empty");
    await p.locator("[data-email-reply-text]").fill("Thank you, received. Merci — 谢谢.");
    await p.locator("[data-email-reply-send]").click();
    const done = await p.locator("[data-email-reply-done]").filter({ hasText: /Reply (sent|on its way)/ }).waitFor({ timeout: 20_000 }).then(() => true, () => false);
    const doneText = await p.locator("[data-email-reply-done]").innerText().catch(() => "");
    await shot(p, "p5-reply-sent");
    const ob = sql(`select o.channel || '|' || o.address from msg_outbox o where o.firm_id = '${A}' and o.channel = 'EMAIL' order by o.created_at desc limit 1`);
    p5a = /^From ••••@/.test(from) && !from.includes(mbAddr) && emptyMsg.includes("Write something to send.") && done && ob === "EMAIL|client-c@sample.example";
    p5aInfo = { from, done, doneText, ob, empty: emptyMsg.includes("Write something to send.") };
  }
  ok("R1.52 P5a: a person replies from the lead's email thread: From the firm mailbox (masked), empty refused in words, sent To the lead (one outbox row)", p5a, p5aInfo);
  const r1 = await api(O, "POST", `/platform/emails/${E1}/reply`, { text: "Thank you, received (API).", idempotencyKey: `qa-r152-${Date.now()}` });
  const row = r1.body?.outboxId ? sql(`select channel || '|' || address || '|' || state from msg_outbox where id = '${r1.body.outboxId}'`) : "";
  const audit = sql(`select count(*) from audit_event where firm_id = '${A}' and action = 'mail.sent'`);
  ok("R1.52 P5b: the send underneath: a reply goes as the firm mailbox To the lead, one outbox row, one audit line per reply (2 so far)",
    r1.status < 300 && r1.body?.to === "client-c@sample.example" && row.includes("client-c@sample.example") && audit === "2", { s: r1.status, b: r1.body, row, audit });
  const again = await api(O, "POST", `/platform/emails/${E1}/reply`, { text: "Twice.", idempotencyKey: "qa-r152-twice" });
  const again2 = await api(O, "POST", `/platform/emails/${E1}/reply`, { text: "Twice.", idempotencyKey: "qa-r152-twice" });
  const twiceRows = sql(`select count(*) from msg_outbox where firm_id = '${A}' and idempotency_key like '%qa-r152-twice%'`);
  ok("R1.52 P5d: the same reply sent twice (same key) goes once: one answer id, repeated, and exactly one outbox row for the key", again.status < 300 && again2.status < 300 && again2.body?.outboxId === again.body?.outboxId && again2.body?.repeated === true && twiceRows === "1", { a: again.body, b: again2.body, twiceRows });
  const blank = await api(O, "POST", `/platform/emails/${E1}/reply`, { text: "   ", idempotencyKey: `qa-r152-b-${Date.now()}` });
  ok("R1.52 P5c: a reply of spaces only is refused, named, in plain words", blank.status === 422 && typeof blank.body?.message === "string", blank.body);
  // The sample firm has no Read-only person: the Case officer's grant is made READ_ONLY for this step, then restored (as
  // tests/check_pf19ms_reply_browser.ts does; Case officers may send, migration pf3_platform_tables).
  const [coId] = staffOfRole("CASE_OFFICER");
  rawSql(`update platform_role_grant set role = 'READ_ONLY' where staff_id = '${coId}' and ended_at is null`);
  const roStaff = staffOfRole("READ_ONLY")[1];
  let p5e: unknown = { roStaff: roStaff ?? "none in sample-firm" }, p5eOk = false;
  if (roStaff) {
    const pro = await page(roStaff);
    await pro.goto(`${BASE}/front-office/leads/${lead.id}`);
    const seenLead = await pro.locator("[data-email-thread-toggle]").first().waitFor({ timeout: 15_000 }).then(() => true, () => false);
    if (seenLead) await pro.locator("[data-email-thread-toggle]").filter({ hasText: "My documents" }).first().click();
    const greyed = seenLead ? await pro.locator("[data-email-reply]").first().getAttribute("aria-disabled").catch(() => null) : null;
    const why = seenLead ? await pro.locator("[data-email-reply-why]").first().innerText().catch(() => "") : "";
    if (seenLead) await shot(pro, "p5e-reply-greyed");
    const roReply = await api(await tokenOf(pro), "POST", `/platform/emails/${E1}/reply`, { text: "x", idempotencyKey: `qa-r152-ro-${Date.now()}` });
    p5eOk = roReply.status === 403 && typeof roReply.body?.title === "string" && seenLead && greyed === "true" && why === "Your role can't send emails — ask a colleague.";
    p5e = { roStaff, seenLead, greyed, why, s: roReply.status, b: roReply.body };
    await pro.context().close();
  }
  rawSql(`update platform_role_grant set role = 'CASE_OFFICER' where staff_id = '${coId}' and ended_at is null`);
  ok("R1.52 P5e: a role without send-email (Read only / Billing) sees the lead's thread with Reply greyed and the reason in words; the API refuses 403 (Problem Details)", p5eOk, p5e);
  // P6 the reply is on the record
  let sent = "";
  for (let i = 0; i < 60 && !/SENT|DELIVERED/.test(sent); i++) { await new Promise((r) => setTimeout(r, 1000)); sent = r1.body?.outboxId ? sql(`select state from msg_outbox where id = '${r1.body.outboxId}'`) : ""; }
  await api(O, "POST", "/platform/fake-mailbox/deliver", { mailboxId: MB, from: "client-c@sample.example", subject: "Sync nudge", text: "x" });   // runs the sync now
  const out = sql(`select count(*) from msg_email where direction = 'OUTBOUND' and filed_id = '${lead.id}'`);
  await p.goto(`${BASE}/front-office/leads/${lead.id}`); await p.locator("[data-email-thread-toggle]").filter({ hasText: "My documents" }).first().click({ timeout: 20_000 });
  await p.waitForTimeout(600);
  const section = await p.locator("[data-email-section]").innerText();
  const onPage = section.includes("Thank you, received. Merci") && section.includes("Thank you, received (API).");
  await shot(p, "p6-reply-on-record");
  ok("R1.52 P6: the reply is sent and stored as an outbound email filed on the lead, and the lead's thread shows both the screen's and the API's reply (\"files replies on the record\")", /SENT|DELIVERED/.test(sent) && Number(out) >= 2 && onPage, { out, sent, onPage });

  // P7 no SMS
  const enumVals = rawSql(`select string_agg(enumlabel, ',') from pg_enum e join pg_type t on t.oid = e.enumtypid where t.typname = 'MsgChannel'`).trim();
  const sms = await api(O, "POST", `/platform/emails/${E1}/reply`, { text: "x", idempotencyKey: "qa-sms", channel: "SMS" });
  ok("R1.52 P7: no SMS anywhere: MsgChannel is EMAIL,WHATSAPP; an SMS field is refused 422", enumVals === "EMAIL,WHATSAPP" && sms.status === 422, { enumVals, s: sms.status });

  // P8 WhatsApp page
  const wa = await p.goto(`${BASE}/front-office/whatsapp`).then(async () => (await p.locator("main").innerText()).toLowerCase().includes("whatsapp"), () => false);
  ok("R1.52 P8: WhatsApp stays switched off for a person (Release 2, P-960 (1)): no WhatsApp page", !wa);

  // P13 Move and Un-file, as a person (R1.52-F3): the prospect's filed email → Move to the lead; then Un-file it there
  const E2 = sql(`select id from msg_email where subject = 'For Client D again'`);
  await p.goto(`${BASE}/front-office/prospects/${pr.id}`); await p.locator("[data-email-section]").waitFor({ timeout: 20_000 });
  await p.locator("[data-email-thread-toggle]").filter({ hasText: "For Client D again" }).first().click({ timeout: 20_000 });
  await p.locator(`[data-email-move="${E2}"]`).click({ timeout: 20_000 });
  await p.locator("[data-move-search]").fill("Client C");
  await p.locator(`[data-move-option="${lead.id}"]`).check({ timeout: 20_000 }); await shot(p, "p13-move-panel");
  await p.locator("[data-move-submit]").click();
  await p.getByText(/^Moved to /).first().waitFor({ timeout: 20_000 }).catch(() => undefined);
  const movedTo = sql(`select filed_kind || ':' || filed_id from msg_email where id = '${E2}'`);
  await p.goto(`${BASE}/front-office/leads/${lead.id}`); await p.locator("[data-email-section]").waitFor({ timeout: 20_000 });
  await p.locator("[data-email-thread-toggle]").filter({ hasText: "For Client D again" }).first().click({ timeout: 20_000 });
  await p.locator(`[data-email-unfile="${E2}"]`).click({ timeout: 20_000 });
  await p.getByRole("dialog").waitFor({ timeout: 20_000 }); await shot(p, "p13-unfile-confirm");
  await p.locator("[data-unfile-confirm]").click();
  await p.getByText("Un-filed. It is back in Unmatched.").first().waitFor({ timeout: 20_000 }).catch(() => undefined);
  await shot(p, "p13-unfiled");
  const unfiled = sql(`select coalesce(filed_id::text, '-') || '|' || (select state from msg_unmatched where email_id = '${E2}' order by created_at desc limit 1) from msg_email where id = '${E2}'`);
  const refiled = sql(`select count(*) from audit_event where firm_id = '${A}' and action = 'mail.refiled'`);
  const e2Actions = sql(`select string_agg(detail->>'action', ',' order by at) from audit_event where firm_id = '${A}' and action = 'mail.refiled' and entity_key = '${E2}'`);
  await p.goto(`${BASE}/platform/unmatched`); await p.locator("[data-unmatched-row]").first().waitFor({ timeout: 20_000 }).catch(() => undefined);
  const inUnmatched = (await p.locator("main").innerText()).includes("For Client D again");
  ok("R1.52 P13: a person Moves the prospect's email to the lead, then Un-files it; it is back in Unmatched; one mail.refiled line each: this email's are exactly move, unfile; the firm's are 3 with Link's",
    movedTo === `fo-lead:${lead.id}` && unfiled.startsWith("-|OPEN") && refiled === "3" && e2Actions === "move,unfile" && inUnmatched, { movedTo, unfiled, refiled, e2Actions, inUnmatched });

  // P9 wrong role by URL
  const po = await page(officerEmail!);
  await po.goto(`${BASE}/platform/connections`);
  const forb = await po.locator("[data-mailbox-forbidden]").waitFor({ timeout: 20_000 }).then(() => true, () => false);
  const COt = await tokenOf(po);
  const c403 = await api(COt, "POST", "/platform/mailboxes/connect", { kind: "FIRM" });
  ok("R1.52 P9: a Case officer opening Connections by URL is refused in words; the API is 403", forb && c403.status === 403 && (await po.locator("[data-mailbox-connect]").count()) === 0, { forb, s: c403.status });

  // P11 widths
  const wide: Record<string, boolean> = {};
  for (const w of [400, 1024, 1440]) {
    const q = await page(ownerEmail!, w);
    for (const path of ["/platform/connections", "/platform/unmatched", `/front-office/leads/${lead.id}`]) {
      await q.goto(`${BASE}${path}`); await q.waitForLoadState("networkidle").catch(() => undefined); await q.waitForTimeout(400);
      wide[`${w}${path.slice(0, 20)}`] = await sideways(q);
      if (w === 400) await shot(q, `p11-400${path.replace(/[/]/g, "_").slice(0, 30)}`);
    }
    await q.context().close();
  }
  ok("R1.52 P11: no sideways scroll at 400, 1024, 1440 on Connections, Unmatched and the lead page", Object.values(wide).every((v) => !v), wide);

  // P12 disconnect
  const pd = await page(ownerEmail!);
  await pd.goto(`${BASE}/platform/connections`); await pd.locator("[data-mailbox-card]").waitFor({ timeout: 20_000 });
  await pd.getByRole("button", { name: /^Disconnect/ }).first().click();
  await pd.getByRole("dialog").waitFor({ timeout: 20_000 }); await shot(pd, "p12-disconnect-confirm");
  await pd.getByRole("dialog").getByRole("button", { name: /^Disconnect/ }).click();
  const back = await pd.getByRole("button", { name: "Connect your email" }).waitFor({ timeout: 20_000 }).then(() => true, () => false);
  ok("R1.52 P12: Disconnect → confirmation → DISCONNECTED; Connect your email is the next step; filed mail kept",
    back && sql(`select status from msg_mailbox where id = '${MB}'`) === "DISCONNECTED" && sql(`select count(*) from msg_email where filed_id = '${lead.id}'`) !== "0");
} catch (e) {
  ok("R1.52 walk ran to its end", false, String(e).slice(0, 400));
} finally {
  await browser.close();
}
process.exit(summary() ? 1 : 0);
