// GJ12-SCREENS (R1.80; P-1100; brief night/briefs/2026-12-19-9.md): golden journey GJ12, "a document rejected and asked
// again", walked through the screens like a person, start to end, on ONE case: the configured demo's family case
// (Demo › Load the configured checkpoint, /demo/load {sample:"configured"}, the product's own demo load), on an isolated
// copy (its own database and port, never :4400), live AI off, US$0. Every step the journey claims is a click, a typed
// value or a file chosen in the page's own file chooser; the mail is read on the local demo inbox page (/inbox, stand-in
// SI-20). No raw SQL write, no triggers-off SQL and no direct API write anywhere, set-up included: the only API calls are
// the demo load and the staff demo sign-in (demo identities, allowed as a starting point). Read-backs are SELECTs.
//   S1 staff (the case officer) give the spouse an email address on screen: People › Own links and privacy › Send… ;
//      the link mail is in the inbox
//   S2 the spouse signs in on the link page (Send me a code, the code read in the inbox, typed) and uploads a first file
//      with the page's own file chooser; staff see it Received
//   S3 staff reject the file with a reason (Documents › the line's ⋯ › Reject the file…)
//   S4 the spouse reads Still needed with the reason on the link page ([data-link-line-ask])
//   S5 staff request it again with a due date in the dialog; the request mail is in the inbox with the line and the date
//   S6 the spouse uploads again with the page's own file chooser; the line shows Received; the acknowledgement mail is in
//      the inbox and the officer's review task is on the case's Tasks panel
//   S7 staff press Accept the file once its virus check passed: Approved
// NOT in this walk: the missing-documents chase (it needs the demo clock to reach the chase job, one app row of its own).
// So this check proves "GJ12 except the chase", never "GJ12".
// Deliberate breaks (each must make the check fail): GJ12_BREAK=s1 … s7 skips the person's action of that step group.
// Sample people and synthetic files only. Run from prototype/ (HEADED=1 opens a visible browser, slowed):
//   zsh studio/tools/isolated.sh gj12 4473 start --ttl 60 AI_LIVE=off PLATFORM_IDENTITY=local && trap 'zsh studio/tools/isolated.sh gj12 4473 stop' EXIT && npx tsx --tsconfig studio/api/tsconfig.json studio/tests/qa/check_qa_gj12_reject_again_screens.ts 4473 xr_studio_gj12
import { mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium, type BrowserContext, type Page } from "playwright";
import launchLib from "../../acceptance/lib/launch-options.cjs";
import { textPdf } from "../../acceptance/lib/fixtures.ts";
import { REQUEST_SUBJECT } from "../../api/src/case-checklist.ts";

const PORT = Number(process.argv[2] ?? 4473), DBNAME = process.argv[3] ?? "xr_studio_gj12";
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://127.0.0.1:${PORT}`, HEADED = process.env.HEADED === "1", BREAK = process.env.GJ12_BREAK ?? "";
const SHOTS = process.env.GJ12_SHOTS ?? join(tmpdir(), `gj12-shots-${PORT}`); mkdirSync(SHOTS, { recursive: true });
process.argv[2] = String(PORT); process.argv[3] = DBNAME;
const { call, ok, rec, sql, signInStaff, run } = await import("../../acceptance/lib/m3.ts");
const OFFICER = "user-O";
const ACK_SUBJECT = "We received your document";   // api/src/documents/chase.ts LIBRARY's fixed acknowledgement
const REASON = `Sample: the scan is blurred; please send a sharper copy (GJ12 ${run})`;
const pdf = (words: string) => Buffer.from(textPdf(["SYNTHETIC SPECIMEN - MADE-UP TEST DOCUMENT - NOT VALID", words]));
const skip = (step: string) => BREAK === step;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

// ------------------------------------------------------------------------------------------------ start (allowed)
const caseOf = () => sql("select id from runtime_case where reference = 'SAMPLE-VV-FAMILY-1' and status = 'OPEN' limit 1");
// A fresh copy only (review 6): a case already walked has the spouse's link, so its Send… would be missing for the wrong reason.
if (caseOf()) { console.log("refused: this copy already holds the configured case; start a fresh copy (isolated.sh <name> <port> start)"); process.exit(2); }
await call("POST", "/demo/load", { sample: "configured" }, "user-A");
const caseId = caseOf();
ok("GJ12 start: the configured demo's family case is open on this copy (Demo › Load the configured checkpoint)", !!caseId);
if (!caseId) process.exit(rec.summary() ? 1 : 0);
const spouse = sql(`select subject_id from case_participant where case_id = '${caseId}' and role = 'spouse_or_partner' limit 1`)!;
const ADDRESS = `spouse.gj12.${run}@example.com`;
const lineState = (id: string) => sql(`select state from checklist_line where id = '${id}'`) ?? "";
const events = (type: string, line: string) => Number(sql(`select count(*) from module_event where type = '${type}' and (subject_id = '${line}' or payload->>'lineId' = '${line}')`) ?? 0);
const audit = (line: string, action: string) => Number(sql(`select count(*) from audit_event where entity_key = '${line}' and action = '${action}'`) ?? 0);

