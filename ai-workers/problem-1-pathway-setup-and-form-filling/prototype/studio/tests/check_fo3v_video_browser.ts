// FO-3v part 1b (brief design/lead-b-briefs/FO-3v.md DW7; AG-4-58 rules 2-5, AG-4-59, AG-16-73; R1.112, QA-850): My account
// → Video walked in a browser on an isolated copy (its own database and port, never :4400), with the API and the database read
// underneath. Each rule has a pass and a fail:
//   V1 the Video entry shows in My account for a Case Officer with no extra keys (key null), once; with no link saved the page
//      says "Your join link will follow." and offers no choice and no Clear;
//   V2 a valid https link typed and saved → one saved row with that link, kept after a reload, "Use for my video bookings" says
//      My meeting link, focus back on the field (break F3); fail: a second Save with no change sends no PUT; (break F2) a tab
//      opened before another tab cleared the link re-reads on Save and saves what it shows, never "the link is the same";
//      (break F6) leaving with an unsaved link asks, and not once saved;
//   V3 an invalid link is refused with "Enter a full link starting with https://" on the field (aria-invalid, described by the
//      words), nothing saved: (a) no https (`zoom.us/j/1234`, `http://…`) and 2,049 characters are stopped on the page with no
//      request; (b) a link the page lets through but the server refuses (`https://localhost/room`, no dotted host) shows the
//      server's own words on the field; typing again clears the error;
//   V4 another person cannot set mine: the Owner's page shows the Owner's own (empty) record, never the Case Officer's link; a PUT
//      naming the Case Officer's staffId with the Owner's token → 403, the Case Officer's row unchanged; no token → 401;
//   V5 (break F1, F5) Clear the link asks first and then saves none at once (no Save press): the page and the server have no
//      link and the page says Video bookings get "Your join link will follow."; fail: answering No keeps the link, no PUT;
//   V6 keyboard only (Tab to the field, type, Enter saves), axe clean (WCAG 2.2 A/AA) on the empty, error and saved states, 375,
//      1024 and 1440 px with no sideways scroll.
// Sample firms only. US$0, no model call; live AI off. Screenshots (deviceScaleFactor 1) in product/screens/fo-3-booking/screenshots/.
// Run from prototype/:
//   zsh studio/tools/isolated.sh fo3vb 4447 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_fo3v_video_browser.ts 4447 xr_studio_fo3vb
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium, type Browser, type Locator, type Page } from "playwright";
import { client, recorder } from "./runtime/api.ts";
import { ACCOUNT_SECTIONS } from "../web/src/modules/platform/account-sections.ts";
import { looksLikeLink, WORDS } from "../web/src/modules/front-office/video/contract.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
import { autoConfirm } from "./lib/confirm-dialog.ts";   // IR-15: the app's own confirm dialog
import shell from "./lib/shell.cjs"; // UI-SHELL-TESTS: the shell's moving parts, read in one place
const { accountSectionCount } = shell;
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const [PORT, DBNAME] = [Number(process.argv[2] ?? 4447), process.argv[3] ?? "xr_studio_fo3vb"];
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`, STUDIO = join(import.meta.dirname, "..");
const SHOTS = join(STUDIO, "..", "..", "product", "screens", "fo-3-booking", "screenshots"); mkdirSync(SHOTS, { recursive: true });
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => (rawSql(q) ?? "").split("\n")[0].trim();
type Ans = { status: number; body: any; text: string };   // eslint-disable-line @typescript-eslint/no-explicit-any -- API answers are read loosely, as in the other checks
const api = async (t: string | null, method: string, path: string, body?: unknown): Promise<Ans> => {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { "content-type": "application/json", ...(t ? { authorization: `Bearer ${t}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await r.text(); let j: unknown = null; try { j = JSON.parse(text); } catch { /* not JSON */ }
  return { status: r.status, body: j, text };
};
const signIn = async (firmKey: string, who: { actorId?: string }): Promise<string> => {
  const r = await api(null, "POST", "/platform/session/local", { firmKey, ...who, secondStep: true });
  if (r.body?.token) return r.body.token as string;
  console.error(`STOP  local sign-in refused for ${JSON.stringify(who)} (start the copy with PLATFORM_IDENTITY=local): ${r.text.slice(0, 300)}`); process.exit(2);
};
const run = Date.now().toString(36);
const GOOD = `https://zoom.us/j/${run}1234567890`, OWNER_TRY = `https://meet.example.com/owner-${run}`;

