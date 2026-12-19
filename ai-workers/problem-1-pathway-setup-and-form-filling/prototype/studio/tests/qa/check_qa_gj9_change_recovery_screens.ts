// GJ9 (golden journey 9, "Change and recovery"), R1.80, proven through the screens (P-1100). Written by the qa lane from
// Lead 21's brief (night/briefs/2026-12-19-11.md) and the strict check's shortcut list (qa/reports/2026-12-19-qa-gj-rescore-b-1219.md,
// section GJ9). Every step the journey claims is a person on a screen, on an isolated copy (never :4400), live AI off, US$0.
// The only reads underneath are SELECTs in a read-only session (`read` below refuses anything else); the only write outside
// the product is the named attacker, tests/lib/audit-attacker.ts (part E). Demo identities and the product's own demo load
// (Demo › Load the configured checkpoint…, pressed on screen) are the starting point.
//   A. Rule update: the Configuration author removes a checklist line on Documents; Submit for review; the Content reviewer
//      (the immigration expert's duty) signs it; the Approver presses Approve and release on Review and release
//      (web/src/pages/review.tsx). The open case stays on its release (the notice); the Case officer presses
//      "What changes for this case" › "Move this case to Release n"; the case is on the new release.
//   B. Signing: the Owner prepares a retainer from a prospect's card and sends it; the client opens the emailed link, sends
//      a code, types the code from the demo inbox, agrees, then closes the tab; opens the link again, finishes signing; the
//      used link opened again gives its ended state.
//   C. Payment: see PART C below (needs staging, said; nothing faked).
//   D. Staff removed: the Owner invites a Case officer on Team; they accept from the emailed link, set their password and
//      second step, and open the case from Cases in a second browser; the Owner deactivates them on Team › person; their
//      next click is refused and the case is not read with their session again.
//   E. Audit: a firm made through the sign-up screen; its Owner works (invites on Team), Trust › Verify now passes on the
//      lines this walk made; Activity log › Export CSV downloads and matches the lines; the attacker forges one line and
//      Verify now says Needs attention.
// Not in this check: the upload that resumes after a dropped connection is by screens in j_64.ts (its role set-up is SQL
// until the GJ5 row): "proven except the upload's set-up".
// Run from prototype/ (the copy needs the local sign-in stand-in):
//   zsh studio/tools/isolated.sh qa_gj9 4471 start --ttl 60 PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local AI_LIVE=off && \
//     trap 'zsh studio/tools/isolated.sh qa_gj9 4471 stop' EXIT && npx tsx --tsconfig studio/api/tsconfig.json studio/tests/qa/check_qa_gj9_change_recovery_screens.ts qa_gj9 4471
// PARTS=A,B,D,E (env) runs some parts only (development); the journey's evidence is a run of all of them.
import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { chromium, type Browser, type BrowserContext, type Page } from "playwright";
import launchLib from "../../acceptance/lib/launch-options.cjs";
import { forgeAuditLine } from "../lib/audit-attacker.ts";   // THE ATTACKER: the only write outside the product (part E)
import { openFromHub } from "../lib/settings-hub.ts";
import shell from "../lib/shell.cjs";   // UI-SHELL-TESTS: the staff menu, read in one place

const [NAME, PORT] = [process.argv[2] ?? "qa_gj9", Number(process.argv[3] ?? 4471)];
if (PORT === 4400) { console.error("refused: never the demo on :4400"); process.exit(2); }
const DB = `xr_studio_${NAME}`, BASE = `http://localhost:${PORT}`;
const PARTS = new Set((process.env.PARTS ?? "A,B,C,D,E").split(",").map((s) => s.trim().toUpperCase()));
const SHOTS = join(import.meta.dirname, "..", "..", "var", "qa-gj9"); mkdirSync(SHOTS, { recursive: true });
const HEADED = process.env.HEADED === "1";
const run = Date.now().toString(36);

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 400)}` : ""}`); return !!c; };
const note = (s: string) => console.log(`NOTE  ${s}`);
/** Reading back underneath: one SELECT, in a read-only session. Anything else is refused here (P-1100). */
const read = (q: string): string => {
  if (!/^\s*(select|with)\b/i.test(q) || /;\s*\S/.test(q)) throw new Error(`read: only one SELECT is allowed here: ${q.slice(0, 80)}`);
  return execFileSync("/opt/homebrew/opt/postgresql@18/bin/psql", [`postgresql://xr_studio@127.0.0.1:54329/${DB}`, "-Atc", q], { encoding: "utf8", env: { ...process.env, PGOPTIONS: "-c default_transaction_read_only=on" }, stdio: ["ignore", "pipe", "pipe"] }).trim();
};
const one = (q: string) => read(q).split("\n")[0]?.trim() ?? "";
type Mail = { subject: string; body: string };
/** The demo inbox, read (GET): the stand-in for the person's mailbox. */
const inbox = async (address: string): Promise<Mail[]> => ((await (await fetch(`${BASE}/api/demo/platform-inbox?address=${encodeURIComponent(address)}`)).json().catch(() => ({}))) as { messages?: Mail[] }).messages ?? [];
const until = async <T>(fn: () => Promise<T | null | undefined | false> | T | null | undefined | false, ms = 30_000): Promise<T | null> => {
  const end = Date.now() + ms; for (;;) { const v = await fn(); if (v) return v; if (Date.now() > end) return null; await new Promise((r) => setTimeout(r, 300)); }
};

