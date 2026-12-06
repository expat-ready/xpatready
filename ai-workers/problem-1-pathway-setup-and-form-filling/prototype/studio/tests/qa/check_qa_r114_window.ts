// qa check for R1.114 (one platform banner, EN/FR, with a start and an end): qa's walk by screens, written by the qa lane
// when PF-114's last part (#4933) merged (5 Dec); moved here from tests/journeys/j_114.ts when the runtime lane's j_114
// (Lead 31) reached main first. It adds to j_114: the refusals (no French, end before start, overlap), a banner seen before,
// in and after its window by two firms' users, and axe/widths. On an isolated copy (own database and port, never :4400).
// Done when (CAPABILITIES R1.114): "Our staff publish one EN/FR banner with a start and end; firm users see it only in that
// window and can dismiss it". Beyond the builders' checks (check_pf114_banner.ts, check_pf114_banner_browser.ts), on the
// real clock (no fake clock): a banner scheduled a minute or two ahead, watched before, in and after its window.
//   W1  (clause 1) the Owner signs in on the console's card and reaches Banner from the menu, not by URL;
//   W2  (clause 1) fail: no French, an end before the start: refused in words on the field, nothing published;
//   W3  (clause 1) pass: publish English and French with a start and an end ahead (scheduled); underneath exactly as typed,
//       one ALLOWED audit line with the after; a second one overlapping is refused ("Another banner is active then");
//   W4  (clause 2) fail: before the start a firm user's Home shows no bar, and the API gives nothing;
//   W5  (clause 2) pass: inside the window two firm users of two firms see it, English then French;
//   W6  (clause 2) pass: one dismisses it → gone, gone after a reload and underneath (one dismissal row); the other still sees it;
//   W7  (clause 2) fail: after the end the other user's open page loses the bar without a reload, and the API gives nothing;
//   W8  wrong role: a Support member has no Banner menu entry and is refused on the API; a firm token cannot publish;
//       axe-core on the Banner page and the firm bar, no sideways scroll at 400 and 1024 px;
//   W9  the next capability's first step: the Owner opens Security settings (R1.115) from the menu.
// Sample staff and Sample firms only; US$0, no model call, live AI off. Run from prototype/:
//   zsh studio/tools/isolated.sh j114 4476 start --ttl 30 AI_LIVE=off PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local && trap 'zsh studio/tools/isolated.sh j114 4476 stop' EXIT && tsx studio/tests/qa/check_qa_r114_window.ts j114 4476
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium, type BrowserContext, type Page } from "playwright";
import { client, recorder } from "../runtime/api.ts";
import launchLib from "../../acceptance/lib/launch-options.cjs";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const NAME = process.argv[2] ?? "j114", PORT = Number(process.argv[3] ?? 4476), DBNAME = `xr_studio_${NAME}`;
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`, ZONE = "Asia/Kolkata", FIRM_KEY = "xr-staff-session";
const SHOTS = process.env.WALK_OUT ? join(process.env.WALK_OUT, "shots") : join(import.meta.dirname, "..", "..", "var", "walks", "qa_r114_window-shots"); mkdirSync(SHOTS, { recursive: true });
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => (rawSql(q) ?? "").split("\n")[0].trim();
type Ans = { status: number; body: any };   // eslint-disable-line @typescript-eslint/no-explicit-any -- API answers read loosely
const api = async (t: string | null, path: string, method = "GET", body?: unknown): Promise<Ans> => {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { "content-type": "application/json", ...(t ? { authorization: `Bearer ${t}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await r.text(); let j: unknown = null; try { j = JSON.parse(text); } catch { /* not JSON */ }
  return { status: r.status, body: j };
};
const stop = (why: string): never => { console.error(`STOP  ${why}`); process.exit(2); };
const OWNER = "ops.sample@expatready.example.com", SUPPORT = "support.sample@expatready.example.com";
const ourToken = async (email: string) => (await api(null, "/system/session/local", "POST", { email, secondStep: true })).body?.token as string ?? stop(`console sign-in refused for ${email}`);
const firmToken = async (actor: string, firmKey: string) => {
  const email = sql(`select email from platform_staff where actor_id = '${actor}'`);
  return (await api(null, "/platform/session/local", "POST", { firmKey, email, secondStep: true })).body?.token as string ?? stop(`firm sign-in refused for ${actor}`);
};

