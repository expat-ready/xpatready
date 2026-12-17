// SA5-CASE-FIELDS (CR-620; SA-5-12, -20, -67, -112; AG12-D30): case messages fill dates in the firm's zone, amounts as
// money, every outstanding document, and the case number in the subject. Each Done-when line with a pass and a fail:
//   D1 fixed clock 2026-12-13 06:30 UTC, a firm in America/Vancouver: "today" renders 12 December 2026 (the previous
//      day's date, in words); fail: the same moment read in UTC is the 13th, so the zone is what moved it. The row says
//      07:30 UTC; British Columbia keeps daylight time all year from November 2026 (IANA tz 2026e, the runtime's own
//      data: America/Vancouver is UTC-7, so 07:30 UTC is 00:30 on the 13th there). 06:30 UTC is the 12th under either
//      offset (22:30 PST, 23:30 PDT), so the check holds whichever tz data a runner has (challenge in the PR body);
//   D2 an amount 1234.5 CAD renders "CAD 1,234.50"; fail: a currency that is not a code, or no number, is missing;
//   D3 a case with 7 outstanding documents (of 9 lines) renders 7 lines, through the case provider and the preview with
//      that real case; fail: a case with none shows the field missing (never blank);
//   D4 a subject "Documents needed" sent from a case sends as "Documents needed – C-2026-00012" (the real send path and
//      the fake alike); a reply keeps one number; a lead email gets none; fail: a 200-character subject still ends with
//      the number and stays within 200;
//   D5 an unknown field in a case template is refused at publish, named; fail: a case field in a lead template too;
//   D6 the case preview reads only a case in the person's scope (case-access.ts): pass in scope; fail: no case key, or
//      another firm, is 404 and lists nothing; a lead id on a case message is refused on its field.
// One scratch database with every migration and the Sample firms; the real send path (PF-19b) on a fake clock and fake
// jobs; files in a scratch folder. No server, no browser, no model call (US$0). Removed at the end.
//   tsx studio/tests/check_sa5_case_fields.ts
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { HttpException } from "@nestjs/common";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { fakeAlerts } from "../ports/alert.ts";
import { FakeClock } from "../ports/clock.ts";
import { fakeConsent } from "../ports/consent.ts";
import { fakeJobs } from "../ports/jobs.ts";
import { fakeMessages, withCaseNumber, type MessageSend } from "../ports/messages.ts";
import { LINE_STATES } from "../contracts/documents.ts";
import { OPEN_LINE_STATES } from "../engine/runtime/still-needed.ts";

const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations");
const BIN = ["/opt/homebrew/opt/postgresql@18/bin", "/usr/lib/postgresql/18/bin"].find((b) => existsSync(join(b, "psql"))) ?? "";
const PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_sa5cf_${process.pid}`, URL = `postgresql://xr_studio@127.0.0.1:54329/${DB}`, WORK = join(STUDIO, "var", `sa5cf-${process.pid}`);
let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 600)}` : ""}`); };
const sql = (q: string) => execFileSync(join(BIN, "psql"), [URL, "-X", "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8" }).trim();
const failOf = async (e: () => unknown): Promise<{ status: number | string; body?: Record<string, unknown> }> => {
  try { await e(); return { status: 200 }; } catch (x) { return x instanceof HttpException ? { status: x.getStatus(), body: x.getResponse() as Record<string, unknown> } : { status: String(x) }; }
};

execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", DB]); execFileSync(join(BIN, "createdb"), [...PG, DB]);
for (const d of readdirSync(MIG).filter((x) => /^\d{14}_/.test(x)).sort()) execFileSync(join(BIN, "psql"), [URL, "-v", "ON_ERROR_STOP=1", "-q", "-f", join(MIG, d, "migration.sql")], { stdio: ["ignore", "ignore", "pipe"] });
process.env.DATABASE_URL = URL;
const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: URL, options: "-c TimeZone=UTC" }) });
try {
  const { seedSampleFirms } = await import("../api/src/platform/seed-sample-firms.ts");
  const { LocalFiles } = await import("../api/src/front-office/files.ts");
  const { auditEvent } = await import("../api/src/platform/audit/audit-event.ts");
  const { ConsentStore } = await import("../api/src/platform/messages/consent/consent-store.ts");
  const { localEmail } = await import("../api/src/platform/messages/channels/email/local.ts");
  const { channelsOf } = await import("../api/src/platform/messages/send/channels.ts");
  const { Messages } = await import("../api/src/platform/messages/send/messages.ts");
  const { FIELDS, kindOf } = await import("../api/src/platform/messages/templates/registry.ts");
  const { formatValue, TemplatesService } = await import("../api/src/platform/messages/templates/templates.ts");
  const { CaseTemplateRecords, openLines } = await import("../api/src/case-template-records.ts");

  await seedSampleFirms(db);
  const A = sql(`select id from platform_firm where key='sample-firm'`), B = sql(`select id from platform_firm where key='sample-solo'`);
  sql(`insert into platform_firm_setting (firm_id, key, value, changed_by) values ('${A}', 'platform.time_zone', '"America/Vancouver"', 'seed:sa5cf')
    on conflict (firm_id, key) do update set value = excluded.value`);
  const staffA = sql(`select id from platform_staff where firm_id = '${A}' order by id limit 1`), staffB = sql(`select id from platform_staff where firm_id = '${B}' order by id limit 1`);
  const KEYS = ["agent/template:list", "agent/template:show", "agent/template:preview", "agent/template:edit", "agent/template:publish", "agent/case:view.all", "agent/prospect:show"];
  const ctx = (firmId: string, staffId: string, keys = KEYS) => ({ staffId, firmId, firmKey: "", roles: [], keys, duties: [], authTime: 0, via: "local" as const });
  const owner = ctx(A, staffA), noCases = ctx(A, staffA, KEYS.filter((k) => !k.startsWith("agent/case:"))), other = ctx(B, staffB);

  // Two real cases of firm A (the A24-1 numbers given): C-2026-00012 with 9 checklist lines, 7 still asked; C-2026-00013 none.
  const WS = randomUUID();
  sql(`insert into fo_sales_setup (firm_id) values ('${A}') on conflict do nothing`);
  sql(`insert into workspace (id, key, label) values ('${WS}', 'sa5cf-${WS.slice(0, 8)}', 'SA5-CASE-FIELDS (Sample)')`);
  const PERSON = sql(`insert into fo_person (id, firm_id, given_names, family_name, email, created_by, updated_at) values (gen_random_uuid(), '${A}', 'Amira', 'Haddad', 'sa5cf.client@example.org', 'seed:sa5cf', now()) returning id`);
  const realCase = (n: number) => { const id = randomUUID(), client = randomUUID();
    sql(`set session_replication_role = replica;
      insert into case_client (id, workspace_id, firm_key, firm_id, client_number, display_name, display_kind, fo_person_id, created_by) values ('${client}', '${WS}', 'sample-firm', '${A}', ${n}, 'Amira Haddad (Sample)', 'PERSON', '${PERSON}', 'seed:sa5cf');
      insert into runtime_case (id, workspace_id, combination_id, client_actor_id, created_by, case_number, firm_key, firm_id, client_id, status) values ('${id}', '${WS}', '${randomUUID()}', 'user-P', 'user-O', 'C-2026-${String(n).padStart(5, "0")}', 'sample-firm', '${A}', '${client}', 'OPEN')`);
    return id; };
  const C12 = realCase(12), C13 = realCase(13);
  // The checklist as CaseChecklists.peopleLines reads it: two people, 9 lines, 7 requested or sent back (2 done or waived).
  const people = [
    { label: "Amira Haddad", lines: [["Passport (all pages)", "requested"], ["IELTS result", "rejected"], ["Birth certificate", "requested"], ["Police certificate", "requested"], ["Bank statements", "approved"], ["Photo", "requested"]].map(([label, state]) => ({ label, state })) },
    { label: "Sami Haddad", lines: [["Passport (all pages)", "requested"], ["Marriage certificate", "requested"], ["Medical exam", "waived"]].map(([label, state]) => ({ label, state })) },
  ];
  const records = new CaseTemplateRecords(db, async (id) => (id === C12 ? openLines(people) : []));
  const clock = new FakeClock(new Date("2026-12-13T06:30:00Z"));
  const leadSource = { find: async () => [], values: async () => ({ label: "", language: null, values: {} }) };
  const svc = new TemplatesService(db, leadSource, records, clock);
  const KEY = "case.documents.needed", kind = kindOf(KEY)!;
  const valueOf = (parts: readonly object[], f: string) => (parts.find((p) => "field" in p && p.field === f) as { value?: string | null } | undefined)?.value;

  // ------------------------------------------------------------------------------------------- D1 today in the firm's zone
  const p1 = await svc.preview(owner, KEY, { subject: kind.starter.subject, body: "As of {{ today }}." });
  ok("D1 pass: at 06:30 UTC on 13 Dec, a firm in America/Vancouver previews {{ today }} as the previous day's date in words, 12 December 2026",
    valueOf(p1.body, "today") === "12 December 2026" && FIELDS.case.find((f) => f.key === "today")?.kind === "date", p1.body);
  ok("D1 fail: the same moment in UTC is 13 December 2026 (the zone, not the clock, moves the day); a calendar date is never moved",
    formatValue("date", { at: clock.now() }, "UTC") === "13 December 2026" && formatValue("date", { date: "2026-12-12" }, "Pacific/Kiritimati") === "12 December 2026" && formatValue("date", "2026-02-30", "UTC") === null);

  // ------------------------------------------------------------------------------------------- D2 money
  ok("D2 pass: an amount 1234.5 CAD renders \"CAD 1,234.50\" (and 1000000 USD \"USD 1,000,000.00\")",
    formatValue("money", { amount: 1234.5, currency: "CAD" }, "America/Vancouver") === "CAD 1,234.50" && formatValue("money", { amount: 1e6, currency: "USD" }, "UTC") === "USD 1,000,000.00",
    [formatValue("money", { amount: 1234.5, currency: "CAD" }, "UTC")]);
  ok("D2 fail: a currency that is not a code, a missing amount or a plain number is missing (null), never a guess",
    formatValue("money", { amount: 1234.5, currency: "cad" }, "UTC") === null && formatValue("money", { amount: Number.NaN, currency: "CAD" }, "UTC") === null && formatValue("money", "1234.5", "UTC") === null);

  // ------------------------------------------------------------------------------------------- D3 every outstanding document
  const v12 = await records.values(owner, C12);
  const p3 = await svc.preview(owner, KEY, { subject: kind.starter.subject, body: kind.starter.body, caseId: C12 });
  const docs = valueOf(p3.body, "outstanding_documents") ?? "";
  ok("D3 pass: a case with 7 outstanding documents (of 9 lines) renders 7 lines in the preview with that real case, each person's named",
    (v12.values.outstanding_documents as string[]).length === 7 && docs.split("\n").length === 7 && docs.includes("Passport (all pages) (Sami Haddad)") && !docs.includes("Bank statements") && !docs.includes("Medical exam")
    && p3.record.label === "Amira Haddad (Sample) (C-2026-00012)" && !p3.record.sample && valueOf(p3.body, "client_first_name") === "Amira" && p3.missing.length === 0 && p3.unknown.length === 0, { docs, p3: p3.record, missing: p3.missing });
  const p3b = await svc.preview(owner, KEY, { subject: kind.starter.subject, body: kind.starter.body, caseId: C13 });
  ok("D3 fail: a case with no outstanding document shows the field missing (marked, never blank: a message with it is not sent)",
    valueOf(p3b.body, "outstanding_documents") === null && p3b.missing.includes("Outstanding documents"), p3b.missing);

  // ------------------------------------------------------------------------------------------- D4 the case number in the subject
  await db.msgFirm.upsert({ where: { firmId: A }, create: { firmId: A }, update: {} });
  const tpl = await db.msgTemplate.create({ data: { firmId: A, owner: "FIRM", key: KEY, kind: "library", channel: "EMAIL", language: "en" } });
  await db.msgTemplateVersion.create({ data: { firmId: A, templateId: tpl.id, version: 1, subject: "Documents needed", body: "Dear {{ client_first_name }}", publishedBy: "seed:sa5cf" } });
  const jobs = fakeJobs(clock), files = new LocalFiles(join(WORK, "files"));
  const messages = new Messages({ db, consent: new ConsentStore(auditEvent, clock), files, jobs, alerts: () => fakeAlerts(), channels: channelsOf([["EMAIL", localEmail]]), clock });
  const fake = fakeMessages({ consent: fakeConsent({ now: () => clock.now() }), senders: { [A.toLowerCase()]: { name: "Sample firm", replyTo: "office@example.org" } }, templates: { [KEY]: { subject: "Documents needed", body: "Dear {{ client_first_name }}" } } });
  const base = (o: Partial<MessageSend>): MessageSend => ({ firmId: A, channel: "EMAIL", class: "TRANSACTIONAL", address: `sa5cf.${randomUUID().slice(0, 6)}@example.com`, content: { subject: "x", text: "y" }, idempotencyKey: randomUUID(), ...o });
  const real = async (m: MessageSend) => { const r = await db.$transaction((t) => messages.send(t, m)); return (await messages.storedWords(A, r.outboxId))?.subject; };
  const faked = async (m: MessageSend) => { const r = await fake.send(null, m); return fake.outbox.find((x) => x.outboxId === r.outboxId)?.rendered.subject; };
  for (const [name, send] of [["Messages", real], ["fakeMessages", faked]] as const) {
    const fromCase = await send(base({ content: { templateKey: KEY, values: { client_first_name: "Amira" }, language: "en" }, caseNumber: "C-2026-00012" }));
    const reply = await send(base({ content: { subject: "Re: Documents needed – C-2026-00012", text: "Thank you." }, caseNumber: "C-2026-00012" }));
    const lead = await send(base({ content: { subject: "Thank you for contacting Sample firm", text: "We have your enquiry." } }));
    ok(`D4 pass (${name}): "Documents needed" from a case sends as "Documents needed – C-2026-00012"; a reply keeps one number; a lead email gets none`,
      fromCase === "Documents needed – C-2026-00012" && reply === "Re: Documents needed – C-2026-00012" && lead === "Thank you for contacting Sample firm", { fromCase, reply, lead });
    const long = await send(base({ content: { subject: "a".repeat(200), text: "y" }, caseNumber: "C-2026-00012" }));
    const bad = await failOf(() => send(base({ caseNumber: "2026-12" })));
    ok(`D4 fail (${name}): a 200-character subject still ends with the number, within 200; a send naming no real case number is refused`,
      !!long && long.length === 200 && long.endsWith(" – C-2026-00012") && bad.status !== 200, { len: long?.length, bad: bad.status });
  }
  ok("D4: the one rule (withCaseNumber) adds nothing twice and nothing without a case",
    withCaseNumber("Fwd: Re: Documents needed – C-2026-00012", "C-2026-00012").match(/C-2026-00012/g)?.length === 1 && withCaseNumber("Hello", undefined) === "Hello");

  // ------------------------------------------------------------------------------------------- D5 unknown field refused at publish
  const r5 = await failOf(() => svc.publish(owner, KEY, { subject: "Documents needed", body: "Dear {{ lead_first_name }}, {{ case_number }}", baseVersion: 1 }));
  ok("D5 pass: a case template naming a field cases lack ({{ lead_first_name }}) is refused at publish, 422, the field named",
    r5.status === 422 && JSON.stringify(r5.body).includes("{{ lead_first_name }} is not a field"), r5);
  const r5b = await failOf(() => svc.publish(owner, "sales.lead.follow_up", { subject: "Hi", body: "Your case {{ case_number }}", baseVersion: 0 }));
  ok("D5 fail: a case field in a lead template is refused the same way (each record type offers its own fields only)",
    r5b.status === 422 && JSON.stringify(r5b.body).includes("{{ case_number }} is not a field"), r5b);

  // ------------------------------------------------------------------------------------------- D6 who may preview with a case
  const found = await svc.records(owner, { q: "00012" }, "case");
  ok("D6 pass: the person's case scope lists the case by its number, labelled with the client and number",
    found.records.length === 1 && found.records[0].id === C12 && found.records[0].label.endsWith("(C-2026-00012)"), found);
  const nf = [await failOf(() => records.values(noCases, C12)), await failOf(() => records.values(other, C12)), await failOf(() => records.values(owner, "not-a-case"))];
  const none = [(await svc.records(noCases, { q: "" }, "case")).records.length, (await svc.records(other, { q: "" }, "case")).records.length];
  const wrong = await failOf(() => svc.preview(owner, KEY, { subject: "x", body: "y", leadId: randomUUID() }));
  ok("D6 fail: without a case key, from another firm, or a bad id the case is 404 and none is listed; a lead id on a case message is refused 422",
    nf.every((x) => x.status === 404) && none.every((n) => n === 0) && wrong.status === 422, { nf: nf.map((x) => x.status), none, wrong: wrong.status });

  // ------------------------------------------------------------------------------------------- R2 review round 1's findings
  const b1 = await failOf(() => svc.publish(owner, KEY, { subject: "Still needed: {{ outstanding_documents }}", body: "Dear {{ client_first_name }}", baseVersion: 1 }));
  const b1ok = await failOf(() => svc.publish(owner, KEY, { subject: "Documents needed for {{ client_full_name }}", body: "{{ outstanding_documents }}", baseVersion: 1 }));
  ok("R2 break B1 fail: a list field in a case template's subject is refused at publish, 422, named (a subject is one line); pass: in the body it is accepted by the field checks",
    b1.status === 422 && JSON.stringify(b1.body).includes("{{ outstanding_documents }} is a list") && !JSON.stringify(b1ok.body ?? {}).includes("is a list"), { b1, b1ok: b1ok.status });
  ok("R2 break B2: the number in the subject is a whole token, any letter case: C-2026-10000 is added beside C-2026-100001; c-2026-00012 counts as there",
    withCaseNumber("Re: Docs – C-2026-100001", "C-2026-10000") === "Re: Docs – C-2026-100001 – C-2026-10000" && withCaseNumber("Re: docs c-2026-00012", "C-2026-00012") === "Re: docs c-2026-00012");
  const fam = withCaseNumber("a".repeat(183) + "👨‍👩‍👧".repeat(3), "C-2026-00012"), acc = withCaseNumber("a".repeat(184) + "e\u0301xyz", "C-2026-00012");
  ok("R2 break B3: a shortened subject keeps whole characters (an emoji family, a letter with its accent) and stays within 200",
    fam.length <= 200 && fam === "a".repeat(183) + " – C-2026-00012" && acc.length <= 200 && !acc.includes("\u0301") && acc.endsWith(" – C-2026-00012"), { fam: fam.length, acc });
  const dup = new CaseTemplateRecords(db, async () => [{ person: "Amira Haddad", label: "Passport" }, { person: "Amira Haddad", label: "Passport" }, { person: "Amira Haddad", label: "Photo" }]);
  const broken = new CaseTemplateRecords(db, async () => { throw new Error("release changed"); });
  const vd = await dup.values(owner, C12), vb = await broken.values(owner, C12);
  ok("R2 breaks B4, B6: each outstanding item once; a checklist that cannot be read leaves the documents missing and the case's other values filled",
    JSON.stringify(vd.values.outstanding_documents) === JSON.stringify(["Passport", "Photo"]) && vb.values.outstanding_documents === null && vb.values.case_number === "C-2026-00012", { vd: vd.values.outstanding_documents, vb: vb.values });
  const pct = await svc.records(owner, { q: "%" }, "case");
  ok("R2 break B5: % in the search is a letter, not a wildcard (no case number or client name holds one: none listed)", pct.records.length === 0, pct);
  ok("R2 break B7: a negative amount that rounds to nothing reads CAD 0.00, never -0.00", formatValue("money", { amount: -0.001, currency: "CAD" }, "UTC") === "CAD 0.00");
  const sms = await faked(base({ channel: "WHATSAPP", address: "+16045550100", content: { subject: "Documents needed", text: "Please send your passport." }, caseNumber: "C-2026-00012" }));
  ok("R2 review nit 3 fail: the number is for an email's subject only: a WhatsApp message sent from a case is unchanged", sms === "Documents needed", sms);
  ok("R2 review nit 1: the open states the case side reads are checklist line states (requested, rejected)",
    OPEN_LINE_STATES.length === 2 && OPEN_LINE_STATES.every((x) => (LINE_STATES as readonly string[]).includes(x)));
} finally {
  await db.$disconnect().catch(() => undefined);
  spawnSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB], { stdio: "ignore" });
  rmSync(WORK, { recursive: true, force: true });
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
