// J-114 (map row 114, R1.114: one platform banner, in English and French, with a start and an end), qa's gate A walk by
// screens, written by the runtime lane for Lead 31 (5 Dec; P-339, qa's question on #5219, option (b)) after PF-114 parts 1
// and 2 merged (#4933). On an isolated copy (own database and port, never :4400), on the app's real clock (the builders'
// packs check_pf114_banner.ts and check_pf114_banner_browser.ts cover the fake clock and the edge cases).
// Done when (CAPABILITIES R1.114): "Our staff publish one EN/FR banner with a start and end; firm users see it only in that
// window and can dismiss it". The Lead's brief (Lead 31) adds: End now removes it; a non-permitted person is refused in words.
//   W1 (publish): the Platform Owner signs in on the console's card, opens Banner from the menu, and publishes a banner
//      (both messages, a start now and an end about 2-3 minutes ahead) and a second one scheduled 20 minutes ahead, each
//      in the page's dialog; one ALLOWED audit line each, with before and after.
//   W2 (inside the window, both languages): a firm user with an English browser and one with a French browser each see
//      the current banner on their Home: the English message marked lang="en", then the French one marked lang="fr". The
//      bar shows both languages whatever the browser's language (PF-114 part 2: there is no per-user language choice); the
//      scheduled one (before its start) is not shown. The French-browser user dismisses it: gone, still gone on a reload,
//      one dismissal row on the server; the other user still sees it.
//   W3 (outside the window: after the end): the English user's open page, showing the bar with the end still ahead, drops
//      it by itself past the end, and a reload shows none; the server answers no banner (the mutation: a read that ignores the end fails here).
//   W4 (End now): a third banner (now to +10 minutes) shows on the firm page; the Owner presses End now in the page; the
//      firm user's next page (an in-app link) shows no bar; the API answers no banner; one ALLOWED end line.
//   W5 (refused in words): a Support member (no Owner role) has no Banner menu entry and reads the no-permission words
//      at /system/banner; a direct publish is 403 MISSING_PERMISSION in words, audited REFUSED; a firm token is refused
//      (401 or 403, in words); nothing written.
// Sample staff and Sample firms only; US$0, no model call, live AI off. Run from prototype/:
//   zsh studio/tools/isolated.sh j114 4499 start --ttl 30 AI_LIVE=off PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local && trap 'zsh studio/tools/isolated.sh j114 4499 stop' EXIT && tsx studio/tests/journeys/j_114.ts j114 4499
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium, type BrowserContext, type Page } from "playwright";
import { client, recorder } from "../runtime/api.ts";
import { COPY } from "../../web/src/modules/system/banner-contract.ts";
import launchLib from "../../acceptance/lib/launch-options.cjs";

