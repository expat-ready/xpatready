// PF-114 part 2 (R1.114; concept-part2 §6; SA-12-23): the platform banner on screen, walked like a person in a browser on
// an isolated copy (never :4400). The row's Done when, part 2, and the challenge's steps:
//   B1  the Owner publishes a Warning banner (Advanced opened, keyboard to the dialog) → a firm user's page shows both
//       messages, the ▲ icon and the word "Warning:", French with lang="fr"; a web address in it is text, never a link;
//       the bar is also on Sales (/front-office/leads) and the case area (/cases) (challenge B1)
//   B2  the firm user dismisses it → gone, focus on <main> (never <body>); gone after reload and in a second browser
//       (the server keeps it); fail: a second user of the firm and a user of another firm still see it
//   B3  fail: a second banner overlapping the first → the overlap words on the window fields and "Show it", which takes
//       the focus to the banner in the way; fail: an edit on a version changed meanwhile → the stale words, fields reloaded
//   B4  End now in the page → nothing showing; an Info, non-dismissible banner then publishes: the firm bar shows "i",
//       no "Warning:" and no Dismiss (fail for B1's icon); its end moved later while a firm page is open keeps the bar past
//       the old end (the page asks the server at the end, never its own clock: challenge M3)
//   B5  fail: a Support member (no Owner role) has no Banner menu entry and reads the no-key words at /system/banner
//   B6  keyboard only (Publish, the dialog, Advanced, Escape; Dismiss); axe-core WCAG 2.2 A/AA clean at 1024 and 1440
//       on the page, the open dialog and the firm bar; 375 px: Dismiss at least 44 px high; 200 % zoom (720 px CSS
//       viewport): no sideways scroll with the dialog open and on the firm page; no page error
// Sample staff and Sample firms only; US$0, no model call; live AI off. Run from prototype/:
//   zsh studio/tools/isolated.sh pf114b 4471 start AI_LIVE=off PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local && tsx studio/tests/check_pf114_banner_browser.ts 4471 xr_studio_pf114b
// (the form run-suites.sh reads; it starts and stops the copy itself. By hand, stop it after: isolated.sh pf114b 4471 stop)
import { createRequire } from "node:module";
import { chromium, type Browser, type BrowserContext, type Page } from "playwright";
import { client, recorder } from "./runtime/api.ts";
import { SESSION_KEY } from "../web/src/modules/system/contract.ts";
import { COPY } from "../web/src/modules/system/banner-contract.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
import { answerConfirm } from "./lib/confirm-dialog.ts";   // IR-15: the app's own confirm dialog
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const [PORT, DBNAME] = [Number(process.argv[2] ?? 4471), process.argv[3] ?? "xr_studio_pf114b"];
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`, FIRM_KEY = "xr-staff-session", ZONE = "Asia/Kolkata";
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => (rawSql(q) ?? "").split("\n")[0].trim();
const api = async (method: string, path: string, token: string, body?: unknown) => {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { authorization: `Bearer ${token}`, ...(body === undefined ? {} : { "content-type": "application/json" }) }, body: body === undefined ? undefined : JSON.stringify(body) });
  return { status: r.status, body: await r.json().catch(() => null) };
};
const post = async (path: string, body: unknown) => (await fetch(`${BASE}/api${path}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) })).json().catch(() => null);
const ourToken = async (email: string) => {
  const b = await post("/system/session/local", { email, secondStep: true });
  if (!b?.token) { console.error(`STOP  our sign-in refused for ${email} (PLATFORM_SYSTEM_IDENTITY=local): ${JSON.stringify(b).slice(0, 300)}`); process.exit(2); }
  return b.token as string;
};
const firmToken = async (actor: string, firmKey: string) => {
  const email = sql(`select email from platform_staff where actor_id = '${actor}'`);
  const b = await post("/platform/session/local", { firmKey, email, secondStep: true });
  if (!b?.token) { console.error(`STOP  firm sign-in refused for ${actor} (PLATFORM_IDENTITY=local): ${JSON.stringify(b).slice(0, 300)}`); process.exit(2); }
  return b.token as string;
};
const tOwner = await ourToken("ops.sample@expatready.example.com"), tSupport = await ourToken("support.sample@expatready.example.com");
const tA = await firmToken("user-R", "sample-firm"), tB = await firmToken("user-T", "sample-firm"), tSolo = await firmToken("user-S", "sample-solo");

