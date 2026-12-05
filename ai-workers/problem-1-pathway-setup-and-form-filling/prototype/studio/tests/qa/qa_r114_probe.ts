// qa capability R1.114 (platform banner, PF-114 parts 1-2), 5 Dec 2026: what tests/check_pf114_banner*.ts do not walk.
// Like a person in a browser plus the API and the data underneath, on an isolated copy (never :4400). Live AI off, US$0.
//   Q1  empty dialog: Publish → each message's own words on its own field; nothing written
//   Q2  301 characters in English: the counter says so and the server's words show on the field; nothing written
//   Q3  non-English words (Hindi, Arabic, emoji) published by a double click → exactly one banner row, words kept exactly
//   Q4  the firm user at 400 px sees both messages exactly, no sideways scroll; at 1024 too
//   Q5  wrong role by URL and token: a firm user's token reads 401/403 on /api/system/banners; Support's publish is 403 and
//       one REFUSED line is on our staff's trail
//   Q6  API wrong payloads: no French, end before start, end in the past, a link field → 422 Problem Details naming the
//       field; nothing written
//   Q7  a stale version (PATCH with the old expectedVersion) → 409; the row unchanged
//   Q8  two overlapping publishes at once → one 201, one 409 (one banner at a time holds under concurrency)
//   Q9  the trail: one ALLOWED line for each publish, edit and end, with before and after
//   Q10 dismissal: one row for that person; the firm read then answers null; a second dismissal writes no second row
//   Q11 reload mid-action: a filled dialog, then reload → no banner written; the page is back to its list
// Run from prototype/: zsh studio/tools/isolated.sh qa114b 4472 start AI_LIVE=off PLATFORM_IDENTITY=local
//   PLATFORM_SYSTEM_IDENTITY=local && tsx studio/tests/qa/qa_r114_probe.ts 4472 xr_studio_qa114b
import { mkdirSync } from "node:fs";
import { chromium, type BrowserContext, type Page } from "playwright";
import { client, recorder } from "../runtime/api.ts";
import { SESSION_KEY } from "../../web/src/modules/system/contract.ts";
import launchLib from "../../acceptance/lib/launch-options.cjs";

const [PORT, DBNAME] = [Number(process.argv[2] ?? 4472), process.argv[3] ?? "xr_studio_qa114b"];
const SHOTS = process.argv[4] ?? "";
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`, FIRM_KEY = "xr-staff-session", ZONE = "Asia/Kolkata", H = 3_600_000;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => (rawSql(q) ?? "").split("\n")[0].trim();
const api = async (method: string, path: string, token: string, body?: unknown) => {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { authorization: `Bearer ${token}`, ...(body === undefined ? {} : { "content-type": "application/json" }) }, body: body === undefined ? undefined : JSON.stringify(body) });
  return { status: r.status, type: r.headers.get("content-type") ?? "", body: await r.json().catch(() => null) };
};
const post = async (path: string, body: unknown) => (await fetch(`${BASE}/api${path}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) })).json().catch(() => null);
const ourToken = async (email: string) => { const b = await post("/system/session/local", { email, secondStep: true }); if (!b?.token) { console.error(`STOP our sign-in ${email}`); process.exit(2); } return b.token as string; };
const firmToken = async (actor: string, firmKey: string) => {
  const email = sql(`select email from platform_staff where actor_id = '${actor}'`);
  const b = await post("/platform/session/local", { firmKey, email, secondStep: true }); if (!b?.token) { console.error(`STOP firm sign-in ${actor}`); process.exit(2); } return b.token as string;
};
const tOwner = await ourToken("ops.sample@expatready.example.com"), tSupport = await ourToken("support.sample@expatready.example.com");
const tA = await firmToken("user-R", "sample-firm"), tB = await firmToken("user-T", "sample-firm");
const endAll = async () => { const l = await api("GET", "/system/banners", tOwner); for (const b of [l.body.current, ...l.body.scheduled].filter(Boolean)) await api("POST", `/system/banners/${b.id}/end`, tOwner, { expectedVersion: b.version }); };
const rows = () => Number(sql("select count(*) from plat_banner"));
const live = () => Number(sql("select count(*) from plat_banner where end_at > now() and ended_at is null"));
await endAll();

const browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
const errors: string[] = [];
const as = async (key: string, token: string, width = 1440, height = 900): Promise<BrowserContext> => {
  const c = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, timezoneId: ZONE, reducedMotion: "reduce" });
  await c.addInitScript(([k, x]) => { try { sessionStorage.setItem(k, JSON.stringify({ token: x, expiresAt: Date.now() + 3_600_000 })); } catch { /* an opaque page (about:blank) has no storage: not the app's */ } }, [key, token] as const);
  return c;
};
const page = async (c: BrowserContext) => { const p = await c.newPage(); p.on("pageerror", (e) => errors.push(`${p.url()}: ${String(e)}`)); return p; };
const shot = async (p: Page, name: string) => { if (SHOTS) await p.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: true }); };
const BOX = new Intl.DateTimeFormat("sv-SE", { timeZone: ZONE, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const box = (ms: number) => BOX.format(new Date(ms)).replace(" ", "T");
/** The words a person reads for a field: its aria-describedby texts and an alert inside its own label/wrapper. */
const fieldWords = (p: Page, field: string) => p.locator(`[data-field="${field}"]`).evaluate((el) => {
  const ids = (el.getAttribute("aria-describedby") ?? "").split(/\s+/).filter(Boolean);
  return { invalid: el.getAttribute("aria-invalid"), said: ids.map((i) => document.getElementById(i)?.textContent ?? "").join(" | ") };
});

try {
  const cO = await as(SESSION_KEY, tOwner), po = await page(cO);
  await po.goto(`${BASE}/system/banner`); await po.locator("[data-banner-publish]").waitFor({ timeout: 15_000 });
  await shot(po, "01-banner-page-none");
  // ---------------------------------------------------------------------------------------------------------- Q1 empty
  const before1 = rows();
  await po.locator("[data-banner-publish]").click(); const dlg = po.getByRole("dialog"); await dlg.waitFor();
  await dlg.locator('[data-field="endAt"]').fill(box(Date.now() + 2 * H));
  await dlg.locator("[data-banner-send]").click(); await po.waitForTimeout(1500);
  const en1 = await fieldWords(po, "messageEn"), fr1 = await fieldWords(po, "messageFr");
  await shot(po, "02-empty-publish");
  ok("Q1 fail path: an empty dialog's Publish names each message on its own field, in plain words; nothing written",
    /English message/i.test(en1.said) && /French message/i.test(fr1.said) && en1.invalid === "true" && fr1.invalid === "true" && rows() === before1, { en1, fr1 });
  // ---------------------------------------------------------------------------------------------------------- Q2 too long
  await dlg.locator('[data-field="messageEn"]').fill("x".repeat(301)); await dlg.locator('[data-field="messageFr"]').fill("Bonjour");
  const counter = await dlg.locator('[data-counter="messageEn"]').innerText();
  await dlg.locator("[data-banner-send]").click(); await po.waitForTimeout(1500);
  const en2 = await fieldWords(po, "messageEn");
  await shot(po, "03-too-long");
  ok("Q2 fail path: 301 English characters: the counter reads 301 / 300, the field carries words about the length; nothing written",
    counter.startsWith("301 / 300") && /300/.test(en2.said) && en2.invalid === "true" && rows() === before1, { counter, en2 });
  // ---------------------------------------------------------------------------------------------------------- Q3 non-English, double click
  const en = "सूचना: rentrée — ملاحظة 🔧 maintenance Saturday", fr = "Maintenance prévue « samedi » — ça marchera 🙂";
  await dlg.locator('[data-field="messageEn"]').fill(en); await dlg.locator('[data-field="messageFr"]').fill(fr);
  await dlg.locator("[data-banner-send]").dblclick();
  await po.locator('[data-banner="current"]').waitFor({ timeout: 15_000 }); await po.waitForTimeout(1500);
  const id = sql("select id from plat_banner where ended_at is null and end_at > now() order by created_at desc limit 1");
  const kept = { en: sql(`select message_en from plat_banner where id='${id}'`), fr: sql(`select message_fr from plat_banner where id='${id}'`) };
  await shot(po, "04-published-current");
  ok("Q3 pass: a double click publishes exactly one banner; Hindi, Arabic, French quotes and emoji are kept exactly in the database",
    rows() === before1 + 1 && live() === 1 && kept.en === en && kept.fr === fr, { rows: rows() - before1, live: live(), kept });
  // ---------------------------------------------------------------------------------------------------------- Q4 firm at 400/1024
  for (const w of [400, 1024]) {
    const c = await as(FIRM_KEY, tB, w, 800), pb = await page(c);
    await pb.goto(`${BASE}/home`); const seen = await pb.locator("[data-platform-banner]").first().waitFor({ timeout: 15_000 }).then(() => true, () => false);
    const t = { en: await pb.locator("[data-platform-banner-en]").innerText().catch(() => ""), fr: await pb.locator("[data-platform-banner-fr]").innerText().catch(() => "") };
    const side = await pb.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1);
    await shot(pb, `05-firm-${w}`);
    ok(`Q4 pass: at ${w} px the firm user reads both messages exactly as typed, no sideways scroll`, seen && t.en === en && t.fr === fr && side, { seen, t, side });
    await c.close();
  }
  // ---------------------------------------------------------------------------------------------------------- Q5 wrong role
  const firmRead = await api("GET", "/system/banners", tA), firmPub = await api("POST", "/system/banners", tA, { messageEn: "a", messageFr: "b", startAt: new Date().toISOString(), endAt: new Date(Date.now() + H).toISOString() });
  const refusedBefore = Number(sql("select count(*) from plat_system_audit where route like '/api/system/banners%' and outcome='REFUSED'"));
  const sup = await api("POST", "/system/banners", tSupport, { messageEn: "a", messageFr: "b", startAt: new Date(Date.now() + 30 * H).toISOString(), endAt: new Date(Date.now() + 31 * H).toISOString() });
  const refusedAfter = Number(sql("select count(*) from plat_system_audit where route like '/api/system/banners%' and outcome='REFUSED'"));
  ok("Q5 fail path: a firm user's token is refused on our banner routes (read and publish); Support's publish is 403 in words with one REFUSED trail line; nothing written",
    [401, 403].includes(firmRead.status) && [401, 403].includes(firmPub.status) && sup.status === 403 && typeof sup.body?.detail === "string" && refusedAfter === refusedBefore + 1 && rows() === before1 + 1,
    { firmRead: firmRead.status, firmPub: firmPub.status, sup: [sup.status, sup.body?.detail], refused: refusedAfter - refusedBefore });
  const cF = await as(FIRM_KEY, tA), pf = await page(cF); await pf.goto(`${BASE}/system/banner`); await pf.waitForTimeout(3000);
  const firmOnConsole = await pf.locator("[data-banner-publish]").count();
  await shot(pf, "06-firm-user-at-system-banner");
  ok("Q5 fail path: a firm user who types /system/banner gets no Publish button (no console session)", firmOnConsole === 0, { firmOnConsole });
  await cF.close();
  // ---------------------------------------------------------------------------------------------------------- Q6 wrong payloads
  const s = Date.now() + 40 * H, base = { messageEn: "Hello", messageFr: "Bonjour", startAt: new Date(s).toISOString(), endAt: new Date(s + H).toISOString() };
  const cases: [string, unknown, RegExp][] = [
    ["no French", { ...base, messageFr: undefined }, /messageFr/],
    ["end before start", { ...base, endAt: new Date(s - H).toISOString() }, /endAt/],
    ["end in the past", { ...base, startAt: new Date(Date.now() - 3 * H).toISOString(), endAt: new Date(Date.now() - H).toISOString() }, /endAt/],
    ["a link field", { ...base, link: "https://example.com" }, /link/],
    ["severity danger", { ...base, severity: "danger" }, /severity/],
  ];
  const r6: Record<string, unknown> = {}; let all6 = true; const before6 = rows();
  for (const [name, body, field] of cases) {
    const r = await api("POST", "/system/banners", tOwner, body);
    const txt = JSON.stringify(r.body ?? {});
    const good = r.status === 422 && /problem\+json/.test(r.type) && typeof r.body?.title === "string" && field.test(txt);
    r6[name] = good ? r.status : [r.status, r.type, txt.slice(0, 240)]; all6 &&= good;
  }
  ok("Q6 fail path: each wrong payload is a 422 Problem Details naming its field; nothing written", all6 && rows() === before6, r6);
  // ---------------------------------------------------------------------------------------------------------- Q7 stale version
  const v = Number(sql(`select version from plat_banner where id='${id}'`));
  const e1 = await api("PATCH", `/system/banners/${id}`, tOwner, { messageEn: "Edited once", expectedVersion: v, reason: "qa edit" });
  const e2 = await api("PATCH", `/system/banners/${id}`, tOwner, { messageEn: "Edited from a stale tab", expectedVersion: v });
  const now7 = sql(`select message_en || '|' || version from plat_banner where id='${id}'`);
  ok("Q7 fail path: an edit with the version seen before another edit is a 409 in words; the row keeps the first edit",
    e1.status === 200 && e2.status === 409 && typeof e2.body?.detail === "string" && now7 === `Edited once|${v + 1}`, { e1: e1.status, e2: [e2.status, e2.body?.detail], now7 });
  // ---------------------------------------------------------------------------------------------------------- Q9 trail
  const trail = sql(`select string_agg(method || ' ' || route || ' ' || (target->'before' is not null)::text || '/' || (target->'after' is not null)::text, ', ' order by at) from plat_system_audit where outcome='ALLOWED' and target->>'banner' = '${id}'`);
  // ---------------------------------------------------------------------------------------------------------- Q10 dismissal
  const d1 = await api("POST", `/platform/banner/${id}/dismiss`, tB), d2 = await api("POST", `/platform/banner/${id}/dismiss`, tB);
  const dRows = Number(sql(`select count(*) from plat_banner_dismissal where banner_id='${id}'`));
  const afterB = await api("GET", "/platform/banner", tB), afterA = await api("GET", "/platform/banner", tA);
  ok("Q10 pass: dismissing twice writes one row for that person; their read is then null, a colleague still gets it",
    d1.status === 200 && [200, 204].includes(d2.status) && dRows === 1 && afterB.body?.banner === null && afterA.body?.banner?.id === id, { d1: d1.status, d2: d2.status, dRows, b: afterB.body, a: afterA.body?.banner?.id });
  // ---------------------------------------------------------------------------------------------------------- end, then Q8 concurrency
  const vEnd = Number(sql(`select version from plat_banner where id='${id}'`));
  const end = await api("POST", `/system/banners/${id}/end`, tOwner, { expectedVersion: vEnd, reason: "qa end" });
  const trailAll = sql(`select string_agg(method || ' ' || route || ' ' || (jsonb_typeof(target::jsonb->'before') = 'object')::text || '/' || (jsonb_typeof(target::jsonb->'after') = 'object')::text, ', ' order by at) from plat_system_audit where outcome='ALLOWED' and target->>'banner' = '${id}'`);
  ok("Q9 pass: the trail holds one ALLOWED line each for the publish (no before), the edit and the End now (before and after)",
    end.status === 200 && trailAll === "POST /api/system/banners false/true, PATCH /api/system/banners/:id true/true, POST /api/system/banners/:id/end true/true", { end: end.status, trail, trailAll });
  const s8 = Date.now() + 60 * H, b8 = (n: string) => ({ messageEn: `Race ${n}`, messageFr: `Course ${n}`, startAt: new Date(s8).toISOString(), endAt: new Date(s8 + 2 * H).toISOString() });
  const before8 = rows();
  const [x, y] = await Promise.all([api("POST", "/system/banners", tOwner, b8("A")), api("POST", "/system/banners", tOwner, b8("B"))]);
  ok("Q8 fail path: two overlapping publishes at the same moment: one 201, one 409 \"Another banner is active then\"; one row written",
    [x.status, y.status].sort().join() === "201,409" && rows() === before8 + 1, { x: [x.status, x.body?.detail], y: [y.status, y.body?.detail], written: rows() - before8 });
  await endAll();
  // ---------------------------------------------------------------------------------------------------------- Q11 reload mid-action
  const before11 = rows();
  await po.goto(`${BASE}/system/banner`); await po.locator("[data-banner-publish]").click(); await dlg.waitFor();
  await dlg.locator('[data-field="messageEn"]').fill("Half typed"); await dlg.locator('[data-field="messageFr"]').fill("À moitié");
  await po.reload(); await po.locator("[data-banner-publish]").waitFor({ timeout: 15_000 });
  const dlgAfter = await po.getByRole("dialog").count();
  await po.goBack().catch(() => {}); await po.waitForTimeout(1000);
  ok("Q11 pass: reload with a filled dialog writes nothing, the page is back to its list; back does not publish", dlgAfter === 0 && rows() === before11, { dlgAfter, written: rows() - before11 });
  ok("no page error during the probe", errors.length === 0, errors);
} finally {
  await browser.close();
}
process.exit(summary() ? 1 : 0);
