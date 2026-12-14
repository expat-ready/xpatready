// AG9-REQUEST (R1.63; AG-9-6, AG-9-8, AG-9-9, AG-9-63; P-960 (2)): staff ask for one or all missing documents with a due
// date; each line asked writes `document.requested` (line, person, due date) for AG11-DOCCHASE's fixed chase; each request
// emails each person once, listing what is asked, through their own link's address. A pass and a fail each, on an
// isolated copy of the app (its own database and port, never :4400):
//   RQS (unit, Copilot on #6571): Request all missing reads each line's state again before asking: a line the list showed
//       as Not requested but that is Received by then (an upload in between) is not asked; one still Not requested is.
//   RQU (unit): no due date sent → the firm's default, 14 days after today (Sample); a date before today → 422.
//   RQ1 pass: requesting one line with a due date stores it on the line and writes exactly one `document.requested` with
//       that date, and one email to the person naming the line and the date.
//   RQ1 fail: a due date in the past → 422 in words; the line, its events and its audit lines are unchanged.
//   RQ2 pass: Request all missing on a person with three Needed lines sends one email listing the three, with the due
//       date; a line already received is not listed and not changed; three events, one per line.
//   RQ2 fail: Request all missing with a past due date → 422, no event, no email; pressed again with the same date, it
//       asks for nothing new (review I-1): no event, no email.
//   RQ3 pass: an "Other" line the officer names for the partner appears on the partner's list only (Requested, due date,
//       one event); the principal's list does not have it.
//   RQ3 fail: an Other line with no name in words → 400; the same name again for that person → 409; nothing added.
//   RQD pass (fresh review I-1): the checklist answers the firm's today and default due date in the firm's own zone (the
//       suite puts the firm in a zone whose date is not UTC's now, and every date below is that firm's day).
//   RQ4 fail: another firm's staff member → 404 (one line, request all, Other); a client → 403; nothing changes.
//   RQ5 pass (review I-2): Request all missing for the whole case (no person named) asks every person's missing lines,
//       the principal's too; the principal, who has no link, is not emailed, and the answer says so in words.
// Sample people and synthetic files only; US$0, no model call. Run from prototype/:
//   zsh studio/tools/isolated.sh rt_ag9q 4436 start PLATFORM_IDENTITY=local && tsx studio/tests/check_ag9_request.ts 4436 xr_studio_rt_ag9q
import "reflect-metadata";
import { HttpException } from "@nestjs/common";
import { textPdf } from "../acceptance/lib/fixtures.ts";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { seedSampleFirms } from "../api/src/platform/seed-sample-firms.ts";
import { CaseChecklists, dueOf, REQUEST_SUBJECT } from "../api/src/case-checklist.ts";
import { client, recorder } from "./runtime/api.ts";
import { localDate } from "../api/src/platform/calendar/working-days.ts";

