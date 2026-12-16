// Bulk Minor lane F (messages and email), 16 Dec (the founder's ask: bulk PRs so the open-bug count moves). One section per
// qa/BUGS.md row this PR fixes; each section fails on origin/main 236fd5dd13 and passes with its fix. The pure sections run
// first (no server, no database); the others use an isolated copy's database. Sample rows only, live AI off, US$0.
// Run from prototype/:
//   zsh studio/tools/isolated.sh screens_bmf 4529 start && tsx studio/tests/check_bulk_minor_messages_f.ts 4529 xr_studio_screens_bmf
import "reflect-metadata";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { join } from "node:path";
import { BookingService } from "../api/src/front-office/booking/service.ts";
import { LocalFiles } from "../api/src/front-office/files.ts";
import { PrismaArrival } from "../api/src/front-office/sales/arrival-port.ts";
import { auditEvent } from "../api/src/platform/audit/audit-event.ts";
import { localEmail, SAMPLE_REFUSED_ADDRESSES } from "../api/src/platform/messages/channels/email/local.ts";
import { Unsubscribe, unsubscribeHeaders, UnsubscribeTokens } from "../api/src/platform/messages/channels/email/unsubscribe.ts";
import { ConsentStore } from "../api/src/platform/messages/consent/consent-store.ts";
import { channelsOf } from "../api/src/platform/messages/send/channels.ts";
import { FIRM_SEND_TRIES, Messages } from "../api/src/platform/messages/send/messages.ts";
import { fakeAlerts } from "../ports/alert.ts";
import { fakeAudit, type AuditPort } from "../ports/audit.ts";
import { fakeMail } from "../ports/mail.ts";
import { FakeClock } from "../ports/clock.ts";
import { fakeJobs } from "../ports/jobs.ts";
import { client, recorder } from "./runtime/api.ts";

const [PORT, DBNAME] = [Number(process.argv[2] ?? 4529), process.argv[3] ?? "xr_studio_screens_bmf"];
if (PORT === 4400 || DBNAME === "xr_studio_demo") { console.log("refused: never the demo on :4400"); process.exit(2); }
const { ok, summary } = recorder();
const { sql } = client(PORT, DBNAME);
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });
const files = new LocalFiles(join(import.meta.dirname, "..", "var", `isolated-${DBNAME.replace(/^xr_studio_/, "")}`, "front-office-files"));
const FIRM_A = sql(`select id from platform_firm where key = 'sample-firm'`);
/** A person of firm A to write messages to: a Sample person this run adds (a fresh copy's seed has none). */
const newPerson = (tag: string) => sql(`insert into fo_person (firm_id, given_names, family_name, email, created_by, updated_at) values ('${FIRM_A}', 'Bmf${tag}', 'Sample', 'bmf.${tag}.${Date.now()}@example.org', 'test:bmf', now()) returning id`).split("\n")[0];
const PERSON_A = newPerson("a");
const F = "00000000-0000-4000-8000-0000000000f1", O = "00000000-0000-4000-8000-0000000000a1";

// ------------------------------------------------------------------------------------------------ QA-627 (pure)
// The one-click unsubscribe withdraws email marketing only, so only a marketing email carries its headers.
{
  const tokens = new UnsubscribeTokens(null);   // a key of its own for this run
  const h = (cls: "MARKETING" | "SERVICE" | "TRANSACTIONAL") => unsubscribeHeaders({ firmId: F, outboxId: O, class: cls }, tokens, "https://app.example");
  ok("QA-627 pass: a marketing email carries List-Unsubscribe and List-Unsubscribe-Post (one click)", /\/api\/public\/unsubscribe\/[A-Za-z0-9_-]+>$/.test(h("MARKETING")["List-Unsubscribe"] ?? "") && h("MARKETING")["List-Unsubscribe-Post"] === "List-Unsubscribe=One-Click", h("MARKETING"));
  ok("QA-627 fail: a service email carries no unsubscribe header (the click would stop marketing only)", Object.keys(h("SERVICE")).length === 0, h("SERVICE"));
  ok("QA-627 pass: a transactional email carries none (as before)", Object.keys(h("TRANSACTIONAL")).length === 0, h("TRANSACTIONAL"));
}

