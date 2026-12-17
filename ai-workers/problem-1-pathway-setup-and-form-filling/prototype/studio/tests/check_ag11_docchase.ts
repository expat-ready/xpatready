// AG11-DOCCHASE (R1.63; AG-11-15, AG-11-22, AG-11-76, AG-11-96; P-960 (2)): the client's fixed "Document received"
// acknowledgement with the officer's review task, and the fixed "Missing documents" chase from AG9-REQUEST's
// `document.requested` (api/src/documents/chase.ts). A pass and a fail each, on a fixed clock (FakeClock and
// fakeJobs, P-607) and a scratch database it drops at the end (every migration, PF-3's Sample firms; cases, people and
// lines written as SQL fixtures, replica role, as check_csdl1_deadlines.ts does). Uploads go through the real
// CaseChecklists.storeOnLine (the code both upload doors and the checklist upload run). Messages are recorded by a stub
// MessagePort (what would be sent), notices by fakeNotifications. Sample people and synthetic data; no immigration value;
// US$0, no model call.
//   C1  a request on day 0 for 3 documents → a chase on day 5 listing 3 (and none before day 5)
//   C2  one uploaded on day 8 → the day-12 chase lists 2 (the received one is not listed)
//   C3  all received → no further chase (and no job queued after it)
//   C4  4 chases then none
//   C5  a firm cadence of 3 days and 2 reminders applies to a request made after the change only (a request made before
//       it, even one the sweep reads after it, keeps 5/7/4); the cadence's limits refuse 0 days and 11 reminders in words
//   A1  a client upload against a request sends one acknowledgement and makes one review task for the officer; read
//       again (the sweep after a restart), nothing more; an upload by staff writes no event, sends none, makes no task;
//       nor a client's file on a line Requested without a request (break I2), nor a receipt on a closed case (n5)
//   O1  the rows switched Off send nothing (no acknowledgement, no chase); the review task is still made; switched On
//       again, the request's later reminders still come (break n6)
//   R1  (review I1, N2; break I3) a chase the gate refuses tells no one; a retried job sends and tells once; a request
//       the sweep failed to read is read again; a failing event does not hold back the next one
//   F1  another firm's case → nothing (a chase job or a receipt carrying the other firm's id)
//   K1  (QA696-CLASS-PER-TEMPLATE; QA-696 (1), P-1025) a message's class is its template's, never the caller's: a
//       template registered MARKETING is sent as MARKETING (the chase code asks for nothing), so the real consent gate
//       (ConsentStore) refuses a person with no consent; the SERVICE template still sends; a firm's copy marked SERVICE
//       never lightens a MARKETING template (templateClassOf, the automation engine's rule too)
//   tsx studio/tests/check_ag11_docchase.ts
import "reflect-metadata";
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { createHash, randomUUID } from "node:crypto";
import { recorder } from "./runtime/api.ts";
import { FakeClock } from "../ports/clock.ts";

const { ok, summary } = recorder();
const PGBIN = ["/opt/homebrew/opt/postgresql@18/bin", "/usr/lib/postgresql/18/bin"].find((d) => existsSync(join(d, "psql"))) ?? "/opt/homebrew/opt/postgresql@18/bin";
const PGA = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"], SDB = `xr_studio_ag11dc_${process.pid}`, URL = `postgresql://xr_studio@127.0.0.1:54329/${SDB}`;
const sql = (q: string) => execFileSync(join(PGBIN, "psql"), [URL, "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8" }).trim();
const MIG = join(import.meta.dirname, "..", "prisma", "migrations");
execFileSync(join(PGBIN, "dropdb"), [...PGA, "--if-exists", SDB]); execFileSync(join(PGBIN, "createdb"), [...PGA, SDB]);
for (const d of readdirSync(MIG).filter((x) => /^\d{14}_/.test(x)).sort()) execFileSync(join(PGBIN, "psql"), [URL, "-v", "ON_ERROR_STOP=1", "-q", "-f", join(MIG, d, "migration.sql")], { stdio: "ignore" });
const { PrismaPg } = await import("@prisma/adapter-pg"), { PrismaClient } = await import("@prisma/client");
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: URL, options: "-c TimeZone=UTC" }) });
const { seedSampleFirms } = await import("../api/src/platform/seed-sample-firms.ts");
const { writeSetting, SettingRefused } = await import("../api/src/platform/settings.ts");
const { platformAuditWorkspaceId } = await import("../api/src/platform/identity/audit.ts");
const { AutomationRegistry } = await import("../api/src/platform/automation/registry.ts");
const { auditEvent } = await import("../api/src/platform/audit/audit-event.ts");
const { withFirm } = await import("../api/src/platform/firm-scope.ts");
const { CaseChecklists, clientUpload } = await import("../api/src/case-checklist.ts");
const { DocumentChase, CHASE_JOB, CHASE_CADENCE, RECIPE, chaseKey } = await import("../api/src/documents/chase.ts");
const { DocumentRequestedPayload, EVENT } = await import("../ports/events.ts");
const { fakeJobs } = await import("../ports/jobs.ts");
const { fakeNotifications, NOTIFICATION_KIND } = await import("../ports/notifications.ts");
const { ConsentStore } = await import("../api/src/platform/messages/consent/consent-store.ts");
const { templateClassOf } = await import("../api/src/platform/automation/registry.ts");
const { LIBRARY } = await import("../api/src/documents/chase.ts");