const NAME = process.argv[2] ?? "j114", PORT = Number(process.argv[3] ?? 4499), DBNAME = `xr_studio_${NAME}`, BASE = `http://localhost:${PORT}`;
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const SHOTS = process.env.WALK_OUT ? join(process.env.WALK_OUT, "shots") : join(import.meta.dirname, "..", "..", "var", "walks", "j_114-shots"); mkdirSync(SHOTS, { recursive: true });
const { ok, summary } = recorder();
const { sql: rawSql, until } = client(PORT, DBNAME);
const sql = (q: string) => (rawSql(q) ?? "").split("\n")[0].trim();
type Ans = { status: number; body: any };   // eslint-disable-line @typescript-eslint/no-explicit-any -- answers read loosely, as the other journeys
const api = async (t: string | null, path: string, method = "GET", body?: unknown): Promise<Ans> => {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { "content-type": "application/json", ...(t ? { authorization: `Bearer ${t}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await r.text(); let j: unknown = null; try { j = JSON.parse(text); } catch { /* not JSON */ }
  return { status: r.status, body: j };
};
const stop = (why: string): never => { console.error(`STOP  ${why}`); process.exit(2); };
const S = "/system/banners", F = "/platform/banner", RUN = Date.now().toString(36), MIN = 60_000;

// ------------------------------------------------------------------------------------------------ setup (Sample)
await until(async () => (await api(null, "/health").catch(() => ({ status: 0 }))).status === 200, 90_000);
const seedStaff = (email: string, name: string, role: string) => sql(`with s as (insert into plat_system_staff (id, email, display_name) values (gen_random_uuid(), '${email}', '${name}') on conflict (email) do update set display_name = excluded.display_name returning id)
  insert into plat_system_role_grant (id, staff_id, role_code) select gen_random_uuid(), id, '${role}' from s where not exists (select 1 from plat_system_role_grant g where g.staff_id = s.id) returning staff_id`);
const OWNER = "owner.j114@expatready.example.com", SUPPORT = "support.j114@expatready.example.com";
seedStaff(OWNER, "Owner (Sample)", "platform-owner");
seedStaff(SUPPORT, "Support (Sample)", "platform-support");
const ourToken = async (email: string) => ((await api(null, "/system/session/local", "POST", { email, secondStep: true })).body?.token as string | undefined) ?? stop(`our sign-in refused for ${email}`);
const firmToken = async (actorId: string) => ((await api(null, "/platform/session/local", "POST", { firmKey: "sample-firm", actorId, secondStep: true })).body?.token as string | undefined) ?? stop(`firm sign-in refused for ${actorId}`);
const tOwner = await ourToken(OWNER), tSup = await ourToken(SUPPORT);
const tR = await firmToken("user-R"), tT = await firmToken("user-T");
const ownerId = sql(`select id from plat_system_staff where email = '${OWNER}'`), supId = sql(`select id from plat_system_staff where email = '${SUPPORT}'`);
// A clean start: end every current and scheduled banner (banners are never deleted; End now empties their window).
const endAll = async () => { const l = await api(tOwner, S); if (l.status !== 200) stop(`the banner list answered ${l.status}`); for (const b of [l.body.current, ...l.body.scheduled].filter(Boolean)) await api(tOwner, `${S}/${b.id}/end`, "POST", { expectedVersion: b.version, reason: "Sample: j_114 clean start" }); };
await endAll();
const lines = (outcome: string, route: string, staffId: string) => Number(sql(`select count(*) from plat_system_audit where outcome = '${outcome}' and method <> 'GET' and route = '/api${route}' and staff_id = '${staffId}'`));
const firmRead = async (t: string) => (await api(t, F)).body?.banner ?? null;

const browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
const errors: string[] = [];
const ctx = async (locale = "en-GB"): Promise<BrowserContext> => browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "light", reducedMotion: "reduce", deviceScaleFactor: 1, timezoneId: "UTC", locale });
const firmCtx = async (token: string, locale: string) => {
  const c = await ctx(locale);
  await c.addInitScript(([x]) => sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: x, expiresAt: Date.now() + 3_600_000 })), [token] as const);
  return c;
};
const page = async (c: BrowserContext) => { const p = await c.newPage(); p.on("pageerror", (e) => errors.push(String(e))); return p; };
/** The console's sign-in card, as a person (the stand-in identity), then the menu. */
const signIn = async (p: Page, email: string) => {
  await p.goto(`${BASE}/system`);
  await p.getByLabel("Work email").fill(email);
  await p.getByRole("button", { name: "Sign in", exact: true }).click();
  await p.getByRole("navigation", { name: "Console" }).waitFor({ timeout: 30_000 });
};
/** A datetime-local value in UTC (the browser's zone here), to the minute, as a person picks it. */
const box = (ms: number) => new Date(ms).toISOString().slice(0, 16);
const bar = (p: Page) => p.locator("[data-platform-banner]");
/** The page's own banner read (GET /api/platform/banner): resolves to its answer's banner (null for none); a missing read fails the wait. */
const nextRead = (p: Page) => p.waitForResponse((q) => q.url().endsWith("/api/platform/banner") && q.request().method() === "GET", { timeout: 20_000 }).then(async (q) => ((await q.json()) as { banner: unknown }).banner);
/** Two animation frames: the answer has been drawn. */
const drawn = (p: Page) => p.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))));
const firmSees = async (p: Page, path: string) => { await p.goto(`${BASE}${path}`); await p.locator("main").waitFor({ timeout: 20_000 }); return bar(p).first().waitFor({ timeout: 10_000 }).then(() => true, () => false); };
const publishInPage = async (p: Page, en: string, fr: string, startMs: number, endMs: number) => {
  await p.locator("[data-banner-publish]").click();
  const dlg = p.getByRole("dialog"); await dlg.waitFor({ timeout: 10_000 });
  await dlg.locator('[data-field="messageEn"]').fill(en);
  await dlg.locator('[data-field="messageFr"]').fill(fr);
  await dlg.locator('[data-field="startAt"]').fill(box(startMs));
  await dlg.locator('[data-field="endAt"]').fill(box(endMs));
  await dlg.locator("[data-banner-send]").click();
  return dlg.waitFor({ state: "detached", timeout: 15_000 }).then(() => true, () => false);
};

try {
  // ------------------------------------------------------------------------------------------------ W1 publish by screens
  const cO = await ctx(), po = await page(cO);
  await signIn(po, OWNER);
  await po.getByRole("navigation", { name: "Console" }).getByRole("link", { name: "Banner", exact: true }).click();
  const none = await po.locator("[data-banner-none]").innerText({ timeout: 20_000 }).catch(() => "");
  ok("J-114 W1 pass: the Owner signs in on the console's card, opens Banner from the menu, reads \"No banner is showing\"", none === COPY.none && /\/system\/banner$/.test(po.url()), { none, url: po.url() });

  const EN = `Planned maintenance tonight (Sample ${RUN}).`, FR = `Maintenance prévue ce soir (Sample ${RUN}).`;
  const t0 = Date.now();
  const pubA = await publishInPage(po, EN, FR, t0, t0 + 3 * MIN);   // the end box is to the minute: 2 to 3 minutes ahead
  const curA = po.locator('[data-banner="current"]');
  const shownA = await curA.waitFor({ timeout: 15_000 }).then(() => true, () => false);
  const ENB = `Scheduled notice (Sample ${RUN}).`, FRB = `Avis programmé (Sample ${RUN}).`;
  const pubB = await publishInPage(po, ENB, FRB, t0 + 20 * MIN, t0 + 40 * MIN);
  const listed = (await api(tOwner, S)).body;
  const A = listed?.current, B = listed?.scheduled?.find((b: { messageEn: string }) => b.messageEn === ENB);
  await po.screenshot({ path: join(SHOTS, "w1-owner-1440.png"), fullPage: true });
  const pubLine = sql(`select target::text from plat_system_audit where outcome = 'ALLOWED' and route = '/api${S}' and staff_id = '${ownerId}' and target->>'banner' = '${A?.id ?? ""}'`);
  ok("J-114 W1 pass: the Owner publishes a banner (start now, end 2-3 minutes ahead) and a second one 20 minutes ahead in the page's dialog: one current with both messages, one scheduled; one ALLOWED audit line each, with before and after",
    pubA && pubB && shownA && A?.messageEn === EN && A?.messageFr === FR && B?.status === "scheduled" && lines("ALLOWED", S, ownerId) === 2 && pubLine.includes('"before"') && pubLine.includes('"after"') && pubLine.includes(FR),
    { pubA, pubB, shownA, A: A?.id, B: B?.status, allowed: lines("ALLOWED", S, ownerId), pubLine: pubLine.slice(0, 300) });
  const endA = Date.parse(A?.endAt ?? "0");
  ok("J-114 W1: the first banner's end is after now and within 3 minutes (the window this walk waits out)", endA > Date.now() && endA - t0 <= 3 * MIN + 1000, { endAt: A?.endAt });

  // ------------------------------------------------------------------------------------------------ W2 inside the window
  const cEn = await firmCtx(tR, "en-GB"), pEn = await page(cEn);
  const cFr = await firmCtx(tT, "fr-CA"), pFr = await page(cFr);
  const enSees = await firmSees(pEn, "/home"), frSees = await firmSees(pFr, "/home");
  const words = async (p: Page) => ({ en: await p.locator("[data-platform-banner-en]").innerText().catch(() => ""), enLang: await p.locator("[data-platform-banner-en]").getAttribute("lang").catch(() => null),
    fr: await p.locator("[data-platform-banner-fr]").innerText().catch(() => ""), frLang: await p.locator("[data-platform-banner-fr]").getAttribute("lang").catch(() => null),
    enFirst: await p.evaluate(() => { const e = document.querySelector("[data-platform-banner-en]"), f = document.querySelector("[data-platform-banner-fr]"); return !!e && !!f && !!(e.compareDocumentPosition(f) & Node.DOCUMENT_POSITION_FOLLOWING); }),
    bars: await bar(p).count(), scheduled: (await p.locator("main").innerText()).includes(ENB) });
  const wEn = await words(pEn), wFr = await words(pFr);
  await pEn.screenshot({ path: join(SHOTS, "w2-firm-en-1440.png") }); await pFr.screenshot({ path: join(SHOTS, "w2-firm-fr-1440.png") });
  const inLang = (w: typeof wEn) => w.en === EN && w.enLang === "en" && w.fr === FR && w.frLang === "fr" && w.enFirst && w.bars === 1;
  ok("J-114 W2 pass: inside the window a firm user with an English browser sees one bar: the English message (lang=\"en\"), then the French one (lang=\"fr\")", enSees && inLang(wEn), wEn);
  ok("J-114 W2 pass: a second firm user with a French browser (fr-CA) sees the same bar: both languages whatever the browser's language, each marked with its lang", frSees && inLang(wFr), wFr);
  const apiNow = await firmRead(tR);
  ok("J-114 W2 fail (before its start): the banner scheduled 20 minutes ahead shows on neither page and the firm read answers only the current one",
    !wEn.scheduled && !wFr.scheduled && apiNow?.id === A?.id, { en: wEn.scheduled, fr: wFr.scheduled, api: apiNow?.id });
  // Dismiss (the capability's "can dismiss it"): by the button on the bar, as a person.
  await bar(pFr).locator("[data-platform-banner-dismiss]").click();
  const dismissed = await bar(pFr).waitFor({ state: "detached", timeout: 10_000 }).then(() => true, () => false);
  const reread = nextRead(pFr);
  await pFr.reload(); const readFr = await reread; await pFr.locator("main").waitFor(); await drawn(pFr);
  const afterReloadFr = readFr === null ? await bar(pFr).count() : -1, rows = Number(sql(`select count(*) from plat_banner_dismissal where banner_id = '${A?.id ?? ""}'`));
  const frRead = await firmRead(tT), enRead = await firmRead(tR);
  ok("J-114 W2 pass (can dismiss it): the French-browser user presses Dismiss → the bar leaves, stays gone after a reload (the page's read answered), one dismissal row on the server; the English-browser user still gets it",
    dismissed && afterReloadFr === 0 && rows === 1 && frRead === null && enRead?.id === A?.id, { dismissed, afterReloadFr, rows, frRead: frRead?.id ?? null, enRead: enRead?.id ?? null });

  // ------------------------------------------------------------------------------------------------ W3 after the end
  // The open English page stays open: the bar leaves by itself at the end (it asks the server then), with no reload.
  const openShown = await firmSees(pEn, "/home"), margin = endA - Date.now();
  if (!openShown || margin <= 5_000) stop(`W3 cannot prove the open page's end timer: bar shown ${openShown}, ${Math.round(margin / 1000)} s before the end (needs more than 5 s)`);
  const waitMs = Math.max(endA - Date.now(), 0) + 8_000;
  console.log(`(waiting ${Math.round(waitMs / 1000)} s for the first banner's end, ${A?.endAt})`);
  await pEn.waitForTimeout(waitMs);
  const openGone = await bar(pEn).count();
  const reread3 = nextRead(pEn);
  await pEn.reload(); const read3 = await reread3; await pEn.locator("main").waitFor(); await drawn(pEn);
  const reloadGone = read3 === null ? await bar(pEn).count() : -1;
  const afterEnd = await firmRead(tR), afterEndT = await firmRead(tT);
  await pEn.screenshot({ path: join(SHOTS, "w3-firm-after-end-1440.png") });
  ok("J-114 W3 fail (after its end): the open page that showed the bar with the end ahead has dropped the bar with no reload, a reloaded page shows none, and the firm read answers no banner for both users",
    openGone === 0 && reloadGone === 0 && afterEnd === null && afterEndT === null, { openGone, reloadGone, afterEnd: afterEnd?.id ?? null, afterEndT: afterEndT?.id ?? null });
  await po.reload(); await po.locator("[data-banner-none]").waitFor({ timeout: 15_000 }).catch(() => {});
  const histA = await po.locator("[data-banner-history-row]").filter({ hasText: EN }).count();
  ok("J-114 W3 pass: the Owner's page reads \"No banner is showing\" again, the first banner in History and the scheduled one still scheduled",
    (await po.locator("[data-banner-none]").count()) === 1 && histA === 1 && (await po.locator('[data-banner="scheduled"]').count()) === 1, { histA });

  // ------------------------------------------------------------------------------------------------ W4 End now
  const EN3 = `Short notice (Sample ${RUN}).`, FR3 = `Avis bref (Sample ${RUN}).`;
  const t3 = Date.now();
  const pub3 = await publishInPage(po, EN3, FR3, t3, t3 + 10 * MIN);
  const cur3 = await po.locator('[data-banner="current"]').waitFor({ timeout: 15_000 }).then(() => true, () => false);
  const sees3 = await firmSees(pEn, "/home");
  const text3 = await pEn.locator("[data-platform-banner-fr]").innerText().catch(() => "");
  ok("J-114 W4 pass: a third banner (now to +10 minutes) published in the page shows on the firm user's Home, French included", pub3 && cur3 && sees3 && text3 === FR3, { pub3, cur3, sees3, text3 });
  const endBefore = lines("ALLOWED", `${S}/:id/end`, ownerId);
  await po.locator('[data-banner-end="current"]').click();
  await po.locator("[data-banner-end-send]").click();
  const ended = await po.locator("[data-banner-none]").waitFor({ timeout: 15_000 }).then(() => true, () => false);
  await po.screenshot({ path: join(SHOTS, "w4-owner-ended-1440.png"), fullPage: true });
  // The firm page that showed it, then an in-app link: the next page shows no bar (read again on each page).
  const reread4 = nextRead(pEn);
  await pEn.getByRole("navigation").getByRole("link", { name: "Tasks", exact: true }).first().click();
  await pEn.waitForURL(/\/tasks/, { timeout: 15_000 }); const read4 = await reread4; await pEn.locator("main").waitFor();
  const left = await bar(pEn).waitFor({ state: "detached", timeout: 10_000 }).then(() => true, () => false);
  const nextPage = read4 === null && left ? await bar(pEn).count() : -1, apiEnded = await firmRead(tR);
  ok("J-114 W4 pass: End now in the Owner's page → \"No banner is showing\"; the firm user's next page (Tasks, by the menu) shows no bar and the firm read answers none; one ALLOWED end line",
    ended && nextPage === 0 && apiEnded === null && lines("ALLOWED", `${S}/:id/end`, ownerId) === endBefore + 1 && /\/tasks/.test(pEn.url()), { ended, nextPage, apiEnded: apiEnded?.id ?? null, url: pEn.url() });

  // ------------------------------------------------------------------------------------------------ W5 refused in words
  const cS = await ctx(), ps = await page(cS);
  await signIn(ps, SUPPORT);
  const menu = await ps.getByRole("navigation", { name: "Console" }).getByRole("link").allInnerTexts().catch(() => [] as string[]);
  await ps.goto(`${BASE}/system/banner`);
  const notYours = await ps.locator('[data-not-yours="/system/banner"]').innerText({ timeout: 15_000 }).catch(() => "");
  await ps.screenshot({ path: join(SHOTS, "w5-support-1440.png"), fullPage: true });
  ok("J-114 W5 fail: a Support member has no Banner menu entry, reads the no-permission words at /system/banner and sees no Publish",
    !menu.includes("Banner") && notYours === COPY.notYours && (await ps.locator("[data-banner-publish]").count()) === 0, { menu, notYours });
  const count0 = Number(sql(`select count(*) from plat_banner`)), refused0 = lines("REFUSED", S, supId);
  const body = { messageEn: "Not mine.", messageFr: "Pas à moi.", startAt: new Date(Date.now() + 60 * MIN).toISOString(), endAt: new Date(Date.now() + 70 * MIN).toISOString() };
  const supPost = await api(tSup, S, "POST", body), firmPost = await api(tR, S, "POST", body);
  ok("J-114 W5 fail: a Support member's direct publish → 403 MISSING_PERMISSION with words, one REFUSED audit line; a firm user's token → 401 or 403 with words; no banner written",
    supPost.status === 403 && supPost.body?.code === "MISSING_PERMISSION" && !!supPost.body?.detail && lines("REFUSED", S, supId) === refused0 + 1
    && [401, 403].includes(firmPost.status) && !!(firmPost.body?.detail ?? firmPost.body?.title) && Number(sql(`select count(*) from plat_banner`)) === count0,
    { sup: [supPost.status, supPost.body?.code, supPost.body?.detail], firm: [firmPost.status, firmPost.body?.detail ?? firmPost.body?.title], refused: lines("REFUSED", S, supId) - refused0 });

  // Leave nothing current or scheduled for the next run.
  if (B?.id) await api(tOwner, `${S}/${B.id}/end`, "POST", { expectedVersion: B.version, reason: "Sample: j_114 tidy" });
  await endAll();
  ok("J-114 no page errors in the browser", errors.length === 0, errors.slice(0, 3));
} finally {
  await browser.close();
}
process.exit(summary() ? 1 : 0);