// ------------------------------------------------------------------------------------------------ setup (Sample)
await api(null, "GET", "/platform/me");   // the app seeds the Sample firms at start; this only waits for it
const A = sql(`select id from platform_firm where key = 'sample-firm'`);
const TOWNER = await signIn("sample-firm", { actorId: "user-R" }), TOFF = await signIn("sample-firm", { actorId: "user-O" });
const OFF = sql(`select id from platform_staff where actor_id = 'user-O' and firm_id = '${A}'`);
const OWN = sql(`select id from platform_staff where actor_id = 'user-R' and firm_id = '${A}'`);
rawSql(`delete from fo_video_pref where staff_id in ('${OFF}', '${OWN}')`);   // a reused copy starts with no saved link
const linkOf = (id: string) => sql(`select coalesce(my_meeting_link, '<none>') from fo_video_pref where staff_id = '${id}'`) || "<no row>";
const coKeys = ((await api(TOFF, "GET", "/platform/me")).body?.keys ?? []) as string[];
ok("FO-3v 1b setup: the Owner (user-R) and the Case Officer (user-O) signed in; neither has a saved link", !!A && !!OFF && !!OWN && linkOf(OFF) === "<no row>" && linkOf(OWN) === "<no row>");

// ------------------------------------------------------------------------------------------------ the browser
const browser: Browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
const errs: string[] = [];
const tab = async (token: string, width = 1440) => {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1, colorScheme: "light", reducedMotion: "reduce" });
  await ctx.addInitScript((t) => { sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: t, expiresAt: Date.now() + 3_600_000 })); }, token);
  const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(e.message));
  p.on("dialog", (d) => void d.dismiss());   // no native box is expected (IR-15)
  await autoConfirm(p, true);   // IR-15: Clear's question in the app's own dialog; yes unless a step says no
  return p;
};
const open = async (p: Page) => { await p.goto(`${BASE}/account/video`); await p.locator("[data-video-link]").waitFor({ timeout: 60_000 }); };
const shot = (p: Page, name: string) => p.screenshot({ path: join(SHOTS, `fo3v-video-${name}.png`), fullPage: true });
const axe = async (p: Page) => (await p.waitForTimeout(300), await new AxeBuilder({ page: p }).include("main").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations;
const ids = (v: { id: string; nodes: { target: unknown }[] }[]) => v.map((x) => `${x.id}: ${x.nodes[0]?.target}`);
const reach = async (p: Page, target: Locator, max = 80) => {
  for (let i = 0; i < max; i++) { if (await target.evaluate((el) => el === document.activeElement).catch(() => false)) return; await p.keyboard.press("Tab"); }
  throw new Error("not reached by Tab");
};
const field = (p: Page) => p.locator("[data-video-link]");
/** The PUTs the page sent, counted from here. */
const puts = (p: Page) => { const n = { count: 0 }; p.on("request", (r) => { if (r.url().endsWith("/api/front-office/me/video") && r.method() === "PUT") n.count++; }); return n; };
const fieldError = async (p: Page) => {
  const f = field(p), invalid = await f.getAttribute("aria-invalid"), note = await f.getAttribute("aria-describedby");
  const words = note ? await p.locator(`[id="${note}"]`).innerText().catch(() => "") : "";
  return { invalid: invalid === "true", words };
};
const typeAndSave = async (p: Page, s: string) => { await field(p).fill(s); await p.locator("[data-video-save]").click(); };
const savedWith = async (p: Page, s: string) => {
  const done = p.waitForResponse((r) => r.url().endsWith("/api/front-office/me/video") && r.request().method() === "PUT", { timeout: 15_000 });
  await typeAndSave(p, s); return done;
};
const noSideways = (p: Page) => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

let failed = 0;
try {
  // ---------------------------------------------------------------------------------------------- V1
  const p = await tab(TOFF); const sent = puts(p); await open(p);
  const entryCount = await accountSectionCount(p, "/account/video");
  ok("FO-3v 1b V1 pass: the Case Officer sees the Video entry in My account, once; it needs no key (ACCOUNT_SECTIONS key null)",
    entryCount === 1 && ACCOUNT_SECTIONS.filter((s) => s.path === "/account/video" && s.key === null).length === 1
      && await p.getByRole("heading", { level: 1, name: "Video" }).count() === 1 && await p.getByRole("textbox", { name: WORDS.label, exact: true }).count() === 1,
    { entry: entryCount, h1: await p.getByRole("heading", { level: 1, name: "Video" }).count(), field: await p.getByRole("textbox", { name: WORDS.label, exact: true }).count() });
  ok("FO-3v 1b V1: the Case Officer holds no video or booking-configure key (so the entry is not shown by a key)", !coKeys.some((k) => /video|booking-event-type:configure/.test(k)), coKeys.filter((k) => /booking/.test(k)));
  ok("FO-3v 1b V1: with no link saved the page says Video bookings get \"Your join link will follow.\" and offers no choice",
    (await field(p).inputValue()) === "" && await p.locator("[data-video-none]").count() === 1 && await p.locator("[data-video-choice]").count() === 0 && await p.locator("[data-video-clear]").count() === 0);
  ok("FO-3v 1b V6: axe finds no WCAG 2.2 A/AA violation on the empty state (1440)", (await axe(p)).length === 0, ids(await axe(p)));
  await shot(p, "1-empty-1440");

  // ---------------------------------------------------------------------------------------------- V3 (a): stopped on the page
  for (const bad of ["zoom.us/j/1234", "http://zoom.us/j/1234", `https://zoom.us/j/${"1".repeat(2049 - "https://zoom.us/j/".length)}`]) {
    const before = sent.count;
    await typeAndSave(p, bad); await p.waitForTimeout(300);
    const e = await fieldError(p);
    ok(`FO-3v 1b V3 fail: "${bad.slice(0, 30)}${bad.length > 30 ? `…" (${bad.length} characters)` : "\""} is refused on the field with "${WORDS.invalid}", no request, nothing saved`,
      e.invalid && e.words === WORDS.invalid && sent.count === before && linkOf(OFF) === "<no row>", { e, sent: sent.count - before, row: linkOf(OFF) });
  }
  ok("FO-3v 1b V6: axe finds no violation on the error state", (await axe(p)).length === 0, ids(await axe(p)));
  await shot(p, "2-error-1440");
  await field(p).fill("https://");
  ok("FO-3v 1b V3: typing again clears the field's error", !(await fieldError(p)).invalid);
  // The server's own rule, behind the page's: the same three are 422 with the same words through the API, nothing saved.
  const apiBad = await Promise.all(["zoom.us/j/1234", "http://zoom.us/j/1234", `https://zoom.us/j/${"1".repeat(2032)}`].map((l) => api(TOFF, "PUT", "/front-office/me/video", { myMeetingLink: l })));
  ok("FO-3v 1b V3 fail (server): the same links straight to the API → 422 with the words on myMeetingLink, nothing saved",
    apiBad.every((r) => r.status === 422 && r.body?.fields?.myMeetingLink === WORDS.invalid) && linkOf(OFF) === "<no row>", apiBad.map((r) => r.status));
  ok("FO-3v 1b V3: the page's own check and the server agree on the lines above (pure)", !looksLikeLink("zoom.us/j/1234") && !looksLikeLink("http://zoom.us/j/1234") && !looksLikeLink(`https://x.example/${"a".repeat(2040)}`) && looksLikeLink(GOOD) && looksLikeLink(""));

  // ---------------------------------------------------------------------------------------------- V3 (b): the server refuses
  const r3 = await savedWith(p, "https://localhost/room");
  await p.waitForFunction(() => document.querySelector("[data-video-link]")?.getAttribute("aria-invalid") === "true", undefined, { timeout: 10_000 });
  const e3 = await fieldError(p);
  ok("FO-3v 1b V3 fail: a link the page lets through but the server refuses (https://localhost/room) → 422, the server's words on the field, focus on it, nothing saved",
    r3.status() === 422 && e3.invalid && e3.words === WORDS.invalid && await field(p).evaluate((el) => el === document.activeElement) && linkOf(OFF) === "<no row>", { status: r3.status(), e3 });

  // ---------------------------------------------------------------------------------------------- V2
  const r2 = await savedWith(p, `  ${GOOD} `);
  await p.locator("[data-video-choice]").waitFor({ timeout: 10_000 });
  ok("FO-3v 1b V2 pass: a valid https link (spaces around it trimmed) → 200, one saved row with exactly that link, \"Use for my video bookings\" says My meeting link, no field error",
    r2.status() === 200 && linkOf(OFF) === GOOD && Number(sql(`select count(*) from fo_video_pref where staff_id = '${OFF}'`)) === 1
      && (await p.locator("[data-video-choice]").innerText()) === "My meeting link" && !(await fieldError(p)).invalid, { status: r2.status(), row: linkOf(OFF) });
  ok("FO-3v 1b V6: axe finds no violation on the saved state", (await axe(p)).length === 0, ids(await axe(p)));
  await shot(p, "3-saved-1440");
  ok("FO-3v 1b V2 (break F3): after the save the keyboard is back on the field", await field(p).evaluate((el) => el === document.activeElement));
  await field(p).fill(`${GOOD}/draft`);
  const leaveAsks = () => p.evaluate(() => { const e = new Event("beforeunload", { cancelable: true }); window.dispatchEvent(e); return e.defaultPrevented; });
  ok("FO-3v 1b V2 (break F6): leaving with an unsaved link asks first", await leaveAsks());
  await field(p).fill(GOOD);
  ok("FO-3v 1b V2 (break F6) fail: with the field back to the saved link, leaving does not ask", !(await leaveAsks()));
  await p.reload(); await field(p).waitFor();
  ok("FO-3v 1b V2: after a reload the field shows the saved link", (await field(p).inputValue()) === GOOD);
  const beforeSame = sent.count;
  await p.locator("[data-video-save]").click(); await p.waitForTimeout(500);
  ok("FO-3v 1b V2 fail: Save with no change sends no PUT and changes nothing", sent.count === beforeSame && linkOf(OFF) === GOOD, sent.count - beforeSame);
  const au = Number(sql(`select count(*) from audit_event where action = 'video.meeting_link_changed' and detail::text like '%${OFF}%'`));
  const leak = Number(sql(`select count(*) from audit_event a where a.action like 'video.%' and a::text like '%${run}%'`));
  ok("FO-3v 1b V2: the save wrote a \"meeting link changed\" audit line, and no audit line holds the link (AG-4-58 §9)", au >= 1 && leak === 0, { au, leak });

  // ---------------------------------------------------------------------------------------------- V4
  const po = await tab(TOWNER); await open(po);
  ok("FO-3v 1b V4 pass: the Owner's page shows the Owner's own record (empty), never the Case Officer's link",
    (await field(po).inputValue()) === "" && !(await po.content()).includes(GOOD));
  const cross = await api(TOWNER, "PUT", "/front-office/me/video", { staffId: OFF, myMeetingLink: OWNER_TRY });
  const crossQ = await api(TOWNER, "PUT", `/front-office/me/video?staffId=${OFF}`, { myMeetingLink: OWNER_TRY });
  ok("FO-3v 1b V4 fail: another person cannot set mine: a PUT naming the Case Officer's staffId (body or query) with the Owner's token → 403, the Case Officer's link unchanged, the Owner's not written",
    cross.status === 403 && crossQ.status === 403 && linkOf(OFF) === GOOD && linkOf(OWN) === "<no row>", { cross: cross.status, crossQ: crossQ.status });
  const anon = await api(null, "PUT", "/front-office/me/video", { myMeetingLink: OWNER_TRY });
  ok("FO-3v 1b V4 fail: no token → 401, nothing saved", anon.status === 401 && linkOf(OWN) === "<no row>", anon.status);
  const ownSave = await savedWith(po, OWNER_TRY);
  ok("FO-3v 1b V4 pass: the Owner's own save writes only the Owner's row", ownSave.status() === 200 && linkOf(OWN) === OWNER_TRY && linkOf(OFF) === GOOD);
  rawSql(`delete from fo_video_pref where staff_id = '${OWN}'`);
  await po.context().close();

  // ---------------------------------------------------------------------------------------------- V2 (break F2): a stale tab
  const ps = await tab(TOFF); const sentS = puts(ps); await open(ps);
  ok("FO-3v 1b V2 (break F2) setup: a second tab shows the saved link", (await field(ps).inputValue()) === GOOD);
  const cleared = await api(TOFF, "PUT", "/front-office/me/video", { myMeetingLink: null });   // another tab clears it
  const sDone = ps.waitForResponse((r) => r.url().endsWith("/api/front-office/me/video") && r.request().method() === "PUT", { timeout: 15_000 });
  await ps.locator("[data-video-save]").click(); const sr = await sDone;
  ok("FO-3v 1b V2 (break F2): Save on the stale tab re-reads and saves the link it shows (not \"the link is the same\"); the server holds it again",
    cleared.status === 200 && sr.status() === 200 && sentS.count === 1 && linkOf(OFF) === GOOD, { cleared: cleared.status, put: sr.status(), row: linkOf(OFF) });
  await ps.context().close();

  // ---------------------------------------------------------------------------------------------- V6: keyboard and sizes
  const pk = await tab(TOFF); await open(pk);
  await reach(pk, field(pk));
  await pk.keyboard.press("ControlOrMeta+a"); await pk.keyboard.type(`${GOOD}/k`);
  const kDone = pk.waitForResponse((r) => r.url().endsWith("/api/front-office/me/video") && r.request().method() === "PUT", { timeout: 15_000 });
  await pk.keyboard.press("Enter"); const kr = await kDone;
  ok("FO-3v 1b V6: keyboard only: Tab reaches the field, typing and Enter saves the new link", kr.status() === 200 && linkOf(OFF) === `${GOOD}/k`);
  for (const w of [375, 1024, 1440]) {
    await pk.setViewportSize({ width: w, height: 900 }); await pk.waitForTimeout(200);
    ok(`FO-3v 1b V6: ${w} px: no sideways scroll, the field and Save on screen, axe clean`,
      await noSideways(pk) && await field(pk).isVisible() && await pk.locator("[data-video-save]").isVisible() && (await axe(pk)).length === 0, ids(await axe(pk)));
    if (w !== 1440) await shot(pk, `4-saved-${w}`);
  }

  // ---------------------------------------------------------------------------------------------- V5
  await pk.setViewportSize({ width: 1440, height: 900 });
  const sentK = puts(pk);
  await autoConfirm(pk, false);
  await pk.locator("[data-video-clear]").click(); await pk.waitForTimeout(800);
  ok("FO-3v 1b V5 fail (break F5): answering No to Clear's question keeps the link: no PUT, the field and the server still have it",
    sentK.count === 0 && linkOf(OFF) === `${GOOD}/k` && (await field(pk).inputValue()) === `${GOOD}/k`, { puts: sentK.count, row: linkOf(OFF) });
  await autoConfirm(pk, true);
  const cDone = pk.waitForResponse((r) => r.url().endsWith("/api/front-office/me/video") && r.request().method() === "PUT", { timeout: 15_000 });
  await pk.locator("[data-video-clear]").click(); const cr = await cDone;
  await pk.locator("[data-video-none]").waitFor({ timeout: 10_000 });
  ok("FO-3v 1b V5 pass (break F1): Clear the link, Yes, saves none at once (no Save press); the field is empty, Clear is gone, the page says \"Your join link will follow.\"",
    cr.status() === 200 && linkOf(OFF) === "<none>" && (await field(pk).inputValue()) === "" && await pk.locator("[data-video-clear]").count() === 0
      && (await pk.locator("[data-video-none]").innerText()).includes("Your join link will follow."));
  const back = (await api(TOFF, "GET", "/front-office/me/video")).body;
  ok("FO-3v 1b V5 fail: after clearing, the server lists no source and no choice (a booking would get no link)", back?.myMeetingLink === null && back?.sources?.length === 0 && back?.sourceChoice === null, back);
  await pk.context().close(); await p.context().close();
  ok("FO-3v 1b: no page error in any tab", errs.length === 0, errs);
} catch (e) {
  failed++; console.error("FAIL  FO-3v 1b stopped:", e);
} finally {
  rawSql(`delete from fo_video_pref where staff_id in ('${OFF}', '${OWN}')`);
  await browser.close();
}
process.exit(summary() + failed ? 1 : 0);