// ------------------------------------------------------------------------------------------------ QA-811 (database)
// A firm email the provider refuses is tried FIRM_SEND_TRIES times, then ends FAILED "send failed" and raises one
// send_failed alert (ids only); an email the provider takes raises none. The worker and the sweep run on a fake clock.
{
  const clock = new FakeClock(new Date()), jobs = fakeJobs(clock), alerts = fakeAlerts();
  const m = new Messages({ db, consent: new ConsentStore(auditEvent, clock), files, jobs, alerts: () => alerts, channels: channelsOf([["EMAIL", localEmail]]), clock });
  await m.register();
  const run = async (address: string) => {
    const r = await db.$transaction((t) => m.send(t, { firmId: FIRM_A, person: { kind: "FO_PERSON", id: PERSON_A }, channel: "EMAIL", class: "TRANSACTIONAL", address, content: { subject: "Your documents (Sample)", text: "Sample." }, idempotencyKey: randomUUID() })) as { outboxId: string };
    await m.dispatch(FIRM_A, [r.outboxId]); await jobs.runDue();
    const row = () => db.msgOutbox.findUniqueOrThrow({ where: { id: r.outboxId }, select: { state: true, stateReason: true } });
    for (let h = 1; h <= 8 && (await row()).state === "QUEUED"; h++) { await clock.advance({ hours: 1 }); await m.sweep(); await jobs.runDue(); }
    return { id: r.outboxId, end: await row(), alerts: alerts.raised.filter((a) => a.kind === "send_failed" && a.detail.entityKey === r.outboxId) };
  };
  const bad = await run(SAMPLE_REFUSED_ADDRESSES[0]), good = await run(`bmf.taken.${Date.now()}@example.com`);
  ok(`QA-811 fail: an email refused ${FIRM_SEND_TRIES} times ends FAILED and raises one send_failed alert naming the firm and the message (ids only)`,
    bad.end.state === "FAILED" && bad.alerts.length === 1 && bad.alerts[0].detail.firmId === FIRM_A && bad.alerts[0].detail.entity === "msg_outbox", bad);
  ok("QA-811 pass: an email the provider takes raises no send_failed alert", good.end.state === "SENT" && good.alerts.length === 0, good);
}

