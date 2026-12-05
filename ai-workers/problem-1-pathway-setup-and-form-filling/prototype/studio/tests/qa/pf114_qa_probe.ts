// qa after-merge 5 Dec (R1.114 PF-114 part 2): an independent probe beside the builder's packs, on a fresh isolated copy.
// Q1 the bar on Clients and on My account (frame) too · Q2 a 300-character unbroken message at 400 px: no sideways scroll
// Q3 emoji and accents: the page counter equals the server's count, 301 refused on the field · Q4 end before start named on the field
// Q5 a Support member's publish by URL/API is refused 403 and nothing is published · Q6 a double click on Publish publishes once
// Sample staff and firms only; US$0, live AI off. Run from prototype/:
//   zsh studio/tools/isolated.sh qa_pf114 4471 start AI_LIVE=off PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local && tsx studio/tests/qa/pf114_qa_probe.ts 4471 xr_studio_qa_pf114
import { chromium, type BrowserContext } from "playwright";
import { client, recorder } from "../runtime/api.ts";
import { SESSION_KEY } from "../../web/src/modules/system/contract.ts";
import { createRequire } from "node:module";
const launchLib = createRequire(import.meta.url)("../../acceptance/lib/launch-options.cjs");

const [PORT, DBNAME] = [Number(process.argv[2] ?? 4471), process.argv[3] ?? "xr_studio_qa_pf114"];
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`, FIRM_KEY = "xr-staff-session", H = 3_600_000;
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => (rawSql(q) ?? "").split("\n")[0].trim();
const api = async (method: string, path: string, token: string, body?: unknown) => {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { authorization: `Bearer ${token}`, ...(body === undefined ? {} : { "content-type": "application/json" }) }, body: body === undefined ? undefined : JSON.stringify(body) });
  return { status: r.status, body: await r.json().catch(() => null) };
};
const post = async (path: string, body: unknown) => (await fetch(`${BASE}/api${path}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) })).json().catch(() => null);
const ourToken = async (email: string) => (await post("/system/session/local", { email, secondStep: true }))?.token as string;
const firmToken = async (actor: string, firmKey: string) => (await post("/platform/session/local", { firmKey, email: sql(`select email from platform_staff where actor_id = '${actor}'`), secondStep: true }))?.token as string;
const tOwner = await ourToken("ops.sample@expatready.example.com"), tSupport = await ourToken("support.sample@expatready.example.com");
const tA = await firmToken("user-R", "sample-firm");
if (!tOwner || !tSupport || !tA) { console.error("STOP  a sign-in was refused (PLATFORM_IDENTITY / PLATFORM_SYSTEM_IDENTITY=local?)"); process.exit(2); }
const clean = async () => { const l = await api("GET", "/system/banners", tOwner); for (const b of [l.body?.current, ...(l.body?.scheduled ?? [])].filter(Boolean)) await api("POST", `/system/banners/${b.id}/end`, tOwner, { expectedVersion: b.version }); };
const count = () => api("GET", "/system/banners", tOwner).then((l) => (l.body?.current ? 1 : 0) + (l.body?.scheduled?.length ?? 0));
const browser = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
const ctx = async (key: string, token: string, width = 1440): Promise<BrowserContext> => {
  const c = await browser.newContext({ viewport: { width, height: 900 }, timezoneId: "Asia/Kolkata" });
  await c.addInitScript(([k, x]) => sessionStorage.setItem(k, JSON.stringify({ token: x, expiresAt: Date.now() + 3_600_000 })), [key, token] as const);
  return c;
};
const now = Date.now();
try {
  await clean();
  // Q3 counts and limit through the API: 300 code points with emoji and accents accepted; 301 refused on the field.
  const long = "é😀".repeat(150), over = long + "x";
  const r301 = await api("POST", "/system/banners", tOwner, { messageEn: over, messageFr: "Bonjour", startAt: new Date(now).toISOString(), endAt: new Date(now + H).toISOString(), severity: "info", dismissible: true });
  ok("Q3 fail: 301 characters (emoji and accents) are refused, naming messageEn", r301.status >= 400 && r301.status < 500 && JSON.stringify(r301.body).includes("messageEn"), { status: r301.status, body: JSON.stringify(r301.body).slice(0, 240) });
  const unbroken = "W".repeat(300);
  const r300 = await api("POST", "/system/banners", tOwner, { messageEn: unbroken, messageFr: long, startAt: new Date(now).toISOString(), endAt: new Date(now + H).toISOString(), severity: "warning", dismissible: true });
  ok("Q3 pass: exactly 300 (an unbroken word; emoji and accents in French) is published", r300.status === 201, { status: r300.status, body: JSON.stringify(r300.body).slice(0, 240) });
  // Q1, Q2 the bar on Clients, Cases and the frame (My account); at 400 px no sideways scroll with the 300-character word.
  const cA = await ctx(FIRM_KEY, tA, 400), pa = await cA.newPage();
  const seen: Record<string, boolean> = {}, wide: Record<string, number> = {};
  for (const path of ["/clients", "/cases", "/account", "/front-office/leads"]) {
    await pa.goto(`${BASE}${path}`);
    seen[path] = await pa.locator("[data-platform-banner]").first().waitFor({ timeout: 15_000 }).then(() => true, () => false);
    wide[path] = await pa.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  }
  ok("Q1 pass: the bar shows on Clients, Cases, My account and Sales", Object.values(seen).every(Boolean), seen);
  ok("Q2 pass: at 400 px a 300-character unbroken message makes no sideways scroll on any of them", Object.values(wide).every((w) => w <= 1), wide);
  await clean();
  // Q4 end before start, in the page: named on the window fields, nothing published.
  const cO = await ctx(SESSION_KEY, tOwner), po = await cO.newPage();
  await po.goto(`${BASE}/system/banner`);
  await po.locator("[data-banner-publish]").click();
  const dlg = po.getByRole("dialog"); await dlg.waitFor();
  await dlg.locator('[data-field="messageEn"]').fill("Probe"); await dlg.locator('[data-field="messageFr"]').fill("Sonde");
  const BOX = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  const box = (ms: number) => BOX.format(new Date(ms)).replace(" ", "T");
  await dlg.locator('[data-field="startAt"]').fill(box(now + 3 * H)); await dlg.locator('[data-field="endAt"]').fill(box(now + 2 * H));
  await dlg.locator("[data-banner-send]").click();
  await po.waitForTimeout(1500);
  const invalid = await dlg.locator('[aria-invalid="true"]').evaluateAll((es) => es.map((e) => e.getAttribute("data-field")));
  const words = await dlg.innerText();
  ok("Q4 fail: end before start → named on a window field in plain words, nothing published", invalid.some((f) => f === "endAt" || f === "startAt") && (await count()) === 0, { invalid, words: words.slice(0, 400) });
  // Q6 a double click on Publish publishes one banner.
  await dlg.locator('[data-field="startAt"]').fill(box(now)); await dlg.locator('[data-field="endAt"]').fill(box(now + 2 * H));
  await dlg.locator("[data-banner-send]").dblclick();
  await po.locator('[data-banner="current"]').waitFor({ timeout: 15_000 }).catch(() => {});
  await po.waitForTimeout(1500);
  const after = await count(), errs = await po.locator("[data-banner-error]").allInnerTexts();
  ok("Q6 fail: a double click on Publish publishes once, with no error shown", after === 1 && errs.length === 0, { after, errs });
  await clean();
  // Q5 Support member by API: refused, nothing published.
  const rs = await api("POST", "/system/banners", tSupport, { messageEn: "x", messageFr: "x", startAt: new Date(now).toISOString(), endAt: new Date(now + H).toISOString(), severity: "info", dismissible: true });
  ok("Q5 fail: a Support member's publish is refused 403 in Problem Details, nothing published", rs.status === 403 && (await count()) === 0 && typeof rs.body?.title === "string", { status: rs.status, body: JSON.stringify(rs.body).slice(0, 240) });
} finally { await clean().catch(() => {}); await browser.close(); }
summary();
