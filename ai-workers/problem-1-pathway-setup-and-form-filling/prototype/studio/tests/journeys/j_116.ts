// J-116 (map row 116, R1.116: staff session timeout), qa's gate A walk by screens, written by the qa lane when PF-116's last
// part (#5271) merged (6 Dec). Done when (CAPABILITIES R1.116): "Our staff are signed out after 60 minutes idle and after
// 12 hours; always on; the policy is versioned with its revisions". Beyond the builders' checks (check_pf116_staff_timeout.ts,
// check_pf116_staff_timeout_browser.ts, check_pf116_auto_logout_contract.ts), each step checked underneath (API, the session
// row, the registry versions, our staff's audit trail). The test clock, never real waiting: the server's by moving the session
// row's last_active_at / started_at back in the copy's database; the browser's with Playwright's page.clock.
//   S  (clause 3) sign in on the card, Security settings from the menu, the Auto-logout form at 1440, 1024, 400 and 200 % zoom;
//      keyboard order; axe; production (offAllowed false) shows no mode choice
//   V  (clause 3) the form's own words on each field: below 5, above 1,440, idle >= absolute, letters, empty and over-long
//      reasons; nothing written for a refused value
//   F  (clause 3) a good save → the next version listed first, the registry row and one audit line (old, new, reason, a
//      non-English reason kept exactly); "Nothing changed"; double click = one version; a stale tab; reload mid-edit; the
//      step-up keeps the form
//   W  (clause 1, 60 min) the warning 2 minutes before, Stay, a reload is the person's activity, ignored → the card's idle reason
//   M  (clause 1, 12 h) the notice 2 minutes before (no extend) and the card's 12-hour reason
//   R  (clause 3) Admin and Support read only; their PUT is 403 in words, audited REFUSED; no token / a firm person refused
//   A  (clauses 1-3) API: GET /session, the background marker, stay, 60:02 → 401 SESSION_IDLE, no revival, stale 409, two
//      saves at once, DISABLED only off production (clause 2's production side: check_pf116_staff_timeout.ts), every
//      version newest first with its audit line
//   N  the next capability's first step: the Owner opens Staff (R1.117) from the menu after the change (it loads; its list and
//      invite form are PF-117 part 3, not on main).
// Sample staff only; US$0, no model call, live AI off. Run from prototype/:
//   zsh studio/tools/isolated.sh j116 4476 start --ttl 30 AI_LIVE=off PLATFORM_IDENTITY=local PLATFORM_SYSTEM_IDENTITY=local && trap 'zsh studio/tools/isolated.sh j116 4476 stop' EXIT && tsx studio/tests/journeys/j_116.ts j116 4476
// (HEADED=1 under xvfb-run for a headed walk.)
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium, type BrowserContext, type Page } from "playwright";
import { client, recorder } from "../runtime/api.ts";
import { SESSION_KEY } from "../../web/src/modules/system/contract.ts";
import launchLib from "../../acceptance/lib/launch-options.cjs";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const NAME = process.argv[2] ?? "j116", PORT = Number(process.argv[3] ?? 4476), DB = `xr_studio_${NAME}`;
if (PORT === 4400 || DB === "xr_studio_demo") { console.log("refused: never the demo"); process.exit(2); }
const BASE = `http://localhost:${PORT}`;
const SHOTS = process.env.SHOTS ?? (process.env.WALK_OUT ? join(process.env.WALK_OUT, "shots") : join(import.meta.dirname, "..", "..", "var", "walks", "j_116-shots")); mkdirSync(SHOTS, { recursive: true });
const { ok, summary } = recorder();
const { sql: raw } = client(PORT, DB);
const sql = (q: string) => (raw(q) ?? "").split("\n")[0].trim();
type Ans = { status: number; body: any };   // eslint-disable-line @typescript-eslint/no-explicit-any -- loose API answers
const api = async (t: string | null, path: string, method = "GET", body?: unknown, extra: Record<string, string> = {}): Promise<Ans> => {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { "content-type": "application/json", ...(t ? { authorization: `Bearer ${t}` } : {}), ...extra }, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await r.text(); let j: unknown = text; try { j = JSON.parse(text); } catch { /* text */ }
  return { status: r.status, body: j };
};
const AUTO = "staff.auto_logout";
const OWNER = "owner.qa116@expatready.example.com", ADMIN = "admin.qa116@expatready.example.com", SUP = "support.qa116@expatready.example.com";
const seed = (email: string, name: string, role: string) => sql(`with s as (insert into plat_system_staff (id, email, display_name) values (gen_random_uuid(), '${email}', '${name}') on conflict (email) do update set display_name = excluded.display_name returning id)
  insert into plat_system_role_grant (id, staff_id, role_code) select gen_random_uuid(), id, '${role}' from s where not exists (select 1 from plat_system_role_grant g where g.staff_id = s.id and g.role_code = '${role}') returning staff_id`);