const browser: Browser = await chromium.launch(launchLib.chromiumOptions({ headless: !HEADED, slowMo: HEADED ? 200 : 0 }));
const errors: string[] = [];
const contexts: BrowserContext[] = [];
/** A fresh browser for one person. `actor`: a demo identity of the Studio (the app's own "Acting as" choice). */
const fresh = async (actor?: string, opts: { downloads?: boolean } = {}): Promise<Page> => {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "light", reducedMotion: "reduce", acceptDownloads: !!opts.downloads });
  contexts.push(ctx);
  await ctx.route(/stripe\.com|fake-rail\.example|signing\.fake\.invalid/, (r) => r.abort());   // no processor or vendor call, ever
  if (actor) await ctx.addInitScript((a) => { try { if (!localStorage.getItem("xr-actor")) localStorage.setItem("xr-actor", a); } catch { /* none */ } }, actor);
  const p = await ctx.newPage(); p.on("pageerror", (e) => errors.push(`${p.url()}: ${String(e).slice(0, 200)}`)); return p;
};
const shot = (p: Page, name: string) => p.screenshot({ path: join(SHOTS, `${name}.png`), fullPage: true }).catch(() => undefined);
const settle = async (p: Page) => {
  await p.waitForLoadState("networkidle", { timeout: 60_000 }).catch(() => undefined);
  await p.waitForFunction(() => !document.querySelector('[aria-busy="true"]') && !document.querySelector(".animate-spin"), null, { timeout: 60_000 }).catch(() => undefined);
};
const words = async (p: Page, sel = "body") => (await p.locator(sel).first().innerText().catch(() => "")).replace(/\s+/g, " ");

/** The staff sign-in card's local stand-in (firm key and work email; a demo identity's door on a local copy). */
async function signInStaff(p: Page, firmKey: string, email: string) {
  await p.goto(`${BASE}/account`);
  const card = p.locator("[data-stand-in-sign-in]"); await card.waitFor({ timeout: 30_000 });
  await card.getByLabel("Firm key").fill(firmKey); await card.getByLabel("Work email").fill(email);
  await card.getByRole("button", { name: "Sign in", exact: true }).click();
  await p.locator("[data-staff-name]").first().waitFor({ timeout: 30_000 });
}
/** RFC 4180 rows (the export's own writer, api/src/platform/audit/csv.ts): quoted cells, doubled quotes, CRLF. */
const csvRows = (text: string): string[][] => {
  const rows: string[][] = []; let row: string[] = [], cell = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    if (q) { if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (ch === '"') q = false; else cell += ch; }
    else if (ch === '"') q = true; else if (ch === ",") { row.push(cell); cell = ""; } else if (ch === "\n") { row.push(cell.replace(/\r$/, "")); rows.push(row); row = []; cell = ""; } else cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows;
};
/** Trust › Verify now, once the page lets the person press it (its own one-minute wait), and its answer (j_97's way). */
async function verifyNow(p: Page, want: string): Promise<string> {
  await p.locator("[data-trust-verify]").waitFor({ timeout: 30_000 }); await settle(p);
  const enabled = () => p.waitForFunction(() => !(document.querySelector("[data-trust-verify]") as HTMLButtonElement | null)?.disabled, undefined, { timeout: 120_000 });
  const res = p.locator(`[data-trust-verify-result="${want}"]`);
  await enabled(); await p.locator("[data-trust-verify]").click();
  if (!(await res.waitFor({ timeout: 15_000 }).then(() => true, () => false))) { note("Verify now: the answer was hidden by a live read; pressed once more (as j_97)"); await enabled(); await p.locator("[data-trust-verify]").click(); await res.waitFor({ timeout: 30_000 }); }
  return res.innerText();
}
const SIGN_LINK = /https?:\/\/[^\s)>"]+\/sign\/[^\s)>"]+/;
const ENDED = /(already (been )?used|has been used|no longer works|no longer valid|has been signed|was signed|already signed|is signed|signed it|expired|ended)/i;
const AUTHOR = "user-A", REVIEWER = "user-C", APPROVER = "user-B", OFFICER = "user-O";
const VV = () => one("select id from combination where combination_key = 'vv.single'");
const releases = (vv: string) => Number(one(`select coalesce(max(version), 0) from config_release where combination_id = '${vv}'`) || 0);
const pinOf = (c: string) => one(`select r.version || '|' || p.revision from pack_work_pin p join config_release r on r.id = p.config_release_id where p.case_id = '${c}' order by p.revision desc limit 1`);

