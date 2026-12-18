// J-87 (map row 87, R1.87: our access to a firm's data, logged and shown to the firm), the acceptance journey written by the
// qa lane (qa 12, 1 Dec; the tech lead on #4477) after every part merged (AUD-3 parts 1-3, the breach-read line #3660,
// AUD-3b part 1 #3675). Done when (CAPABILITIES R1.87): "Every read of a firm's data by our staff writes who, when and
// why; the firm sees those lines; nobody can remove one". Built from tests/qa/probe_r187_firm_sees_our_read.ts and
// tests/qa/screen_r187_support_line.ts. By screens where a screen exists; through the API where none does (said below).
//   Setup (Sample, isolated copy, never :4400): the two Sample firms (A sample-firm, Owner user-R; B sample-solo, Owner
//     user-S); our Platform Owner is an SQL stand-in (PF-4s part 2's invite waits), as j_93 and j_86 do.
//   W1 our Platform Owner opens firm A's health (GET /api/system/firms/:id; our console has no firm page yet, PF-17): one
//      platform.system.firm_read line and its platform.bypass line on firm A's trail, one correlation id, naming our staff
//      member (who) at the database's time (when); none on firm B's.
//   W2 by screens: our console's Breaches page › a breach naming firm A (recorded through the API: recording is R1.86's) ›
//      its page opens; that read writes at least one OUR_STAFF line on firm A's trail (#3660, P-834; one per read of the
//      page, which may fetch more than once), none on firm B's. Our console session is a stand-in token put in the
//      browser's session storage (as j_93: our console has no sign-in card for the SQL stand-in).
//   W3 nobody can remove one: the database refuses a delete or a change of the line from any user (aud_event_no_change).
//   W4 the why (the tech lead's ruling on #3675): our Platform Owner starts a support session into firm A with a reason
//      (POST …/support-sessions; no console screen yet, PF-6sb) and reads firm A inside it (X-Support-Session): the line
//      names our staff member and carries the session id and the reason exactly as entered.
//   W5 the firm sees them, by screens: firm A's Owner signs in on the sign-in card, opens My account › Activity log from the
//      menu (no address typed: R1.88's first step), presses "ExpatReady staff access": W1's, W2's and W4's lines show, W4's
//      marked "Support session"; opened from its When cell by keyboard, its raw detail holds the session id and the reason.
//   W6 firm B's Owner, the same page and filter, once its list has loaded: no line of firm A's.
//   W7 400, 1024 and 1440 px: no sideways scroll, no WCAG 2.2 A/AA violation (axe), no page error.
// The next capability's first step: R1.88 (the firm reads its own audit log) starts with the Owner opening Activity log from
// the menu; W5 does that and finds R1.87's lines there. Sample values only; US$0, no model call, live AI off, no live mail.
// Run from prototype/ (HEADED=1 opens a visible browser):
//   zsh studio/tools/isolated.sh j87 4487 start --ttl 30 AI_LIVE=off PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local && trap 'zsh studio/tools/isolated.sh j87 4487 stop' EXIT && npx tsx --tsconfig studio/api/tsconfig.json studio/tests/journeys/j_87.ts j87 4487
import "reflect-metadata";
import { createRequire } from "node:module";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { chromium, type Page } from "playwright";
import { seedSampleFirmsFrontOffice } from "../../api/src/front-office/firm-seed.ts";
import { seedSampleFirms } from "../../api/src/platform/seed-sample-firms.ts";
import { client, recorder } from "../runtime/api.ts";
import launchLib from "../../acceptance/lib/launch-options.cjs";
import { hubItem, openHub } from "../lib/settings-hub.ts";   // ADOPT-13: the firm entries sit in the settings hub
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const [NAME, PORT] = [process.argv[2] ?? "j87", Number(process.argv[3] ?? 4487)];
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
const DBNAME = `xr_studio_${NAME}`, BASE = `http://localhost:${PORT}`, URL = `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`;
const HEADED = process.env.HEADED === "1";
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => rawSql(q).split("\n")[0].trim();
const refused = (q: string) => { try { rawSql(q); return false; } catch { return true; } };
const run = Date.now().toString(36);
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: URL, options: "-c TimeZone=UTC" }) });
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- answers read loosely, as the other journeys
type Ans = { status: number; body: any };
const j = async (method: string, path: string, body?: unknown, token?: string, extra: Record<string, string> = {}): Promise<Ans> => {
  const r = await fetch(`${BASE}${path}`, { method, headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}), ...extra }, body: body === undefined ? undefined : JSON.stringify(body) });
  const t = await r.text(); let b: unknown = t; try { b = JSON.parse(t); } catch { /* text */ } return { status: r.status, body: b };
};
const now = () => sql(`select clock_timestamp()::text`);
const ours = (firm: string, since: string, extra = "") => sql(`select count(*) from audit_event where firm_id = '${firm}' and actor_type::text = 'OUR_STAFF' and at >= '${since}' ${extra}`);

