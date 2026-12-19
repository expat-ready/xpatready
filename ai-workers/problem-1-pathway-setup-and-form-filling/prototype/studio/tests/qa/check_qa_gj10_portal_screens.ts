// GJ10 "Client portal" (P-1001 (1)), every step through the screens (R1.80 GJ-RESCORE-SCREENS, P-1100): the 19 Dec strict
// check found GJ10 not proven, because its client, invite, activation, reset, agreement and invoice were set up by API and
// SQL. Here nothing is written by API or SQL, set-up included; the database is only read back (SELECT). The API probes the
// screens cannot reach stay in check_qa_gj10_portal_probes.ts, outside this journey's evidence.
// Starting point: the Sample firms and their demo identities (the copy's own seed), the six combinations from Demo ›
// "Load the configured checkpoint…" (the Studio author, user-A), the firm's Owner and representative user-R. The copy is
// started with PLATFORM_SAMPLE_SEED=off, so the firm's front office is first set up when the load opens its family case,
// after the programs are released: its services are then linked to them (firm-seed.ts), which is what lets a won prospect's
// "Interested in" open its case from the client page. No screen links a service to a program (Question for the tech lead 1).
//   s1 the Owner switches the firm's web form on (Settings › Web form); a visitor sends an enquiry on the hosted page at 390 px,
//      "Interested in" Visitor visa; the lead is listed;
//   s2 the Owner opens the lead and Engages it as an Individual: a prospect;
//   C1 the client's email: the prospect page's Contact › Edit email, to the address the portal will use (read back);
//   s3 the conflict check on the prospect's panel; Convert to client; the client page offers "Open a case?" on Visitor visa;
//      Open the case: the case's client carries the won prospect (read back);
//   c2 the case's portal is off: the Owner turns the case's "Client portal" switch on in the case's Details (read back);
//   C3 the Owner presses Invite on the client page's Portal access panel: "Invited, waiting for the client";
//   C4 the client opens the invitation on the demo inbox page, "Open your link", sets a password on the Activate page and lands
//      on Home; the panel says Active;
//   c1 sign in: a wrong password is refused in words; the right one opens Home;
//   c3 Home lists the case's to-dos; a "To answer" to-do opens its part; "Save and continue" moves on, Still needed drops it;
//   c5 Account: a wrong current password is refused on its field; the right one changes it; the old one no longer signs in;
//   c6 Forgot password: an unknown email gets the same answer as a known one; the client opens the reset mail on the inbox
//      page, follows its link, sets a new password on the reset page and signs in with it; the reset link then no longer works;
//   c9 the agreement: the Owner sends a PDF for signature to the won prospect's person from the prospect page; the client's Home
//      shows "Sign …"; Sign opens the signing page; the code from the email (read on the inbox page) confirms it is them; they
//      agree and sign on the copy's signing stand-in; the page comes back to Home and the to-do is gone;
//   D  the document, through the Client link (the portal has no upload page; that is a later row): the Owner adds the client's
//      spouse on the case (People and filings › Add spouse or partner); the client answers the spouse's date of birth in the
//      portal (the part that says "Answering for <spouse>"), so the spouse is an adult with their own link; the Owner sends
//      the spouse's own link (Own links and privacy › Send…) and asks for the spouse's missing documents (Documents ›
//      Request all missing); the spouse opens the link mail on the inbox page, confirms the emailed code, agrees, and
//      uploads a synthetic PDF on "Your documents"; the line says received and the file is stored on that line (read back);
//   c8 money: the Owner sets up payments (Money › Getting paid, by screen); card payments cannot be connected on a local copy
//      (the page says so: needs staging); no screen drafts an invoice (Question for the tech lead 2), so the pay step is not
//      walked and not claimed;
//   c7 axe (WCAG 2.2 A/AA) on the portal's pages at PHONE and 1440 px, no sideways scroll, no page error, and the portal's pages
//      call only /api/portal/* and /api/public/* (never x-actor).
// Needs staging (never claimed here): real invite and reset mail, the real e-signature provider, Stripe's test card.
// Run from prototype/ (a fresh copy each time; the load takes about 4 minutes):
//   zsh studio/tools/isolated.sh qa_gj10 4478 start --ttl 60 PLATFORM_IDENTITY=local AI_LIVE=off PLATFORM_SAMPLE_SEED=off PROSPECT_WON_POLL_MS=500 && trap 'zsh studio/tools/isolated.sh qa_gj10 4478 stop' EXIT && tsx studio/tests/qa/check_qa_gj10_portal_screens.ts 4478 xr_studio_qa_gj10
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium, type Page } from "playwright";
import launchLib from "../../acceptance/lib/launch-options.cjs";
import { execFileSync } from "node:child_process";
import { recorder } from "../runtime/api.ts";
import { loadConfiguredByMenu, mailCount, openCaseTab, readMail, samplePdf, signInAs } from "../runtime/gj10-screens.ts";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const PORT = Number(process.argv[2] ?? 4478), DBNAME = process.argv[3] ?? "xr_studio_qa_gj10";
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const SHOTS = process.env.QA_SHOTS ?? "/tmp/qa-gj10-screens"; mkdirSync(SHOTS, { recursive: true });
const BASE = `http://localhost:${PORT}`, home = `${BASE}/portal/sample-firm`;
const { ok, summary } = recorder();
/** Read back only: one SELECT, no ";", run in a read-only transaction (the database refuses any write), its first line. */
const read = (q: string) => {
  if (!/^\s*select\b/i.test(q) || q.includes(";")) throw new Error(`read-only: ${q.slice(0, 60)}`);
  return execFileSync("/opt/homebrew/opt/postgresql@18/bin/psql", [`postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, "-Atc", q], { encoding: "utf8", env: { ...process.env, PGOPTIONS: "-c default_transaction_read_only=on" }, stdio: ["ignore", "pipe", "pipe"] }).trim().split("\n")[0]?.trim() ?? "";
};
/** An id read from the page, before it goes into a read: a UUID or nothing. */
const uuid = (x: string | null | undefined) => (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(x ?? "") ? (x as string) : "");
const note = (s: string) => console.log(`NOTE  ${s}`);
const blocked = (s: string) => console.log(`BLOCKED  ${s}`);
const errs: string[] = [], offPlane: string[] = [];
const browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1", slowMo: process.env.HEADED === "1" ? 150 : 0 }));
const PHONE = Number(process.env.QA_PHONE ?? 390);
const run = Date.now().toString(36);
const GIVEN = "Avery", FAMILY = `Sample GJ10 ${run}`, NAME = `${GIVEN} ${FAMILY}`;
const FORM_EMAIL = `avery.enquiry.${run}@example.com`, EMAIL = `avery.portal.${run}@example.com`;
const OLD = "a sample twelve", NEW = "another sample twelve", RESET = "a reset sample twelve";
const SERVICE = "Temporary residence › Visitors › Visitor visa";
// One deliberate break per step group (GJ10_BREAK=lead|email|portal|invite|answer|reset|sign|upload|money): the walk spoils that one step
// as a person's slip would, and its judge must go red (the "can fail" proof, P-606). Unset in every evidence run.
const BREAK = process.env.GJ10_BREAK ?? "";   // lead|email|portal|invite|answer|reset|sign|upload|money
if (BREAK) console.log(`NOTE  deliberate break: ${BREAK} (this run must FAIL)`);

try {
  // ------------------------------------------------------------------ s0 the starting point: the configured checkpoint, by the Demo menu
  const preSeeded = read(`select count(*) from fo_sales_setup`) !== "0" && read(`select count(*) from config_release where status = 'RELEASED'`) === "0";
  if (preSeeded) { console.log("STOP  start the copy with PLATFORM_SAMPLE_SEED=off (see the header): the firm's front office was set up before any program was released, so no service can open a case"); process.exit(2); }
  if (read(`select count(*) from config_release where status = 'RELEASED'`) === "0") {
    const author = await signInAs(browser, BASE, "user-A");
    const loaded = await loadConfiguredByMenu(author);
    ok("s0 set-up (by screens): the Studio author loads the configured checkpoint from the Demo menu", loaded && read(`select count(*) from config_release where status = 'RELEASED'`) !== "0");
    await author.context().close();
  } else note("s0: the configured checkpoint is already on this copy (a re-run on the same copy; the evidence runs are on fresh copies)");
  const linked = read(`select count(*) from fo_service s join platform_firm f on f.id = s.firm_id where f.key = 'sample-firm' and s.combination_id is not null and s.label = '${SERVICE}'`);
  ok("s0 data: the firm's service \"Visitor visa\" is linked to its released program (the firm's own seed, after the load)", linked === "1", linked);

  // ------------------------------------------------------------------ helpers: the client's contexts (watched for the portal's plane)
  const fresh = async (width = 1440) => {
    const ctx = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: "reduce" });
    const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(e.message));
    p.on("request", (r) => { const u = new URL(r.url()); if (u.pathname.startsWith("/api/") && (!/^\/api\/(portal|public)\//.test(u.pathname) || r.headers()["x-actor"])) offPlane.push(`${r.method()} ${u.pathname}`); });
    return p;
  };
  const axe = async (p: Page, what: string, width: number) => {
    const v = (await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations.map((x) => `${x.id}: ${x.nodes[0]?.target}`);
    const side = await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    ok(`c7: ${what} at ${width} px: no WCAG 2.2 A/AA violation, no sideways scroll`, v.length === 0 && !side, { v, side });
  };
  const settled = (p: Page) => p.waitForFunction(() => { const s = document.querySelector("[data-portal-todos]")?.getAttribute("data-portal-todos"); return s === "todos" || s === "empty" || s === "error"; }, undefined, { timeout: 30_000 }).then(() => true, () => false);
  const signInBy = async (p: Page, mail: string, pass: string) => {
    await p.goto(`${home}/sign-in`);
    await p.getByLabel("Email", { exact: true }).fill(mail);
    await p.getByLabel("Password", { exact: true }).fill(pass);
    await p.locator("[data-portal-submit]").click();
  };
  const atHome = (p: Page) => p.waitForURL((u) => u.pathname === "/portal/sample-firm", { timeout: 30_000 }).then(() => true, () => false);
  /** The client's own mailbox: the demo inbox page in a context of its own (not the portal's plane). */
  const mailbox = await (await browser.newContext({ viewport: { width: PHONE, height: 900 }, reducedMotion: "reduce" })).newPage();

  // ------------------------------------------------------------------ s1 the web form, a visitor's enquiry
  const owner = await signInAs(browser, BASE, "user-R");
  owner.on("pageerror", (e) => errs.push(`staff: ${e.message}`));
  await owner.goto(`${BASE}/front-office/settings/web-form`);
  await owner.getByRole("button", { name: /^Switch the form (on|off)$/ }).waitFor({ timeout: 30_000 });
  if (await owner.getByRole("button", { name: "Switch the form on" }).count()) await owner.getByRole("button", { name: "Switch the form on" }).click();
  const formOn = await owner.getByRole("button", { name: "Switch the form off" }).waitFor({ timeout: 15_000 }).then(() => true, () => false);
  const hosted = await owner.getByLabel("Hosted form page").inputValue();
  const visitor = await (await browser.newContext({ viewport: { width: PHONE, height: 900 }, reducedMotion: "reduce" })).newPage();
  await visitor.goto(hosted);
  await visitor.getByLabel("First name").fill(GIVEN);
  await visitor.getByLabel("Last name (optional)").fill(FAMILY);
  await visitor.getByLabel("Email").fill(FORM_EMAIL);
  await visitor.getByLabel("Interested in (optional)").selectOption({ label: BREAK === "lead" ? "Temporary residence › Study permits › Study permit › Outside Canada" : SERVICE });
  await visitor.waitForTimeout(2_200);   // Flaky-reason: AG-2-49 rule 3 drops a form sent within 2 s of drawing (a bot); a person takes longer
  await visitor.getByRole("button", { name: "Send my enquiry" }).click();
  const thanks = await visitor.locator('[data-form-state="thanks"]').waitFor({ timeout: 20_000 }).then(() => true, () => false);
  await visitor.context().close();
  await owner.goto(`${BASE}/front-office/leads`);
  await owner.locator("[data-leads-views]").getByRole("button", { name: "All open" }).click();
  const leadRow = owner.locator("[data-lead-row]").filter({ hasText: NAME });
  const listed = await leadRow.waitFor({ timeout: 30_000 }).then(() => true, () => false);
  const leadText = (await leadRow.innerText().catch(() => "")).replace(/\s+/g, " ");
  ok("s1 (by screens): the Owner switches the web form on; a visitor's enquiry on the hosted page (Interested in Visitor visa) is listed as a lead",
    formOn && thanks && listed && leadText.includes("Visitor visa"), { formOn, thanks, listed, leadText: leadText.slice(0, 160) });

  // ------------------------------------------------------------------ s2 Engage as an Individual
  await leadRow.getByRole("link", { name: NAME }).click();
  await owner.waitForURL(/\/front-office\/leads\//, { timeout: 20_000 });
  await owner.getByRole("button", { name: "Engage" }).click();
  const eng = owner.getByRole("dialog", { name: "Engage" });
  await eng.locator("[data-engage-kind]").getByText("Individual", { exact: true }).click();
  await eng.getByRole("button", { name: "Engage as Individual" }).click();
  const engaged = await owner.waitForURL(/\/front-office\/prospects\/[0-9a-f-]{36}/, { timeout: 30_000 }).then(() => true, () => false);
  const PRO = uuid(/\/front-office\/prospects\/([0-9a-f-]{36})/.exec(owner.url())?.[1]);
  ok("s2 (by screens): the Owner opens the lead and Engages it as an Individual: its prospect page opens", engaged && !!PRO, owner.url());

  // ------------------------------------------------------------------ C1 the client's email, Edit email on the prospect page
  await owner.locator("[data-email-edit-open]").click();
  await owner.locator("[data-email-input]").fill(BREAK === "email" ? `x${EMAIL}` : EMAIL);
  await owner.locator("[data-email-save]").click();
  const shownEmail = await owner.locator("[data-person-email]").filter({ hasText: EMAIL }).waitFor({ timeout: 15_000 }).then(() => true, () => false);
  const person = uuid(PRO ? read(`select coalesce(subject_person_id::text, '') from fo_prospect where id = '${PRO}'`) : "");
  const stored = person ? read(`select coalesce(email, '') from fo_person where id = '${person}'`) : "";
  await owner.screenshot({ path: join(SHOTS, "gj10-C1-prospect-email.png"), fullPage: true });
  ok("C1 (by screens): Contact › Edit email on the prospect page saves the client's portal address; it is stored on the person", shownEmail && stored === EMAIL, { shownEmail, stored });

  // ------------------------------------------------------------------ s3 conflict check, Convert to client, Open the case
  const panel = owner.locator("[data-conflict-panel]");
  await panel.getByRole("button", { name: "Run a check" }).click();
  const check = owner.getByRole("dialog", { name: "Run a conflict check" });
  await check.locator("[data-searched]").waitFor({ timeout: 15_000 });
  await check.getByLabel("No conflict").check(); await check.getByRole("button", { name: "Save check" }).click();
  await check.waitFor({ state: "detached", timeout: 15_000 });
  const cleared = await owner.locator('[data-conflict-status="CLEARED"]').waitFor({ timeout: 15_000 }).then(() => true, () => false);
  await owner.getByRole("button", { name: "Convert to client" }).click();
  const cv = owner.getByRole("dialog", { name: /^Convert .* to a client\?$/ });
  await cv.getByRole("button", { name: "Yes, convert to client" }).click();
  await cv.waitFor({ state: "detached", timeout: 15_000 }).catch(() => undefined);
  const won = await owner.getByRole("button", { name: "Undo convert" }).waitFor({ timeout: 15_000 }).then(() => true, () => false);
  ok("s3 (by screens): the conflict check is recorded (No conflict) and Convert to client wins the prospect", cleared && won, { cleared, won });
  // The client page, as a person finds it: Clients › search › the client's row.
  let onClient = false;
  for (let i = 0; i < 20 && !onClient; i++) {
    await owner.goto(`${BASE}/cases`);
    await owner.locator('[data-nav="clients"]:visible').click();
    await owner.locator("[data-client-search]").fill(FAMILY);
    const row = owner.locator("[data-client-row]").filter({ hasText: NAME }).first();
    if (await row.waitFor({ timeout: 5_000 }).then(() => true, () => false)) { await row.getByRole("link", { name: NAME }).click(); onClient = await owner.locator("[data-client-page]").waitFor({ timeout: 20_000 }).then(() => true, () => false); }
  }
  const CLIENT_PAGE = owner.url();
  const offerProgram = ((await owner.locator("[data-offer-card] [data-offer-program]").textContent({ timeout: 15_000 }).catch(() => "")) ?? "").trim();
  await owner.screenshot({ path: join(SHOTS, "gj10-s3-client-offer.png"), fullPage: true });
  await owner.locator("[data-open-case]").click();
  const opened = await owner.waitForURL(/\/cases\/[0-9a-f-]{36}/, { timeout: 30_000 }).then(() => true, () => false);
  const caseId = uuid(/\/cases\/([0-9a-f-]{36})/.exec(owner.url())?.[1]);
  const caseRow = caseId ? read(`select coalesce(cc.prospect_id::text, '') || '|' || coalesce(cc.fo_person_id::text, '') || '|' || c.combination_key from runtime_case k join case_client cc on cc.id = k.client_id join combination c on c.id = k.combination_id where k.id = '${caseId}'`) : "";
  ok("s3 (by screens): the client page offers \"Open a case?\" on Visitor visa; Open the case opens it, its client the won prospect's person",
    onClient && offerProgram === "Visitor visa" && opened && caseRow === `${PRO}|${person}|vv.single`, { onClient, offerProgram, caseRow });

  // ------------------------------------------------------------------ c2 the case's portal switch, on the case's Details
  await owner.locator("[data-case-title]").waitFor({ timeout: 60_000 }).catch(() => undefined);
  await openCaseTab(owner, caseId, "overview");
  const closedFold = owner.locator('[data-case-details="closed"]:visible summary');
  if (await closedFold.count()) await closedFold.click().catch(() => undefined);
  const portalSwitch = owner.getByRole("switch", { name: "Client portal" });
  const switchSeen = await portalSwitch.waitFor({ timeout: 30_000 }).then(() => true, () => false);
  const offBefore = switchSeen && (await portalSwitch.getAttribute("aria-checked")) === "false";
  if (switchSeen && BREAK !== "portal") await portalSwitch.click();
  const onAfter = switchSeen && await owner.waitForFunction(() => document.querySelector("[data-case-portal-switch]")?.getAttribute("data-case-portal-switch") === "on", undefined, { timeout: 15_000 }).then(() => true, () => false);
  const switchStored = !!caseId && read(`select coalesce((select portal_on::text from platform_client_case_visibility where case_id = '${caseId}'), 'none')`) === "true";
  await owner.screenshot({ path: join(SHOTS, "gj10-c2-case-switch.png"), fullPage: true });
  ok("c2 (by screens): the Owner turns the case's \"Client portal\" switch from Off to On in its Details; it is stored on, on the case", switchSeen && offBefore && onAfter && switchStored, { switchSeen, offBefore, onAfter, switchStored });

  // ------------------------------------------------------------------ C3 Invite on the client page's Portal access panel
  await owner.goto(CLIENT_PAGE); await owner.locator("[data-client-page]").waitFor({ timeout: 30_000 });
  const access = owner.locator("section[data-portal-access]");
  const before = (await access.locator("[data-status]").innerText({ timeout: 20_000 }).catch(() => "")).trim();
  if (BREAK !== "invite") await access.locator('[data-action="invite"]').click();
  const result = (await access.locator("[data-result]").innerText({ timeout: 20_000 }).catch(() => "")).trim();
  const invited = (await access.locator("[data-status]").innerText().catch(() => "")).trim();
  await owner.screenshot({ path: join(SHOTS, "gj10-C3-portal-access.png"), fullPage: true });
  ok("C3 (by screens): Portal access said \"Not invited\"; Invite sends the invitation: \"Invited, waiting for the client\"", before === "Not invited" && /^Invitation sent/.test(result) && invited === "Invited, waiting for the client", { before, result, invited });

  // ------------------------------------------------------------------ C4 activation from the emailed link, on the inbox page
  const invite = await readMail(mailbox, BASE, EMAIL, /^Your client portal at /);
  ok("C4 (by screens): the invitation is in the client's inbox (demo inbox page), with \"Open your link\"", !!invite?.link, invite?.text.slice(0, 160));
  const act = await fresh(PHONE);
  if (invite?.link) await act.goto(`${BASE}${await invite.link.getAttribute("href")}`);
  const setUp = await act.locator('[data-portal-page="set-up"]').waitFor({ timeout: 20_000 }).then(() => true, () => false);
  await axe(act, "the Activate page", PHONE);
  await act.getByLabel("Create a password", { exact: true }).fill(OLD);
  await act.locator("[data-portal-submit]").click();
  const activated = await atHome(act);
  await act.screenshot({ path: join(SHOTS, "gj10-C4-activated-home.png"), fullPage: true });
  await act.context().close();
  await owner.reload(); const nowStatus = (await owner.locator("section[data-portal-access] [data-status]").innerText({ timeout: 20_000 }).catch(() => "")).trim();
  ok("C4 (by screens): \"Open your link\" opens the Activate page; the password set there lands on Home; the panel says Active", setUp && activated && nowStatus === "Active", { setUp, activated, nowStatus });

  // ------------------------------------------------------------------ c1 sign in by screens
  const a = await fresh();
  await signInBy(a, EMAIL, "not the password at all");
  const refusedWords = await a.locator("[role=alert], [data-portal-error]").first().innerText({ timeout: 20_000 }).catch(() => "");
  const keptEmail = await a.getByLabel("Email", { exact: true }).inputValue(), clearedPw = await a.getByLabel("Password", { exact: true }).inputValue();
  ok("c1 fail: a wrong password is refused in words; the email is kept and the password cleared", refusedWords.length > 5 && keptEmail === EMAIL && clearedPw === "", { refusedWords, keptEmail });
  await signInBy(a, EMAIL, OLD);
  ok("c1: the right password opens Home", await atHome(a) && await settled(a), a.url());

  // ------------------------------------------------------------------ c3 Home's to-dos, a "To answer" to-do
  const listedTodos = await a.locator("[data-portal-todo]").count();
  if (await a.locator("[data-todo-fold][aria-expanded=false]").count()) await a.locator("[data-todo-fold]").click();
  const doors = await a.locator("[data-portal-todo] [data-todo-title]").evaluateAll((els) => els.map((e) => ({ door: e.getAttribute("data-todo-door"), href: e.getAttribute("href"), text: (e.textContent ?? "").trim() })));
  await a.screenshot({ path: join(SHOTS, "gj10-c3-home.png"), fullPage: true });
  ok("c3 (by screens): with the case's portal on, Home lists the case's to-dos", listedTodos > 0 && doors.length > 0, { listedTodos, doors: doors.slice(0, 6) });
  for (const w of [PHONE, 1440]) { const p = await fresh(w); await signInBy(p, EMAIL, OLD); await atHome(p); await settled(p); await axe(p, "Home with to-dos", w); await p.context().close(); }
  // A to-do that asks one yes-or-no question, as its words on Home say ("<part>: <question>?"), so one answer clears it.
  const target = doors.find((d) => d.door === "questions" && /: [^:]+\?$/.test(d.text) && !/answers to give|Entries in/.test(d.text));
  const question = target ? target.text.slice(target.text.lastIndexOf(": ") + 2) : "";
  if (target) await a.locator(`[data-todo-title][href="${target.href}"]`).first().click();
  const onPart = !!target && await a.waitForURL(/\/questions\?/, { timeout: 20_000 }).then(() => true, () => false);
  await a.getByRole("button", { name: "Save and continue" }).waitFor({ timeout: 20_000 }).catch(() => undefined);
  const heading = ((await a.locator("h1").first().textContent({ timeout: 10_000 }).catch(() => "")) ?? "").trim();
  const asks = (await a.locator("main").innerText().catch(() => "")).includes(question);
  ok("c3 (by screens): a \"To answer\" to-do opens its part of the questionnaire, headed with the part's title, asking its question", onPart && heading.length > 0 && (target?.text ?? "").startsWith(heading) && asks, { target: target?.text, heading, asks });
  if (onPart) { const u = a.url(); for (const w of [PHONE, 1440]) { const p = await fresh(w); await signInBy(p, EMAIL, OLD); await atHome(p); await p.goto(u); await p.locator("h1").first().waitFor({ timeout: 20_000 }).catch(() => undefined); await axe(p, "the questionnaire part", w); await p.context().close(); } }
  const beforeUrl = a.url();
  const answersOf = () => !caseId ? "0" : read(`select count(*) from client_canonical_answer x where x.source_json->>'channel' = 'questionnaire' and x.superseded_by_id is null and x.subject_id in (select subject_id from case_participant where case_id = '${caseId}')`);
  const answersBefore = Number(answersOf());
  if (BREAK !== "answer") await a.getByRole("group", { name: question }).getByRole("radio", { name: "No", exact: true }).check({ timeout: 15_000 }).catch(() => undefined);
  await a.getByRole("button", { name: "Save and continue" }).click();
  const moved = await a.waitForURL((u) => u.href !== beforeUrl, { timeout: 20_000 }).then(() => true, () => false);
  await a.goto(home); await settled(a);
  if (await a.locator("[data-todo-fold][aria-expanded=false]").count()) await a.locator("[data-todo-fold]").click();
  const stillOnHome = await a.locator("[data-portal-todo] [data-todo-title]").filter({ hasText: question }).count();
  await a.goto(`${home}/cases/${caseId}`);
  await a.locator("[data-still-needed]").first().waitFor({ timeout: 30_000 }).catch(() => undefined);
  const neededText = await a.locator("[data-still-needed]").first().innerText().catch(() => "");
  await a.screenshot({ path: join(SHOTS, "gj10-c3-case.png"), fullPage: true });
  const answered = Number(answersOf()) - answersBefore;
  ok("c3 (by screens): \"Save and continue\" saves the answer and moves on; Home and the case's Still needed no longer ask that question", moved && !!question && stillOnHome === 0 && neededText.length > 0 && !neededText.includes(question) && answered >= 1, { moved, question, stillOnHome, stillNeeded: neededText.includes(question), answered });
  for (const w of [PHONE, 1440]) { const p = await fresh(w); await signInBy(p, EMAIL, OLD); await atHome(p); await p.goto(`${home}/cases/${caseId}`); await p.locator("[data-still-needed]").first().waitFor({ timeout: 30_000 }).catch(() => undefined); await axe(p, "the case page", w); await p.context().close(); }

  // ------------------------------------------------------------------ c5 change the password on Account
  await a.goto(`${home}/account`);
  await a.locator("[data-portal-change-form]").waitFor({ timeout: 30_000 }).catch(() => undefined);
  await axe(a, "Account", 1440);
  await a.getByLabel("Current password", { exact: true }).fill("wrong current password");
  await a.getByLabel("New password", { exact: true }).fill(NEW);
  await a.locator("[data-portal-change]").click();
  const fieldErr = await a.locator("[data-field-error]").first().innerText({ timeout: 15_000 }).catch(() => "");
  ok("c5 fail: a wrong current password is refused on its field; nothing changed", fieldErr.length > 3 && (await a.locator("[data-portal-changed]").count()) === 0, fieldErr);
  await a.getByLabel("Current password", { exact: true }).fill(OLD);
  await a.getByLabel("New password", { exact: true }).fill(NEW);
  await a.locator("[data-portal-change]").click();
  const changed = await a.locator("[data-portal-changed]").innerText({ timeout: 20_000 }).catch(() => "");
  ok("c5 (by screens): the right current password changes it: \"…signed out on your other devices\"", /signed out on your other devices/.test(changed), changed);
  await a.context().close();
  const o = await fresh(); await signInBy(o, EMAIL, OLD);
  const oldRefused = await o.locator("[role=alert], [data-portal-error]").first().innerText({ timeout: 20_000 }).then((t) => t.length > 5, () => false);
  await signInBy(o, EMAIL, NEW);
  ok("c5: the old password no longer signs in, the new one does", oldRefused && await atHome(o), { oldRefused });
  await o.context().close();

  // ------------------------------------------------------------------ c6 forgot password: the same answer, then the reset mail
  const forgot = async (mail: string) => {
    const p = await fresh(); await p.goto(`${home}/forgot-password`);
    await p.getByLabel("Email", { exact: true }).fill(mail); await p.locator("[data-portal-submit]").click();
    const t = await p.locator("[data-portal-forgot-sent]").innerText({ timeout: 20_000 }).catch(() => ""); await p.context().close(); return t.trim();
  };
  await readMail(mailbox, BASE, EMAIL, /^Your client portal at /);   // the mailbox open on the client's address
  const resetsBefore = await mailCount(mailbox, /^Choose a new password for your /);
  const known = await forgot(EMAIL), unknown = await forgot(`nobody.${run}@example.com`);
  ok("c6 (by screens): Forgot password gives the same answer for an unknown email as for a known one", known.length > 10 && known === unknown, { known, unknown });
  const resetMail = await readMail(mailbox, BASE, EMAIL, /^Choose a new password for your /, { more: resetsBefore });
  // The reset link is in the mail's words (the inbox page draws no button for it): the client follows the address it shows.
  const resetPath = /https?:\/\/[^\s/]+(\/portal\/sample-firm\/reset\/[A-Za-z0-9_-]+)/.exec(resetMail?.text ?? "")?.[1] ?? "";
  ok("c6 (by screens): the reset mail is in the client's inbox with its link", !!resetPath, resetMail?.text.slice(0, 200));
  const r = await fresh(PHONE);
  if (resetPath) await r.goto(`${BASE}${resetPath}`);
  const resetPage = await r.locator('[data-portal-page="reset-password"]').waitFor({ timeout: 20_000 }).then(() => true, () => false);
  await axe(r, "the reset page", PHONE);
  await r.getByLabel("New password", { exact: true }).fill(BREAK === "reset" ? `${RESET} typo` : RESET);
  await r.locator("[data-portal-submit]").click();
  await r.waitForTimeout(500);   // Flaky-reason: the page answers in place or moves on; both are read below with their own waits
  await r.waitForURL((u) => !u.pathname.includes("/reset/"), { timeout: 20_000 }).catch(() => undefined);
  const afterReset = new URL(r.url()).pathname;
  await r.screenshot({ path: join(SHOTS, "gj10-c6-after-reset.png"), fullPage: true });
  await signInBy(r, EMAIL, NEW);
  const newRefused = await r.locator("[role=alert], [data-portal-error]").first().innerText({ timeout: 20_000 }).then((t) => t.length > 5, () => false);
  await signInBy(r, EMAIL, RESET);
  const resetIn = await atHome(r);
  await r.goto(`${BASE}${resetPath}`);
  const deadAfter = await r.getByText("This link no longer works").first().waitFor({ timeout: 20_000 }).then(() => true, () => false);
  await r.context().close();
  ok("c6 (by screens): the reset link opens \"Choose a new password\"; the new password signs in, the one before no longer does; the link then no longer works",
    resetPage && resetIn && newRefused && deadAfter, { resetPage, afterReset, resetIn, newRefused, deadAfter });

  // ------------------------------------------------------------------ c9 the agreement: sent from the prospect page, signed from Home
  const TITLE = `Engagement agreement (Sample ${run})`;
  const pdf = samplePdf(SHOTS, `agreement-${run}.pdf`, `SYNTHETIC SAMPLE AGREEMENT - NOT A REAL DOCUMENT - ${run}`);
  await owner.goto(`${BASE}/front-office/prospects/${PRO}`);
  const reqs = owner.locator("[data-signature-requests]");
  await reqs.getByRole("button", { name: "Send for signature" }).click();
  const sendPanel = owner.getByRole("dialog", { name: "Send for signature" });
  await sendPanel.getByLabel("File").setInputFiles(pdf);
  await sendPanel.getByLabel("Title").fill(TITLE);
  const signerBox = sendPanel.getByRole("checkbox", { name: NAME });
  if (!(await signerBox.isChecked().catch(() => false))) await signerBox.check();
  await sendPanel.getByRole("button", { name: "Send", exact: true }).click();
  const sentRow = await reqs.locator("[data-request]").filter({ hasText: TITLE }).waitFor({ timeout: 30_000 }).then(() => true, () => false);
  const REQ = uuid(await reqs.locator("[data-request]").filter({ hasText: TITLE }).getAttribute("data-request").catch(() => null));
  await owner.screenshot({ path: join(SHOTS, "gj10-c9-sent.png"), fullPage: true });
  ok("c9 (by screens): the Owner sends a PDF for signature to the won prospect's person from the prospect page", sentRow && !!REQ, { sentRow, REQ });
  const signFresh = async (w: number) => { const p = await fresh(w); await p.context().route(/boldsign\.com|signing\.fake\.invalid/, (x) => x.abort()); return p; };
  const g = await signFresh(1440); await signInBy(g, EMAIL, RESET); await atHome(g); await settled(g);
  if (await g.locator("[data-todo-fold][aria-expanded=false]").count()) await g.locator("[data-todo-fold]").click();
  const signRow = g.locator(`[data-portal-todo="${caseId}~sign:${REQ}"]`);
  const door = await signRow.locator("[data-todo-door=sign]").textContent({ timeout: 20_000 }).catch(() => null);
  await g.screenshot({ path: join(SHOTS, "gj10-c9-home-sign.png"), fullPage: true });
  ok(`c9 (by screens): Home's To do shows "Sign ${TITLE}"`, (await signRow.count()) === 1 && door === `Sign ${TITLE}`, door);
  for (const w of [PHONE, 1440]) { const p = await signFresh(w); await signInBy(p, EMAIL, RESET); await atHome(p); await settled(p); await axe(p, "Home with an agreement to-do", w); await p.context().close(); }
  await signRow.locator("[data-todo-door=sign]").focus(); await g.keyboard.press("Enter");   // keyboard, as a person might
  const onSign = await g.waitForURL(/\/sign\/[0-9a-f]{32}\.[A-Za-z0-9_-]{43}\?back=/, { timeout: 30_000 }).then(() => true, () => false);
  // Confirm it is you: the code goes to the client's email (the door's code is on for the firm, its default).
  const consent = g.getByLabel("I agree to sign this agreement electronically.");
  const askCode = g.getByRole("button", { name: "Send me a code" });
  await consent.or(askCode).first().waitFor({ timeout: 30_000 }).catch(() => undefined);
  let codeUsed = false;
  if (await askCode.count()) {
    const codesBefore = await mailCount(mailbox, /^Your code to sign with /);
    await askCode.click();
    const codeMail = await readMail(mailbox, BASE, EMAIL, /^Your code to sign with /, { more: codesBefore });
    const code = /one-time code is (\d{3}) ?(\d{3})\b/.exec(codeMail?.text ?? "")?.slice(1, 3).join("") ?? "";
    await g.getByLabel("Code from the email").fill(code);
    await g.getByRole("button", { name: "Confirm code" }).click();
    codeUsed = !!code && await consent.waitFor({ timeout: 20_000 }).then(() => true, () => false);
  }
  ok("c9 (by screens): Sign opens the signing page; the code from the email (read on the inbox page) confirms it is them", onSign && codeUsed, { onSign, codeUsed });
  await axe(g, "the signing page", 1440);
  await g.getByRole("button", { name: "Continue to sign" }).click().catch(() => undefined); await g.waitForTimeout(500);   // Flaky-reason: a fail line about what does NOT appear; 0.5 s lets a wrong frame show before it is read
  ok("c9 fail: \"Continue to sign\" without the agreement ticked does not open the signing frame", (await g.locator("[data-signing-frame]").count()) === 0);
  await consent.check(); await g.getByRole("button", { name: "Continue to sign" }).click();
  if (BREAK !== "sign") await g.frameLocator("[data-signing-frame]").getByRole("button", { name: "Sign" }).click({ timeout: 30_000 }).catch(() => undefined);
  const back = await atHome(g); await settled(g);
  const signedRow = !REQ || !person ? "" : read(`select count(*) from fo_signer where request_id = '${REQ}' and person_id = '${person}' and signed_at is not null`);
  await g.screenshot({ path: join(SHOTS, "gj10-c9-home-after-sign.png"), fullPage: true });
  ok("c9 (by screens): they agree and sign on the copy's signing stand-in; the page comes back to Home and the to-do is gone (signed, read back)",
    back && (await signRow.count()) === 0 && signedRow === "1", { back, signedRow });
  await g.context().close();
  note("c9: the signature is on the copy's stand-in adapter; the real e-signature provider needs staging");

  // ------------------------------------------------------------------ D the document, through the spouse's Client link
  const SPOUSE = `Sample Spouse GJ10 ${run}`, SPOUSE_EMAIL = `spouse.gj10.${run}@example.com`;
  await owner.goto(`${BASE}/cases/${caseId}`); await owner.locator("[data-case-title]").waitFor({ timeout: 60_000 }).catch(() => undefined);
  await openCaseTab(owner, caseId, "people");
  await owner.locator("[data-add-role=spouse_or_partner]").click();
  const addDlg = owner.getByRole("dialog", { name: /^Add a / });
  await addDlg.getByLabel("Name").fill(SPOUSE);
  await addDlg.getByRole("button", { name: "Add", exact: true }).click();
  await addDlg.waitFor({ state: "detached", timeout: 20_000 }).catch(() => undefined);
  const linkRow = owner.locator("section[aria-labelledby=own-links] tr[data-person]").filter({ hasText: SPOUSE });
  const added = await linkRow.waitFor({ timeout: 30_000 }).then(() => true, () => false);
  const SUB = uuid(await linkRow.getAttribute("data-person").catch(() => null));
  const noLinkYet = /date of birth is not answered yet/.test(await linkRow.innerText().catch(() => ""));
  ok("D (by screens): the Owner adds the client's spouse on the case; Own links and privacy says the spouse's date of birth comes first", added && !!SUB && noLinkYet, { added, noLinkYet });
  // The client answers the spouse's birth date on the portal: the part that says it is answered for the spouse.
  const h = await fresh(); await signInBy(h, EMAIL, RESET); await atHome(h); await settled(h);
  if (await h.locator("[data-todo-fold][aria-expanded=false]").count()) await h.locator("[data-todo-fold]").click();
  const pd1 = await h.locator('[data-portal-todo] [data-todo-title][data-todo-door="questions"]').evaluateAll((els) => els.filter((e) => /^Personal details \(1 of /.test((e.textContent ?? "").trim())).map((e) => e.getAttribute("href") ?? ""));
  let forSpouse = false;
  for (const href of pd1) { await h.goto(`${BASE}${href}`); await h.getByRole("button", { name: "Save and continue" }).waitFor({ timeout: 20_000 }).catch(() => undefined); if ((await h.locator("main").innerText()).includes(`Answering for ${SPOUSE}`)) { forSpouse = true; break; } }
  if (forSpouse) {
    const dob = h.locator("main fieldset", { hasText: /^Date of birth/ }).first();
    await dob.getByLabel("Day").fill("14"); await dob.getByLabel("Month").fill("6"); await dob.getByLabel("Year").fill("1988");
    await h.locator("main").getByLabel("Current marital status").selectOption({ label: "Married" });
    await h.getByRole("button", { name: "Save and come back later" }).click();
  }
  // Read back while the page stays open (the save is the page's own request; closing early would cut it off).
  const dobOf = () => (SUB ? read(`select coalesce((select value_json #>> '{}' from client_canonical_answer where subject_id = '${SUB}' and canonical_field_key = 'person.date_of_birth' and superseded_by_id is null limit 1), '')`) : "");
  let spouseDob = dobOf();
  for (let i = 0; i < 20 && forSpouse && !spouseDob; i++) { await h.waitForTimeout(1_000); spouseDob = dobOf(); }   // Flaky-reason: a poll on the stored answer while the page's save completes (1 s, 20 s cap)
  await h.context().close();
  ok("D (by screens): the client answers the spouse's date of birth on the portal, in the part that says it is for the spouse (stored)", forSpouse && spouseDob.startsWith("1988-06-14"), { parts: pd1.length, forSpouse, spouseDob });
  // The Owner sends the spouse's own link and asks for the spouse's documents.
  await owner.reload(); await owner.locator("[data-case-title]").waitFor({ timeout: 60_000 }).catch(() => undefined);
  await openCaseTab(owner, caseId, "people");
  await linkRow.getByRole("button", { name: "Send…" }).click({ timeout: 30_000 }).catch(() => undefined);
  const sendDlg = owner.getByRole("dialog", { name: `Send to ${SPOUSE}` });
  await sendDlg.getByLabel(`${SPOUSE}'s email (required)`).fill(SPOUSE_EMAIL).catch(() => undefined);
  await sendDlg.getByRole("button", { name: `Send to ${SPOUSE}` }).click().catch(() => undefined);
  const linkSent = await sendDlg.waitFor({ state: "detached", timeout: 20_000 }).then(() => true, () => false) && !!SUB && read(`select count(*) from person_link where subject_id = '${SUB}' and address = '${SPOUSE_EMAIL}'`) !== "0";
  await openCaseTab(owner, caseId, "documents");
  const docs = owner.locator(`[data-documents-person="${SUB}"]`);
  await docs.locator("[data-request-all]").click({ timeout: 30_000 }).catch(() => undefined);
  const reqDlg = owner.getByRole("dialog", { name: `Request all missing: ${SPOUSE}` });
  await reqDlg.getByRole("button", { name: "Request", exact: true }).click({ timeout: 15_000 }).catch(() => undefined);
  await reqDlg.waitFor({ state: "detached", timeout: 20_000 }).catch(() => undefined);
  const states = await docs.locator("[data-line]").evaluateAll((els) => els.map((e) => e.getAttribute("data-state")));
  await owner.screenshot({ path: join(SHOTS, "gj10-D-spouse-requested.png"), fullPage: true });
  ok("D (by screens): the Owner sends the spouse's own link and requests the spouse's missing documents (Request all missing)", linkSent && states.length > 0 && states.every((x) => x === "requested"), { linkSent, states });
  // The spouse: the link mail on the inbox page, the emailed code, consent, then the upload on "Your documents".
  const spouseBox = await (await browser.newContext({ viewport: { width: PHONE, height: 900 }, reducedMotion: "reduce" })).newPage();
  const linkMail = await readMail(spouseBox, BASE, SPOUSE_EMAIL, /./, { withLink: true });
  const sp = await (await browser.newContext({ viewport: { width: PHONE, height: 900 }, reducedMotion: "reduce" })).newPage();
  sp.on("pageerror", (e) => errs.push(`link: ${e.message}`));
  if (linkMail?.link) await sp.goto(`${BASE}${await linkMail.link.getAttribute("href")}`);
  const codes0 = await mailCount(spouseBox, /code/i);
  await sp.getByRole("button", { name: "Send me a code" }).click({ timeout: 20_000 }).catch(() => undefined);
  const spCode = /Your code is (\d{3}) ?(\d{3})\b/.exec((await readMail(spouseBox, BASE, SPOUSE_EMAIL, /code/i, { more: codes0 }))?.text ?? "");
  await sp.getByLabel("Code (required)").fill(spCode ? spCode[1] + spCode[2] : "").catch(() => undefined);
  await sp.getByRole("button", { name: "Continue", exact: true }).click().catch(() => undefined);
  const agree = sp.getByRole("button", { name: "Continue to my questions" });
  if (await agree.waitFor({ timeout: 20_000 }).then(() => true, () => false)) await agree.click();
  const linkDocs = await sp.locator("[data-link-documents]").waitFor({ timeout: 30_000 }).then(() => true, () => false);
  ok("D (by screens): the spouse opens their link from the inbox page, confirms the emailed code and agrees; \"Your documents\" lists the requested lines", !!linkMail?.link && !!spCode && linkDocs, { link: !!linkMail?.link, code: !!spCode, linkDocs });
  await axe(sp, "the Client link's documents", PHONE);
  // Any requested line will do (all four were just requested); the first one the spouse sees.
  const LINE = uuid(await sp.locator("[data-link-line]").filter({ has: sp.locator("[data-link-line-state]", { hasText: "Requested" }) }).first().getAttribute("data-link-line").catch(() => null));
  const line = sp.locator(`[data-link-line="${LINE}"]`);   // held by its id: once received it is no longer "Requested"
  const spousePdf = samplePdf(SHOTS, `spouse-${run}.pdf`, `SYNTHETIC SPECIMEN - MADE-UP TEST DOCUMENT - NOT VALID - ${run}`);
  if (BREAK !== "upload" && LINE) { const chooser = sp.waitForEvent("filechooser"); await line.locator("[data-link-upload]").first().click(); await (await chooser).setFiles(spousePdf); }
  const fileShown = await line.locator("[data-link-file]").first().waitFor({ timeout: 45_000 }).then(() => true, () => false);
  const lineWords = (await line.innerText().catch(() => "")).replace(/\s+/g, " ");
  await sp.screenshot({ path: join(SHOTS, "gj10-D-link-uploaded.png"), fullPage: true });
  const storedDoc = LINE ? read(`select count(*) from case_document where checklist_line_id = '${LINE}' and subject_id = '${SUB}' and file_name = 'spouse-${run}.pdf' and current`) : "";
  ok("D (by screens): the spouse uploads a synthetic PDF on the line; the line says it is received and the file is stored on that line (read back)", fileShown && /Received/.test(lineWords) && storedDoc === "1", { lineWords: lineWords.slice(0, 160), storedDoc });
  await sp.context().close(); await spouseBox.context().close();

  // ------------------------------------------------------------------ c8 money: payments set up by screen; the card and the invoice
  await owner.goto(`${BASE}/money/settings/getting-paid`);
  const setUpBtn = owner.getByRole("button", { name: "Set up payments" });
  await setUpBtn.or(owner.locator("[data-settings-saved], [data-card-payments]")).first().waitFor({ timeout: 30_000 }).catch(() => undefined);
  if (BREAK === "money" && !(await setUpBtn.count())) note("money break: payments were already set up on this copy, so this break goes red only on a fresh copy");
  if (BREAK !== "money" && await setUpBtn.count()) {
    await setUpBtn.click();
    const again = owner.locator("[data-sign-in-again]");
    if (await again.waitFor({ timeout: 5_000 }).then(() => true, () => false)) await again.click();
  }
  const cardSection = owner.locator("[data-card-payments]");
  const paymentsSet = await cardSection.waitFor({ timeout: 30_000 }).then(() => true, () => false);
  const settingsRow = read(`select count(*) from money_payment_settings s join platform_firm f on f.id = s.firm_id where f.key = 'sample-firm'`);
  ok("c8 (by screens): the Owner sets up payments on Money › Getting paid (stored)", paymentsSet && settingsRow === "1", { paymentsSet, settingsRow });
  const connect = cardSection.locator("[data-card-step]");
  let refusedCard = "";
  if (await connect.waitFor({ timeout: 20_000 }).then(() => true, () => false)) { await connect.click(); refusedCard = (await owner.locator("[data-card-refused]").innerText({ timeout: 20_000 }).catch(() => "")).trim(); }
  await owner.screenshot({ path: join(SHOTS, "gj10-c8-card-payments.png"), fullPage: true });
  ok("c8 (by screens): on a local copy \"Connect with Stripe\" says card payments are not set up on this server (needs staging), in words", refusedCard.length > 10, refusedCard);
  blocked("c8 needs staging: card payments (Stripe Connect onboarding and the test card) cannot be connected on a local copy without SQL; not faked here");
  await owner.goto(`${BASE}/money/invoices`); await owner.locator("main").waitFor({ timeout: 30_000 }).catch(() => undefined);
  blocked("c8 Question for the tech lead: no screen drafts an invoice or adds its lines (Money › Invoices lists and opens them only; invoices/detail.tsx names the builder as FO-7s1 part 2), so the client's Pay to-do cannot be reached by screens; the pay door's lines stay in check_qa_gj10_portal_probes.ts, outside this journey's evidence");

  // ------------------------------------------------------------------ c7 the whole walk
  await owner.context().close(); await mailbox.context().close();
  ok("c7: no page error in the walk", errs.length === 0, errs.slice(0, 5));
  ok("c7: the portal's pages called only /api/portal/* and /api/public/*, never x-actor", offPlane.length === 0, [...new Set(offPlane)].slice(0, 8));
} catch (e) {
  ok("GJ10 walk ran to its end", false, String((e as Error).stack ?? e).slice(0, 800));
} finally {
  await browser.close().catch(() => undefined);
}
process.exit(summary() ? 1 : 0);
