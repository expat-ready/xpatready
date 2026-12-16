// J-43 (map row 43, R1.43: a staff member's own calendar keeps the booking page honest): the join-and-walk over FO-3s4
// (busy times block slots, bookings written to the calendar, a broken connection falls back) and FO-3s5 (My account ›
// Calendar: connect, choose, disconnect), on CalendarPort's fake (FO-3s1) through the copy's stand-in provider pages
// (`/api/public/fake-calendar/*`, local only). Google's test mode is FO-3s2's proof; Outlook is R1.43-later (P-916).
// Done when (Lead 32's brief, 6 Dec): the three clauses, twice on fresh copies:
//   C1 (a busy event blocks the slot): the host connects by screens (sign-in on the stand-in consent page), a busy time
//      on a ticked calendar takes the public page's slot away; an unticked calendar's would not.
//   C2 (the booking appears): a public booking at a free time is written to the host's booking calendar as
//      "<type> — <booker>", with no phone or email in it.
//   C3 (disconnect stops both): Disconnect, confirmed on screen; the busy time no longer blocks the slot, and a new
//      booking is not written.
//   W (walls): another staff member's call reaches only their own connection; an abandoned sign-in stores nothing.
// Sample data only, US$0, no model call, no live mail. Run from prototype/ (HEADED=1 shows it):
//   zsh studio/tools/isolated.sh j43 4433 start --ttl 30 PLATFORM_IDENTITY=local && trap 'zsh studio/tools/isolated.sh j43 4433 stop' EXIT && tsx --tsconfig studio/api/tsconfig.json studio/tests/journeys/j_43.ts j43 4433
import "reflect-metadata";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { chromium, type Page } from "playwright";
import launchLib from "../../acceptance/lib/launch-options.cjs";
import { client, recorder } from "../runtime/api.ts";
import { SAMPLE_TYPE } from "../../api/src/front-office/booking-seed.ts";   // IR-2b: the seeded type's name, not a copy of it