// ------------------------------------------------------------------------------------------------ setup (Sample)
await seedSampleFirms(db);
const fo = await seedSampleFirmsFrontOffice(db);
const A = sql(`select id from platform_firm where key = 'sample-firm'`), B = sql(`select id from platform_firm where key = 'sample-solo'`);
const emailOf = (actor: string) => sql(`select email from platform_staff where actor_id = '${actor}'`);
const ourEmail = `ops.${run}@expatready.example.com`;
const ourId = sql(`with s as (insert into plat_system_staff (id, email, display_name) values (gen_random_uuid(), '${ourEmail}', 'Platform Owner ${run} (Sample)') returning id)
  insert into plat_system_role_grant (id, staff_id, role_code) select gen_random_uuid(), id, 'platform-owner' from s returning staff_id`);
const ourSignIn = async () => { const r = await j("POST", "/api/system/session/local", { email: ourEmail, secondStep: true }); return { status: r.status, token: String(r.body?.token ?? "") }; };
const our = await ourSignIn();
ok("J-87 setup: the two Sample firms and their front office; our Platform Owner (SQL stand-in) signs in to our pool with the second step", !!A && !!B && fo.failed.length === 0 && our.status === 200 && !!our.token, { status: our.status, failed: fo.failed });

const browser = await chromium.launch(launchLib.chromiumOptions({ headless: !HEADED, slowMo: HEADED ? 250 : 0 }));
const errors: string[] = [];
const ctxFor = async (width: number) => { const c = await browser.newContext({ viewport: { width, height: 900 }, colorScheme: "light", reducedMotion: "reduce" }); const p = await c.newPage(); p.on("pageerror", (e) => errors.push(`${width}: ${String(e)}`)); return p; };
try {
  // ---------------------------------------------------------------------------------------- W1 a read of firm A: who and when
  const t1 = now();
  const health = await j("GET", `/api/system/firms/${A}`, undefined, our.token);
  const kinds = sql(`select coalesce(string_agg(action, ',' order by action), '') from audit_event where firm_id = '${A}' and actor_type::text = 'OUR_STAFF' and at >= '${t1}'`);
  const corr = sql(`select count(distinct correlation_id) from audit_event where firm_id = '${A}' and actor_type::text = 'OUR_STAFF' and at >= '${t1}'`);
  const w1 = sql(`select coalesce((select id::text || '|' || coalesce(actor, '') || '|' || at::text from audit_event where firm_id = '${A}' and action = 'platform.system.firm_read' and at >= '${t1}' order by at desc limit 1), '')`);
  const [w1Id, w1Actor, w1At] = w1.split("|");
  ok("J-87 W1 (AUD-3 part 1): our Platform Owner opens firm A's health (200): its platform.system.firm_read and platform.bypass lines land on firm A's trail under one correlation id, naming our staff member (who) with the database's time (when); none on firm B's",
    health.status === 200 && kinds === "platform.bypass,platform.system.firm_read" && corr === "1" && (w1Actor ?? "").includes(ourId) && !!w1At && ours(B, t1) === "0", { read: health.status, kinds, corr, actor: w1Actor, at: w1At });

  // ---------------------------------------------------------------------------------------- W2 by screens: a breach naming firm A
  const DESC = `Sample: a storage bucket's files were readable by link for two hours (J-87 ${run}).`;
  const rec = await j("POST", "/api/system/register/breaches", { reason: "Sample: recording the incident (J-87)", discoveredAt: new Date(Date.now() - 3 * 3_600_000).toISOString(), description: DESC, affectedFirms: [A], dataCategories: ["contact_details"] }, our.token, { "idempotency-key": `j87-${run}` });
  const cp = await ctxFor(1440);
  await cp.context().addInitScript((x) => sessionStorage.setItem("xr-system-session", JSON.stringify({ token: x, expiresAt: Date.now() + 3_600_000 })), our.token);
  await cp.goto(`${BASE}/system/privacy/breaches`);
  const link = cp.getByRole("link", { name: DESC });
  const sawList = await link.waitFor({ timeout: 15_000 }).then(() => true, () => false);
  const t2 = now();
  if (sawList) await link.click();
  // NIGHTLY-RED-1218 (nightly 18 Dec, run 50185395768 walks batch 4; reproduced 1 in 3 under load, every time with the page chunk delayed): the breach page loads
  // on first use (ADOPT-04, lazyPage), and until it has drawn, the list page's own link still shows DESC, so "the URL moved
  // and DESC shows" could pass, and networkidle settle, before the breach was read at all; the count then found no line.
  // The page is open once its own status line shows, drawn only from the breach's read (data-breach-status, breach-page.tsx),
  // and that read commits firm A's line before it answers (SystemAccessLines, lines.ts), so the count is exact from there.
  const opened = sawList && await cp.waitForURL(/\/system\/privacy\/breaches\/[0-9a-f-]{36}$/, { timeout: 15_000 }).then(() => cp.locator("[data-breach-status]").waitFor({ timeout: 15_000 })).then(() => cp.getByText(DESC).first().waitFor({ timeout: 15_000 })).then(() => true, () => false);
  await cp.waitForLoadState("networkidle").catch(() => undefined);
  const w2A = ours(A, t2, `and actor like '%${ourId}%'`), w2B = ours(B, t2);
  const w2Id = sql(`select coalesce((select id::text from audit_event where firm_id = '${A}' and actor_type::text = 'OUR_STAFF' and at >= '${t2}' and actor like '%${ourId}%' order by at desc limit 1), '')`);
  ok("J-87 W2 (#3660, P-834; by screens): on our console's Breaches page, our Platform Owner opens the breach naming firm A; that read writes an OUR_STAFF line naming our staff member on firm A's trail, none on firm B's",
    rec.status === 201 && sawList && opened && Number(w2A) >= 1 && !!w2Id && w2B === "0", { recorded: rec.status, list: sawList, opened, url: cp.url(), firmA: w2A, firmB: w2B });
  await cp.context().close();

  // ---------------------------------------------------------------------------------------- W3 nobody can remove one
  ok("J-87 W3 (AUD-1a): the database refuses a delete and a change of W1's line (aud_event_no_change, any user)",
    !!w1Id && refused(`delete from audit_event where id = '${w1Id}'`) && refused(`update audit_event set action = 'x' where id = '${w1Id}'`) && sql(`select count(*) from audit_event where id = '${w1Id}'`) === "1");

  // ---------------------------------------------------------------------------------------- W4 the why: a support session
  const fresh = await ourSignIn();   // the start asks a sign-in within 5 minutes
  const REASON = `Sample: ticket 42, the firm cannot see its invoices (J-87 ${run})`;
  const sess = await j("POST", `/api/system/firms/${A}/support-sessions`, { reason: REASON }, fresh.token);
  const S = typeof sess.body === "object" ? String(sess.body?.id ?? "") : "";
  const t4 = now();
  const inSess = S ? await j("GET", `/api/system/firms/${A}`, undefined, fresh.token, { "x-support-session": S }) : { status: 0, body: null };
  const w4 = sql(`select coalesce((select id::text || '|' || coalesce(support_session_id::text, '') || '|' || coalesce(detail->>'supportReason', '') || '|' || coalesce(actor, '') from audit_event where firm_id = '${A}' and action = 'platform.system.firm_read' and at >= '${t4}' order by at desc limit 1), '')`);
  const [w4Id, w4Sess, w4Reason, w4Actor] = w4.split("|");
  ok("J-87 W4 (AUD-3b part 1; the ruling on #3675): our Platform Owner starts a READ support session into firm A with a reason (201); a read inside it (200) writes a line naming our staff member, with the session id and the reason exactly as entered",
    fresh.status === 200 && sess.status === 201 && sess.body?.mode === "READ" && inSess.status === 200 && w4Sess === S && w4Reason === REASON && (w4Actor ?? "").includes(ourId), { signIn: fresh.status, start: sess.status, read: inSess.status, line: w4.slice(0, 200) });

  // ---------------------------------------------------------------------------------------- W5-W7 the firm sees them, by screens
  const signIn = async (firmKey: string, email: string, width: number): Promise<Page> => {
    const p = await ctxFor(width);
    await p.goto(`${BASE}/account`);
    await p.getByLabel("Firm key").fill(firmKey); await p.getByLabel("Work email").fill(email); await p.getByRole("button", { name: "Sign in", exact: true }).click();
    await p.getByLabel("Firm key").waitFor({ state: "detached", timeout: 20_000 });
    await p.locator("main h1").first().waitFor({ timeout: 20_000 });
    return p;
  };
  const staffAccess = async (p: Page) => {
    // PF-11s: My account › Your data › Activity log (AUD-4s C5).
    await openHub(p);   // ADOPT-13: Your data is in the settings hub (Settings in the side menu)
    const menu = hubItem(p, "/platform/your-data");
    const fromMenu = (await menu.count()) > 0;
    if (fromMenu) { await menu.first().click(); const hub = p.locator('[data-your-data-link="/platform/activity-log"]'); await hub.waitFor({ timeout: 15_000 }); await hub.click(); } else await p.goto(`${BASE}/platform/activity-log`);
    const f = p.getByRole("button", { name: /ExpatReady staff access/i });
    await f.waitFor({ timeout: 15_000 }); await f.click();
    await p.getByText("ExpatReady staff only").first().waitFor({ timeout: 10_000 }).catch(() => undefined);
    // The list has loaded once its sentence reads back the filter (never a fixed wait; reviewer minor on #4477).
    // The sentence reads the filter back at once (placeholder rows stay while the new answer loads), so the list must also
    // be no longer busy (reviewer minor).
    const loaded = await p.locator("[data-audit-sentence]").filter({ hasText: /ExpatReady staff/i }).waitFor({ timeout: 15_000 }).then(() => true, () => false)
      && await p.locator("[data-audit-list]:not([aria-busy])").waitFor({ timeout: 15_000 }).then(() => true, () => false);
    return { fromMenu, loaded };
  };
  for (const width of [1440, 1024, 400]) {
    const p = await signIn("sample-firm", emailOf("user-R"), width);
    const { fromMenu, loaded } = await staffAccess(p);
    const rowOf = (id: string) => p.locator(`[data-audit-line="${id}"]`);
    const shownAll = loaded && (await rowOf(w1Id).count()) === 1 && (await rowOf(w2Id).count()) === 1 && (await rowOf(w4Id).count()) === 1;
    const pill = width >= 640 ? shownAll && await rowOf(w4Id).getByText("Support session").isVisible() : shownAll;
    if (shownAll) { await p.locator(`[data-audit-when="${w4Id}"]`).focus(); await p.keyboard.press("Enter"); }
    const open = p.locator(`#audit-open-${w4Id}`);
    const isOpen = shownAll && await open.waitFor({ timeout: 5_000 }).then(() => true, () => false);
    if (isOpen) { await open.locator("[data-audit-raw] summary").focus(); await p.keyboard.press("Enter"); }
    const txt = isOpen ? await open.innerText() : "";
    ok(`J-87 W5 at ${width} px (AUD-4s; R1.88's first step): firm A's Owner signs in on the card, opens Activity log ${width === 1440 ? "from the My account menu (no address typed)" : "(menu or page)"}, presses ExpatReady staff access: W1's, W2's and W4's lines show${width >= 640 ? ", W4's marked Support session" : ""}; opened by keyboard, its raw detail holds the session id and the reason`,
      (width !== 1440 || fromMenu) && shownAll && pill && isOpen && /ExpatReady/.test(txt) && txt.includes(S) && txt.includes(REASON), { fromMenu, loaded, shownAll, pill, isOpen, session: txt.includes(S), reason: txt.includes(REASON) });
    const sideways = await p.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
    const v = (await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations;
    ok(`J-87 W7 at ${width} px: no sideways scroll, no WCAG 2.2 A/AA violation (axe)`, !sideways && v.length === 0, { sideways, axe: v.map((x) => x.id) });
    await p.context().close();
  }
  const pB = await signIn("sample-solo", emailOf("user-S"), 1440);
  const b = await staffAccess(pB);
  const leaked = (await pB.locator(`[data-audit-line="${w1Id}"], [data-audit-line="${w2Id}"], [data-audit-line="${w4Id}"]`).count()) + ((await pB.content()).includes(S) ? 1 : 0);
  ok("J-87 W6: firm B's Owner, the same page and filter, its list loaded: no line of firm A's (not W1's, W2's or W4's, nor the session id)", b.loaded && leaked === 0, { loaded: b.loaded, leaked });
  await pB.context().close();
  ok("J-87 W7: no page error", errors.length === 0, errors.slice(0, 3));
} finally {
  await browser.close(); await db.$disconnect();
}
process.exit(summary() ? 1 : 0);
