// PF-19ms PR 2 (R1.52-F2, QA-926; concept screens/R1.52 BR-8 reply, BR-9, walk W5; challenge M4, M5; Lead 42 on #5482
// answers 2 and 3: Reply only): Reply on a record's email thread, walked in a browser on an isolated copy (never :4400), on
// MailboxPort's fake through the copy's stand-in consent page and "deliver + sync now" door (local only), with the API and
// the database read underneath:
//   R1  keyboard only: the Owner opens a lead's filed email thread → Reply → the From line (••••@firm.example) before Send
//       → writes → Send: the page says to whom it went, one outbox row (the firm mailbox, To the lead), one mail.sent audit
//       line of ids naming the email replied to; focus back on Reply (BR-8);
//   R2  the reply joins the same thread on the same record: the mailbox sends it, the sync files it OUTBOUND on the lead
//       under the original's thread, and the page shows it inside that thread (BR-8, AG-10-14);
//   and each rule's fail: a blank reply is refused on the page and nothing is written; Escape closes the form, nothing
//   written; a person whose role cannot send sees Reply greyed with "Your role can't send emails — ask a colleague." and the
//   API refuses (403); a thread from a colleague's own mailbox shows Reply greyed with "This email came to a colleague's
//   own mailbox." and the API refuses (403) (BR-9, M5); axe-core (WCAG 2.2 A/AA) on the open form at 1440 and 1024; no
//   sideways scroll at 1024.
// Sample data only, US$0, no model call, live AI off. Screenshots (deviceScaleFactor 1) in product/screens/R1.52/screenshots/.
// Run from prototype/:
//   zsh studio/tools/isolated.sh pf19msr 4442 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_pf19ms_reply_browser.ts 4442 xr_studio_pf19msr
// (the form run-suites.sh reads; it starts and stops the copy itself. By hand, stop it after: isolated.sh pf19msr 4442 stop)
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium, type Page } from "playwright";
import { client, recorder } from "./runtime/api.ts";

const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");
const launchLib = createRequire(import.meta.url)("../acceptance/lib/launch-options.cjs") as { chromiumOptions: (o: Record<string, unknown>) => Record<string, unknown> };
const [PORT, DBNAME] = [Number(process.argv[2] ?? 4442), process.argv[3] ?? "xr_studio_pf19msr"];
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
const axe = async (p: Page, scope = "main") => (await p.waitForTimeout(250), await new AxeBuilder({ page: p }).include(scope).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations;
const ids = (v: { id: string }[]) => v.map((x) => x.id);
const shot = (p: Page, name: string) => p.screenshot({ path: join(SHOTS, `${name}.png`), fullPage: true });
const sideways = (p: Page) => p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 1);
const focused = (p: Page, selector: string) => p.evaluate((s) => !!document.activeElement?.matches(s), selector);
async function tabTo(p: Page, selector: string, n = 300): Promise<boolean> {
  for (let i = 0; i < n; i++) { await p.keyboard.press("Tab"); if (await focused(p, selector)) return true; }
  return false;
}
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

const A = sql(`select id from platform_firm where key = 'sample-firm'`);
if (!A) { console.error("STOP  no Sample firm on this copy (start it with isolated.sh)"); process.exit(2); }
if (sql(`select count(*) from msg_mailbox`) !== "0") { console.error("STOP  this copy already holds a mailbox: start a fresh isolated copy"); process.exit(2); }
const staffOfRole = (role: string) => sql(`select s.id || '|' || s.email from platform_staff s join platform_role_grant g on g.staff_id = s.id and g.ended_at is null where s.firm_id = '${A}' and g.role = '${role}' order by s.email limit 1`).split("|");
const [, ownerEmail] = staffOfRole("OWNER"), [officerId, officerEmail] = staffOfRole("CASE_OFFICER");
// The Read-only person: holds agent/communication:view, never agent/communication:send-email (the Sample seed's Case officer
// holds it, so their staff row is given the Read-only role on this copy, as check_pf19ms_browser.ts does).
sql(`update platform_role_grant set role = 'READ_ONLY' where staff_id = '${officerId}' and ended_at is null`);
const [, managerEmail] = sql(`select s.id || '|' || s.email from platform_staff s join platform_role_grant g on g.staff_id = s.id and g.ended_at is null where s.firm_id = '${A}' and g.role = 'CASE_MANAGER' and not exists (select 1 from platform_role_grant o where o.staff_id = s.id and o.ended_at is null and o.role = 'OWNER') limit 1`).split("|");

