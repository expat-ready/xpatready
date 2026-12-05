// QA-873 (UX, Minor; R1.114): a scheduled banner cancelled before its start reads in the Banner page's History like a
// banner that ran: its window (start → end, both in the future) and "Ended: <name>, <time>", with no word saying it was
// cancelled and never shown. Fails today; passes when its History row says it was cancelled (any wording with "cancel").
// Run from prototype/: zsh studio/tools/isolated.sh qa873 4474 start AI_LIVE=off PLATFORM_IDENTITY=local
//   PLATFORM_SYSTEM_IDENTITY=local && tsx studio/tests/qa/qa_r114_qa873.ts 4474 xr_studio_qa873   (never :4400)
import { chromium } from "playwright";
import { recorder } from "../runtime/api.ts";
import { SESSION_KEY } from "../../web/src/modules/system/contract.ts";
import launchLib from "../../acceptance/lib/launch-options.cjs";

const [PORT] = [Number(process.argv[2] ?? 4474)];
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`, H = 3_600_000;
const { ok, summary } = recorder();
const call = async (method: string, path: string, token: string | null, body?: unknown) => {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { ...(token ? { authorization: `Bearer ${token}` } : {}), ...(body === undefined ? {} : { "content-type": "application/json" }) }, body: body === undefined ? undefined : JSON.stringify(body) });
  return { status: r.status, body: await r.json().catch(() => null) };
};
const t = (await call("POST", "/system/session/local", null, { email: "ops.sample@expatready.example.com", secondStep: true })).body?.token as string;
if (!t) { console.error("STOP our sign-in refused (PLATFORM_SYSTEM_IDENTITY=local)"); process.exit(2); }
const words = `Scheduled notice ${Date.now()}`;
const s = Date.now() + 90 * H;
const pub = await call("POST", "/system/banners", t, { messageEn: words, messageFr: "Avis prévu", startAt: new Date(s).toISOString(), endAt: new Date(s + H).toISOString() });
const end = await call("POST", `/system/banners/${pub.body?.id}/end`, t, { expectedVersion: pub.body?.version ?? 1 });
const browser = await chromium.launch(launchLib.chromiumOptions({ headless: true }));
try {
  const c = await browser.newContext({ viewport: { width: 1440, height: 900 }, timezoneId: "Asia/Kolkata" });
  await c.addInitScript(([k, x]) => { try { sessionStorage.setItem(k, JSON.stringify({ token: x, expiresAt: Date.now() + 3_600_000 })); } catch { /* opaque page */ } }, [SESSION_KEY, t] as const);
  const p = await c.newPage(); await p.goto(`${BASE}/system/banner`);
  const row = p.locator("[data-banner-history-row]", { hasText: words });
  const text = await row.first().innerText({ timeout: 15_000 }).catch(() => "");
  ok("QA-873: a scheduled banner cancelled before its start says so in History (not only a future window and \"Ended\")",
    pub.status === 201 && end.status === 200 && /cancel/i.test(text), { pub: pub.status, end: end.status, row: text.replace(/\s+/g, " ") });
} finally { await browser.close(); }
process.exit(summary() ? 1 : 0);
