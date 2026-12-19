// SE-2 round 2 (reviewer Important 1 on #6896, c30fc2a9): the person picker signs "Front office" (user-F) in as staff through
// PF-4's local stand-in, and that staff session must end when the picker moves on to a person without staff pages:
// otherwise every /api/runtime call keeps carrying it (x-staff-session) and the case door runs as user-F (Admin) whatever
// person the picker shows. Driven through the two real pick paths, at 1440 px:
//   P1 Sign in page › More people › Front office → the staff Home, signed in (a staff session in the tab) (pass);
//   P2 then the header's person picker › Client A → no staff session is left, and Client A's case list request (x-actor
//      user-P) is answered as Client A, never with the firm's cases (fail side of the stale session);
//   P3 the same through the Sign in page (Front office, then Client A from the cards) (fail side, second path);
//   P4 a staff session the person made on purpose (the staff sign-in card) is kept when the picker changes person (pass;
//      since QA-1302 the person changes on the Sign in page's cards: a signed-in /cases has no simulated picker);
// Round 3 (reviewer I1 and Nit 2 on #6896, d48d729d): every other change of person, not only the two pick paths:
//   P5 a hand-off button ("Hand to Client A") on a case the front office opened: no runtime call after it carries the
//      staff session for Client A (fail side);
//   P6 two tabs share the person: tab 1 Front office, tab 2 picks Client A, tab 1 reloads Cases: it sends no staff session;
//   P7 the race: Front office, then at once Client A in the header picker: no staff session is kept for Client A.
// Sample people only; no model call (US$0).
//   zsh studio/tools/isolated.sh se2pick 4463 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_se2_picker_session_browser.ts 4463 xr_studio_se2pick
//   (the suite releases the Visitor visa on the copy itself when it is missing: tests/runtime/setup_visitor_visa.ts)
import { chromium, type Page } from "playwright";
import launchLib from "../acceptance/lib/launch-options.cjs";
import { execFileSync } from "node:child_process";
import { join } from "node:path";
import shell from "./lib/shell.cjs"; // UI-SHELL-TESTS: the shell's moving parts, read in one place
const { staffMenu } = shell;

const PORT = Number(process.argv[2] ?? 4463), BASE = `http://localhost:${PORT}`, DB = process.argv[3] ?? "xr_studio_se2pick";
const psql = (q: string) => execFileSync("/opt/homebrew/opt/postgresql@18/bin/psql", [`postgresql://xr_studio@127.0.0.1:54329/${DB}`, "-Atc", q], { encoding: "utf8" }).trim();
// Round 6 (Lead 3, LR-110): the usage line is run-suites.sh's one form, so the suite releases the Visitor visa itself.
const STUDIO = join(import.meta.dirname, "..");
if (!psql("select id from combination where combination_key = 'vv.single'")) execFileSync(join(STUDIO, "node_modules", ".bin", "tsx"), ["--tsconfig", join(STUDIO, "api", "tsconfig.json"), join(STUDIO, "tests", "runtime", "setup_visitor_visa.ts"), String(PORT), DB], { stdio: ["ignore", "ignore", "inherit"], timeout: 600_000 });
let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 500)}` : ""}`); };

/** The staff session the tab holds (sessionStorage, the stand-in's per-tab copy), or null. */
const staffSession = (p: Page) => p.evaluate(() => sessionStorage.getItem("xr-staff-session"));
/** What the case list answers for the tab's current person, with exactly the headers the app's own calls send. */
const casesAsTab = (p: Page) => p.evaluate(async () => {
  const actor = localStorage.getItem("xr-actor") ?? "";
  const kept = sessionStorage.getItem("xr-staff-session"), token = kept ? (JSON.parse(kept) as { token?: string }).token : null;
  const r = await fetch("/api/runtime/cases", { headers: { "x-actor": actor, ...(token ? { "x-staff-session": token } : {}) } });
  return { actor, status: r.status, staff: !!token };
});
/** Every case-side call the page sends from now on, with its person and whether it carried a staff session. */
const recordCalls = (p: Page) => {
  const calls: { url: string; actor: string; staff: boolean }[] = [];
  p.on("request", (r) => { const u = new URL(r.url()); if (/^\/api\/(runtime\/|releases|activity)/.test(u.pathname)) { const h = r.headers(); calls.push({ url: u.pathname, actor: h["x-actor"] ?? "", staff: !!h["x-staff-session"] }); } });
  return calls;
};
const pickFrontOfficeOnSignIn = async (p: Page) => {
  await p.goto(`${BASE}/sign-in`);
  await p.locator("summary:has-text('More people')").first().click();
  await p.getByRole("button", { name: /Front office/ }).first().click();
  await p.waitForURL(/\/home$/, { timeout: 20_000 });
  await staffMenu(p).first().waitFor({ timeout: 20_000 });
};

