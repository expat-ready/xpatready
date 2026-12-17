// CP1-PORTAL-SIGN (R1.62, R1.55; CP-1-53) in a browser, like a person at 1440 px: the portal's Home shows an agreement
// to-do ("To sign"); its Sign button opens the same signing page as the emailed link, for the client's own recipient; they
// agree and sign on the stand-in page; the page comes back to Home by itself and the to-do is gone; the emailed link of
// another agreement still opens after a portal issue; a return address outside the portal is ignored; a Sign on an
// agreement signed since Home loaded tells it in the To do section with focus there. Each with a pass and a fail, on an
// isolated copy (its own database and port, never :4400), CP1-STILLNEEDED's Sample family with a won prospect
// (tests/runtime/cp1-sign-setup.ts) and the fake signing adapter's stand-in page (P-561: no vendor call). US$0, live AI off.
//   zsh studio/tools/isolated.sh cp1sgb 4437 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_cp1_portal_sign_browser.ts 4437 xr_studio_cp1sgb
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium, type Page } from "playwright";
import launchLib from "../acceptance/lib/launch-options.cjs";
import { recorder } from "./runtime/api.ts";
import { cp1Family } from "./runtime/cp1-family.ts";
import { SIGN_LINK, sha, signSetup } from "./runtime/cp1-sign-setup.ts";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const PORT = Number(process.argv[2] ?? 4437), DBNAME = process.argv[3] ?? "xr_studio_cp1sgb";
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const SHOTS = join(import.meta.dirname, "..", "..", "..", "product", "screens", "CP1-PORTAL-SIGN", "screenshots"); mkdirSync(SHOTS, { recursive: true });
const { ok, summary } = recorder();
const browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
const errs: string[] = [];
const AXE = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
try {
  const F = await cp1Family(PORT, DBNAME, "signweb");
  const { caseId, A, sql } = F;
  const BASE = `http://localhost:${PORT}`, home = `${BASE}/portal/sample-firm`;
  const { personA, emailA, bea, sw, send, tokenOf, cleanup } = await signSetup(F);
  await sw(true);
  const TITLE = "Engagement addendum (Sample)";
  const q1 = await send(TITLE, personA), qBea = await send("Bea's letter (Sample)", bea), q2 = await send("Second addendum (Sample)", personA);
  const emailed2 = await tokenOf(emailA, q2.id);
  ok("SIGNB setup: Client A's portal on, two documents sent to Client A and one to Bea through FO-6d's real send", !!A.token && q1.status === 201 && qBea.status === 201 && q2.status === 201 && !!emailed2, [A.detail, q1.status, qBea.status, q2.status]);

  const session = (t: string) => { if (!sessionStorage.getItem("xr-portal-session")) sessionStorage.setItem("xr-portal-session", JSON.stringify({ token: t, firmKey: "sample-firm", expiresAt: Date.now() + 3_000_000 })); };
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, reducedMotion: "reduce" });
  await ctx.addInitScript(session, A.token);
  await ctx.route(/boldsign\.com|signing\.fake\.invalid/, (r) => r.abort());
  const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(e.message));
  // An agreement has no due date, so it lists after the family's dated to-dos: "Show all n" is opened, as a person would.
  const settled = async (pg: Page) => {
    const done = await pg.waitForFunction(() => { const s = document.querySelector("[data-portal-todos]")?.getAttribute("data-portal-todos"); return s === "todos" || s === "empty" || s === "error"; }, undefined, { timeout: 30_000 }).then(() => true, () => false);
    const fold = pg.locator("[data-todo-fold][aria-expanded=false]"); if (await fold.count()) await fold.click();
    return done;
  };
  const rowOf = (pg: Page, req: string) => pg.locator(`[data-portal-todo="${caseId}~sign:${req}"]`);
  const row = rowOf(p, q1.id);

  // ----------------------------------------------------------------------------------------------------- B1: Home
  await p.goto(home); await settled(p);
  ok(`SIGNB B1 pass: Home's To do shows the agreement to-do: "Sign ${TITLE}", "To sign"`,
    (await row.count()) === 1 && (await row.locator("[data-todo-door=sign]").textContent()) === `Sign ${TITLE}` && (await row.locator("[data-todo-status-words]").textContent()) === "To sign", await row.textContent().catch(() => null));
  ok("SIGNB B1 fail: Bea's document on the same prospect is no to-do of Client A's", (await rowOf(p, qBea.id).count()) === 0 && (await p.locator("[data-todo-door=sign]").count()) === 2, await p.locator("[data-todo-door=sign]").count());
  const axeHome = (await new AxeBuilder({ page: p }).withTags(AXE).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0]?.target}`);
  ok("SIGNB B1 fail: no accessibility violation on Home with the agreement to-dos (axe, WCAG 2.2 AA)", axeHome.length === 0, axeHome);
  await p.screenshot({ path: join(SHOTS, "home-1440.png"), fullPage: true });

  // ----------------------------------------------------------------------------------------------------- B1b: a phone, a failure
  { const phone = await browser.newContext({ viewport: { width: 375, height: 800 }, reducedMotion: "reduce" });
    await phone.addInitScript(session, A.token);
    const m = await phone.newPage(); m.on("pageerror", (e) => errs.push(e.message)); await m.goto(home); await settled(m);
    const btn = rowOf(m, q1.id).locator("[data-todo-door=sign]"), h = (await btn.boundingBox())?.height ?? 0;
    ok("SIGNB B1b pass (UXL-09): at 375 px the Sign button is at least 44 px tall and the page does not scroll sideways", h >= 44 && await m.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), h);
    await m.route("**/api/portal/cases/*/agreements/*/link", (r) => r.fulfill({ status: 500, contentType: "application/problem+json", body: JSON.stringify({ status: 500, title: "x", detail: "x" }) }));
    await btn.focus(); await m.keyboard.press("Enter");
    const said = m.locator(`[data-todo-pay-failed="failed"]`); await said.waitFor({ timeout: 10_000 }).catch(() => undefined);
    const focused = await m.evaluate(() => document.activeElement?.getAttribute("data-todo-pay-failed") ?? document.activeElement?.tagName ?? null);
    ok("SIGNB B1b fail: a failed issue says \"We couldn't open the signing page…\" with focus on it, and the page stays on Home", ((await said.textContent().catch(() => "")) ?? "").includes("couldn't open the signing page") && focused === "failed" && new URL(m.url()).pathname === "/portal/sample-firm", { focused });
    await phone.close(); }

  // ----------------------------------------------------------------------------------------------------- B2: Sign
  await row.locator("[data-todo-door=sign]").click();
  await p.waitForURL(/\/sign\/[0-9a-f]{32}\.[A-Za-z0-9_-]{43}\?back=/, { timeout: 30_000 }).catch(() => undefined);
  await p.locator("[data-sign-state]").first().waitFor({ timeout: 30_000 }).catch(() => undefined);
  const at = new URL(p.url()), portalToken = SIGN_LINK.exec(at.pathname)?.[1] ?? "";
  const signerOfLink = sql(`select person_id || ' ' || request_id from fo_signer where portal_link_sha256 = '${sha(portalToken)}'`);
  ok("SIGNB B2 pass: Sign opens the signing page of that agreement for Client A's own recipient, its return this portal's Home",
    signerOfLink === `${personA} ${q1.id}` && at.searchParams.get("back") === "/portal/sample-firm" && (await p.getByLabel("I agree to sign this agreement electronically.").count()) === 1, { url: p.url(), signerOfLink });
  ok("SIGNB B2 fail: it is a fresh portal link (not the emailed one's hash), and no sign-in was asked", sql(`select count(*) from fo_signer where link_token_sha256 = '${sha(portalToken)}'`) === "0" && (await p.locator("input[type=password]").count()) === 0);
  const axeSign = (await new AxeBuilder({ page: p }).withTags(AXE).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0]?.target}`);
  ok("SIGNB B2 fail: no accessibility violation on the signing page opened from the portal (axe, WCAG 2.2 AA)", axeSign.length === 0, axeSign);
  await p.screenshot({ path: join(SHOTS, "sign-from-portal-1440.png"), fullPage: true });

  // ----------------------------------------------------------------------------------------------------- B3: signed, back
  await p.getByLabel("I agree to sign this agreement electronically.").check(); await p.getByRole("button", { name: "Continue to sign" }).click();
  await p.frameLocator("[data-signing-frame]").getByRole("button", { name: "Sign" }).click();
  await p.waitForURL((u) => u.pathname === "/portal/sample-firm", { timeout: 45_000 }).catch(() => undefined);
  await settled(p);
  await p.screenshot({ path: join(SHOTS, "home-after-signing-1440.png"), fullPage: true });
  ok("SIGNB B3 pass: once signed the page comes back to the portal's Home by itself, still signed in, and the to-do is gone",
    new URL(p.url()).pathname === "/portal/sample-firm" && (await p.locator("[data-portal-home]").count()) === 1 && (await row.count()) === 0
      && sql(`select count(*) from fo_signer where request_id = '${q1.id}' and person_id = '${personA}' and signed_at is not null`) === "1", p.url());
  ok("SIGNB B3 fail: the other agreement is still to sign (one Sign button left)", (await rowOf(p, q2.id).count()) === 1 && (await p.locator("[data-todo-door=sign]").count()) === 1);
  // Fresh break N1: the return replaces the sign page in the history, so Back never lands on a dead signing frame.
  await p.goBack({ timeout: 30_000 }); await settled(p);
  ok("SIGNB B3 fail: Back after the return never shows the signed agreement's frame or \"Decline to sign\" again",
    !new URL(p.url()).pathname.startsWith("/sign/") && (await p.locator("[data-signing-frame]").count()) === 0 && (await p.getByRole("button", { name: "Decline to sign" }).count()) === 0, p.url());

  // ----------------------------------------------------------------------------------------------------- B4: the return address
  const signedLink = `${BASE}/sign/${portalToken}`;
  await p.goto(`${signedLink}?back=${encodeURIComponent("/portal/sample-firm")}`); await p.locator("[data-sign-state=signed]").waitFor({ timeout: 30_000 }).catch(() => undefined);
  const backHref = await p.locator("[data-sign-back]").getAttribute("href").catch(() => null);
  ok("SIGNB B4 pass: the signed link's page shows \"Back to your portal\", to the portal's Home", backHref === "/portal/sample-firm" && (await p.locator("[data-sign-back]").textContent()) === "Back to your portal", backHref);
  const outside: string[] = [];
  for (const bad of ["https://evil.example/portal/sample-firm", "//evil.example", "/front-office/leads", "/portal/../front-office"]) {
    await p.goto(`${signedLink}?back=${encodeURIComponent(bad)}`); await p.locator("[data-sign-state=signed]").waitFor({ timeout: 30_000 }).catch(() => undefined);
    if ((await p.locator("[data-sign-state=signed]").count()) !== 1 || (await p.locator("[data-sign-back]").count()) !== 0 || (await p.locator(`a[href*="evil.example"], a[href^="/front-office"]`).count()) !== 0) outside.push(bad);
  }
  ok("SIGNB B4 fail: a return address outside the portal (another site, //, a staff page, ..) is ignored: no link back is shown", outside.length === 0, outside);

  // ----------------------------------------------------------------------------------------------------- B5: the emailed link
  await p.goto(home); await settled(p);
  await rowOf(p, q2.id).locator("[data-todo-door=sign]").click();
  await p.waitForURL(/\/sign\/[0-9a-f]{32}\./, { timeout: 30_000 }).catch(() => undefined); await p.locator("[data-sign-state]").first().waitFor({ timeout: 30_000 }).catch(() => undefined);
  const e = await ctx.newPage(); e.on("pageerror", (x) => errs.push(x.message));
  await e.goto(`${BASE}/sign/${emailed2}`); await e.getByLabel("I agree to sign this agreement electronically.").waitFor({ timeout: 30_000 }).catch(() => undefined);   // the consent step, once the door has answered
  ok("SIGNB B5 pass: after the portal issue the emailed link still opens the same agreement to sign", (await e.getByLabel("I agree to sign this agreement electronically.").count()) === 1 && (await e.locator("[data-sign-state=not-found]").count()) === 0, await e.locator("h1").first().textContent().catch(() => null));
  await e.getByLabel("I agree to sign this agreement electronically.").check(); await e.getByRole("button", { name: "Continue to sign" }).click();
  await e.frameLocator("[data-signing-frame]").getByRole("button", { name: "Sign" }).click();
  await e.locator("[data-sign-state=signed]").waitFor({ timeout: 45_000 }).catch(() => undefined);
  ok("SIGNB B5 fail: signed by the emailed link (no return address), that page stays on its own \"signed\" words with no link back", (await e.locator("[data-sign-state=signed]").count()) === 1 && (await e.locator("[data-sign-back]").count()) === 0 && new URL(e.url()).pathname.startsWith("/sign/"), e.url());
  await e.close();

  // ----------------------------------------------------------------------------------------------------- B6: gone since Home loaded
  const q3 = await send("Third addendum (Sample)", personA);
  await p.goto(home); await settled(p);
  const row3 = rowOf(p, q3.id), had3 = await row3.count();
  sql(`update fo_signature_request set status = 'CANCELLED', cancel_reason = 'UPDATED', ended_at = now() where id = '${q3.id}' returning id`);   // as an Edit's newer version leaves it (FO-5d), a stand-in
  await row3.locator("[data-todo-door=sign]").focus(); await p.keyboard.press("Enter");
  const goneMsg = p.locator(`[data-todo-pay-failed="gone"]`); await goneMsg.waitFor({ timeout: 10_000 }).catch(() => undefined);
  await p.waitForFunction((sel) => !document.querySelector(sel), `[data-portal-todo="${caseId}~sign:${q3.id}"]`, { timeout: 15_000 }).catch(() => undefined);
  await p.waitForTimeout(1_000);   // Flaky-reason: B6 is a fail line about where focus is NOT (never a dead signing page); after the row has gone, 1 s lets a late navigation or focus move happen before it is read, so a regression cannot pass by reading too early
  const focusNow = await p.evaluate(() => document.activeElement?.getAttribute("data-todo-pay-failed") ?? document.activeElement?.tagName ?? null), msg = (await goneMsg.textContent().catch(() => "")) ?? "";
  ok("SIGNB B6 pass: Sign on an agreement replaced since Home loaded: the row goes and To do says it can't be signed here now", had3 === 1 && (await row3.count()) === 0 && msg.includes("Third addendum (Sample)") && msg.includes("can't be signed here now"), { had3, msg });
  ok("SIGNB B6 fail: the page stays on Home with focus on that message, never on a dead signing page", focusNow === "gone" && new URL(p.url()).pathname === "/portal/sample-firm", { focusNow, url: p.url() });
  // ----------------------------------------------------------------------------------------------------- B7 (break I1): a long title
  { const LONG = "Retainer addendum for the work permit extension and the accompanying family members, second revision (Sample) عقد 契約書 Zusatzvereinbarung";
    const qL = await send(LONG, personA);
    for (const [w, zoom] of [[375, 1], [1024, 2]] as const) {
      const c2 = await browser.newContext({ viewport: { width: w / zoom, height: 800 }, reducedMotion: "reduce" });   // 200 % zoom at 1024 px is a 512 px page
      await c2.addInitScript(session, A.token);
      const m = await c2.newPage(); m.on("pageerror", (x) => errs.push(x.message)); await m.goto(home); await settled(m);
      const btn = rowOf(m, qL.id).locator("[data-todo-door=sign]"), box = await btn.boundingBox(), page = await m.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
      if (w === 375) await m.screenshot({ path: join(SHOTS, "home-long-title-375.png"), fullPage: true });
      ok(`SIGNB B7 ${w === 375 ? "pass" : "fail"} (break I1, WCAG 1.4.10): a ${LONG.length}-character title at ${w} px${zoom === 2 ? " and 200 % zoom" : ""}: the Sign button wraps inside its row and the page does not scroll sideways`,
        qL.status === 201 && !!box && box.x + box.width <= page[1] && page[0] <= page[1] && (await btn.textContent()) === `Sign ${LONG}`, { box, page });
      await c2.close();
    } }
  ok("SIGNB run: no page error", errs.length === 0, errs);
  cleanup();
} catch (err) {
  ok("SIGNB run: no exception", false, String((err as Error)?.stack ?? err).slice(0, 600));
} finally { await browser.close(); }
process.exit(summary() ? 1 : 0);
