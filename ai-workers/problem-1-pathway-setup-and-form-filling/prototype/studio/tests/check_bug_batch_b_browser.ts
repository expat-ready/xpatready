// BUG-BATCH B (P-1109, P-1102; film path) by screens: the batch's rows that are on screen, walked like a person on an
// isolated golden copy (never :4400), at 1440 and 390 px. Sample data, no live AI, US$0.
//   QA-1344  as the Configuration author (the row's own role), a wrong id under Content (14 addresses, and a made-up tab
//            on a real combination) shows the one "Page not found" with the area's way back, and no "demo" or "reset"
//   QA-1346  as the Sample firm's Owner, a wrong id on Offices, a conflict check and a booking says "<Thing> not found",
//            once, with the way back, and prints no address
//   QA-1431  the signing page opened with the portal's return (`?back=/portal/sample-firm`, as Home's Sign opens it) names
//            the agreement under its heading and in the tab, and its foot is "Back to your portal", not "Reply to … email";
//            the emailed link (no return) keeps its reply line (the fail side)
// Screenshots go to $SHOTS (git-ignored; default var/shots-bug-batch-b). Exit 0 all pass · 1 a line failed · 2 no setup.
//   zsh studio/tools/isolated.sh scr_bbb 4483 start AI_LIVE=off PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local PLATFORM_SAMPLE_SEED=on PLATFORM_ENVIRONMENT=local && tsx studio/tests/check_bug_batch_b_browser.ts 4483 xr_studio_scr_bbb
// It loads what it needs itself (the configured checkpoint, CP1's family); qa's retest runs it after tools/demo-golden.sh too.
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { chromium, type Page } from "playwright";
import launchLib from "../acceptance/lib/launch-options.cjs";
import { cp1Family } from "./runtime/cp1-family.ts";
import { signSetup } from "./runtime/cp1-sign-setup.ts";
import { recorder } from "./runtime/api.ts";