const browser = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
try {
  // P1 + P2: Sign in page, then the header picker.
  const p = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await pickFrontOfficeOnSignIn(p);
  ok("SE-2 P1 pass: Sign in › Front office opens the staff Home with a staff session in the tab", p.url().endsWith("/home") && !!(await staffSession(p)), p.url());
  await p.goto(`${BASE}/cases`);
  await p.locator("[data-person-picker] select").selectOption("user-P");
  await p.waitForTimeout(1500);
  const afterPicker = await casesAsTab(p);
  ok("SE-2 P2 fail side (the header picker): after Front office → Client A no staff session is left, and the case list answers as Client A (not 200 with the firm's cases as user-F)",
    afterPicker.actor === "user-P" && !afterPicker.staff && !(await staffSession(p)), afterPicker);

  // P3: both through the Sign in page.
  const q = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await pickFrontOfficeOnSignIn(q);
  await q.goto(`${BASE}/sign-in`);
  await q.locator("summary:has-text('More people')").first().click();
  await q.getByRole("button", { name: /Client A/ }).first().click();
  await q.waitForTimeout(1500);
  const afterSignIn = await casesAsTab(q);
  ok("SE-2 P3 fail side (the Sign in page): Front office, then Client A from the cards, leaves no staff session behind", afterSignIn.actor === "user-P" && !afterSignIn.staff, afterSignIn);

  // P4: a deliberate staff sign-in (the card's local stand-in, firm key and work email) is not the picker's to end.
  const r = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await r.goto(`${BASE}/sign-in`);
  await r.locator("summary:has-text('More people')").first().click();
  // A person with no staff pages, and the card's own navigation awaited: since QA-1342 (17 Dec) the Case officer's card
  // signs in to the firm first, so going on at once raced that sign-in (the staff Home, not the stand-in, about 1 run in 2).
  await r.locator('[data-sign-in-as="user-B"]').first().click();
  await r.waitForURL(/\/(content|start)$/, { timeout: 20_000 });
  ok("SE-2 P4 setup: the card of a person with no staff pages leaves the tab with no staff session (so /home offers the stand-in)", !(await staffSession(r)));
  await r.goto(`${BASE}/home`);
  await r.locator("[data-stand-in-sign-in]").waitFor({ timeout: 20_000 });
  await r.getByLabel("Firm key").fill("sample-firm");
  await r.getByLabel("Work email").fill("representative@sample-firm.example.com");
  await r.locator("[data-stand-in-sign-in] button[type=submit]").click();
  await staffMenu(r).first().waitFor({ timeout: 20_000 });
  // QA-1302 (#7272): signed in on purpose, /cases is the firm's frame with no simulated picker; the person changes on the
  // Sign in page's cards instead (P3's path).
  await r.goto(`${BASE}/sign-in`);
  await r.locator("summary:has-text('More people')").first().click();
  await r.getByRole("button", { name: /Client A/ }).first().click();
  await r.waitForTimeout(1500);
  ok("SE-2 P4 pass: a staff session made on the staff sign-in card is kept when the picker changes person (only the picker's own is ended)", !!(await staffSession(r)));

  // P5: the hand-off button on a case the front office opened (signed in, the Admin role opens cases).
  const h = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await pickFrontOfficeOnSignIn(h);
  const vv = psql("select id from combination where combination_key = 'vv.single'");
  const opened = await h.evaluate(async (vv) => {
    const t = (JSON.parse(sessionStorage.getItem("xr-staff-session") ?? "{}") as { token?: string }).token ?? "";
    const r = await fetch("/api/runtime/cases", { method: "POST", headers: { "content-type": "application/json", "x-actor": "user-F", "x-staff-session": t }, body: JSON.stringify({ combinationId: vv, reference: `SE2-P5-${Date.now().toString(36)}`, clientActor: "user-P", principal: { displayName: "Client A" } }) });
    return { status: r.status, id: ((await r.json().catch(() => ({}))) as { id?: string; case?: { id?: string } }).id ?? "" };
  }, vv);
  const caseId = opened.id || psql("select id from runtime_case where created_by = 'user-F' order by created_at desc limit 1");
  let button = h.locator('[data-handoff-to="user-P"] [data-handoff-button]').first();
  await h.goto(`${BASE}/cases/${caseId}`);
  if (!(await button.waitFor({ timeout: 15_000 }).then(() => true, () => false))) { await h.goto(`${BASE}/cases/${caseId}/questionnaire`); button = h.locator('[data-handoff-to="user-P"] [data-handoff-button]').first(); await button.waitFor({ timeout: 20_000 }); }
  const handCalls = recordCalls(h);
  await button.click();
  await h.waitForTimeout(2500);
  await h.goto(`${BASE}/cases`); await h.waitForTimeout(2000);
  const leaked = handCalls.filter((c) => c.actor === "user-P" && c.staff);
  ok("SE-2 P5 fail side (a hand-off button): after Front office hands the case to Client A, no case call as Client A carries the staff session, and none is left in the tab",
    opened.status === 201 && handCalls.some((c) => c.actor === "user-P") && leaked.length === 0 && !(await staffSession(h)), { opened: opened.status, calls: handCalls.length, leaked: leaked.slice(0, 4) });

  // P6: two tabs share the person (localStorage); each keeps its own staff session (sessionStorage).
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const t1 = await ctx.newPage(), t2 = await ctx.newPage();
  await pickFrontOfficeOnSignIn(t1);
  await t2.goto(`${BASE}/sign-in`);
  await t2.locator("summary:has-text('More people')").first().click();
  await t2.getByRole("button", { name: /Client A/ }).first().click();
  await t2.waitForTimeout(1000);
  const tabCalls = recordCalls(t1);
  await t1.goto(`${BASE}/cases`); await t1.waitForTimeout(2500);
  const tabLeaked = tabCalls.filter((c) => c.actor === "user-P" && c.staff);
  ok("SE-2 P6 fail side (another tab chose Client A): tab 1 reloads Cases as Client A and sends no staff session, and the picker's session is gone",
    tabCalls.some((c) => c.actor === "user-P") && tabLeaked.length === 0 && !(await staffSession(t1)), { calls: tabCalls.length, leaked: tabLeaked.slice(0, 4) });
  await ctx.close();

  // P7: the race: Front office, then Client A before the staff sign-in answers.
  const w = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await w.goto(`${BASE}/sign-in`);
  await w.locator("summary:has-text('More people')").first().click();
  await w.getByRole("button", { name: /Case officer/ }).first().click();
  await w.goto(`${BASE}/cases`);
  const sel = w.locator("[data-person-picker] select");
  await sel.waitFor({ timeout: 20_000 });
  await w.evaluate(() => { const s = document.querySelector("[data-person-picker] select") as HTMLSelectElement; for (const v of ["user-F", "user-P"]) { s.value = v; s.dispatchEvent(new Event("change", { bubbles: true })); } });
  await w.waitForTimeout(3000);
  const raced = await casesAsTab(w);
  ok("SE-2 P7 fail side (the race): Front office then at once Client A leaves Client A with no staff session", raced.actor === "user-P" && !raced.staff && !(await staffSession(w)), { ...raced, url: w.url() });
} catch (e) {
  fail++; console.log("FAIL  unexpected error —", e);
} finally {
  await browser.close();
}
console.log(`\nSE-2 picker session: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
