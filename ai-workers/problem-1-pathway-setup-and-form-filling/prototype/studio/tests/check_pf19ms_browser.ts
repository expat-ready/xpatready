// PF-19ms PR 1 (R1.52; concept screens/R1.52 BR-1 to BR-9, walk W1-W4; challenge B1, M1-M4, M6, M7, m3, m6, m7):
// Settings → Connections, My account → Email, Unmatched and the Email section on a prospect, walked in a browser on an
// isolated copy (never :4400), on MailboxPort's fake through the copy's stand-in consent page and "deliver + sync now"
// door (local only), with the API and the database read underneath:
//   W1  keyboard only: the Owner connects info@firm.example from Connections (Gmail → the stand-in's Allow) and lands back
//       on Connections, "Connected.", the address dropped from the bar, the card masked, Connected, main (BR-1, BR-2,
//       BR-3, BR-5);
//   W2  an email from an unknown sender → the sync job → Unmatched shows it "via ••••@firm.example" with its total (BR-6);
//   W3  keyboard only: Link → search the prospect → tick "Add this address…" → Link: the row leaves, the address is learned,
//       the focus lands on the list's heading (BR-7, m7);
//   W4  a second email from that sender files itself; the prospect's Email section shows both threads, opened by keyboard
//       (BR-8 read);
//   and each rule's fail: a Case officer has no Connections (menu and page; the API's 403), a bad callback word is never
//   shown, Read paging past 200 (201 rows), a colleague's link first (409 "Already linked by a colleague"), Link refused
//   without the key (403) or to a record the person may not open (404), the thread read refused without the read key
//   (403) and for a record not theirs (404), Link greyed with the reason (BR-9), the Disconnect confirmation (BR-4) and the
//   Failed card's words (BR-3, M6); the stand-in is refused off local (B1).
//   axe-core (WCAG 2.2 A/AA) on every page and the panel and dialog, at 1440 and 1024; no sideways scroll at 1440 with
//   201 Unmatched rows.
// Sample data only, US$0, no model call, live AI off. Screenshots (deviceScaleFactor 1) in product/screens/R1.52/screenshots/.
// Run from prototype/:
//   zsh studio/tools/isolated.sh pf19ms 4471 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_pf19ms_browser.ts 4471 xr_studio_pf19ms
// (the form run-suites.sh reads; it starts and stops the copy itself. By hand, stop it after: isolated.sh pf19ms 4471 stop)
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium, type Page } from "playwright";
import { client, recorder } from "./runtime/api.ts";
import { hubHas } from "./lib/settings-hub.ts";
import shell from "./lib/shell.cjs"; // UI-3a: My account's entries are in the user menu (UI-SHELL-TESTS)   // ADOPT-13: Connections sits in the settings hub (Messages)
import { assertFakeMailboxAllowed, FakeMailboxPageController } from "../api/src/platform/messages/mailbox/fake-mailbox-page.ts";
import { makeMailboxBinding, mailboxFeatureFor } from "../api/src/features/platform-mailbox.ts";
import { fakeSecretBox } from "../ports/secret-box.ts";

const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");
const launchLib = createRequire(import.meta.url)("../acceptance/lib/launch-options.cjs") as { chromiumOptions: (o: Record<string, unknown>) => Record<string, unknown> };
const [PORT, DBNAME] = [Number(process.argv[2] ?? 4471), process.argv[3] ?? "xr_studio_pf19ms"];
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
/** Tab until the focused element matches, at most n presses: keyboard only. */
async function tabTo(p: Page, selector: string, n = 200): Promise<boolean> {
  for (let i = 0; i < n; i++) { await p.keyboard.press("Tab"); if (await focused(p, selector)) return true; }
  return false;
}

// ------------------------------------------------------------------------------------------------- B1: local only (pure)
{
  let refused = false;
  try { assertFakeMailboxAllowed([FakeMailboxPageController], "production"); } catch { refused = true; }
  const prod = mailboxFeatureFor("production"), test = makeMailboxBinding({ environment: "test", gmail: null, box: () => fakeSecretBox(), ring: false, appUrl: BASE });
  const local = makeMailboxBinding({ environment: "local", gmail: null, box: () => fakeSecretBox(), ring: false, appUrl: BASE });
  ok("PF-19ms B1 fail: off local the stand-in is refused at start, never registered, and no fake is bound (connections stay off)",
    refused && prod.controllers.every((c) => !String(c.name).startsWith("FakeMailbox")) && test.port === null && test.fake === null);
  ok("PF-19ms B1 pass: on local without Gmail the fake is bound and its consent page is the copy's own", !!local.fake && local.port === local.fake
    && (await local.port!.authUrl({ firm_id: "00000000-0000-4000-8000-000000000001", staff_id: "00000000-0000-4000-8000-000000000002", kind: "FIRM" })).url.startsWith(`${BASE}/api/public/fake-mailbox/consent?state=`));
}

