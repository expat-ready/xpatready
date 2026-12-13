// SE-2 round 2 (reviewer Important 1 on #6896, c30fc2a9): the person picker signs "Front office" (user-F) in as staff through
// PF-4's local stand-in, and that staff session must end when the picker moves on to a person without staff pages:
// otherwise every /api/runtime call keeps carrying it (x-staff-session) and the case door runs as user-F (Admin) whatever
// person the picker shows. Driven through the two real pick paths, at 1440 px:
//   P1 Sign in page › More people › Front office → the staff Home, signed in (a staff session in the tab) (pass);
//   P2 then the header's person picker › Client A → no staff session is left, and Client A's case list request (x-actor
//      user-P) is answered as Client A, never with the firm's cases (fail side of the stale session);
//   P3 the same through the Sign in page (Front office, then Client A from the cards) (fail side, second path);
//   P4 a staff session the person made on purpose (the staff sign-in card) is kept when the picker changes person (pass).
// Sample people only; no model call (US$0).
//   zsh studio/tools/isolated.sh se2pick 4463 start --ttl 30 AI_LIVE=off PLATFORM_IDENTITY=local && trap 'zsh studio/tools/isolated.sh se2pick 4463 stop' EXIT && tsx --tsconfig studio/api/tsconfig.json studio/tests/check_se2_picker_session_browser.ts 4463
import { chromium, type Page } from "playwright";
import launchLib from "../acceptance/lib/launch-options.cjs";

const PORT = Number(process.argv[2] ?? 4463), BASE = `http://localhost:${PORT}`;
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
const pickFrontOfficeOnSignIn = async (p: Page) => {
  await p.goto(`${BASE}/sign-in`);
  await p.locator("summary:has-text('More people')").first().click();
  await p.getByRole("button", { name: /Front office/ }).first().click();
  await p.waitForURL(/\/home$/, { timeout: 20_000 });
  await p.locator("[data-staff-menu]").first().waitFor({ timeout: 20_000 });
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
  await r.getByRole("button", { name: /Case officer/ }).first().click();
  await r.goto(`${BASE}/home`);
  await r.locator("[data-stand-in-sign-in]").waitFor({ timeout: 20_000 });
  await r.getByLabel("Firm key").fill("sample-firm");
  await r.getByLabel("Work email").fill("representative@sample-firm.example.com");
  await r.locator("[data-stand-in-sign-in] button[type=submit]").click();
  await r.locator("[data-staff-menu]").first().waitFor({ timeout: 20_000 });
  await r.goto(`${BASE}/cases`);
  await r.locator("[data-person-picker] select").selectOption("user-P");
  await r.waitForTimeout(1500);
  ok("SE-2 P4 pass: a staff session made on the staff sign-in card is kept when the picker changes person (only the picker's own is ended)", !!(await staffSession(r)));
} catch (e) {
  fail++; console.log("FAIL  unexpected error —", e);
} finally {
  await browser.close();
}
console.log(`\nSE-2 picker session: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
