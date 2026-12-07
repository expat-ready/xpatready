// J-112 (map row 112, R1.112 video meeting links on bookings), qa's gate A walk by screens, written by the qa lane on
// 5 Dec for Lead 23's ask. Done when as narrowed by P-916 (5 Dec, founder: "Approve all"; history/lead23-2026-12-05-
// b5-minimal-done-when.md): "A Video booking carries the host's own meeting link in the confirmation and the .ics; a
// change keeps it; in-person types get none". Zoom, Meet and Teams are R1.112-later. On an isolated copy (own database
// and port, never :4400), the real clock.
//   W0 (set-up, by screens since FO-3v part 1b #5057 merged, 5 Dec re-score): the host saves their own "My meeting
//      link" (PUT /api/front-office/me/video); a non-https link is refused in words, nothing saved.
//   W1 (clause 1): a booker books the Video type on the firm's public page: the confirmation page shows "Your join
//      link: <the host's link>"; the confirmation email in the demo inbox names it; its invite.ics and the page's "Add to
//      calendar" file carry LOCATION:<the link>; underneath one fo_booking_video row with the link, one audit line
//      that names the source, never the URL.
//   W2 (clause 2): the booker reschedules from the email's manage link, on screen; the "has moved" email and its .ics
//      (SEQUENCE up) still carry the same link; the row is unchanged, not voided.
//   W3 (clause 3): a booker books the In-person type on the same page: no join line, no link in the email or the .ics
//      (no LOCATION with a URL), no fo_booking_video row.
//   W4 (next capability's first step, row 42 self-service): the moved booking's manage page opens for the booker with
//      Reschedule and Cancel offered.
// Firm, host, hours and types have no screen in this walk (PF-5, PF-4s, FO-3a are other rows'): Sample rows written to
// the copy's database. Sample values only; US$0, no model call, live AI off. About 3 minutes. Run from prototype/:
//   zsh studio/tools/isolated.sh j112 4471 start --ttl 30 AI_LIVE=off PLATFORM_IDENTITY=local && trap 'zsh studio/tools/isolated.sh j112 4471 stop' EXIT && tsx --tsconfig studio/api/tsconfig.json studio/tests/journeys/j_112.ts j112 4471
// WIDTH=400|1024|1440 (default 1440); HEADED=1 opens a visible browser.
import "reflect-metadata";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { mkdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { chromium, type Page } from "playwright";
import { platformAuditWorkspaceId } from "../../api/src/platform/audit/audit-event.ts";
import { CLOSED_DAYS, TIME_ZONE, writeSetting } from "../../api/src/platform/settings.ts";
import { recorder } from "../runtime/api.ts";
import launchLib from "../../acceptance/lib/launch-options.cjs";
import { repoPath } from "../../engine/repo-paths.ts"; // clean-up stage 5: paths outside the studio through packages/repo-paths
const { default: AxeBuilder } = createRequire(import.meta.url)("@axe-core/playwright") as typeof import("@axe-core/playwright");

const [NAME, PORT] = [process.argv[2] ?? "j112", Number(process.argv[3] ?? 4471)];
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://localhost:${PORT}`;
const WIDTH = Number(process.env.WIDTH ?? 1440), HEADED = process.env.HEADED === "1";
const SHOTS = repoPath("product", "qa", "reports", "2026-12-05-capability-R1.107-R1.112", `j112-shots-${WIDTH}`); mkdirSync(SHOTS, { recursive: true });
const { ok, summary } = recorder();
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/xr_studio_${NAME}`, options: "-c TimeZone=UTC" }) });
const ZONE = "America/Toronto", MIN = 60_000;
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
const run = Date.now().toString(36), key = `j112-${run}`;
const LINK = `https://meet.example/j112-${run}`;   // the host's own Sample link (reserved .example domain)

type Att = { filename: string; text: string | null };
type Mail = { subject: string; body: string; attachments: Att[]; sent_at: string | null };
async function inboxNow(address: string): Promise<Mail[]> {
  try { const r = await fetch(`${BASE}/api/demo/platform-inbox?address=${encodeURIComponent(address)}`); return r.status === 200 ? ((await r.json()) as { messages: Mail[] }).messages.reverse() : []; } catch { return []; }
}
async function inbox(address: string, want: number, ms = 90_000): Promise<Mail[]> {
  const t = Date.now(); let got = await inboxNow(address);
  while (got.length < want && Date.now() - t < ms) { await pause(2_000); got = await inboxNow(address); }
  return got;
}
/** The links in a text, compared whole (never a URL found by substring). */
const linksIn = (text: string) => text.match(/https:\/\/[^\s"<>]+/g)?.map((l) => l.replace(/[.,;:)]+$/, "")) ?? [];
const icsOf = (m?: Mail) => (m?.attachments.find((a) => a.filename === "invite.ics")?.text ?? "").replace(/\r\n[ \t]/g, "");
const icsField = (ics: string, f: string) => ics.split(/\r?\n/).find((l) => l.startsWith(`${f}:`) || l.startsWith(`${f};`))?.replace(/^[^:]*:/, "") ?? null;
const seen = (m?: Mail) => (m ? `${m.subject} | ${m.body}` : "none").replace(/#\S+/g, "#<token>").slice(0, 300);
const dayOf = (t: number) => new Intl.DateTimeFormat("en-GB", { timeZone: ZONE, weekday: "long", day: "numeric", month: "long" }).format(t).replace(",", "");
const clockOf = (t: number) => new Intl.DateTimeFormat("en-GB", { timeZone: ZONE, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(t);
const monthOf = (t: number) => new Intl.DateTimeFormat("en-GB", { timeZone: ZONE, month: "long", year: "numeric" }).format(t);
const slotName = (t: number) => `${dayOf(t)}, ${clockOf(t)} ${ZONE} time`;
/** The first half hour at `hh:00` Toronto time at least `aheadH` hours from now. */
const at = (aheadH: number, hh: string) => { let t = Math.ceil((Date.now() + aheadH * 3_600_000) / (30 * MIN)) * 30 * MIN; while (clockOf(t) !== hh) t += 30 * MIN; return t; };
const api = async (token: string | null, path: string, method = "GET", body?: unknown) => {
  const r = await fetch(`${BASE}/api${path}`, { method, headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: body === undefined ? undefined : JSON.stringify(body) });
  const t = await r.text(); let j: any = t; try { j = JSON.parse(t); } catch { /* text */ }   // eslint-disable-line @typescript-eslint/no-explicit-any -- answers read loosely
  return { status: r.status, body: j };
};

// ------------------------------------------------------------------------------------------------ set-up (Sample)
for (let i = 0; i < 90; i++) { if ((await api(null, "/health").catch(() => ({ status: 0 }))).status === 200) break; await pause(1_000); }
const firm = await db.platformFirm.create({ data: { key, operatingName: "Sample J-112 firm", countryCode: "CA", status: "ACTIVE", contactEmail: `office-${run}@j112-firm.example` } });
const ws = await platformAuditWorkspaceId(db);
await writeSetting(db, { firmId: firm.id, key: TIME_ZONE.key, value: ZONE, by: "seed:J-112-test", workspaceId: ws, reason: "J-112: the firm's zone, stated" });
await writeSetting(db, { firmId: firm.id, key: CLOSED_DAYS.key, value: [], by: "seed:J-112-test", workspaceId: ws, reason: "J-112: no closed day, stated" });
const hostEmail = `host-${run}@j112-firm.example`;
const host = await db.platformStaff.create({ data: { firmId: firm.id, email: hostEmail, displayName: "Sample host", status: "ACTIVE" } });
await db.platformRoleGrant.create({ data: { firmId: firm.id, staffId: host.id, role: "CASE_OFFICER" as never, grantedBy: "seed:J-112-test" } });
await db.foAvailability.createMany({ data: [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({ firmId: firm.id, staffId: host.id, weekday, startMinute: 0, endMinute: 1440, timeZone: ZONE })) });
const timing = { minutes: 30, minNoticeMinutes: 60, slotIntervalMinutes: 30, selfServiceLimitMinutes: 30 };
// The Video type keeps a type-level link that must never reach a booking (FO-3v: the type's meetingLink is not a source).
await db.foConsultationType.create({ data: { firmId: firm.id, slug: "video", name: "Video consultation", modes: ["VIDEO"], hostStaffIds: [host.id], meetingLink: "https://type.example/not-a-source", ...timing } });
await db.foConsultationType.create({ data: { firmId: firm.id, slug: "office", name: "Office consultation", modes: ["IN_PERSON"], hostStaffIds: [host.id], ...timing } });
const aEmail = `booker-a-${run}@j112-client.example`, cEmail = `booker-c-${run}@j112-client.example`;
console.log(`set-up (not through the product): firm ${key} in ${ZONE}, one host every hour, types "video" (VIDEO) and "office" (IN_PERSON); width ${WIDTH}`);

const browser = await chromium.launch(launchLib.chromiumOptions({ headless: !HEADED, slowMo: HEADED ? 150 : 0 }));
const errors: string[] = [];
const newPage = async () => { const c = await browser.newContext({ viewport: { width: WIDTH, height: 900 }, timezoneId: ZONE, locale: "en-GB", colorScheme: "light", reducedMotion: "reduce", acceptDownloads: true }); const p = await c.newPage(); p.on("pageerror", (e) => errors.push(String(e))); return p; };
const shot = (p: Page, n: string) => p.screenshot({ path: join(SHOTS, `${n}.png`), fullPage: true });
const axe = async (p: Page, where: string) => { const r = await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze(); ok(`J-112 ${where}: axe finds no WCAG A/AA violation`, r.violations.length === 0, r.violations.map((v) => `${v.id}: ${v.nodes.length}`)); };
async function openDay(p: Page, typeName: string, t: number) {
  await p.goto(`${BASE}/book/${key}`);
  await p.locator("[data-type-card]").first().waitFor({ timeout: 30_000 });
  await p.getByRole("link", { name: `Choose ${typeName}` }).click();
  await p.getByRole("heading", { name: "Choose a time" }).waitFor();
  const heading = p.locator("h2[aria-live]");
  for (let i = 0; i < 2 && (await heading.innerText()) !== monthOf(t); i++) { const before = await heading.innerText(); await p.getByRole("button", { name: "Next month" }).click(); await heading.filter({ hasNotText: before }).waitFor(); }
  await p.locator("[data-loading]").waitFor({ state: "detached" });
  await p.getByRole("button", { name: dayOf(t), exact: true }).click();
  await p.locator("[data-day-times] h3", { hasText: dayOf(t) }).waitFor();
}
async function book(p: Page, typeName: string, t: number, given: string, email: string) {
  await openDay(p, typeName, t);
  await p.getByRole("button", { name: slotName(t), exact: true }).click();
  await p.getByRole("heading", { name: "Your details" }).waitFor();
  await p.getByLabel("Given names").fill(given); await p.getByLabel("Family name").fill("Sample"); await p.getByLabel("Email").fill(email);
  const consent = p.getByRole("checkbox"); if (await consent.count()) await consent.first().check();
  await p.getByRole("button", { name: "Book this time" }).click();
  await p.locator('[data-public-state="booked"], [data-summary]').first().waitFor({ timeout: 30_000 });
}
/** The page's "Add to calendar" file, as a person downloads it. */
async function downloadIcs(p: Page): Promise<string> {
  const [d] = await Promise.all([p.waitForEvent("download", { timeout: 15_000 }), p.getByRole("link", { name: "Add to calendar" }).click()]);
  const f = await d.path(); return f ? readFileSync(f, "utf8").replace(/\r\n[ \t]/g, "") : "";
}

try {
  // ------------------------------------------------------------------------------------------ W0: the host's own link
  // By screens since FO-3v part 1b (#5057): the host signs in on /account/video and saves the link on My account → Video.
  const ph = await newPage();
  await ph.goto(`${BASE}/account/video`);
  await ph.getByLabel("Firm key").fill(key); await ph.getByLabel("Work email").fill(hostEmail); await ph.getByRole("button", { name: "Sign in" }).click();
  await ph.locator("[data-video-form], [data-loading]").first().waitFor({ timeout: 30_000 }).catch(() => undefined);
  if (!(await ph.locator("[data-video-form]").count())) await ph.goto(`${BASE}/account/video`);
  await ph.locator("[data-video-form]").waitFor({ timeout: 30_000 }).catch(() => undefined);
  const tHost = await ph.evaluate(() => JSON.parse(sessionStorage.getItem("xr-staff-session") ?? "{}").token as string | undefined);
  const noneWords = await ph.locator("[data-video-none]").innerText().catch(() => "");
  await shot(ph, "W0-video-empty"); await axe(ph, "W0 My account › Video (empty)");
  ok("J-112 W0 set-up: the host signs in on screen and My account › Video opens, saying there is no link yet", !!tHost && /no video link yet/.test(noneWords), { tHost: !!tHost, noneWords });
  const field = ph.getByLabel("My meeting link");
  await field.fill("http://meet.example/plain"); await ph.locator("[data-video-save]").click();
  const fieldErr = await ph.getByText("Enter a full link starting with https://").first().innerText({ timeout: 10_000 }).catch(() => "");
  const empty = await api(tHost ?? null, "/front-office/me/video");
  await shot(ph, "W0-video-refused");
  ok('J-112 W0 fail: a non-https link is refused on its field in words ("Enter a full link starting with https://"), nothing saved',
    fieldErr.length > 0 && empty.body?.myMeetingLink === null, { fieldErr, empty: empty.body });
  await field.fill(LINK); await ph.locator("[data-video-save]").click();
  await ph.getByText("Your meeting link was saved.").first().waitFor({ timeout: 15_000 }).catch(() => undefined);
  const choice = await ph.locator("[data-video-choice]").innerText({ timeout: 10_000 }).catch(() => "");
  const saved = await api(tHost ?? null, "/front-office/me/video");
  await shot(ph, "W0-video-saved"); await axe(ph, "W0 My account › Video (saved)");
  ok("J-112 W0 pass: the host saves their own My meeting link on screen; it is their video source (screen and record)",
    saved.status === 200 && saved.body?.myMeetingLink === LINK && saved.body?.sourceChoice === "MY_LINK" && choice.length > 0, { choice, saved: saved.body });
  await ph.context().close();

  // ------------------------------------------------------------------------------------------ W1: a Video booking
  const t1 = at(26, "10:00"), t2 = at(26, "14:00");
  const pa = await newPage();
  await book(pa, "Video consultation", t1, "Ana", aEmail);
  const join1 = await pa.locator("[data-join]").innerText().catch(() => "");
  await shot(pa, "W1-booked-video"); await axe(pa, "W1 the Video confirmation");
  ok(`J-112 W1 (clause 1): the confirmation page shows "Your join link: ${LINK}"`, join1.startsWith("Your join link:") && linksIn(join1).join() === LINK, join1);
  const pageIcs = await downloadIcs(pa);
  ok("J-112 W1 (clause 1): the page's Add to calendar file carries LOCATION: the host's link", icsField(pageIcs, "LOCATION") === LINK, pageIcs.slice(0, 600));
  const bk = await db.foBooking.findMany({ where: { firmId: firm.id }, select: { id: true, sequence: true, mode: true } });
  const booking = bk[0];
  const aMails = await inbox(aEmail, 1);
  const conf = aMails.find((m) => /is booked/.test(m.subject));
  ok(`J-112 W1 (clause 1): the confirmation email names the host's link (and no other link but the manage link)`,
    !!conf && linksIn(conf.body).includes(LINK) && linksIn(conf.body).every((l) => l === LINK || l.startsWith(`${BASE}/book/${key}/manage`)), seen(conf));
  const confIcs = icsOf(conf);
  ok("J-112 W1 (clause 1): the email's invite.ics carries LOCATION: the host's link; the type's own link is nowhere", icsField(confIcs, "LOCATION") === LINK && !confIcs.includes("type.example") && !(conf?.body ?? "").includes("type.example"), confIcs.slice(0, 600));
  const hostMails = await inbox(hostEmail, 1);
  ok("J-112 W1: the host's copy of the invite also carries the link", icsField(icsOf(hostMails.find((m) => /is booked/.test(m.subject))), "LOCATION") === LINK, hostMails.map((m) => m.subject));
  const vid1 = booking ? await db.foBookingVideo.findFirst({ where: { firmId: firm.id, bookingId: booking.id } }) : null;
  ok("J-112 W1 underneath: one Video booking; its fo_booking_video row holds the host's link (provider recorded, not voided)", bk.length === 1 && booking.mode === "VIDEO" && vid1?.meetingLink === LINK && vid1.voidedAt === null, { bk, vid1 });
  const aud = await db.$queryRawUnsafe<{ summary: string; d: string }[]>(`select summary, coalesce(detail::text,'') d from audit_event where action = 'booking.video_link_set' and entity_key = $1`, vid1?.id ?? "-");
  ok("J-112 W1 underneath: one audit line 'Video link set (source: my link).', never the URL", aud.length === 1 && aud[0].summary === "Video link set (source: my link)." && !aud.some((a) => a.d.includes(LINK) || a.summary.includes(LINK)), aud);

  // ------------------------------------------------------------------------------------------ W2: a change keeps it
  const manage = /To reschedule or cancel: (\S+)/.exec(conf?.body ?? "")?.[1] ?? "";
  ok("J-112 W2: the confirmation carries the booker's manage link on this copy", manage.startsWith(`${BASE}/book/${key}/manage#`), manage.replace(/#.*/, "#<token>"));
  const pm = await newPage();
  await pm.goto(manage);
  await pm.locator('[data-public-state="manage"]').waitFor({ timeout: 30_000 });
  await pm.getByRole("button", { name: "Reschedule" }).click();
  await pm.locator("[data-move]").waitFor(); await pm.locator("[data-move] [data-loading]").waitFor({ state: "detached" }).catch(() => undefined);
  await pm.getByRole("radio", { name: slotName(t2), exact: true }).click();
  await pm.getByRole("button", { name: "Move to this time" }).click();
  await pm.locator('[data-public-state="moved"]').waitFor({ timeout: 30_000 });
  const movedWhen = await pm.locator("[data-when]").innerText().catch(() => "");
  await shot(pm, "W2-moved"); await axe(pm, "W2 the moved booking");
  ok(`J-112 W2 (clause 2): the booker moves it on screen to ${slotName(t2)}`, movedWhen.includes(slotName(t2)), movedWhen);
  const after = await inbox(aEmail, 2);
  const moved = after.find((m) => /has moved/.test(m.subject));
  const movedIcs = icsOf(moved);
  ok("J-112 W2 (clause 2): the 'has moved' email still names the same link", !!moved && linksIn(moved.body).includes(LINK), seen(moved));
  ok("J-112 W2 (clause 2): its invite.ics keeps LOCATION: the link, the same UID, a higher SEQUENCE, the new start",
    icsField(movedIcs, "LOCATION") === LINK && icsField(movedIcs, "UID") === icsField(confIcs, "UID") && Number(icsField(movedIcs, "SEQUENCE")) > Number(icsField(confIcs, "SEQUENCE")) && icsField(movedIcs, "DTSTART") !== icsField(confIcs, "DTSTART"),
    { conf: [icsField(confIcs, "UID"), icsField(confIcs, "SEQUENCE"), icsField(confIcs, "DTSTART")], moved: [icsField(movedIcs, "UID"), icsField(movedIcs, "SEQUENCE"), icsField(movedIcs, "DTSTART"), icsField(movedIcs, "LOCATION")] });
  const vid2 = booking ? await db.foBookingVideo.findFirst({ where: { firmId: firm.id, bookingId: booking.id } }) : null;
  const b2 = booking ? await db.foBooking.findFirst({ where: { id: booking.id }, select: { startsAt: true, sequence: true } }) : null;
  ok("J-112 W2 underneath: the booking moved (new time, sequence up); its link row is the same row, same link, not voided",
    b2?.startsAt.getTime() === t2 && (b2?.sequence ?? 0) > booking.sequence && vid2?.id === vid1?.id && vid2?.meetingLink === LINK && vid2?.voidedAt === null, { b2, vid2 });
  const movedManage = /To reschedule or cancel: (\S+)/.exec(moved?.body ?? "")?.[1] ?? "";
  const fileAfter = movedManage ? await fetch(`${BASE}/api/public/bookings/${encodeURIComponent(movedManage.split("#")[1] ?? "")}/ics`).then((r) => r.text()).catch(() => "") : "";
  ok("J-112 W2 (clause 2): the moved booking's calendar file (its own link) keeps LOCATION: the link", icsField(fileAfter.replace(/\r\n[ \t]/g, ""), "LOCATION") === LINK, fileAfter.slice(0, 400));

  // ------------------------------------------------------------------------------------------ W3: in-person gets none
  const t3 = at(26, "11:00");
  const pc = await newPage();
  await book(pc, "Office consultation", t3, "Cara", cEmail);
  const join3 = await pc.locator("[data-join]").innerText().catch(() => "");
  await shot(pc, "W3-booked-in-person"); await axe(pc, "W3 the In-person confirmation");
  ok("J-112 W3 (clause 3): the In-person confirmation shows the office, no join link", !/join link/i.test(join3) && linksIn(join3).length === 0 && /^At /.test(join3), join3);
  const pageIcs3 = await downloadIcs(pc);
  const cMails = await inbox(cEmail, 1);
  const conf3 = cMails.find((m) => /is booked/.test(m.subject));
  const ics3 = icsOf(conf3);
  ok("J-112 W3 (clause 3): the In-person email has no meeting link (only the manage link) and says the office",
    !!conf3 && linksIn(conf3.body).every((l) => l.startsWith(`${BASE}/book/${key}/manage`)) && conf3.body.includes("In person") && !conf3.body.includes(LINK), seen(conf3));
  ok("J-112 W3 (clause 3): neither the email's .ics nor the page's file has a link in LOCATION, nor the host's link anywhere",
    !linksIn(icsField(ics3, "LOCATION") ?? "").length && !linksIn(icsField(pageIcs3, "LOCATION") ?? "").length && !ics3.includes(LINK) && !pageIcs3.includes(LINK) && ics3.length > 0, { mail: icsField(ics3, "LOCATION"), page: icsField(pageIcs3, "LOCATION") });
  const inPerson = await db.foBooking.findFirst({ where: { firmId: firm.id, mode: "IN_PERSON" }, select: { id: true } });
  ok("J-112 W3 underneath: the In-person booking has no fo_booking_video row", !!inPerson && (await db.foBookingVideo.count({ where: { firmId: firm.id, bookingId: inPerson.id } })) === 0, inPerson);

  // ------------------------------------------------------------------------------------------ W4: next capability's first step
  const pn = await newPage();
  await pn.goto(movedManage || manage);
  await pn.locator("[data-public-state]").first().waitFor({ timeout: 30_000 });
  const st = await pn.locator("[data-public-state]").first().getAttribute("data-public-state");
  const when4 = st === "manage" ? await pn.locator("[data-when]").innerText() : "";
  await shot(pn, "W4-manage");
  ok(`J-112 W4 (row 42's first step): the moved booking's link opens the booker's own page at the new time, offering Reschedule and Cancel`,
    st === "manage" && when4.includes(slotName(t2)) && (await pn.getByRole("button", { name: "Reschedule" }).count()) === 1 && (await pn.getByRole("button", { name: /Cancel/ }).count()) >= 1, { st, when4 });
  ok("J-112: no page error in any browser", errors.length === 0, errors.slice(0, 5));
} catch (e) {
  ok(`J-112 walk stopped: ${String(e).slice(0, 300)}`, false);
} finally {
  await browser.close();
  await db.$disconnect();
}
process.exit(summary() ? 1 : 0);