const DAY = 86_400_000;
try {
  await seedSampleFirms(db);
  const firm = async (key: string) => (await db.platformFirm.findUniqueOrThrow({ where: { key } })).id;
  const FA = await firm("sample-firm"), FB = await firm("sample-solo");
  const staff = async (actorId: string) => (await db.platformStaff.findUniqueOrThrow({ where: { actorId } })).id;
  const [REP, OFF, SOLO] = [await staff("user-R"), await staff("user-O"), await staff("user-S")];
  const W = randomUUID();
  const TYPES = [["passport", "Passport"], ["photo", "Photograph"], ["bank", "Bank statement"], ["police", "Police certificate"]];
  sql(`set session_replication_role = replica; insert into workspace (id, key, label) values ('${W}', 'ag11dc-${process.pid}', 'AG11-DOCCHASE check');
    insert into document_type (id, workspace_id, document_type_key, name, category, version, status, origin, updated_by) values ${TYPES.map(([k, n]) => `(gen_random_uuid(), '${W}', '${k}', '${n} (test)', 'identity', 1, 'PUBLISHED', 'HUMAN', 'seed:ag11dc')`).join(", ")},
      (gen_random_uuid(), '${W}', 'passport', 'Passport draft name (test)', 'identity', 2, 'DRAFT', 'HUMAN', 'seed:ag11dc')`);

  // A fixed clock started two hours before the real one: a setting change's audit line, and a file stored by
  // storeOnLine, carry the real time (the database's, the upload's), so C5 and A1 put the fixed clock on either side of it.
  const clock = new FakeClock(new Date(Math.floor(Date.now() / 3_600_000) * 3_600_000 - 2 * 3_600_000)), jobs = fakeJobs(clock), inner = fakeNotifications({ now: () => clock.now() });
  // Every notify call is counted (the fake keeps one record per person, item and kind).
  const calls: { staffId: string; kind: string; id: string }[] = [];
  const notifications = { ...inner, async notify(tx: unknown, r: { staffId: string }, k: string, i: { kind: string; id: string }) { calls.push({ staffId: r.staffId, kind: k, id: i.id }); return inner.notify(tx, r as never, k as never, i as never); } };
  const sends: { key: string; to: string; subject: string; text: string; firmId: string; person: string; at: string }[] = [];
  /** People whose sends the stub's gate refuses (SUPPRESSED), as the consent gate or AG18-QUIET's check would. */
  const refused = new Set<string>();
  const messages = {
    async send(_tx: unknown, m: { firmId: string; person: { id: string }; address: string; content: { subject: string; text: string }; idempotencyKey: string }) {
      if (refused.has(m.person.id)) return { outboxId: randomUUID(), state: "SUPPRESSED", reason: "WITHDRAWN", repeated: false };
      const had = sends.find((s) => s.key === m.idempotencyKey && s.firmId === m.firmId);
      if (had) return { outboxId: had.key, state: "QUEUED", reason: null, repeated: true };
      sends.push({ key: m.idempotencyKey, to: m.address, subject: m.content.subject, text: m.content.text, firmId: m.firmId, person: m.person.id, at: clock.now().toISOString() });
      return { outboxId: randomUUID(), state: "QUEUED", reason: null, repeated: false };
    },
    async dispatch() { return; },
  };
  const registry = new AutomationRegistry();
  // Names as the client's checklist shows them: the case's pinned release (CaseChecklists.typeName in the app; here the
  // published names, never the library's later draft "Passport draft name (test)", break I1).
  const PINNED = new Map(TYPES.map(([k, nm]) => [k, `${nm} (test)`]));
  const chase = new DocumentChase({ db, jobs, messages: messages as never, audit: auditEvent, clock, registry, notifications: notifications as never, typeName: async (_s, t) => PINNED.get(t) ?? t });
  await chase.register({ sweep: false });
  ok("AG11-DOCCHASE setup: the two fixed messages are on the automatic-message registry (Document received, Missing documents), on by default",
    registry.get(RECIPE.RECEIVED)?.label === "Document received" && registry.get(RECIPE.MISSING)?.label === "Missing documents" && registry.get(RECIPE.MISSING)!.defaultOn && registry.get(RECIPE.RECEIVED)!.defaultOn);

  let n = 0;
  /** A case of `firmId` with one person who has a working link; `lines` checklist lines Needed for them (not requested). */
  const newCase = (o: { firmId?: string; firmKey?: string; lines?: string[] } = {}) => {
    const fid = o.firmId ?? FA, fk = o.firmKey ?? "sample-firm", id = randomUUID(), stage = randomUUID(), subject = randomUUID(), party = randomUUID(), lines = (o.lines ?? ["passport", "photo", "bank"]).map((t) => ({ id: randomUUID(), type: t }));
    sql(`set session_replication_role = replica;
      insert into runtime_case (id, workspace_id, combination_id, client_actor_id, created_by, case_number, firm_key, firm_id) values ('${id}', '${W}', gen_random_uuid(), 'user-P', 'user-O', 'C-2027-${String(++n).padStart(5, "0")}', '${fk}', '${fid}');
      insert into case_stage (id, workspace_id, case_id, firm_key, firm_id, ord, stage_key, staff_name, client_name, combination_id, state, key_details, spec, route_key, application_subject_id, started_from)
        values ('${stage}', '${W}', '${id}', '${fk}', '${fid}', 1, 'work', 'Work permit (test)', 'Work permit (test)', gen_random_uuid(), 'CURRENT', '{}', '{}', null, '${subject}', 'BEGIN');
      insert into party (id, workspace_id, firm_id) values ('${party}', '${W}', '${fid}');
      insert into answer_subject (id, workspace_id, party_id, firm_id, subject_kind, label) values ('${subject}', '${W}', '${party}', '${fid}', 'PRINCIPAL', 'Client A (test)');
      insert into person_link (id, workspace_id, firm_id, case_id, subject_id, address, address_masked, address_given_by, token_hash, sent_by, expires_at, accepted_at)
        values (gen_random_uuid(), '${W}', '${fid}', '${id}', '${subject}', 'client-${n}@example.test', 'c***@example.test', 'user-O', '${createHash("sha256").update(randomUUID()).digest("hex")}', 'user-O', now() + interval '400 days', now());
      ${lines.map((l) => `insert into checklist_line (id, workspace_id, case_id, firm_id, subject_id, document_type, lineage, state, stage_id) values ('${l.id}', '${W}', '${id}', '${fid}', '${subject}', '${l.type}', 'test', 'not_requested', '${stage}');`).join("\n")}
      insert into case_team_member (id, workspace_id, case_id, user_id, role, assigned_by) values (gen_random_uuid(), '${W}', '${id}', '${fid === FA ? "user-O" : "user-S"}', 'OFFICER', 'seed:ag11dc');
      update case_client set file_owner = '${fid === FA ? REP : SOLO}' where id = (select client_id from runtime_case where id = '${id}');`);
    return { id, subject, lines, firmId: fid };
  };
  type C = ReturnType<typeof newCase>;
  /** AG9-REQUEST's request, as its transaction writes it: each line Requested with its due date and one event per line. */
  const request = async (c: C, lineIds = c.lines.map((l) => l.id), due = new Date(clock.now().getTime() + 14 * DAY).toISOString().slice(0, 10)) => {
    const at = clock.now();
    for (const id of lineIds) {
      sql(`update checklist_line set state = 'requested', due_on = '${due}', version = version + 1 where id = '${id}'`);
      await db.moduleEvent.create({ data: { firmId: c.firmId, type: EVENT.DOCUMENT_REQUESTED, subjectId: id, payload: DocumentRequestedPayload.parse({ caseId: c.id, lineId: id, subjectId: c.subject, dueOn: due, requestedAt: at.toISOString() }) } });
    }
    return at;
  };
  const received = (lineId: string) => sql(`update checklist_line set state = 'received', version = version + 1 where id = '${lineId}'`);
  const chasesOf = (c: C) => sends.filter((s) => s.person === c.subject && s.key.startsWith("docchase:"));
  const listed = (s: { text: string } | undefined) => (s?.text ?? "").split("\n").filter((l) => l.startsWith("- ")).map((l) => l.slice(2).replace(/ \(due .*\)$/, ""));
  const dayOf = (s: { at: string }, from: Date) => Math.round((Date.parse(s.at) - from.getTime()) / DAY);
  /** Moves the clock forward hour by hour (the fake runs a due job when the clock reaches it, as a worker would). */
  const walk = async (days: number) => { const to = clock.now().getTime() + days * DAY; while (clock.now().getTime() < to) await clock.set(new Date(Math.min(clock.now().getTime() + 3_600_000, to))); };
  const waiting = (c: C) => jobs.jobs.filter((j) => j.name === CHASE_JOB && j.payload.subjectId === c.subject && j.status === "waiting");

  // ---------------------------------------------------------------- C1-C3 a request for 3, one arrives, then all
  const a = newCase(), t0 = await request(a);
  await chase.sweep();
  await walk(4.9);
  ok("AG11-DOCCHASE C1 fail: nothing is sent before day 5", chasesOf(a).length === 0, chasesOf(a).length);
  await walk(0.2);
  ok("AG11-DOCCHASE C1 pass: a request on day 0 for 3 documents → one chase on day 5 listing the 3 by name, to the person's link address, with each due date",
    chasesOf(a).length === 1 && dayOf(chasesOf(a)[0], t0) === 5 && listed(chasesOf(a)[0]).join("|") === "Bank statement (test)|Passport (test)|Photograph (test)" && chasesOf(a)[0].text.includes("(due ") && chasesOf(a)[0].to === "client-1@example.test", chasesOf(a));
  ok("AG11-DOCCHASE C1 pass (AG-11-15): the file owner is told the chase went (documents-chased, on the case)", inner.sent().some((r) => r.staffId === REP && r.kind === NOTIFICATION_KIND.DOCUMENTS_CHASED && r.item.id === a.id));
  await walk(3);   // day 8
  received(a.lines[1].id);
  await walk(4);   // day 12
  ok("AG11-DOCCHASE C2 pass: one uploaded on day 8 → the day-12 chase lists 2", chasesOf(a).length === 2 && dayOf(chasesOf(a)[1], t0) === 12 && listed(chasesOf(a)[1]).join("|") === "Bank statement (test)|Passport (test)", chasesOf(a).map((s) => listed(s)));
  ok("AG11-DOCCHASE C2 fail: the received document is not listed again", !listed(chasesOf(a)[1]).includes("Photograph (test)"));
  ok("AG11-DOCCHASE C2 fail (break I1): no chase names a document by the library's later draft name", !sends.some((x) => x.text.includes("draft name")));
  received(a.lines[0].id); received(a.lines[2].id);
  await walk(30);
  ok("AG11-DOCCHASE C3 pass: all received → no further chase (2 sent, none on day 19 or later), and nothing left queued", chasesOf(a).length === 2 && waiting(a).length === 0, { sent: chasesOf(a).length, waiting: waiting(a).length });

  // ---------------------------------------------------------------- C4 four chases then none
  const b = newCase(), tb = await request(b);
  await chase.sweep(); await chase.sweep();   // read twice (a restart): still one chain
  await walk(40);
  ok("AG11-DOCCHASE C4 pass: nothing arrives → 4 chases, on days 5, 12, 19 and 26 (Sample 5, then every 7, at most 4)", chasesOf(b).map((s) => dayOf(s, tb)).join() === "5,12,19,26", chasesOf(b).map((s) => dayOf(s, tb)));
  ok("AG11-DOCCHASE C4 fail: no fifth chase (day 33 passed), no job left, and the outbox read twice queued no second chain", chasesOf(b).length === 4 && waiting(b).length === 0 && jobs.jobs.filter((j) => j.key === chaseKey(b.subject, tb, 1)).length === 1);

  // ---------------------------------------------------------------- C5 the firm's cadence: later requests only
  const by = "seed:ag11dc", ws = await platformAuditWorkspaceId(db as never);
  // The change's audit line has the database's (real) time: both requests are made an hour before it on the fixed clock.
  ok("AG11-DOCCHASE setup: no chase is left waiting before the clock goes back to an hour before the real time", jobs.jobs.filter((j) => j.name === CHASE_JOB && j.status === "waiting").length === 0);
  await clock.set(new Date(Date.now() - 3_600_000));
  const before = newCase(), unread = newCase(), tBefore = await request(before);
  await chase.sweep();                  // `before` is read before the change
  await clock.advance({ minutes: 1 });
  const tUnread = await request(unread);   // `unread` is made before the change but read after it
  let refused0 = "", refused11 = "";
  try { await writeSetting(db as never, { firmId: FA, key: CHASE_CADENCE.key, value: { firstDays: 0, everyDays: 7, reminders: 4 }, by, workspaceId: ws }); } catch (e) { refused0 = e instanceof SettingRefused ? (e.issues ?? []).join("; ") : String(e); }
  try { await writeSetting(db as never, { firmId: FA, key: CHASE_CADENCE.key, value: { firstDays: 3, everyDays: 3, reminders: 11 }, by, workspaceId: ws }); } catch (e) { refused11 = e instanceof SettingRefused ? (e.issues ?? []).join("; ") : String(e); }
  ok("AG11-DOCCHASE C5 fail: the limits refuse 0 days and 11 reminders, in words (1-30 days, 1-10 reminders)", refused0.includes("at least 1 day") && refused11.includes("at most 10"), { refused0, refused11 });
  await writeSetting(db as never, { firmId: FA, key: CHASE_CADENCE.key, value: { firstDays: 3, everyDays: 3, reminders: 2 }, by, workspaceId: ws });
  // The change's audit line has the database's time: the next request is made after it on the fixed clock too.
  await clock.set(new Date(Math.max(clock.now().getTime(), Date.now()) + 3_600_000));
  const after = newCase(), tAfter = await request(after);
  await chase.sweep();
  await walk(30);
  ok("AG11-DOCCHASE C5 pass: a request made after the change (3 days, 2 reminders) is chased on days 3 and 6, then not again", chasesOf(after).map((s) => dayOf(s, tAfter)).join() === "3,6", chasesOf(after).map((s) => dayOf(s, tAfter)));
  ok("AG11-DOCCHASE C5 fail: requests made before the change keep 5, 7, 4 (read before it: days 5, 12, 19, 26; read after it too)",
    chasesOf(before).map((s) => dayOf(s, tBefore)).join() === "5,12,19,26" && chasesOf(unread).map((s) => dayOf(s, tUnread)).join() === "5,12,19,26", { before: chasesOf(before).map((s) => dayOf(s, tBefore)), unread: chasesOf(unread).map((s) => dayOf(s, tUnread)) });
  await writeSetting(db as never, { firmId: FA, key: CHASE_CADENCE.key, value: { firstDays: 5, everyDays: 7, reminders: 4 }, by, workspaceId: ws });
  // storeOnLine stamps a receipt with the real time: the fixed clock goes back to it (every chain above has ended).
  ok("AG11-DOCCHASE setup: no chase is left waiting before the clock goes back to the real time", jobs.jobs.filter((j) => j.name === CHASE_JOB && j.status === "waiting").length === 0);
  await clock.set(new Date(Date.now() + 60_000));

  // ---------------------------------------------------------------- A1 the acknowledgement and the review task
  const lists = Object.create(CaseChecklists.prototype) as InstanceType<typeof CaseChecklists>;
  const pdf = { name: "scan.pdf", mediaType: "application/pdf", extension: "pdf", flagWords: "" };
  const upload = async (c: C, line: { id: string; type: string }, who: { id: string; name: string; duties?: readonly string[] }) => {
    const row = await db.checklistLine.findUniqueOrThrow({ where: { id: line.id } });
    const t = { c: { id: c.id, workspaceId: W, firmId: c.firmId }, row, shown: { set: null, document: { key: line.type, name: line.type }, label: line.type }, person: { role: "principal applicant", lines: [] }, id: line.id, member: { key: line.type, name: line.type } };
    return withFirm(c.firmId, () => db.$transaction((tx) => lists.storeOnLine(tx as never, t as never, new Uint8Array([37, 80, 68, 70]), pdf as never, who, { key: `test/${randomUUID()}` })));
  };
  const acks = (c: C) => sends.filter((s) => s.person === c.subject && s.key.startsWith("case.document.received:"));
  const tasks = (c: C) => db.platTask.findMany({ where: { firmId: c.firmId, hostType: "case", hostId: c.id } });
  const events = (c: C) => db.moduleEvent.count({ where: { type: EVENT.DOCUMENT_RECEIVED, payload: { path: ["caseId"], equals: c.id } } });
  ok("AG11-DOCCHASE A1 pass (unit): the person's own link and a signed-in client are client uploads; staff (the staff door, the case duty) are not",
    clientUpload({ id: "person:x" }) && clientUpload({ id: "user-P", duties: ["answer"] }) && !clientUpload({ id: "user-O", duties: ["case"] }) && !clientUpload({ id: "staff-1" }));
  const k = newCase();
  await request(k, [k.lines[0].id, k.lines[1].id]);
  await upload(k, k.lines[0], { id: `person:${k.subject}`, name: "The principal applicant (own link)" });
  await chase.sweep(); await chase.sweep();
  const kt = await tasks(k);
  ok("AG11-DOCCHASE A1 pass: a client upload against a request sends one acknowledgement naming the line, and makes one review task for the case's officer",
    acks(k).length === 1 && acks(k)[0].text.includes("Received: Passport (test)") && acks(k)[0].to.startsWith("client-") && kt.length === 1 && kt[0].assigneeStaffId === OFF && kt[0].title === "Review Passport (test)" && kt[0].createdBy === "system:document-chase",
    { acks: acks(k).map((s) => s.text), tasks: kt.map((x) => [x.title, x.assigneeStaffId]) });
  ok("AG11-DOCCHASE A1 pass: the officer is told of the task (task-assigned)", inner.sent().some((r) => r.staffId === OFF && r.kind === NOTIFICATION_KIND.TASK_ASSIGNED && r.item.id === kt[0]?.id));
  await upload(k, k.lines[1], { id: "user-O", name: "Case officer", duties: ["case"] });
  await upload(k, k.lines[2], { id: `person:${k.subject}`, name: "The principal applicant (own link)" });   // a line never asked
  await chase.sweep();
  ok("AG11-DOCCHASE A1 fail: an upload by staff, and a client's file on a line never asked for, write no event, send no acknowledgement and make no task",
    (await events(k)) === 1 && acks(k).length === 1 && (await tasks(k)).length === 1, { events: await events(k), acks: acks(k).length, tasks: (await tasks(k)).length });
  // Break I2: a line in Requested that no request asked for (a set's other members set Requested by the checklist itself)
  const q = newCase();
  sql(`update checklist_line set state = 'requested', version = version + 1 where id = '${q.lines[0].id}'`);
  await upload(q, q.lines[0], { id: `person:${q.subject}`, name: "The principal applicant (own link)" });
  await chase.sweep();
  ok("AG11-DOCCHASE A1 fail (break I2): a client's file on a line Requested with no request event writes no event, sends no acknowledgement, makes no task",
    (await events(q)) === 0 && acks(q).length === 0 && (await tasks(q)).length === 0, { events: await events(q), acks: acks(q).length });
  // Break n5: a receipt on a closed case
  const shut = newCase();
  await request(shut, [shut.lines[0].id]);
  sql(`set session_replication_role = replica; update runtime_case set status = 'CLOSED', closed_at = now(), close_outcome = 'CLOSED_BY_STAFF', closed_reason = 'test' where id = '${shut.id}'`);
  const shutR = await chase.onReceived(FA, { caseId: shut.id, lineId: shut.lines[0].id, subjectId: shut.subject, documentId: randomUUID(), receivedAt: clock.now().toISOString() });
  ok("AG11-DOCCHASE A1 fail (break n5): a receipt on a closed case sends no acknowledgement and makes no task", !shutR.acknowledged && !shutR.task && acks(shut).length === 0 && (await tasks(shut)).length === 0, shutR);

  // ---------------------------------------------------------------- O1 switched Off
  sql(`insert into auto_recipe (id, firm_id, module, key, "on", updated_by) values (gen_random_uuid(), '${FA}', 'case', '${RECIPE.RECEIVED}', false, 'staff:${REP}'), (gen_random_uuid(), '${FA}', 'case', '${RECIPE.MISSING}', false, 'staff:${REP}')`);
  const off = newCase(), tOff = await request(off);
  await upload(off, off.lines[0], { id: `person:${off.subject}`, name: "The principal applicant (own link)" });
  await chase.sweep();
  await walk(10);
  ok("AG11-DOCCHASE O1 pass: with both rows switched Off, nothing is sent (no acknowledgement, no chase on day 5, walked to day 10)", acks(off).length === 0 && chasesOf(off).length === 0, { acks: acks(off).length, chases: chasesOf(off).length, since: tOff.toISOString() });
  ok("AG11-DOCCHASE O1 fail: the review task is still made (it is the officer's work, not a message)", (await tasks(off)).length === 1);
  sql(`update auto_recipe set "on" = true where firm_id = '${FA}' and key like 'case.%'`);
  await walk(3);
  ok("AG11-DOCCHASE O1 pass (break n6): switched On again, the request's later reminder is still sent (day 12), listing the 2 not received",
    chasesOf(off).length === 1 && dayOf(chasesOf(off)[0], tOff) === 12 && listed(chasesOf(off)[0]).length === 2, chasesOf(off).map((x) => [dayOf(x, tOff), listed(x)]));
  // Break n6: a case closed on day 4 and opened again on day 10 keeps its later reminders (no chase while closed)
  const paused = newCase(), tPaused = await request(paused);
  await chase.sweep();
  await walk(4);
  sql(`set session_replication_role = replica; update runtime_case set status = 'CLOSED', closed_at = now(), close_outcome = 'CLOSED_BY_STAFF', closed_reason = 'test' where id = '${paused.id}'`);
  await walk(6);
  const whileClosed = chasesOf(paused).length;
  sql(`set session_replication_role = replica; update runtime_case set status = 'OPEN', closed_at = null, close_outcome = null, closed_reason = null where id = '${paused.id}'`);
  await walk(3);
  ok("AG11-DOCCHASE O1 pass (break n6): a case closed on day 4 gets no chase while closed; opened again, the day-12 reminder comes",
    whileClosed === 0 && chasesOf(paused).length === 1 && dayOf(chasesOf(paused)[0], tPaused) === 12, { whileClosed, days: chasesOf(paused).map((x) => dayOf(x, tPaused)) });
  await walk(30);

  // ---------------------------------------------------------------- R1 (review I1, N2): the notice follows the send
  const chased = (c: C) => calls.filter((x) => x.kind === NOTIFICATION_KIND.DOCUMENTS_CHASED && x.id === c.id).length;
  const blocked = newCase(), tBlocked = await request(blocked);
  refused.add(blocked.subject);
  await chase.sweep();
  await walk(6);
  ok("AG11-DOCCHASE R1 fail (review I1): a chase the gate refuses (SUPPRESSED) sends nothing and the file owner is not told", chasesOf(blocked).length === 0 && chased(blocked) === 0, { sent: chasesOf(blocked).length, told: chased(blocked), since: tBlocked.toISOString() });
  const twice = newCase(), tTwice = await request(twice);
  const jobTwice = { payload: { caseId: twice.id, subjectId: twice.subject, requestedAt: tTwice.toISOString(), n: 1, cadence: { firstDays: 5, everyDays: 7, reminders: 4 } }, key: chaseKey(twice.subject, tTwice, 1), firmId: FA };
  await clock.advance({ days: 5, minutes: 1 });
  const first = await chase.runChase(jobTwice), again = await chase.runChase(jobTwice);
  ok("AG11-DOCCHASE R1 pass (review I1): the same chase job run twice (a retry) sends once and tells the file owner once", first.sent && !again.sent && chasesOf(twice).length === 1 && chased(twice) === 1, { first, again, told: chased(twice) });
  const late = newCase(), realOnRequested = chase.onRequested.bind(chase);
  let reads = 0;
  chase.onRequested = async (f, p) => { if (p.subjectId === late.subject && reads++ === 0) throw new Error("test: the database went away"); return realOnRequested(f, p); };
  const tLate = await request(late, [late.lines[0].id]);
  await chase.sweep();
  const lost = jobs.jobs.filter((j) => j.key === chaseKey(late.subject, tLate, 1)).length;
  await chase.sweep();
  chase.onRequested = realOnRequested;
  ok("AG11-DOCCHASE R1 pass (review N2): a request the sweep failed to read (a lost connection) is read again by the next sweep, and its chase queued once",
    reads === 2 && lost === 0 && jobs.jobs.filter((j) => j.key === chaseKey(late.subject, tLate, 1)).length === 1, { reads, lost });
  // Break I3: an event that keeps failing (one firm's bad stored value) does not hold back the events after it.
  const stuck = newCase(), next = newCase({ firmId: FB, firmKey: "sample-solo" });
  let stuckReads = 0;
  chase.onRequested = async (f, p) => { if (p.subjectId === stuck.subject) { stuckReads++; throw new Error("test: a bad stored value"); } return realOnRequested(f, p); };
  const tStuck = await request(stuck, [stuck.lines[0].id]), tNext = await request(next, [next.lines[0].id]);
  await chase.sweep();
  const nextQueued = jobs.jobs.filter((j) => j.key === chaseKey(next.subject, tNext, 1)).length;
  await chase.sweep();
  chase.onRequested = realOnRequested;
  await chase.sweep();
  ok("AG11-DOCCHASE R1 pass (break I3): an event that fails does not hold back a later one (another firm's request is queued in the same sweep), and is tried again until it goes",
    nextQueued === 1 && stuckReads === 2 && jobs.jobs.filter((j) => j.key === chaseKey(stuck.subject, tStuck, 1)).length === 1, { nextQueued, stuckReads });

  // ---------------------------------------------------------------- K1 (QA-696) the class is the template's
  // A MessagePort stub whose gate is the real consent store's decision on the class the send carries.
  const consent = new ConsentStore(auditEvent, clock);
  const gatedSends: { key: string; person: string; cls: string; state: string; reason: string | null }[] = [];
  const gated = {
    async send(tx: unknown, m: { firmId: string; person: { kind: "CASE_PARTY"; id: string }; channel: "EMAIL"; class: "TRANSACTIONAL" | "SERVICE" | "MARKETING"; address: string; idempotencyKey: string }) {
      const d = await consent.allows(tx as never, { firmId: m.firmId, subject: m.person, channel: m.channel, address: m.address, class: m.class });
      const state = d.allowed ? "QUEUED" : "SUPPRESSED", reason = d.allowed ? null : d.reason;
      gatedSends.push({ key: m.idempotencyKey, person: m.person.id, cls: m.class, state, reason });
      return { outboxId: randomUUID(), state, reason, repeated: false };
    },
    async dispatch() { return; },
  };
  const chaseWith = (classOf: "SERVICE" | "MARKETING") => {
    const reg = new AutomationRegistry();
    for (const r of LIBRARY) reg.register({ ...r, steps: r.steps.map((st) => ({ ...st, class: classOf })) });
    return new DocumentChase({ db, jobs: fakeJobs(clock), messages: gated as never, audit: auditEvent, clock, registry: reg, typeName: async (_s, t) => PINNED.get(t) ?? t });
  };
  const runOnce = async (dc: InstanceType<typeof DocumentChase>, c: C) => {
    const t = await request(c);
    await clock.advance({ days: 5, minutes: 1 });
    return dc.runChase({ payload: { caseId: c.id, subjectId: c.subject, requestedAt: t.toISOString(), n: 1, cadence: { firstDays: 5, everyDays: 7, reminders: 4 } }, key: chaseKey(c.subject, t, 1), firmId: FA });
  };
  const of = (c: C) => gatedSends.filter((x) => x.person === c.subject);
  ok("QA696-CLASS-PER-TEMPLATE K1 pass (unit): the registered step's class is the one sent; a copy marked SERVICE never lightens a MARKETING template; a copy may make a SERVICE one MARKETING",
    templateClassOf({ get: () => ({ steps: [{ class: "MARKETING" }] }) as never }, "x.y", 1, "SERVICE") === "MARKETING"
      && templateClassOf({ get: () => ({ steps: [{ class: "SERVICE" }] }) as never }, "x.y", 1, "SERVICE") === "SERVICE"
      && templateClassOf({ get: () => ({ steps: [{ class: "SERVICE" }] }) as never }, "x.y", 1, "MARKETING") === "MARKETING"
      && templateClassOf({ get: () => undefined }, "x.y", 1) === undefined);
  // Firm A's copies of the two rows (made in O1) carry no steps: the registry's step is the template.
  const mk = newCase(), mkR = await runOnce(chaseWith("MARKETING"), mk);
  ok("QA696-CLASS-PER-TEMPLATE K1 fail: the Missing documents template registered MARKETING is sent as MARKETING (not the SERVICE the chase used to ask for), so the consent gate refuses a person who never consented: nothing sent",
    of(mk).length === 1 && of(mk)[0].cls === "MARKETING" && of(mk)[0].state === "SUPPRESSED" && !mkR.sent, { sends: of(mk), mkR });
  const sv = newCase(), svR = await runOnce(chaseWith("SERVICE"), sv);
  ok("QA696-CLASS-PER-TEMPLATE K1 pass: the same chase on its SERVICE template (as registered in the app) still sends, as SERVICE",
    of(sv).length === 1 && of(sv)[0].cls === "SERVICE" && of(sv)[0].state === "QUEUED" && svR.sent, { sends: of(sv), svR });
  // The other send (review r1 nit 1): "Document received" registered MARKETING is sent as MARKETING too.
  const rc = newCase(), rcR = await chaseWith("MARKETING").onReceived(FA, { caseId: rc.id, lineId: rc.lines[0].id, subjectId: rc.subject, documentId: randomUUID(), receivedAt: clock.now().toISOString() });
  ok("QA696-CLASS-PER-TEMPLATE K1 fail: the Document received template registered MARKETING is sent as MARKETING, refused without consent (no acknowledgement)",
    of(rc).length === 1 && of(rc)[0].cls === "MARKETING" && of(rc)[0].state === "SUPPRESSED" && !rcR.acknowledged, { sends: of(rc), rcR });
  // A firm's copy of the step marked SERVICE on a MARKETING template: still MARKETING.
  const rid = sql(`select id from auto_recipe where firm_id = '${FA}' and key = '${RECIPE.MISSING}'`);
  sql(`insert into auto_recipe_step (id, firm_id, recipe_id, position, delay_minutes, class, mode, subject, body) values (gen_random_uuid(), '${FA}', '${rid}', 1, 0, 'SERVICE', 'AUTO', 'Documents still needed (copy)', 'Please upload them (copy).')`);
  const cp = newCase(), cpR = await runOnce(chaseWith("MARKETING"), cp);
  ok("QA696-CLASS-PER-TEMPLATE K1 fail: a firm's copy of the step marked SERVICE does not lighten the MARKETING template: sent as MARKETING, refused without consent",
    of(cp).length === 1 && of(cp)[0].cls === "MARKETING" && of(cp)[0].state === "SUPPRESSED" && !cpR.sent, { sends: of(cp), cpR });
  sql(`delete from auto_recipe_step where recipe_id = '${rid}'`);

  // ---------------------------------------------------------------- F1 another firm's case
  const fa = newCase(), tf = await request(fa);
  const job = { payload: { caseId: fa.id, subjectId: fa.subject, requestedAt: tf.toISOString(), n: 1, cadence: { firstDays: 5, everyDays: 7, reminders: 4 } }, key: chaseKey(fa.subject, tf, 1) };
  await clock.advance({ days: 6 });
  const cross = await chase.runChase({ ...job, firmId: FB });
  const crossAck = await chase.onReceived(FB, { caseId: fa.id, lineId: fa.lines[0].id, subjectId: fa.subject, documentId: randomUUID(), receivedAt: clock.now().toISOString() });
  ok("AG11-DOCCHASE F1 pass: a chase job or a receipt carrying firm B's id reads nothing of firm A's case: no message, no task",
    !cross.sent && cross.why === "no such case in this firm" && !crossAck.acknowledged && !crossAck.task && chasesOf(fa).length === 0 && (await db.platTask.count({ where: { hostId: fa.id } })) === 0, { cross, crossAck });
  const own = await chase.runChase({ ...job, firmId: FA });
  ok("AG11-DOCCHASE F1 fail: the same job in its own firm sends the chase (the refusal above was the firm, not the job)", own.sent && own.lines === 3, own);
  const solo = newCase({ firmId: FB, firmKey: "sample-solo" }), ts = await request(solo);
  await chase.sweep();
  await walk(6);
  ok("AG11-DOCCHASE F1 pass: firm B's own request is chased in firm B, its jobs carry firm B's id, and its file owner (not firm A's) is told",
    chasesOf(solo).length === 1 && dayOf(chasesOf(solo)[0], ts) === 5 && chasesOf(solo)[0].firmId === FB && jobs.jobs.filter((j) => j.payload.subjectId === solo.subject).every((j) => j.firmId === FB)
      && inner.sent().some((r) => r.staffId === SOLO && r.item.id === solo.id) && !inner.sent().some((r) => r.staffId === REP && r.item.id === solo.id));
} finally {
  await db.$disconnect();
  execFileSync(join(PGBIN, "dropdb"), [...PGA, "--if-exists", SDB]);
}

process.exit(summary() ? 1 : 0);