await api(null, "/session");
const tOwner = await ourToken(OWNER), tSupport = await ourToken(SUPPORT);
const tA = await firmToken("user-R", "sample-firm"), tS = await firmToken("user-S", "sample-solo");
// A clean start: end every current and scheduled banner (never deleted; End now empties their window).
{ const l = await api(tOwner, "/system/banners"); if (l.status !== 200) stop(`the banner list answered ${l.status}`);
  for (const b of [l.body.current, ...l.body.scheduled].filter(Boolean)) await api(tOwner, `/system/banners/${b.id}/end`, "POST", { expectedVersion: b.version }); }

const browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
const errors: string[] = [];
const ctx = async (width = 1440, height = 900, token?: string): Promise<BrowserContext> => {
  const c = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, reducedMotion: "reduce", locale: "en-GB", timezoneId: ZONE });
  if (token) await c.addInitScript(([k, x]) => sessionStorage.setItem(k, JSON.stringify({ token: x, expiresAt: Date.now() + 3_600_000 })), [FIRM_KEY, token] as const);
  return c;
};
const pageOf = async (c: BrowserContext) => { const p = await c.newPage(); p.on("pageerror", (e) => errors.push(String(e))); return p; };
const signIn = async (p: Page, email: string) => {
  await p.goto(`${BASE}/system`);
  await p.getByLabel("Work email").fill(email);
  await p.getByRole("button", { name: "Sign in" }).click();
  await p.getByRole("navigation", { name: "Console" }).waitFor({ timeout: 30_000 });
};
const BOX = new Intl.DateTimeFormat("sv-SE", { timeZone: ZONE, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const box = (ms: number) => BOX.format(new Date(ms)).replace(" ", "T");
const bar = (p: Page) => p.locator("[data-platform-banner]");
const home = async (p: Page) => { await p.goto(`${BASE}/home`); await p.locator("main").waitFor({ timeout: 20_000 }); await p.waitForTimeout(2500); return bar(p).count(); };
const axe = async (p: Page, include?: string) => { await p.waitForTimeout(300); let a = new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]); if (include) a = a.include(include); return (await a.analyze()).violations.map((v) => `${v.id}: ${v.nodes[0]?.target}`); };
const sideways = (p: Page) => p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const waitUntil = async (p: Page, ms: number) => { const d = ms - Date.now(); if (d > 0) await p.waitForTimeout(d); };
const RUN = Date.now().toString(36);
const EN = `Planned maintenance (qa ${RUN}). Details: https://example.com`, FR = `Maintenance prévue (qa ${RUN}) — les dossiers restent accessibles.`;
const MIN = 60_000;
// The window: from the second whole minute ahead (the boxes take minutes) for two minutes.
const START = Math.ceil((Date.now() + 75_000) / MIN) * MIN, END = START + 2 * MIN;

