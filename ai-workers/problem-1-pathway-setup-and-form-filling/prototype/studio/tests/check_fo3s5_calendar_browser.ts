// FO-3s5 (R1.43; concept screens/fo-3-booking/concept.md FO-3sc, design/settings.html #c1; AG-4-40, AG-4-59, AG-4-43):
// My account › Calendar walked in a browser on an isolated copy (its own database and port, never :4400), on CalendarPort's
// fake through the copy's stand-in provider pages (local only), with the API and the database read underneath:
//   K1  keyboard only: Connect Google, the stand-in sign-in's Allow, back to Connected with the main calendar ticked; Family
//       ticked with Space and saved with Enter; the read-only calendar is never offered as the booking calendar;
//   J-C3 Cancel on the sign-in (Google answers it as an empty grant, CONNECT-PARTIAL-GRANT): the page says to tick every box, offers Try again, and nothing is stored;
//   J-C4 the provider refuses the connection: the next busy read marks it FAILED, the page says Needs reconnecting with
//       Reconnect, the public page still offers the host's hours; Reconnect by keyboard brings it back with the choices kept;
//   D1  Disconnect asks first in the concept's words; Escape and Keep keep it and return the focus to Disconnect; Disconnect
//       deletes the tokens and the page says Not connected;
//   W   walls: a staff member of another firm and the firm's Owner reach only their own connection (DELETE answers their own
//       empty one; a path naming the host's id is the one not-found; a body naming a staff id is refused 422); the host's
//       connection is untouched;
//   axe-core (WCAG 2.2 A/AA) on every state and the dialog; 375, 1024 and 1440 px with no sideways scroll.
// Sample data only, US$0, no model call, live AI off. Screenshots (deviceScaleFactor 1) in product/screens/FO-3s5/screenshots/.
// Run from prototype/:
//   zsh studio/tools/isolated.sh fo3s5 4435 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_fo3s5_calendar_browser.ts 4435 xr_studio_fo3s5
// (the form run-suites.sh reads; it starts and stops the copy itself. By hand, stop it after: isolated.sh fo3s5 4435 stop)
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium, type Page } from "playwright";
import { client, recorder } from "./runtime/api.ts";
import shell from "./lib/shell.cjs"; // UI-3a: My account's entries are in the user menu (UI-SHELL-TESTS)