const browser = await chromium.launch(launchLib.chromiumOptions({ headless: !HEADED, slowMo: HEADED ? 250 : 0 }));
const errors: string[] = [];
try {
  // Two people, two browsers: the case officer (Sample firm staff, demo sign-in) and the spouse (no Studio person at all).
  const staffCtx = await browser.newContext({ viewport: { width: 1440, height: 900 }, baseURL: BASE, colorScheme: "light", reducedMotion: "reduce" });
  await staffCtx.addInitScript((a) => { try { localStorage.setItem("xr-actor", a); } catch { /* private window */ } }, OFFICER);
  ok("GJ12 start: the case officer is signed in with the demo identity", await signInStaff(staffCtx, BASE, OFFICER));
  const clientCtx: BrowserContext = await browser.newContext({ viewport: { width: 390, height: 844 }, baseURL: BASE, colorScheme: "light", reducedMotion: "reduce", isMobile: true, hasTouch: true });
  const staff = await staffCtx.newPage(), client = await clientCtx.newPage(), inbox = await clientCtx.newPage();
  for (const [who, p] of [["staff", staff], ["client", client], ["inbox", inbox]] as const) p.on("pageerror", (e) => errors.push(`${who}: ${e.message}`));
  const shot = (p: Page, name: string) => p.screenshot({ path: join(SHOTS, `${name}.png`), fullPage: true }).catch(() => undefined);

  /** A person's actions on screen: a control that is not there is a FAIL line in words, and the walk goes on. */
  const doing = async (step: string, act: () => Promise<unknown>) => {
    try { await act(); return true; }
    catch (e) { ok(`GJ12 ${step}: the action could be done on screen`, false, String((e as Error).message ?? e).split("\n")[0].slice(0, 200)); return false; }
  };
  /** The case page's section: by its tab when the page has tabs (UI-9, #7732), else the one long page. */
  const openTab = async (key: "people" | "documents" | "submission", ready: string) => {
    await staff.goto(`/cases/${caseId}`);
    const tab = staff.locator(`[data-case-tabs-of="${caseId}"] [data-case-tab="${key}"]`);
    if (await tab.waitFor({ timeout: 5_000 }).then(() => true, () => false)) await tab.click();
    await staff.locator(ready).first().waitFor({ timeout: 60_000 });
    await staff.waitForFunction(() => !document.querySelector('main [data-slot="skeleton"]'), undefined, { timeout: 30_000 }).catch(() => undefined);
  };
  /** The demo inbox page, as the spouse reads their email: the newest message with this subject (its whole card's text). */
  const readMail = async (subject: string | RegExp, ms = 30_000, count = 1) => {
    await inbox.goto(`/inbox?address=${encodeURIComponent(ADDRESS)}`);
    const cards = inbox.locator("main li").filter({ has: inbox.locator("p.font-semibold", { hasText: subject }) });
    for (const end = Date.now() + ms; Date.now() < end && (await cards.count()) < count; await wait(1_000)) { /* the page polls every 5 s */ }
    return (await cards.count()) >= count ? { n: await cards.count(), text: (await cards.first().innerText()) ?? "" } : { n: await cards.count(), text: "" };
  };

  // ---------------------------------------------------------------------------------------------------------- S1
  await openTab("people", "section[aria-labelledby='own-links']");
  const own = staff.locator("section[aria-labelledby='own-links']"), spouseRow = own.locator(`[data-person="${spouse}"]`);
  let spouseName = "";
  if (!skip("s1")) await doing("S1", async () => {
    await spouseRow.getByRole("button", { name: /^Send…$/ }).click();
    const dialog = staff.getByRole("dialog");
    spouseName = ((await dialog.getByRole("heading").first().textContent()) ?? "").replace(/^Send to /, "").trim();   // the dialog's own title
    await dialog.getByLabel(/email \(required\)/).fill(ADDRESS);
    await dialog.getByRole("button", { name: /^Send to / }).click();
    await dialog.waitFor({ state: "detached", timeout: 15_000 }).catch(() => undefined);
  });
  const linkMail = await readMail(/link|questions/i, 20_000);
  const openLink = inbox.getByRole("link", { name: /Open your link/ }).first();
  const hasLink = await openLink.waitFor({ timeout: 5_000 }).then(() => true, () => false);
  await shot(staff, "s1-own-links-sent");
  ok(`GJ12 S1: the case officer gives the spouse (${spouseName || "?"}) an email address on screen (People › Own links and privacy › Send…); the link mail is in the inbox`,
    hasLink && sql(`select count(*) from person_link where subject_id = '${spouse}' and address = '${ADDRESS}' and voided_at is null`) === "1", { mail: linkMail.text.slice(0, 160), hasLink });

  // ---------------------------------------------------------------------------------------------------------- S2
  // The line both sides will use: the spouse's passport line on the Documents panel.
  await openTab("documents", "[data-documents-panel]");
  const staffLine = staff.locator(`[data-documents-person="${spouse}"] [data-line]`).filter({ hasText: /Passport/ }).first();
  const lineId = (await staffLine.getAttribute("data-line"))!;
  const label = ((await staffLine.locator("[data-line-label]").textContent()) ?? "").trim();
  ok(`GJ12 S2 setup: the spouse has a passport line on the Documents panel ("${label}")`, !!lineId, { lineId, label });
  const href = hasLink ? await openLink.getAttribute("href") : null;
  if (href) await client.goto(href);
  else await client.goto("/link");
  let signedIn = false;
  if (!skip("s2") && href) await doing("S2", async () => {
    await client.getByRole("button", { name: "Send me a code" }).click();
    const codeMail = await readMail(/code/i, 20_000);
    const code = (/(\d{3})\s?(\d{3})/.exec(codeMail.text) ?? []).slice(1).join("");
    await client.getByLabel("Code (required)").fill(code);
    await client.getByRole("button", { name: /^Continue/ }).click();
    // The consent step, if asked, then the person's own page.
    const agree = client.getByRole("button", { name: /I agree|Agree and continue|Continue/ }).first();
    const docs = client.locator(`[data-link-line="${lineId}"]`);
    for (let i = 0; i < 3 && !(await docs.waitFor({ timeout: 8_000 }).then(() => true, () => false)); i++) if (await agree.isVisible().catch(() => false)) await agree.click();
    signedIn = await docs.isVisible().catch(() => false);
  });
  const clientLine = client.locator(`[data-link-line="${lineId}"]`);
  /** The person's own file chooser on their line, as a person picks a file. */
  const uploadOnLink = async (name: string) => { let shown = false; await doing(`upload of ${name}`, async () => {
    await clientLine.waitFor({ timeout: 30_000 });
    const button = clientLine.locator("[data-link-upload]").first();
    await button.scrollIntoViewIfNeeded();
    const chooser = client.waitForEvent("filechooser", { timeout: 10_000 });
    await button.click();
    await (await chooser).setFiles({ name, mimeType: "application/pdf", buffer: pdf(`Sample passport page (${name})`) });
    shown = await clientLine.locator("[data-link-file]", { hasText: name }).waitFor({ timeout: 60_000 }).then(() => true, () => false);
  }); return shown; };
  const firstUp = signedIn && !skip("s2") ? await uploadOnLink("passport-scan.pdf") : false;
  await shot(client, "s2-link-first-upload");
  for (let i = 0; i < 30 && lineState(lineId) !== "received"; i++) await wait(1_000);
  await openTab("documents", "[data-documents-panel]");
  const row = staff.locator(`[data-line="${lineId}"]`);
  const receivedOnScreen = await staff.locator(`[data-line="${lineId}"][data-state="received"]`).waitFor({ timeout: 20_000 }).then(() => true, () => false);
  ok("GJ12 S2: the spouse signs in on the link page (code from the inbox, typed) and uploads a first file with the page's file chooser; staff see the line Received with the file",
    signedIn && firstUp && receivedOnScreen && ((await row.textContent()) ?? "").includes("passport-scan.pdf"), { signedIn, firstUp, receivedOnScreen, state: lineState(lineId) });

  // ---------------------------------------------------------------------------------------------------------- S3
  const rejectedBefore = audit(lineId, "rejected");
  if (!skip("s3") && receivedOnScreen) await doing("S3", async () => {
    await row.locator("[data-line-menu]").click();
    await staff.locator('[data-action="reject"]').click();
    await staff.locator("[data-na-reason]").fill(REASON);
    await staff.locator("[data-na-save]").click();
  });
  const rejected = await staff.locator(`[data-line="${lineId}"][data-state="rejected"]`).waitFor({ timeout: 20_000 }).then(() => true, () => false);
  await shot(staff, "s3-rejected");
  ok("GJ12 S3: the case officer rejects the received file with a reason (the line's ⋯ › Reject the file…): Rejected, the reason on the line, one rejected audit line",
    rejected && ((await row.textContent()) ?? "").includes(REASON) && audit(lineId, "rejected") === rejectedBefore + 1, { rejected, state: lineState(lineId) });

  // ---------------------------------------------------------------------------------------------------------- S4
  // The link page refreshes itself (seen on the s4 break's first try: Still needed came without a reload), so the break is
  // the person not opening their page at all.
  if (!skip("s4")) await client.reload(); else await client.goto("about:blank");
  await clientLine.waitFor({ timeout: 30_000 }).catch(() => undefined);
  const ask = clientLine.locator("[data-link-line-ask]");
  const asked = await ask.waitFor({ timeout: 15_000 }).then(() => true, () => false);
  const askWords = asked ? ((await ask.textContent()) ?? "") : "", stateWords = ((await clientLine.locator("[data-link-line-state]").textContent().catch(() => "")) ?? "").trim();
  await shot(client, "s4-still-needed");
  ok("GJ12 S4: the spouse reads Still needed with the officer's reason on their link page", asked && stateWords === "Still needed" && askWords.includes(REASON.replace(/^Sample: /, "")), { stateWords, askWords });

  // ---------------------------------------------------------------------------------------------------------- S5
  const requestedBefore = events("document.requested", lineId), mailsBefore = (await readMail(REQUEST_SUBJECT, 1_000)).n;
  let due = "", told = "";
  const mailDate = (iso: string) => new Date(`${iso}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  await openTab("documents", "[data-documents-panel]");
  if (!skip("s5")) await doing("S5", async () => {
    await row.locator("[data-line-menu]").click();
    await staff.locator('[data-action="request"]').click();
    const dialog = staff.getByRole("dialog"), dueBox = dialog.locator("[data-request-due]");
    await dueBox.waitFor({ timeout: 10_000 });
    // Ten days after the firm's today (the field's own min, the firm's day in its time zone; review 8).
    const d = new Date(`${(await dueBox.getAttribute("min")) ?? (await dueBox.inputValue())}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + 10);   // utc-day: adds days to the firm's calendar date (no instant)
    due = d.toISOString().slice(0, 10);
    await dueBox.fill(due);
    await dialog.locator("[data-request-save]").click();
    await dialog.waitFor({ state: "detached", timeout: 15_000 }).catch(() => undefined);
    told = await row.locator("[data-line-told] p").waitFor({ timeout: 10_000 }).then(async () => (await row.locator("[data-line-told] p").textContent()) ?? "", () => "");
  });
  const requested = await staff.locator(`[data-line="${lineId}"][data-state="requested"] [data-due-on="${due}"]`).waitFor({ timeout: 15_000 }).then(() => true, () => false);
  const reqMail = await readMail(REQUEST_SUBJECT, 30_000, mailsBefore + 1);
  const dueWords = due ? mailDate(due) : "-";
  await shot(staff, "s5-requested"); await shot(inbox, "s5-request-mail");
  ok("GJ12 S5: the case officer requests it again with a due date in the dialog: Requested with that date, one document.requested; the panel says it was emailed",
    requested && events("document.requested", lineId) === requestedBefore + 1 && /Emailed to/.test(told), { requested, due, told, events: events("document.requested", lineId) - requestedBefore });
  ok("GJ12 S5: the request mail is in the spouse's inbox, naming the line and the due date (none before the request)", mailsBefore === 0 && reqMail.n === 1 && reqMail.text.includes(label) && reqMail.text.includes(dueWords), { due: dueWords, mail: reqMail.text.slice(0, 400) });

  // ---------------------------------------------------------------------------------------------------------- S6
  // Review 1-2: the first upload was on a line nobody asked for, so it writes no document.received: no acknowledgement and no
  // task before this step (case-checklist.ts storeOnLine). Both are then tied to the second file by SELECT.
  const acksBefore = (await readMail(ACK_SUBJECT, 1_000)).n, tasksBefore = Number(sql(`select count(*) from plat_task where host_type = 'case' and host_id = '${caseId}' and source_key like 'doc.received:%'`) ?? -1);
  ok("GJ12 S6 setup: before the second upload there is no acknowledgement and no review task (the first file was not asked for)", acksBefore === 0 && tasksBefore === 0, { acksBefore, tasksBefore });
  await client.reload();
  const secondUp = !skip("s6") ? await uploadOnLink("passport-sharper.pdf") : false;
  await shot(client, "s6-link-second-upload");
  for (let i = 0; i < 30 && lineState(lineId) !== "received"; i++) await wait(1_000);
  await openTab("documents", "[data-documents-panel]");
  const receivedAgain = await staff.locator(`[data-line="${lineId}"][data-state="received"]`).waitFor({ timeout: 20_000 }).then(() => true, () => false);
  await client.reload();
  const clientWords = ((await clientLine.locator("[data-link-line-state]").textContent().catch(() => "")) ?? "").trim();
  const second = sql(`select id from case_document where checklist_line_id = '${lineId}' and file_name = 'passport-sharper.pdf' and current`) ?? "";
  ok("GJ12 S6: the spouse uploads again with the page's file chooser: the line shows Received on both sides with the new file; the reason is gone from their page",
    secondUp && receivedAgain && clientWords === "Received" && ((await row.textContent()) ?? "").includes("passport-sharper.pdf") && !(await clientLine.locator("[data-link-line-ask]").count()) && !!second, { secondUp, receivedAgain, clientWords, state: lineState(lineId) });
  // The acknowledgement and the task come from the outbox sweep (every minute): read until there, at most 3 minutes.
  const ack = await readMail(ACK_SUBJECT, secondUp ? 180_000 : 5_000, acksBefore + 1);   // no second file: no long wait
  const ackOf2 = second ? sql(`select count(*) from msg_outbox where address = '${ADDRESS}' and idempotency_key = 'case.document.received:${second}'`) : null;
  ok("GJ12 S6: the acknowledgement \"We received your document\" for the second file is in the spouse's inbox, naming the line", ack.n === acksBefore + 1 && ack.text.includes(`Received: ${label}`) && ackOf2 === "1", { ackOf2, ack: ack.text.slice(0, 240) });
  await openTab("submission", "[data-record-tasks]");
  const task = staff.locator("[data-record-task]").filter({ hasText: `Review ${label}` });
  let hasTask = await task.first().waitFor({ timeout: 10_000 }).then(() => true, () => false);
  for (let i = 0; i < (secondUp ? 12 : 0) && !hasTask; i++) { await wait(5_000); await openTab("submission", "[data-record-tasks]"); hasTask = await task.first().waitFor({ timeout: 5_000 }).then(() => true, () => false); }
  await shot(staff, "s6-review-task");
  const taskOf2 = second ? sql(`select count(*) from plat_task where host_type = 'case' and host_id = '${caseId}' and source_key = 'doc.received:${second}'`) : null;
  ok(`GJ12 S6: the officer's review task "Review ${label}" for the second file is on the case's Tasks panel`, hasTask && taskOf2 === "1", { taskOf2, tasks: await staff.locator("[data-record-task]").allInnerTexts().catch(() => []) });

  // ---------------------------------------------------------------------------------------------------------- S7
  // Accept is offered once the file's virus check passed (AG9-REJECT review I-1): the officer opens the line's menu again until it is.
  const acceptedBefore = audit(lineId, "accepted");
  let offered = false;
  for (let i = 0; i < 24 && !offered && lineState(lineId) === "received"; i++) {   // only a Received file waits for its virus check
    await openTab("documents", "[data-documents-panel]");
    if (!(await doing("S7", () => row.locator("[data-line-menu]").click({ timeout: 10_000 })))) break;
    offered = await staff.locator('[data-action="accept"]').waitFor({ timeout: 2_000 }).then(() => true, () => false);
    if (!offered) { await staff.keyboard.press("Escape"); await wait(5_000); }
  }
  if (offered && !skip("s7")) await staff.locator('[data-action="accept"]').click();
  else if (offered) await staff.keyboard.press("Escape");
  const approved = await staff.locator(`[data-line="${lineId}"][data-state="approved"]`).waitFor({ timeout: 20_000 }).then(() => true, () => false);
  await shot(staff, "s7-accepted");
  ok("GJ12 S7: the case officer presses Accept the file (the line's ⋯) once its virus check passed: Approved, one accepted audit line",
    offered && approved && lineState(lineId) === "approved" && audit(lineId, "accepted") === acceptedBefore + 1, { offered, approved, state: lineState(lineId) });

  ok("GJ12: no page error on the staff, link or inbox pages", errors.length === 0, errors.slice(0, 5));
} finally {
  await browser.close();
}
console.log(`screenshots: ${SHOTS}`);
const failed = rec.summary();
// Review 3: the brief's words, only on a clean run; the chase needs the demo clock (its own app row) and is not walked.
console.log(failed ? "GJ12 is NOT proven on this run (see the FAIL lines)." : "GJ12 is proven except the chase.");
process.exit(failed ? 1 : 0);
