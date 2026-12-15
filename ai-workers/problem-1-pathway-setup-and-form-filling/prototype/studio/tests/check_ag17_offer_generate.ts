// AG17-OFFER (BACKLOG row AG17-OFFER, golden journey GJ7; Lead 5's answers on #6760): the LMIA file's job offer, generated
// from a firm template of kind JOB_OFFER and sent for signature to the company's signatory. Each Done-when line with a
// passing and a failing case (D1-D6), plus the migration (M) and the Sample starter (S), on one scratch database (every
// migration, PF-3's and FO-1a's Sample seeds), dropped at the end. A Nest app is built from the retainers feature (files,
// templates), the any-document feature and this row's feature beside PF-4's guard and the local sign-in stand-in. SQL
// fixtures: two LMIA files of the Sample firm (one with a job, one without), one whose company has no signatory, and one
// of the other Sample firm. Fake signing adapter, fake mail, the text PDF: no vendor call, no network, no model call
// (US$0). Every value is test data or Sample, never an immigration value.
//   npx tsx --tsconfig studio/api/tsconfig.json studio/tests/check_ag17_offer_generate.ts
import "reflect-metadata";
import { Module } from "@nestjs/common";
import { APP_GUARD, NestFactory } from "@nestjs/core";
import PizZip from "pizzip";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";