try {
  // ------------------------------------------------------------------------------------------- start: the demo's own load, on screen
  const casesLink = (p: Page) => shell.staffMenuLink(p, "/cases").filter({ visible: true });
  const author = await fresh(AUTHOR);
  await author.goto(`${BASE}/content`); await settle(author);
  if (!one("select count(*) from runtime_case").match(/^[1-9]/)) {
    await author.getByRole("button", { name: "Demo" }).click();
    await author.getByRole("menuitem", { name: /^Load the configured checkpoint…/ }).click();
    const dlg = author.getByRole("dialog", { name: "Load the configured checkpoint?" });
    await dlg.getByRole("button", { name: "Load the configured checkpoint" }).click();
    await dlg.waitFor({ state: "detached", timeout: 600_000 });
  }
  const vv = VV();
  const fam = one("select id from runtime_case where status = 'OPEN' order by created_at limit 1");
  ok("start: Demo › Load the configured checkpoint (pressed on screen) leaves the Sample family case open on Visitor visa Release 1", !!vv && !!fam && releases(vv) >= 2 && (!PARTS.has("A") || pinOf(fam).startsWith("1|")), { vv, fam, releases: vv ? releases(vv) : 0, pin: fam ? pinOf(fam) : "" });
  const OWNER = one("select email from platform_staff where actor_id = 'user-R'");   // the Sample firm's Owner (demo identity)

  // ======================================================================================================== PART A
  if (PARTS.has("A") && fam) try {
    const before = releases(vv), pin0 = pinOf(fam);
    // A1 the author changes a document rule on Documents (Remove from checklist on a conditional line)
    await author.goto(`${BASE}/c/${vv}/documents`); await settle(author);
    const line = author.locator('[data-doc-line="custody_documents:each_applicant"]');
    await line.getByRole("button", { name: "Actions for Custody documents" }).click();
    await author.getByRole("menuitem", { name: "Remove from checklist" }).click();
    await line.waitFor({ state: "detached", timeout: 30_000 });
    ok("A1: the Configuration author removes \"Custody documents\" from Visitor visa's checklist on Documents (the line leaves the list)", (await author.locator('[data-doc-line="custody_documents:each_applicant"]').count()) === 0);
    // A2 Submit for review on Review and release
    await author.getByRole("tab", { name: /Review and release/ }).or(author.locator("[data-tab]").filter({ hasText: "Review and release" })).first().click();
    await author.waitForURL(/\/review$/, { timeout: 30_000 }); await settle(author);
    const changeRow = author.getByRole("row").filter({ hasText: "Document requirement" }).filter({ hasText: "Custody documents" });
    await changeRow.waitFor({ timeout: 30_000 });
    await author.getByRole("textbox", { name: /^Note/ }).fill(`GJ9 walk ${run}: custody documents no longer asked (Sample)`);
    await author.getByRole("button", { name: "Submit for review" }).click();
    await author.getByText("Submitted for review").first().waitFor({ timeout: 30_000 });
    const sub = one(`select status || '|' || submitted_by || '|' || (change_summary::text like '%custody_documents%')::text from review_submission where combination_id = '${vv}' order by submitted_at desc limit 1`);
    ok("A2: Submit for review records one submission by the author, listing the removed document requirement", sub === "SUBMITTED|user-A|true", sub);
    await shot(author, "A2-submitted");
    // A3 the Content reviewer signs the expert's changes
    const reviewer = await fresh(REVIEWER);
    await reviewer.goto(`${BASE}/c/${vv}/review`); await settle(reviewer);
    await reviewer.getByRole("button", { name: "Select all I can sign" }).click();
    await reviewer.getByRole("button", { name: /^Sign/ }).click();
    await reviewer.getByText("Recorded").first().waitFor({ timeout: 30_000 }); await settle(reviewer);
    const unsigned = await until(async () => (await reviewer.getByRole("checkbox", { name: /^Select / }).count()) === 0 ? "none" : null, 30_000);
    const subId = one(`select id from review_submission where combination_id = '${vv}' order by submitted_at desc limit 1`);
    const signedBy = one(`select count(*) || '|' || count(*) filter (where actor_id = '${REVIEWER}' and action = 'signed') from review_signoff where submission_id = '${subId}'`);
    const listed = await reviewer.getByText(/^signed by /).count();
    ok("A3: the Content reviewer (the immigration expert's duty) presses Select all I can sign, then Sign: every listed change reads \"signed by\" them and none is left to select",
      unsigned === "none" && listed > 0 && signedBy === `${listed}|${listed}`, { unsigned, listed, signedBy });
    // A4 the Approver presses Approve and release
    const approver = await fresh(APPROVER);
    await approver.goto(`${BASE}/c/${vv}/review`); await settle(approver);
    await approver.getByRole("button", { name: "Approve and release" }).click();
    const released = await approver.getByText(/^Released version \d+/).first().innerText({ timeout: 60_000 }).catch(() => "");
    const after = releases(vv);
    ok("A4: the Approver presses Approve and release on Review and release; one new version of Visitor visa is released", after === before + 1 && /Released version \d+/.test(released), { before, after, released });
    await shot(approver, "A4-released");
    // A5 the open case stays on its release: the Case officer opens it from Cases
    const officer = await fresh(OFFICER);
    const ref = one(`select coalesce(reference, case_number) from runtime_case where id = '${fam}'`);
    await officer.goto(`${BASE}/cases`); await settle(officer);
    await officer.getByRole("link", { name: new RegExp(ref.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")) }).first().click();
    await officer.waitForURL(new RegExp(`/cases/${fam}`), { timeout: 30_000 });
    const notice = officer.locator("[data-release-notice]"); await notice.waitFor({ timeout: 60_000 });
    const nt = await notice.innerText();
    ok("A5: the open case stays on its release: the notice under its header says the newer release is out and the case stays on Release 1 until it is moved", /This case stays on Release 1 until you move it/.test(nt) && pinOf(fam) === pin0, { nt, pin: pinOf(fam), pin0 });
    await shot(officer, "A5-notice");
    // A6 Move this case
    await officer.locator("[data-release-open]").click();
    await officer.locator("[data-release-panel]").waitFor({ timeout: 60_000 }); await settle(officer);
    const move = officer.getByRole("button", { name: /^Move this case to Release \d+$/ });
    const moveWords = (await move.innerText()).trim();
    await move.click();
    await officer.locator("[data-release-moved]").waitFor({ timeout: 60_000 });
    const toast = await officer.getByText(/^Moved to Release \d+\./).first().innerText({ timeout: 10_000 }).catch(() => "");
    const target = Number(/Release (\d+)$/.exec(moveWords)?.[1] ?? 0);
    const pin1 = pinOf(fam);
    ok("A6: \"What changes for this case\" › \"Move this case to Release n\" moves it: the toast says so and the case's pin is a new revision on the newest version",
      /^Moved to Release \d+\./.test(toast) && pin1.split("|")[0] === String(after) && Number(pin1.split("|")[1]) === Number(pin0.split("|")[1]) + 1, { toast, moveWords, target, pin0, pin1 });
    await officer.reload(); await settle(officer);
    ok("A6: after a reload the notice is gone (the case is on the newest release)", (await officer.locator("[data-release-notice]").count()) === 0);
    await shot(officer, "A6-moved");
  } catch (e) { ok("part A ran to its end", false, String(e).slice(0, 400)); }

  // ======================================================================================================== PART B
  if (PARTS.has("B")) try {
    // B0 the Owner sends a retainer to sign, by screens (Pipeline › the prospect › conflict check › Prepare › fee › Send)
    const [pid, pname, pmail] = one("select pr.id || '|' || p.given_names || ' ' || p.family_name || '|' || p.email from fo_prospect pr join fo_stage s on s.id = pr.stage_id join fo_person p on p.id = pr.primary_contact_person_id where s.key = 'ENGAGED' and not exists (select 1 from fo_retainer r where r.prospect_id = pr.id) order by pr.created_at limit 1").split("|");
    const owner = await fresh();
    await signInStaff(owner, "sample-firm", OWNER);
    await owner.goto(`${BASE}/front-office/pipeline`); await settle(owner);
    await owner.getByRole("link", { name: new RegExp(pname) }).or(owner.getByRole("button", { name: new RegExp(pname) })).first().click();
    await owner.waitForURL(new RegExp(`/front-office/prospects/${pid}`), { timeout: 30_000 }); await settle(owner);
    await owner.locator("[data-conflict-panel]").getByRole("button", { name: "Run a check" }).click({ timeout: 30_000 });
    const check = owner.getByRole("dialog", { name: "Run a conflict check" }); await check.locator("[data-searched]").waitFor({ timeout: 30_000 });
    await check.getByLabel("No conflict").check(); await check.getByRole("button", { name: "Save check" }).click(); await check.waitFor({ state: "detached", timeout: 30_000 });
    await owner.locator("[data-retainer-card]").getByRole("button", { name: "Prepare retainer" }).click({ timeout: 30_000 });
    const prep = owner.getByRole("dialog", { name: "Prepare retainer" });
    const tmpl = prep.getByLabel("Template");
    await tmpl.locator("option", { hasText: /^Standard retainer \(version \d+\)$/ }).first().waitFor({ state: "attached", timeout: 30_000 });
    await tmpl.selectOption({ label: (await tmpl.locator("option", { hasText: /^Standard retainer \(version \d+\)$/ }).first().innerText()).trim() });
    await prep.getByRole("button", { name: "Prepare retainer" }).click();
    await owner.waitForURL(/\/front-office\/retainers\//, { timeout: 30_000 }); await owner.locator("[data-retainer-status]").waitFor({ timeout: 30_000 });
    await owner.getByLabel("Fee 1: amount").fill("1500");
    await owner.getByRole("button", { name: /^Save as version \d+$/ }).click();
    await owner.locator("[data-version]", { hasText: "Version 2" }).waitFor({ timeout: 30_000 });
    await owner.locator("[data-check-and-send]").click();
    const send = owner.getByRole("dialog", { name: /^Send to .* to sign$/ }); await send.waitFor({ timeout: 30_000 });
    await send.getByRole("button", { name: /^Send to / }).click();
    await owner.locator("[data-retainer-status]").filter({ hasText: "Sent" }).waitFor({ timeout: 30_000 });
    const retId = new URL(owner.url()).pathname.split("/").pop() ?? "";
    const reqOf = () => one(`select r.status || '|' || coalesce(s.signed_at::text, '') from fo_signature_request r join fo_signer s on s.request_id = r.id and s.role = 'CLIENT' where r.document_id = '${retId}' order by r.sent_at desc limit 1`);
    ok("B0: the Owner prepares a retainer from the prospect's card (conflict check cleared, fee as version 2) and sends it; one signing request waits for the client", /^SENT\|$/.test(reqOf()), reqOf());
    await shot(owner, "B0-sent");
    // B1 the emailed link
    const link = (await until(async () => SIGN_LINK.exec((await inbox(pmail)).map((m) => m.body).join("\n"))?.[0], 30_000))?.replace(/^https?:\/\/[^/]+/, BASE) ?? "";
    ok("B1: the client's email (the demo inbox) holds the link to sign", !!link);
    const cctx = await browser.newContext({ viewport: { width: 1024, height: 900 }, reducedMotion: "reduce" }); contexts.push(cctx);
    await cctx.route(/stripe\.com|fake-rail\.example|signing\.fake\.invalid/, (r) => r.abort());
    let tab = await cctx.newPage(); tab.on("pageerror", (e) => errors.push(`sign: ${String(e).slice(0, 200)}`));
    await tab.goto(link); await settle(tab);
    // B2 the code from the local inbox
    const codes0 = (await inbox(pmail)).filter((m) => /code/i.test(m.subject)).length;
    await tab.getByRole("button", { name: "Send me a code" }).click();
    const code = await until(async () => { const m = (await inbox(pmail)).filter((x) => /code/i.test(x.subject)); return m.length > codes0 ? /\b(\d{6})\b/.exec(m[0]!.body)?.[1] : null; }, 30_000) ?? "";
    await tab.getByLabel("Code from the email").fill(code);
    await tab.getByRole("button", { name: "Confirm code" }).click();
    await tab.getByRole("button", { name: "Continue to sign" }).waitFor({ timeout: 30_000 });
    ok("B2: the client presses Send me a code, types the 6-digit code from the email, Confirm code: the consent step shows", !!code);
    // B3 consent, then the tab is closed
    await tab.getByRole("checkbox", { name: /sign this agreement electronically/ }).check();
    await tab.getByRole("button", { name: "Continue to sign" }).click();
    await tab.locator("[data-signing-frame]").waitFor({ timeout: 30_000 });
    ok("B3: the client agrees to sign electronically; the signing page opens in the frame; nothing is signed yet", reqOf().endsWith("|"), reqOf());
    await shot(tab, "B3-frame");
    await tab.close();
    // B4 opened again from the email: the signing resumes and finishes
    tab = await cctx.newPage(); tab.on("pageerror", (e) => errors.push(`sign: ${String(e).slice(0, 200)}`));
    await tab.goto(link); await settle(tab);
    const resumedAt = await until(async () => (await tab.locator("[data-signing-frame]").count()) ? "frame"
      : (await tab.getByRole("button", { name: "Continue to sign" }).count()) ? "consent"
      : (await tab.getByRole("button", { name: "Send me a code" }).count()) ? "code" : null, 30_000);
    note(`B4: the reopened link resumed at the ${resumedAt} step`);
    if (resumedAt === "code") {
      const before = (await inbox(pmail)).filter((m) => /code/i.test(m.subject)).length;
      await tab.getByRole("button", { name: "Send me a code" }).click();
      const c2 = await until(async () => { const m = (await inbox(pmail)).filter((x) => /code/i.test(x.subject)); return m.length > before ? /\b(\d{6})\b/.exec(m[0]!.body)?.[1] : null; }, 30_000) ?? "";
      await tab.getByLabel("Code from the email").fill(c2); await tab.getByRole("button", { name: "Confirm code" }).click();
      await tab.getByRole("button", { name: "Continue to sign" }).waitFor({ timeout: 30_000 });
    }
    if (resumedAt !== "frame") {
      if (await tab.getByRole("checkbox", { name: /sign this agreement electronically/ }).count()) await tab.getByRole("checkbox", { name: /sign this agreement electronically/ }).check();
      await tab.getByRole("button", { name: "Continue to sign" }).click();
      await tab.locator("[data-signing-frame]").waitFor({ timeout: 30_000 });
    }
    await tab.frameLocator("[data-signing-frame]").getByRole("button", { name: "Sign", exact: true }).click({ timeout: 30_000 });
    const endedHead = tab.locator("h1[data-sign-state]");
    const st = await until(async () => { const s = await endedHead.getAttribute("data-sign-state").catch(() => null); return s && s !== "waiting" ? s : null; }, 60_000);
    const signedRow = await until(() => (reqOf().split("|")[1] ?? "") !== "" ? reqOf() : null, 30_000);
    ok("B4: closed after consent and opened again from the email, the signing resumes and the client signs in the frame; the page says it is signed and the client signer is recorded signed",
      !!resumedAt && !!signedRow && !!st && ENDED.test(await words(tab, "main")), { resumedAt, st, signedRow, page: (await words(tab, "main")).slice(0, 200) });
    await shot(tab, "B4-signed");
    // B5 the used link gives its ended state
    const fresh2 = await browser.newContext({ viewport: { width: 1024, height: 900 } }); contexts.push(fresh2);
    for (const [who, pg] of [["the same browser", tab], ["a forwarded copy in a fresh browser", await fresh2.newPage()]] as const) {
      await pg.goto(link); await settle(pg);
      const w = await words(pg, "main");
      ok(`B5: the used link, opened again in ${who}, gives its ended state in words, with no Send me a code, no consent and no signing frame`,
        ENDED.test(w) && (await pg.getByRole("button", { name: /^(Send me a code|Continue to sign)$/ }).count()) === 0 && (await pg.locator("[data-signing-frame]").count()) === 0, w.slice(0, 200));
    }
    await shot(tab, "B5-used-link");
  } catch (e) { ok("part B ran to its end", false, String(e).slice(0, 400)); }

  // ======================================================================================================== PART C
  // Payment (Pay twice, Back and pay again, one payment recorded) needs the firm's card account, and a local copy cannot
  // connect one: onboarding answers 503 by design on a copy (api/src/client-money/card/account.ts, onboardNotReady: the
  // fake rail's hosted onboarding is unreachable), and no demo load makes an account. Making one by SQL is what P-1100
  // forbids, so the part is shown refused on screen and listed "needs staging"; nothing is faked.
  if (PARTS.has("C")) try {
    const firmId = one("select id from platform_firm where key = 'sample-firm'");
    const owner = await fresh();
    await signInStaff(owner, "sample-firm", OWNER);
    await owner.goto(`${BASE}/money/settings/getting-paid`); await settle(owner);
    const card = owner.locator("[data-card-payments]"); await card.waitFor({ timeout: 30_000 });
    if (await owner.locator("[data-set-up-payments]").count()) { await owner.getByRole("button", { name: "Set up payments" }).first().click(); await owner.getByText("Payment settings saved.").first().waitFor({ timeout: 30_000 }); }
    await card.getByRole("button", { name: "Connect with Stripe" }).click();
    await owner.getByText("Card payments are not set up on this server yet. Nothing was changed.").first().waitFor({ timeout: 30_000 });
    const accounts = one(`select count(*) from money_payment_account where firm_id = '${firmId}'`);
    ok("C0: on this local copy the Owner's Money › Getting paid › Connect with Stripe is refused in words (\"Card payments are not set up on this server yet. Nothing was changed.\") and no card account exists", accounts === "0", { accounts });
    await shot(owner, "C0-card-refused");
    note("C NEEDS STAGING: the client pressing Pay twice, and Back then Pay again, with one payment recorded, needs a connected card account (Stripe Connect onboarding, test card) — staging only. Not claimed here.");
  } catch (e) { ok("part C ran to its end", false, String(e).slice(0, 400)); }

  // ======================================================================================================== PART D
  // The person removed is the Sample firm's Case Officer (a demo identity, signed in on the sign-in card in a second
  // browser): the firm's plan has no free seat for a new invitee (4 of 4), and changing the plan is not this journey.
  if (PARTS.has("D") && fam) try {
    const [offId, offMail] = one("select id || '|' || email from platform_staff where actor_id = 'user-O'").split("|");
    const ownerName = one(`select display_name from platform_staff where email = '${OWNER}'`);
    const caseNo = one(`select case_number from runtime_case where id = '${fam}'`);
    const leaver = await fresh();
    const calls: { path: string; status: number; session: boolean }[] = [];
    leaver.on("response", (r) => { const u = new URL(r.url()); if (u.pathname.startsWith("/api/")) { const h = r.request().headers(); calls.push({ path: `${r.request().method()} ${u.pathname}`, status: r.status(), session: !!h["x-staff-session"] || /^Bearer /.test(h["authorization"] ?? "") }); } });
    await signInStaff(leaver, "sample-firm", offMail!);
    await casesLink(leaver).click();
    await leaver.getByRole("link", { name: caseNo }).first().click();
    await leaver.waitForURL(new RegExp(`/cases/${fam}`), { timeout: 30_000 }); await settle(leaver);
    const readWithSession = calls.some((c) => c.session && c.status === 200 && c.path === `GET /api/runtime/cases/${fam}`);
    ok("D1: the Case Officer signs in on the sign-in card in a second browser and opens the case from Cases; the case is read with their own session", readWithSession && (await leaver.locator("[data-staff-name]").count()) > 0, calls.filter((c) => c.path.includes(fam)).slice(0, 4));
    // D2 the Owner deactivates them on Team › person (their open case slot handed to the Owner)
    const owner = await fresh();
    await signInStaff(owner, "sample-firm", OWNER);
    await owner.goto(`${BASE}/platform/team`); await owner.locator("[data-seat-line]").waitFor({ timeout: 30_000 });
    await owner.locator(`[data-team-row="${offMail}"] button`).first().click(); await owner.locator("[data-person-access]").waitFor({ timeout: 30_000 });
    await owner.locator("[data-deactivate]").click();
    const dlg = owner.getByRole("dialog", { name: /^Deactivate .*\?$/ });
    await dlg.locator("[data-handover-count], [data-act-confirm]:not([disabled])").first().waitFor({ timeout: 30_000 });
    await dlg.locator("[data-act-reason]").fill("GJ9 walk: leaving the firm (Sample)");
    if (await dlg.locator("[data-handover-confirm]").count()) { await dlg.locator("[data-handover-to]").selectOption({ label: ownerName }); await dlg.locator("[data-handover-confirm]").click(); }
    else await dlg.locator("[data-act-confirm]").click();
    await dlg.waitFor({ state: "detached", timeout: 30_000 });
    const toast = await words(owner, "[data-toaster]");
    const status = one(`select status from platform_staff where id = '${offId}'`);
    const officerNow = one(`select string_agg(user_id, ',') from case_team_member where case_id = '${fam}' and ended_at is null and role = 'OFFICER'`);
    ok("D2: the Owner deactivates the Case Officer on Team › their panel with a reason, handing their open case slot to the Owner; the toast says so and they are DEACTIVATED",
      status === "DEACTIVATED" && / is deactivated\./.test(toast) && !officerNow.split(",").includes("user-O"), { status, toast: toast.slice(0, 160), officerNow });
    await shot(owner, "D2-deactivated");
    // D3 their next click: the case's Documents tab
    calls.length = 0;
    const caseNav = leaver.getByRole("navigation").filter({ has: leaver.getByText("Submission and fees", { exact: true }) });
    await caseNav.getByRole("link", { name: "Documents", exact: true }).or(caseNav.getByRole("tab", { name: "Documents", exact: true })).click(); await settle(leaver); await leaver.waitForTimeout(1500);
    const d3 = [...calls];
    ok("D3: their next click (the case's Documents tab) is refused: every request that carries their session answers 401, none 200",
      d3.some((c) => c.session && c.status === 401) && !d3.some((c) => c.session && c.status === 200), d3.slice(0, 6));
    // D4 the case is never read with their session again: the Cases link, then a reload
    calls.length = 0;
    await casesLink(leaver).click(); await settle(leaver);
    await leaver.reload(); await settle(leaver); await leaver.waitForTimeout(1500);
    const d4 = [...calls];
    ok("D4: after that, the Cases link and a reload send no request with their session, so the case is never read as them again; their name has left the page",
      d4.length > 0 && !d4.some((c) => c.session) && (await leaver.locator("[data-staff-name]").count()) === 0, { withSession: d4.filter((c) => c.session).slice(0, 4), staffName: await leaver.locator("[data-staff-name]").count() });
    const fallback = d4.some((c) => !c.session && c.status === 200 && c.path.startsWith("GET /api/runtime/cases"));
    await shot(leaver, "D4-after-reload");
    note(`D NEEDS STAGING: on this local copy the browser then falls back to the Studio's simulated demo person (Known gap Q2, kept Local only by IJ-3; off local a request with no staff session is 403 SIMULATED_PERSON_REFUSED), so the case ${fallback ? "IS still shown, as that simulated person" : "is not shown"}. "The case cannot be read again" on screen, and the refused sign-in on a real pool (Cognito), are staging proofs. No refusal words were shown on the next click: question for the tech lead.`);
  } catch (e) { ok("part D ran to its end", false, String(e).slice(0, 400)); }

  // ======================================================================================================== PART E
  // A firm of its own, made through the sign-up screen: Verify now answers "Sample chain" for the Sample firms
  // (api/src/platform/trust/service.ts SAMPLE_CHAIN_FIRMS), so their lines cannot be verified.
  if (PARTS.has("E")) try {
    const t0 = one("select now()::text");
    const se = `owner.gj9.${run}@example.com`;
    const p = await fresh(undefined, { downloads: true });
    await p.goto(`${BASE}/sign-up`); await p.locator("[data-signup-agree]").waitFor({ timeout: 30_000 });
    await p.getByLabel("Work email").fill(se); await p.getByLabel("Password").fill("Correct-horse-9!"); await p.getByLabel("Firm name").fill(`Sample GJ9 Firm ${run}`);
    await p.waitForTimeout(3500);   // the sign-up door's minimum fill time (a person takes longer)
    await p.locator("[data-signup-agree]").check(); await p.locator("[data-signup-submit]").click();
    await p.locator("[data-signup-check]").waitFor({ timeout: 30_000 });
    const vlink = await until(async () => (await inbox(se)).map((m) => m.body).join("\n").match(/\/sign-up\/verify#token=[A-Za-z0-9_-]{43}&code=\d{6}/)?.[0], 30_000);
    await p.goto(`${BASE}${vlink ?? "/sign-up"}`); await p.locator("[data-signup-confirm]").click();
    await p.locator("[data-signup-firm-key]").waitFor({ timeout: 30_000 });
    const key = (await p.locator("[data-signup-firm-key]").innerText()).trim();
    await p.locator("[data-signup-sign-in]").click();
    const card = p.locator("[data-stand-in-sign-in]"); await card.waitFor({ timeout: 30_000 });
    await card.getByLabel("Firm key").fill(key); await card.getByLabel("Work email").fill(se); await card.getByRole("button", { name: "Sign in", exact: true }).click();
    await p.locator("[data-staff-name]").first().waitFor({ timeout: 30_000 });
    const firmId = one(`select id from platform_firm where key = '${key.replace(/'/g, "")}'`);
    ok("E1: a firm is made through the sign-up screen (email, password, firm name, terms; the verification link from the inbox; Confirm my email) and its Owner signs in", !!firmId && !!vlink, { key, vlink: !!vlink });
    // E2 the Owner works: invites a person on Team
    await p.goto(`${BASE}/platform/team`); await p.locator("[data-seat-line]").waitFor({ timeout: 30_000 });
    await p.locator("[data-invite-open]").click();
    await p.getByLabel("Email, person 1").fill(`officer.gj9.${run}@example.com`);
    const row1 = p.locator('[data-invite-row="1"]');
    if (!(await row1.locator('[data-role="CASE_OFFICER"]').isChecked())) await row1.locator('[data-role="CASE_OFFICER"]').check();
    await p.locator("[data-send-invites]").click();
    const invited = await until(() => one(`select count(*) from platform_invitation where firm_id = '${firmId}'`) === "1", 30_000);
    ok("E2: the Owner invites a Case Officer on Team › Invite people; the invitation is recorded", !!invited);
    // E3 Verify now on the lines this walk made
    const chain = () => Number(one(`select count(*) from audit_event where chain_key = '${firmId}'`));
    const older = Number(one(`select count(*) from audit_event where chain_key = '${firmId}' and at < '${t0}'::timestamptz`));
    await p.goto(`${BASE}/account`); await openFromHub(p, "/platform/trust");
    await p.locator("[data-trust-page]").waitFor({ timeout: 30_000 });
    const n = chain();
    const w3 = await verifyNow(p, "no-break");
    ok(`E3: Settings › Trust › Verify now on the firm's chain says "No break found in ${n} lines read"; every one of those lines was made by this walk`, n > 2 && older === 0 && w3.includes(`No break found in ${n.toLocaleString("en-CA")} lines read`), { n, older, w3 });
    await shot(p, "E3-verify-no-break");
    // E4 Activity log › Export CSV: downloads, and matches the lines
    await p.locator('[data-trust-link="activity-log"]').click(); await p.waitForURL(/\/platform\/activity-log/, { timeout: 30_000 }); await settle(p);
    await p.locator("[data-audit-export]").click();
    const dl = p.waitForEvent("download", { timeout: 60_000 });
    await p.locator("[data-audit-export-confirm]").click();
    const file = await dl, text = readFileSync((await file.path())!, "utf8").replace(/^\uFEFF/, "");
    const rows = csvRows(text).filter((r) => r.length > 1), head = rows[0] ?? [], body = rows.slice(1);
    const ki = head.indexOf("Entity key"), ai = head.indexOf("Action"), wi = head.indexOf("When (UTC)");
    const db = read(`select entity_key || '|' || to_char(at at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS') from audit_event where firm_id = '${firmId}' and action <> 'audit.exported' order by at desc, id`).split("\n").filter(Boolean);
    const got = body.map((r) => `${r[ki]}|${(r[wi] ?? "").slice(0, 19)}`);
    const exportLine = one(`select count(*) from audit_event where firm_id = '${firmId}' and action = 'audit.exported'`);
    ok("E4: Activity log › Export CSV downloads a CSV whose header is the log's columns and whose rows are exactly the firm's lines (each entity and time), and the export itself is a new line",
      /^activity-log-.*\.csv$/.test(file.suggestedFilename()) && ki >= 0 && ai >= 0 && body.length === db.length && [...got].sort().join(",") === [...db].sort().join(",") && exportLine === "1",
      { name: file.suggestedFilename(), csv: body.length, db: db.length, exportLine, missing: db.filter((x) => !got.includes(x)).slice(0, 3) });
    // E5 THE ATTACKER forges one line; Verify now finds it
    const forged = forgeAuditLine(DB, firmId, PORT);
    note(`E5: THE ATTACKER (tests/lib/audit-attacker.ts) changed line ${forged.seq} of the firm's chain underneath, triggers bypassed`);
    await p.goto(`${BASE}/platform/trust`); await p.locator("[data-trust-page]").waitFor({ timeout: 30_000 });
    const w5 = await verifyNow(p, "mismatch");
    const shown = await words(p, "main");
    ok(`E5: after the attacker's change, Verify now (after the page's own one-minute wait) says Needs attention, "A line no longer matches, from line ${forged.seq}", and shows nothing of the line`,
      w5.includes("Needs attention") && w5.includes(`A line no longer matches, from line ${forged.seq}`) && !shown.includes("GJ9 attacker: forged line"), w5);
    await shot(p, "E5-verify-mismatch");
  } catch (e) { ok("part E ran to its end", false, String(e).slice(0, 400)); }
} catch (e) {
  ok("the walk ran to its end", false, String(e).slice(0, 600));
} finally {
  for (const c of contexts) await c.close().catch(() => undefined);
  await browser.close();
}
ok("no page error during the walk", errors.length === 0, errors.slice(0, 5));
console.log(`\n${pass}/${pass + fail} passed`);
process.exit(fail ? 1 : 0);
