// PL-18 HOME-TODAY (concept product/screens/pl-18-home-today r2; Lead 60, 8 Dec): the staff Home on the Sample firm (the
// finished story's firm), walked in a browser on an isolated copy (its own database and port, never :4400), as the
// firm's Owner, the demo's Home person (challenge M1). Each line has a pass and a fail:
//   D1 the demo reset writes the Owner's day through the product's own services (samples/demo-bookings.json): bookings
//      later today (or none when the day is nearly over, M3) and two tasks; fail: a second reset adds nothing.
//   D2 Home shows the three lists in the row's order (Q3: Needs you, Bookings today, My Tasks), each with data: a real
//      deadline reminder (CaseDeadlines' own milestone reminder job on a FakeClock, through PF-18n's real adapter, as
//      PF-18h's check; never a notice written by hand, M2), today's bookings, the tasks; and no "Release 1 screens" text
//      (FD-8's remove part); fail: a cancelled booking of today is not listed and the count says one fewer.
//   D3 a booking row opens the Calendar's Day view, "Mine", with that booking open (M4); fail: none.
//   D4 a colleague with no bookings and no tasks sees the honest empty lines ("No bookings today.", "Nothing due today or
//      overdue."; Lead 60 Q2), never made-up rows.
//   D5 axe clean (WCAG 2.2 A/AA) at 1440 and 375 px, no sideways scroll at 375.
// Sample rows only. US$0, no model call; live AI off. Screenshots (deviceScaleFactor 1, git-ignored) in
// product/screens/pl-18-home-today/screenshots/. Run from prototype/:
//   zsh studio/tools/isolated.sh pl18 4744 start AI_LIVE=off PLATFORM_IDENTITY=local && tsx studio/tests/check_pl18_home_today_browser.ts 4744 xr_studio_pl18
import "reflect-metadata";
import { mkdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { chromium, type Browser, type Page } from "playwright";
import { withFirm } from "../api/src/platform/firm-scope.ts";
import { CaseDeadlines } from "../api/src/case-deadlines/reminders.ts";
import { MILESTONE_JOB } from "../api/src/case-deadlines/milestones.ts";
import { PrismaNotificationPort } from "../api/src/platform/notifications/store.ts";
import { PrismaNotificationPrefs } from "../api/src/platform/settings/notifications/prefs.ts";
import { FakeClock } from "../ports/clock.ts";
import { fakeJobs } from "../ports/jobs.ts";
import { client, recorder } from "./runtime/api.ts";
import { readDemoBookings } from "../api/src/demo-bookings.ts";
import { TIME_ZONE, writeSetting } from "../api/src/platform/settings.ts";
import { platformAuditWorkspaceId } from "../api/src/platform/identity/audit.ts";
import launchLib from "../acceptance/lib/launch-options.cjs";
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const [PORT, DBNAME] = [Number(process.argv[2] ?? 4744), process.argv[3] ?? "xr_studio_pl18"];
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`, STUDIO = join(import.meta.dirname, "..");
const SHOTS = join(STUDIO, "..", "..", "product", "screens", "pl-18-home-today", "screenshots"); mkdirSync(SHOTS, { recursive: true });
const { ok, summary } = recorder();
const { sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => (rawSql(q) ?? "").split("\n")[0].trim();
const run = Date.now().toString(36);
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });
type Ans = { status: number; body: any; text: string };   // eslint-disable-line @typescript-eslint/no-explicit-any -- API answers are read loosely, as in the other checks
const api = async (t: string | null, method: string, path: string, body?: unknown, actor?: string): Promise<Ans> => {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { "content-type": "application/json", ...(t ? { authorization: `Bearer ${t}` } : {}), ...(actor ? { "x-actor": actor } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await r.text(); let j: unknown = null; try { j = JSON.parse(text); } catch { /* not JSON */ }
  return { status: r.status, body: j, text };
};
const signIn = async (firmKey: string, who: { actorId?: string; email?: string }): Promise<string> => {
  const r = await api(null, "POST", "/platform/session/local", { firmKey, ...who, secondStep: true });
  if (r.body?.token) return r.body.token as string;
  console.error(`STOP  local sign-in refused for ${JSON.stringify(who)} (start the copy with PLATFORM_IDENTITY=local): ${r.text.slice(0, 300)}`); process.exit(2);
};
const plus = (d: string, n: number) => new Date(Date.parse(`${d}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const file = readDemoBookings();

// ------------------------------------------------------------------------------------------------ D1 the seed (Sample)
const reset = async () => (await api(null, "POST", "/demo/reset-to-six", { confirm: "RESET" }, "user-A")).status;
const vv = () => sql(`select c.id from combination c where c.combination_key = 'vv.single' and exists (select 1 from config_release r where r.combination_id = c.id)`);
ok("PL-18 D1 setup: the demo reset answers 201", (await reset()) === 201);
const A = sql(`select id from platform_firm where key = '${file.firmKey}'`), R = sql(`select id from platform_staff where actor_id = '${file.hostActorId}' and firm_id = '${A}'`);
const TR = await signIn(file.firmKey, { actorId: file.hostActorId });
const day = new Date().toISOString().slice(0, 10);
const feed = async (t: string) => (await api(t, "GET", `/front-office/bookings/feed?view=mine&from=${plus(day, -1)}T00:00:00Z&to=${plus(day, 3)}T00:00:00Z`)).body as { officeTimeZone: string; items: { id: string; status: string; startsAt: string; person: { id: string; name: string } | null }[] };
const f1 = await feed(TR);
let ZONE = f1.officeTimeZone;
const dayIn = (zone: string, t = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" }).format(t);
let today = new Intl.DateTimeFormat("en-CA", { timeZone: ZONE, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
const todays = (f: typeof f1) => f.items.filter((b) => b.status !== "CANCELLED" && b.status !== "EXPIRED" && new Intl.DateTimeFormat("en-CA", { timeZone: ZONE, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(b.startsAt)) === today);
const seededTasks = Number(sql(`select count(*) from plat_task where firm_id = '${A}' and request_key like 'demo-pl18-%' and assignee_staff_id = '${R}'`));
const lateDay = new Date(Date.now() + 60 * 60_000 + 15 * 60_000);
const fitsToday = new Intl.DateTimeFormat("en-CA", { timeZone: ZONE, year: "numeric", month: "2-digit", day: "2-digit" }).format(lateDay) === today;
ok("PL-18 D1 pass: the reset wrote the Owner's bookings later today (none when the day is nearly over, M3) and the two tasks, through their own services",
  (fitsToday ? todays(f1).length >= 1 : true) && seededTasks === file.tasks.length && Number(sql(`select count(*) from audit_event where firm_id = '${A}' and action like 'booking.%'`)) >= todays(f1).length, { today: todays(f1).length, seededTasks, fitsToday });
const before = { b: Number(sql(`select count(*) from fo_booking where firm_id = '${A}'`)), t: Number(sql(`select count(*) from plat_task where firm_id = '${A}'`)) };
ok("PL-18 D1 setup: a second reset answers 201", (await reset()) === 201);
ok("PL-18 D1 fail: a second reset adds no booking and no task", Number(sql(`select count(*) from fo_booking where firm_id = '${A}'`)) === before.b && Number(sql(`select count(*) from plat_task where firm_id = '${A}'`)) === before.t, before);
// QA-1312 (film path): the golden copy carries no overdue task on the day: the seed writes none, and a seeded task an
// earlier reset left open and now past due is moved to its date in the file by the next reset (the Tasks service's own
// edit, its audit line), never a second task.
const overdueSeeded = () => Number(sql(`select count(*) from plat_task where firm_id = '${A}' and request_key like 'demo-pl18-%' and status = 'OPEN' and due_at < now()`));
const seededOverdue = overdueSeeded();
sql(`update plat_task set due_at = now() - interval '1 day', version = version + 1 where firm_id = '${A}' and request_key = 'demo-pl18-task-overdue' returning id`);
const staleBefore = overdueSeeded(), editsBefore = Number(sql(`select count(*) from audit_event where firm_id = '${A}' and action = 'plat.task.edit'`));
ok("QA-1312 setup: a third reset answers 201", (await reset()) === 201);
ok("QA-1312 pass: the seed writes no overdue task; a seeded task left past due by an earlier reset is moved to its date by the next reset, through the task's own edit (one audit line), never a second task",
  seededOverdue === 0 && staleBefore === 1 && overdueSeeded() === 0 && Number(sql(`select count(*) from plat_task where firm_id = '${A}'`)) === before.t
  && Number(sql(`select count(*) from audit_event where firm_id = '${A}' and action = 'plat.task.edit'`)) === editsBefore + 1, { seededOverdue, staleBefore, after: overdueSeeded() });

// The finished story (Demo › Load the finished story: it empties the demo, loads the configured checkpoint, whose load
// runs IR-2c's and this row's seed again, and walks the family case to a recorded submission): Home on the story's firm.
const story = await api(null, "POST", "/demo/checkpoints/finished-story", { confirm: "RESET" }, "user-A");
let loaded = false;
for (const until = Date.now() + 900_000; story.status === 202 && Date.now() < until && !loaded;) {
  await new Promise((res) => setTimeout(res, 3000));   // Flaky-reason: the pause between reads of the finished story job's status (a job of minutes, read until done or failed, 15 min cap), as check_c102_copy_values.ts polls it; never a wait for a result
  const st = (await api(null, "GET", "/demo/status", undefined, "user-A")).body;
  loaded = st?.story?.state === "done" && st?.checkpoint === "finished_story";
  if (st?.story?.state === "failed") break;
}
ok("PL-18 setup: the finished story is loaded", loaded, story.text.slice(0, 200));
ok("PL-18 D1 fail: the story's load adds no second booking or task", Number(sql(`select count(*) from fo_booking where firm_id = '${A}'`)) === before.b && Number(sql(`select count(*) from plat_task where firm_id = '${A}'`)) === before.t);
// R1.120 (nightly 10 Dec, suites (11)): the check's day, never the clock's. The run at 04:5x UTC was minutes before
// Toronto's midnight (the Sample firm's zone): the seed rightly booked nothing (M3) and the check's own row fell on the
// office's tomorrow, so Home rightly listed none. From here on the firm's office day is the check's own: the Sample firm's
// zone is set, through the product's own setting write (audited), to the listed zone nearest midday now, so the rows booked
// below and the browser's reads have hours of today left, at any hour the check runs (the product's settings write, recorded as the Owner). Seen on Home: in Toronto's morning the
// zone is east of Toronto, so the seeded "due today" task (due at Toronto's end of day) is not yet due there and My Tasks
// lists the overdue one only; every line here still holds (tasks >= 1, the count is the API's).
// The host has no office of their own (their zone is the firm's, hostZone), checked first.
const MIDDAY = ["Pacific/Honolulu", "America/Anchorage", "America/Los_Angeles", "America/Denver", "America/Chicago", "America/Toronto", "America/Halifax", "America/Sao_Paulo",
  "Atlantic/South_Georgia", "Atlantic/Azores", "Europe/London", "Europe/Paris", "Europe/Athens", "Europe/Moscow", "Asia/Dubai", "Asia/Karachi", "Asia/Dhaka", "Asia/Bangkok",
  "Asia/Shanghai", "Asia/Tokyo", "Australia/Brisbane", "Pacific/Noumea", "Pacific/Auckland"];
const offNoon = (zone: string, t: Date) => { const [h, m] = new Intl.DateTimeFormat("en-GB", { timeZone: zone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(t).split(":").map(Number); return Math.abs(h * 60 + m - 720); };
const at = new Date(), MID = MIDDAY.reduce((a, z) => (offNoon(z, at) < offNoon(a, at) ? z : a));
const ownOffice = Number(sql(`select count(*) from platform_staff_office where firm_id = '${A}' and staff_id = '${R}'`));
const auditWs = await platformAuditWorkspaceId(db);
await withFirm(A, () => writeSetting(db, { firmId: A, key: TIME_ZONE.key, value: MID, by: file.hostActorId, workspaceId: auditWs, reason: "PL-18 check: the office day nearest midday (R1.120)" }));
ZONE = (await feed(TR)).officeTimeZone; today = dayIn(ZONE);
ok("PL-18 setup (R1.120): the office day is the check's own: the Sample firm's zone is the one nearest midday now, the host has no office of their own",
  ownOffice === 0 && ZONE === MID && offNoon(MID, new Date()) <= 120, { MID, ZONE, local: new Intl.DateTimeFormat("en-GB", { timeZone: MID, dateStyle: "short", timeStyle: "short" }).format(new Date()), ownOffice });
// The story's seed ran on Toronto's clock: the check books its own row, as a person would, when the office's today has none.
const type = sql(`select id from fo_consultation_type where firm_id = '${A}' and slug = '${file.typeSlug}'`);
const person = sql(`select l.person_id from fo_lead l join fo_arrival_receipt r on r.lead_id = l.id where r.firm_id = '${A}' and r.intake_key = 'manual:${file.bookings[0].leadRequestId}'`);
const soon = new Date(Math.ceil((Date.now() + 1) / 300_000) * 300_000 + 5 * 60_000);
const bookAt = async (at: Date) => api(TR, "POST", "/front-office/bookings", { typeId: type, personId: person, mode: "PHONE", startsAt: at.toISOString(), timeZone: ZONE, hostStaffId: R, bookAnyway: true, acceptedWarnings: ["CLOSED_DAY", "OUTSIDE_HOURS", "INSIDE_NOTICE", "BEYOND_WINDOW", "OVERLAP"] });
if (!todays(await feed(TR)).length) { const own = await bookAt(soon); ok("PL-18 D1 setup: late in the day, the check books its own row for today", own.status < 300, own.text.slice(0, 200)); }
// D2's fail: a booking of today, then cancelled, is never listed.
const gone = await bookAt(new Date(soon.getTime() + 5 * 60_000));
const cancelled = gone.status < 300 ? await api(TR, "POST", `/front-office/bookings/${gone.body.id}/cancel`) : gone;
ok("PL-18 D2 setup: a booking of today (the office's date), cancelled", gone.status < 300 && cancelled.status < 300 && dayIn(ZONE, new Date(gone.body.startsAt)) === today, { gone: gone.text.slice(0, 200), cancelled: cancelled.text.slice(0, 200) });
const shownToday = todays(await feed(TR)).filter((b) => b.id !== gone.body?.id);

// A real deadline reminder for the Owner (M2): a government step on an open case of the firm, its 7-day reminder run by
// CaseDeadlines' own job on a FakeClock, told through PF-18n's real adapter (as PF-18h's check).
const opened = await api(null, "POST", "/runtime/cases", { combinationId: vv(), reference: `PL18-${run}`, clientActor: "user-P", principal: { displayName: "Sample Client PL18" }, representative: file.hostActorId, caseOfficers: ["user-O"] }, "user-O");
const CASE = opened.body?.id as string;
if (!CASE) { console.error(`STOP  the case did not open: ${opened.status} ${opened.text.slice(0, 400)}`); process.exit(1); }
const step = await api(TR, "POST", `/runtime/cases/${CASE}/milestones`, { milestoneKey: "biometrics", occurredOn: today, dueOn: plus(today, 30), reference: `B-${run}` });
const STEP = sql(`select id from case_milestone where case_id = '${CASE}' and cancelled_at is null limit 1`);
const clock = new FakeClock(new Date()), jobs = fakeJobs(clock);
const dl = new CaseDeadlines({ db, jobs, notifications: new PrismaNotificationPort((tx) => new PrismaNotificationPrefs(tx), () => clock.now()), clock });
await dl.register({ sweep: false }); await dl.arm(CASE);
const job = jobs.jobs.find((j) => j.name === MILESTONE_JOB && j.payload.milestoneId === STEP && j.payload.offset === 7 && j.status === "waiting");
if (job) await withFirm(A, () => dl.runMilestoneReminder({ payload: job.payload, key: job.key, firmId: A }));
const needs = (await api(TR, "GET", "/platform/me/needs-you")).body as { total: number };
ok("PL-18 D2 setup: an open case, a government step, and its reminder job run for the Owner (the representative)", opened.status < 300 && step.status < 300 && !!job && needs?.total >= 1, { opened: opened.status, step: step.text.slice(0, 200), job: !!job, needs });
// QA-1312: the seed's tasks are due at Toronto's end of day; in an office zone east of Toronto that is tomorrow there, so
// the check adds its own task due today, as a person would, when My Tasks would otherwise be empty.
if (!((await api(TR, "GET", "/platform/tasks/home")).body as { total: number }).total) {
  const own = await api(TR, "POST", "/platform/tasks", { host: { type: "firm" }, title: "Sample check task for today", priority: "MEDIUM", assigneeStaffId: R, due: { date: today, zone: ZONE } });
  ok("PL-18 D2 setup: in an office zone east of Toronto, the check adds its own task due today", own.status < 300, own.text.slice(0, 200));
}
const tasksHome = (await api(TR, "GET", "/platform/tasks/home")).body as { total: number };

// ------------------------------------------------------------------------------------------------ the browser
const browser: Browser = await chromium.launch(launchLib.chromiumOptions({ headless: process.env.HEADED !== "1" }));
const errs: string[] = [];
const tab = async (token: string, width = 1440, actor = file.hostActorId) => {
  const ctx = await browser.newContext({ viewport: { width, height: 900 }, deviceScaleFactor: 1, colorScheme: "light", reducedMotion: "reduce" });
  await ctx.addInitScript((x) => { sessionStorage.setItem("xr-staff-session", JSON.stringify({ token: x.token, expiresAt: Date.now() + 3_600_000 })); localStorage.setItem("xr-actor", x.actor); }, { token, actor });
  const p = await ctx.newPage(); p.on("pageerror", (e) => errs.push(e.message)); return p;
};
const settled = async (p: Page) => {
  await p.goto(`${BASE}/home`);
  await p.locator("[data-needs-you] :is([data-needs-you-count], [data-needs-you-empty])").waitFor({ timeout: 60_000 });
  await p.locator("[data-home-bookings] :is([data-home-bookings-count], [data-home-bookings-empty])").waitFor({ timeout: 60_000 });
  await p.locator("[data-home-tasks] :is([data-home-tasks-count], [data-home-tasks-empty])").waitFor({ timeout: 60_000 });
};
const axe = async (p: Page) => (await new AxeBuilder({ page: p }).include("main").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze()).violations;
try {
  const p = await tab(TR);
  await settled(p);
  const order = await p.locator("[data-home] > section").evaluateAll((s) => s.map((x) => x.getAttribute("data-needs-you") !== null ? "needs" : x.getAttribute("data-home-bookings") !== null ? "bookings" : x.getAttribute("data-home-tasks") !== null ? "tasks" : "other"));
  const listed = await p.locator("[data-home-booking]").evaluateAll((l) => l.map((x) => x.getAttribute("data-home-booking")));
  const n = { needs: await p.locator("[data-needs-you-item]").count(), bookings: listed.length, tasks: await p.locator("[data-home-task]").count() };
  const text = await p.locator("body").innerText();
  ok("PL-18 D2 pass: Home shows Needs you, Bookings today and My Tasks in that order, each with data", order.filter((o) => o !== "other").join() === "needs,bookings,tasks" && n.needs >= 1 && n.bookings >= 1 && n.tasks >= 1, { order, n });
  ok("PL-18 D2 pass: no \"Release 1 screens\" text on Home (FD-8's remove part)", !/Release 1 screens/i.test(text));
  const taskLines = await p.locator("[data-home-task]").evaluateAll((l) => l.map((x) => (x as HTMLElement).innerText.replace(/\s+/g, " ").trim()));
  ok("QA-1312 pass (1440 px): Home's task lines name their record in the title, never \"on Firm\"; none is Overdue", taskLines.length >= 1 && taskLines.every((t) => !/ on Firm\b/.test(t) && !/Overdue/.test(t)), taskLines);
  ok("PL-18 D2 pass: the counts are the API's (needs-you total, today's bookings, tasks/home total)",
    (await p.locator("[data-needs-you-count]").innerText()).startsWith(String(needs.total)) && (await p.locator("[data-home-bookings-count]").innerText()).startsWith(String(shownToday.length)) && (await p.locator("[data-home-tasks-count]").innerText()).startsWith(String(tasksHome.total)),
    { needs: needs.total, bookings: shownToday.length, tasks: tasksHome.total });
  ok("PL-18 D2 fail: the cancelled booking of today is not listed", !!gone.body?.id && !listed.includes(gone.body.id) && listed.length === shownToday.length, { listed, gone: gone.body?.id });
  await p.screenshot({ path: join(SHOTS, "pl18-home-1440.png"), fullPage: true });
  const v1440 = await axe(p);
  ok("PL-18 D5 pass: axe finds no WCAG 2.2 A/AA violation at 1440 px", v1440.length === 0, v1440.map((v) => `${v.id}: ${v.nodes[0]?.target}`));

  // D3b (review I1): a host without the Bookings menu (the list key; every Sample role has it, so the page's own /me answer
  // is read without it) still opens each row's booking; only "Open the calendar" goes.
  const nk = await tab(TR);
  await nk.route("**/api/platform/me", async (r) => { const res = await r.fetch(); const j = await res.json(); j.keys = (j.keys ?? []).filter((k: string) => k !== "agent/booking:list"); await r.fulfill({ response: res, json: j }); });
  await settled(nk);
  ok("PL-18 D3b pass: without the list key every row still opens its booking; fail: no \"Open the calendar\"",
    (await nk.locator("[data-home-booking-open]").count()) === n.bookings && (await nk.locator("[data-home-bookings-calendar]").count()) === 0, { links: await nk.locator("[data-home-booking-open]").count(), n: n.bookings });
  await nk.close();

  // D3: a row opens the Calendar's Day view, Mine, with that booking open.
  const first = p.locator("[data-home-booking-open]").first(), id = await p.locator("[data-home-booking]").first().getAttribute("data-home-booking");
  await first.click();
  await p.waitForURL(/\/front-office\/bookings\//, { timeout: 30_000 });
  const u = new URL(p.url());
  ok("PL-18 D3 pass: the row opens the Calendar's Day view, Mine, today, with that booking", u.pathname === `/front-office/bookings/${id}` && u.searchParams.get("view") === "day" && u.searchParams.get("whose") === "mine" && u.searchParams.get("date") === today, p.url());

  // D5 at 375 px.
  const m = await tab(TR, 375);
  await settled(m);
  const wide = await m.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  await m.screenshot({ path: join(SHOTS, "pl18-home-375.png"), fullPage: true });
  const v375 = await axe(m);
  ok("PL-18 D5 pass: at 375 px no sideways scroll and axe finds no violation", !wide && v375.length === 0, { wide, v: v375.map((v) => `${v.id}: ${v.nodes[0]?.target}`) });

  // D4: a colleague with nothing today sees the honest empty lines.
  const colleague = await db.platformStaff.create({ data: { firmId: A, actorId: `pl18-colleague-${run}`, email: `pl18-colleague-${run}@sample.invalid`, displayName: "Sample colleague" } });
  await db.platformRoleGrant.create({ data: { firmId: A, staffId: colleague.id, role: "READ_ONLY", grantedBy: "seed:pl18" } });
  const c = await tab(await signIn(file.firmKey, { actorId: colleague.actorId! }), 1440, colleague.actorId!);
  await settled(c);
  ok("PL-18 D4 pass: a colleague with nothing today sees \"No bookings today.\" and \"Nothing due today or overdue.\", no rows",
    (await c.locator("[data-home-bookings-empty]").innerText()).startsWith("No bookings today.") && (await c.locator("[data-home-tasks-empty]").innerText()).startsWith("Nothing due today or overdue.")
      && (await c.locator("[data-home-booking], [data-home-task]").count()) === 0);
  await c.screenshot({ path: join(SHOTS, "pl18-home-empty-1440.png"), fullPage: true });
  ok("PL-18 no page errors", errs.length === 0, errs);
} finally {
  await browser.close();
  await db.$disconnect();
}
process.exitCode = summary() ? 1 : 0;
