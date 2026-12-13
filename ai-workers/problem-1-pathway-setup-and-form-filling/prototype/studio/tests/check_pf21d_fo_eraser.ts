// PF-21d part 2b-1 (R1.85; brief product/screens/PF-21d-2/brief.md "Part 2b"; SA-11-16, SA-11-28, SA-11-40; P-819): the
// front office's eraser, each line a pass and a fail. The person's rows in that firm anonymised or cleared; another person,
// a family member and the same person in another firm untouched; the KEPT classes named; a second run NOTHING or KEPT,
// never ERASED; ErasurePort's eraserCases; the end HELD / partial while anything is kept, COMPLETED when nothing is; every
// person column of FO-9b's inventory classified; the feature registers it once. The eraser runs as the app (xr_app under
// PF-12's walls, walledPool) inside the job's firm transaction. Scratch database, Sample values, no model call (US$0).
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/check_pf21d_fo_eraser.ts
import "reflect-metadata";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, type Prisma } from "@prisma/client";
import { execFileSync, spawn } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { eraserCases } from "../ports/contracts/erasure-port.contract.ts";
import { EraseOutcome, type ErasureOrder } from "../ports/erasure.ts";

const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations");
const BIN = ["/opt/homebrew/opt/postgresql@18/bin", "/usr/lib/postgresql/18/bin"].find((b) => existsSync(join(b, "psql"))) ?? "";
const PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_pf21dfo_${process.pid}`, URL_ = `postgresql://xr_studio@127.0.0.1:54329/${DB}`;
let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { c ? pass++ : fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 600)}` : ""}`); };
const sql = (q: string) => execFileSync(join(BIN, "psql"), [URL_, "-X", "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const one = (q: string) => sql(q).split("\n")[0];

execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", DB]);
execFileSync(join(BIN, "createdb"), [...PG, DB]);
for (const d of readdirSync(MIG).filter((x) => /^\d{14}_/.test(x)).sort())
  execFileSync(join(BIN, "psql"), [URL_, "-X", "-v", "ON_ERROR_STOP=1", "-q", "-f", join(MIG, d, "migration.sql")], { stdio: ["ignore", "ignore", "pipe"] });
process.env.DATABASE_URL = URL_;
for (const k of Object.keys(process.env)) if (/^PLATFORM_/.test(k)) delete process.env[k];
process.env.PLATFORM_ENVIRONMENT = "local";
const { seedSampleFirms } = await import("../api/src/platform/seed-sample-firms.ts");
const { seedSampleFirmsFrontOffice } = await import("../api/src/front-office/firm-seed.ts");
const { seedSampleConsultationType } = await import("../api/src/front-office/booking-seed.ts");
const { oneQueryPerCaller, walledPool, withFirm } = await import("../api/src/platform/firm-scope.ts");
const { COLUMNS } = await import("../api/src/front-office/duplicates/merge/columns.ts");
const { ERASE_COLUMNS, ERASE_OTHER, PERSON_ERASED, PERSON_NOT_WORDS } = await import("../api/src/front-office/erase/columns.ts");
const { frontOfficeEraser, erasedName, FO_ERASER_MODULE, KEPT_SQL, KEPT_WORDS, keptNote } = await import("../api/src/front-office/erase/eraser.ts");
const { arrive } = await import("../api/src/front-office/sales/arrival.ts");
const { auditEvent } = await import("../api/src/platform/audit/audit-event.ts");
const { ConsentStore } = await import("../api/src/platform/messages/consent/consent-store.ts");
const { ErasureRegistry } = await import("../api/src/platform/erasure/registry.ts");
const { Erasure } = await import("../api/src/platform/erasure/service.ts");
const { PlatSwitches } = await import("../api/src/platform/switches/service.ts");
const { PgLegalHolds } = await import("../api/src/platform/register/holds/adapter.ts");
const { PlatformClock } = await import("../api/src/platform/identity/port.ts");
const feature = (await import("../api/src/features/front-office-erasure.ts")).default;

const owner = new PrismaClient({ adapter: new PrismaPg({ connectionString: URL_, options: "-c TimeZone=UTC" }) });
const app = new PrismaClient({ adapter: new PrismaPg(walledPool(URL_), { disposeExternalPool: true }) });
oneQueryPerCaller(app);
type Tx = Prisma.TransactionClient;
const inFirm = <T>(firm: string, fn: (tx: Tx) => Promise<T>) => withFirm(firm, () => app.$transaction((tx) => fn(tx)));
const erase = (o: ErasureOrder) => inFirm(o.firmId, (tx) => frontOfficeEraser.erase(tx, o)).then((r) => EraseOutcome.parse(r));
const uuid = () => globalThis.crypto.randomUUID();
try {
  await seedSampleFirms(owner);
  await seedSampleFirmsFrontOffice(owner);
  await seedSampleConsultationType(owner);
  const A = one(`select id from platform_firm where key = 'sample-firm'`), B = one(`select id from platform_firm where key = 'sample-solo'`);
  const [typeId, hostId] = one(`select t.id || '|' || s.id from fo_consultation_type t join platform_staff s on s.firm_id = t.firm_id and s.actor_id = 'user-R' where t.firm_id = '${A}' limit 1`).split("|");
  const stage = (firm: string) => one(`select id from fo_stage where firm_id = '${firm}' and pipeline = 'INDIVIDUAL' and kind = 'ACTIVE' order by sort_order limit 1`);
  let n = 0;
  /** One person and the rows that name them; `full` adds a booking, a consult record, a note and an activity line. */
  const seed = (firm: string, email: string, full = true) => {
    n++;
    const p = one(`insert into fo_person (firm_id, given_names, family_name, email, phone, phone_readable, language, time_zone, created_by, updated_at)
      values ('${firm}', 'Given${n}', 'Family${n}', '${email}', '+1416555${String(1000 + n).slice(-4)}', true, 'fr', 'America/Toronto', 'seed:pf21d-fo', now()) returning id`);
    const lead = one(`insert into fo_lead (firm_id, person_id, door, source, state, arrived_at, engaged_at, engaged_by, interested_in_text, source_detail, close_note, created_by, updated_at)
      values ('${firm}', '${p}', 'MANUAL', 'Referral', 'ENGAGED', now(), now(), 'seed', 'Sample words: wants a study permit', 'Sample: met at a fair', 'Sample: will call back in spring', 'seed', now()) returning id`);
    one(`insert into fo_prospect (firm_id, lead_id, type, stage_id, subject_person_id, primary_contact_person_id, lost_note, currency, created_by, updated_at)
      values ('${firm}', '${lead}', 'INDIVIDUAL', '${stage(firm)}', '${p}', '${p}', 'Sample: chose another firm', 'CAD', 'seed', now()) returning id`);
    one(`insert into fo_call (firm_id, person_id, lead_id, direction, outcome, seconds, started_at, notes, by_actor) values ('${firm}', '${p}', '${lead}', 'OUT', 'CONNECTED', 60, now(), 'Sample: talked about family', 'seed') returning id`);
    one(`insert into fo_arrival_receipt (firm_id, door, lead_id, person_id, outcome, completed_at, received_at, intake_key, ip_hash, payload_hash)
      values ('${firm}', 'MANUAL', '${lead}', '${p}', 'CREATED', now(), now(), 'manual:${uuid()}', 'ab12', repeat('a', 64)) returning id`);
    if (full && firm === A) {
      const bk = one(`insert into fo_booking (id, firm_id, type_id, staff_id, person_id, status, mode, starts_at, ends_at, visitor_time_zone, updated_at)
        values (gen_random_uuid(), '${A}', '${typeId}', '${hostId}', '${p}', 'SCHEDULED', 'VIDEO', now() - interval '${n} days 2 hours', now() - interval '${n} days 1 hour', 'Asia/Kolkata', now()) returning id`);
      sql(`update fo_booking set status = 'COMPLETED' where id = '${bk}'`);
      one(`insert into fo_consult_record (id, firm_id, booking_id, time_spent_minutes, version, notes, recommended, created_by, updated_by, updated_at) values (gen_random_uuid(), '${A}', '${bk}', 30, 1, 'Sample: spouse and two children', ARRAY['Sample: spousal sponsorship'], 'seed', 'seed', now()) returning id`);
      const bk2 = one(`insert into fo_booking (id, firm_id, type_id, staff_id, person_id, status, mode, starts_at, ends_at, visitor_time_zone, updated_at)
        values (gen_random_uuid(), '${A}', '${typeId}', '${hostId}', '${p}', 'SCHEDULED', 'VIDEO', now() + interval '${n + 20} days', now() + interval '${n + 20} days 1 hour', 'Asia/Kolkata', now()) returning id`);
      sql(`update fo_booking set status = 'CANCELLED', cancel_reason = 'Sample: moving to Calgary' where id = '${bk2}'`);
    }
    if (full) {
      one(`insert into fo_note (id, firm_id, person_id, lead_id, visibility, by_actor, text) values (gen_random_uuid(), '${firm}', '${p}', '${lead}', 'INTERNAL', 'seed', 'Sample note') returning id`);
      one(`insert into msg_suppression (id, firm_id, channel, reason, address, created_by) values (gen_random_uuid(), '${firm}', 'EMAIL', 'UNSUBSCRIBE', '${email}', 'seed:pf21d-fo') returning id`);
    }
    return { p, lead };
  };
  // words: every personal word the eraser clears, for one person in one firm (one line, compared before and after).
  const words = (firm: string, p: string) => sql(`select concat_ws('|',
      (select concat_ws(',', given_names, family_name, email, phone, language, time_zone) from fo_person where id = '${p}'),
      (select string_agg(nullif(concat_ws(',', interested_in_text, close_note, source_detail), ''), ';') from fo_lead where firm_id = '${firm}' and person_id = '${p}'),
      (select string_agg(lost_note, ';') from fo_prospect where firm_id = '${firm}' and subject_person_id = '${p}'),
      (select string_agg(notes, ';') from fo_call where firm_id = '${firm}' and person_id = '${p}'),
      (select string_agg(ip_hash, ';') from fo_arrival_receipt where firm_id = '${firm}' and person_id = '${p}'),
      (select string_agg(cancel_reason, ';') from fo_booking where firm_id = '${firm}' and person_id = '${p}'),
      (select string_agg(nullif(concat_ws(',', r.notes, array_to_string(r.recommended, ',')), ''), ';') from fo_consult_record r join fo_booking b on b.id = r.booking_id where b.person_id = '${p}'))`);

  // ------------------------------------------------------------------------------------------------ the column list
  const listed = Object.keys(COLUMNS).sort(), classified = Object.keys(ERASE_COLUMNS).sort();
  ok("PF-21d 2b pass: every person column of FO-9b's inventory has a treatment and a reason here", JSON.stringify(listed) === JSON.stringify(classified)
    && [...Object.values(ERASE_COLUMNS), ...Object.values(ERASE_OTHER)].every(([t, why]) => ["ERASE", "KEEP", "LINK", "ELSEWHERE", "NOT-PERSON"].includes(t) && why.length > 10),
    { unclassified: listed.filter((c) => !classified.includes(c)), stale: classified.filter((c) => !listed.includes(c)) });
  // Review M2: read from the live schema (FO-9b's own query), so a person column a later row adds is caught here too.
  const NAMING = `
    with fk as (select c.conrelid::regclass::text as t, a.attname::text as c from pg_constraint c join pg_attribute a on a.attrelid = c.conrelid and a.attnum = any (c.conkey)
                 where c.contype = 'f' and c.confrelid in ('fo_person'::regclass, 'fo_company'::regclass) and a.attname <> 'firm_id'),
         named as (select table_name::text as t, column_name::text as c from information_schema.columns where table_schema = 'public' and column_name ~ '(^|_)(person|company)_id$'),
         poly as (select c.table_name::text as t, 'subject_id' as c from information_schema.columns c where c.table_schema = 'public' and c.column_name = 'subject_kind'
                   and c.udt_name in (select t.typname from pg_type t join pg_enum e on e.enumtypid = t.oid where e.enumlabel in ('FO_PERSON', 'FRONT_OFFICE_PERSON', 'FO_COMPANY')))
    select string_agg(x, ',' order by x) from (select distinct t || '.' || c as x from (select * from fk union select * from named union select * from poly) u) v`;
  const unclassified = () => sql(NAMING).split(",").filter((c) => !(c in ERASE_COLUMNS));
  ok("PF-21d 2b pass: every person column in the live schema is classified here", unclassified().length === 0, unclassified());
  sql(`alter table fo_note add column pf21d_probe_person_id uuid`);
  const caught = unclassified();
  sql(`alter table fo_note drop column pf21d_probe_person_id`);
  ok("PF-21d 2b fail: a person column added to the schema and not classified here is caught (a probe column, dropped after)", JSON.stringify(caught) === JSON.stringify(["fo_note.pf21d_probe_person_id"]), caught);
  const personCols = sql(`select string_agg(column_name, ',' order by column_name) from information_schema.columns where table_schema = 'public' and table_name = 'fo_person'`).split(",");
  const named = [...PERSON_ERASED, ...PERSON_NOT_WORDS] as string[];
  ok("PF-21d 2b pass: every fo_person column is erased or named as holding no personal words", personCols.every((c) => named.includes(c)) && named.every((c) => personCols.includes(c)), { unnamed: personCols.filter((c) => !named.includes(c)) });
  const otherCols = Object.keys(ERASE_OTHER).map((k) => k.split("."));
  ok("PF-21d 2b pass: the rows found by another path name live columns", otherCols.every(([t, c]) => one(`select count(*) from information_schema.columns where table_name = '${t}' and column_name = '${c}'`) === "1"));

  // ------------------------------------------------------------------------------------------------ one person, erased
  const P = seed(A, "erase.me.pf21dfo@example.com"), FAM = seed(A, "family.pf21dfo@example.com"), SAME = seed(B, "erase.me.pf21dfo@example.com");
  sql(`insert into audit_event (id, workspace_id, at, actor_type, firm_id, actor, action, entity, entity_key, summary)
    select gen_random_uuid(), workspace_id, now(), actor_type, '${A}', 'seed:pf21d-fo', 'fo.person.created', 'fo_person', '${P.p}', 'Sample line' from audit_event where firm_id = '${A}' limit 1`);
  const famBefore = words(A, FAM.p), sameBefore = words(B, SAME.p), before = words(A, P.p);
  ok("PF-21d 2b setup: the person, a family member and the same person in another firm each hold Sample words", before.includes("Given") && before.includes("Calgary") && before.includes("spouse") && before.includes("spring") && before.includes("spousal sponsorship") && famBefore.includes("Given") && sameBefore.includes("Given"), { before });
  const requestId = uuid(), order = { requestId, firmId: A, personId: P.p };
  const first = await erase(order);
  const after = words(A, P.p), name = erasedName(requestId);
  ok("PF-21d 2b pass: the person's rows in that firm are anonymised or cleared (name replaced, email, phone, language, zone null; leads, prospect, calls, receipt, bookings, consult record cleared)",
    after === name && one(`select phone_e164 is null and name_key is not null from fo_person where id = '${P.p}'`) === "t", { after, name });
  ok("PF-21d 2b fail: before the run the same reading held every word (the check reads the words, not a flag)", before !== after && before.length > 100);
  ok("PF-21d 2b pass: the person record stays (its id, leads, bookings and money links keep pointing at it)", one(`select count(*) from fo_person where id = '${P.p}'`) === "1" && Number(one(`select count(*) from fo_booking where person_id = '${P.p}'`)) === 2);
  ok("PF-21d 2b pass: the anonymised name carries a number, so the duplicate match pairs erased records only by an exact name", /^Erased person \d+$/.test(name) && erasedName(uuid()) !== name);
  ok("PF-21d 2b fail: a family member in the same firm is untouched", words(A, FAM.p) === famBefore, { famBefore, now: words(A, FAM.p) });
  ok("PF-21d 2b fail: the same person (same email) in another firm is untouched", words(B, SAME.p) === sameBefore);
  ok("PF-21d 2b pass: KEPT, naming each kept class with its count (do not contact, the insert-only rows not yet erasable, the activity log), counts and class names only",
    first.outcome === "KEPT" && /Kept \(Sample, Unconfirmed: no counsel\): do-not-contact address 1\./.test(first.note) && /Kept \(not yet erasable\): notes, attribution, merge and message records \d/.test(first.note) && /Kept \(kept by a floor\): activity log lines \(7 years\) \d/.test(first.note) && !first.note.includes("@") && !/Given|Family|Calgary/.test(first.note), first);
  ok("PF-21d 2b fail: a class with no rows is not named (no consent, signing, retainer, identity, conflict or money rows for this person)", !/consent|signing|retainer|identity|conflict|money/.test(first.note), first);
  ok("PF-21d 2b pass: the kept rows stay (the note, the suppressed address, the activity line)",
    one(`select count(*) from fo_note where person_id = '${P.p}'`) === "1" && one(`select count(*) from msg_suppression where firm_id = '${A}' and address = 'erase.me.pf21dfo@example.com'`) === "1");
  const again = await erase(order);
  ok("PF-21d 2b pass: a second run answers KEPT again, clearing nothing (port rule 4)", again.outcome === "KEPT" && /Nothing left to clear\./.test(again.note) && words(A, P.p) === name, again);
  ok("PF-21d 2b fail: the second run never answers ERASED", again.outcome !== "ERASED");

  // A person with nothing kept: ERASED, then NOTHING.
  const LIGHT = seed(A, "light.pf21dfo@example.com", false), lightOrder = { requestId: uuid(), firmId: A, personId: LIGHT.p };
  const l1 = await erase(lightOrder), l2 = await erase(lightOrder);
  ok("PF-21d 2b pass: with nothing kept the eraser answers ERASED, and a second run NOTHING", l1.outcome === "ERASED" && l2.outcome === "NOTHING", { l1, l2 });
  ok("PF-21d 2b fail: a person record not in that firm answers NOTHING and changes nothing", (await erase({ requestId: uuid(), firmId: A, personId: SAME.p })).outcome === "NOTHING" && words(B, SAME.p) === sameBefore);
  const wrongScope = await withFirm(B, () => app.$transaction((tx) => frontOfficeEraser.erase(tx, { requestId: uuid(), firmId: A, personId: FAM.p }))).then(() => "ran", (e) => String(e));
  ok("PF-21d 2b fail: an order run in another firm's scope is refused before anything changes", /not this transaction's firm/.test(wrongScope) && words(A, FAM.p) === famBefore, wrongScope);

  // ------------------------------------------------------------------------------------------------ the breaker's findings (#3713 round 1)
  // B1: the only activity line is keyed on the person's lead, its detail holding their email: KEPT, never ERASED.
  const B1 = seed(A, "b1.pf21dfo@example.com", false);
  sql(`insert into audit_event (id, workspace_id, at, actor_type, firm_id, actor, action, entity, entity_key, summary, detail)
    select gen_random_uuid(), workspace_id, now(), actor_type, '${A}', 'seed:pf21d-fo', 'fo.lead.created', 'fo_lead', '${B1.lead}', 'Sample line', '{"email":"b1.pf21dfo@example.com"}'::jsonb from audit_event where firm_id = '${A}' limit 1`);
  const b1 = await erase({ requestId: uuid(), firmId: A, personId: B1.p });
  ok("PF-21d 2b fail (break B1): an activity line keyed on the person's lead (their email in its detail) keeps the answer KEPT activity_log, never ERASED", b1.outcome === "KEPT" && /activity log lines \(7 years\) 1/.test(b1.note), b1);
  // R2-m1: an email with a quote, held in an activity line keyed on nothing of theirs (jsonb escapes it), still counts.
  const Q1 = one(`insert into fo_person (firm_id, given_names, family_name, email, phone_readable, created_by, updated_at) values ('${A}', 'Quote', 'Sample', 'quo"te.pf21dfo@example.com', false, 'seed:pf21d-fo', now()) returning id`);
  sql(`insert into audit_event (id, workspace_id, at, actor_type, firm_id, actor, action, entity, entity_key, summary, detail)
    select gen_random_uuid(), workspace_id, now(), actor_type, '${A}', 'seed:pf21d-fo', 'fo.other', 'fo_other', 'elsewhere', 'Sample line', jsonb_build_object('email', 'quo"te.pf21dfo@example.com') from audit_event where firm_id = '${A}' limit 1`);
  const q1 = await erase({ requestId: uuid(), firmId: A, personId: Q1 });
  ok("PF-21d 2b fail (R2-m1): an email with a quote, escaped in an activity line's detail, still keeps the answer KEPT activity_log", q1.outcome === "KEPT" && /activity log lines/.test(q1.note), q1);
  // B2: a row another module's eraser answers for (the case side's client) keeps the answer KEPT until that eraser exists.
  const B2 = seed(A, "b2.pf21dfo@example.com", false);
  sql(`insert into case_client (id, workspace_id, firm_key, client_number, display_name, display_kind, created_by, firm_id, fo_person_id)
    select gen_random_uuid(), (select id from workspace limit 1), 'sample-firm', 900001, 'Sample Client', 'PERSON', 'seed', '${A}', '${B2.p}' returning id`);
  const b2 = await erase({ requestId: uuid(), firmId: A, personId: B2.p });
  ok("PF-21d 2b fail (break B2): a case-side client row of the person keeps the answer KEPT awaiting_other_eraser, never ERASED", b2.outcome === "KEPT" && /Kept \(waiting for another module's eraser\): case, complaint or export rows 1/.test(b2.note), b2);
  // B2 for AG17-OFFER (#6780 round 6, I1): an unsent LMIA job offer prints the person as the employer's signatory (no signer
  // row yet), so it keeps the answer KEPT awaiting_other_eraser until the case side's eraser exists, never ERASED. Written
  // straight to the table with its references off (session_replication_role): only the row the eraser counts matters here.
  const JO = seed(A, "jo.pf21dfo@example.com", false);
  sql(`set session_replication_role = replica; insert into corp_job_offer (firm_id, case_id, template_id, template_version, file_key, sha256, "values", signer_person_id, created_by)
    values ('${A}', gen_random_uuid(), gen_random_uuid(), 1, 'job-offer/sample.docx', repeat('a', 64), '{"signatory.name": "Sample Signatory"}'::jsonb, '${JO.p}', 'seed:pf21d-fo')`);
  const jo = await erase({ requestId: uuid(), firmId: A, personId: JO.p });
  ok("PF-21d 2b fail (break B2, AG17-OFFER): an unsent job offer naming the person as signatory keeps the answer KEPT awaiting_other_eraser, never ERASED", jo.outcome === "KEPT" && /Kept \(waiting for another module's eraser\): case, complaint or export rows 1/.test(jo.note), jo);
  // B2 for PF-26 part 2 (#3733 round 6, I1): a READY one-person export still holds a full copy of the person's data in its
  // file until the platform's eraser (part 2c) deletes it: KEPT awaiting_other_eraser, never ERASED. An EXPIRED one's file
  // is gone: not counted.
  const exportRow = (p: string, state: "READY" | "EXPIRED", records: string[] = [p]) => { const id = uuid(); sql(`insert into platform_person_export (id, firm_id, person_id, requested_by, reason, state, records, file_key, sha256, size_bytes, expires_at, finished_at)
    values ('${id}', '${A}', '${p}', '${hostId}', 'Sample reason', '${state}', array[${records.map((r) => `'${r}'`).join(", ")}]::uuid[], 'person-export/${id}/${uuid()}.json', repeat('a', 64), 10, now() + interval '7 days', now())`); };
  const EXR = seed(A, "exr.pf21dfo@example.com", false), EXE = seed(A, "exe.pf21dfo@example.com", false);
  exportRow(EXR.p, "READY"); exportRow(EXE.p, "EXPIRED");
  const exr = await erase({ requestId: uuid(), firmId: A, personId: EXR.p }), exe = await erase({ requestId: uuid(), firmId: A, personId: EXE.p });
  ok("PF-21d 2b fail (break B2, PF-26): a READY person export of the person keeps the answer KEPT awaiting_other_eraser (its file holds their data), never ERASED", exr.outcome === "KEPT" && /case, complaint or export rows 1/.test(exr.note), exr);
  ok("PF-21d 2b pass (break B2, PF-26): an EXPIRED person export (its file deleted) does not hold the answer back", !/waiting for another module's eraser/.test(exe.note), exe);
  // #3733 round 7: an export holds every record it read (its `records`), not only its person. Breaker N1: after a merge is
  // undone, the survivor's READY export still holds the split-off record's data, so erasing that record is KEPT. Reviewer
  // Nit 2: a READY export of a record later merged into the person is counted when the person is erased.
  const UNS = seed(A, "uns.pf21dfo@example.com", false), UNL = seed(A, "unl.pf21dfo@example.com", false);
  exportRow(UNS.p, "READY", [UNS.p, UNL.p]);   // made while UNL was merged into UNS; the merge was then undone
  const unl = await erase({ requestId: uuid(), firmId: A, personId: UNL.p });
  ok("PF-21d 2b fail (break B2, PF-26; #3733 round 7 N1): a READY export of another record that read this one (an undone merge) keeps the answer KEPT, never ERASED", unl.outcome === "KEPT" && /case, complaint or export rows 1/.test(unl.note), unl);
  const MGS = seed(A, "mgs.pf21dfo@example.com", false), MGL = seed(A, "mgl.pf21dfo@example.com", false);
  exportRow(MGL.p, "READY");
  sql(`update fo_person set merged_into_id = '${MGS.p}', merged_at = now() where id = '${MGL.p}'`);
  const mgs = await erase({ requestId: uuid(), firmId: A, personId: MGS.p });
  ok("PF-21d 2b pass (break B2, PF-26; #3733 round 7 Nit 2, a regression guard): a READY export of a record merged into the person keeps the person's answer KEPT", mgs.outcome === "KEPT" && /case, complaint or export rows 1/.test(mgs.note), mgs);
  // #4534 round 1 I2: one export that read the person and a record merged into them counts once, not once per record.
  const DS = seed(A, "ds.pf21dfo@example.com", false), DL = seed(A, "dl.pf21dfo@example.com", false);
  exportRow(DS.p, "READY", [DS.p, DL.p]);
  sql(`update fo_person set merged_into_id = '${DS.p}', merged_at = now() where id = '${DL.p}'`);
  const ds = await erase({ requestId: uuid(), firmId: A, personId: DS.p });
  ok("PF-21d 2b fail (#4534 round 1 I2): one READY export holding the person and their merged record is counted once (rows 1, never 2)", ds.outcome === "KEPT" && /case, complaint or export rows 1(?![0-9])/.test(ds.note), ds);
  // #4534 round 1 I1: the eraser locks every record it erases before it counts, so an export of a merged record cannot turn
  // READY between the count and the change. The race, made certain: another session holds the merged record's lock (as
  // the export's finish step does) and records the export READY before it lets go, while the erasure starts.
  const SK = seed(A, "sk.pf21dfo@example.com", false), LK = seed(A, "lk.pf21dfo@example.com", false);
  sql(`update fo_person set merged_into_id = '${SK.p}', merged_at = now() where id = '${LK.p}'`);
  const xid = uuid();
  const finishing = spawn(join(BIN, "psql"), [URL_, "-X", "-q", "-v", "ON_ERROR_STOP=1", "-c", `begin; select 1 from fo_person where id = '${LK.p}' for share; select pg_sleep(1.5);
    insert into platform_person_export (id, firm_id, person_id, requested_by, reason, state, records, file_key, sha256, size_bytes, expires_at, finished_at)
    values ('${xid}', '${A}', '${LK.p}', '${hostId}', 'Sample reason', 'READY', array['${LK.p}']::uuid[], 'person-export/${xid}/${uuid()}.json', repeat('a', 64), 10, now() + interval '7 days', now()); commit;`], { stdio: "ignore" });
  const finishedAt = new Promise((r) => finishing.on("exit", r));
  await new Promise((r) => setTimeout(r, 400));
  const sk = await erase({ requestId: uuid(), firmId: A, personId: SK.p });
  const finishedCode = await finishedAt;
  ok("PF-21d 2b fail (#4534 round 1 I1): an export of a merged record recorded READY while the erasure runs is counted (the eraser locks every record before counting): KEPT, never ERASED",
    finishedCode === 0 && sk.outcome === "KEPT" && /export rows 1(?![0-9])/.test(sk.note), { finishedCode, sk });
  // M1: a record merged into the person keeps its old words until the person is erased; then it is anonymised too.
  const SURV = seed(A, "surv.pf21dfo@example.com", false), LOSER = seed(A, "loser.pf21dfo@example.com", false);
  sql(`update fo_person set merged_into_id = '${SURV.p}', merged_at = now() where id = '${LOSER.p}'`);
  const loserBefore = one(`select email from fo_person where id = '${LOSER.p}'`);
  const m1 = await erase({ requestId: uuid(), firmId: A, personId: SURV.p });
  ok("PF-21d 2b pass (break M1): a merged-away record of the person is anonymised with them (its old name, email and phone gone)",
    loserBefore === "loser.pf21dfo@example.com" && one(`select concat_ws(',', given_names, email, phone, language, time_zone) || '|' || family_name from fo_person where id = '${LOSER.p}'`).startsWith("|Erased person") && /merged-away records 1/.test(m1.note), { loserBefore, m1 });
  // M2: another party's conflict check that found this person names them in its matches: KEPT conflict_check.
  const M2 = seed(A, "m2.pf21dfo@example.com", false), OTHER = seed(A, "other.pf21dfo@example.com", false);
  sql(`insert into fo_conflict_check (id, firm_id, party_kind, person_id, matches, checked_by, result, searched_name)
    values (gen_random_uuid(), '${A}', 'PERSON', '${OTHER.p}', '[{"source":"FRONT_OFFICE","kind":"PERSON","recordId":"${M2.p}","matchedOn":["NAME"]}]'::jsonb, '${hostId}', 'NO_CONFLICT', 'Sample') returning id`);
  const m2 = await erase({ requestId: uuid(), firmId: A, personId: M2.p });
  ok("PF-21d 2b fail (break M2): another party's conflict check naming the person in its matches keeps the answer KEPT conflict_check", m2.outcome === "KEPT" && /conflict checks 1/.test(m2.note), m2);
  const long = keptNote(Object.keys(KEPT_WORDS).map((cls) => ({ cls, n: 123456 })), `Cleared: ${"person 1, ".repeat(30)}.`);
  ok("PF-21d 2b pass (break m1, review m2): the KEPT note leads with its kept groups, each label before its counts (Sample only for the Sample classes; floors said as floors), so the length limit cuts the cleared list first",
    [first, b1, b2, m2].every((x) => x.note.startsWith("Kept (")) && long.length <= 300 && long.startsWith("Kept (Sample, Unconfirmed: no counsel): consent proof 123456") && long.includes("Kept (kept by a floor): money records (7 years) 123456") && !/Sample[^.]*money/.test(long), long);
  // Review m4: a second request for an already-erased person renames nothing and answers KEPT or NOTHING, never ERASED.
  const m4 = await erase({ requestId: uuid(), firmId: A, personId: LIGHT.p });
  ok("PF-21d 2b fail (review m4): a second request for an already-erased person keeps its name and never answers ERASED", m4.outcome === "NOTHING" && one(`select family_name from fo_person where id = '${LIGHT.p}'`) === erasedName(lightOrder.requestId), m4);
  // Review B1: a person added by hand through the app's own arrival path (its lead.created line holds their words).
  const made = await inFirm(A, (tx) => arrive(tx, { firmId: A, door: "MANUAL", intakeKey: `manual:${uuid()}`, person: { givenNames: "Arrived", familyName: "Sample", email: "arrived.pf21dfo@example.com", phone: null },
    source: "Referral", actor: "system:pf21d-fo", payloadHash: "arrived" }, { audit: auditEvent, consent: new ConsentStore(auditEvent) }));
  const arrived = await erase({ requestId: uuid(), firmId: A, personId: made.personId! });
  ok("PF-21d 2b fail (review B1): a person made by the app's arrival path answers KEPT (its activity lines name them), never ERASED; the record is anonymised",
    arrived.outcome === "KEPT" && /activity log lines/.test(arrived.note) && one(`select coalesce(email, '-') from fo_person where id = '${made.personId}'`) === "-", arrived);
  // Review M2: every column classified KEEP is counted by a kept class (its table appears in a KEPT query).
  const keptTables = Object.entries({ ...ERASE_COLUMNS, ...ERASE_OTHER }).filter(([, [t]]) => t === "KEEP").map(([tc]) => tc.split(".")[0]);
  const uncounted = [...new Set(keptTables)].filter((t) => !KEPT_SQL.some(([, q]) => new RegExp(`\\b${t}\\b`).test(q)));
  ok("PF-21d 2b pass (review M2): every table classified KEEP is counted by one of the eraser's kept classes; every kept class has words", !uncounted.length && KEPT_SQL.every(([c]) => c in KEPT_WORDS), uncounted);

  // ------------------------------------------------------------------------------------------------ ErasurePort's contract
  for (const c of eraserCases(async () => ({
    eraser: frontOfficeEraser,
    run: (firm, fn) => inFirm(firm, fn),
    async seed() { const tag = uuid().slice(0, 8), a = seed(A, `c.${tag}@example.com`, false), b = seed(B, `c.${tag}@example.com`, false), o = seed(A, `o.${tag}@example.com`, false);
      return { order: { requestId: uuid(), firmId: A, personId: a.p }, otherFirmOrder: { requestId: uuid(), firmId: B, personId: b.p }, otherPersonId: o.p }; },
    async rowsOf(firm, p) { return Number(one(`select (select count(*) from fo_person where id = '${p}' and email is not null) + (select count(*) from fo_lead where firm_id = '${firm}' and person_id = '${p}' and interested_in_text is not null) + (select count(*) from fo_call where firm_id = '${firm}' and person_id = '${p}' and notes is not null)`)); },
  }))) {
    const r = await c.run().then(() => true, (e) => String(e));
    ok(`PF-21d 2b pass: ErasurePort eraserCases — ${c.name}`, r === true, r);
  }

  // ------------------------------------------------------------------------------------------------ through the job
  const registered: string[] = [];
  const registry = new ErasureRegistry();
  const provider = feature.providers[0] as { useFactory: (r: InstanceType<typeof ErasureRegistry>) => boolean };
  ok("PF-21d 2b pass: the front office's feature registers its eraser once, as module front-office", provider.useFactory(registry) && registry.erasers().map((e) => e.module).join() === FO_ERASER_MODULE);
  ok("PF-21d 2b fail: a second registration is refused (ports/erasure.ts rule 1)", (() => { try { provider.useFactory(registry); return false; } catch { return true; } })());
  registered.push(...registry.erasers().map((e) => e.module));
  const clock = new (class extends PlatformClock { t = Date.now() + 8 * 86_400_000; override now() { return this.t; } })();
  const noAudit = { audit: async () => undefined };
  const job = new Erasure(app as never, noAudit as never, clock, new PlatSwitches(app as never, noAudit as never), registry, new PgLegalHolds());
  const request = (p: string) => {
    const id = one(`insert into plat_data_request (id, type, received_on, target_date, firm_id, person_id, requester_name, requester_email, recorded_by)
      values (gen_random_uuid(), 'DELETION', current_date - 10, current_date + 20, '${A}', '${p}', 'Sample Requester', 'requester.pf21dfo@example.com', 'staff:seed') returning id`);
    const out = one(`select plat_data_request_erasure_approve('${id}', current_date - 3, 'staff:seed')`);
    if (out !== "APPROVED") throw new Error(`approve: ${out}`);
    return id;
  };
  const KEEPS = seed(A, "keeps.pf21dfo@example.com"), CLEAN = seed(A, "clean.pf21dfo@example.com", false);
  const rKeeps = request(KEEPS.p), rClean = request(CLEAN.p);
  const run = await job.run();
  const statusOf = (id: string) => one(`select status::text from plat_data_request where id = '${id}'`);
  ok("PF-21d 2b pass: through the daily job, anything kept ends the request HELD (partial) with the front office's KEPT step", run.partial.includes(rKeeps) && statusOf(rKeeps) === "HELD"
    && /front-office: KEPT/.test(sql(`select string_agg(note, ' | ') from plat_data_request_event where request_id = '${rKeeps}'`)) && words(A, KEEPS.p).startsWith("Erased person"), { run, s: statusOf(rKeeps) });
  ok("PF-21d 2b fail: nothing kept ends COMPLETED, never HELD", run.erased.includes(rClean) && statusOf(rClean) === "COMPLETED", { run, s: statusOf(rClean) });
  // ------------------------------------------------------------------------------------------------ part 2b-2: the exception
  const NEW = "20261126105200_shared__pf21d_fo_erasure_exception", allMig = readdirSync(MIG).filter((x) => /^\d{14}_/.test(x)).sort();
  ok(`PF-21d 2b-2: its migration has its own stamp, after every one before it (newest before: ${allMig.filter((d) => d < NEW).at(-1)})`, allMig.includes(NEW) && allMig.filter((d) => d.slice(0, 14) === NEW.slice(0, 14)).length === 1);   // its stamp is unique; a later row's migration may follow it (CS-W2 review, CS-W1 part 2: `.at(-1) === NEW` failed every later migration)
  ok("PF-21d 2b-2: the definer and the three trigger functions are the wall reader's, security definer, search_path pinned; the definer is not executable by the app",
    sql(`select count(*) from pg_proc where proname in ('fo_compliance_erasure_names', 'fo_sales_insert_only', 'fo_dup_merge_write', 'msg_write_once') and prosecdef and pg_get_userbyid(proowner) = 'xr_wall_reader' and proconfig::text like '%search_path%'`) === "4"
      && sql(`select has_function_privilege('xr_app', 'fo_compliance_erasure_names(uuid, uuid)', 'execute')`) === "f");
  const X = seed(A, "x.pf21dfo@example.com"), XL = seed(A, "xl.pf21dfo@example.com", false);
  sql(`insert into fo_lead_attribution (firm_id, lead_id, utm_source, click_id, landing_page, referrer_url) values ('${A}', '${X.lead}', 'Sample-utm', 'Sample-click', 'https://example.com/landing?who=x', 'https://example.com/ref')`);
  // Review M2: the merged-away record holds its own note, attribution and message event, which the job must clear too.
  sql(`insert into fo_note (id, firm_id, person_id, lead_id, visibility, by_actor, text) values (gen_random_uuid(), '${A}', '${XL.p}', '${XL.lead}', 'INTERNAL', 'seed', 'Sample loser note')`);
  sql(`insert into fo_lead_attribution (firm_id, lead_id, click_id) values ('${A}', '${XL.lead}', 'Sample-loser-click')`);
  sql(`update fo_person set merged_into_id = '${X.p}', merged_at = now() where id = '${XL.p}'`);   // merged after its own rows exist (a merged-away record takes no new rows)
  // R2-m2: the merged-away record's own identity-check-like kept row: a suppression of its old address counts for the survivor.
  sql(`insert into msg_suppression (id, firm_id, channel, reason, address, created_by) values (gen_random_uuid(), '${A}', 'EMAIL', 'UNSUBSCRIBE', 'xl.pf21dfo@example.com', 'seed:pf21d-fo')`);
  const mergeId = one(`insert into fo_dup_merge (id, firm_id, kind, survivor_id, loser_id, loser_snapshot, survivor_before, choices, automatic, at, by)
    values (gen_random_uuid(), '${A}', 'PERSON', '${X.p}', '${XL.p}', '{"loser": {"email": "xl.pf21dfo@example.com"}}', '{"email": "x.pf21dfo@example.com"}', '{}', false, now(), 'seed:pf21d-fo') returning id`);
  const outbox = one(`insert into msg_outbox (id, audience, firm_id, subject_kind, subject_id, channel, class, state, address, rendered_hash, created_at, updated_at)
    values (gen_random_uuid(), 'FIRM', '${A}', 'FO_PERSON', '${X.p}', 'EMAIL', 'TRANSACTIONAL', 'SENT', 'x.pf21dfo@example.com', repeat('b', 64), now(), now()) returning id`);
  const evKind = one(`select udt_name from information_schema.columns where table_name = 'msg_event' and column_name = 'kind'`);
  sql(`insert into msg_event (id, firm_id, outbox_id, kind, occurred_at, detail) values (gen_random_uuid(), '${A}', '${outbox}', enum_first(null::"${evKind}"), now(), '{"to": "x.pf21dfo@example.com"}')`);
  // FO-14 (Lead 11's ruling on #3701): a "Tell the client" message's words are the person's, cleared under the same narrow exception.
  sql(`insert into fo_client_update (firm_id, person_id, body, sent_by, state, request_key, request_hash) values ('${A}', '${X.p}', 'Sample words to the client', 'staff:pf21dfo', 'NOT_SENT', 'pf21dfo-update', repeat('d', 64))`);
  // FO-11 (d) (review I2 on L-11i): a WhatsApp message the person sent is cleared by the job under the same exception.
  sql(`insert into fo_wa_message (firm_id, person_id, wamid, phone_number_id, from_e164, kind, body, sent_at) values ('${A}', '${X.p}', 'wamid.pf21dfo', '106540352242922', '+14165550142', 'text', 'Sample WhatsApp words', now())`);
  const outboxL = one(`insert into msg_outbox (id, audience, firm_id, subject_kind, subject_id, channel, class, state, address, rendered_hash, created_at, updated_at)
    values (gen_random_uuid(), 'FIRM', '${A}', 'FO_PERSON', '${XL.p}', 'EMAIL', 'TRANSACTIONAL', 'SENT', 'xl.pf21dfo@example.com', repeat('c', 64), now(), now()) returning id`);
  sql(`insert into msg_event (id, firm_id, outbox_id, kind, occurred_at, detail) values (gen_random_uuid(), '${A}', '${outboxL}', enum_first(null::"${evKind}"), now(), '{"to": "xl.pf21dfo@example.com"}')`);
  // The exception's refusals, as the app (xr_app) in firm A: no claim, a forged claim, another person's or firm's claim, another column.
  const asApp = (firm: string, set: string, q: string) => { try { sql(`begin; set local role xr_app; select set_config('app.firm_id', '${firm}', true); ${set} ${q}; commit`); return "changed"; } catch (e) { return String((e as { stderr?: string }).stderr ?? e).split("\n")[0]; } };
  const noteSql = `update fo_note set text = 'Erased.' where person_id = '${X.p}'`;
  const O2 = seed(A, "o2.pf21dfo@example.com", false), rX = request(X.p), rOther = request(O2.p);
  const claimOf = (r: string) => one(`select to_char(erasing_since at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') from plat_data_request where id = '${r}'`);
  sql(`update plat_data_request set erasing_since = date_trunc('milliseconds', now()) where id in ('${rX}', '${rOther}')`);   // as the job's claim does
  const flags = (r: string, at: string) => `select set_config('pf21d.erasing', '${r}', true), set_config('pf21d.claim', '${at}', true);`;
  const refusals = {
    none: asApp(A, "", noteSql),
    forged: asApp(A, flags(uuid(), claimOf(rX)), noteSql),
    wrongClaim: asApp(A, flags(rX, "2026-01-01T00:00:00.000Z"), noteSql),
    otherPerson: asApp(A, flags(rOther, claimOf(rOther)), noteSql),
    otherColumn: asApp(A, flags(rX, claimOf(rX)), `update fo_note set text = 'Erased.', visibility = 'CLIENT_VISIBLE' where person_id = '${X.p}'`),
    otherWords: asApp(A, flags(rX, claimOf(rX)), `update fo_note set text = 'Something else' where person_id = '${X.p}'`),
    mergeOther: asApp(A, flags(rX, claimOf(rX)), `update fo_dup_merge set loser_snapshot = '{"erased": true}', survivor_before = '{"erased": true}', reason = 'x' where id = '${mergeId}'`),
    delete: asApp(A, flags(rX, claimOf(rX)), `delete from fo_note where person_id = '${X.p}'`),
    oneMsOff: asApp(A, flags(rX, new Date(Date.parse(claimOf(rX)) + 1).toISOString()), noteSql),   // review m6
    duringMerge: asApp(A, `${flags(rX, claimOf(rX))} select set_config('fo_dup.merging', 'on', true);`, noteSql),   // break m3
  };
  // Review M2: the same refusal set on the other three insert-only tables.
  const attrSql = `update fo_lead_attribution set click_id = null, landing_page = null, referrer_url = null, platform_lead_id = null, utm_source = null, utm_medium = null, utm_campaign = null, utm_term = null, utm_content = null where lead_id = '${X.lead}'`;
  const mergeSql = `update fo_dup_merge set loser_snapshot = '{"erased": true}', survivor_before = '{"erased": true}' where id = '${mergeId}'`;
  const eventSql = `update msg_event set detail = null where outbox_id = '${outbox}'`;
  const others: Record<string, string> = {};
  for (const [t, q] of [["attribution", attrSql], ["merge", mergeSql], ["event", eventSql]] as const) {
    others[`${t}:none`] = asApp(A, "", q); others[`${t}:forged`] = asApp(A, flags(uuid(), claimOf(rX)), q);
    others[`${t}:wrongClaim`] = asApp(A, flags(rX, "2026-01-01T00:00:00.000Z"), q); others[`${t}:otherPerson`] = asApp(A, flags(rOther, claimOf(rOther)), q);
  }
  others["attribution:otherColumn"] = asApp(A, flags(rX, claimOf(rX)), attrSql.replace("set click_id = null", "set click_id = null, ad_id = 'x'"));
  others["event:otherColumn"] = asApp(A, flags(rX, claimOf(rX)), eventSql.replace("set detail = null", "set detail = null, provider_event_id = 'x'"));
  const untouched = () => one(`select concat_ws('|', (select click_id from fo_lead_attribution where lead_id = '${X.lead}'), (select loser_snapshot::text from fo_dup_merge where id = '${mergeId}'), (select detail::text from msg_event where outbox_id = '${outbox}'))`);
  ok("PF-21d 2b-2 fail (review M2): attribution, merge snapshots and message events refuse the same updates without a claim, with a forged request, a wrong claim time, another person's claim or another column; nothing changed",
    Object.values(others).every((r) => r !== "changed") && untouched() === `Sample-click|{"loser": {"email": "xl.pf21dfo@example.com"}}|{"to": "x.pf21dfo@example.com"}`, others);
  const updSql = `update fo_client_update set body = 'Erased.' where person_id = '${X.p}'`;
  const upd: Record<string, string> = {
    none: asApp(A, "", updSql), forged: asApp(A, flags(uuid(), claimOf(rX)), updSql), wrongClaim: asApp(A, flags(rX, "2026-01-01T00:00:00.000Z"), updSql),
    otherPerson: asApp(A, flags(rOther, claimOf(rOther)), updSql), duringMerge: asApp(A, `${flags(rX, claimOf(rX))} select set_config('fo_dup.merging', 'on', true);`, updSql),
    otherColumn: asApp(A, flags(rX, claimOf(rX)), `update fo_client_update set body = 'Erased.', reason = 'x' where person_id = '${X.p}'`),
    otherWords: asApp(A, flags(rX, claimOf(rX)), `update fo_client_update set body = 'Something else' where person_id = '${X.p}'`),
    delete: asApp(A, flags(rX, claimOf(rX)), `delete from fo_client_update where person_id = '${X.p}'`),
  };
  // The table's owner may update every column, so here only the trigger's own rule refuses another column (review of the column grant).
  const asOwner = (q: string) => { try { sql(`begin; select set_config('app.firm_id', '${A}', true); ${flags(rX, claimOf(rX))} ${q}; commit`); return "changed"; } catch (e) { return String((e as { stderr?: string }).stderr ?? e).slice(0, 200); } };
  for (const [k, col] of [["ownerReason", "reason = 'x'"], ["ownerState", "state = 'ACCEPTED', outbox_id = gen_random_uuid()"], ["ownerCase", "case_id = gen_random_uuid()"], ["ownerSender", "sent_by = 'staff:other'"]] as const)
    upd[k] = asOwner(`update fo_client_update set body = 'Erased.', ${col} where person_id = '${X.p}'`);
  const updBody = () => one(`select body from fo_client_update where person_id = '${X.p}'`);
  ok("FO-14 fail (PF-21d's exception): a \"Tell the client\" message refuses the eraser's update without a claim, with a forged request, a wrong claim time, another person's claim, during a merge, another column (as the app, and as the table's owner past the column grant) or other words, and a delete; nothing changed",
    Object.values(upd).every((r) => r !== "changed") && updBody() === "Sample words to the client", upd);
  ok("FO-14 pass (PF-21d's exception): with this person's claim, the message's words alone become \"Erased.\" (rolled back here)",
    asApp(A, flags(rX, claimOf(rX)), `${updSql}; rollback; begin`) === "changed" && updBody() === "Sample words to the client");
  // Review M1: the other tables sharing msg_write_once keep their own refusal and error code (restrict_violation).
  const wording = asApp(A, "", `update msg_consent_wording set id = id where false or true`);
  ok("PF-21d 2b-2 fail (review M1): msg_consent_wording still refuses with its own words (write-once), never a missing-field error", /is write-once/.test(wording) && !/has no field/.test(wording), wording);
  ok("PF-21d 2b-2 fail: the insert-only rows refuse the eraser's update without a claim, with a forged request, a wrong claim time or 1 ms off, another person's claim, another column or other words, during a merge, and a delete; nothing changed",
    Object.values(refusals).every((r) => r !== "changed") && one(`select text from fo_note where person_id = '${X.p}'`) === "Sample note", refusals);
  asApp(B, flags(rX, claimOf(rX)), noteSql);
  ok("PF-21d 2b-2 fail: another firm's session with this claim changes nothing (the firm wall hides the rows; the definer also asks the session's firm)", one(`select text from fo_note where person_id = '${X.p}'`) === "Sample note");
  ok("PF-21d 2b-2 pass: with this person's claim, the same update of the note's words alone goes through (rolled back here)",
    asApp(A, flags(rX, claimOf(rX)), `${noteSql}; rollback; begin`) === "changed" && one(`select text from fo_note where person_id = '${X.p}'`) === "Sample note");
  sql(`update plat_data_request set erasing_since = null where id in ('${rX}', '${rOther}')`);
  // Through the job: the four insert-only tables cleared for the person and the record merged into them.
  const run2 = await job.run();
  const cleared = sql(`select concat_ws('|', (select string_agg(distinct text, ',') from fo_note where person_id = '${X.p}'),
      (select num_nonnulls(utm_source, click_id, landing_page, referrer_url) from fo_lead_attribution where lead_id = '${X.lead}'),
      (select loser_snapshot::text || survivor_before::text from fo_dup_merge where id = '${mergeId}'),
      (select coalesce(detail::text, 'null') from msg_event where outbox_id = '${outbox}'),
      (select coalesce(email, '-') from fo_person where id = '${XL.p}'))`);
  const xSteps = sql(`select string_agg(note, ' | ') from plat_data_request_event where request_id = '${rX}'`);
  ok("PF-21d 2b-2 pass: through the daily job, the person's notes read \"Erased.\", their lead's attribution words are null, the merge's snapshots are erased, their message's event detail is null, the merged-away record is anonymised",
    run2.partial.includes(rX) && cleared === `Erased.|0|{"erased": true}{"erased": true}|null|-` && /notes 2/.test(xSteps) && /lead attribution 2/.test(xSteps) && /merge recor/.test(xSteps), { cleared, run2, xSteps: xSteps.slice(0, 400) });   // the 300-character note may cut the end of the cleared list (R2-m3); the rows above are the proof
  ok("FO-14 pass (PF-21d's exception): through the daily job, the person's \"Tell the client\" message reads \"Erased.\" (its step comes after the 300-character note's end, so the words are read, not the note)",
    one(`select body from fo_client_update where person_id = '${X.p}'`) === "Erased.", one(`select body from fo_client_update where person_id = '${X.p}'`));
  ok("FO-11 pass (PF-21d's exception, review I2 on L-11i): through the daily job, the person's WhatsApp message reads \"Erased.\", every other column kept",
    one(`select concat_ws('|', body, wamid, from_e164, kind) from fo_wa_message where person_id = '${X.p}'`) === "Erased.|wamid.pf21dfo|+14165550142|text", one(`select concat_ws('|', body, wamid) from fo_wa_message where person_id = '${X.p}'`));
  ok("PF-21d 2b-2 pass: what stays kept is said (the messages' addresses, not yet erasable), and the insert-only rows are no longer counted as not yet erasable",
    /Kept \(not yet erasable\): message addresses \(whom each was sent to\) 2/.test(xSteps) && !/notes, attribution, merge and message records/.test(xSteps), xSteps.slice(0, 400));
  const loserRows = one(`select concat_ws('|', (select text from fo_note where person_id = '${XL.p}'), (select coalesce(click_id, 'null') from fo_lead_attribution where lead_id = '${XL.lead}'), (select coalesce(detail::text, 'null') from msg_event where outbox_id = '${outboxL}'))`);
  ok("PF-21d 2b-2 pass (review M2): the merged-away record's own note, attribution and message event are cleared too (the definer follows the merge)", loserRows === "Erased.|null|null", loserRows);
  ok("PF-21d 2b-2 pass (R2-m2): a kept row of the merged-away record (a suppression of its old address) is counted for the person", /do-not-contact address 2/.test(xSteps), xSteps.slice(0, 400));
  ok("PF-21d 2b-2 fail: another family member's notes in the same firm keep their words", one(`select text from fo_note where person_id = '${FAM.p}'`) === "Sample note");
  // The rollback, then the migration again (both apply cleanly; the definer goes and comes back).
  execFileSync(join(BIN, "psql"), [URL_, "-X", "-v", "ON_ERROR_STOP=1", "-q", "-f", join(MIG, NEW, "rollback.sql")], { stdio: ["ignore", "ignore", "pipe"] });
  const gone = sql(`select count(*) from pg_proc where proname = 'fo_compliance_erasure_names'`), refusedAgain = asApp(A, "", `update fo_note set text = 'x' where person_id = '${FAM.p}'`) !== "changed";
  execFileSync(join(BIN, "psql"), [URL_, "-X", "-v", "ON_ERROR_STOP=1", "-q", "-f", join(MIG, NEW, "migration.sql")], { stdio: ["ignore", "ignore", "pipe"] });
  ok("PF-21d 2b-2 pass: the rollback removes the definer and keeps the rows insert-only; the migration applies again after it",
    gone === "0" && refusedAgain && sql(`select count(*) from pg_proc where proname = 'fo_compliance_erasure_names'`) === "1");

  // ------------------------------------------------------------------------------------------------ PF-21m: the person's mail, by the export's rule
  // personMailScope (platform/messages/person-mail.ts) is the one answer to "which mail is this person's"; the eraser counts
  // with it once across the lineage. Each line a pass and a fail; a person seeded with nothing else kept (seed(…, false)).
  const mbox = (firm: string) => one(`insert into msg_mailbox (id, firm_id, provider, address, connected_by, updated_at) values (gen_random_uuid(), '${firm}', 'GOOGLE', 'info.pf21m@firm.example', 'seed:pf21m', now()) returning id`);
  const MBA = mbox(A), MBB = mbox(B);
  let mailN = 0;
  /** One email in a firm's mailbox; filed to `filed` (any record id) or unfiled when null. */
  const mail = (firm: string, filed: string | null, from: string, to: string[] = ["info.pf21m@firm.example"], cc: string[] = []) => one(`insert into msg_email
      (id, firm_id, mailbox_id, direction, provider_message_id, thread_key, from_address, to_addresses, cc_addresses, subject, sent_at, filed_kind, filed_id, filed_by, filed_at)
      values (gen_random_uuid(), '${firm}', '${firm === A ? MBA : MBB}', 'INBOUND', 'pf21m-${++mailN}', 'pf21m-${mailN}', '${from}', array[${to.map((t) => `'${t}'`).join(",")}]::text[],
      array[${cc.map((t) => `'${t}'`).join(",")}]::text[], 'Sample mail ${mailN}', now(), ${filed ? "'fo-record'" : "null"}, ${filed ? `'${filed}'` : "null"}, ${filed ? "'STAFF'" : "null"}, ${filed ? "now()" : "null"}) returning id`);
  const link = (firm: string, record: string, address: string) => sql(`insert into msg_address_link (id, firm_id, address, record_kind, record_id, created_by) values (gen_random_uuid(), '${firm}', '${address}', 'fo-record', '${record}', 'seed:pf21m')`);
  const prospectOf = (p: string) => one(`select id from fo_prospect where subject_person_id = '${p}'`);
  const filedMail = (r: { outcome: string; note: string }, n: number) => r.outcome === "KEPT" && new RegExp(`filed mail ${n}(?![0-9])`).test(r.note);
  const eraseNew = (p: string) => erase({ requestId: uuid(), firmId: A, personId: p });

  // leads
  const ML = seed(A, "ml.pf21m@example.com", false), MLF = seed(A, "mlf.pf21m@example.com", false), ML2 = seed(A, "ml2.pf21m@example.com", false);
  mail(A, ML.lead, "someone.pf21m@example.com"); mail(A, MLF.lead, "someone.pf21m@example.com");
  const mlRun = await eraseNew(ML.p);
  ok("PF-21m pass (leads): an email filed to the person's lead is counted as filed mail 1; the request ends HELD / partial with \"filed mail\" named", filedMail(mlRun, 1), mlRun);
  const ml2Run = await eraseNew(ML2.p);
  ok("PF-21m fail (leads): an email filed to a family member's lead is not counted; with nothing else kept the outcome is ERASED", ml2Run.outcome === "ERASED", ml2Run);
  const mlAgain = await eraseNew(ML.p);
  ok("PF-21m pass (second run): the mail is still held, so a second run reads KEPT filed mail 1 again, never ERASED", filedMail(mlAgain, 1), mlAgain);

  // prospects
  const MP = seed(A, "mp.pf21m@example.com", false), MPO = seed(A, "mpo.pf21m@example.com", false), MP2 = seed(A, "mp2.pf21m@example.com", false);
  mail(A, prospectOf(MP.p), "someone.pf21m@example.com"); link(A, prospectOf(MP.p), "mp.alt.pf21m@example.com");
  mail(A, prospectOf(MPO.p), "someone.pf21m@example.com"); link(A, prospectOf(MPO.p), "mpo.alt.pf21m@example.com");
  const mpRun = await eraseNew(MP.p), mp2Run = await eraseNew(MP2.p);
  ok("PF-21m pass (prospects): an email and an address link filed to the prospect whose subject is the person are counted (filed mail 2)", filedMail(mpRun, 2), mpRun);
  ok("PF-21m fail (prospects): an email and a link filed to another person's prospect are not counted (ERASED)", mp2Run.outcome === "ERASED", mp2Run);

  // a shared company prospect (break B1 on #4565, the same rule as the export)
  const corpOf = (contacts: string[], primary: string, k: string) => {
    const co = uuid(), owner_ = seed(A, `corp${k}.owner.pf21m@example.com`, false);
    sql(`insert into fo_company (id, firm_id, operating_name, normalised_name, created_by, updated_at) values ('${co}', '${A}', 'Acme ${k}', 'acme ${k}', 'seed:pf21m', now())`);
    for (const who of contacts) sql(`insert into fo_company_contact (firm_id, company_id, person_id, role, created_by) values ('${A}', '${co}', '${who}', 'HR', 'seed:pf21m')`);
    return one(`insert into fo_prospect (firm_id, lead_id, type, stage_id, subject_company_id, primary_contact_person_id, currency, created_by, updated_at)
      values ('${A}', '${owner_.lead}', 'CORPORATE', (select id from fo_stage where firm_id = '${A}' and pipeline = 'CORPORATE' and kind = 'ACTIVE' order by sort_order limit 1), '${co}', '${primary}', 'CAD', 'seed:pf21m', now()) returning id`);
  };
  const MC = seed(A, "mc.pf21m@example.com", false), MCO = seed(A, "mco.pf21m@example.com", false);
  const corp1 = corpOf([MC.p, MCO.p], MC.p, "one");
  mail(A, corp1, "mc.pf21m@example.com"); mail(A, corp1, "info.pf21m@firm.example", ["someone@acme.example"], ["mc.pf21m@example.com"]);
  mail(A, corp1, "mco.pf21m@example.com"); link(A, corp1, "mco.pf21m@example.com"); link(A, corp1, "mc.pf21m@example.com");
  const mcRun = await eraseNew(MC.p);
  ok("PF-21m pass (shared company prospect): on a CORPORATE prospect where the person is a contact, the email from and the email cc one of their own addresses, and the link of their address, are counted (filed mail 3)", filedMail(mcRun, 3), mcRun);
  const MC2 = seed(A, "mc2.pf21m@example.com", false), MCO2 = seed(A, "mco2.pf21m@example.com", false);
  const corp2 = corpOf([MC2.p, MCO2.p], MC2.p, "two");
  mail(A, corp2, "mco2.pf21m@example.com"); link(A, corp2, "mco2.pf21m@example.com");
  sql(`update fo_prospect set primary_contact_person_id = '${MCO2.p}' where id = '${corp2}'`);
  const mc2Run = await eraseNew(MC2.p);
  ok("PF-21m fail (shared company prospect): another contact's email and link on the same prospect, with none of the person's addresses, are not counted: ERASED, also after the primary contact moved to that other contact", mc2Run.outcome === "ERASED", mc2Run);
  const MC3 = seed(A, "mc3.pf21m@example.com", false), MCO3 = seed(A, "mco3.pf21m@example.com", false);
  const corp3 = corpOf([MC3.p, MCO3.p], MC3.p, "three");
  mail(A, corp3, "mco3.pf21m@example.com");
  const mc3Run = await eraseNew(MC3.p);
  ok("PF-21m fail (shared company prospect): while the person is still primary contact, another contact's email is not counted either (ERASED)", mc3Run.outcome === "ERASED", mc3Run);

  // unmatched: suggestions naming a lead or prospect of the person
  const MU = seed(A, "mu.pf21m@example.com", false), MUO = seed(A, "muo.pf21m@example.com", false), MU2 = seed(A, "mu2.pf21m@example.com", false);
  const unmatched = (record: string) => sql(`insert into msg_unmatched (id, firm_id, email_id, suggestions) values (gen_random_uuid(), '${A}', '${mail(A, null, "stranger.pf21m@example.com")}', jsonb_build_array(jsonb_build_object('kind', 'fo-prospect', 'id', '${record}')))`);
  unmatched(prospectOf(MU.p)); unmatched(prospectOf(MUO.p));
  const muRun = await eraseNew(MU.p), mu2Run = await eraseNew(MU2.p);
  ok("PF-21m pass (unmatched): an unmatched row whose suggestions name the person's prospect is counted (filed mail 1)", filedMail(muRun, 1), muRun);
  ok("PF-21m fail (unmatched): one naming another person's prospect is not counted (ERASED)", mu2Run.outcome === "ERASED", mu2Run);

  // lineage: counted once across the person and their merged records
  const MS = seed(A, "ms.pf21m@example.com", false), MSL = seed(A, "msl.pf21m@example.com", false);
  sql(`update fo_person set merged_into_id = '${MS.p}', merged_at = now() where id = '${MSL.p}'`);
  mail(A, MSL.lead, "someone.pf21m@example.com");
  const msRun = await eraseNew(MS.p);
  ok("PF-21m pass and fail (lineage): an email filed to the lead of a record merged into the person is counted once: filed mail 1, never 2 (a count per lineage record)", filedMail(msRun, 1), msRun);

  // firm: firm B's mail never counts for firm A's person with the same address
  const MF = seed(A, "mf.pf21m@example.com", false), MFB = seed(B, "mf.pf21m@example.com", false);
  mail(B, MFB.lead, "mf.pf21m@example.com"); link(B, MFB.lead, "mf.pf21m@example.com");
  const mfRun = await eraseNew(MF.p);
  ok("PF-21m fail (firm): an email filed in firm B to the lead of firm B's person with the same address is never counted for firm A's person (ERASED)", mfRun.outcome === "ERASED", mfRun);

  // Review I1, break M1: the person's address that matched shared-prospect mail is on their record only (no link), and the
  // first run nulls it. A re-run of the request and a new request on the same person still read KEPT, never NOTHING.
  const MR = seed(A, "mr.pf21m@example.com", false), MRO = seed(A, "mro.pf21m@example.com", false);
  const corpR = corpOf([MR.p, MRO.p], MRO.p, "rerun");
  mail(A, corpR, "mr.pf21m@example.com");
  const mrOrder = { requestId: uuid(), firmId: A, personId: MR.p };
  const mr1 = await erase(mrOrder), mr2 = await erase(mrOrder), mr3 = await eraseNew(MR.p);
  ok("PF-21m pass (review I1, break M1): mail on a shared company prospect from the address on the person's record only: the first run, a re-run and a new request each read KEPT filed mail 1, never NOTHING",
    filedMail(mr1, 1) && filedMail(mr2, 1) && filedMail(mr3, 1), { mr1, mr2, mr3 });

  // Review round 2 I1, break round 2 R2-M1: staff give the erased record a new email; a new request still reads KEPT.
  const MN = seed(A, "mn.pf21m@example.com", false), MNO = seed(A, "mno.pf21m@example.com", false);
  const corpN = corpOf([MN.p, MNO.p], MNO.p, "newmail");
  mail(A, corpN, "mn.pf21m@example.com");
  const mn1 = await eraseNew(MN.p);
  sql(`update fo_person set email = 'mn.new.pf21m@example.com' where id = '${MN.p}'`);
  const mn2 = await eraseNew(MN.p);
  ok("PF-21m pass (review round 2 I1, break R2-M1): after staff give the erased record a new email, a new request still reads KEPT filed mail 1, never ERASED",
    filedMail(mn1, 1) && filedMail(mn2, 1), { mn1, mn2 });

  // Break M2: an unmatched row counts only while its email is still unfiled; once filed it is counted where it was filed.
  const MM = seed(A, "mm.pf21m@example.com", false), MMF = seed(A, "mmf.pf21m@example.com", false), MM2 = seed(A, "mm2.pf21m@example.com", false);
  const both = (filedTo: string, ids: string[]) => { const em = mail(A, filedTo, "stranger.pf21m@example.com");
    sql(`insert into msg_unmatched (id, firm_id, email_id, suggestions, state, resolved_by, resolved_at) values (gen_random_uuid(), '${A}', '${em}', '[${ids.map((i) => `{"kind": "fo-prospect", "id": "${i}"}`).join(",")}]'::jsonb, 'LINKED', 'seed:pf21m', now())`); };
  both(prospectOf(MMF.p), [prospectOf(MM.p), prospectOf(MMF.p)]);
  const mmRun = await eraseNew(MM.p);
  ok("PF-21m fail (break M2): an unmatched row resolved and filed to a family member's prospect, whose suggestions also named the person's, is not counted for the person (ERASED)", mmRun.outcome === "ERASED", mmRun);
  both(prospectOf(MM2.p), [prospectOf(MM2.p)]);
  const mm2Run = await eraseNew(MM2.p);
  ok("PF-21m pass (break M2): an unmatched row resolved and filed to the person's own prospect is counted once (filed mail 1, never 2)", filedMail(mm2Run, 1), mm2Run);
  // Break m1: a suggestion id written in upper case still names the person's record.
  const MCASE = seed(A, "mcase.pf21m@example.com", false);
  sql(`insert into msg_unmatched (id, firm_id, email_id, suggestions) values (gen_random_uuid(), '${A}', '${mail(A, null, "stranger.pf21m@example.com")}', jsonb_build_array(jsonb_build_object('kind', 'fo-prospect', 'id', upper('${prospectOf(MCASE.p)}'))))`);
  const mcaseRun = await eraseNew(MCASE.p);
  ok("PF-21m pass (break m1): an unmatched suggestion naming the person's prospect in upper case is counted (filed mail 1)", filedMail(mcaseRun, 1), mcaseRun);

  // one rule: the export and the eraser read the same helper
  const src = (f: string) => readFileSync(join(STUDIO, "api", "src", f), "utf8");
  ok("PF-21m pass (one rule): the export's messages section and the eraser both call personMailScope, and the export keeps no copy of the rule",
    /personMailScope\(tx, s\.firmId, s\.records\)/.test(src("platform/person-export/messages.ts")) && /personMailScope\(tx, order\.firmId/.test(src("front-office/erase/eraser.ts"))
      && !/\b(foPerson|foLead|foProspect|foCompanyContact|fo_person|fo_lead|fo_prospect|fo_company_contact)\b/.test(src("platform/person-export/messages.ts")));   // review N2: no front-office read at all

  // ------------------------------------------------------------------------------------------------ PF-26u: unfiled mail carrying the person's address
  // The eraser counts every unfiled email from, to or cc any of the person's own addresses, the shared-address and the
  // personal-mailbox ones included (the export leaves those out; the erasure never claims done while they are held).
  const MBP = one(`insert into msg_mailbox (id, firm_id, owner_staff_id, provider, address, connected_by, updated_at) values (gen_random_uuid(), '${A}', '${hostId}', 'GOOGLE', 'staff.pf26u@firm.example', 'seed:pf26u', now()) returning id`);
  const UO = seed(A, "uo.pf26u@example.com", false);
  mail(A, null, "info.pf21m@firm.example", ["someone.pf26u@example.com"], ["uo.pf26u@example.com"]);
  const uoRun = await eraseNew(UO.p);
  ok("PF-26u pass (eraser): an unfiled email cc'ing the person's own address is counted in filed mail (KEPT, HELD / partial)", filedMail(uoRun, 1), uoRun);
  const US = seed(A, "home.pf26u@example.com", false);
  seed(A, "home.pf26u@example.com", false);   // a spouse's record with the same address
  mail(A, null, "home.pf26u@example.com");
  const usRun = await eraseNew(US.p);
  ok("PF-26u pass (eraser): an unfiled email from an address a spouse's record also holds is counted (KEPT filed mail 1)", filedMail(usRun, 1), usRun);
  const UP = seed(A, "up.pf26u@example.com", false);
  one(`insert into msg_email (id, firm_id, mailbox_id, direction, provider_message_id, thread_key, from_address, to_addresses, subject, sent_at)
    values (gen_random_uuid(), '${A}', '${MBP}', 'INBOUND', 'pf26u-personal', 'pf26u-personal', 'up.pf26u@example.com', array['staff.pf26u@firm.example'], 'Sample personal', now()) returning id`);
  const upRun = await eraseNew(UP.p);
  ok("PF-26u pass (eraser): an unfiled email from the person's address in a staff member's own mailbox is counted (KEPT filed mail 1)", filedMail(upRun, 1), upRun);
  const UN = seed(A, "un.pf26u@example.com", false);
  mail(A, null, "stranger.pf26u@example.com", ["info.pf21m@firm.example"], ["someone.pf26u@example.com"]);
  const unRun = await eraseNew(UN.p);
  ok("PF-26u fail (eraser): an unfiled email carrying none of the person's addresses, with no suggestion of them, is not counted: ERASED", unRun.outcome === "ERASED", unRun);
  const UM = seed(A, "um.pf26u@example.com", false);
  const umMail = mail(A, null, "um.pf26u@example.com");
  sql(`insert into msg_unmatched (id, firm_id, email_id, suggestions) values (gen_random_uuid(), '${A}', '${umMail}', jsonb_build_array(jsonb_build_object('kind', 'fo-person', 'id', '${UM.p}')))`);
  const umRun = await eraseNew(UM.p);
  ok("PF-26u pass (eraser): an unfiled email from the person's address that also has an Unmatched row suggesting them is counted once (filed mail 1, never 2)", filedMail(umRun, 1), umRun);
  // Break round 1 M2 on PF-26u: a new request after the first run nulled the address still finds the unfiled mail from it,
  // through the address the firm sent the person messages at (msg_outbox keeps it).
  const UR = seed(A, "ur.pf26u@example.com", false);
  sql(`insert into msg_outbox (id, firm_id, subject_kind, subject_id, channel, address, rendered_hash, class, updated_at) values (gen_random_uuid(), '${A}', 'FO_PERSON', '${UR.p}', 'EMAIL', 'ur.pf26u@example.com', repeat('a', 64), 'TRANSACTIONAL', now())`);
  mail(A, null, "ur.pf26u@example.com");
  const ur1 = await eraseNew(UR.p), ur2 = await eraseNew(UR.p);
  ok("PF-26u pass (break M2): unfiled mail from the person's address is counted on the first run and on a new request after the address was nulled (filed mail 1 both)",
    filedMail(ur1, 1) && filedMail(ur2, 1), { ur1, ur2 });
  // Break round 1 M1 on PF-26u: a person record carrying the firm's own mailbox address is never held by every unfiled email to it.
  const UBOX = seed(A, "info.pf21m@firm.example", false), uboxRun = await eraseNew(UBOX.p);
  ok("PF-26u fail (break M1): a person record carrying the firm mailbox's address is not held by the unfiled mail to that mailbox (ERASED)", uboxRun.outcome === "ERASED", uboxRun);
  // Review round 2 I1, break round 2 N2: after the first run nulls a firm-mailbox address on the record, the kept message
  // address to it never makes every unfiled email to the firm's mailbox the person's on a new request.
  const UBOX2 = seed(A, "info.pf21m@firm.example", false);
  sql(`insert into msg_outbox (id, firm_id, subject_kind, subject_id, channel, address, rendered_hash, class, updated_at) values (gen_random_uuid(), '${A}', 'FO_PERSON', '${UBOX2.p}', 'EMAIL', 'info.pf21m@firm.example', repeat('a', 64), 'TRANSACTIONAL', now())`);
  const ub1 = await eraseNew(UBOX2.p), ub2 = await eraseNew(UBOX2.p);
  ok("PF-26u fail (review round 2 I1, break round 2 N2): a record carrying the firm mailbox's address, messaged there: neither the first run nor a new request counts the mailbox's unfiled mail as theirs",
    !/filed mail/.test(ub1.note) && !/filed mail/.test(ub2.note), { ub1, ub2 });
  // Break round 2 N1: a staff member's own mailbox address on their client record still finds their unfiled mail.
  const USTAFF = seed(A, "staff.pf26u@firm.example", false);
  mail(A, null, "staff.pf26u@firm.example");
  const ustaffRun = await eraseNew(USTAFF.p);
  ok("PF-26u pass (break round 2 N1): a staff member's own mailbox address on their client record still counts the unfiled mail from it (KEPT filed mail, never ERASED)",
    ustaffRun.outcome === "KEPT" && /filed mail [1-9]/.test(ustaffRun.note), ustaffRun);
} catch (e) {
  ok("PF-21d 2b: the check ran to the end", false, String((e as { stderr?: unknown }).stderr ?? e).slice(0, 800));
} finally {
  await app.$disconnect().catch(() => undefined);
  await owner.$disconnect().catch(() => undefined);
  execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", DB]);
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