const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");
const launchLib = createRequire(import.meta.url)("../acceptance/lib/launch-options.cjs") as { chromiumOptions: (o: Record<string, unknown>) => Record<string, unknown> };
const [PORT, DBNAME] = [Number(process.argv[2] ?? 4435), process.argv[3] ?? "xr_studio_fo3s5"];
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`, SLUG = "sample-free-consultation";
const SHOTS = join(import.meta.dirname, "..", "..", "..", "product", "screens", "FO-3s5", "screenshots"); mkdirSync(SHOTS, { recursive: true });
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => rawSql(q).split("\n")[0].trim();
type Ans = { status: number; body: any };   // eslint-disable-line @typescript-eslint/no-explicit-any -- API answers are read loosely, as in the other checks
const api = async (t: string | null, method: string, path: string, body?: unknown): Promise<Ans> => {
  const r = await fetch(`${BASE}/api${path}`, { method, redirect: "manual", headers: { "content-type": "application/json", ...(t ? { authorization: `Bearer ${t}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await r.text(); let b: unknown = text; try { b = JSON.parse(text); } catch { /* text */ }
  return { status: r.status, body: b };
};
const testPage = (path: string) => fetch(`${BASE}/api/public/fake-calendar/${path}`, { method: "POST", redirect: "manual", headers: { "content-type": "application/x-www-form-urlencoded" }, body: "" });
const axe = async (p: Page, inDialog = false) => (await p.waitForTimeout(250), await new AxeBuilder({ page: p }).include(inDialog ? '[role="dialog"]' : "main").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations;
const ids = (v: { id: string }[]) => v.map((x) => x.id);
const shot = (p: Page, name: string) => p.screenshot({ path: join(SHOTS, `${name}.png`), fullPage: true });
const state = (p: Page) => p.locator("[data-calendar-state]").first().getAttribute("data-calendar-state");
/** Tab until the focused element matches, at most n presses: keyboard only. */
async function tabTo(p: Page, selector: string, n = 150): Promise<boolean> {
  for (let i = 0; i < n; i++) { await p.keyboard.press("Tab"); if (await p.evaluate((s) => !!document.activeElement?.matches(s), selector)) return true; }
  return false;
}

const A = sql(`select id from platform_firm where key = 'sample-firm'`);
if (!A) { console.error("STOP  no Sample firm on this copy (start it with isolated.sh)"); process.exit(2); }
if (sql(`select count(*) from fo_calendar_connection`) !== "0") { console.error("STOP  this copy already holds a calendar connection: start a fresh isolated copy"); process.exit(2); }
const host = sql(`select s.id || '|' || s.email from platform_staff s, fo_consultation_type t where t.firm_id = '${A}' and t.slug = '${SLUG}' and s.id = any(t.host_staff_ids) limit 1`);
const [hostId, hostEmail] = host.split("|");
const ownerEmail = sql(`select email from platform_staff where firm_id = '${A}' and actor_id = 'user-O'`);
const otherEmail = sql(`select s.email from platform_staff s join platform_firm f on f.id = s.firm_id where f.key = 'sample-solo' limit 1`);
const signIn = async (firmKey: string, email: string) => String((await api(null, "POST", "/platform/session/local", { firmKey, email, secondStep: true })).body?.token ?? "");
const hostRow = () => sql(`select count(*) from fo_calendar_connection where staff_id = '${hostId}'`);

const browser = await chromium.launch(launchLib.chromiumOptions({ headless: !process.env.HEADED }));
try {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce", deviceScaleFactor: 1 }), p = await ctx.newPage();
  await p.goto(`${BASE}/account`);
  await p.getByLabel("Firm key").fill("sample-firm"); await p.getByLabel("Work email").fill(hostEmail); await p.getByRole("button", { name: "Sign in", exact: true }).click();
  await p.locator("[data-account], [data-terms-page]").first().waitFor({ timeout: 20_000 }).catch(() => undefined);
  await p.goto(`${BASE}/account`); await p.waitForLoadState("networkidle").catch(() => undefined);
  ok("FO-3s5: My account lists Calendar, which opens the section", (await shell.accountSectionCount(p, "/account/calendar")) >= 1);   // UI-3a: in the user menu
  await p.goto(`${BASE}/account/calendar`); await p.locator("[data-calendar-state]").first().waitFor({ timeout: 20_000 });
  const v0 = await axe(p); await shot(p, "01-not-connected-1440");
  ok("FO-3s5: Not connected, with the concept's intro and one Connect Google (Microsoft hidden, R1.43-later); no WCAG 2.2 A/AA violation",
    (await state(p)) === "not-connected" && (await p.getByText("Connect your own calendar so we never offer a time you are busy.").count()) >= 1
    && (await p.getByRole("button", { name: "Connect Google" }).count()) === 1 && (await p.getByRole("button", { name: "Connect Microsoft" }).count()) === 0 && v0.length === 0, ids(v0));

  // J-C3: Cancel on the sign-in
  await p.getByRole("button", { name: "Connect Google" }).click();
  await p.getByRole("button", { name: "Cancel" }).click({ timeout: 20_000 });
  await p.locator('[data-calendar-back="no-permission"]').waitFor({ timeout: 20_000 }).catch(() => undefined);
  const vc = await axe(p);
  // CONNECT-PARTIAL-GRANT: Google answers a Cancel and a Continue with no box ticked alike (access_denied): the page says to
  // tick every box and offers Try again, which opens the provider's page again.
  ok("FO-3s5 J-C3 (CONNECT-PARTIAL-GRANT): a sign-in that granted nothing says to tick every box, offers Try again, nothing is stored; no WCAG 2.2 A/AA violation",
    (await p.getByText("Not connected: no permission was ticked on Google's screen. Tick every check box on Google's screen (or Select all), then Continue. Nothing was stored.").count()) === 1
    && (await p.getByRole("button", { name: "Try again" }).count()) === 1 && (await state(p)) === "not-connected" && hostRow() === "0" && vc.length === 0, ids(vc));
  await p.getByRole("button", { name: "Try again" }).click();
  const againOpened = await p.getByRole("button", { name: "Cancel" }).waitFor({ timeout: 20_000 }).then(() => true, () => false);
  ok("CONNECT-PARTIAL-GRANT pass: Try again opens the provider's page again", againOpened, p.url());
  await p.getByRole("button", { name: "Cancel" }).click();
  await p.locator('[data-calendar-back="no-permission"]').waitFor({ timeout: 20_000 }).catch(() => undefined);

  // FO-3s6 BR-4: a permission unticked on Google's page comes back as ?calendar=partial: its own notice; Dismiss by
  // keyboard takes it away and puts the focus on Connect Google (the next action)
  await p.goto(`${BASE}/account/calendar?calendar=partial&missing=events,bogus`); await p.locator('[data-calendar-back="partial"]').waitFor({ timeout: 20_000 });
  const vp = await axe(p); await shot(p, "01b-partial-1440");
  // CONNECT-PARTIAL-GRANT: the unticked permission is named (a word the page does not know is ignored), with Try again.
  const partialShown = (await p.getByText("Not connected: some permissions were not ticked on Google's screen. Tick every check box on Google's screen, then Continue. Nothing was stored.").count()) === 1
    && (await p.locator("[data-calendar-missing]").innerText()) === "Not ticked: Add and change events (your bookings)." && (await p.locator("[data-calendar-try-again]").count()) === 1;
  const dismissReached = await tabTo(p, "[data-calendar-dismiss]");
  await p.keyboard.press("Enter");
  await p.locator("[data-calendar-back]").waitFor({ state: "detached", timeout: 10_000 });
  const focusAfter = await p.evaluate(() => document.activeElement?.getAttribute("data-calendar-connect") ?? document.activeElement?.tagName ?? "");
  ok("FO-3s6: ?calendar=partial shows the concept's notice (no WCAG 2.2 A/AA violation); Dismiss by keyboard takes it away and returns the focus to Connect Google",
    partialShown && vp.length === 0 && dismissReached && (await p.locator("[data-calendar-back]").count()) === 0 && focusAfter === "GOOGLE" && !p.url().includes("calendar=") && hostRow() === "0", { partialShown, v: ids(vp), dismissReached, focusAfter, url: p.url() });

  // K1: keyboard only
  await p.goto(`${BASE}/account/calendar`); await p.locator("[data-calendar-state]").first().waitFor();
  const reached = await tabTo(p, '[data-calendar-connect="GOOGLE"]');
  await p.keyboard.press("Enter");
  await p.getByRole("button", { name: "Allow (test account)" }).waitFor({ timeout: 20_000 });
  const allowFocused = await tabTo(p, "button:not(.second)", 10);
  await p.keyboard.press("Enter");
  await p.locator('[data-calendar-state="connected"]').waitFor({ timeout: 20_000 });
  const v1 = await axe(p); await shot(p, "02-connected-1440");
  ok("FO-3s5 K1: by keyboard, Connect Google then Allow brings the person back Connected, the main calendar ticked and chosen for bookings; no WCAG 2.2 A/AA violation",
    reached && allowFocused && (await p.locator('[data-calendar-back="connected"]').count()) === 1 && await p.locator('[data-calendar-tick="primary"]').isChecked()
    && !(await p.locator('[data-calendar-tick="family"]').isChecked()) && (await p.locator("[data-calendar-booking]").inputValue()) === "primary" && v1.length === 0, ids(v1));
  const options = await p.locator("[data-calendar-booking] option").allTextContents();
  ok("FO-3s5: the read-only calendar is never offered for bookings (FO-3s5 row: a calendar the person can only read)", !options.some((o) => /Holidays/.test(o)) && options.some((o) => /Family/.test(o)), options);
  const tick = await tabTo(p, '[data-calendar-tick="family"]');
  await p.keyboard.press("Space");
  const save = await tabTo(p, "[data-calendar-save]");
  await p.keyboard.press("Enter");
  await p.getByText("Your calendar choices were saved.").first().waitFor({ timeout: 10_000 }).catch(() => undefined);
  ok("FO-3s5 K1: Family ticked with Space and saved with Enter; the server keeps both ticks",
    tick && save && sql(`select array_to_string(busy_calendar_ids, ',') from fo_calendar_connection where staff_id = '${hostId}'`) === "primary,family", { tick, save, ids: sql(`select array_to_string(busy_calendar_ids, ',') from fo_calendar_connection where staff_id = '${hostId}'`) });

  // J-C4: the provider refuses the connection
  const slotsBefore = ((await api(null, "GET", `/public/firms/sample-firm/book/${SLUG}/slots`)).body?.slots ?? []).length;
  await testPage("calendar/revoke");
  const slotsDuring = ((await api(null, "GET", `/public/firms/sample-firm/book/${SLUG}/slots`)).body?.slots ?? []).length;
  await p.reload(); await p.locator("[data-calendar-state]").first().waitFor();
  const v4 = await axe(p); await shot(p, "03-needs-reconnecting-1440");
  ok("FO-3s5 J-C4: a refused connection is marked broken on the next read; the page says Needs reconnecting with Reconnect; no WCAG 2.2 A/AA violation",
    sql(`select status from fo_calendar_connection where staff_id = '${hostId}'`) === "FAILED" && (await state(p)) === "needs-reconnecting"
    && (await p.getByText("Needs reconnecting").count()) >= 1 && (await p.getByRole("button", { name: "Reconnect" }).count()) === 1 && v4.length === 0, ids(v4));
  ok("FO-3s4 (J-C4): while the connection is broken the public page still offers the host's hours", slotsDuring > 0 && slotsDuring === slotsBefore, { slotsBefore, slotsDuring });
  await testPage("calendar/restore");
  const rec = await tabTo(p, "[data-calendar-reconnect]");
  await p.keyboard.press("Enter");
  await p.getByRole("button", { name: "Allow (test account)" }).click({ timeout: 20_000 });
  await p.locator('[data-calendar-state="connected"]').waitFor({ timeout: 20_000 });
  ok("FO-3s5 J-C4: Reconnect (keyboard) brings it back Connected with the person's choices kept",
    rec && sql(`select status || ':' || array_to_string(busy_calendar_ids, ',') from fo_calendar_connection where staff_id = '${hostId}'`) === "CONNECTED:primary,family"
    && await p.locator('[data-calendar-tick="family"]').isChecked());

  // W: walls, by API, as other people (the host's own session stays the browser's)
  const TO = await signIn("sample-firm", ownerEmail), TB = await signIn("sample-solo", otherEmail);
  const bDel = await api(TB, "DELETE", "/front-office/me/calendar"), oDel = await api(TO, "DELETE", "/front-office/me/calendar");
  const oNamed = await api(TO, "DELETE", `/front-office/me/calendar/${hostId}`), bNamed = await api(TB, "DELETE", `/front-office/me/calendar/${hostId}`);
  const oBody = await api(TO, "POST", "/front-office/me/calendar", { busyCalendarIds: [], bookingCalendarId: null, staffId: hostId });
  const oQuery = await api(TO, "GET", `/front-office/me/calendar?staffId=${hostId}`);
  ok("FO-3s5 W: another firm's staff and the Owner each reach only their own connection (not connected); a path naming the host is the one not-found; a body or query naming one is refused 422; the host's connection is untouched",
    bDel.status === 200 && bDel.body?.connected === false && oDel.status === 200 && oDel.body?.connected === false && oNamed.status === 404 && bNamed.status === 404
    && oBody.status === 422 && oQuery.status === 422 && hostRow() === "1", { bDel: bDel.status, oDel: oDel.status, oNamed: oNamed.status, bNamed: bNamed.status, oBody: oBody.status, oQuery: oQuery.status });
  const unknownProvider = await api(TO, "POST", "/front-office/me/calendar/connect/microsoft", {}), forged = await fetch(`${BASE}/api/public/calendar/callback?code=x&state=fake-state-999`, { redirect: "manual" });
  ok("FO-3s5: Microsoft (R1.43-later) is the one not-found; a forged or unknown sign-in return stores nothing and says it did not work",
    unknownProvider.status === 404 && /calendar=failed/.test(forged.headers.get("location") ?? "") && sql(`select count(*) from fo_calendar_connection`) === "1", { ms: unknownProvider.status, back: forged.headers.get("location") });

  // Break M1 (round 1): a sign-in finished in another browser (no sign-in cookie, or another one) attaches nothing
  const startO = await fetch(`${BASE}/api/front-office/me/calendar/connect/google`, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${TO}` }, body: "{}" });
  const urlO = String(((await startO.json()) as { url?: string }).url ?? ""), stO = new URL(urlO).searchParams.get("state") ?? "";
  const setCookie = startO.headers.get("set-cookie") ?? "", cookieO = setCookie.split(";")[0];
  const allowO = async (cookie?: string) => {
    const a = await fetch(`${BASE}/api/public/fake-calendar/consent/allow?state=${encodeURIComponent(stO)}`, { method: "POST", redirect: "manual" });
    return fetch(new URL(a.headers.get("location") ?? "/", BASE), { redirect: "manual", headers: cookie ? { cookie } : {} });
  };
  const noCookie = await allowO(), otherCookie = await allowO("xr_calendar_signin=fake-state-1"), stateAsCookie = await allowO(`xr_calendar_signin=${encodeURIComponent(stO)}`);
  ok("FO-3s5 break M1: the sign-in sets a 10-minute HttpOnly, SameSite=Lax cookie for the callback only; finishing it without that browser's cookie (none, or another state's) says it did not work and stores nothing",
    /HttpOnly/.test(setCookie) && /SameSite=Lax/.test(setCookie) && /Path=\/api\/public\/calendar/.test(setCookie) && /Max-Age=600/.test(setCookie)
    && /calendar=failed/.test(noCookie.headers.get("location") ?? "") && /calendar=failed/.test(otherCookie.headers.get("location") ?? "") && (await api(TO, "GET", "/front-office/me/calendar")).body?.connected === false
    && !otherCookie.headers.get("set-cookie")
    && /calendar=failed/.test(stateAsCookie.headers.get("location") ?? "") && !setCookie.includes(encodeURIComponent(stO)),   // review r2 N1: a refused return leaves the cookie; break r2 N1: knowing the state is not enough
    { setCookie, none: noCookie.headers.get("location"), other: otherCookie.headers.get("location") });
  const withCookie = await allowO(cookieO);
  ok("FO-3s5 break M1 pass: the same sign-in finished in the browser that started it connects (and the cookie is cleared)",
    /calendar=connected/.test(withCookie.headers.get("location") ?? "") && (await api(TO, "GET", "/front-office/me/calendar")).body?.connected === true && /Max-Age=0/.test(withCookie.headers.get("set-cookie") ?? ""), withCookie.headers.get("location"));
  await api(TO, "DELETE", "/front-office/me/calendar");
  const badDay = await fetch(`${BASE}/api/public/fake-calendar/calendar/busy`, { method: "POST", redirect: "manual", headers: { "content-type": "application/x-www-form-urlencoded" }, body: "calendar=family&date=2026-02-31&from=09:00&to=09:30" });
  const badTime = await fetch(`${BASE}/api/public/fake-calendar/calendar/busy`, { method: "POST", redirect: "manual", headers: { "content-type": "application/x-www-form-urlencoded" }, body: "calendar=family&date=2026-12-08&from=25:00&to=99:99" });
  ok("FO-3s5 break m6: the test calendar refuses 31 February and 25:00 (422)", badDay.status === 422 && badTime.status === 422, { badDay: badDay.status, badTime: badTime.status });
  await p.goto(`${BASE}/account/calendar?calendar=__proto__`); await p.locator("[data-calendar-state]").first().waitFor({ timeout: 20_000 }).catch(() => undefined);
  ok("FO-3s5 break m1: an address with ?calendar=__proto__ shows the section, with no banner", (await p.locator('[data-calendar-state="connected"]').count()) === 1 && (await p.locator("[data-calendar-back]").count()) === 0);
  await p.goto(`${BASE}/account/calendar?calendar=connected`); await p.locator("[data-calendar-back]").first().waitFor({ timeout: 20_000 }).catch(() => undefined);
  ok("FO-3s5 break m1 fail: ?calendar=connected shows its banner", (await p.locator('[data-calendar-back="connected"]').count()) === 1);
  await p.goto(`${BASE}/account/calendar`);

  // Widths
  for (const w of [375, 1024, 1440]) {
    await p.setViewportSize({ width: w, height: 900 }); await p.reload(); await p.locator('[data-calendar-state="connected"]').waitFor();
    const v = await axe(p), fits = await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
    await shot(p, `04-connected-${w}`);
    ok(`FO-3s5: at ${w} px the section fits with no sideways scroll and no WCAG 2.2 A/AA violation`, fits && v.length === 0, ids(v));
  }
  await p.setViewportSize({ width: 1440, height: 900 });

  // D1: Disconnect asks first
  const toDisc = await tabTo(p, "[data-calendar-disconnect]");
  await p.keyboard.press("Enter");
  const dialog = p.getByRole("dialog"); await dialog.waitFor();
  const vd = await axe(p, true); await shot(p, "05-confirm-disconnect-1440");
  ok("FO-3s5 D1: Disconnect asks \"Disconnect Google?\" with \"Your slots will use your ExpatReady hours.\" and Keep; no WCAG 2.2 A/AA violation",
    toDisc && (await dialog.getByText("Disconnect Google?", { exact: true }).count()) === 1 && (await dialog.getByText("Your slots will use your ExpatReady hours.", { exact: true }).count()) === 1
    && (await dialog.getByRole("button", { name: "Keep" }).count()) === 1 && vd.length === 0
    && (await dialog.locator(".overflow-y-auto").count()) === 0, ids(vd));   // break m5: no empty band
  await p.keyboard.press("Escape"); await dialog.waitFor({ state: "hidden" });
  const back1 = await p.waitForFunction(() => document.activeElement?.hasAttribute("data-calendar-disconnect") ?? false, undefined, { timeout: 2_000 }).then(() => true, async () => { console.log("focus on:", await p.evaluate(() => document.activeElement?.outerHTML.slice(0, 120))); return false; });
  await p.keyboard.press("Enter"); await dialog.waitFor();
  await dialog.getByRole("button", { name: "Keep" }).click(); await dialog.waitFor({ state: "hidden" });
  const back2 = await p.waitForFunction(() => document.activeElement?.hasAttribute("data-calendar-disconnect") ?? false, undefined, { timeout: 2_000 }).then(() => true, async () => { console.log("focus on:", await p.evaluate(() => document.activeElement?.outerHTML.slice(0, 120))); return false; });
  ok("FO-3s5 D1: Escape and Keep keep the connection and return the focus to Disconnect", back1 && back2 && hostRow() === "1", { back1, back2 });
  await p.keyboard.press("Enter"); await dialog.waitFor();
  await p.locator("[data-calendar-confirm-disconnect]").click();
  await p.locator('[data-calendar-state="not-connected"]').waitFor({ timeout: 20_000 });
  const v5 = await axe(p); await shot(p, "06-disconnected-1440");
  ok("FO-3s5 D1: Disconnect deletes the tokens; the page says Not connected and that the calendar was disconnected; no WCAG 2.2 A/AA violation",
    hostRow() === "0" && (await p.getByText("Your calendar was disconnected.").count()) >= 1 && v5.length === 0, ids(v5));
  const audit = sql(`select string_agg(action, ',' order by at) from audit_event where firm_id = '${A}' and action like 'calendar.%'`);
  ok("FO-3s5: each change wrote its audit line (connected, choices, disconnected), with no token in it",
    /calendar\.connected/.test(audit) && /calendar\.disconnected/.test(audit) && sql(`select count(*) from audit_event where action like 'calendar.%' and coalesce(detail::text, '') ~* 'access_token|refresh_token|fake1\\.'`) === "0", audit);
  await ctx.close();
} finally { await browser.close(); }
process.exit(summary() ? 1 : 0);
