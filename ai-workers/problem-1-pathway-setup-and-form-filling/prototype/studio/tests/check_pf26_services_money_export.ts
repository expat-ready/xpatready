// PF-26 parts 3b-2 and 4 (R1.34; AG-2-93 rules 3, 4, 5, 9; SA-11-40; shape product/screens/PF-26/shape.md): the front
// office's remaining sections (front-office.services) and client money's (client-money), on a scratch database with PF-12's
// walls, read as the app in the firm's scope. Each line a pass and a fail: every REQUIRED_MODULES exporter is registered by
// the feature files (the API's 503 "Not available yet" opens); every column FO-9b's inventory lists is placed (a section
// its module declares, or excluded with a written reason: rule 9); each exporter keeps the exporter rules
// (exporterCases: the person's and the merged record's rows in, a family member's and another firm's never); a conflict
// check's matches (other people) and every credential hash stay out; trust money paid to the person from another ledger
// comes in without naming that ledger's owner. Rows are written with the database's triggers off (replica role), as the
// exporters only read them. No model call (US$0).
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/check_pf26_services_money_export.ts
import "reflect-metadata";
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { exporterCases } from "../ports/contracts/person-export-port.contract.ts";
import { checkAnswer, type ExportSection } from "../ports/person-export.ts";

const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations");
const BIN = ["/opt/homebrew/opt/postgresql@18/bin", "/usr/lib/postgresql/18/bin"].find((b) => existsSync(join(b, "psql"))) ?? "";
const PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_pf26sm_${process.pid}`;
const urlOf = (db: string, user = "xr_studio") => `postgresql://${user}@127.0.0.1:54329/${db}`;
const sql = (q: string) => execFileSync(join(BIN, "psql"), [urlOf(DB), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
/** A seed row with the triggers off (the exporters only read; FO-7a's ledger triggers would number and balance it). */
const seed = (what: string, q: string) => {
  try { return sql(`set session_replication_role = replica; ${q}`).split("\n").filter(Boolean).pop() ?? ""; }
  catch (e) { throw new Error(`seed ${what}: ${String((e as { stderr?: unknown }).stderr ?? e)}`, { cause: e }); }
};

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 900)}` : ""}`); };

execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", DB]); execFileSync(join(BIN, "createdb"), [...PG, DB]);
for (const d of readdirSync(MIG).filter((x) => /^\d{14}_/.test(x)).sort()) execFileSync(join(BIN, "psql"), [urlOf(DB), "-X", "-v", "ON_ERROR_STOP=1", "-q", "-f", join(MIG, d, "migration.sql")], { stdio: ["ignore", "ignore", "pipe"] });
process.env.DATABASE_URL = urlOf(DB);
for (const k of ["PLATFORM_IDENTITY", "PLATFORM_ENVIRONMENT", "PLATFORM_SAMPLE_SEED", "PLATFORM_LOCAL_SECRET"]) delete process.env[k];
process.env.PLATFORM_ENVIRONMENT = "local";

const { Db } = await import("../api/src/core.ts");
const { seedSampleFirms } = await import("../api/src/platform/seed-sample-firms.ts");
const { withFirm } = await import("../api/src/platform/firm-scope.ts");
const { PersonExportRegistry } = await import("../api/src/platform/person-export/registry.ts");
const { missingModules, REQUIRED_MODULES } = await import("../api/src/platform/person-export/service.ts");
const { EXPORT_COLUMNS } = await import("../api/src/platform/person-export/columns.ts");
const { COLUMNS: MERGE_COLUMNS } = await import("../api/src/front-office/duplicates/merge/columns.ts");
const { servicesExporter } = await import("../api/src/front-office/person-export/services.ts");
const { clientMoneyExporter } = await import("../api/src/client-money/person-export.ts");
type Registers = { useFactory?: (r: unknown) => unknown; inject?: unknown[] };
const features = await Promise.all(["platform-person-export", "front-office-person-export", "case-export", "client-money-person-export"].map(async (f) => (await import(`../api/src/features/${f}.ts`)).default as { providers?: unknown[] }));
type Item = Record<string, unknown> & { type?: { name?: string }; versions?: unknown[]; request?: { providerDocumentId?: string }; lines?: unknown[]; video?: Record<string, unknown> & { provider?: string } };