const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations");
const NEW = readdirSync(MIG).find((d) => /^\d{14}_shared__ag17_offer$/.test(d));
if (!NEW) throw new Error("AG17-OFFER: no migration folder <stamp>_shared__ag17_offer");
const BIN = ["/opt/homebrew/opt/postgresql@18/bin", "/usr/lib/postgresql/18/bin"].find((b) => existsSync(join(b, "psql"))) ?? "";
const PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_ag17offer_${process.pid}`, URL = `postgresql://xr_studio@127.0.0.1:54329/${DB}`;
const WORK = join(STUDIO, "var", `ag17-offer-check-${process.pid}`);

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 600)}` : ""}`); };
const psql = (args: string[]) => execFileSync(join(BIN, "psql"), [URL, "-X", "-v", "ON_ERROR_STOP=1", "-q", ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const sql = (q: string) => psql(["-Atc", q]);
const count = (t: string, where = "true") => Number(sql(`select count(*) from ${t} where ${where}`));
const refusedSql = (q: string, re: RegExp) => { try { sql(q); return false; } catch (e) { return re.test(String((e as { stderr?: string }).stderr ?? e)); } };
/** The text of a .docx's body, tags removed. */
const docxText = (b: Uint8Array) => (new PizZip(b).file("word/document.xml")?.asText() ?? "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", DB]); execFileSync(join(BIN, "createdb"), [...PG, DB]);
mkdirSync(WORK, { recursive: true });
process.env.DATABASE_URL = URL; process.env.FO_FILES_DIR = join(WORK, "files"); process.env.FO_FILES_LINK_KEY = "ag17-offer-check-link-key-0123456789ab";
for (const k of ["PLATFORM_IDENTITY", "PLATFORM_ENVIRONMENT", "PLATFORM_SAMPLE_SEED"]) delete process.env[k];

const { ConfigReadGuard, Db } = await import("../api/src/core.ts");
const { seedSampleFirms } = await import("../api/src/platform/seed-sample-firms.ts");
const { seedSampleFirmsFrontOffice } = await import("../api/src/front-office/firm-seed.ts");
const { PlatformClock } = await import("../api/src/platform/identity/port.ts");
const { LocalIdentity } = await import("../api/src/platform/identity/local.ts");
const { IDENTITY_PORT, PlatformIdentity } = await import("../api/src/platform/identity/service.ts");
const { PlatformGuard } = await import("../api/src/platform/identity/guard.ts");
const { fakeMail } = await import("../ports/mail.ts");
const { fakeSigning } = await import("../api/src/front-office/signing/port.ts");
const { useSigningMail, useSigningPort } = await import("../api/src/front-office/signing/handlers.ts");
const { LocalFiles } = await import("../api/src/front-office/files.ts");
const { buildDocx } = await import("../api/src/front-office/retainers/docx.ts");
const { JOB_OFFER_FILES, JOB_OFFER_PDF, JobOffers, NO_SIGNATORY, STARTER_LINES, STARTER_NAME, seedJobOfferStarter, wageWords } = await import("../api/src/case-delivery/corporate/job-offer.ts");
const retainers = (await import("../api/src/features/front-office-retainers.ts")).default;
const anyDoc = (await import("../api/src/features/front-office-signing-any-document.ts")).default;
const offers = (await import("../api/src/features/case-job-offer.ts")).default;
const { AnyDocuments } = await import("../api/src/front-office/signing/any-document/service.ts");
const { withFirm } = await import("../api/src/platform/firm-scope.ts");

const apps: { close(): Promise<void> }[] = [];
try {
  // ------------------------------------------------------------------------------- M: the migration, measured right after it
  const all = readdirSync(MIG).filter((d) => /^\d{14}_/.test(d)).sort();
  for (const d of all.filter((x) => x <= NEW)) psql(["-f", join(MIG, d, "migration.sql")]);
  ok("AG17-OFFER M pass: the migration adds JOB_OFFER to the template kinds and the corp_job_offer table, walled (PF-12)",
    sql(`select string_agg(e.enumlabel, ',' order by e.enumsortorder) from pg_enum e join pg_type t on t.oid = e.enumtypid where t.typname = 'FoRetainerKind'`) === "RETAINER,CONSULTATION,JOB_OFFER"
      && sql(`select relrowsecurity and relforcerowsecurity from pg_class where relname = 'corp_job_offer'`) === "t");
  ok("AG17-OFFER M fail: the migration does not apply twice, and its rollback drops the table and clears its own row (read, not run)",
    (() => { try { psql(["-f", join(MIG, NEW, "migration.sql")]); return false; } catch (e) { return /already exists/.test(String((e as { stderr?: string }).stderr)); } })()
      && /DROP TABLE IF EXISTS "corp_job_offer"/.test(readFileSync(join(MIG, NEW, "rollback.sql"), "utf8")) && readFileSync(join(MIG, NEW, "rollback.sql"), "utf8").includes(NEW)
      && /DELETE FROM "fo_retainer_template" WHERE "kind"::text = 'JOB_OFFER'/.test(readFileSync(join(MIG, NEW, "rollback.sql"), "utf8")));
  // Round 2 (break m5): the rollback, run, then the migration again: it applies (its enum step is IF NOT EXISTS).
  sql(`create table if not exists "_prisma_migrations" (migration_name text)`);
  psql(["-f", join(MIG, NEW, "rollback.sql")]);
  const gone = sql(`select to_regclass('corp_job_offer') is null`);
  psql(["-f", join(MIG, NEW, "migration.sql")]);
  ok("AG17-OFFER R2 pass (break m5): the rollback runs and drops the table; the migration then applies again",
    gone === "t" && sql(`select to_regclass('corp_job_offer') is not null`) === "t");
  for (const d of all.filter((x) => x > NEW)) psql(["-f", join(MIG, d, "migration.sql")]);
  const db = new Db();
  await seedSampleFirms(db);
  await seedSampleFirmsFrontOffice(db);
  const A = sql(`select id from platform_firm where key='sample-firm'`), B = sql(`select id from platform_firm where key='sample-solo'`);
  const local = new LocalIdentity("ag17-offer-check-signing-key-0123456789", () => Date.now());
  const token = (staffId: string) => local.issue(staffId, { authTimeMs: Date.now() - 60_000, secondStep: true });
  const sid = (actor: string) => sql(`select id from platform_staff where actor_id='${actor}'`);
  const staff = async (firmId: string, name: string, role: string) => {
    const s = await db.platformStaff.create({ data: { firmId, email: `${name}@ag17offer.example.com`, displayName: `Sample ${name}`, actorId: `ag17offer-${name}`, status: "ACTIVE" } });
    await db.platformRoleGrant.create({ data: { firmId, staffId: s.id, role: role as never, grantedBy: "seed:ag17offer" } });
    return { id: s.id, token: token(s.id) };
  };
  const R = { id: sid("user-R"), token: token(sid("user-R")) }, RO = await staff(A, "read-only", "READ_ONLY"), S = { id: sid("user-S"), token: token(sid("user-S")) };

  const signing = fakeSigning(), mail = fakeMail();
  useSigningPort(signing); useSigningMail(mail);
  const providers = [Db, { provide: APP_GUARD, useClass: ConfigReadGuard }, { provide: PlatformClock, useValue: { now: () => Date.now() } }, { provide: IDENTITY_PORT, useValue: local }, PlatformIdentity, PlatformGuard, { provide: APP_GUARD, useExisting: PlatformGuard },
    ...retainers.providers, ...anyDoc.providers, ...offers.providers];
  @Module({ controllers: [...retainers.controllers, ...anyDoc.controllers, ...offers.controllers] as never[], providers: providers as never[] }) class TestApp {}
  const app = await NestFactory.create(TestApp, { logger: false });
  await app.listen(0, "127.0.0.1"); apps.push(app);
  const BASE = `http://127.0.0.1:${(app.getHttpServer().address() as { port: number }).port}`;
  type Res = { status: number; body: any; text: string };   // eslint-disable-line @typescript-eslint/no-explicit-any -- answers read loosely, as the other suites
  const call = async (method: string, path: string, tok: string | null, body?: Record<string, unknown> | FormData): Promise<Res> => {
    const headers: Record<string, string> = tok ? { authorization: `Bearer ${tok}` } : {};
    if (body && !(body instanceof FormData)) headers["content-type"] = "application/json";
    const r = await fetch(`${BASE}${path}`, { method, headers, body: body instanceof FormData ? body : body ? JSON.stringify(body) : undefined });
    const text = await r.text(); let b: unknown = text; try { b = JSON.parse(text); } catch { /* text */ }
    return { status: r.status, body: b, text };
  };
  const files = new LocalFiles(join(WORK, "files"));

  // ------------------------------------------------------------------------------- fixtures (test data, not immigration values)
  const W = randomUUID(), COMB = randomUUID();
  const seed = (q: string) => sql(`set session_replication_role = replica; ${q}`);
  const person = (firm: string, given: string, email: string | null) => sql(`insert into fo_person (id, firm_id, given_names, family_name, email, created_by, updated_at) values (gen_random_uuid(), '${firm}', '${given}', 'Sample', ${email ? `'${email}'` : "null"}, 'test', now()) returning id`);
  const company = (firm: string, name: string) => sql(`insert into fo_company (id, firm_id, operating_name, normalised_name, created_by, updated_at) values (gen_random_uuid(), '${firm}', '${name}', '${name.toLowerCase()}', 'test', now()) returning id`);
  const contact = (firm: string, co: string, p: string, role: string, from?: string) => sql(`insert into fo_company_contact (firm_id, company_id, person_id, role, created_by${from ? ", valid_from" : ""}) values ('${firm}', '${co}', '${p}', '${role}', 'test'${from ? `, '${from}'` : ""})`);
  let n = 9000;
  const lmiaFile = (firm: string, key: string, co: string, withJob: boolean) => {
    const client = randomUUID(), c = randomUUID();
    seed(`insert into case_client (id, workspace_id, firm_key, firm_id, client_number, display_name, display_kind, created_by, fo_company_id) values ('${client}', '${W}', '${key}', '${firm}', ${++n}, 'Sample employer ${n}', 'COMPANY', 'seed:ag17offer', '${co}')`);
    seed(`insert into runtime_case (id, workspace_id, combination_id, case_number, reference, client_actor_id, created_by, firm_key, firm_id, client_id) values ('${c}', '${W}', '${COMB}', 'C-2027-${String(++n).padStart(5, "0")}', 'ref ${n}', 'user-P', 'seed:ag17offer', '${key}', '${firm}', '${client}')`);
    if (withJob) {
      const loc = sql(`insert into corp_employer_location (firm_id, client_id, label, address, province, created_by) values ('${firm}', '${client}', 'Head office', '1 Sample Street', 'XX', 'staff:seed') returning id`);
      sql(`insert into corp_job (firm_id, case_id, location_id, occupation_ref, hourly_wage_minor, wage_currency, hours_per_week, overtime_rule, duties, positions_requested, expected_start, duration_months, stream, created_by)
        values ('${firm}', '${c}', '${loc}', 'occ.sample', 3125, 'CAD', 37.5, 'Sample rule', 'Sample duties: test data', 2, '2027-03-01', 12, 'stream.sample', 'staff:seed')`);
    }
    return c;
  };
  const CO = company(A, "Sample Employer AG17"), CO2 = company(A, "Sample Employer Without Signatory"), COB = company(B, "Sample Employer Solo");
  const PSIG = person(A, "Sig", "sig.ag17offer@example.com"), PHR = person(A, "Hana", "hana.ag17offer@example.com"), PB = person(B, "Bo", "bo.ag17offer@example.com");
  contact(A, CO, PSIG, "SIGNATORY"); contact(A, CO2, PHR, "HR"); contact(B, COB, PB, "SIGNATORY");
  const F1 = lmiaFile(A, "sample-firm", CO, true), F0 = lmiaFile(A, "sample-firm", CO, false), F2 = lmiaFile(A, "sample-firm", CO2, true), FB = lmiaFile(B, "sample-solo", COB, true);

  // A template upload, as the retainers' own route (multipart: name, kind, file).
  const upload = (tok: string, name: string, kind: string, lines: string[]) => {
    const f = new FormData(); f.append("name", name); f.append("kind", kind);
    f.append("file", new Blob([new Uint8Array(buildDocx(lines))], { type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" }), "offer.docx");
    return call("POST", "/api/front-office/retainer-templates", tok, f);
  };

  // ------------------------------------------------------------------------------- D1: the placeholder check at upload
  const good = await upload(R.token, "Job offer (test)", "JOB_OFFER", [...STARTER_LINES]);
  ok("AG17-OFFER D1 pass: a JOB_OFFER template with only the job placeholders is accepted at upload, kind JOB_OFFER, its placeholders read",
    good.status === 201 && good.body.kind === "JOB_OFFER" && ["job.wage_hourly", "job.hours_weekly", "job.location", "employer.signatory"].every((x) => good.body.placeholders.includes(x)) && good.body.warnings.length === 0, good.body);
  const tplsBefore = count("fo_retainer_template", `firm_id = '${A}'`);
  const bad = await upload(R.token, "Job offer (bad)", "JOB_OFFER", [...STARTER_LINES, "Bonus: {job.salary}"]);
  ok("AG17-OFFER D1 fail: a JOB_OFFER template with an unknown placeholder is refused at upload (422), naming it; nothing stored",
    bad.status === 422 && bad.body.code === "UNKNOWN_PLACEHOLDER" && /\{job\.salary\} is not a placeholder we know/.test(bad.body.detail) && count("fo_retainer_template", `firm_id = '${A}'`) === tplsBefore, bad.body);
  const mixed = await upload(R.token, "Retainer naming a job field", "RETAINER", ["{client.name}", "{fees.total}", "{job.wage_hourly}"]);
  const mixed2 = await upload(R.token, "Job offer naming a fee", "JOB_OFFER", ["{job.wage_hourly}", "{fees.total}"]);
  ok("AG17-OFFER D1 fail: the job placeholders belong to JOB_OFFER only: a retainer naming {job.wage_hourly}, and a job offer naming {fees.total}, are refused",
    mixed.status === 422 && /\{job\.wage_hourly\}/.test(mixed.body.detail) && mixed2.status === 422 && /\{fees\.total\}/.test(mixed2.body.detail), [mixed.body, mixed2.body]);

  // ------------------------------------------------------------------------------- D6: agent/case:edit to generate
  const roTry = await call("POST", `/api/runtime/cases/${F1}/job-offers`, RO.token, {});
  ok("AG17-OFFER D6 fail: a person without agent/case:edit (read-only) cannot generate: 403, nothing stored",
    roTry.status === 403 && count("corp_job_offer") === 0, roTry.body);
  const roRead = await call("GET", `/api/runtime/cases/${F1}/job-offers`, RO.token);

  // ------------------------------------------------------------------------------- D2: generate on a file with job details
  const g = await call("POST", `/api/runtime/cases/${F1}/job-offers`, R.token, {});
  const row = g.status === 201 ? sql(`select file_key || '|' || coalesce(pdf_key, '') from corp_job_offer where id = '${g.body.id}'`).split("|") : ["", ""];
  const word = row[0] ? await files.get(A, row[0]) : null, pdf = row[1] ? await files.get(A, row[1]) : null;
  const text = word ? docxText(word.bytes) : "", pdfText = pdf ? Buffer.from(pdf.bytes).toString("latin1") : "";
  ok("AG17-OFFER D6 pass: with agent/case:edit (user-R) the generate answers 201; agent/case:show reads the list",
    g.status === 201 && roRead.status === 200, [g.status, g.body, roRead.status]);
  ok("AG17-OFFER D2 pass: generating on a file with job details stores one document whose text holds the wage, hours and location",
    count("corp_job_offer", `case_id = '${F1}'`) === 1 && text.includes(wageWords(3125, "CAD")) && text.includes("CAD 31.25") && text.includes("for 37.5 hours a week")
      && text.includes("Head office, 1 Sample Street, XX") && text.includes("Signed for Sample Employer AG17: Sig Sample"), text.slice(0, 600));
  ok("AG17-OFFER D2 pass: the offer is kept with its PDF (both hashes), the printed values and one audit line of ids only",
    g.body.pdf === true && /^[0-9a-f]{64}$/.test(g.body.sha256) && /^%PDF-/.test(pdfText) && g.body.values["job.hours_weekly"] === "37.5"
      && count("audit_event", `action = 'case.job_offer_generated'`) === 1 && sql(`select count(*) from audit_event where action = 'case.job_offer_generated' and (detail::text like '%31.25%' or detail::text like '%Head office%')`) === "0", g.body);
  const wrongKind = sql(`select id from fo_retainer_template where firm_id = '${A}' and kind = 'RETAINER' limit 1`);
  const retainerTpl = wrongKind ? wrongKind : (await upload(R.token, "A retainer (test)", "RETAINER", ["{client.name}", "{fees.total}"])).body.id;
  const g2 = await call("POST", `/api/runtime/cases/${F1}/job-offers`, R.token, { templateId: retainerTpl });
  ok("AG17-OFFER D2 fail: a retainer template is not a job offer template: 422, no second document stored",
    g2.status === 422 && g2.body.code === "NOT_A_JOB_OFFER_TEMPLATE" && count("corp_job_offer", `case_id = '${F1}'`) === 1, g2.body);

  // ------------------------------------------------------------------------------- D3: a file with no job details
  const g0 = await call("POST", `/api/runtime/cases/${F0}/job-offers`, R.token, {});
  ok("AG17-OFFER D3 fail: a file with no job details → 422 naming the missing fields (wage, hours, location and the rest); nothing stored",
    g0.status === 422 && g0.body.code === "NO_JOB_DETAILS" && ["job.wage_hourly", "job.hours_weekly", "job.location", "job.duties", "job.start"].every((k) => typeof g0.body.fields?.[k] === "string")
      && /Hourly wage, Hours a week, Work location/.test(g0.body.detail) && count("corp_job_offer", `case_id = '${F0}'`) === 0, g0.body);
  ok("AG17-OFFER D3 pass: the file with job details is not refused for missing fields (its offer lists no missing job field)",
    g.status === 201 && !g.body.missing.some((k: string) => k.startsWith("job.")), g.body.missing);

  // ------------------------------------------------------------------------------- D4: Send for signature
  const reqs0 = count("fo_signature_request", `firm_id = '${A}'`), sends0 = signing.calls.filter((c) => c.op === "send").length;
  const s = await call("POST", `/api/runtime/cases/${F1}/job-offers/${g.body.id}/send`, R.token);
  ok("AG17-OFFER D4 pass: Send for signature creates one signature request (OTHER, no prospect) to the company's signatory, one adapter send, recorded on the offer",
    s.status === 201 && count("fo_signature_request", `firm_id = '${A}'`) === reqs0 + 1 && signing.calls.filter((c) => c.op === "send").length === sends0 + 1
      && s.body.request.signers.length === 1 && s.body.request.signers[0].personId === PSIG && s.body.request.prospectId === null
      && sql(`select signature_request_id from corp_job_offer where id = '${g.body.id}'`) === s.body.request.id
      && sql(`select d.prospect_id is null from fo_signing_document d join fo_signature_request r on r.document_id = d.id where r.id = '${s.body.request.id}'`) === "t", s.body);
  const again = await call("POST", `/api/runtime/cases/${F1}/job-offers/${g.body.id}/send`, R.token);
  ok("AG17-OFFER D4 fail: the same offer is not sent twice (409 ALREADY_SENT), still one request",
    again.status === 409 && again.body.code === "ALREADY_SENT" && count("fo_signature_request", `firm_id = '${A}'`) === reqs0 + 1, again.body);
  const g3 = await call("POST", `/api/runtime/cases/${F2}/job-offers`, R.token, {});
  const s3 = g3.status === 201 ? await call("POST", `/api/runtime/cases/${F2}/job-offers/${g3.body.id}/send`, R.token) : { status: 0, body: g3.body, text: "" };
  ok("AG17-OFFER D4 fail: a company with no signatory → none sent, with the existing \"no signatory\" message (422)",
    s3.status === 422 && s3.body.code === "NO_SIGNATORY" && s3.body.detail === NO_SIGNATORY && count("fo_signature_request", `firm_id = '${A}'`) === reqs0 + 1
      && signing.calls.filter((c) => c.op === "send").length === sends0 + 1 && sql(`select signature_request_id is null from corp_job_offer where id = '${g3.body.id}'`) === "t", [g3.body, s3.body]);
  ok("AG17-OFFER D4 fail: a sent offer never changes (the database refuses an edit of its file)",
    refusedSql(`update corp_job_offer set sha256 = '${"0".repeat(64)}' where id = '${g.body.id}'`, /a sent offer never changes/));

  // ------------------------------------------------------------------------------- D5: another firm's file
  const xGen = await call("POST", `/api/runtime/cases/${FB}/job-offers`, R.token, {});
  const xSend = await call("POST", `/api/runtime/cases/${F1}/job-offers/${g.body.id}/send`, S.token);
  const xList = await call("GET", `/api/runtime/cases/${F1}/job-offers`, S.token);
  ok("AG17-OFFER D5 fail: another firm's file → 404 (generate on it, send or list it), nothing stored there",
    xGen.status === 404 && xSend.status === 404 && xList.status === 404 && count("corp_job_offer", `case_id = '${FB}'`) === 0, [xGen.body, xSend.body, xList.body]);
  const own = await call("GET", `/api/runtime/cases/${F1}/job-offers`, R.token), bad404 = await call("POST", `/api/runtime/cases/not-a-uuid/job-offers`, R.token, {});
  ok("AG17-OFFER D5 pass: the firm's own file lists its one offer; a malformed id is the same 404",
    own.status === 200 && own.body.offers.length === 1 && own.body.offers[0].id === g.body.id && bad404.status === 404, [own.body, bad404.body]);

  // ------------------------------------------------------------------------------- R1: round 1's review and break on #6780
  const sends = () => signing.calls.filter((c) => c.op === "send").length, cancels = () => signing.calls.filter((c) => c.op === "cancel").length;
  const mails = () => mail.sent.length;
  // Break M1 / review I1: six sends of one offer at once make one request, one envelope and one email.
  const gp = await call("POST", `/api/runtime/cases/${F1}/job-offers`, R.token, {});
  const [q0, e0, m0] = [count("fo_signature_request", `firm_id = '${A}'`), sends(), mails()];
  const par = await Promise.all(Array.from({ length: 6 }, () => call("POST", `/api/runtime/cases/${F1}/job-offers/${gp.body.id}/send`, R.token)));
  ok("AG17-OFFER R1 fail (break M1): six sends of one offer at once → one 201 and five 409 ALREADY_SENT; one request, one envelope, one email",
    par.filter((r) => r.status === 201).length === 1 && par.filter((r) => r.status === 409 && r.body.code === "ALREADY_SENT").length === 5
      && count("fo_signature_request", `firm_id = '${A}'`) === q0 + 1 && sends() === e0 + 1 && mails() === m0 + 1, par.map((r) => [r.status, r.body?.code]));
  // Review I2: the offer's record of the send is in the send's own transaction: a failure there leaves no request, cancels
  // the envelope and sends no email (as another process having sent it first).
  const docs = app.get(AnyDocuments);
  const ctx = (keys: string[]) => ({ staffId: R.id, firmId: A, firmKey: "sample-firm", roles: [], keys, duties: [], authTime: Date.now(), via: "local" as const });
  const pdfBytes = (await files.get(A, sql(`select pdf_key from corp_job_offer where id = '${gp.body.id}'`)))!.bytes;
  const [q1, e1, c1, m1] = [count("fo_signature_request", `firm_id = '${A}'`), sends(), cancels(), mails()];
  const forced = await withFirm(A, () => docs.sendForCompany(ctx(["agent/case:show"]), { title: "Job offer, forced", companyId: CO, signerPersonIds: [PSIG], bytes: pdfBytes,
    inTx: async () => { throw new Error("forced: already sent elsewhere"); } })).then(() => "sent", (e: Error) => e.message);
  ok("AG17-OFFER R1 fail (review I2): a failure in the offer's own write rolls the send back: no request or document row, the envelope cancelled, no email",
    forced === "forced: already sent elsewhere" && count("fo_signature_request", `firm_id = '${A}'`) === q1 && count("fo_signing_document", `title = 'Job offer, forced'`) === 0
      && sends() === e1 + 1 && cancels() === c1 + 1 && mails() === m1, [forced, sends() - e1, cancels() - c1, mails() - m1]);
  // Review I3 / break m7: a request with no prospect is a case's: without agent/case:show it is the one not-found.
  const rid = s.body.request.id as string;
  const seen = await withFirm(A, () => docs.state(ctx(["agent/case:show"]), rid)).then((x) => x.id, (e: { status?: number }) => e.status);
  const hidden = await withFirm(A, () => docs.state(ctx(["agent/prospect:show", "agent/document:show"]), rid)).then(() => 200, (e: { getStatus?: () => number }) => e.getStatus?.());
  const hiddenFile = await withFirm(A, () => docs.fileKey(ctx(["agent/prospect:show", "agent/document:show"]), rid, "original")).then(() => 200, (e: { getStatus?: () => number }) => e.getStatus?.());
  ok("AG17-OFFER R1 fail (review I3): a job offer's request (no prospect) needs agent/case:show: its state and its file are 404 without it, read with it",
    seen === rid && hidden === 404 && hiddenFile === 404, [seen, hidden, hiddenFile]);
  // Break M2: a sent offer is never deleted, by itself or through its job; an unsent one may go.
  const gu = await call("POST", `/api/runtime/cases/${F1}/job-offers`, R.token, {});
  ok("AG17-OFFER R1 fail (break M2): a sent offer cannot be deleted, nor its job (the cascade is refused); an unsent offer can",
    refusedSql(`delete from corp_job_offer where id = '${g.body.id}'`, /a sent offer never changes/) && refusedSql(`delete from corp_job where case_id = '${F1}'`, /a sent offer never changes/)
      && count("corp_job", `case_id = '${F1}'`) === 1 && sql(`delete from corp_job_offer where id = '${gu.body.id}' returning 1`) === "1");
  // Break m6: the template and the request are keys in the offer's firm.
  const tplB = await upload(S.token, "Job offer (firm B)", "JOB_OFFER", [...STARTER_LINES]);
  const gk = await call("POST", `/api/runtime/cases/${F1}/job-offers`, R.token, {});
  ok("AG17-OFFER R1 fail (break m6): an offer naming another firm's template, or a request that does not exist, is refused by the database",
    tplB.status === 201 && refusedSql(`update corp_job_offer set template_id = '${tplB.body.id}' where id = '${gk.body.id}'`, /foreign key|only the send/)
      && refusedSql(`insert into corp_job_offer (firm_id, case_id, template_id, template_version, file_key, sha256, values, created_by) values ('${A}', '${F1}', '${tplB.body.id}', 1, 'k', '${"a".repeat(64)}', '{}', 'test')`, /corp_job_offer_firm_id_template_id_fkey/)
      && refusedSql(`update corp_job_offer set signature_request_id = gen_random_uuid(), sent_by = 'staff:x', sent_at = now() where id = '${gk.body.id}'`, /corp_job_offer_firm_id_signature_request_id_fkey/), tplB.body);
  ok("AG17-OFFER R2 fail (break m3, round 2): an unsent offer cannot take a request another offer already holds (one offer per request)",
    refusedSql(`update corp_job_offer set signature_request_id = '${s.body.request.id}', sent_by = 'staff:x', sent_at = now() where id = '${gk.body.id}'`, /corp_job_offer_signature_request_id_key/));
  // Break m3: duty words like "/XFA" or "/Encrypt" are text, not the PDF's own names: the offer is sent.
  const F3 = lmiaFile(A, "sample-firm", CO, true);
  sql(`update corp_job set duties = 'Maintain the /XFA forms and /Encrypt keys of the office' where case_id = '${F3}'`);
  const g3x = await call("POST", `/api/runtime/cases/${F3}/job-offers`, R.token, {});
  const s3x = g3x.status === 201 ? await call("POST", `/api/runtime/cases/${F3}/job-offers/${g3x.body.id}/send`, R.token) : g3x;
  ok("AG17-OFFER R1 pass (break m3): duties naming \"/XFA\" and \"/Encrypt\" are generated and sent (201), not refused as a government or protected form",
    g3x.status === 201 && g3x.body.pdf === true && s3x.status === 201, [g3x.body, s3x.body]);
  // Break m4: text the PDF cannot print makes no PDF (said in the audit), so the send is refused, never a "?" copy signed.
  const F4 = lmiaFile(A, "sample-firm", CO, true);
  sql(`update corp_job set duties = 'Développeur — 開発者 — مطور' where case_id = '${F4}'`);
  const q4 = count("fo_signature_request", `firm_id = '${A}'`);
  const g4 = await call("POST", `/api/runtime/cases/${F4}/job-offers`, R.token, {});
  const s4 = g4.status === 201 ? await call("POST", `/api/runtime/cases/${F4}/job-offers/${g4.body.id}/send`, R.token) : g4;
  ok("AG17-OFFER R1 fail (break m4): duties the PDF cannot print → the Word file is kept with no PDF (audit says why); the send is 409 NO_PDF, nothing sent",
    g4.status === 201 && g4.body.pdf === false && s4.status === 409 && s4.body.code === "NO_PDF" && count("fo_signature_request", `firm_id = '${A}'`) === q4
      && sql(`select count(*) from audit_event where action = 'case.job_offer_generated' and detail->>'offerId' = '${g4.body.id}' and detail->>'pdfFailure' = 'FAILED'`) === "1", [g4.body, s4.body]);
  // Break m5: of two live signatories, the one with an email is picked, even when the other is older.
  const CO3 = company(A, "Sample Employer Two Signatories"), POLD = person(A, "Old", null), PNEW = person(A, "New", "new.ag17offer@example.com");
  contact(A, CO3, POLD, "SIGNATORY", "2020-01-01"); contact(A, CO3, PNEW, "SIGNATORY", "2021-01-01");
  const F5 = lmiaFile(A, "sample-firm", CO3, true);
  const g5 = await call("POST", `/api/runtime/cases/${F5}/job-offers`, R.token, {});
  // Round 2 (review I5, break M2): the person printed signs, even when the older one gains an email after generate.
  sql(`update fo_person set email = 'old.ag17offer@example.com' where id = '${POLD}'`);
  const s5 = g5.status === 201 ? await call("POST", `/api/runtime/cases/${F5}/job-offers/${g5.body.id}/send`, R.token) : g5;
  ok("AG17-OFFER R1 pass (break m5): of two signatories the one with an email is printed, though the other is older; R2 (review I5): that printed person signs, though the older one has an email by the send",
    g5.body.values["employer.signatory"] === "New Sample" && s5.status === 201 && s5.body.request.signers[0].personId === PNEW, [g5.body.values, s5.body]);
  const g5b = await call("POST", `/api/runtime/cases/${F5}/job-offers`, R.token, {});
  sql(`update fo_company_contact set valid_to = now() where company_id = '${CO3}' and person_id = '${POLD}'`);
  const [q5, e5] = [count("fo_signature_request", `firm_id = '${A}'`), sends()];
  const s5b = await call("POST", `/api/runtime/cases/${F5}/job-offers/${g5b.body.id}/send`, R.token);
  ok("AG17-OFFER R2 fail (review I5, break M2): when the printed signatory is no longer one, the send is 409 SIGNATORY_CHANGED and goes to no one else",
    g5b.body.values["employer.signatory"] === "Old Sample" && s5b.status === 409 && s5b.body.code === "SIGNATORY_CHANGED" && count("fo_signature_request", `firm_id = '${A}'`) === q5 && sends() === e5, [g5b.body.values, s5b.body]);
  // Break n8 / n9: an array body is a 422; a contact who starts in the future is not a signer yet.
  const arr = await fetch(`${BASE}/api/runtime/cases/${F1}/job-offers`, { method: "POST", headers: { authorization: `Bearer ${R.token}`, "content-type": "application/json" }, body: "[]" });
  const PFUT = person(A, "Future", "future.ag17offer@example.com"); contact(A, CO, PFUT, "SIGNATORY", "2099-01-01");
  const fut = await withFirm(A, () => docs.sendForCompany(ctx(["agent/case:show"]), { title: "Job offer, future", companyId: CO, signerPersonIds: [PFUT], bytes: pdfBytes }))
    .then(() => "sent", (e: { getResponse?: () => { code?: string } }) => e.getResponse?.().code);
  ok("AG17-OFFER R1 fail (break n8, n9): an array body on generate is 422; a contact who starts in the future cannot sign yet",
    arr.status === 422 && fut === "SIGNER_NOT_ON_COMPANY", [arr.status, fut]);

  // ------------------------------------------------------------------------------- R2: round 2's review and break on #6780
  // Review I6: a tab or a Windows line ending in the duties is no refusal (the PDF prints neither).
  const F6 = lmiaFile(A, "sample-firm", CO, true);
  sql(`update corp_job set duties = E'Line one\twith a tab\r\nand a Windows line end' where case_id = '${F6}'`);
  const g6 = await call("POST", `/api/runtime/cases/${F6}/job-offers`, R.token, {});
  ok("AG17-OFFER R2 pass (review I6): duties with a tab and a CRLF make a PDF (201, pdf true)", g6.status === 201 && g6.body.pdf === true, g6.body);
  // Review N3: two processes (two services, each with its own in-process guard) send one offer at once: one request, one email.
  const p1 = new JobOffers(db as never, app.get(JOB_OFFER_FILES), app.get(JOB_OFFER_PDF), docs), p2 = new JobOffers(db as never, app.get(JOB_OFFER_FILES), app.get(JOB_OFFER_PDF), docs);
  const g7 = await call("POST", `/api/runtime/cases/${F6}/job-offers`, R.token, {});
  const [q7, e7, c7, m7] = [count("fo_signature_request", `firm_id = '${A}'`), sends(), cancels(), mails()];
  const c2 = ctx(["agent/case:show", "agent/case:edit", "agent/portal:request-work"]);
  const two = await Promise.allSettled([withFirm(A, () => p1.send(c2, F6, g7.body.id)), withFirm(A, () => p2.send(c2, F6, g7.body.id))]);
  ok("AG17-OFFER R2 fail (review N3): two processes sending one offer at once → one sent, one 409 ALREADY_SENT; one request, one email, any second envelope cancelled",
    two.filter((r) => r.status === "fulfilled").length === 1 && two.some((r) => r.status === "rejected" && (r.reason as { getResponse?: () => { code?: string } }).getResponse?.().code === "ALREADY_SENT")
      && count("fo_signature_request", `firm_id = '${A}'`) === q7 + 1 && mails() === m7 + 1 && (sends() - e7) - (cancels() - c7) === 1, [two.map((r) => r.status), sends() - e7, cancels() - c7]);
  // Review I4, break M1: the case's own delete (as the demo reset) takes its sent offers with it; the job alone still cannot.
  ok("AG17-OFFER R2 pass (review I4): deleting a case with a sent offer (the demo reset's delete) succeeds and takes its offers; deleting its job alone is still refused",
    refusedSql(`delete from corp_job where case_id = '${F1}'`, /a sent offer never changes/) && sql(`delete from runtime_case where id = '${F1}' returning 1`) === "1"
      && count("corp_job_offer", `case_id = '${F1}'`) === 0 && count("corp_job", `case_id = '${F1}'`) === 0);

  // ------------------------------------------------------------------------------- S: the Sample starter for the demo firm
  const before = count("fo_retainer_template", `firm_id = '${A}' and name = '${STARTER_NAME}'`);
  const s1 = await seedJobOfferStarter(db as never, files), s2 = await seedJobOfferStarter(db as never, files);
  ok("AG17-OFFER S pass: the seed adds one \"LMIA job offer, Sample\" JOB_OFFER template to the demo firm, once",
    before === 0 && s1 === true && s2 === false && count("fo_retainer_template", `firm_id = '${A}' and name = '${STARTER_NAME}' and kind = 'JOB_OFFER'`) === 1);
  ok("AG17-OFFER S fail: the other Sample firm gets none", count("fo_retainer_template", `firm_id = '${B}' and name = '${STARTER_NAME}'`) === 0);
} catch (e) {
  fail++; console.log(`FAIL  AG17-OFFER run stopped: ${(e as Error)?.stack ?? e}`);
} finally {
  for (const a of apps) await a.close();
  rmSync(WORK, { recursive: true, force: true });
  execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]);
}
console.log(`\nAG17-OFFER: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