const PORT = Number(process.argv[2] ?? 4483), DBNAME = process.argv[3] ?? "xr_studio_scr_bbb";
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`, OWNER = "representative@sample-firm.example.com";
const SHOTS = process.env.SHOTS ?? join(import.meta.dirname, "../var/shots-bug-batch-b"); mkdirSync(SHOTS, { recursive: true });
const { ok, summary } = recorder();
const errs: string[] = [];
const browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
const T = { timeout: 30_000 };
const DEMO_WORDS = /\bdemo\b|\breset\b/i;
const settle = async (p: Page) => { await p.waitForLoadState("networkidle").catch(() => undefined); await p.locator("[data-not-found], h1, [role=alert]").first().waitFor(T).catch(() => undefined); };
const mainText = (p: Page) => p.evaluate(() => (document.querySelector("main") ?? document.body).innerText);

try {
  const F = await cp1Family(PORT, DBNAME, "bbb");
  const { sql } = F;
  const combo = sql(`select id from combination where combination_key = 'vv.single'`);
  if (!combo) { console.log("STOP  setup: no Visitor visa combination on this copy"); process.exit(2); }

  // ---------------------------------------------------------------- QA-1344, as the Configuration author (user-A)
  const author = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
  await author.addInitScript(() => { localStorage.setItem("xr-actor", "user-A"); });
  const x = randomUUID();
  const content: [string, string][] = [
    [`/c/${x}`, "Back to Content"], [`/c/zz-not-real-1`, "Back to Content"], [`/c/${x}/forms`, "Back to Content"], [`/c/${combo}/zz-tab`, "Back to Content"],
    [`/c/${combo}/jobs/${x}`, "Back to Content"], [`/ai/${x}`, "Back to AI work"], [`/library/fields/zz-not-real-1`, "Back to fields"],
    [`/review/change/${x}`, "Back to To review"], [`/review/edition/${x}`, "Back to To review"], [`/review/held/${x}`, "Back to To review"],
    [`/review/batch/${x}`, "Back to To review"], [`/review/batch/zz-not-real-1`, "Back to To review"], [`/review/form-fields/${x}`, "Back to To review"], [`/review/merge/${x}`, "Back to To review"],
  ];
  const ap = await author.newPage(); ap.on("pageerror", (e) => errs.push(e.message));
  for (const [address, back] of content) {
    await ap.goto(`${BASE}${address}`); await settle(ap);
    await ap.locator("[data-not-found]").waitFor({ timeout: 15_000 }).catch(() => undefined);
    const nf = await ap.locator("[data-not-found]").count(), way = (await ap.locator("[data-not-found-back]").textContent().catch(() => null))?.trim(), words = await mainText(ap);
    ok(`QA-1344 ${address}: the Configuration author reads "Page not found" with "${back}", no demo or reset words, and stays at the address`,
      nf === 1 && way === back && !DEMO_WORDS.test(words) && new URL(ap.url()).pathname === address, { nf, way, at: new URL(ap.url()).pathname, words: words.replace(/\s+/g, " ").slice(0, 160) });
  }
  for (const w of [1440, 390]) { await ap.setViewportSize({ width: w, height: w === 390 ? 844 : 900 }); await ap.goto(`${BASE}/review/merge/${x}`); await settle(ap); await ap.screenshot({ path: join(SHOTS, `qa1344-review-merge-${w}.png`) }); }
  await ap.goto(`${BASE}/c/${combo}/overview`); await settle(ap);
  ok("QA-1344 fail side: a real combination's own tab still opens (no not-found)", (await ap.locator("[data-not-found]").count()) === 0 && new URL(ap.url()).pathname === `/c/${combo}/overview`, new URL(ap.url()).pathname);
  await author.close();

  // ---------------------------------------------------------------- QA-1346, as the Sample firm's Owner (the firm's sign-in card)
  const oc = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" });
  const op = await oc.newPage(); op.on("pageerror", (e) => errs.push(e.message));
  await op.goto(`${BASE}/account?recording=off`); await op.getByLabel("Firm key").fill("sample-firm"); await op.getByLabel("Work email").fill(OWNER);
  await op.getByRole("button", { name: "Sign in", exact: true }).click(); await op.getByLabel("Firm key").waitFor({ state: "detached", timeout: 30_000 });
  const firm: [string, string, string][] = [
    [`/platform/offices/zz-not-real-1`, "Office not found", "Back to Offices"],
    [`/platform/offices/${x}`, "Office not found", "Back to Offices"],
    [`/front-office/conflict-checks/zz-not-real-1`, "Conflict check not found", "Back to Pipeline"],
    [`/front-office/conflict-checks/${x}`, "Conflict check not found", "Back to Pipeline"],
    [`/front-office/bookings/${x}`, "Booking not found", "Close"],
  ];
  for (const [address, title, back] of firm) {
    await op.goto(`${BASE}${address}`);
    await op.getByText(title, { exact: true }).first().waitFor({ timeout: 20_000 }).catch(() => undefined);
    const words = await op.evaluate(() => document.body.innerText);
    const said = (words.match(new RegExp(title, "g")) ?? []).length, way = await op.getByRole(back === "Close" ? "button" : "link", { name: back, exact: true }).count();
    ok(`QA-1346 ${address}: the Owner reads "${title}" once, with "${back}", and no address printed`, said === 1 && way >= 1 && !/https?:\/\//.test(words) && !/Confirm a conflict check/.test(words),
      { said, way, words: words.replace(/\s+/g, " ").slice(0, 200) });
    if (address.endsWith("zz-not-real-1") || address.startsWith("/front-office/bookings")) for (const w of [1440, 390]) { await op.setViewportSize({ width: w, height: w === 390 ? 844 : 900 }); await op.screenshot({ path: join(SHOTS, `qa1346-${address.split("/")[2]}-${w}.png`) }); }
    await op.setViewportSize({ width: 1440, height: 900 });
  }
  await op.goto(`${BASE}/platform/offices`); await op.getByRole("heading", { name: "Offices" }).first().waitFor(T).catch(() => undefined);
  ok("QA-1346 fail side: the Offices list itself still opens (no not-found)", (await op.getByText("Office not found").count()) === 0 && (await op.getByRole("heading", { name: "Offices" }).count()) >= 1);
  await oc.close();

  // ---------------------------------------------------------------- QA-1431, the signing page with the portal's return
  const S = await signSetup(F);
  const TITLE = "Engagement agreement (Sample)";
  const q = await S.send(TITLE, S.personA), token = q.status === 201 ? await S.tokenOf(S.emailA, q.id) : "";
  ok("QA-1431 setup: an agreement sent to Client A through FO-6d's send; its emailed link is in the inbox", q.status === 201 && !!token, q.status);
  for (const w of [1440, 390]) {
    const c = await browser.newContext({ viewport: { width: w, height: w === 390 ? 844 : 900 }, reducedMotion: "reduce" });
    await c.route(/boldsign\.com|signing\.fake\.invalid/, (r) => r.abort());
    const p = await c.newPage(); p.on("pageerror", (e) => errs.push(e.message));
    await p.goto(`${BASE}/sign/${token}?back=${encodeURIComponent("/portal/sample-firm")}`);
    await p.getByLabel("I agree to sign this agreement electronically.").waitFor(T).catch(() => undefined);
    const named = (await p.locator("[data-sign-title]").textContent().catch(() => null))?.trim(), tab = await p.title();
    const foot = p.locator("[data-sign-footer-back]"), href = await foot.getAttribute("href").catch(() => null), body = await p.evaluate(() => document.body.innerText);
    await p.screenshot({ path: join(SHOTS, `qa1431-sign-from-portal-${w}.png`), fullPage: true });
    ok(`QA-1431 at ${w} px: from the portal the page names "${TITLE}" under its heading and in the tab`, named === TITLE && tab === `Sign ${TITLE}`, { named, tab });
    ok(`QA-1431 at ${w} px: its foot is "Back to your portal" to the portal's Home, and it never says to reply to an email`, (await foot.count()) === 1 && href === "/portal/sample-firm" && !/Reply to .*email/.test(body), { href, foot: await foot.count() });
    await p.goto(`${BASE}/sign/${token}`); await p.getByLabel("I agree to sign this agreement electronically.").waitFor(T).catch(() => undefined);
    ok(`QA-1431 fail side at ${w} px: the emailed link (no return) names the agreement and keeps "Reply to Sample immigration firm's email."`,
      (await p.locator("[data-sign-title]").textContent().catch(() => null))?.trim() === TITLE && (await p.locator("[data-sign-footer-back]").count()) === 0 && /Reply to Sample immigration firm.s email\./.test(await p.evaluate(() => document.body.innerText)));
    await c.close();
  }
  S.cleanup();
  ok("no page error on any page walked", errs.length === 0, errs.slice(0, 3));
} finally {
  await browser.close();
}
process.exit(summary() ? 1 : 0);