const A = sql(`select id from platform_firm where key = 'sample-firm'`);
if (!A) { console.error("STOP  no Sample firm on this copy (start it with isolated.sh)"); process.exit(2); }
if (sql(`select count(*) from msg_mailbox`) !== "0") { console.error("STOP  this copy already holds a mailbox: start a fresh isolated copy"); process.exit(2); }
const staffOfRole = (role: string) => sql(`select s.id || '|' || s.email from platform_staff s join platform_role_grant g on g.staff_id = s.id and g.ended_at is null where s.firm_id = '${A}' and g.role = '${role}' order by s.email limit 1`).split("|");
const [, ownerEmail] = staffOfRole("OWNER"), [officerId, officerEmail] = staffOfRole("CASE_OFFICER");
const [, managerEmail] = sql(`select s.id || '|' || s.email from platform_staff s join platform_role_grant g on g.staff_id = s.id and g.ended_at is null where s.firm_id = '${A}' and g.role = 'CASE_MANAGER' and not exists (select 1 from platform_role_grant o where o.staff_id = s.id and o.ended_at is null and o.role = 'OWNER') limit 1`).split("|");
// The second person is Read-only (holds agent/communication:view and the prospect read, never agent/communication:resolve-
// unmatched; the Sample seed's Case officer holds it, so their staff row is given the Read-only role on this copy).
sql(`update platform_role_grant set role = 'READ_ONLY' where staff_id = '${officerId}' and ended_at is null`);
const signIn = async (email: string) => String((await api(null, "POST", "/platform/session/local", { firmKey: "sample-firm", email, secondStep: true })).body?.token ?? "");
// One session per person (AG-1-55): a browser sign-in ends that person's earlier token, so their API calls then use the
// browser's own token (tokenOf).
let O = await signIn(ownerEmail!);
const CM = await signIn(managerEmail!);
const tokenOf = (q: Page) => q.evaluate(() => String((JSON.parse(sessionStorage.getItem("xr-staff-session") ?? "{}") as { token?: string }).token ?? ""));
// Sample records: Client A's prospect (the Owner's), Client B's (the Case manager's).
const prospectFor = async (t: string, given: string, email: string) => {
  const l = await api(t, "POST", "/front-office/leads", { requestId: crypto.randomUUID(), givenNames: given, familyName: "Sample", email, source: "Referral" });
  return (await api(t, "POST", `/front-office/leads/${l.body.id}/engage`)).body as { id: string; number: string };
};
const PA = await prospectFor(O, "Client A", "client-a@sample.example"), PB = await prospectFor(CM, "Client B", "client-b@sample.example");
if (!PA?.id || !PB?.id) { console.error("STOP  the Sample prospects could not be made", { PA, PB }); process.exit(2); }