// A clean start: end every current and scheduled banner (banners are never deleted; End now empties their window).
{
  const l = await api("GET", "/system/banners", tOwner);
  if (l.status !== 200) { console.error(`STOP  the banner list answered ${l.status}: ${JSON.stringify(l.body).slice(0, 300)}`); process.exit(2); }
  for (const b of [l.body.current, ...l.body.scheduled].filter(Boolean)) await api("POST", `/system/banners/${b.id}/end`, tOwner, { expectedVersion: b.version });
}

const browser: Browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
const errors: string[] = [];
const as = async (key: string, token: string, width = 1440, height = 900): Promise<BrowserContext> => {
  const c = await browser.newContext({ viewport: { width, height }, colorScheme: "light", reducedMotion: "reduce", deviceScaleFactor: 1, timezoneId: ZONE });
  await c.addInitScript(([k, x]) => sessionStorage.setItem(k, JSON.stringify({ token: x, expiresAt: Date.now() + 3_600_000 })), [key, token] as const);
  return c;
};
const page = async (c: BrowserContext) => { const p = await c.newPage(); p.on("pageerror", (e) => errors.push(String(e))); return p; };
/** The datetime-local value for a moment, in the context's zone (as the page's localBox). */
const BOX = new Intl.DateTimeFormat("sv-SE", { timeZone: ZONE, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const box = async (_p: Page, ms: number) => BOX.format(new Date(ms)).replace(" ", "T");
const axe = async (p: Page, include?: string) => { let a = new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]); if (include) a = a.include(include); return (await a.analyze()).violations.map((v) => `${v.id}: ${v.nodes.length}`); };
const bar = (p: Page) => p.locator("[data-platform-banner]");
const firmSees = async (p: Page, path: string) => { await p.goto(`${BASE}${path}`); return bar(p).first().waitFor({ timeout: 15_000 }).then(() => true, () => false); };
const noSideScroll = (p: Page) => p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1);
const H = 3_600_000;