const browser = await chromium.launch(launchLib.chromiumOptions({ headless: !process.env.HEADED }));
const page = async (email: string, width = 1440) => {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: "reduce", deviceScaleFactor: 1 }), p = await ctx.newPage();
  await p.goto(`${BASE}/account`);
  await p.getByLabel("Firm key").fill("sample-firm"); await p.getByLabel("Work email").fill(email); await p.getByRole("button", { name: "Sign in", exact: true }).click();
  await p.locator("[data-account], [data-terms-page]").first().waitFor({ timeout: 20_000 });
  return p;
};
const tokenOf = (q: Page) => q.evaluate(() => String((JSON.parse(sessionStorage.getItem("xr-staff-session") ?? "{}") as { token?: string }).token ?? ""));
/** Connect a mailbox as a person: the firm's from Connections, one's own from My account → Email (Gmail → Allow). */
async function connect(p: Page, path: string, address?: string) {
  await p.goto(`${BASE}${path}`);
  await p.getByRole("button", { name: "Connect your email" }).click({ timeout: 20_000 });
  await p.getByRole("button", { name: "Gmail" }).click();
  if (address) await p.getByLabel("Test mailbox address").fill(address, { timeout: 20_000 });   // one address has one role
  await p.getByRole("button", { name: "Allow (test mailbox)" }).click({ timeout: 20_000 });
  await p.locator("[data-mailbox-card]").waitFor({ timeout: 20_000 });
}
const openThread = async (p: Page, leadId: string, subject: string) => {
  await p.goto(`${BASE}/front-office/leads/${leadId}`);
  const t = p.locator("[data-email-thread]").filter({ hasText: subject }).first();
  await t.locator("[data-email-thread-toggle]").click({ timeout: 20_000 });
  return t;
};