try {
  // ---------------------------------------------------------------------------------------------- W1 sign in, the menu
  const cO = await ctx(), po = await pageOf(cO);
  await signIn(po, OWNER);
  await po.getByRole("navigation", { name: "Console" }).getByRole("link", { name: "Banner", exact: true }).click();
  await po.locator("[data-banner-publish]").waitFor({ timeout: 20_000 });
  ok("J-114 W1 pass: the Owner signs in on the console's card and reaches Banner from the menu; \"No banner is showing\" and one Publish",
    /\/system\/banner$/.test(po.url()) && (await po.locator("[data-banner-none]").count()) === 1 && (await po.locator("[data-banner-publish]").count()) === 1, po.url());
  await po.screenshot({ path: join(SHOTS, "w1-banner-page-1440.png"), fullPage: true });

  // ---------------------------------------------------------------------------------------------- W2 refusals
  await po.locator("[data-banner-publish]").click();
  const dlg = po.getByRole("dialog"); await dlg.waitFor();
  await dlg.locator('[data-field="messageEn"]').fill(EN);
  await dlg.locator('[data-field="startAt"]').fill(box(START));
  await dlg.locator('[data-field="endAt"]').fill(box(END));
  await dlg.locator("[data-banner-send]").click();
  const noFr = await dlg.locator('[data-field="messageFr"][aria-invalid="true"]').waitFor({ timeout: 8_000 }).then(() => true, () => false);
  const noFrWords = await dlg.innerText();
  ok("J-114 W2 fail (clause 1): no French message → refused on the French field in words; nothing published",
    noFr && Number(sql(`select count(*) from plat_banner where message_en = '${EN.replace(/'/g, "''")}'`)) === 0, { noFr, words: noFrWords.slice(0, 400) });
  await dlg.locator('[data-field="messageFr"]').fill(FR);
  await dlg.locator('[data-field="endAt"]').fill(box(START - 10 * MIN));
  await dlg.locator("[data-banner-send]").click();
  const badEnd = await dlg.locator('[data-field="endAt"][aria-invalid="true"]').waitFor({ timeout: 8_000 }).then(() => true, () => false);
  ok("J-114 W2 fail (clause 1): an end before the start → refused on the end field in words; nothing published",
    badEnd && Number(sql(`select count(*) from plat_banner where message_en = '${EN.replace(/'/g, "''")}'`)) === 0, { badEnd, words: (await dlg.innerText()).slice(0, 400) });
  await po.screenshot({ path: join(SHOTS, "w2-refused-end.png") });

  // ---------------------------------------------------------------------------------------------- W3 publish ahead
  await dlg.locator('[data-field="endAt"]').fill(box(END));
  await dlg.locator('[data-field="reason"]').fill("Sample: maintenance notice (qa)");
  await dlg.locator("[data-banner-send]").click();
  const scheduled = await po.locator('[data-banner="scheduled"]').waitFor({ timeout: 15_000 }).then(() => true, () => false);
  const row = sql(`select message_en || '|' || message_fr || '|' || extract(epoch from start_at)::bigint || '|' || extract(epoch from end_at)::bigint || '|' || id from plat_banner where message_en = '${EN.replace(/'/g, "''")}'`).split("|");
  const id = row[4] ?? "";
  const audit = Number(sql(`select count(*) from plat_system_audit where outcome = 'ALLOWED' and target::text like '%${id}%'`));
  const auditAfter = sql(`select target::text from plat_system_audit where outcome = 'ALLOWED' and target::text like '%${id}%' limit 1`);
  ok("J-114 W3 pass (clause 1, SA-12-23, SA-12-25): the banner is listed as scheduled; underneath English, French, start and end exactly as typed; one ALLOWED audit line with the after",
    scheduled && row[0] === EN && row[1] === FR && Number(row[2]) * 1000 === START && Number(row[3]) * 1000 === END && audit === 1 && auditAfter.includes('"after"'),
    { scheduled, row: row.slice(0, 4), want: [START / 1000, END / 1000], audit });
  await po.screenshot({ path: join(SHOTS, "w3-scheduled-1440.png"), fullPage: true });
  // A second banner overlapping it
  await po.locator("[data-banner-publish]").click(); await dlg.waitFor();
  await dlg.locator('[data-field="messageEn"]').fill("Second notice (qa)."); await dlg.locator('[data-field="messageFr"]').fill("Deuxième avis (qa).");
  await dlg.locator('[data-field="startAt"]').fill(box(START + MIN)); await dlg.locator('[data-field="endAt"]').fill(box(END + 10 * MIN));
  await dlg.locator("[data-banner-send]").click();
  const overlap = await dlg.locator("[data-banner-show-it]").waitFor({ timeout: 10_000 }).then(() => true, () => false);
  const overlapWords = await dlg.innerText();
  ok("J-114 W3 fail (one at a time, SA-12 §3.8): a second banner overlapping it → \"Another banner is active then\" and Show it; nothing published",
    overlap && overlapWords.includes("Another banner is active then") && Number(sql(`select count(*) from plat_banner where message_en = 'Second notice (qa).'`)) === 0, { overlap });
  await dlg.getByRole("button", { name: "Cancel" }).click(); po.once("dialog", (d) => void d.accept());
  await dlg.waitFor({ state: "detached", timeout: 5_000 }).catch(() => {});

  // ---------------------------------------------------------------------------------------------- W4 before the window
  const cA = await ctx(1440, 900, tA), pa = await pageOf(cA), cS = await ctx(1024, 768, tS), ps = await pageOf(cS);
  const beforeA = Date.now() < START ? await home(pa) : -1;
  const apiBefore = await api(tA, "/platform/banner");
  ok("J-114 W4 fail (clause 2): before the start the firm user's Home shows no bar and the API gives nothing",
    Date.now() < START && beforeA === 0 && apiBefore.status === 200 && apiBefore.body?.banner === null, { beforeA, api: apiBefore.status, banner: apiBefore.body?.banner, leftMs: START - Date.now() });

  // ---------------------------------------------------------------------------------------------- W5 inside the window
  await waitUntil(pa, START + 3_000);
  const inA = await home(pa), inS = await home(ps);
  const t = { en: await pa.locator("[data-platform-banner-en]").innerText().catch(() => ""), fr: await pa.locator("[data-platform-banner-fr]").innerText().catch(() => ""),
    frLang: await pa.locator("[data-platform-banner-fr]").getAttribute("lang").catch(() => null), links: await bar(pa).locator("a").count(),
    enFirst: await bar(pa).evaluate((b) => { const e = b.querySelector("[data-platform-banner-en]"), f = b.querySelector("[data-platform-banner-fr]"); return !!e && !!f && !!(e.compareDocumentPosition(f) & Node.DOCUMENT_POSITION_FOLLOWING); }).catch(() => false) };
  ok("J-114 W5 pass (clause 2): inside the window a user of Sample firm and one of Sample solo both see it, English then French (lang=fr), the web address as text",
    inA === 1 && inS === 1 && t.en === EN && t.fr === FR && t.frLang === "fr" && t.links === 0 && t.enFirst, { inA, inS, ...t });
  await pa.screenshot({ path: join(SHOTS, "w5-firm-home-1440.png") });

  // ---------------------------------------------------------------------------------------------- W6 dismiss
  await bar(pa).locator("[data-platform-banner-dismiss]").click();
  const gone = await bar(pa).waitFor({ state: "detached", timeout: 10_000 }).then(() => true, () => false);
  await pa.waitForTimeout(1000);
  const afterReload = await home(pa);
  const apiA = await api(tA, "/platform/banner"), apiS = await api(tS, "/platform/banner");
  const rows = Number(sql(`select count(*) from plat_banner_dismissal where banner_id = '${id}'`));
  const stillS = await home(ps);
  ok("J-114 W6 pass (clause 2): Dismiss → gone, still gone after a reload and on the API for that person (one dismissal row); the other firm's user still sees it",
    gone && afterReload === 0 && apiA.body?.banner === null && rows === 1 && stillS === 1 && apiS.body?.banner?.id === id, { gone, afterReload, apiA: apiA.body?.banner, rows, stillS });

  // ---------------------------------------------------------------------------------------------- W7 after the window
  await waitUntil(ps, END + 8_000);
  const openPage = await bar(ps).count();
  const apiAfter = await api(tS, "/platform/banner");
  ok("J-114 W7 fail (clause 2): after the end the other user's open page has lost the bar without a reload, and the API gives nothing",
    openPage === 0 && apiAfter.body?.banner === null, { openPage, banner: apiAfter.body?.banner });
  await ps.screenshot({ path: join(SHOTS, "w7-after-end-1024.png") });
  await po.reload(); await po.locator("[data-banner-publish]").waitFor({ timeout: 20_000 });
  ok("J-114 W7 pass: the console shows nothing current or scheduled, the banner in History", (await po.locator("[data-banner-none]").count()) === 1 && (await po.locator("[data-banner-history-row]").count()) >= 1);

  // ---------------------------------------------------------------------------------------------- W8 wrong role, widths, axe
  const cSup = await ctx(1024, 768), psup = await pageOf(cSup);
  await signIn(psup, SUPPORT);
  const menu = await psup.getByRole("navigation", { name: "Console" }).getByRole("link").allInnerTexts();
  const supPost = await api(tSupport, "/system/banners", "POST", { messageEn: "x", messageFr: "x", startAt: new Date(Date.now() + 3600_000).toISOString(), endAt: new Date(Date.now() + 7200_000).toISOString() });
  const firmPost = await api(tA, "/system/banners", "POST", { messageEn: "x", messageFr: "x", startAt: new Date(Date.now() + 3600_000).toISOString(), endAt: new Date(Date.now() + 7200_000).toISOString() });
  ok("J-114 W8 fail (SA-07 Appendix A, Owner only): a Support member has no Banner menu entry and is refused on the API in words (403); a firm token cannot publish (401/403)",
    !menu.includes("Banner") && supPost.status === 403 && !!supPost.body?.detail && [401, 403].includes(firmPost.status), { menu, sup: supPost.status, words: supPost.body?.detail, firm: firmPost.status });
  await cSup.close();
  const pub = await api(tOwner, "/system/banners", "POST", { messageEn: "Axe check (qa).", messageFr: "Vérification (qa).", startAt: new Date().toISOString(), endAt: new Date(Date.now() + 10 * MIN).toISOString(), severity: "warning" });
  await po.reload(); await po.locator('[data-banner="current"]').waitFor({ timeout: 15_000 }).catch(() => {});
  for (const [w, h] of [[400, 860], [1024, 768]] as const) {
    await po.setViewportSize({ width: w, height: h }); await pa.setViewportSize({ width: w, height: h });
    const axP = await axe(po); const s1 = await sideways(po);
    await home(pa); const axF = await axe(pa, "[data-platform-banner]"); const s2 = await sideways(pa);
    await pa.screenshot({ path: join(SHOTS, `w8-firm-warning-${w}.png`) });
    ok(`J-114 W8 pass: at ${w} px the Banner page and a firm page with a Warning bar: no sideways scroll, axe-core clean`, pub.status === 201 && s1 <= 1 && s2 <= 1 && axP.length === 0 && axF.length === 0, { pub: pub.status, s1, s2, axP, axF });
  }
  if (pub.body?.id) await api(tOwner, `/system/banners/${pub.body.id}/end`, "POST", { expectedVersion: pub.body.version });

  // ---------------------------------------------------------------------------------------------- W9 next capability
  await po.setViewportSize({ width: 1440, height: 900 });
  await po.getByRole("navigation", { name: "Console" }).getByRole("link", { name: "Security settings" }).click();
  const sec = await po.locator("[data-security-page]").waitFor({ timeout: 20_000 }).then(() => true, () => false);
  ok("J-114 W9 (next step): the Owner opens Security settings (R1.115's first step) from the menu and it loads", sec && /\/system\/security/.test(po.url()), po.url());
  ok("J-114 no page errors in the browser", errors.length === 0, errors.slice(0, 3));
  await cO.close(); await cA.close(); await cS.close();
} finally {
  await browser.close();
}
process.exit(summary() ? 1 : 0);