const PORT = Number(process.argv[2] ?? 4436), DBNAME = process.argv[3] ?? "xr_studio_rt_ag9q";
if (PORT === 4400) { console.log("refused: never the demo on :4400"); process.exit(2); }
const BASE = `http://127.0.0.1:${PORT}`;
const { ok, summary } = recorder();
const { call, sql: rawSql } = client(PORT, DBNAME);
const sql = (q: string) => rawSql(q).split("\n")[0]?.trim() ?? "";
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: `postgresql://xr_studio@127.0.0.1:54329/${DBNAME}`, options: "-c TimeZone=UTC" }) });
const run = Date.now().toString(36);
const OFFICER = "user-O", REP = "user-R", CLIENT = "user-P", OTHER_FIRM = "user-S";
const yearsAgo = (y: number) => { const d = new Date(); d.setUTCFullYear(d.getUTCFullYear() - y); return d.toISOString().slice(0, 10); };
// Fresh review I-1 on #6571: the days are the case's firm's, in its own time zone (the server's dueFor), never UTC's. The
// setup puts that firm in a zone whose date is not UTC's at this moment, so a UTC day anywhere in the request path (the
// server, the checklist's due_today and due_default) fails here at any hour, not only between 00:00 and 05:00 UTC.
let ZONE = "UTC", firmId = "", zoneWas: unknown = undefined;
const day = (n: number) => { const d = new Date(`${localDate(ZONE, new Date())}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };   // utc-day: adds days to the firm's calendar date (no instant)
const pdf = (tag: string) => new Uint8Array(textPdf(["SYNTHETIC SPECIMEN - MADE-UP TEST DOCUMENT - NOT VALID", `AG9-REQUEST ${tag} ${run}`]));

// ---------------------------------------------------------------------------------------------- RQU (unit)
{
  const def = dueOf(undefined, "2026-12-12"), same = dueOf("2026-12-12", "2026-12-12");
  ok("AG9-REQUEST RQU pass: no due date sent → 14 days after today (the firm's default, Sample); today itself is taken", def === "2026-12-26" && same === "2026-12-12", { def, same });
  let status = 0; try { dueOf("2026-12-11", "2026-12-12"); } catch (e) { status = e instanceof HttpException ? e.getStatus() : -1; }
  ok("AG9-REQUEST RQU fail: a due date before today → 422", status === 422, { status });
}

// ---------------------------------------------------------------------------------------------- RQZ (unit)
// CI fast on #6571 (LR-138, utc-day-check): "today" for the due date is the firm's day in its own zone, from the clock
// port, not the UTC date. 03:00 UTC on 13 Dec is still 12 Dec in Vancouver: a due date of 12 Dec is today there, not past.
{
  const svc = Object.create(CaseChecklists.prototype) as Record<string, unknown>;
  svc.db = { $queryRaw: async () => [{ time_zone: "America/Vancouver", business_hours: null, closed_days: null }] };
  svc.clock = { now: () => new Date("2026-12-13T03:00:00Z") };
  const dueFor = (CaseChecklists.prototype as unknown as { dueFor(c: { firmKey: string }, raw?: string): Promise<string> }).dueFor;
  const kept = await dueFor.call(svc, { firmKey: "f" }, "2026-12-12").catch((e: unknown) => e);
  const def = await dueFor.call(svc, { firmKey: "f" }, undefined);
  ok("AG9-REQUEST RQZ pass: in the firm's zone (Vancouver, 19:00 on 12 Dec) a due date of 12 Dec is today, so it is kept", kept === "2026-12-12", { kept });
  ok("AG9-REQUEST RQZ pass: the default is 14 days after the firm's today (26 Dec), not after the UTC date (27 Dec)", def === "2026-12-26", { def });
  let status = 0; try { await dueFor.call(svc, { firmKey: "f" }, "2026-12-11"); } catch (e) { status = e instanceof HttpException ? e.getStatus() : -1; }
  ok("AG9-REQUEST RQZ fail: the day before the firm's today → 422", status === 422, { status });
}

// ---------------------------------------------------------------------------------------------- RQS (unit)
{
  const asked: string[][] = [];
  const line = (id: string) => ({ id: `0000000${id}-0000-4000-8000-000000000000`, label: `Sample ${id}`, state: "not_requested", kept: false });
  const svc = Object.create(CaseChecklists.prototype) as Record<string, unknown> & Pick<CaseChecklists, "requestAll">;
  svc.r = { reach: async () => ({ id: "c", stage: { id: "s" } }) };
  svc.stored = async () => ({ derived: true, people: [{ subject: "p", label: "Sample Person", role: "principal", lines: [line("1"), line("2")] }] });
  svc.db = { checklistLine: { findMany: async () => [{ id: line("1").id, state: "received", version: 3, dueOn: null }, { id: line("2").id, state: "not_requested", version: 1, dueOn: null }] } };
  svc.ask = async (_a: unknown, _c: unknown, items: { row: { id: string } }[]) => { asked.push(items.map((x) => x.row.id)); return []; };
  svc.dueFor = async (_c: unknown, raw: string | undefined) => dueOf(raw, new Date().toISOString().slice(0, 10));   // utc-day: a unit stub; RQZ below checks the firm's day
  const r = await svc.requestAll({} as never, "c", { due_on: "2099-01-01".replace("2099", String(new Date().getUTCFullYear() + 1)) });
  ok("AG9-REQUEST RQS pass (Copilot on #6571): the line still Not requested is asked", asked.length === 1 && asked[0].includes(line("2").id), { asked, r });
  ok("AG9-REQUEST RQS fail: the line Received since the list was read is not asked (never set back to Requested)", asked.length === 1 && !asked[0].includes(line("1").id), { asked });
}

try {
  // ------------------------------------------------------------------------------------------- setup (Sample)
  await seedSampleFirms(db);
  const vv = () => sql(`select c.id from combination c where c.combination_key = 'vv.single' and exists (select 1 from config_release r where r.combination_id = c.id and r.status = 'RELEASED')`);
  if (!vv()) await call("POST", "/demo/load", { sample: "configured" }, "user-A");
  const opened = await call("POST", "/runtime/cases", { combinationId: vv(), reference: `AG9Q-${run}`, clientActor: CLIENT, principal: { displayName: `Sample Client AG9Q ${run}` }, representative: REP, caseOfficers: [OFFICER] }, OFFICER);
  const caseId = opened.body?.id as string, P = opened.body?.people?.find((x: { role: string }) => x.role === "principal")?.subject_id as string;
  firmId = sql(`select f.id from platform_firm f join runtime_case c on c.firm_key = f.key where c.id = '${caseId}'`);
  const utcDay = new Date().toISOString().slice(0, 10);   // utc-day: only to pick a zone whose date differs from UTC's now
  ZONE = ["Pacific/Kiritimati", "Pacific/Pago_Pago"].find((z) => localDate(z, new Date()) !== utcDay)!;   // UTC+14 from 10:00 UTC, UTC-11 before 11:00 UTC
  zoneWas = (await db.$queryRaw<{ value: unknown }[]>`SELECT value FROM platform_firm_setting WHERE firm_id = ${firmId}::uuid AND key = 'platform.time_zone'`)[0]?.value ?? null;
  await db.$executeRaw`INSERT INTO platform_firm_setting (firm_id, key, value, changed_by) VALUES (${firmId}::uuid, 'platform.time_zone', ${JSON.stringify(ZONE)}::jsonb, 'check_ag9_request') ON CONFLICT (firm_id, key) DO UPDATE SET value = EXCLUDED.value`;
  const S = (await call("POST", `/runtime/cases/${caseId}/people`, { role: "spouse_or_partner", displayName: "Sample Partner" }, OFFICER)).body?.subject_id as string;
  for (const [s, d] of [[P, yearsAgo(40)], [S, yearsAgo(38)]]) await call("PUT", `/runtime/cases/${caseId}/answers/${s}/person.date_of_birth`, { value: d, expectedId: null }, OFFICER);
  type Line = { id: string; label: string; state: string; version: number; due_on: string | null; other: boolean; kept: boolean; set?: unknown; never_waivable?: boolean };
  const linesOf = async (subject: string) => ((await call("GET", `/runtime/cases/${caseId}/checklist`, undefined, OFFICER)).body?.people ?? []).find((p: { subject: string }) => p.subject === subject)?.lines as Line[] ?? [];
  const lineOf = async (id: string) => (await linesOf(S)).find((l) => l.id === id)!;
  const missing = async () => (await linesOf(S)).filter((l) => !l.kept && ["not_requested", "requested", "rejected"].includes(l.state));
  const events = (line: string, due?: string) => Number(sql(`select count(*) from module_event where type = 'document.requested' and subject_id = '${line}'${due ? ` and payload->>'dueOn' = '${due}'` : ""}`));
  const caseEvents = () => Number(sql(`select count(*) from module_event where type = 'document.requested' and payload->>'caseId' = '${caseId}'`));
  const audits = (id: string) => Number(sql(`select count(*) from audit_event where entity_key = '${id}'`));

  // The partner's own link (sent by the client), so their request emails have an address.
  const A = `partner.ag9q.${run}@example.com`;
  const sent = await call("POST", `/runtime/cases/${caseId}/people/${S}/link`, { address: A }, CLIENT);
  type Mail = { subject: string; body: string };
  const inbox = async () => ((await (await fetch(`${BASE}/api/demo/platform-inbox?address=${encodeURIComponent(A)}`)).json().catch(() => ({}))) as { messages?: Mail[] }).messages ?? [];
  // Flaky-reason (LR-151): the email is dispatched after the request's transaction commits (MessagePort), so it reaches
  // the demo inbox a moment after the answer: read until the wanted count is there, or the 10 s deadline passes.
  const requests = async (want: number) => { const until = Date.now() + 10_000; for (;;) { const m = (await inbox()).filter((x) => x.subject === REQUEST_SUBJECT); if (m.length >= want || Date.now() >= until) return m; await new Promise((w) => setTimeout(w, 200)); } };   // Flaky-reason: see above (the email lands after commit)
  // The outbox row is written in the request's own transaction, so it is there when the answer comes (no wait).
  const outbox = () => Number(sql(`select count(*) from msg_outbox where address = '${A}'`));
  const open = (await linesOf(S)).filter((l) => !l.set && !l.never_waivable && l.state === "not_requested");
  ok("AG9-REQUEST setup: a Sample case, the partner's own link sent, and at least three open lines for the partner", !!caseId && [200, 201].includes(sent.status) && open.length >= 3, { caseId, link: sent.status, n: open.length });
  // RQD (fresh review I-1 on #6571): the checklist hands the Request dialog the firm's today and default date, in the
  // firm's zone (here one whose date is not UTC's now), the days the server checks a request against.
  const view = (await call("GET", `/runtime/cases/${caseId}/checklist`, undefined, OFFICER)).body ?? {};
  ok("AG9-REQUEST RQD pass: the checklist answers the firm's today and its default due date (14 days on) in the firm's own time zone, not UTC's",
    view.due_today === day(0) && view.due_default === day(14) && day(0) !== new Date().toISOString().slice(0, 10), { zone: ZONE, due_today: view.due_today, due_default: view.due_default, firm_today: day(0) });   // utc-day: the zone was picked so its date is not UTC's
  const [L1, ...rest] = open;

  // -------------------------------------------------------------------------------------------------- RQ1
  const due1 = day(10), a0 = audits(L1.id);
  const past = await call("POST", `/runtime/checklist-lines/${L1.id}/request`, { version: L1.version, due_on: day(-1) }, OFFICER);
  const unchanged = await lineOf(L1.id);
  ok("AG9-REQUEST RQ1 fail: a due date in the past → 422 in words; the line, its events and its audit lines are unchanged",
    past.status === 422 && /has passed/.test(JSON.stringify(past.body)) && unchanged.state === "not_requested" && unchanged.due_on === null && unchanged.version === L1.version && events(L1.id) === 0 && audits(L1.id) === a0, { status: past.status, body: past.body, state: unchanged.state });
  const r1 = await call("POST", `/runtime/checklist-lines/${L1.id}/request`, { version: L1.version, due_on: due1 }, OFFICER);
  const asked = await lineOf(L1.id), mail1 = await requests(1);
  ok("AG9-REQUEST RQ1 pass: requesting one line with a due date stores it (Requested, due date) and writes exactly one document.requested with that date and one audit line",
    r1.status === 200 && asked.state === "requested" && asked.due_on === due1 && events(L1.id) === 1 && events(L1.id, due1) === 1 && audits(L1.id) === a0 + 1 && sql(`select payload->>'subjectId' from module_event where type = 'document.requested' and subject_id = '${L1.id}'`) === S,
    { status: r1.status, state: asked.state, due: asked.due_on, events: events(L1.id), body: r1.body?.request_email });
  ok("AG9-REQUEST RQ1 pass: one email to the partner's link address names the line and the due date",
    mail1.length === 1 && mail1[0].body.includes(`- ${L1.label}`) && /by \d{1,2} \w+ \d{4}/.test(mail1[0].body) && /Emailed to/.test(String(r1.body?.request_email)), { mails: mail1.map((m) => m.body), words: r1.body?.request_email });

  // The partner's file arrives on L1 (the officer uploads it): Received, so Request all missing must leave it out.
  const fd = new FormData(); fd.append("file", new Blob([pdf("L1")]), "passport.pdf");
  const up = await fetch(`${BASE}/api/runtime/checklist-lines/${L1.id}/documents`, { method: "POST", headers: { "x-actor": OFFICER }, body: fd });
  // Three Needed lines: the release gives the partner three here, one now Received, so an Other line (requested, so still
  // missing) makes the third; any more are marked Not applicable (with a reason) first.
  if ((await missing()).length < 3) await call("POST", `/runtime/cases/${caseId}/checklist/other`, { subject_id: S, name: "Sample bank letter", due_on: day(30) }, OFFICER);
  await requests(2);
  for (const l of (await missing()).slice(3)) await call("POST", `/runtime/checklist-lines/${l.id}/not-applicable`, { reason: "Sample: not needed for this test", version: l.version }, OFFICER);
  const three = await missing(), received = await lineOf(L1.id);
  ok("AG9-REQUEST setup: the partner has one line Received and exactly three Needed", up.status === 201 && received.state === "received" && three.length === 3, { up: up.status, state: received.state, n: three.length, rest: rest.length });

  // -------------------------------------------------------------------------------------------------- RQ2
  const before2 = caseEvents();
  const pastAll = await call("POST", `/runtime/cases/${caseId}/checklist/request-missing`, { subject_id: S, due_on: day(-3) }, OFFICER);
  const mailsBefore = (await requests(1)).length;
  ok("AG9-REQUEST RQ2 fail: Request all missing with a past due date → 422; no event, no email", pastAll.status === 422 && caseEvents() === before2 && mailsBefore === (await inbox()).filter((x) => x.subject === REQUEST_SUBJECT).length, { status: pastAll.status, events: caseEvents() - before2 });
  const due2 = day(20);
  const all = await call("POST", `/runtime/cases/${caseId}/checklist/request-missing`, { subject_id: S, due_on: due2 }, OFFICER);
  const mail2 = await requests(mailsBefore + 1), last = mail2[0]?.body ?? "", after = await linesOf(S);
  ok("AG9-REQUEST RQ2 pass: Request all missing on the partner: three lines Requested with the due date, three events with it, one email listing the three",
    all.status === 200 && all.body?.requested === 3 && three.every((l) => { const n = after.find((x) => x.id === l.id); return n?.state === "requested" && n.due_on === due2 && events(l.id, due2) === 1; })
      && caseEvents() === before2 + 3 && mail2.length === mailsBefore + 1 && three.every((l) => last.includes(`- ${l.label}`)) && /these 3 documents/.test(last) && all.body?.emails?.length === 1 && all.body.emails[0].emailed === true,
    { status: all.status, body: all.body, events: caseEvents() - before2, mails: mail2.length, last });
  const e2 = caseEvents(), ob2 = outbox(), again = await call("POST", `/runtime/cases/${caseId}/checklist/request-missing`, { subject_id: S, due_on: due2 }, OFFICER);
  ok("AG9-REQUEST RQ2 fail (review I-1): Request all missing pressed again with the same date asks for nothing new: no event, no email",
    again.status === 200 && again.body?.requested === 0 && /nothing new/.test(String(again.body?.words)) && caseEvents() === e2 && outbox() === ob2 && ob2 > 0, { status: again.status, body: again.body, events: caseEvents() - e2, outbox: outbox() - ob2 });
  ok("AG9-REQUEST RQ2 pass: the line already received is not listed and not changed", !last.includes(`- ${L1.label}`) && (await lineOf(L1.id)).state === "received" && events(L1.id) === 1, { last, l1: L1.label });

  // -------------------------------------------------------------------------------------------------- RQ3
  const blank = await call("POST", `/runtime/cases/${caseId}/checklist/other`, { subject_id: S, name: "   " }, OFFICER);
  const otherName = `Sample letter from the employer ${run}`;
  const lineCount = (await linesOf(S)).length;
  ok("AG9-REQUEST RQ3 fail: an Other line with no name in words → 400; nothing added", blank.status === 400 && (await linesOf(S)).length === lineCount, { status: blank.status, body: blank.body });
  const added = await call("POST", `/runtime/cases/${caseId}/checklist/other`, { subject_id: S, name: otherName }, OFFICER);
  const mine = (await linesOf(S)).find((l) => l.label === otherName), principals = await linesOf(P);
  ok("AG9-REQUEST RQ3 pass: an Other line the officer names appears on the partner's list (Requested, the default due date 14 days on, one event, one email)",
    added.status === 201 && !!mine && mine.other === true && mine.state === "requested" && mine.due_on === day(14) && events(mine.id, day(14)) === 1 && (await requests(mailsBefore + 2)).length === mailsBefore + 2, { status: added.status, mine, body: added.body });
  const dup = await call("POST", `/runtime/cases/${caseId}/checklist/other`, { subject_id: S, name: `  ${otherName.toUpperCase().replace(/ /g, "   ")} ` }, OFFICER);
  ok("AG9-REQUEST RQ3 fail (break MAJ-1): the same Other name again for the same person (letter case and spaces aside) → 409 in words; nothing added, no event",
    dup.status === 409 && /already asked/.test(JSON.stringify(dup.body)) && (await linesOf(S)).filter((l) => l.other && l.label.toLowerCase() === otherName.toLowerCase()).length === 1 && events(mine!.id) === 1, { status: dup.status, body: dup.body });
  ok("AG9-REQUEST RQ3 pass: the principal's list does not have it", principals.length > 0 && !principals.some((l) => l.label === otherName || l.id === mine?.id), { principal: principals.map((l) => l.label) });

  // -------------------------------------------------------------------------------------------------- RQ4
  // NIGHTLY-RED-1211 (j_10 W5): Add an Other line finds the case and who may act before it reads the body, as the case
  // side does: a malformed id is 404, another firm's staff 404 and a client 403, each with an empty body; nothing added.
  const nOther = (await linesOf(S)).length, eOther = caseEvents();
  const badId = await call("POST", `/runtime/cases/not-a-uuid/checklist/other`, {}, OFFICER);
  const badFirm = await call("POST", `/runtime/cases/${caseId}/checklist/other`, {}, OTHER_FIRM), badClient = await call("POST", `/runtime/cases/${caseId}/checklist/other`, {}, CLIENT);
  ok("AG9-REQUEST RQ4 fail (NIGHTLY-RED-1211): an Other line with an empty body is refused for who asks before the body: malformed case id 404, another firm 404, a client 403; nothing added, no event",
    badId.status === 404 && badFirm.status === 404 && badClient.status === 403 && (await linesOf(S)).length === nOther && caseEvents() === eOther, { badId: badId.status, badFirm: badFirm.status, badClient: badClient.status });
  const some = (await missing()).find((l) => !l.other)!, e4 = caseEvents(), v4 = some.version;
  const o1 = await call("POST", `/runtime/checklist-lines/${some.id}/request`, { due_on: day(5) }, OTHER_FIRM);
  const o2 = await call("POST", `/runtime/cases/${caseId}/checklist/request-missing`, { due_on: day(5) }, OTHER_FIRM);
  const o3 = await call("POST", `/runtime/cases/${caseId}/checklist/other`, { subject_id: S, name: "Sample other firm" }, OTHER_FIRM);
  const c1 = await call("POST", `/runtime/cases/${caseId}/checklist/request-missing`, { due_on: day(5) }, CLIENT);
  ok("AG9-REQUEST RQ4 fail: another firm's staff member → 404 (one line, request all, Other); a client → 403; nothing changes, no event",
    o1.status === 404 && o2.status === 404 && o3.status === 404 && c1.status === 403 && caseEvents() === e4 && (await lineOf(some.id)).version === v4 && !(await linesOf(S)).some((l) => l.label === "Sample other firm"),
    { o1: o1.status, o2: o2.status, o3: o3.status, c1: c1.status });

  // -------------------------------------------------------------------------------------------------- RQ5
  const pMissing = (await linesOf(P)).filter((l) => !l.kept && ["not_requested", "requested", "rejected"].includes(l.state));
  const due5 = day(25), e5 = caseEvents();
  const whole = await call("POST", `/runtime/cases/${caseId}/checklist/request-missing`, { due_on: due5 }, OFFICER);
  const pNow = await linesOf(P), sNow = (await missing());
  ok("AG9-REQUEST RQ5 pass (review I-2): Request all missing for the whole case asks every person's missing lines by the date (the principal's too); the principal, with no link, is not emailed and the answer says so",
    whole.status === 200 && pMissing.length > 0 && pMissing.every((l) => pNow.find((x) => x.id === l.id)?.due_on === due5) && sNow.every((l) => l.due_on === due5)
      && caseEvents() === e5 + pMissing.length + sNow.length && whole.body?.emails?.length === 2 && whole.body.emails.some((x: { emailed: boolean; words: string }) => !x.emailed && /Not emailed to Sample Client AG9Q/.test(x.words)),
    { status: whole.status, body: whole.body, p: pNow.map((l) => [l.label, l.state, l.due_on]), events: caseEvents() - e5 });
} finally {
  // The firm's time zone as it was before the suite (none: the default).
  if (firmId && zoneWas !== undefined) await (zoneWas === null ? db.$executeRaw`DELETE FROM platform_firm_setting WHERE firm_id = ${firmId}::uuid AND key = 'platform.time_zone'`
    : db.$executeRaw`UPDATE platform_firm_setting SET value = ${JSON.stringify(zoneWas)}::jsonb WHERE firm_id = ${firmId}::uuid AND key = 'platform.time_zone'`).catch(() => undefined);
  await db.$disconnect();
}
process.exit(summary() ? 1 : 0);