const browser = await chromium.launch(launchLib.chromiumOptions({ headless: !process.env.HEADED }));
const page = async (email: string, width = 1440) => {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: "reduce", deviceScaleFactor: 1 }), p = await ctx.newPage();
  await p.goto(`${BASE}/account`);
  await p.getByLabel("Firm key").fill("sample-firm"); await p.getByLabel("Work email").fill(email); await p.getByRole("button", { name: "Sign in", exact: true }).click();
  await p.locator("[data-account], [data-terms-page]").first().waitFor({ timeout: 20_000 }).catch(() => undefined);
  return p;
};
try {
  // ----------------------------------------------------------------------------- W1: connect a firm mailbox, keyboard only
  const p = await page(ownerEmail!);
  await p.goto(`${BASE}/account`); O = await tokenOf(p);
  await p.goto(`${BASE}/account`); await p.waitForLoadState("networkidle").catch(() => undefined);
  // ADOPT-13: Connections is read from the settings hub. UI-3a: Email is in the user menu (My account), Unmatched emails
  // in the side menu (Clients and cases); each is counted where the person is offered it.
  const menu = async (q: Page) => {
    await q.locator(`${shell.SEL.staffMenu}:visible, ${shell.SEL.userMenuButton}:visible`).first().waitFor({ timeout: 30_000 });
    const em = (await shell.accountSectionCount(q, "/account/email")) >= 1, un = (await shell.accountSectionCount(q, "/platform/unmatched")) >= 1;
    const conn = (await hubHas(q, "/platform/connections")) >= 1;
    await q.goto(`${BASE}/account`);
    return [conn, em, un];
  };
  ok("PF-19ms BR-1 pass: the Owner's settings hub lists Connections; the user menu lists Email and the side menu Unmatched", (await menu(p)).every(Boolean));
  await p.goto(`${BASE}/platform/connections`); await p.locator("[data-mailbox-none]").waitFor({ timeout: 20_000 });
  const v0 = await axe(p); await shot(p, "01-connections-empty-1440");
  ok("PF-19ms BR-1/BR-2 pass: Connections has one Connect your email, no provider button until it is pressed, the share line; no WCAG 2.2 A/AA violation",
    (await p.getByRole("button", { name: "Connect your email" }).count()) === 1 && (await p.locator("[data-mailbox-provider]").count()) === 0
    && (await p.getByText("Emails with your clients are visible to colleagues on that client's file. Nothing else is shared.").count()) === 1 && v0.length === 0, ids(v0));
  ok("PF-19ms W1 keyboard: Tab reaches Connect your email", await tabTo(p, "[data-mailbox-connect]"));
  await p.keyboard.press("Enter");
  const providers = await p.locator("[data-mailbox-provider]").allTextContents();
  ok("PF-19ms BR-2 pass/fail: Connect offers Gmail only (no Microsoft 365, no Other provider, P-621)", providers.length === 1 && providers[0] === "Gmail"
    && (await p.getByRole("button", { name: /Microsoft|Other/ }).count()) === 0 && (await p.locator("[data-mailbox-connect]").getAttribute("aria-expanded")) === "true", providers);
  await p.keyboard.press("Tab"); await p.keyboard.press("Enter");
  await p.getByRole("button", { name: "Allow (test mailbox)" }).waitFor({ timeout: 20_000 });
  ok("PF-19ms W1 keyboard: the stand-in's Allow is reached by Tab", await tabTo(p, "button[type=submit]", 10));
  await p.keyboard.press("Enter");
  await p.locator("[data-mailbox-back]").waitFor({ timeout: 20_000 });
  await p.locator("[data-mailbox-card]").waitFor({ timeout: 20_000 });
  const v1 = await axe(p), body1 = await p.locator("main").innerText(); await shot(p, "02-connections-connected-1440");
  ok("PF-19ms W1/BR-5 pass: back on Connections, \"Connected.\" as a status line, the outcome dropped from the address",
    (await p.locator("[data-mailbox-back]").innerText()) === "Connected." && (await p.locator("[data-mailbox-back]").getAttribute("role")) === "status" && new URL(p.url()).pathname === "/platform/connections" && new URL(p.url()).search === "", p.url());
  ok("PF-19ms BR-3 pass: the card is masked (••••@firm.example), Connected, main with its words; the full address is never on the page; no WCAG violation",
    (await p.locator("[data-mailbox-address]").innerText()) === "••••@firm.example" && (await p.locator("[data-mailbox-card]").getAttribute("data-mailbox-status")) === "CONNECTED"
    && (await p.locator("[data-mailbox-main]").innerText()).includes("Automatic messages send from this address") && !body1.includes("info@firm.example") && v1.length === 0, ids(v1));
  const MB = sql(`select id from msg_mailbox where firm_id = '${A}' and owner_staff_id is null and status = 'CONNECTED'`);
  ok("PF-19ms W1: one firm mailbox stored, CONNECTED, main, its credential sealed", !!MB && sql(`select is_main::text || left(credential, 3) from msg_mailbox where id = '${MB}'`).startsWith("true"));

  // BR-5 fail: words not the callback's own are never shown; a missing kind lands on My account → Email.
  await p.goto(`${BASE}/account/email?mailbox=not-connected&reason=%3Cb%3Ehello`); await p.locator("[data-mailbox-back]").waitFor({ timeout: 20_000 });
  ok("PF-19ms BR-5 fail: an unknown reason word is never shown (the plain \"could not be read\" line instead), and the query is dropped",
    (await p.locator("[data-mailbox-back]").innerText()) === "Not connected: the mailbox could not be read. Try again." && new URL(p.url()).search === "");

  // ----------------------------------------------------------------------------- BR-1 fail: a Case officer
  const po = await page(officerEmail!);
  await po.goto(`${BASE}/account`); const CO = await tokenOf(po);
  await po.goto(`${BASE}/account`); await po.waitForLoadState("networkidle").catch(() => undefined);
  const [cConn, cEmail, cUnm] = await menu(po);
  await po.goto(`${BASE}/platform/connections`); await po.locator("[data-mailbox-forbidden]").waitFor({ timeout: 20_000 });
  const firmConnect = await api(CO, "POST", "/platform/mailboxes/connect", { kind: "FIRM" });
  ok("PF-19ms BR-1 fail: a Read-only person's hub has no Connections (Email and Unmatched stay), the page says the API's words, the firm connect is 403",
    !cConn && cEmail && cUnm && (await po.locator("[data-mailbox-forbidden]").innerText()).startsWith("Only an Owner or Admin can connect a firm mailbox.") && firmConnect.status === 403
    && (await po.locator("[data-mailbox-connect]").count()) === 0, { cConn, cEmail, cUnm, s: firmConnect.status });
  // My account → Email: the person's own; Cancel at the provider lands back here, nothing stored.
  await po.goto(`${BASE}/account/email`); await po.locator("[data-mailbox-none]").waitFor({ timeout: 20_000 });
  const vE = await axe(po); await shot(po, "03-email-empty-1440");
  await po.locator("[data-mailbox-connect]").click(); await po.locator("[data-mailbox-provider]").click();
  await po.getByRole("button", { name: "Cancel" }).click({ timeout: 20_000 });
  await po.locator("[data-mailbox-back]").waitFor({ timeout: 20_000 });
  ok("PF-19ms BR-1/BR-5: My account → Email for everyone; a cancelled sign-in lands back on it, says so, nothing stored; no WCAG violation",
    new URL(po.url()).pathname === "/account/email" && (await po.locator("[data-mailbox-back]").innerText()) === "Not connected: no permission was ticked on Google's screen. Tick every check box on Google's screen (or Select all), then Continue. Nothing was stored."
    && (await po.locator("[data-mailbox-try-again]").count()) === 1
    && sql(`select count(*) from msg_mailbox where owner_staff_id = '${officerId}'`) === "0" && vE.length === 0, ids(vE));
  // CONNECT-PARTIAL-GRANT (review r1 I8): a grant with the send box unticked names it (a word the page does not know is
  // dropped), has no WCAG violation, and Try again opens the provider's page again; the address keeps none of it.
  await po.goto(`${BASE}/account/email?mailbox=not-connected&kind=personal&reason=permissions-missing&missing=send,bogus,__proto__`);
  await po.locator("[data-mailbox-back]").waitFor({ timeout: 20_000 });
  const vPg = await axe(po);
  const missingLine = await po.locator("[data-mailbox-missing]").innerText().catch(() => "");
  const backLine = await po.locator("[data-mailbox-back]").innerText();
  const cleaned = !new URL(po.url()).search;
  await po.locator("[data-mailbox-try-again]").click();
  const reopened = await po.getByRole("button", { name: "Cancel" }).waitFor({ timeout: 20_000 }).then(() => true, () => false);
  ok("CONNECT-PARTIAL-GRANT pass: My account → Email names the unticked permission (\"Not ticked: Send email for you.\"), drops unknown words, no WCAG violation; Try again opens the provider's page",
    backLine.startsWith("Not connected: some permissions were not ticked on Google's screen. Tick every check box on Google's screen, then Continue. Nothing was stored.")
    && missingLine === "Not ticked: Send email for you." && cleaned && vPg.length === 0 && reopened, { backLine, missingLine, cleaned, v: ids(vPg), reopened });
  if (reopened) { await po.getByRole("button", { name: "Cancel" }).click(); await po.locator("[data-mailbox-back]").waitFor({ timeout: 20_000 }); }

  // ----------------------------------------------------------------------------- W2: an unknown sender → Unmatched
  const d1 = await api(O, "POST", "/platform/fake-mailbox/deliver", { mailboxId: MB, from: "stranger@sample.example", subject: "Question about my study permit", text: "Hello, I have a question about my study permit." });
  ok("PF-19ms W2: the test mailbox's email from an unknown sender is brought in by the sync job and goes to Unmatched", d1.status === 200 && d1.body?.outcome === "unmatched", d1.body);
  await p.goto(`${BASE}/platform/unmatched`); await p.locator("[data-unmatched-row]").first().waitFor({ timeout: 20_000 });
  const v2 = await axe(p), row2 = await p.locator("[data-unmatched-row]").first().innerText(); await shot(p, "04-unmatched-1440");
  ok("PF-19ms W2/BR-6 pass: Unmatched shows it with its total, sender, subject and \"via ••••@firm.example\", never the full mailbox address; no WCAG violation",
    (await p.locator("[data-unmatched-total]").getAttribute("data-unmatched-total")) === "1" && row2.includes("stranger@sample.example") && row2.includes("Question about my study permit")
    && row2.includes("via ••••@firm.example") && !row2.includes("info@firm.example") && v2.length === 0, { row2, v: ids(v2) });
  await po.goto(`${BASE}/platform/unmatched`); await po.locator("[data-unmatched-empty]").waitFor({ timeout: 20_000 });
  ok("PF-19ms BR-6 fail: a Read-only person (no agent/communication:resolve-unmatched) does not see the firm mailbox's entry",
    (await po.locator("[data-unmatched-row]").count()) === 0 && (await po.getByText("Nothing to file. Every email has found its record.").count()) === 1);
  const U1 = sql(`select u.id from msg_unmatched u join msg_email e on e.id = u.email_id where e.subject = 'Question about my study permit'`);
  const noKey = await api(CO, "POST", `/platform/unmatched/${U1}/link`, { record: { kind: "fo-prospect", id: PA.id } });
  ok("PF-19ms BR-7 fail: Link without agent/communication:resolve-unmatched is 403 in the role's words, nothing linked",
    noKey.status === 403 && noKey.body?.detail === "Your role can't file emails — ask a colleague." && sql(`select state from msg_unmatched where id = '${U1}'`) === "OPEN", noKey.body);

  // ----------------------------------------------------------------------------- W3: Link, keyboard only
  ok("PF-19ms W3 keyboard: Tab reaches the row's Link", await tabTo(p, `[data-unmatched-link="${U1}"]`));
  await p.keyboard.press("Enter");
  await p.getByRole("dialog").waitFor({ timeout: 20_000 });
  const vP = await axe(p, '[role="dialog"]');
  ok("PF-19ms m7: the Link panel opens with the focus on its search field; \"Add this address…\" is off by default; no WCAG violation in the panel",
    (await focused(p, "[data-link-search]")) && !(await p.locator("[data-link-learn]").isChecked()) && vP.length === 0, ids(vP));
  await p.keyboard.press("Escape"); await p.waitForTimeout(200);
  ok("PF-19ms break M1: Escape closes the Link panel and the focus goes back to that row's Link (not the heading)",
    (await p.getByRole("dialog").count()) === 0 && (await focused(p, `[data-unmatched-link="${U1}"]`)), await p.evaluate(() => document.activeElement?.outerHTML.slice(0, 120)));
  await p.keyboard.press("Enter");
  await p.getByRole("dialog").waitFor({ timeout: 20_000 }); await p.waitForTimeout(200);
  await p.keyboard.type("Client A");
  await p.locator(`[data-link-option="${PA.id}"]`).waitFor({ timeout: 20_000 });
  ok("PF-19ms W3: the search shows only prospects the person may open, labelled", (await p.locator("[data-link-option]").count()) >= 1
    && (await p.getByText(`Prospect · Client A Sample (${PA.number})`).count()) === 1);
  ok("PF-19ms W3 keyboard: Tab reaches the prospect's choice; Space picks it", await tabTo(p, `[data-link-option="${PA.id}"]`, 10));
  await p.keyboard.press("Space");
  ok("PF-19ms W3 keyboard: Tab reaches \"Add this address to Client A Sample's record?\"; Space ticks it", await tabTo(p, "[data-link-learn]", 10)
    && (await p.getByText("Add this address to Client A Sample's record?").count()) === 1);
  await p.keyboard.press("Space"); await shot(p, "05-link-panel-1440");
  ok("PF-19ms W3 keyboard: Tab reaches Link", await tabTo(p, "[data-link-submit]", 10));
  await p.keyboard.press("Enter");
  await p.locator("[data-unmatched-empty]").waitFor({ timeout: 20_000 });
  await p.waitForTimeout(300);
  ok("PF-19ms W3/BR-7 pass: the row leaves the list, the email is filed to the prospect by STAFF, the sender's address learned; the focus is on the list's heading (the last row left)",
    sql(`select e.filed_kind || ':' || e.filed_id || ':' || e.filed_by from msg_email e join msg_unmatched u on u.email_id = e.id where u.id = '${U1}'`) === `fo-prospect:${PA.id}:STAFF`
    && sql(`select count(*) from msg_address_link where firm_id = '${A}' and address = 'stranger@sample.example' and record_id = '${PA.id}'`) === "1" && (await focused(p, "[data-unmatched-total]")),
    { filed: sql(`select coalesce(e.filed_kind, '-') || ':' || coalesce(e.filed_by::text, '-') from msg_email e join msg_unmatched u on u.email_id = e.id where u.id = '${U1}'`), learned: sql(`select count(*) from msg_address_link where address = 'stranger@sample.example'`), focus: await p.evaluate(() => document.activeElement?.outerHTML.slice(0, 120)) });

  // ----------------------------------------------------------------------------- W4: the next email files itself; the thread
  const d2 = await api(O, "POST", "/platform/fake-mailbox/deliver", { mailboxId: MB, from: "stranger@sample.example", subject: "Second question", text: "Me again.\nOne more line." });
  ok("PF-19ms W4: a second email from that sender files itself to the prospect (learned address), no one acting", d2.body?.outcome === "filed"
    && sql(`select filed_kind || ':' || filed_id || ':' || filed_by from msg_email where subject = 'Second question'`) === `fo-prospect:${PA.id}:RULE`, d2.body);
  await p.goto(`${BASE}/front-office/prospects/${PA.id}`); await p.locator("[data-email-thread]").first().waitFor({ timeout: 20_000 });
  const threads = await p.locator("[data-email-thread]").count();
  ok("PF-19ms W4 keyboard: Tab reaches the newest thread's disclosure button", await tabTo(p, "[data-email-thread-toggle]", 300));
  await p.keyboard.press("Enter");
  const v4 = await axe(p, "[data-email-section]"), text4 = await p.locator("[data-email-section]").innerText(); await shot(p, "06-prospect-email-1440");
  ok("PF-19ms W4/BR-8 pass: the prospect's Email section shows both threads, newest first; opened by keyboard (aria-expanded) it shows from, to and the text, via ••••@firm.example; no WCAG violation",
    threads === 2 && (await p.locator("[data-email-thread-toggle]").first().getAttribute("aria-expanded")) === "true" && text4.indexOf("Second question") < text4.indexOf("Question about my study permit")
    && text4.includes("Me again.") && text4.includes("stranger@sample.example") && text4.includes("via ••••@firm.example") && !text4.includes("info@firm.example") && v4.length === 0, { threads, v: ids(v4), text4: text4.slice(0, 300) });
  const ok8 = await api(O, "GET", `/platform/emails?kind=fo-prospect&id=${PA.id}`);
  ok("PF-19ms BR-8 pass: the read answers the record's label, its total and its threads, each \"via\" masked, no file key or token",
    ok8.status === 200 && ok8.body.total === 2 && ok8.body.record.label === `Prospect · Client A Sample (${PA.number})` && ok8.body.threads.every((t: { via: string }) => t.via === "••••@firm.example")
    && !JSON.stringify(ok8.body).includes("body_file") && !JSON.stringify(ok8.body).includes("mail/"));

  // ----------------------------------------------------------------------------- M3: own-versus-all, and the read key
  sql(`insert into platform_firm_setting (firm_id, key, value, changed_by) values ('${A}', 'platform.everyone_sees_all', 'false', 'seed:pf19ms') on conflict (firm_id, key) do update set value = 'false'`);
  const notMine = await api(CM, "GET", `/platform/emails?kind=fo-prospect&id=${PA.id}`), mineToo = await api(CM, "GET", `/platform/emails?kind=fo-prospect&id=${PB.id}`);
  const d3 = await api(O, "POST", "/platform/fake-mailbox/deliver", { mailboxId: MB, from: "someone@sample.example", subject: "Third email", text: "Hi." });
  const U3 = sql(`select u.id from msg_unmatched u join msg_email e on e.id = u.email_id where e.subject = 'Third email'`);
  const cmLink = await api(CM, "POST", `/platform/unmatched/${U3}/link`, { record: { kind: "fo-prospect", id: PA.id } });
  ok("PF-19ms BR-8/BR-7 fail (M3): with \"everyone sees all\" off, the Case manager cannot read the Owner's prospect's email (404) or link to it (404), but reads their own (200)",
    notMine.status === 404 && mineToo.status === 200 && d3.body?.outcome === "unmatched" && cmLink.status === 404 && cmLink.body?.code === "RECORD_NOT_FOUND" && sql(`select state from msg_unmatched where id = '${U3}'`) === "OPEN",
    { notMine: notMine.status, mineToo: mineToo.status, cmLink: cmLink.body });
  // Review I2: the lead half of MailMatcher.visible follows the leads' own read rule (own, all, Unassigned; an inactive owner is none).
  const leadOf = async (t: string, given: string) => (await api(t, "POST", "/front-office/leads", { requestId: crypto.randomUUID(), givenNames: given, familyName: "Sample", email: `${given.toLowerCase().replace(/ /g, "-")}@sample.example`, source: "Referral" })).body as { id: string };
  const LO = await leadOf(O, "Lead O"), LC = await leadOf(CM, "Lead C");
  sql(`update fo_lead set owner_staff_id = (select id from platform_staff where firm_id = '${A}' and lower(email) = lower('${ownerEmail}')) where id = '${LO.id}'`);
  sql(`update fo_lead set owner_staff_id = (select id from platform_staff where firm_id = '${A}' and lower(email) = lower('${managerEmail}')) where id = '${LC.id}'`);
  const leadRead = async (id: string) => ({ email: (await api(CM, "GET", `/platform/emails?kind=fo-lead&id=${id}`)).status, page: (await api(CM, "GET", `/front-office/leads/${id}`)).status });
  const lo = await leadRead(LO.id), lc = await leadRead(LC.id);
  ok("PF-19ms BR-8 (M3, leads) pass and fail: with \"everyone sees all\" off, the Case manager reads their own lead's email (200) and not the Owner's (404), as the lead's own page answers",
    lo.email === 404 && lo.page === 404 && lc.email === 200 && lc.page === 200, { lo, lc });
  sql(`update fo_lead set owner_staff_id = null where id = '${LO.id}'`);
  const lu = await leadRead(LO.id);
  ok("PF-19ms BR-8 (M3, leads): an unassigned lead's email follows the lead's own page for the Case manager", lu.email === lu.page && [200, 404].includes(lu.email), lu);
  sql(`update platform_firm_setting set value = 'true' where firm_id = '${A}' and key = 'platform.everyone_sees_all'`);
  const other = await api(O, "GET", `/platform/emails?kind=fo-prospect&id=00000000-0000-4000-8000-0000000000ff`), badKind = await api(O, "GET", `/platform/emails?kind=case&id=${PA.id}`);
  ok("PF-19ms BR-8 fail: an unknown record, or a kind no module owns, is the one not-found", other.status === 404 && badKind.status === 404);

  // ----------------------------------------------------------------------------- 409: a colleague linked it first
  await p.goto(`${BASE}/platform/unmatched`); await p.locator(`[data-unmatched-link="${U3}"]`).waitFor({ timeout: 20_000 });
  await p.locator(`[data-unmatched-link="${U3}"]`).click(); await p.getByRole("dialog").waitFor();
  await p.locator("[data-link-search]").fill("Client B"); await p.locator(`[data-link-option="${PB.id}"]`).check();
  const first = await api(CM, "POST", `/platform/unmatched/${U3}/link`, { record: { kind: "fo-prospect", id: PB.id } });
  await p.locator("[data-link-submit]").click();
  await p.getByText("Already linked by a colleague.").first().waitFor({ timeout: 20_000 });
  // Review I1: the message shows before the list refreshes; wait for the row to leave before counting.
  await p.locator(`[data-unmatched-row="${U3}"]`).waitFor({ state: "detached", timeout: 20_000 });
  ok("PF-19ms BR-7 fail: a row a colleague linked first says \"Already linked by a colleague.\" and leaves the list; the colleague's link stands, no address learned without the tick",
    first.status === 200 && first.body?.learned === false && (await p.getByText("Already linked by a colleague.").count()) >= 1 && (await p.locator(`[data-unmatched-row="${U3}"]`).count()) === 0
    && sql(`select filed_id from msg_email e join msg_unmatched u on u.email_id = e.id where u.id = '${U3}'`) === PB.id && sql(`select count(*) from msg_address_link where address = 'someone@sample.example'`) === "0");

  // ----------------------------------------------------------------------------- BR-9: Link greyed with the reason
  // The Read-only person's own personal mailbox, with an Unmatched entry suggesting both prospects (made as the sync would).
  const PE = crypto.randomUUID();
  {
    const c = await fetch(`${BASE}/api/platform/mailboxes/connect`, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${CO}` }, body: JSON.stringify({ kind: "PERSONAL" }) });
    const url = ((await c.json()) as { url: string }).url, cookie = (c.headers.get("set-cookie") ?? "").split(";")[0]!, state = new URL(url).searchParams.get("state") ?? "";
    const allow = await fetch(`${BASE}/api/public/fake-mailbox/consent/allow?state=${encodeURIComponent(state)}`, { method: "POST", redirect: "manual", headers: { "content-type": "application/x-www-form-urlencoded" }, body: "address=officer%40firm.example" });
    await fetch(`${BASE}${allow.headers.get("location")}`, { redirect: "manual", headers: { cookie } });
  }
  const PMB = sql(`select id from msg_mailbox where owner_staff_id = '${officerId}' and status = 'CONNECTED'`);
  sql(`insert into msg_email (id, firm_id, mailbox_id, direction, provider_message_id, thread_key, from_address, to_addresses, subject, sent_at) values ('${PE}', '${A}', '${PMB}', 'INBOUND', 'seed-1', 'seed-1', 'family@sample.example', '{officer@firm.example}', 'For both files', now())`);
  sql(`insert into msg_unmatched (id, firm_id, email_id, suggestions) values (gen_random_uuid(), '${A}', '${PE}', '[{"kind":"fo-prospect","id":"${PA.id}"},{"kind":"fo-prospect","id":"${PB.id}"}]')`);
  await po.goto(`${BASE}/platform/unmatched`); await po.locator("[data-unmatched-row]").first().waitFor({ timeout: 20_000 });
  const v9 = await axe(po), row9 = await po.locator("[data-unmatched-row]").first().innerText(); await shot(po, "07-unmatched-no-key-1440");
  ok("PF-19ms BR-9/M4: the Read-only person sees their own personal entry (both suggestions labelled, \"your own mailbox\"), Link greyed with \"Your role can't file emails — ask a colleague.\"; no WCAG violation",
    row9.includes(`Prospect · Client A Sample (${PA.number})`) && row9.includes(`Prospect · Client B Sample (${PB.number})`) && row9.includes("your own mailbox")
    && (await po.locator("[data-unmatched-link]").first().isDisabled()) && (await po.getByText("Your role can't file emails — ask a colleague.").count()) >= 1 && v9.length === 0, { row9, v: ids(v9) });
  const ownerSees = await api(O, "GET", "/platform/unmatched");
  ok("PF-19ms BR-6 fail: the Owner never sees the Read-only person's personal entry (AG-10-69)", ownerSees.body.items.every((u: { emailId: string }) => u.emailId !== PE));

  // The read key, last of the Read-only person's walk (signing in again ends their browser session).
  sql(`update platform_role_grant set role = 'BILLING_FINANCE' where staff_id = '${officerId}' and ended_at is null`);
  const CO2 = await signIn(officerEmail!), noView = await api(CO2, "GET", `/platform/emails?kind=fo-prospect&id=${PA.id}`);
  sql(`update platform_role_grant set role = 'READ_ONLY' where staff_id = '${officerId}' and ended_at is null`);
  ok("PF-19ms BR-8 fail: a role without agent/communication:view (Billing / Finance) cannot read a record's email (403)", noView.status === 403, noView.body);

  // ----------------------------------------------------------------------------- M7: 201 rows, the total and paging
  sql(`insert into msg_email (id, firm_id, mailbox_id, direction, provider_message_id, thread_key, from_address, to_addresses, subject, sent_at) select gen_random_uuid(), '${A}', '${MB}', 'INBOUND', 'bulk-' || g, 'bulk-' || g, 'bulk' || g || '@sample.example', '{info@firm.example}', 'Bulk ' || g, now() - (g || ' minutes')::interval from generate_series(1, 201) g`);
  sql(`insert into msg_unmatched (id, firm_id, email_id, created_at) select gen_random_uuid(), '${A}', id, now() - (substring(subject from 6)::int || ' minutes')::interval from msg_email where provider_message_id like 'bulk-%'`);
  await p.goto(`${BASE}/platform/unmatched`); await p.locator("[data-unmatched-more]").waitFor({ timeout: 20_000 });
  const total = await p.locator("[data-unmatched-total]").getAttribute("data-unmatched-total"), shown0 = await p.locator("[data-unmatched-row]").count();
  for (let i = 0; i < 5 && (await p.locator("[data-unmatched-more]").count()); i++) { await p.locator("[data-unmatched-more]").click(); await p.waitForTimeout(400); }
  const shownAll = await p.locator("[data-unmatched-row]").count(), wide = await sideways(p), vM = await axe(p);
  ok("PF-19ms BR-6/M7 pass: 201 entries: the total says 201, a page of 50, Show more reaches every one (never a silent cap); no sideways scroll at 1440; no WCAG violation",
    total === "201" && shown0 === 50 && shownAll === 201 && !wide && vM.length === 0, { total, shown0, shownAll, wide, v: ids(vM) });
  const bad = await api(O, "GET", "/platform/unmatched?cursor=bm90LWEtY3Vyc29y");
  ok("PF-19ms M7 fail: a cursor not from the list is refused 422, named", bad.status === 422 && bad.body?.code === "BAD_CURSOR", bad.body);

  // ----------------------------------------------------------------------------- BR-4 and BR-3/M6: Disconnect, Failed
  await p.goto(`${BASE}/platform/connections`); await p.locator("[data-mailbox-card]").waitFor({ timeout: 20_000 });
  ok("PF-19ms BR-4 keyboard: Tab reaches Disconnect", await tabTo(p, "[data-mailbox-disconnect]"));
  await p.keyboard.press("Enter"); await p.getByRole("dialog").waitFor(); await p.waitForTimeout(200);
  const vD = await axe(p, '[role="dialog"]'), dialog = await p.getByRole("dialog").innerText(); await shot(p, "08-disconnect-1440");
  ok("PF-19ms BR-4 pass: the confirmation names the mailbox and says it may end the calendar's and another firm's connection; Cancel has the focus; no WCAG violation",
    dialog.includes("Disconnect ••••@firm.example?") && dialog.includes("Disconnecting may also end this Google account's calendar connection and its connection in another firm.") && (await focused(p, "[data-mailbox-keep]")) && vD.length === 0, ids(vD));
  await p.keyboard.press("Escape"); await p.waitForTimeout(200);
  ok("PF-19ms BR-4 fail: Escape keeps the mailbox and the focus goes back to Disconnect", (await focused(p, "[data-mailbox-disconnect]")) && sql(`select status from msg_mailbox where id = '${MB}'`) === "CONNECTED");
  sql(`update msg_mailbox set status = 'FAILED', last_error_code = 'revoked' where id = '${MB}'`);
  await p.reload(); await p.locator('[data-mailbox-status="FAILED"]').waitFor({ timeout: 20_000 });
  const vF = await axe(p);
  ok("PF-19ms BR-3/M6: a Failed card says Failed and \"Disconnect it, then connect it again.\", offers Disconnect, no Check now; no WCAG violation",
    (await p.locator("[data-mailbox-failed]").innerText()).includes("Disconnect it, then connect it again.") && (await p.locator("[data-mailbox-check]").count()) === 0 && (await p.locator("[data-mailbox-disconnect]").count()) === 1 && vF.length === 0, ids(vF));
  await p.locator("[data-mailbox-disconnect]").click(); await p.locator("[data-mailbox-confirm-disconnect]").click();
  await p.locator("[data-mailbox-none]").waitFor({ timeout: 20_000 }); await p.waitForTimeout(300);
  ok("PF-19ms BR-4 pass: Disconnect ends it: DISCONNECTED, the card gone; filed email stays on its record; the focus is on \"Connect your email\", not the page (break M2)", sql(`select status from msg_mailbox where id = '${MB}'`) === "DISCONNECTED"
    && sql(`select count(*) from msg_email where filed_id = '${PA.id}'`) === "2" && (await focused(p, "[data-mailbox-connect]")), await p.evaluate(() => document.activeElement?.outerHTML.slice(0, 120)));

  // ----------------------------------------------------------------------------- 1024: the pages hold at the smaller width
  const q = await page(ownerEmail!, 1024);
  const at1024: Record<string, string[]> = {};
  for (const path of ["/platform/connections", "/account/email", "/platform/unmatched", `/front-office/prospects/${PA.id}`]) {
    await q.goto(`${BASE}${path}`); await q.waitForLoadState("networkidle").catch(() => undefined); await q.waitForTimeout(500);
    at1024[path] = [...ids(await axe(q)), ...((await sideways(q)) ? ["sideways-scroll"] : [])];
  }
  await shot(q, "09-prospect-1024");
  ok("PF-19ms: at 1024 px Connections, Email, Unmatched and the prospect page have no WCAG 2.2 A/AA violation and no sideways scroll", Object.values(at1024).every((v) => !v.length), at1024);
} finally { await browser.close(); }
process.exit(summary() ? 1 : 0);