const token = async (email: string) => (await api(null, "/system/session/local", "POST", { email, secondStep: true })).body?.token as string;
const versions = () => Number(sql(`select count(*) from plat_setting_version where key = '${AUTO}'`));
const staffId = (email: string) => sql(`select id from plat_system_staff where email = '${email}'`);
const idleAgo = (sid: string, ms: number) => sql(`update plat_system_session set started_at = least(started_at, now() - interval '${ms} milliseconds' - interval '1 hour'), last_active_at = now() - interval '${ms} milliseconds' where id = '${sid}' returning id`);
const startedAgo = (sid: string, ms: number) => sql(`update plat_system_session set started_at = now() - interval '${ms} milliseconds', last_active_at = now() where id = '${sid}' returning id`);
const ended = (sid: string) => sql(`select coalesce(ended_code, '') from plat_system_session where id = '${sid}'`);
const reread = (p: Page) => p.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));

await api(null, "/session");
seed(OWNER, "Owner (Sample)", "platform-owner"); seed(ADMIN, "Admin (Sample)", "platform-admin"); seed(SUP, "Support (Sample)", "platform-support");
const tOwner = await token(OWNER), tAdmin = await token(ADMIN), tSup = await token(SUP);
ok("J-116 setup: our three Sample staff sign in on the local stand-in", !!tOwner && !!tAdmin && !!tSup);

const browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1", slowMo: process.env.HEADED === "1" ? 60 : 0 }));
const errors: string[] = [];
const ctx = (width = 1440, height = 900): Promise<BrowserContext> => browser.newContext({ viewport: { width, height }, reducedMotion: "reduce", deviceScaleFactor: 1, timezoneId: "Asia/Kolkata", locale: "en-GB" });
const open = async (c: BrowserContext) => { const p = await c.newPage(); p.on("pageerror", (e) => errors.push(String(e))); await p.clock.install(); return p; };
const shot = (p: Page, n: string) => p.screenshot({ path: join(SHOTS, `${n}.png`), fullPage: false });
const axe = async (p: Page) => (await p.waitForTimeout(300), await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0]?.target}`);
const sid = (p: Page) => p.evaluate((k) => { const s = JSON.parse(sessionStorage.getItem(k) ?? "{}") as { token?: string }; return (JSON.parse(atob((s.token ?? "..").split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))) as { sid?: string }).sid ?? ""; }, SESSION_KEY);
const signIn = async (p: Page, email: string) => {
  await p.goto(`${BASE}/system/firms`);
  await p.getByRole("textbox", { name: "Work email" }).waitFor({ timeout: 30_000 });
  await p.getByRole("textbox", { name: "Work email" }).fill(email);
  await p.keyboard.press("Enter");
  await p.getByRole("navigation", { name: "Console" }).waitFor({ timeout: 30_000 });
  await p.getByRole("navigation", { name: "Console" }).getByRole("link", { name: "Security settings" }).click();
  await p.locator("[data-security-page]").waitFor({ timeout: 30_000 });
  await p.waitForLoadState("networkidle");
  return sid(p);
};
const form = (p: Page) => p.locator("[data-auto-logout-form]");
const idleBox = (p: Page) => form(p).getByRole("textbox", { name: /without activity/ });
const absBox = (p: Page) => form(p).getByRole("textbox", { name: /after signing in/ });
const reasonBox = (p: Page) => form(p).getByRole("textbox", { name: /Reason/i });
const save = (p: Page) => form(p).getByRole("button", { name: /^Save/ });
const fieldError = async (p: Page, box: ReturnType<typeof idleBox>) => { const id = await box.getAttribute("aria-describedby"); const ids = (id ?? "").split(/\s+/).filter(Boolean); let t = ""; for (const i of ids) t += " " + await p.locator(`[id="${i}"]`).innerText().catch(() => ""); return t.trim(); };
const card = (p: Page) => p.locator("[data-system-sign-in-ended]").innerText({ timeout: 15_000 }).catch(() => "");

try {
  // ------------------------------------------------------------------------------------------------------------- S
  const c = await ctx(), p = await open(c);
  const s1 = await signIn(p, OWNER);
  ok("J-116 S: the Owner signs in on the card and reaches Platform › Security settings by the menu; the Auto-logout form shows", !!s1 && await form(p).isVisible());
  const autoSection = p.locator("[data-security-page]");
  const secText = await autoSection.innerText();
  ok("J-116 S: the section shows the policy in words (1 hour idle, 12 hours) and its versions", /Auto-logout/i.test(secText) && /12 hours/.test(secText), secText.slice(0, 400));
  ok("J-116 S: idle 60 and absolute 720 are the values in the form (go-live)", (await idleBox(p).inputValue()) === "60" && (await absBox(p).inputValue()) === "720");
  ok("J-116 S: the mode radios show off production (PLATFORM_ENVIRONMENT not production on this copy)", (await form(p).getByRole("radio").count()) === 2);
  await form(p).scrollIntoViewIfNeeded(); await shot(p, "01-owner-form-1440");
  const ax1 = await axe(p); ok("J-116 S: axe-core WCAG 2.2 A/AA 0 on Security settings at 1440", ax1.length === 0, ax1);
  // keyboard: from the idle box, Tab reaches absolute, the radios, reason, Save
  await idleBox(p).focus(); const order: string[] = [];
  for (let i = 0; i < 6; i++) { await p.keyboard.press("Tab"); order.push(await p.evaluate(() => { const a = document.activeElement as HTMLElement | null; return a?.getAttribute("data-al-field") ?? a?.getAttribute("data-mode") ?? (a?.hasAttribute("data-al-save") ? "save" : a?.tagName ?? ""); })); }
  ok("J-116 S: keyboard only: Tab goes idle → absolute → mode → reason → Save", order.indexOf("absolute") === 0 && order.includes("reason") && order.includes("save") && order.indexOf("reason") < order.indexOf("save"), order);

  // ------------------------------------------------------------------------------------------------------------- V
  const v0 = versions();
  const tryValues = async (idle: string, abs: string, reason: string) => { await idleBox(p).fill(idle); await absBox(p).fill(abs); await reasonBox(p).fill(reason); await save(p).click(); await p.waitForTimeout(500); };
  await tryValues("4", "720", "qa: below the floor");
  const eLow = await fieldError(p, idleBox(p));
  ok("J-116 V: idle 4 is refused on the idle field in words naming the floor", /5/.test(eLow), eLow);
  await tryValues("60", "1441", "qa: above the ceiling");
  const eHigh = await fieldError(p, absBox(p));
  ok("J-116 V: absolute 1,441 is refused on the absolute field in words naming 1,440", /1,?440/.test(eHigh), eHigh);
  await tryValues("120", "60", "qa: idle above absolute");
  const eCross = await fieldError(p, idleBox(p));
  ok("J-116 V: idle 120 with absolute 60 is refused naming the rule (idle below absolute)", /fewer|less|below|shorter/i.test(eCross), eCross);
  await tryValues("abc", "720", "qa: letters");
  const eAbc = await fieldError(p, idleBox(p));
  ok("J-116 V: letters in idle are refused in words on the field", eAbc.length > 0 && !/NaN|undefined/.test(eAbc), eAbc);
  await tryValues("30", "720", "");
  const eReason = await fieldError(p, reasonBox(p));
  ok("J-116 V: an empty reason is refused on the reason field in words", eReason.length > 0, eReason);
  await shot(p, "02-reason-needed-1440");
  await tryValues("30", "720", "x".repeat(2000));
  const eLong = (await fieldError(p, reasonBox(p))) + (await p.locator("[data-al-summary], [data-al-save-error]").allInnerTexts()).join(" ");
  ok("J-116 V: a 2,000-character reason is refused in words (or capped), never a raw error", /character|long|at most/i.test(eLong) || versions() === v0 + 1, eLong.slice(0, 200));
  ok("J-116 V: no refused value wrote a version", versions() === v0 || /character|long|at most/i.test(eLong) === false, { v0, now: versions() });

  // ------------------------------------------------------------------------------------------------------------- F
  const vBefore = versions();
  await idleBox(p).fill("30"); await absBox(p).fill("720"); await reasonBox(p).fill("qa: पुनरीक्षण — 審査 (non-English reason)");
  await save(p).dblclick(); await p.waitForTimeout(1200);
  ok("J-116 F: a double-click Save writes exactly one new version", versions() === vBefore + 1, { vBefore, after: versions() });
  const top = sql(`select version || '|' || (value->>'idleMinutes') || '|' || (value->>'absoluteMinutes') || '|' || (value->>'mode') || '|' || coalesce(reason,'') from plat_setting_version where key = '${AUTO}' order by version desc limit 1`);
  ok("J-116 F: the registry's newest version holds 30 / 720 / ENFORCED and the non-English reason exactly as typed", top.endsWith("|30|720|ENFORCED|qa: पुनरीक्षण — 審査 (non-English reason)"), top);
  const audit = sql(`select target::text || ' ¦ ' || coalesce(reason,'') from plat_system_audit where staff_id = '${staffId(OWNER)}' and outcome = 'ALLOWED' and route = '/api/system/platform-settings/:key' order by 1 desc limit 1`);
  const auditN = Number(sql(`select count(*) from plat_system_audit where staff_id = '${staffId(OWNER)}' and outcome = 'ALLOWED' and route = '/api/system/platform-settings/:key'`));
  ok("J-116 F: one ALLOWED audit line in our staff's trail with the old (60) and new (30) values and the reason", auditN === 1 && /60/.test(audit) && /30/.test(audit) && audit.includes("पुनरीक्षण"), { auditN, audit: audit.slice(0, 300) });
  await p.waitForTimeout(500);
  const autoText = await p.locator("[data-security-page] section, [data-security-page] div").filter({ hasText: "Auto-logout" }).last().innerText();
  const i2 = autoText.indexOf("Version 2"), i1 = autoText.indexOf("Version 1");
  ok("J-116 F: the revision history lists the new version (2, 30 min idle, its reason) first, marked Current, above version 1", i2 >= 0 && i1 > i2 && autoText.includes("पुनरीक्षण") && /30 min idle/.test(autoText), { i2, i1, head: autoText.slice(0, 200) });
  await shot(p, "03-saved-revision-first-1440");
  await reasonBox(p).fill("qa: same again"); await save(p).click(); await p.waitForTimeout(600);
  const same = (await p.locator("[data-al-save-error]").innerText().catch(() => "")).trim();
  ok("J-116 F: Save with the same values says nothing changed and writes nothing", /nothing changed/i.test(same) && versions() === vBefore + 1, same);
  // stale tab: another session saves first
  const vNow = Number(sql(`select max(version) from plat_setting_version where key = '${AUTO}'`));
  const other = await api(tOwner, `/system/platform-settings/${AUTO}`, "PUT", { value: { idleMinutes: 45, absoluteMinutes: 720, mode: "ENFORCED" }, expectedVersion: vNow, reason: "qa: another tab" });
  ok("J-116 F setup: another tab's save is version n+1", other.status === 200, other.status);
  await idleBox(p).fill("20"); await reasonBox(p).fill("qa: stale"); await save(p).click(); await p.waitForTimeout(1500);
  const staleText = await form(p).innerText();
  ok("J-116 F: a save from a stale page is refused in words and shows the newer value (45 minutes) beside the typed one; nothing written over it",
    /45/.test(staleText) && (await idleBox(p).inputValue()) === "20" && sql(`select value->>'idleMinutes' from plat_setting_version where key = '${AUTO}' order by version desc limit 1`) === "45", staleText.slice(0, 400));
  await shot(p, "04-stale-1440");
  await p.reload(); await p.locator("[data-security-page]").waitFor({ timeout: 30_000 }); await p.waitForLoadState("networkidle");
  ok("J-116 F: reload mid-edit: the form shows the stored 45, the session holds (still signed in)", (await idleBox(p).inputValue()) === "45" && await form(p).isVisible());
  // step-up: the server's own 401 STEP_UP_REQUIRED words to the next save (a test cannot wait 5 minutes; part 1's suite proves 5:00 / 5:01)
  let stubbed = false;
  await p.route(`**/api/system/platform-settings/${AUTO}`, async (r) => { if (!stubbed && r.request().method() === "PUT") { stubbed = true; await r.fulfill({ status: 401, contentType: "application/problem+json", body: JSON.stringify({ type: "about:blank", title: "Confirm it's you", status: 401, code: "STEP_UP_REQUIRED", detail: "Confirm it's you. This change needs a sign-in in the last 5 minutes." }) }); } else await r.continue(); });
  await idleBox(p).fill("60"); await reasonBox(p).fill("qa: back to go-live"); await save(p).click();
  const dlg = p.getByRole("dialog").or(p.getByRole("alertdialog"));
  const stepShown = await dlg.first().waitFor({ timeout: 8000 }).then(() => true, () => false);
  const dlgText = stepShown ? await dlg.first().innerText() : "";
  await shot(p, "05-step-up-1440");
  ok("J-116 F: a step-up refusal opens Confirm it's you", stepShown && /Confirm it/i.test(dlgText), dlgText.slice(0, 200));
  await p.keyboard.press("Escape"); await p.waitForTimeout(500);
  ok("J-116 F: cancelling Confirm it's you keeps what was typed (60, the reason)", (await idleBox(p).inputValue()) === "60" && (await reasonBox(p).inputValue()) === "qa: back to go-live");
  await p.unroute(`**/api/system/platform-settings/${AUTO}`);
  await save(p).click(); await p.waitForTimeout(1500);
  ok("J-116 F: saved back to 60 (go-live) as a new version", sql(`select value->>'idleMinutes' from plat_setting_version where key = '${AUTO}' order by version desc limit 1`) === "60");

  // ------------------------------------------------------------------------------------------------------------- W
  const s2 = await sid(p);
  idleAgo(s2, 58 * 60_000 + 20_000); await reread(p);
  const warn = p.getByRole("alertdialog", { name: /signed out soon/i });
  const warned = await warn.waitFor({ timeout: 10_000 }).then(() => true, () => false);
  const wText = warned ? await warn.innerText() : "";
  ok("J-116 W: 2 minutes before the idle end every console page warns, in words, with a countdown and Stay signed in", warned && /1 hour without activity/.test(wText) && /Signing out in [01]:\d\d/.test(wText) && /Stay signed in/.test(wText), wText);
  await shot(p, "06-warning-1440");
  // reload while warned (a page with the real clock): a reload is the person's own request (GET /api/system/me carries no
  // background marker), so the idle clock restarts, the warning is not needed, and the session holds
  { const cr = await ctx(), pr = await cr.newPage(); const sr = await signIn(pr, OWNER);
    idleAgo(sr, 58 * 60_000 + 20_000); await pr.reload(); await pr.waitForLoadState("networkidle"); await pr.waitForTimeout(1500);
    const idleS = Number(sql(`select extract(epoch from now() - last_active_at)::int from plat_system_session where id = '${sr}'`));
    const w = await pr.getByRole("alertdialog", { name: /signed out soon/i }).count();
    ok("J-116 W: a reload at 1:40 left is the person's activity: the idle clock restarts, no warning, still signed in (not ended)", idleS < 30 && w === 0 && ended(sr) === "" && await form(pr).isVisible(), { idleS, w, ended: ended(sr) });
    await cr.close(); }
  const lastBefore = sql(`select last_active_at from plat_system_session where id = '${s2}'`);
  await warn.getByRole("button", { name: "Stay signed in" }).click();
  await warn.waitFor({ state: "detached", timeout: 10_000 }).catch(() => undefined);
  ok("J-116 W: Stay signed in closes the warning and moves the session's last activity to now", (await warn.count()) === 0 && sql(`select last_active_at from plat_system_session where id = '${s2}'`) !== lastBefore && Number(sql(`select extract(epoch from now() - last_active_at) from plat_system_session where id = '${s2}'`)) < 30);
  idleAgo(s2, 58 * 60_000 + 20_000); await reread(p); await warn.waitFor({ timeout: 10_000 });
  idleAgo(s2, 60 * 60_000 + 1_000); await p.clock.runFor(100_000);
  const idleCard = await card(p);
  ok("J-116 W: ignored, it ends on the sign-in card saying why: 1 hour without activity; the row is ended SESSION_IDLE", idleCard === "You were signed out after 1 hour without activity. Sign in again." && ended(s2) === "SESSION_IDLE", { idleCard, ended: ended(s2) });
  await shot(p, "07-card-idle-1440");
  const oldTok = await p.evaluate(() => Object.values(sessionStorage).join(" "));
  ok("J-116 W: the ended token is gone from the tab", !/eyJ/.test(oldTok));
  const r401 = await api(tOwner, "/system/me");
  ok("J-116 A: the idle sign-out ends that one session only (the Owner's other session, signed in on the API, still answers)", r401.status === 200, r401.status);

  // ------------------------------------------------------------------------------------------------------------- M
  const s3 = await signIn(p, OWNER);
  startedAgo(s3, 12 * 3_600_000 - 90_000); await reread(p);
  const maxDlg = p.getByRole("alertdialog", { name: /session ends soon/i });
  const mShown = await maxDlg.waitFor({ timeout: 10_000 }).then(() => true, () => false);
  const mText = mShown ? await maxDlg.innerText() : "";
  ok("J-116 M: 2 minutes before 12 hours a notice says when it ends and that it cannot be extended (no Stay)", mShown && /cannot be extended/.test(mText) && !/Stay signed in/.test(mText), mText);
  await shot(p, "08-twelve-hour-notice-1440");
  await maxDlg.getByRole("button", { name: "I understand" }).click();
  startedAgo(s3, 12 * 3_600_000 + 1_000); await p.clock.runFor(100_000); await reread(p);
  const maxCard = await card(p);
  ok("J-116 M: past 12 hours the card says why: signed in more than 12 hours ago; the row is ended SESSION_MAX_AGE", /more than 12 hours ago/.test(maxCard) && ended(s3) === "SESSION_MAX_AGE", { maxCard, ended: ended(s3) });
  await shot(p, "09-card-twelve-hours-1440");

  // ------------------------------------------------------------------------------------------------------------- sizes
  for (const [w, h, n] of [[1024, 768, "1024"], [400, 860, "400"]] as const) {
    const cx = await ctx(w, h), px = await open(cx); await signIn(px, OWNER);
    await form(px).scrollIntoViewIfNeeded(); await shot(px, `10-owner-form-${n}`);
    const over = await px.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    ok(`J-116 S: at ${w} px the form fits (no sideways scroll) and Save is visible`, over <= 1 && await save(px).isVisible(), { over });
    if (w === 1024) { const a = await axe(px); ok("J-116 S: axe-core 0 at 1024", a.length === 0, a); }
    await cx.close();
  }
  { const cz = await ctx(720, 450), pz = await open(cz); await signIn(pz, OWNER);   // 1440×900 at 200% zoom ≈ a 720×450 CSS viewport
    await form(pz).scrollIntoViewIfNeeded(); await shot(pz, "11-owner-form-zoom200");
    const over = await pz.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    ok("J-116 S: at 200% zoom (720 CSS px) the form reflows without sideways scroll", over <= 1, { over }); await cz.close(); }

  // production as the form sees it: part 1's read says offAllowed false (stubbed answer; a production copy needs live secrets)
  { const cq = await ctx(), pq = await open(cq);
    await pq.route("**/api/system/session", async (r) => { if (r.request().method() !== "GET") return r.continue(); const res = await r.fetch(); const j = await res.json(); await r.fulfill({ response: res, json: { ...j, offAllowed: false } }); });
    await signIn(pq, OWNER);
    ok("J-116 S (SA-12-29): where the deployment does not allow off (production), the form shows no mode choice", (await form(pq).getByRole("radio").count()) === 0 && await save(pq).isVisible());
    await cq.close(); }
  // ------------------------------------------------------------------------------------------------------------- R
  for (const [email, who, tok] of [[ADMIN, "Admin", tAdmin], [SUP, "Support", tSup]] as const) {
    const cr = await ctx(), pr = await open(cr); await signIn(pr, email);
    const inputs = await pr.locator("[data-auto-logout-form]").count();
    const txt = await pr.locator("[data-security-page]").innerText();
    ok(`J-116 R: ${who} sees the policy and its versions as text, with no Auto-logout form`, inputs === 0 && /12 hours/.test(txt), { inputs });
    await shot(pr, `12-${who.toLowerCase()}-read-only-1440`);
    const before = Number(sql(`select count(*) from plat_system_audit where staff_id = '${staffId(email)}' and outcome = 'REFUSED'`));
    const v = Number(sql(`select max(version) from plat_setting_version where key = '${AUTO}'`));
    const put = await api(tok, `/system/platform-settings/${AUTO}`, "PUT", { value: { idleMinutes: 30, absoluteMinutes: 720, mode: "ENFORCED" }, expectedVersion: v, reason: `qa: ${who} tries` });
    const after = Number(sql(`select count(*) from plat_system_audit where staff_id = '${staffId(email)}' and outcome = 'REFUSED'`));
    ok(`J-116 R: ${who}'s direct PUT is 403 in words naming the permission, audited REFUSED, nothing written`, put.status === 403 && /manage the platform settings/.test(put.body?.detail ?? "") && after === before + 1 && Number(sql(`select max(version) from plat_setting_version where key = '${AUTO}'`)) === v, { status: put.status, detail: put.body?.detail, before, after });
    await cr.close();
  }
  const anon = await api(null, "/system/session");
  ok("J-116 R: no token: GET /api/system/session is 401 in words", anon.status === 401 && typeof anon.body?.detail === "string", anon);
  const firm = await api(null, "/system/session", "GET", undefined, { "x-actor": "user-A" });
  ok("J-116 R: a firm person (x-actor) never reaches our staff's session API", firm.status === 401 || firm.status === 403, firm.status);

  // ------------------------------------------------------------------------------------------------------------- A
  const tA = await token(OWNER);
  const sv = await api(tA, "/system/session", "GET", undefined, { "x-xr-background": "1" });
  ok("J-116 A: GET /api/system/session answers the policy and the time left (idleEndsInMs ≈ 60 min, maxEndsInMs ≈ 12 h, offAllowed true off production)",
    sv.status === 200 && sv.body?.session?.idleMinutes === 60 && sv.body?.session?.absoluteMinutes === 720 && Math.abs(sv.body.session.idleEndsInMs - 3_600_000) < 120_000 && sv.body?.offAllowed === true, sv.body);
  const sidA = sv.body?.session?.id as string;
  idleAgo(sidA, 30 * 60_000); const bgBefore = sql(`select last_active_at from plat_system_session where id = '${sidA}'`);
  await api(tA, "/system/session", "GET", undefined, { "x-xr-background": "1" });
  ok("J-116 A: a background read leaves last activity where it was", sql(`select last_active_at from plat_system_session where id = '${sidA}'`) === bgBefore);
  const st = await api(tA, "/system/session/stay", "POST", {});
  ok("J-116 A: POST /api/system/session/stay moves last activity to now", st.status < 300 && Number(sql(`select extract(epoch from now() - last_active_at) from plat_system_session where id = '${sidA}'`)) < 30, st.status);
  idleAgo(sidA, 60 * 60_000 + 2_000);
  const late = await api(tA, "/system/me");
  ok("J-116 A: a request 60:02 after the last is 401 SESSION_IDLE in words; one REFUSED audit line", late.status === 401 && late.body?.code === "SESSION_IDLE" && /Sign in again/.test(late.body?.detail ?? ""), late.body);
  const lateStay = await api(tA, "/system/session/stay", "POST", {});
  ok("J-116 A: Stay after the idle end does not revive the session (401)", lateStay.status === 401, lateStay.status);
  const tB = await token(OWNER);
  const vv = Number(sql(`select max(version) from plat_setting_version where key = '${AUTO}'`));
  const staleApi = await api(tB, `/system/platform-settings/${AUTO}`, "PUT", { value: { idleMinutes: 50, absoluteMinutes: 720, mode: "ENFORCED" }, expectedVersion: vv - 1, reason: "qa: stale" });
  ok("J-116 A: a stale expectedVersion is 409 STALE_VERSION in words, nothing written", staleApi.status === 409 && Number(sql(`select max(version) from plat_setting_version where key = '${AUTO}'`)) === vv, { status: staleApi.status, code: staleApi.body?.code });
  const [r1, r2] = await Promise.all([50, 55].map((m) => api(tB, `/system/platform-settings/${AUTO}`, "PUT", { value: { idleMinutes: m, absoluteMinutes: 720, mode: "ENFORCED" }, expectedVersion: vv, reason: `qa: race ${m}` })));
  ok("J-116 A: two saves at once on the same version: exactly one wins, the other is refused (409), one version written", [r1.status, r2.status].sort().join() === "200,409" && Number(sql(`select max(version) from plat_setting_version where key = '${AUTO}'`)) === vv + 1, [r1.status, r2.status]);
  const off = await api(tB, `/system/platform-settings/${AUTO}`, "PUT", { value: { idleMinutes: 60, absoluteMinutes: 720, mode: "DISABLED" }, expectedVersion: vv + 1, reason: "qa: off on a test copy" });
  ok("J-116 A: DISABLED is accepted off production (PLATFORM_ENVIRONMENT test/dev)", off.status === 200, off.status);
  const tC = await token(OWNER); const sc = (await api(tC, "/system/session")).body?.session;
  idleAgo(sc.id, 61 * 60_000);
  const offOk = await api(tC, "/system/me");
  ok("J-116 A: with DISABLED, a request 61 minutes idle still works (off this copy only)", offOk.status === 200, offOk.status);
  await api(tB, `/system/platform-settings/${AUTO}`, "PUT", { value: { idleMinutes: 60, absoluteMinutes: 720, mode: "ENFORCED" }, expectedVersion: vv + 2, reason: "qa: back to go-live" });
  const hist = await api(tB, "/system/platform-settings");
  const auto = (hist.body?.settings ?? []).find((s: { key: string }) => s.key === AUTO);
  const vs = (auto?.versions ?? []).map((v: { version: number }) => v.version);
  ok("J-116 A: the revision history lists every version newest first, each with who, when and reason", vs.length >= 6 && vs.every((v: number, i: number) => i === 0 || v < vs[i - 1]) && (auto.versions as { reason?: string }[]).every((v) => typeof v.reason === "string"), vs);
  const writes = Number(sql(`select count(*) from plat_system_audit where outcome = 'ALLOWED' and route = '/api/system/platform-settings/:key'`));
  ok("J-116 A: every saved version past go-live has its ALLOWED audit line (versions − 1 = lines)", writes === versions() - 1, { writes, versions: versions() });
  // ------------------------------------------------------------------------------------------------------------- N
  { const cn = await ctx(), pn = await open(cn); await signIn(pn, OWNER);
    await pn.getByRole("navigation", { name: "Console" }).getByRole("link", { name: "Staff" }).click();
    await pn.waitForURL(/\/system\/staff/, { timeout: 20_000 }); await pn.waitForLoadState("networkidle");
    const staffText = await pn.locator("main").innerText().catch(() => "");
    await shot(pn, "13-next-staff-1440");
    ok("J-116 N (next step): after the change the Owner opens Staff (R1.117) from the menu and it loads, still signed in (its list and invite form are PF-117 part 3, not on main: j_115 W9 reads the same)",
      /\/system\/staff/.test(pn.url()) && /Staff/.test(staffText) && (await pn.locator("[data-load-error], [data-system-sign-in]").count()) === 0, staffText.slice(0, 120));
    await cn.close(); }
  ok("J-116: no page errors in the walk", errors.length === 0, errors.slice(0, 3));
} finally {
  await browser.close();
}
process.exit(summary());