// ------------------------------------------------------------------------------------------------ QA-571, QA-915 (database)
// The booking service's emails after a commit, on the copy's database with the fake job runner and mail port. A booking
// row is written directly (a Sample type with two hosts), then the service's after-commit step runs as a move or a booking
// does (afterCommit is what move() and publicBook() call once their transaction commits).
{
  const clock = new FakeClock(new Date()), jobs = fakeJobs(clock), mail = fakeMail({ clock }), run = Date.now().toString(36);
  const svc = new BookingService(db, { audit: fakeAudit() as AuditPort<never>, clock, jobs, mail, arrival: new PrismaArrival({ audit: fakeAudit() as AuditPort<never>, consent: new ConsentStore(auditEvent, clock) }), publicBaseUrl: "http://localhost:4529" });
  await svc.registerJobs();
  const after = svc as unknown as { afterCommit(a: { booking: unknown; kind: "booked" | "moved" | "cancelled"; oldSequence?: number; oldStaffId?: string }): Promise<void> };
  const staff = (n: string) => db.platformStaff.create({ data: { firmId: FIRM_A, email: `bmf.${n}.${run}@staff.example`, displayName: `Sample ${n}`, status: "ACTIVE" } });
  const [H1, H2] = [await staff("host1"), await staff("host2")];
  const type = await db.foConsultationType.create({ data: { requireAgreement: false, firmId: FIRM_A, slug: `bmf-${run}`, name: "Free consultation (Sample)", modes: ["PHONE", "VIDEO"], hostStaffIds: [H1.id, H2.id], minutes: 30 } });
  const starts = new Date(clock.now().getTime() + 3 * 86_400_000);
  const booking = (staffId: string, personId: string, extra: Record<string, unknown> = {}) => db.foBooking.create({ data: { firmId: FIRM_A, typeId: type.id, staffId, personId, mode: "PHONE", startsAt: starts, endsAt: new Date(starts.getTime() + 30 * 60_000), bookerTimeZone: "America/Toronto", ...extra } });
  /** A booking moved as move() moves it: written SCHEDULED with host 1, then updated (the database bumps its sequence). */
  const moved = async (personId: string, to: { staffId?: string; startsAt?: Date }, at: Date) => {
    const b = await booking(H1.id, personId, { startsAt: at, endsAt: new Date(at.getTime() + 30 * 60_000) });
    const a = await db.foBooking.update({ where: { id: b.id }, data: { status: "RESCHEDULED", ...to, ...(to.startsAt ? { endsAt: new Date(to.startsAt.getTime() + 30 * 60_000) } : {}) } });
    return { before: b, after: a };
  };
  const ics = (m: { attachments?: { bytes: Uint8Array }[] } | undefined) => new TextDecoder().decode(m?.attachments?.[0]?.bytes ?? new Uint8Array());

  // QA-571: a Video booking moved from host 1 to host 2 (the booking row as move() leaves it: host 2, RESCHEDULED, the new
  // host's meeting link saved, as setVideo saves it).
  const P1 = newPerson("p571"), LINK = `https://meet.example/bmf-${run}`;
  const m571 = await moved(P1, { staffId: H2.id }, starts);
  await db.foBooking.update({ where: { id: m571.after.id }, data: { mode: "VIDEO" } });
  await db.foBookingVideo.create({ data: { firmId: FIRM_A, bookingId: m571.after.id, meetingLink: LINK, provider: "MANUAL" } });
  m571.after = await db.foBooking.findUniqueOrThrow({ where: { id: m571.after.id } });
  await after.afterCommit({ booking: m571.after, kind: "moved", oldSequence: m571.before.sequence, oldStaffId: H1.id });
  await jobs.runDue();
  const old = mail.inbox(H1.email), now = mail.inbox(H2.email), uid = (t: string) => /UID:([^\r\n]+)/.exec(t)?.[1];
  ok("QA-571 fail: the host the booking moved away from gets one email with the event's cancel (METHOD:CANCEL, the same UID as the new host's)",
    old.length === 1 && /METHOD:CANCEL/.test(ics(old[0])) && !!uid(ics(old[0])) && uid(ics(old[0])) === uid(ics(now[0])), old.map((m) => [m.subject, ics(m).match(/METHOD:\w+/)?.[0]]));
  ok("QA-571 pass: the new host gets the REQUEST, as before, with the meeting link", now.length === 1 && /METHOD:REQUEST/.test(ics(now[0])) && ics(now[0]).includes(LINK), now.map((m) => m.subject));
  ok("QA-571 fail (review I2): the old host's cancel never carries the new meeting link, in its words or its calendar file", !!old[0] && !ics(old[0]).includes(LINK) && !(old[0].text ?? "").includes(LINK), old[0] ? ics(old[0]).split(/\r?\n/).filter((l) => /LOCATION|DESCRIPTION|meet\./.test(l)) : null);
  const sameHost = await moved(P1, { startsAt: new Date(starts.getTime() + 86_400_000 + 3_600_000) }, new Date(starts.getTime() + 86_400_000));
  const before = mail.inbox(H1.email).length;
  await after.afterCommit({ booking: sameHost.after, kind: "moved", oldSequence: sameHost.before.sequence, oldStaffId: H1.id });
  await jobs.runDue();
  ok("QA-571 pass: a move that keeps its host sends that host one moved email (REQUEST), no cancel", mail.inbox(H1.email).length === before + 1 && /METHOD:REQUEST/.test(ics(mail.inbox(H1.email).at(-1))), mail.inbox(H1.email).slice(before).map((m) => m.subject));

  // QA-915: the booker is fixed when the email is queued: the booking's person changes before the job runs (as a merge's
  // Undo can, when its job runs first), and the confirmation still goes to the person who booked.
  const booker = newPerson("booker"), other = newPerson("other");
  const emailOf = (id: string) => sql(`select email from fo_person where id = '${id}'`);
  const b915 = await booking(H1.id, booker, { startsAt: new Date(starts.getTime() + 2 * 86_400_000), endsAt: new Date(starts.getTime() + 2 * 86_400_000 + 30 * 60_000) });
  await after.afterCommit({ booking: b915, kind: "booked" });
  await db.foBooking.update({ where: { id: b915.id }, data: { personId: other } });
  await jobs.runDue();
  ok("QA-915 fail: the confirmation goes to the person who booked, though the booking's person changed before its job ran",
    mail.inbox(emailOf(booker)).length === 1 && mail.inbox(emailOf(other)).length === 0, { booker: mail.inbox(emailOf(booker)).map((m) => m.subject), other: mail.inbox(emailOf(other)).map((m) => m.subject) });
  ok("QA-915 pass: it names the booker (their given names in its greeting)", (mail.inbox(emailOf(booker))[0]?.text ?? "").startsWith("Hello Bmfbooker"), mail.inbox(emailOf(booker))[0]?.text?.slice(0, 40));
}

