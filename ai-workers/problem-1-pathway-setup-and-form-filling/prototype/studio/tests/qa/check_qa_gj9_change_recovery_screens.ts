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
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium, type Browser, type BrowserContext, type Page } from "playwright";
import launchLib from "../../acceptance/lib/launch-options.cjs";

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

void [note, inbox, until, words];   // used by the parts still to come
const AUTHOR = "user-A", REVIEWER = "user-C", APPROVER = "user-B", OFFICER = "user-O";
const VV = () => one("select id from combination where combination_key = 'vv.single'");
const releases = (vv: string) => Number(one(`select coalesce(max(version), 0) from config_release where combination_id = '${vv}'`) || 0);
const pinOf = (c: string) => one(`select r.version || '|' || p.revision from pack_work_pin p join config_release r on r.id = p.config_release_id where p.case_id = '${c}' order by p.revision desc limit 1`);

try {
  // ------------------------------------------------------------------------------------------- start: the demo's own load, on screen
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
  const fam = one(`select p.case_id from pack_work_pin p join config_release r on r.id = p.config_release_id where r.combination_id = '${vv}' and r.version = 1 and p.revision = (select max(z.revision) from pack_work_pin z where z.case_id = p.case_id) limit 1`);
  ok("start: Demo › Load the configured checkpoint (pressed on screen) leaves the Sample family case open on Visitor visa Release 1", !!vv && !!fam && releases(vv) >= 2, { vv, fam, releases: vv ? releases(vv) : 0 });

  // ======================================================================================================== PART A
  if (PARTS.has("A") && fam) {
    const before = releases(vv), pin0 = pinOf(fam);
    // A1 the author changes a document rule on Documents (Remove from checklist on a conditional line)
    await author.goto(`${BASE}/c/${vv}/documents`); await settle(author);
    const line = author.locator("[data-doc-line]").filter({ hasText: "Custody documents" }).first();
    await line.getByRole("button", { name: "Actions for Custody documents" }).click();
    await author.getByRole("menuitem", { name: "Remove from checklist" }).click();
    await line.waitFor({ state: "detached", timeout: 30_000 });
    ok("A1: the Configuration author removes \"Custody documents\" from Visitor visa's checklist on Documents (the line leaves the list)", (await author.locator("[data-doc-line]").filter({ hasText: "Custody documents" }).count()) === 0);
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
  }
} catch (e) {
  ok("the walk ran to its end", false, String(e).slice(0, 600));
} finally {
  for (const c of contexts) await c.close().catch(() => undefined);
  await browser.close();
}
ok("no page error during the walk", errors.length === 0, errors.slice(0, 5));
console.log(`\n${pass}/${pass + fail} passed`);
process.exit(fail ? 1 : 0);