const [NAME, PORT] = [process.argv[2] ?? "j43", Number(process.argv[3] ?? 4433)];
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
const DBNAME = `xr_studio_${NAME}`, BASE = `http://localhost:${PORT}`;
const SHOTS = join(import.meta.dirname, "..", "..", "..", "..", "product", "screens", "J-43", "screenshots"); mkdirSync(SHOTS, { recursive: true });
const ZONE = "America/Toronto", SLUG = "sample-free-consultation";
const { ok, summary } = recorder();
const { sql: rawSql, until } = client(PORT, DBNAME);
const sql = (q: string) => rawSql(q).split("\n")[0].trim();
const run = Date.now().toString(36);
type Ans = { status: number; body: any };   // eslint-disable-line @typescript-eslint/no-explicit-any -- API answers are read loosely, as in the other journeys
const api = async (t: string | null, method: string, path: string, body?: unknown, form?: string): Promise<Ans> => {
  const r = await fetch(`${BASE}/api${path}`, {
    method, redirect: "manual",
    headers: { ...(form !== undefined ? { "content-type": "application/x-www-form-urlencoded" } : { "content-type": "application/json" }), ...(t ? { authorization: `Bearer ${t}` } : {}) },
    body: form !== undefined ? form : body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await r.text(); let b: unknown = text; try { b = JSON.parse(text); } catch { /* text */ }
  return { status: r.status, body: b };
};
const slots = async (): Promise<{ startsAt: string }[]> => ((await api(null, "GET", `/public/firms/sample-firm/book/${SLUG}/slots`)).body?.slots ?? []) as { startsAt: string }[];
/** A wall time in Toronto on the date of a UTC instant: "YYYY-MM-DD" and "HH:MM". */
const wall = (iso: string) => {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: ZONE, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(new Date(iso)).map((x) => [x.type, x.value]));
  return { date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}` };
};
const plus = (hhmm: string, min: number) => { const [h, m] = hhmm.split(":").map(Number); const t = h * 60 + m + min; return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`; };
async function book(startsAt: string, family: string): Promise<Ans> {
  const page = await api(null, "GET", `/public/firms/sample-firm/book/${SLUG}/slots`);
  await new Promise((r) => setTimeout(r, 3_200));   // the page's minimum fill time
  return api(null, "POST", `/public/firms/sample-firm/book/${SLUG}/bookings`, { givenNames: "Sample", familyName: family, email: `j43.${run}.${family.toLowerCase()}@example.com`, mode: "VIDEO", startsAt, timeZone: ZONE, formStamp: page.body?.formStamp });
}
const testCalendar = async () => (await api(null, "GET", "/public/fake-calendar/calendar")).body as string;
const events = async () => (String(await testCalendar()).match(/<tr data-event>.*?<\/tr>/g) ?? []);

async function signInByScreen(p: Page, email: string) {
  await p.goto(`${BASE}/account`);
  await p.getByLabel("Firm key").fill("sample-firm"); await p.getByLabel("Work email").fill(email); await p.getByRole("button", { name: "Sign in", exact: true }).click();
  await p.locator("[data-account], [data-terms-page]").first().waitFor({ timeout: 20_000 }).catch(() => undefined);
}

let failedEarly = false;
try {
  // ------------------------------------------------------------------------------------------------ setup (Sample)
  const A = sql(`select id from platform_firm where key = 'sample-firm'`);
  const host = sql(`select s.actor_id || '|' || s.email from platform_staff s, fo_consultation_type t where t.firm_id = '${A}' and t.slug = '${SLUG}' and s.id = any(t.host_staff_ids) limit 1`);
  const [hostActor, hostEmail] = host.split("|");
  const other = sql(`select email from platform_staff where firm_id = '${A}' and actor_id = 'user-O'`);
  const signIn = async (email: string): Promise<string> => {
    const r = await api(null, "POST", "/platform/session/local", { firmKey: "sample-firm", email, secondStep: true });
    if (r.body?.token) return r.body.token as string;
    console.error(`STOP  local sign-in refused for ${email} (start the copy with PLATFORM_IDENTITY=local): ${r.body?.detail}`); process.exit(2);
  };
  const TH = await signIn(hostEmail), TO = await signIn(other);
  const before = await slots();
  const target = before[0]?.startsAt ?? "", second = before[2]?.startsAt ?? "", third = before[4]?.startsAt ?? "";
  ok("J-43 setup: the Sample free consultation's host and the firm's Owner sign in; the public page offers slots", !!hostActor && !!TO && before.length >= 6 && !!target, { hostActor, slots: before.length });
  const start0 = await api(TH, "GET", "/front-office/me/calendar");
  ok("J-43 setup: the host's calendar is not connected; Google is offered (FO-3s5)", start0.status === 200 && start0.body?.connected === false && (start0.body?.providers ?? []).includes("GOOGLE"), start0.body);

  // W: an abandoned sign-in stores nothing (J-C3)
  const u0 = await api(TH, "POST", "/front-office/me/calendar/connect/google", {});
  const st0 = String(u0.body?.url ?? "").split("state=")[1] ?? "";
  const cancel = await fetch(`${BASE}/api/public/fake-calendar/consent/cancel?state=${st0}`, { method: "POST", redirect: "manual" });
  const back0 = await fetch(new URL(cancel.headers.get("location") ?? "/", BASE), { redirect: "manual" });
  ok("R1.43 W (J-C3): an abandoned sign-in comes back as not connected and stores nothing", cancel.status === 303 && /calendar=not-connected/.test(back0.headers.get("location") ?? "") && sql(`select count(*) from fo_calendar_connection where firm_id = '${A}'`) === "0", { cancel: cancel.status, back: back0.headers.get("location") });

  const browser = await chromium.launch(launchLib.chromiumOptions({ headless: !process.env.HEADED, slowMo: process.env.HEADED ? 150 : 0 }));   // LR-183: the one launch rule
  try {
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: "reduce" }), p = await ctx.newPage();
    await signInByScreen(p, hostEmail);
    // ------------------------------------------------------------------------------- C1: connect, choose, a busy time
    await p.goto(`${BASE}/account/calendar`);
    await p.locator("[data-calendar-state]").first().waitFor({ timeout: 20_000 });
    await p.screenshot({ path: join(SHOTS, "c1-not-connected-1440.png"), fullPage: true });
    ok("R1.43 C1 (FO-3s5): My account › Calendar says Not connected and offers Connect Google", (await p.locator('[data-calendar-state="not-connected"]').count()) === 1 && (await p.getByRole("button", { name: "Connect Google" }).count()) === 1);
    await p.getByRole("button", { name: "Connect Google" }).click();
    await p.getByRole("button", { name: "Allow (test account)" }).click({ timeout: 20_000 });
    await p.locator('[data-calendar-state="connected"]').waitFor({ timeout: 20_000 });
    ok("R1.43 C1 (FO-3s5): back from the provider's sign-in, the page says Connected, lists the calendars and the main one is ticked",
      (await p.locator('[data-calendar-back="connected"]').count()) === 1 && (await p.locator("[data-calendar-tick]").count()) === 3 && await p.locator('[data-calendar-tick="primary"]').isChecked());
    // A busy time on Family, not yet ticked: the slot stays.
    const w = wall(target);
    const add = await api(null, "POST", "/public/fake-calendar/calendar/busy", undefined, new URLSearchParams({ calendar: "family", date: w.date, from: w.time, to: plus(w.time, 30) }).toString());
    const untick = await slots();
    ok("R1.43 C1 (FO-3s4): a busy time on a calendar the host did not tick does not block the slot", add.status === 303 && untick.some((s) => s.startsAt === target), { add: add.status });
    await p.locator('[data-calendar-tick="family"]').check();
    await p.locator("[data-calendar-save]").click();
    await p.getByText("Saved", { exact: false }).first().waitFor({ timeout: 10_000 }).catch(() => undefined);
    await p.screenshot({ path: join(SHOTS, "c1-connected-two-ticked-1440.png"), fullPage: true });
    const after = await slots();
    ok("R1.43 C1 (FO-3s4, J-C1): once Family is ticked, its busy time takes exactly that public slot away", !after.some((s) => s.startsAt === target) && after.some((s) => s.startsAt === second), { target, first: after[0]?.startsAt });
    const taken = await book(target, `Taken${run}`);
    ok("R1.43 C1 (FO-3s4): booking the blocked time on the public door is refused and saves nothing", taken.status === 409 && sql(`select count(*) from fo_booking where firm_id = '${A}' and starts_at = '${target}' and status in ('SCHEDULED','RESCHEDULED')`) === "0", taken.body);

    // ------------------------------------------------------------------------------------- C2: the booking appears
    const made = await book(second, `Booker${run}`);
    const appeared = await until(async () => (await events()).some((e) => e.includes(`Booker${run}`)), 45_000);
    const ev = (await events()).find((e) => e.includes(`Booker${run}`)) ?? "";
    ok("R1.43 C2 (FO-3s4, AG04-D12): a public booking appears in the host's booking calendar as \"<type> — <booker>\"", made.status === 201 || made.status === 200 ? appeared && ev.includes(`${SAMPLE_TYPE.name} — Sample Booker`) && ev.includes("My calendar (Sample)") : false, { made: made.status, ev });
    ok("R1.43 C2 (FO-3s4): the event carries no email or phone of the booker", appeared && !/@|\+1|555/.test(ev));
    ok("R1.43 C2 (FO-3s4): the booking's event row is WRITTEN", sql(`select string_agg(e.state::text, ',') from fo_calendar_event e join fo_booking b on b.id = e.booking_id where b.firm_id = '${A}' and b.starts_at = '${second}'`) === "WRITTEN");

    // W: walls on the connection (one session per person: the browser's sign-in replaced TH, so the host's row is read in the database)
    const theirs = await api(TO, "GET", "/front-office/me/calendar"), del = await api(TO, "DELETE", "/front-office/me/calendar");
    const named = await api(TO, "DELETE", `/front-office/me/calendar/${sql(`select id from platform_staff where firm_id = '${A}' and email = '${hostEmail}'`)}`);
    ok("R1.43 W (FO-3s5): the Owner sees and disconnects only their own (not connected); a path naming the host is the one not-found; the host stays connected",
      theirs.body?.connected === false && del.status === 200 && named.status === 404 && sql(`select count(*) from fo_calendar_connection c join platform_staff s on s.id = c.staff_id where c.firm_id = '${A}' and s.email = '${hostEmail}'`) === "1", { theirs: theirs.body?.connected, del: del.status, named: named.status });

    // ---------------------------------------------------------------------------------- C3: disconnect stops both
    await p.reload(); await p.locator('[data-calendar-state="connected"]').waitFor({ timeout: 20_000 });
    await p.locator("[data-calendar-disconnect]").click();
    const dialog = p.getByRole("dialog");
    ok("R1.43 C3 (FO-3s5): Disconnect asks first, in the concept's words", (await dialog.getByText("Disconnect Google?", { exact: true }).count()) === 1 && (await dialog.getByText("Your slots will use your ExpatReady hours.", { exact: true }).count()) === 1);
    await p.screenshot({ path: join(SHOTS, "c3-confirm-disconnect-1440.png"), fullPage: true });
    await p.locator("[data-calendar-confirm-disconnect]").click();
    await p.locator('[data-calendar-state="not-connected"]').waitFor({ timeout: 20_000 });
    await p.screenshot({ path: join(SHOTS, "c3-disconnected-1440.png"), fullPage: true });
    ok("R1.43 C3 (FO-3s5): after Disconnect the page says Not connected and the tokens are deleted", sql(`select count(*) from fo_calendar_connection where firm_id = '${A}'`) === "0");
    const freed = await slots();
    ok("R1.43 C3 (FO-3s4, J-C2): the busy time no longer blocks: the slot is back on the public page", freed.some((s) => s.startsAt === target), { first: freed[0]?.startsAt });
    const n = (await events()).length;
    const late = await book(third, `Late${run}`);
    await new Promise((r) => setTimeout(r, 12_000));   // longer than the job runner's poll
    ok("R1.43 C3 (FO-3s4): a booking made after Disconnect is not written to the calendar", (late.status === 201 || late.status === 200) && (await events()).length === n && !(await events()).some((e) => e.includes(`Late${run}`)), { late: late.status });
    await ctx.close();
  } finally { await browser.close(); }
} catch (e) {
  failedEarly = true; console.error("STOP ", e instanceof Error ? e.message : e);
}
process.exit(summary() || failedEarly ? 1 : 0);