// ------------------------------------------------------------------------------------------------ QA-626 (database)
// Two person records of firm A at one address, both with live web-form marketing consent; the first unsubscribes by the
// real door. The message row the link came from then loses its address (the stand-in for a later clean-up or erasure of
// msg_outbox, written with the row's triggers off for this one statement); the address-wide stop still holds.
{
  const clock = new FakeClock(new Date()), jobs = fakeJobs(clock), consent = new ConsentStore(auditEvent, clock), tokens = new UnsubscribeTokens(null);
  const m = new Messages({ db, consent, files, jobs, alerts: () => fakeAlerts(), channels: channelsOf([["EMAIL", localEmail]]), clock });
  await m.register();
  const unsub = new Unsubscribe({ db, consent, tokens, now: () => clock.now().getTime() });
  const X = `bmf.shared.${Date.now()}@example.org`, p1 = { kind: "FO_PERSON" as const, id: newPerson("s1") }, p2 = { kind: "FO_PERSON" as const, id: newPerson("s2") };
  for (const p of [p1, p2]) await db.$transaction(async (tx) => {
    const w = await consent.publishWording(tx, { firmId: FIRM_A, channel: "EMAIL", purpose: "MARKETING", locale: "en", text: `Sample: email news yes ${randomUUID().slice(0, 4)}`, by: "seed:bmf" });
    await consent.record(tx, { firmId: FIRM_A, subject: p, channel: "EMAIL", purpose: "MARKETING", wordingId: w.id, source: "WEB_FORM", locale: "en", recordedKind: "SELF_SERVICE", recordedBy: "system:web-form" });
  });
  await clock.advance({ seconds: 5 });
  const r = await db.$transaction((t) => m.send(t, { firmId: FIRM_A, person: p1, channel: "EMAIL", class: "MARKETING", address: X, content: { subject: "Spring seminar (Sample)", text: "Join us in April." }, idempotencyKey: randomUUID() })) as { outboxId: string };
  await m.dispatch(FIRM_A, [r.outboxId]); await jobs.runDue();
  await clock.advance({ seconds: 5 });
  const page = await unsub.confirm(tokens.mint(FIRM_A, r.outboxId));
  await clock.advance({ seconds: 5 });
  const allows = () => consent.allows(db, { firmId: FIRM_A, subject: p2, channel: "EMAIL", address: X, class: "MARKETING" });
  const before = await allows();
  sql(`begin; set local session_replication_role = replica; update msg_outbox set address = 'erased.${r.outboxId.slice(0, 8)}@example.invalid' where id = '${r.outboxId}'; commit;`);
  const afterErase = await allows();
  const refs = sql(`select coalesce(source_ref, '') from msg_consent_withdrawal where withdrawn_by = 'system:unsubscribe:${r.outboxId}'`);
  ok("QA-626 setup: the first person's unsubscribe (the real door) stops marketing to the second person at the address", typeof page === "string" && page.includes("You are unsubscribed") && !before.allowed && before.reason === "ADDRESS_UNSUBSCRIBED", { before });
  ok("QA-626 fail: after the message row loses its address, the address-wide stop still holds (ADDRESS_UNSUBSCRIBED)", !afterErase.allowed && afterErase.reason === "ADDRESS_UNSUBSCRIBED", afterErase);
  ok("QA-626 pass: the withdrawal keeps the address's mark, never the address itself (no '@' in source_ref)", /^msg_address:sha256:[0-9a-f]{64}$/.test(refs) && !refs.includes("@"), refs);
  const line = sql(`select coalesce(a.detail::text, '') from audit_event a join msg_consent_withdrawal w on a.entity_key = w.id::text where w.withdrawn_by = 'system:unsubscribe:${r.outboxId}' and a.action = 'consent.withdrawn'`);
  ok("QA-626 pass (review I3): the withdrawal's audit line names only the kind of mark (\"msg_address\"), never its hash or the address", line.includes('"sourceRef": "msg_address"') && !/sha256|[0-9a-f]{64}|@/.test(line), line.slice(0, 400));
}

await db.$disconnect();
const failed = summary();
console.log(`${failed ? "FAIL" : "PASS"}  bulk Minor lane F: ${failed} failed`);
process.exit(failed ? 1 : 0);