const db = new Db();
try {
  await seedSampleFirms(new (await import("@prisma/client")).PrismaClient({ adapter: new (await import("@prisma/adapter-pg")).PrismaPg({ connectionString: urlOf(DB) }) }));
  const FIRM_A = sql(`select id from platform_firm where key = 'sample-firm'`), FIRM_B = sql(`select id from platform_firm where key = 'sample-solo'`);
  for (const f of [FIRM_A, FIRM_B]) sql(`insert into fo_sales_setup (firm_id) values ('${f}') on conflict do nothing`);
  const person = (firm: string, given: string) => sql(`insert into fo_person (firm_id, given_names, family_name, created_by, updated_at) values ('${firm}', '${given}', 'Sample', 'seed:pf26sm', now()) returning id`).split("\n")[0];
  const merge = (old: string, into: string) => sql(`update fo_person set merged_into_id = '${into}', merged_at = now() where id = '${old}'`);
  const run = <T>(firm: string, fn: (tx: never) => Promise<T>) => withFirm(firm, () => db.$transaction((tx) => fn(tx as never))) as Promise<T>;
  const uuid = () => crypto.randomUUID();
  const hex = (c: string) => c.repeat(64);
  /** A credential hash, each one new; every one handed out is checked never to reach a package. */
  const secrets: string[] = [], secret = () => { const v = (uuid() + uuid()).replace(/-/g, ""); secrets.push(v); return v; };
  const leaks = (v: unknown) => secrets.filter((x) => JSON.stringify(v).includes(x));

  // ------------------------------------------------------------------- registration: the 503 opens (shape, review m7)
  const registry = new PersonExportRegistry();
  for (const f of features) for (const p of (f.providers ?? []) as Registers[]) if (typeof p?.useFactory === "function" && p.inject?.length === 1) p.useFactory(registry);
  const registered = registry.exporters().map((e) => e.module);
  ok("PF-26 pass (part 4; shape: \"part 4 completes the list and the test turns from refused to built\"): the feature files register every REQUIRED_MODULES exporter, each once, so the export routes no longer answer 503",
    missingModules(registry).length === 0 && REQUIRED_MODULES.every((m) => registered.filter((x) => x === m).length === 1), { registered, missing: missingModules(registry) });
  const less = new PersonExportRegistry();
  for (const e of registry.exporters().filter((x) => x.module !== "client-money")) less.register(e);
  ok("PF-26 fail: without client money's exporter the list is not whole (the routes stay 503)", missingModules(less).join() === "client-money", missingModules(less));

  // ------------------------------------------------------------------- completeness (AG-2-93 rule 9)
  // One guard for the real inventory and the made-up one below, so the "fail" case runs the same code as the "pass" case.
  const unplaced = (inv: Record<string, unknown>) => Object.keys(inv).filter((c) => !(c in EXPORT_COLUMNS)).sort();
  const unknown = Object.keys(EXPORT_COLUMNS).filter((c) => !(c in MERGE_COLUMNS));
  ok("PF-26 pass (AG-2-93 rule 9): every column of FO-9b's person-column inventory (kept complete against the live schema by check_fo9b_merge) is placed in the export, and nothing else",
    unplaced(MERGE_COLUMNS).length === 0 && unknown.length === 0, { unplaced: unplaced(MERGE_COLUMNS), unknown });
  const bad = Object.entries(EXPORT_COLUMNS).filter(([, p]) => p[0] === "SECTION" ? !registry.exporters().some((e) => e.module === p[1] && e.declares.includes(p[2])) : !(typeof p[1] === "string" && p[1].trim().length >= 10));
  ok("PF-26 pass (AG-2-93 rule 9): each placed section is declared by its registered module; each exclusion and later item has a written reason",
    bad.length === 0, bad);
  const later = Object.entries(EXPORT_COLUMNS).filter(([, p]) => p[0] === "LATER").map(([c]) => c).sort();
  ok("PF-26 named gap (for the Lead): exactly two columns hold data about the person that no exporter reads yet, named, never silent",
    later.join() === "plat_complaint.subject_id,platform_client_account.person_id", later);
  const fake = { ...MERGE_COLUMNS, "fo_new_table.person_id": ["MOVE", "a later row's new column"] };
  ok("PF-26 fail (AG-2-93 rule 9 test \"a new AG-02 table with a person column and no export section\"): a new inventory column with no place is caught",
    unplaced(fake).join() === "fo_new_table.person_id", unplaced(fake));

  // ------------------------------------------------------------------- front-office.services keeps the rules
  const typeOf = new Map<string, string>();
  const bookingType = (firm: string) => typeOf.get(firm) ?? (typeOf.set(firm, seed("type", `insert into fo_consultation_type (id, firm_id, slug, name, minutes, modes, host_staff_ids, updated_at) values (gen_random_uuid(), '${firm}', 'pf26-${firm.slice(0, 8)}', 'First consultation (Sample)', 30, '{VIDEO}', '{}', now()) returning id`)), typeOf.get(firm)!);
  let hour = 0;
  const serviceRows = (firm: string, p: string, m: string, other: string) => {
    const at = `timestamptz '2026-12-01 00:00Z' + interval '${++hour} hours'`;
    const booking = seed("booking", `insert into fo_booking (id, firm_id, type_id, staff_id, person_id, mode, status, starts_at, ends_at, visitor_time_zone, cancel_reason, block_range, updated_at)
      values (gen_random_uuid(), '${firm}', '${bookingType(firm)}', gen_random_uuid(), '${p}', 'VIDEO', 'CANCELLED', ${at}, ${at} + interval '30 minutes', 'UTC', '${m} cancel', tstzrange(${at}, ${at} + interval '30 minutes'), now()) returning id`);
    // Break R1.34 (finding 6): a booking's meeting join link is a working credential for an upcoming meeting, not data about the person.
    seed("video", `insert into fo_booking_video (firm_id, booking_id, meeting_link, provider) values ('${firm}', '${booking}', 'https://meet.example/${secret()}', 'MANUAL')`);
    seed("assessment", `insert into fo_assessment (firm_id, person_id, release_id, content_hash, result, disclaimer_text, disclaimer_locale, run_type, created_by) values ('${firm}', '${p}', 'rel-1', 'h', '{}', '${m} disclaimer', 'en', 'MANUAL', 'seed:pf26sm')`);
    seed("assessment fact", `insert into fo_assessment_fact (firm_id, person_id, role, key, value, set_by) values ('${firm}', '${p}', 'PRINCIPAL', 'age', '"${m} age"', 'seed:pf26sm')`);
    // QA review (R1.34 round 1): the schema keeps the spouse's answers under the same person, role SPOUSE; they are not the person's.
    seed("spouse assessment fact", `insert into fo_assessment_fact (firm_id, person_id, role, key, value, set_by) values ('${firm}', '${p}', 'SPOUSE', 'age', '"${other} spouse age"', 'seed:pf26sm')`);
    const ret = uuid(), tpl = uuid();
    seed("retainer", `insert into fo_retainer (id, firm_id, kind, signer_person_id, representative_staff_id, template_id, template_version, template_file_key, created_by, updated_at) values ('${ret}', '${firm}', 'CONSULTATION', '${p}', gen_random_uuid(), '${tpl}', 1, 'retainer-templates/${tpl}/v1.docx', 'seed:pf26sm', now())`);
    seed("retainer version", `insert into fo_retainer_version (id, firm_id, retainer_id, n, merge_values, file_key, original_sha256, created_by) values (gen_random_uuid(), '${firm}', '${ret}', 1, '{"client":"${m}"}', 'retainers/${ret}/v1.docx', '${hex("a")}', 'seed:pf26sm')`);
    const req = seed("signature request", `insert into fo_signature_request (id, firm_id, document_kind, document_id, document_version_id, document_version, provider, provider_document_id, sent_by, expires_at, updated_at) values (gen_random_uuid(), '${firm}', 'OTHER', gen_random_uuid(), gen_random_uuid(), 1, 'FAKE', '${m}-doc', gen_random_uuid(), now() + interval '7 days', now()) returning id`);
    seed("signer", `insert into fo_signer (id, firm_id, request_id, role, sign_order, person_id, link_token_sha256, code_sha256, code_expires_at, session_sha256, session_expires_at, portal_link_sha256, portal_link_issued_at) values (gen_random_uuid(), '${firm}', '${req}', 'CLIENT', 1, '${p}', '${secret()}', '${secret()}', now() + interval '10 minutes', '${secret()}', now() + interval '1 hour', '${secret()}', now())`);
    seed("conflict check", `insert into fo_conflict_check (id, firm_id, party_kind, person_id, searched_name, matches, result, checked_by) values (gen_random_uuid(), '${firm}', 'PERSON', '${p}', '${m} searched',
      '[{"source":"FRONT_OFFICE","kind":"PERSON","recordId":"${uuid()}","matchedOn":["NAME"],"displayName":"${other} found"}]', 'NO_CONFLICT', gen_random_uuid())`);
    seed("identity check", `insert into fo_identity_check (id, firm_id, person_id, method, details_corroborated, checked_by) values (gen_random_uuid(), '${firm}', '${p}', 'IN_PERSON', '{NAME}', gen_random_uuid())`);
    seed("client update", `insert into fo_client_update (firm_id, person_id, body, sent_by, state, request_key, request_hash) values ('${firm}', '${p}', '${m} update', 'staff:seed', 'NOT_SENT', '${uuid()}', '${hex("b")}')`);
    seed("whatsapp message", `insert into fo_wa_message (firm_id, person_id, wamid, phone_number_id, from_e164, kind, body, sent_at) values ('${firm}', '${p}', 'wamid.${uuid()}', '106540352242922', '+14165550142', 'text', '${m} whatsapp', ${at})`);   // FO-11 (d)
    seed("portal event", `insert into fo_portal_activity_event (firm_id, person_id, kind, source) values ('${firm}', '${p}', 'VIEW', 'portal')`);
    seed("arrival", `insert into fo_arrival_receipt (firm_id, door, intake_key, payload_hash, person_id) values ('${firm}', 'MANUAL', 'manual:${m}', '${hex("c")}', '${p}')`);
  };
  let svcSeen: ExportSection[] = [];
  for (const c of exporterCases(async () => ({
    exporter: servicesExporter as never,
    run,
    async seed() {
      const k = uuid().slice(0, 8), me = person(FIRM_A, `S${k}`), old = person(FIRM_A, `T${k}`), fam = person(FIRM_A, `U${k}`), there = person(FIRM_B, `V${k}`);
      serviceRows(FIRM_A, me, `Own${k}`, `Family${k}`); serviceRows(FIRM_A, old, `Merged${k}`, `Family${k}`); serviceRows(FIRM_A, fam, `Family${k}`, `Own${k}`); serviceRows(FIRM_B, there, `Elsewhere${k}`, `Own${k}`);
      merge(old, me);
      svcSeen = checkAnswer(servicesExporter, await run(FIRM_A, (tx) => servicesExporter.sections(tx, { firmId: FIRM_A, personId: me, records: [me, old] })));
      return { subject: { firmId: FIRM_A, personId: me, records: [me, old] }, marker: `Own${k}`, deletedMarker: null, mergedMarker: `Merged${k}`, familyMarker: `Family${k}`, otherFirmMarker: `Elsewhere${k}` };
    },
  }))) { try { await c.run(); ok(`PF-26 exporterCases front-office.services: ${c.name}`, true); } catch (e) { ok(`PF-26 exporterCases front-office.services: ${c.name}`, false, String((e as Error).message)); } }
  const counts = (secs: ExportSection[]) => JSON.stringify(secs.map((x) => [x.name, x.items.length]));
  ok("PF-26 pass (part 3b-2, AG-2-93 rule 4): each services section holds the person's and the merged record's rows (2 each: bookings with the consultation type's name, assessments, their answers, retainers with their version, signatures with their request, conflict and identity checks, updates, WhatsApp messages, portal activity, arrivals)",
    counts(svcSeen) === JSON.stringify(servicesExporter.declares.map((d) => [d, 2])) && (svcSeen[0]?.items[0] as Item | undefined)?.type?.name === "First consultation (Sample)"
      && (svcSeen.find((x) => x.name === "retainers")?.items[0] as Item | undefined)?.versions?.length === 1 && !!(svcSeen.find((x) => x.name === "signing")?.items[0] as Item | undefined)?.request?.providerDocumentId, counts(svcSeen));
  const conflict = svcSeen.find((x) => x.name === "conflict-checks")?.items ?? [];
  ok("PF-26 pass/fail (AG-2-93 rule 3, \"No export of other people's data\"): a conflict check on the person comes with its count of matches, never the matches (the other people found)",
    conflict.length === 2 && conflict.every((i) => i.matchCount === 1 && !("matches" in i)), conflict);
  const credential = /(token|code|session|link).*(hash|sha256)|secret|password/i;
  const keysOf = (v: unknown, out: string[] = []): string[] => { if (Array.isArray(v)) v.forEach((x) => keysOf(x, out)); else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) { out.push(k); keysOf(x, out); } return out; };
  ok("PF-26 fail (break R1.34 finding 6): a booking's video comes with its provider, never its join link",
    (svcSeen.find((x) => x.name === "bookings")?.items ?? []).every((b) => (b as Item).video?.provider === "MANUAL" && !("meetingLink" in ((b as Item).video ?? {})))
      && !JSON.stringify(svcSeen).includes("meet.example"), svcSeen.find((x) => x.name === "bookings")?.items);
  ok("PF-26 fail (credentials are not data about the person): no services item carries a signer's link, code or session hash or a booking token",
    !keysOf(svcSeen).some((k) => credential.test(k)) && leaks(svcSeen).length === 0 && secrets.length > 0, keysOf(svcSeen).filter((k) => credential.test(k)));

  // ------------------------------------------------------------------- client-money keeps the rules
  for (const f of [FIRM_A, FIRM_B]) seed("settings", `insert into money_payment_settings (firm_id, updated_by, updated_at) values ('${f}', 'seed:pf26sm', now()) on conflict do nothing`);
  let seq = 0;
  const moneyRows = (firm: string, p: string, m: string) => {
    const inv = seed("invoice", `insert into money_invoice (id, firm_id, person_id, created_by, pay_link_token_hash, updated_at) values (gen_random_uuid(), '${firm}', '${p}', '${m} biller', '${secret()}', now()) returning id`);
    seed("invoice line", `insert into money_invoice_line (firm_id, invoice_id, position, kind, description, unit_amount_minor, amount_minor, currency) values ('${firm}', '${inv}', 1, 'FEE', '${m} fee', 1000, 1000, 'CAD')`);
    const tr = seed("trust request", `insert into money_trust_request (id, firm_id, person_id, amount_minor, purpose, created_by, pay_link_token_hash, updated_at) values (gen_random_uuid(), '${firm}', '${p}', 5000, '${m} deposit', 'seed:pf26sm', '${secret()}', now()) returning id`);
    const pay = seed("payment", `insert into money_payment (id, firm_id, invoice_id, method, amount_minor, currency, received_into, received_at, reference, idempotency_key, recorded_by) values (gen_random_uuid(), '${firm}', '${inv}', 'E_TRANSFER', 1000, 'CAD', 'OPERATING', now(), '${m} ref', '${uuid()}', 'seed:pf26sm') returning id`);
    seed("payment 2", `insert into money_payment (id, firm_id, trust_request_id, method, amount_minor, currency, received_into, received_at, reference, idempotency_key, recorded_by) values (gen_random_uuid(), '${firm}', '${tr}', 'E_TRANSFER', 5000, 'CAD', 'TRUST', now(), '${m} trust ref', '${uuid()}', 'seed:pf26sm')`);
    const entry = seed("trust entry", `insert into money_trust_entry (id, firm_id, person_id, kind, amount_minor, currency, payment_id, trust_request_id, seq, balance_after_minor, created_by) values (gen_random_uuid(), '${firm}', '${p}', 'DEPOSIT', 5000, 'CAD', gen_random_uuid(), '${tr}', ${++seq}, 5000, '${m} trust') returning id`);
    seed("credit entry", `insert into money_credit_entry (firm_id, person_id, kind, amount_minor, currency, payment_id, seq, balance_after_minor, created_by) values ('${firm}', '${p}', 'KEPT', 100, 'CAD', '${pay}', 1, 100, '${m} credit')`);
    seed("move line", `insert into money_move_line (firm_id, batch_id, kind, direction, currency, amount_minor, move_ordinal, source_entry_id, person_id) values ('${firm}', gen_random_uuid(), 'TRUST_APPLIED', 'TRUST_TO_OPERATING', 'CAD', 100, 1, '${entry}', '${p}')`);
    seed("tax", `insert into money_party_tax_treatment (firm_id, person_id, treatment, updated_by) values ('${firm}', '${p}', 'EXEMPT', '${m} tax')`);
  };
  let moneySeen: ExportSection[] = [], familyOfMoney = "";
  for (const c of exporterCases(async () => ({
    exporter: clientMoneyExporter as never,
    run,
    async seed() {
      const k = uuid().slice(0, 8), me = person(FIRM_A, `S${k}`), old = person(FIRM_A, `T${k}`), fam = person(FIRM_A, `U${k}`), there = person(FIRM_B, `V${k}`);
      moneyRows(FIRM_A, me, `Own${k}`); moneyRows(FIRM_A, old, `Merged${k}`); moneyRows(FIRM_A, fam, `Family${k}`); moneyRows(FIRM_B, there, `Elsewhere${k}`);
      // Trust money paid out of the family member's ledger to the person: theirs to see, without the ledger's owner.
      seed("paid to", `insert into money_trust_entry (id, firm_id, person_id, kind, amount_minor, currency, payee_person_id, payee_reason, refund_method, refunded_on, reason, seq, balance_after_minor, created_by) values (gen_random_uuid(), '${FIRM_A}', '${fam}', 'REFUND_TO_CLIENT', -100, 'CAD', '${me}', 'Own${k} paid', 'E_TRANSFER', current_date, 'Own${k} refund', ${++seq}, 987554, 'seed:pf26sm')`);
      merge(old, me);
      moneySeen = checkAnswer(clientMoneyExporter, await run(FIRM_A, (tx) => clientMoneyExporter.sections(tx, { firmId: FIRM_A, personId: me, records: [me, old] })));
      familyOfMoney = fam;
      return { subject: { firmId: FIRM_A, personId: me, records: [me, old] }, marker: `Own${k}`, deletedMarker: null, mergedMarker: `Merged${k}`, familyMarker: `Family${k}`, otherFirmMarker: `Elsewhere${k}` };
    },
  }))) { try { await c.run(); ok(`PF-26 exporterCases client-money: ${c.name}`, true); } catch (e) { ok(`PF-26 exporterCases client-money: ${c.name}`, false, String((e as Error).message)); } }
  ok("PF-26 pass (part 4, shape \"invoices, payments, trust entries of the person only\"): each money section holds the person's and the merged record's rows (invoices with their lines, payments on their invoices and trust requests, trust requests, ledger entries, credit, moves, tax treatment) and the trust money paid to them",
    counts(moneySeen) === JSON.stringify([["invoices", 2], ["payments", 4], ["trust-requests", 2], ["trust-entries", 2], ["trust-paid-to-person", 1], ["credit-entries", 2], ["moves", 2], ["tax-treatment", 2]])
      && (moneySeen[0]?.items[0] as Item | undefined)?.lines?.length === 1, counts(moneySeen));
  const paidTo = moneySeen.find((x) => x.name === "trust-paid-to-person")?.items ?? [];
  ok("PF-26 pass/fail (AG-2-93 rule 3): trust money paid to the person from another person's ledger comes in, without that ledger's owner",
    paidTo.length === 1 && !("personId" in paidTo[0]) && !JSON.stringify(paidTo).includes(familyOfMoney), paidTo);
  // Break R1.34 (finding 2): the other ledger's running balance and place in it are that person's, not this one's.
  ok("PF-26 fail (break R1.34 finding 2): a payout from another person's ledger never carries that ledger's balance, position, case or linked rows",
    paidTo.length === 1 && !JSON.stringify(paidTo).includes("987554")
      && Object.keys(paidTo[0]).every((k) => ["id", "kind", "amountMinor", "currency", "payeePersonId", "payeeName", "payeeReason", "refundMethod", "refundedOn", "refundReference", "reason", "createdAt"].includes(k)), paidTo);
  ok("PF-26 fail (credentials are not data about the person): no money item carries a pay-link token hash",
    !keysOf(moneySeen).some((k) => credential.test(k)) && leaks(moneySeen).length === 0, keysOf(moneySeen).filter((k) => credential.test(k)));
  const none = person(FIRM_A, "NoMoney");
  const empty = checkAnswer(clientMoneyExporter, await run(FIRM_A, (tx) => clientMoneyExporter.sections(tx, { firmId: FIRM_A, personId: none, records: [none] })));
  const emptySvc = checkAnswer(servicesExporter, await run(FIRM_A, (tx) => servicesExporter.sections(tx, { firmId: FIRM_A, personId: none, records: [none] })));
  ok("PF-26 pass (AG-2-93 edge case \"the sections are empty and the package still builds\"): a person with no money and no services gets every section, empty",
    [...empty, ...emptySvc].every((x) => x.items.length === 0) && empty.length === 8 && emptySvc.length === 11);
} finally {
  await db.$disconnect().catch(() => undefined);
  try { execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]); } catch { /* left for the sweep */ }
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