try {
  // ------------------------------------------------------------------------------------------------ B1 publish, firm sees
  const cO = await as(SESSION_KEY, tOwner), po = await page(cO);
  await po.goto(`${BASE}/system/banner`);
  const none = await po.locator("[data-banner-none]").innerText({ timeout: 15_000 }).catch(() => "");
  ok("B1 pass: the Owner's Banner page opens with \"No banner is showing\" and one Publish button", none === COPY.none && (await po.locator("[data-banner-publish]").count()) === 1, none);
  // Keyboard: Tab to Publish, Enter opens the dialog with the focus inside it.
  await po.locator("[data-banner-publish]").focus(); await po.keyboard.press("Enter");
  const dlg = po.getByRole("dialog");
  await dlg.waitFor({ timeout: 10_000 });
  const inDialog = await po.evaluate(() => !!document.activeElement?.closest("[role=dialog]"));
  const v1440dialog = await axe(po, "[role=dialog]");
  await po.keyboard.press("Escape");
  const closed = await dlg.waitFor({ state: "detached", timeout: 5_000 }).then(() => true, () => false);
  await po.waitForFunction(() => document.activeElement?.hasAttribute("data-banner-publish"), null, { timeout: 3_000 }).catch(() => {});
  const back = await po.evaluate(() => document.activeElement?.hasAttribute("data-banner-publish") ?? false);
  ok("B6 pass (keyboard): Enter on Publish opens the dialog with the focus in it; Escape closes it and the focus returns to Publish", inDialog && closed && back, { inDialog, closed, back });
  ok("B6 pass: axe-core finds nothing in the open dialog at 1440", v1440dialog.length === 0, v1440dialog);

  await po.locator("[data-banner-publish]").click(); await dlg.waitFor();
  const en = "Planned maintenance on Saturday 02:00-04:00 UTC. Details: https://example.com", fr = "Maintenance prévue samedi de 02 h 00 à 04 h 00 UTC.";
  await dlg.locator('[data-field="messageEn"]').fill(en);
  await dlg.locator('[data-field="messageFr"]').fill(fr);
  const counter = await dlg.locator('[data-counter="messageEn"]').innerText();
  await dlg.locator('[data-field="endAt"]').fill(await box(po, Date.now() + 2 * H));
  const utc = await dlg.locator('[data-utc="end"]').innerText();
  await dlg.locator("[data-banner-advanced] summary").press("Enter");
  await dlg.locator('[data-severity="warning"]').check();
  const preview = await dlg.locator('[data-platform-banner="warning"]').count();
  await dlg.locator("[data-banner-send]").click();
  const cur = po.locator('[data-banner="current"]');
  const published = await cur.waitFor({ timeout: 15_000 }).then(() => true, () => false);
  ok("B1 pass: the Owner publishes a Warning banner (Advanced opened; the counter counts as the server, the end shown in UTC, the preview in the chosen severity) and it shows as current",
    published && counter === `${[...en].length} / 300` && / UTC$/.test(utc) && preview === 1 && (await cur.locator('[data-platform-banner="warning"]').count()) === 1, { published, counter, utc, preview });
  const v1440page = await axe(po);
  await po.setViewportSize({ width: 1024, height: 800 }); const v1024page = await axe(po);
  ok("B6 pass: axe-core finds nothing on the Banner page with a current banner at 1440 and 1024", v1440page.length === 0 && v1024page.length === 0, { v1440page, v1024page });
  await po.setViewportSize({ width: 1440, height: 900 });

  const cA = await as(FIRM_KEY, tA), pa = await page(cA);
  const seen = await firmSees(pa, "/home");
  const t = { en: await pa.locator("[data-platform-banner-en]").innerText().catch(() => ""), fr: await pa.locator("[data-platform-banner-fr]").innerText().catch(() => ""),
    frLang: await pa.locator("[data-platform-banner-fr]").getAttribute("lang").catch(() => null), icon: await pa.locator("[data-platform-banner-icon]").innerText().catch(() => ""),
    word: await bar(pa).locator(".sr-only").innerText().catch(() => ""), links: await bar(pa).locator("a").count(), role: await bar(pa).getAttribute("role").catch(() => null) };
  ok("B1 pass: the firm user's page shows the Warning banner: both messages (English, then French with lang=\"fr\"), the ▲ icon and the word \"Warning:\", role status; the web address is text, no link",
    seen && t.en === en && t.fr === fr && t.frLang === "fr" && t.icon === "▲" && t.word.trim() === "Warning:" && t.links === 0 && t.role === "status", t);
  const vFirm = await axe(pa, "[data-platform-banner]");
  ok("B6 pass: axe-core finds nothing on the firm bar at 1440", vFirm.length === 0, vFirm);
  const onLeads = await firmSees(pa, "/front-office/leads"), onCases = await firmSees(pa, "/cases");
  ok("B1 pass (challenge B1): the bar is on Sales (/front-office/leads) and in the case area (/cases) too", onLeads && onCases, { onLeads, onCases });

  // ------------------------------------------------------------------------------------------------ B2 dismiss
  await firmSees(pa, "/home");
  await bar(pa).locator("[data-platform-banner-dismiss]").focus(); await pa.keyboard.press("Enter");
  const gone = await bar(pa).waitFor({ state: "detached", timeout: 10_000 }).then(() => true, () => false);
  const focus = await pa.evaluate(() => document.activeElement?.tagName ?? "");
  await pa.waitForTimeout(1500); await pa.reload(); await pa.locator("main").waitFor(); await pa.waitForTimeout(3000);
  const afterReload = await bar(pa).count();
  const cA2 = await as(FIRM_KEY, tA), pa2 = await page(cA2); await pa2.goto(`${BASE}/home`); await pa2.locator("main").waitFor(); await pa2.waitForTimeout(3000);
  const secondDevice = await bar(pa2).count();
  ok("B2 pass: the firm user dismisses it by keyboard → gone, the focus on <main>; still gone after a reload and in a second browser (kept on the server)",
    gone && focus === "MAIN" && afterReload === 0 && secondDevice === 0, { gone, focus, afterReload, secondDevice });
  const cB = await as(FIRM_KEY, tB), pb = await page(cB), cS = await as(FIRM_KEY, tSolo), ps = await page(cS);
  const bSees = await firmSees(pb, "/home"), sSees = await firmSees(ps, "/home");
  ok("B2 fail: a second user of the same firm and a user of another firm still see it", bSees && sSees, { bSees, sSees });
  await cA2.close(); await cS.close();

  // ------------------------------------------------------------------------------------------------ B3 overlap, stale
  await po.locator("[data-banner-publish]").click(); await dlg.waitFor();
  await dlg.locator('[data-field="messageEn"]').fill("Second notice."); await dlg.locator('[data-field="messageFr"]').fill("Deuxième avis.");
  await dlg.locator('[data-field="endAt"]').fill(await box(po, Date.now() + 3 * H));
  await dlg.locator("[data-banner-send]").click();
  const showIt = dlg.locator("[data-banner-show-it]");
  const overlapShown = await showIt.waitFor({ timeout: 10_000 }).then(() => true, () => false);
  const endWords = await dlg.locator('[data-field="endAt"]').evaluate((el) => document.getElementById(el.getAttribute("aria-describedby")?.split(" ").find((id) => document.getElementById(id)?.textContent?.includes("Another")) ?? "")?.textContent ?? "").catch(() => "");
  const dialogText = await dlg.innerText();
  await showIt.click();
  await dlg.waitFor({ state: "detached", timeout: 5_000 }).catch(() => {});
  await po.waitForTimeout(300);
  const focusedCurrent = await po.evaluate(() => document.activeElement?.getAttribute("data-banner") ?? "");
  ok("B3 fail: a second banner overlapping the first → \"Another banner is active then\" on the window fields and \"Show it\", which takes the focus to the current banner",
    overlapShown && dialogText.includes("Another banner is active then") && focusedCurrent === "current", { overlapShown, endWords, focusedCurrent });
  const listed = (await api("GET", "/system/banners", tOwner)).body;
  ok("B3: nothing was published by the refused overlap (one banner, no scheduled)", !!listed.current && listed.scheduled.length === 0, { scheduled: listed.scheduled.length });

  // Breaker m1, m2, m3: a banner published elsewhere after the page loaded is still found ("Show it"), the typed words
  // survive "Show it", and an empty end is named in the page's words.
  const elsewhere = await api("POST", "/system/banners", tOwner, { messageEn: "Published elsewhere.", messageFr: "Publié ailleurs.", startAt: new Date(Date.now() + 5 * H).toISOString(), endAt: new Date(Date.now() + 6 * H).toISOString() });
  await po.locator("[data-banner-publish]").click(); await dlg.waitFor();
  await dlg.locator('[data-field="messageEn"]').fill("Kept words."); await dlg.locator('[data-field="messageFr"]').fill("Mots gardés.");
  // (The dialog starts from the words the first "Show it" kept: B3 above. Empty the time boxes for this step.)
  await dlg.locator('[data-field="startAt"]').fill(await box(po, Date.now())); await dlg.locator('[data-field="endAt"]').fill("");
  await dlg.locator("[data-banner-send]").click();
  const emptyEnd = await dlg.locator('[data-field="endAt"][aria-invalid="true"]').waitFor({ timeout: 5_000 }).then(() => "true", () => null), emptyWords = await dlg.innerText();
  await dlg.locator('[data-field="startAt"]').fill(await box(po, Date.now() + 5.5 * H)); await dlg.locator('[data-field="endAt"]').fill(await box(po, Date.now() + 7 * H));
  await dlg.locator("[data-banner-send]").click();
  const found = await showIt.waitFor({ timeout: 10_000 }).then(() => true, () => false);
  if (found) await showIt.click();
  await dlg.waitFor({ state: "detached", timeout: 5_000 }).catch(() => {}); await po.waitForTimeout(300);
  const focusedElsewhere = await po.evaluate(() => document.activeElement?.id ?? "");
  await po.locator("[data-banner-publish]").click(); await dlg.waitFor();
  const keptEn = await dlg.locator('[data-field="messageEn"]').inputValue();
  await dlg.getByRole("button", { name: "Cancel" }).click(); await answerConfirm(po, true, 2_000); await dlg.waitFor({ state: "detached", timeout: 5_000 }).catch(() => {});
  ok("B3 fail (breaker m1-m3): an empty end is named in the page's words; an overlap with a banner published elsewhere after the page loaded still offers \"Show it\", which focuses it; Publish again keeps the typed words",
    emptyEnd === "true" && emptyWords.includes(COPY.pickEnd) && found && focusedElsewhere === `banner-${elsewhere.body?.id}` && keptEn === "Kept words.", { emptyEnd, emptyWords: emptyWords.slice(0, 600), found, focusedElsewhere, keptEn });
  await api("POST", `/system/banners/${elsewhere.body?.id}/end`, tOwner, { expectedVersion: elsewhere.body?.version });
  await po.reload(); await cur.waitFor({ timeout: 15_000 });

  await cur.locator('[data-banner-edit="current"]').click(); await dlg.waitFor();
  const other = await api("PATCH", `/system/banners/${listed.current.id}`, tOwner, { messageEn: "Changed elsewhere.", expectedVersion: listed.current.version });
  await dlg.locator('[data-field="messageFr"]').fill("Mon changement.");
  const stayHint = await dlg.locator("[data-banner-dismissed-stay]").count();
  await dlg.locator("[data-banner-send]").click();
  const staleWords = await dlg.locator("[data-banner-error]").innerText({ timeout: 10_000 }).catch(() => "");
  const reloaded = await dlg.locator('[data-field="messageEn"]').inputValue();
  ok("B3 fail: an edit on a version changed meanwhile → the stale words and the dialog reloaded with the current words (nothing sent over them); the hint says dismissed people keep it dismissed",
    other.status === 200 && staleWords.startsWith("Changed by someone else") && reloaded === "Changed elsewhere." && stayHint === 1, { other: other.status, staleWords, reloaded, stayHint });
  await dlg.getByRole("button", { name: "Cancel" }).click();
  await answerConfirm(po, true, 2_000);   // the guard's "Discard your unsaved changes?" (IR-15: the app's own dialog)
  await dlg.waitFor({ state: "detached", timeout: 5_000 }).catch(() => {});

  // ------------------------------------------------------------------------------------------------ B4 End now, Info, M3
  // Breaker M1: an edit elsewhere while End now is open → the stale words; the next press ends the banner as it stands.
  // By keyboard (review question): focus End now, Enter; the dialog's End now by Enter too.
  const bOpen = await firmSees(pb, "/home");
  await cur.locator('[data-banner-end="current"]').focus(); await po.keyboard.press("Enter");
  await po.locator("[data-banner-end-send]").waitFor();
  const live = (await api("GET", "/system/banners", tOwner)).body.current;
  const edited = await api("PATCH", `/system/banners/${live.id}`, tOwner, { messageFr: "Modifié pendant la fin.", expectedVersion: live.version });
  await po.locator("[data-banner-end-send]").click();
  const endStale = await po.locator("[data-banner-end-error]").innerText({ timeout: 10_000 }).catch(() => "");
  ok("B4 fail (breaker M1): End now on a banner edited meanwhile → the stale words, never sent over the edit", edited.status === 200 && endStale === COPY.endStale, { edited: edited.status, endStale });
  await po.locator("[data-banner-end-send]").focus(); await po.keyboard.press("Enter");
  const ended = await po.locator("[data-banner-none]").waitFor({ timeout: 10_000 }).then(() => true, () => false);
  const inHistory = await po.locator("[data-banner-history-row]").count();
  ok("B4 pass: End now in the page (by keyboard) → \"No banner is showing\", the banner in History", ended && inHistory >= 1, { ended, inHistory });
  // Review I1: the firm page that showed it, then an in-app link → the next page shows no bar (read again on each page).
  await pb.getByRole("navigation").getByRole("link", { name: "Tasks", exact: true }).first().click();
  await pb.waitForURL(/\/tasks/, { timeout: 10_000 }).catch(() => {}); await pb.waitForTimeout(2500);
  const nextPage = await bar(pb).count();
  ok("B4 pass (review I1): End now, then an in-app link on a firm page that showed the bar → the next page shows none", bOpen && nextPage === 0, { bOpen, nextPage, url: pb.url() });
  const pubInfo = await api("POST", "/system/banners", tOwner, { messageEn: "Short info.", messageFr: "Info brève.", startAt: new Date().toISOString(), endAt: new Date(Date.now() + 75_000).toISOString(), dismissible: false });
  const bSeesInfo = await firmSees(pb, "/home");
  const info = { icon: await pb.locator("[data-platform-banner-icon]").innerText().catch(() => ""), word: await bar(pb).locator(".sr-only").count(), dismiss: await bar(pb).locator("[data-platform-banner-dismiss]").count() };
  ok("B4 fail (B1's icon): an Info, non-dismissible banner shows \"i\", no \"Warning:\" and no Dismiss", pubInfo.status === 201 && bSeesInfo && info.icon === "i" && info.word === 0 && info.dismiss === 0, { status: pubInfo.status, info });
  const moved = await api("PATCH", `/system/banners/${pubInfo.body?.id}`, tOwner, { endAt: new Date(Date.now() + 2 * H).toISOString(), expectedVersion: pubInfo.body?.version });
  const reads: number[] = [];
  pb.on("request", (q) => { if (q.url().endsWith("/api/platform/banner") && q.method() === "GET") reads.push(Date.now()); });
  const oldEnd = Date.parse(pubInfo.body?.endAt ?? "0");
  await pb.waitForTimeout(Math.max(oldEnd - Date.now(), 0) + 6_000);
  const stillThere = await bar(pb).count(), atEnd = reads.filter((t) => t >= oldEnd).length;
  ok("B4 pass (challenge M3): the end moved later while the firm page is open → the page asked the server at the old end (a read after it, no reload) and the bar is still there",
    moved.status === 200 && stillThere === 1 && atEnd >= 1, { moved: moved.status, stillThere, atEnd });
  pb.removeAllListeners("request");
  // Review I2, the other half of BR-8: a banner that simply ends leaves an open page at its end, with no reload.
  await api("POST", `/system/banners/${pubInfo.body?.id}/end`, tOwner, { expectedVersion: moved.body?.version });
  const short = await api("POST", "/system/banners", tOwner, { messageEn: "Ends soon.", messageFr: "Finit bientôt.", startAt: new Date().toISOString(), endAt: new Date(Date.now() + 45_000).toISOString() });
  const shortSeen = await firmSees(pb, "/home");
  await pb.waitForTimeout(Math.max(Date.parse(short.body?.endAt ?? "0") - Date.now(), 0) + 6_000);
  const shortGone = await bar(pb).count();
  ok("B4 pass (review I2): a banner that runs to its end leaves the open firm page by its end + 6 s, with no reload or link", short.status === 201 && shortSeen && shortGone === 0, { status: short.status, shortSeen, shortGone });

  // ------------------------------------------------------------------------------------------------ B6 375 px, 200 % zoom
  const cB375 = await as(FIRM_KEY, tB, 375, 800), pb375 = await page(cB375);
  await api("POST", `/system/banners/${pubInfo.body?.id}/end`, tOwner, { expectedVersion: moved.body?.version });
  const dismissible = await api("POST", "/system/banners", tOwner, { messageEn: "Dismissible notice.", messageFr: "Avis à fermer.", startAt: new Date().toISOString(), endAt: new Date(Date.now() + H).toISOString() });
  await firmSees(pb375, "/home");
  const h = await bar(pb375).locator("[data-platform-banner-dismiss]").boundingBox().then((b) => b?.height ?? 0).catch(() => 0);
  ok("B6 pass (UXL-09): at 375 px Dismiss is at least 44 px high", dismissible.status === 201 && h >= 44, { status: dismissible.status, h });
  await cB375.close();
  const cZ = await as(FIRM_KEY, tB, 720, 450), pz = await page(cZ);
  const zFirm = (await firmSees(pz, "/home")) && (await noSideScroll(pz));
  const cZO = await as(SESSION_KEY, tOwner, 720, 450), pzo = await page(cZO);
  await pzo.goto(`${BASE}/system/banner`); await pzo.locator('[data-banner="current"]').waitFor({ timeout: 15_000 }).catch(() => {});
  await pzo.locator('[data-banner-edit="current"]').click(); await pzo.getByRole("dialog").waitFor();
  const zDialog = await noSideScroll(pzo), zSend = await pzo.locator("[data-banner-send]").isVisible();
  ok("B6 pass (200 % zoom at 1440: a 720 px CSS viewport): no sideways scroll on the firm page with the bar, nor with the edit dialog open; its submit reachable", zFirm && zDialog && zSend, { zFirm, zDialog, zSend });
  await cZ.close(); await cZO.close();

  // ------------------------------------------------------------------------------------------------ B5 Support member
  const cSup = await as(SESSION_KEY, tSupport), psup = await page(cSup);
  await psup.goto(`${BASE}/system/banner`);
  const notYours = await psup.locator('[data-not-yours="/system/banner"]').innerText({ timeout: 15_000 }).catch(() => "");
  const menu = await psup.getByRole("navigation", { name: "Console" }).getByRole("link").allInnerTexts().catch(() => [] as string[]);
  ok("B5 fail: a Support member has no Banner menu entry, reads the no-key words at /system/banner, and sees no Publish",
    notYours === COPY.notYours && !menu.includes("Banner") && (await psup.locator("[data-banner-publish]").count()) === 0, { notYours, menu });
  await cSup.close();

  // Leave nothing current for the next run.
  const l = (await api("GET", "/system/banners", tOwner)).body;
  for (const b of [l.current, ...l.scheduled].filter(Boolean)) await api("POST", `/system/banners/${b.id}/end`, tOwner, { expectedVersion: b.version });
  await cO.close(); await cA.close(); await cB.close();
  ok("B6: no page error during the walk", errors.length === 0, errors.slice(0, 5));
} finally {
  await browser.close();
}
process.exit(summary() ? 1 : 0);