try {
  // ----------------------------------------------------------------------------- set-up: the firm mailbox, a lead, its email
  const p = await page(ownerEmail!);
  await connect(p, "/platform/connections");
  const O = await tokenOf(p);
  const MB = sql(`select id from msg_mailbox where firm_id = '${A}' and owner_staff_id is null and status = 'CONNECTED'`);
  const lead = (await api(O, "POST", "/front-office/leads", { requestId: crypto.randomUUID(), givenNames: "Client R", familyName: "Sample", email: "client-r@sample.example", source: "Referral" })).body as { id: string };
  const SUBJ = "Question about my work permit";
  const d1 = await api(O, "POST", "/platform/fake-mailbox/deliver", { mailboxId: MB, from: "client-r@sample.example", subject: SUBJ, text: "Hello, which documents do I send?" });
  const E1 = sql(`select id from msg_email where subject = '${SUBJ}'`), T1 = sql(`select thread_key from msg_email where id = '${E1}'`);
  if (d1.body?.outcome !== "filed" || !E1) { console.error("STOP  the lead's email was not filed", d1.body); process.exit(2); }

  // ----------------------------------------------------------------------------- R1: reply, keyboard only
  await p.goto(`${BASE}/front-office/leads/${lead.id}`); await p.locator("[data-email-thread]").first().waitFor({ timeout: 20_000 });
  ok("PF-19ms R1 keyboard: Tab reaches the thread's disclosure button", await tabTo(p, "[data-email-thread-toggle]"));
  await p.keyboard.press("Enter");
  const reply = p.locator("[data-email-reply]").first();
  await reply.waitFor({ timeout: 20_000 });
  ok("PF-19ms R1 keyboard: Tab reaches Reply on the open thread; it is offered (not greyed) on a firm mailbox's thread to the Owner",
    await tabTo(p, "[data-email-reply]", 30) && (await reply.getAttribute("aria-disabled")) === null && (await p.locator("[data-email-reply-why]").count()) === 0);
  await p.keyboard.press("Enter");
  await p.locator("[data-email-reply-form]").waitFor({ timeout: 10_000 });
  const from = await p.locator("[data-email-reply-from]").innerText();
  ok("PF-19ms R1/BR-8: the form opens on the reply box, the From line shows the masked mailbox before Send (never the full address)",
    await focused(p, "[data-email-reply-text]") && from === "From ••••@firm.example" && !(await p.locator("main").innerText()).includes("info@firm.example"), from);
  const vForm = await axe(p); await shot(p, "r1-reply-form-1440");
  ok("PF-19ms R1: the open Reply form has no WCAG 2.2 A/AA violation at 1440", vForm.length === 0, ids(vForm));

  // fail: blank → refused on the page, nothing written
  const before = sql(`select count(*) from msg_outbox where idempotency_key like 'mailbox-reply:%'`);
  const onSend = await tabTo(p, "[data-email-reply-send]", 1);   // the box → Send, one Tab (the hint is text, not a stop)
  await p.keyboard.press("Enter");
  await p.getByText("Write something to send.").waitFor({ timeout: 10_000 });
  ok("PF-19ms R1 fail: Send with nothing written says \"Write something to send.\" as an alert, focus back in the box, nothing sent",
    onSend && await focused(p, "[data-email-reply-text]") && (await p.getByRole("alert").filter({ hasText: "Write something to send." }).count()) === 1
    && sql(`select count(*) from msg_outbox where idempotency_key like 'mailbox-reply:%'`) === before);

  // fail: Escape closes, nothing written, focus back on Reply
  await p.keyboard.type("Not this one.");
  await p.keyboard.press("Escape"); await p.waitForTimeout(200);
  const afterEsc = { form: await p.locator("[data-email-reply-form]").count(), active: await p.evaluate(() => document.activeElement?.outerHTML.slice(0, 120)) };
  ok("PF-19ms R1 fail: Escape closes the form, focus back on Reply, nothing sent",
    (await p.locator("[data-email-reply-form]").count()) === 0 && await focused(p, "[data-email-reply]") && sql(`select count(*) from msg_outbox where idempotency_key like 'mailbox-reply:%'`) === before, afterEsc);

  // pass: the draft closed by Escape is kept for the next Reply (review nit 3); then send
  await p.keyboard.press("Enter");
  await p.locator("[data-email-reply-text]").waitFor({ timeout: 10_000 });
  ok("PF-19ms R1: a draft closed by Escape is still there on the next Reply", (await p.locator("[data-email-reply-text]").inputValue()) === "Not this one.");
  // fail: zero-width characters alone are nothing to send (break m4)
  await p.locator("[data-email-reply-text]").fill("\u200B\u200B\uFEFF");
  await p.locator("[data-email-reply-send]").click();
  await p.getByText("Write something to send.").waitFor({ timeout: 10_000 });
  ok("PF-19ms R1 fail: a reply of zero-width characters only is refused on the page, nothing sent", sql(`select count(*) from msg_outbox where idempotency_key like 'mailbox-reply:%'`) === before);
  await p.locator("[data-email-reply-text]").fill("");
  await p.locator("[data-email-reply-text]").focus();
  await p.keyboard.type("Thank you. Please send your passport and your job offer.");
  // A lost answer: the server wrote the row, the page got a 503; the retry posts the same email with the same key, so the
  // server answers the first row and nothing is sent twice. Focus stays in the box (m3). The re-read case is below (M1).
  const posts: string[] = [];
  await p.route("**/api/platform/emails/*/reply", async (r) => {
    posts.push(`${new URL(r.request().url()).pathname}|${(r.request().postDataJSON() as { idempotencyKey: string }).idempotencyKey}`);
    if (posts.length === 1) { await r.fetch(); await r.fulfill({ status: 503, contentType: "application/problem+json", body: JSON.stringify({ title: "Try again", detail: "The answer was lost. Try again." }) }); }
    else await r.continue();
  });
  await p.locator("[data-email-reply-send]").click();
  await p.getByText("The answer was lost. Try again.").waitFor({ timeout: 20_000 });
  await p.waitForFunction(() => !!document.activeElement?.matches("[data-email-reply-text]"), null, { timeout: 5_000 }).catch(() => undefined);
  ok("PF-19ms R1 break m3: after a failed send the focus is back in the reply box, the words shown", await focused(p, "[data-email-reply-text]"));
  await p.locator("[data-email-reply-text]").focus();
  const sendNext = await tabTo(p, "[data-email-reply-send]", 1); await p.keyboard.press("Enter");
  const done = p.locator("[data-email-reply-done]");
  await done.waitFor({ timeout: 20_000 });
  await p.waitForFunction(() => !!document.activeElement?.matches("[data-email-reply]"), null, { timeout: 5_000 }).catch(() => undefined);   // focus returns on the next frame; checked below
  const doneText = await done.innerText();
  const OB = sql(`select id from msg_outbox where idempotency_key like 'mailbox-reply:%' order by created_at desc limit 1`);
  const row = sql(`select channel || '|' || address || '|' || class from msg_outbox where id = '${OB}'`);
  const audit = sql(`select count(*) || '|' || max(entity_key) || '|' || max(actor) || '|' || max(detail->>'replyTo') || '|' || max(detail->>'mailboxId') from audit_event where firm_id = '${A}' and action = 'mail.sent'`);
  const auditText = sql(`select summary || ' ' || detail::text from audit_event where firm_id = '${A}' and action = 'mail.sent' limit 1`);
  await shot(p, "r1-reply-sent-1440");
  ok("PF-19ms R1/BR-8 pass: Send → the page says it is on its way (or sent) from ••••@firm.example to the lead (role status), focus back on Reply, the form closed",
    // Fresh review 10: this Send is the retry of a written row, so the worker may already have sent it: either wording is right.
    sendNext && ["Reply on its way from ••••@firm.example to client-r@sample.example. It joins this thread once the mailbox has sent it.", "Reply sent from ••••@firm.example to client-r@sample.example."].includes(doneText) && (await done.getAttribute("role")) === "status"
    && await focused(p, "[data-email-reply]") && (await p.locator("[data-email-reply-form]").count()) === 0, { sendNext, doneText, role: await done.getAttribute("role"), focusOnReply: await focused(p, "[data-email-reply]") });
  ok("PF-19ms R1 underneath: one outbox row, EMAIL To the lead, TRANSACTIONAL; one mail.sent audit line naming that row, the Owner, the email replied to and the firm mailbox",
    !!OB && row === "EMAIL|client-r@sample.example|TRANSACTIONAL" && audit.startsWith(`1|${OB}|staff:`) && audit.endsWith(`|${E1}|${MB}`), { row, audit });
  ok("PF-19ms R1 underneath: the audit line holds ids only (no subject, no text, no address, SA-11-37)",
    !!auditText && !auditText.includes("client-r@") && !auditText.includes("passport") && !auditText.includes(SUBJ), auditText);
  await p.unroute("**/api/platform/emails/*/reply");
  ok("PF-19ms R1: the retry after a lost answer posts the same email with the same key; one outbox row",
    posts.length === 2 && posts[0] === posts[1] && posts[0]!.includes(`/emails/${E1}/reply`), posts);
  ok("PF-19ms R1: the same reply is not sent twice (a second click after the answer opens a new reply, not a resend)",
    sql(`select count(*) from msg_outbox where idempotency_key like 'mailbox-reply:%'`) === String(Number(before) + 1));

  // ----------------------------------------------------------------------------- R2: the reply joins the same thread
  let state = "";
  for (let i = 0; i < 60 && !/SENT|DELIVERED|FAILED|SUPPRESSED/.test(state); i++) { await sleep(500); state = sql(`select state from msg_outbox where id = '${OB}'`); }
  // The sync runs when the next email comes in (the door's own "sync now"); the sent copy is brought in with it.
  await api(O, "POST", "/platform/fake-mailbox/deliver", { mailboxId: MB, from: "someone-else@sample.example", subject: "Sync nudge", text: "x" });
  const out = sql(`select count(*) || '|' || coalesce(max(thread_key), '') || '|' || coalesce(max(filed_kind || ':' || filed_id), '') from msg_email where direction = 'OUTBOUND' and mailbox_id = '${MB}'`);
  ok("PF-19ms R2 underneath: the mailbox sent the reply, and the sync filed it OUTBOUND on the same lead under the original's thread",
    /SENT|DELIVERED/.test(state) && out === `1|${T1}|fo-lead:${lead.id}`, { state, out, thread: T1 });
  const t1 = await openThread(p, lead.id, SUBJ);
  await t1.locator("[data-email-message]").nth(1).waitFor({ timeout: 10_000 }).catch(() => undefined);
  const msgs = await t1.locator("[data-email-message]").allInnerTexts();
  await shot(p, "r2-reply-in-thread-1440");
  ok("PF-19ms R2/BR-8 pass: the lead's thread now holds two emails, the client's then the reply (from ••••@firm.example), in one thread",
    msgs.length === 2 && msgs[0]!.includes("client-r@sample.example") && msgs[1]!.startsWith("••••@firm.example") && msgs[1]!.includes("passport")
    && (await p.locator("[data-email-thread]").filter({ hasText: SUBJ }).count()) === 1, msgs);

  // ----------------------------------------------------------------------------- break M1: a re-read before the retry
  // The first answer is lost after the server wrote the row; then the list is read again (a reply in another open thread
  // on the page) and the thread now shows a newer message. The retry must still answer the email it first answered, with
  // the same key: one row for this reply. Answering the newest message instead would be a new server key, a second email.
  {
    const leadM = (await api(O, "POST", "/front-office/leads", { requestId: crypto.randomUUID(), givenNames: "Client M", familyName: "Sample", email: "client-m@sample.example", source: "Referral" })).body as { id: string };
    for (const subject of ["M1 first thread", "M1 other thread"]) await api(O, "POST", "/platform/fake-mailbox/deliver", { mailboxId: MB, from: "client-m@sample.example", subject, text: `Hello, ${subject}.` });
    const EM1 = sql(`select id from msg_email where subject = 'M1 first thread'`), EM2 = sql(`select id from msg_email where subject = 'M1 other thread'`);
    const tA = await openThread(p, leadM.id, "M1 first thread");
    const tB = p.locator("[data-email-thread]").filter({ hasText: "M1 other thread" }).first();
    await tB.locator("[data-email-thread-toggle]").click();
    await tB.locator("[data-email-reply]").click(); await tB.locator("[data-email-reply-text]").fill("Reply in the other thread.");
    await tA.locator("[data-email-reply]").click(); await tA.locator("[data-email-reply-text]").fill("Reply in the first thread.");
    const mPosts: string[] = [], bPosts: string[] = [];
    await p.route("**/api/platform/emails/*/reply", async (r) => {
      const at = `${new URL(r.request().url()).pathname}|${(r.request().postDataJSON() as { idempotencyKey: string }).idempotencyKey}`;
      if (at.includes(`/emails/${EM1}/`)) mPosts.push(at); else if (at.includes(`/emails/${EM2}/`)) bPosts.push(at);
      // thread A's first Send: written, then the answer is lost (a 503: the outcome is not known to the page)
      if (mPosts.length === 1 && at.includes(`/emails/${EM1}/`)) { await r.fetch(); await r.fulfill({ status: 503, contentType: "application/problem+json", body: JSON.stringify({ title: "Try again", detail: "The answer was lost. Try again." }) }); }
      // thread B's first Send: refused before anything is written (a 409 that never reaches the server)
      else if (bPosts.length === 1 && at.includes(`/emails/${EM2}/`)) await r.fulfill({ status: 409, contentType: "application/problem+json", body: JSON.stringify({ title: "Mailbox not connected", detail: "Refused for this check.", code: "MAILBOX_NOT_CONNECTED" }) });
      else await r.continue();
    });
    // From now on the list shows a newer message in the first thread (a real email's id: answering it would be a new key).
    await p.route("**/api/platform/emails?kind=*", async (r) => {
      const res = await r.fetch(), j = await res.json() as { threads: { subject: string | null; count: number; messages: { id: string; text: string | null }[] }[] };
      for (const th of j.threads) if (th.subject === "M1 first thread") { th.messages.push({ ...th.messages.at(-1)!, id: EM2, text: "A newer message." }); th.count++; }
      await r.fulfill({ response: res, json: j });
    });
    const boxA = tA.locator("[data-email-reply-text]"), boxB = tB.locator("[data-email-reply-text]");
    await tA.locator("[data-email-reply-send]").click();
    await tA.getByText("The answer was lost. Try again.").waitFor({ timeout: 20_000 });
    // Fresh review 9: the outcome is unknown, so the words are locked until a retry is answered (an edit could otherwise
    // be called unsent while it went, or go twice).
    const lockedA = { readOnly: await boxA.evaluate((el) => (el as HTMLTextAreaElement).readOnly), says: (await tA.locator("[data-email-reply-form]").innerText()).includes("Your last Send may already have gone") };
    await boxA.press("End"); await p.keyboard.type(" EDIT");
    const unchangedA = (await boxA.inputValue()) === "Reply in the first thread.";
    ok("PF-19ms break 9: after a Send whose outcome is unknown, the reply's words are locked and the page says why; typing changes nothing", lockedA.readOnly && lockedA.says && unchangedA, { ...lockedA, unchangedA });
    // A refusal wrote nothing: the box stays editable, and the edited words go as one new reply (a new key).
    await tB.locator("[data-email-reply-send]").click();
    await tB.getByText("Refused for this check.").waitFor({ timeout: 20_000 });
    const editableB = !(await boxB.evaluate((el) => (el as HTMLTextAreaElement).readOnly));
    await boxB.fill("Reply in the other thread, corrected.");
    await tB.locator("[data-email-reply-send]").click();   // its answer reads the list again
    await tB.locator("[data-email-reply-done]").waitFor({ timeout: 20_000 });
    ok("PF-19ms break 9: after a refusal the words stay editable; the edited reply then goes once, under a new key",
      editableB && bPosts.length === 2 && bPosts[0] !== bPosts[1] && sql(`select count(*) from msg_outbox where idempotency_key like 'mailbox-reply:%:${EM2}:%'`) === "1", { editableB, bPosts });
    await tA.getByText("A newer message.").waitFor({ timeout: 20_000 });
    await tA.locator("[data-email-reply-send]").click();
    await tA.locator("[data-email-reply-done]").waitFor({ timeout: 20_000 });
    const doneA = await tA.locator("[data-email-reply-done]").innerText();
    await p.unrouteAll({ behavior: "wait" });   // a re-read still being answered finishes first (else "Route is already handled")
    const rowsForEM1 = sql(`select count(*) from msg_outbox where idempotency_key like 'mailbox-reply:%:${EM1}:%'`), rowsForEM2 = sql(`select count(*) from msg_outbox where idempotency_key like 'mailbox-reply:%:${EM2}:%'`);
    ok("PF-19ms break M1 pass: after a lost answer and a re-read that shows a newer message, the retry answers the same email with the same key and the same words; one row for that reply, and it is said to be on its way or sent",
      mPosts.length === 2 && mPosts[0] === mPosts[1] && rowsForEM1 === "1" && rowsForEM2 === "1" && /^Reply (on its way|sent) from ••••@firm\.example to client-m@sample\.example/.test(doneA), { mPosts, rowsForEM1, rowsForEM2, doneA });
  }

  // ----------------------------------------------------------------------------- fresh review 5: findings 11 and 12
  // 11: words typed while a Send is on its way would be sent stale under the same key, or wiped on success: the box is
  // read-only until the Send is answered. 12: a refusal to a retry says nothing about the earlier, unanswered Send, so
  // the key and the lock stay; after the mailbox is back the retry is the same reply, one row.
  {
    const deliver = async (who: string, subject: string) => {
      const l = (await api(O, "POST", "/front-office/leads", { requestId: crypto.randomUUID(), givenNames: who, familyName: "Sample", email: `${who.toLowerCase().replace(" ", "-")}@sample.example`, source: "Referral" })).body as { id: string };
      await api(O, "POST", "/platform/fake-mailbox/deliver", { mailboxId: MB, from: `${who.toLowerCase().replace(" ", "-")}@sample.example`, subject, text: `Hello, ${subject}.` });
      return { lead: l.id, email: sql(`select id from msg_email where subject = '${subject}'`) };
    };
    const rows = (em: string) => sql(`select count(*) from msg_outbox where idempotency_key like 'mailbox-reply:%:${em}:%'`);
    // 11: the first Send is slow, then fails before reaching the server; typing meanwhile changes nothing.
    const n = await deliver("Client N", "F11 slow send");
    const tN = await openThread(p, n.lead, "F11 slow send"), boxN = tN.locator("[data-email-reply-text]");
    await tN.locator("[data-email-reply]").click(); await boxN.fill("Words as sent.");
    const nPosts: string[] = [];
    await p.route("**/api/platform/emails/*/reply", async (r) => {
      nPosts.push((r.request().postDataJSON() as { idempotencyKey: string; text: string }).idempotencyKey);
      if (nPosts.length === 1) { await sleep(1500); await r.abort("failed"); } else await r.continue();
    });
    await tN.locator("[data-email-reply-send]").click();
    await sleep(300);
    const lockedWhileBusy = await boxN.evaluate((el) => (el as HTMLTextAreaElement).readOnly);
    await boxN.press("End").catch(() => undefined); await p.keyboard.type(" TYPED WHILE SENDING");
    const unchangedN = (await boxN.inputValue()) === "Words as sent.";
    await tN.locator("[data-email-reply-locked]").waitFor({ timeout: 20_000 });
    await tN.locator("[data-email-reply-send]").click();
    await tN.locator("[data-email-reply-done]").waitFor({ timeout: 20_000 });
    await p.unrouteAll({ behavior: "wait" });
    ok("PF-19ms fresh review 11: while a Send is on its way the words are read-only and typing changes nothing; the retry is the same reply, one row",
      lockedWhileBusy && unchangedN && nPosts.length === 2 && nPosts[0] === nPosts[1] && rows(n.email) === "1", { lockedWhileBusy, unchangedN, nPosts, rows: rows(n.email) });
    // 12: the first answer is lost after the row is written; the retry is refused (the mailbox lapsed); the next Send
    // must still carry the same key: one row.
    const q = await deliver("Client Q", "F12 refused retry");
    const tQ = await openThread(p, q.lead, "F12 refused retry"), boxQ = tQ.locator("[data-email-reply-text]");
    await tQ.locator("[data-email-reply]").click(); await boxQ.fill("Reply once.");
    const qPosts: string[] = [];
    await p.route("**/api/platform/emails/*/reply", async (r) => {
      qPosts.push((r.request().postDataJSON() as { idempotencyKey: string }).idempotencyKey);
      if (qPosts.length === 1) { await r.fetch(); await r.fulfill({ status: 503, contentType: "application/problem+json", body: JSON.stringify({ title: "Try again", detail: "The answer was lost. Try again." }) }); }
      else if (qPosts.length === 2) await r.fulfill({ status: 409, contentType: "application/problem+json", body: JSON.stringify({ title: "Mailbox not connected", detail: "The mailbox is not connected.", code: "MAILBOX_NOT_CONNECTED" }) });
      else await r.continue();
    });
    await tQ.locator("[data-email-reply-send]").click();
    await tQ.getByText("The answer was lost. Try again.").waitFor({ timeout: 20_000 });
    await tQ.locator("[data-email-reply-send]").click();
    await tQ.getByText("The mailbox is not connected.").waitFor({ timeout: 20_000 });
    const stillLocked = await boxQ.evaluate((el) => (el as HTMLTextAreaElement).readOnly);
    await tQ.locator("[data-email-reply-send]").click();
    await tQ.locator("[data-email-reply-done]").waitFor({ timeout: 20_000 });
    await p.unrouteAll({ behavior: "wait" });
    ok("PF-19ms fresh review 12: a refusal to a retry keeps the key and the lock; once the mailbox answers, the reply goes once",
      stillLocked && qPosts.length === 3 && new Set(qPosts).size === 1 && rows(q.email) === "1", { stillLocked, qPosts, rows: rows(q.email) });
  }

  // ----------------------------------------------------------------------------- BR-9 fail: a role that cannot send
  const ro = await page(officerEmail!);
  const RO = await tokenOf(ro);
  const roLead = await api(RO, "GET", `/platform/emails?kind=fo-lead&id=${lead.id}`);
  ok("PF-19ms BR-9 set-up: the Read-only person may read the lead's email (so the greyed Reply is what is tested)", roLead.status === 200, roLead.status);
  {
    const tr = await openThread(ro, lead.id, SUBJ);
    const rb = tr.locator("[data-email-reply]");
    const roLook = await rb.evaluate((el) => Number(getComputedStyle(el).opacity));   // greyed to the eye, not only to a screen reader
    await rb.focus(); await ro.keyboard.press("Enter"); await ro.waitForTimeout(200);   // greyed (aria-disabled) is still focusable: pressing it opens nothing
    const roReply = await api(RO, "POST", `/platform/emails/${E1}/reply`, { text: "From read-only.", idempotencyKey: crypto.randomUUID() });
    ok("PF-19ms BR-9 fail: a Read-only person sees Reply greyed with \"Your role can't send emails — ask a colleague.\"; pressing it opens nothing; the API refuses 403",
      (await tr.locator("[data-email-reply-form]").count()) === 0 && (await rb.getAttribute("aria-disabled")) === "true" && roLook < 0.9 && (await tr.locator("[data-email-reply-why]").innerText()) === "Your role can't send emails — ask a colleague."
      && (await tr.locator("[data-email-reply-form]").count()) === 0 && roReply.status === 403, { s: roReply.status, opacity: roLook });
  }

  // ----------------------------------------------------------------------------- BR-9/M5 fail: a colleague's own mailbox
  const cm = await page(managerEmail!);
  await connect(cm, "/account/email", "case-manager@firm.example");
  const CMT = await tokenOf(cm);
  const MBC = sql(`select id from msg_mailbox where firm_id = '${A}' and owner_staff_id is not null and status = 'CONNECTED'`);
  const SUBJ2 = "Sent to my case manager";
  const d2 = await api(CMT, "POST", "/platform/fake-mailbox/deliver", { mailboxId: MBC, from: "client-r@sample.example", subject: SUBJ2, text: "Hi, a note for you." });
  const E2 = sql(`select id from msg_email where subject = '${SUBJ2}'`);
  const tc = await openThread(p, lead.id, SUBJ2);
  const cb = tc.locator("[data-email-reply]");
  const cLook = await cb.evaluate((el) => Number(getComputedStyle(el).opacity));
  await cb.focus(); await p.keyboard.press("Enter"); await p.waitForTimeout(200);
  const cReply = await api(O, "POST", `/platform/emails/${E2}/reply`, { text: "From the Owner.", idempotencyKey: crypto.randomUUID() });
  await shot(p, "r3-colleague-greyed-1440");
  ok("PF-19ms BR-9/M5 fail: on a thread from a colleague's own mailbox, Reply is greyed with \"This email came to a colleague's own mailbox.\"; pressing it opens nothing; the API refuses 403",
    d2.body?.outcome === "filed" && (await tc.locator("[data-email-reply-form]").count()) === 0 && (await cb.getAttribute("aria-disabled")) === "true" && cLook < 0.9 && (await tc.locator("[data-email-reply-why]").innerText()) === "This email came to a colleague's own mailbox."
    && (await tc.locator("[data-email-reply-form]").count()) === 0 && cReply.status === 403 && cReply.body?.code === "COLLEAGUE_MAILBOX", { d2: d2.body, s: cReply.status, opacity: cLook });
  // pass: the colleague themself may reply from their own mailbox's thread
  const own = await openThread(cm, lead.id, SUBJ2);
  ok("PF-19ms BR-9 pass: the mailbox's owner sees Reply offered on their own mailbox's thread",
    (await own.locator("[data-email-reply]").getAttribute("aria-disabled")) === null && (await own.locator("[data-email-reply-why]").count()) === 0);

  // ----------------------------------------------------------------------------- 1024: the open form, no sideways scroll
  const p1024 = await page(ownerEmail!, 1024);
  const t1024 = await openThread(p1024, lead.id, SUBJ);
  await t1024.locator("[data-email-reply]").click();
  await p1024.locator("[data-email-reply-form]").waitFor({ timeout: 10_000 });
  const v1024 = await axe(p1024); await shot(p1024, "r4-reply-form-1024");
  ok("PF-19ms R1 at 1024: the open Reply form has no WCAG 2.2 A/AA violation and no sideways scroll", v1024.length === 0 && !(await sideways(p1024)), ids(v1024));
} finally {
  await browser.close();
}
process.exit(summary() ? 1 : 0);
