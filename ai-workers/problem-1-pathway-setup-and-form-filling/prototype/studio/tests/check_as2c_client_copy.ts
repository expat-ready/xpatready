// AS-2c (R1.107 AS-2's client copy; BACKLOG row AS-2c; AG-3-27, AG-3-32, AG-3-34, AG-3-38, AG-3-41, AG02-D9(3), P-607 (6)):
// "Share with client" on EligibilityPort's fake. Named cases DW0-DW12, each with a passing and a failing case. One scratch
// database (every migration, PF-3's and FO-1a's Sample seeds); a Nest app built from FO-15b's and AS-2c's controllers
// beside PF-4's guard and the local sign-in stand-in, with the port's fake bound (Sample releases: invented keys and
// rules, no immigration value, AGENTS rule 4), FO-5's renderer on the default template, the copy's text PDF and a
// scratch file folder. Engage through the sales service. No browser, no model call (US$0). Dropped at the end.
//   tsx --tsconfig studio/api/tsconfig.json studio/tests/check_as2c_client_copy.ts
import "reflect-metadata";
import { Module } from "@nestjs/common";
import { APP_GUARD, NestFactory } from "@nestjs/core";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { documentPdfPortContract, type PdfHarness } from "../ports/contracts/document-pdf-port.contract.ts";
import { runContract } from "../ports/contracts/contract.ts";

const STUDIO = join(import.meta.dirname, ".."), MIG = join(STUDIO, "prisma", "migrations");
const NEW = "20261205143000_shared__as2c_assessment_share";
const BIN = ["/opt/homebrew/opt/postgresql@18/bin", "/usr/lib/postgresql/18/bin"].find((b) => existsSync(join(b, "psql"))) ?? "";
const PG = ["-h", "127.0.0.1", "-p", "54329", "-U", "xr_studio"];
const DB = `xr_studio_as2c_${process.pid}`, URL_ = `postgresql://xr_studio@127.0.0.1:54329/${DB}`;
const FILES = mkdtempSync(join(tmpdir(), "as2c-files-"));

let pass = 0, fail = 0;
const ok = (name: string, c: unknown, detail?: unknown) => { if (c) pass++; else fail++; console.log(`${c ? "PASS" : "FAIL"}  ${name}${!c && detail !== undefined ? ` — ${JSON.stringify(detail).slice(0, 700)}` : ""}`); };
const sql = (q: string) => execFileSync(join(BIN, "psql"), [URL_, "-X", "-v", "ON_ERROR_STOP=1", "-q", "-Atc", q], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const one = (q: string) => sql(q).split("\n")[0];
const tried = (q: string) => { try { sql(q); return "changed"; } catch (e) { return String((e as { stderr?: string }).stderr ?? e).split("\n")[0]; } };

execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", DB]);
execFileSync(join(BIN, "createdb"), [...PG, DB]);
const all = readdirSync(MIG).filter((x) => /^\d{14}_/.test(x)).sort();
for (const d of all) execFileSync(join(BIN, "psql"), [URL_, "-X", "-v", "ON_ERROR_STOP=1", "-q", "-f", join(MIG, d, "migration.sql")], { stdio: ["ignore", "ignore", "pipe"] });
process.env.DATABASE_URL = URL_;
for (const k of Object.keys(process.env)) if (/^PLATFORM_/.test(k)) delete process.env[k];
process.env.PLATFORM_ENVIRONMENT = "local";

const { ConfigReadGuard, Db } = await import("../api/src/core.ts");
const { seedSampleFirms } = await import("../api/src/platform/seed-sample-firms.ts");
const { seedSampleFirmsFrontOffice } = await import("../api/src/front-office/firm-seed.ts");
const { PlatformClock } = await import("../api/src/platform/identity/port.ts");
const { LocalIdentity } = await import("../api/src/platform/identity/local.ts");
const { IDENTITY_PORT, PlatformIdentity } = await import("../api/src/platform/identity/service.ts");
const { PlatformGuard } = await import("../api/src/platform/identity/guard.ts");
const { dutiesOf } = await import("../api/src/platform/identity/keys.ts");
const { EVERYONE_SEES_ALL, TIME_ZONE, writeSetting } = await import("../api/src/platform/settings.ts");
const { localDate } = await import("../api/src/platform/calendar/working-days.ts");
const { auditEvent, platformAuditWorkspaceId } = await import("../api/src/platform/audit/audit-event.ts");
const { ConsentStore } = await import("../api/src/platform/messages/consent/consent-store.ts");
const { Leads } = await import("../api/src/front-office/sales/leads.ts");
const { Prospects } = await import("../api/src/front-office/sales/prospects.ts");
const { clearingConflicts } = await import("./lib/conflict-clear.ts");
const { fakeEligibility, SAMPLE_RELEASES } = await import("../ports/fakes/eligibility.fake.ts");
const { Assessments, ELIGIBILITY_PORT } = await import("../api/src/front-office/assessment/service.ts");
const { AssessmentShares, REVIEW_BEFORE_SHARING, SHARE_DOCUMENT_PDF, SHARE_DOCUMENT_RENDER } = await import("../api/src/front-office/assessment/share.ts");
const { clientCopyRender, docxTextPdf, textPdfLines, docxParagraphs, CLIENT_COPY_TEMPLATE } = await import("../api/src/front-office/assessment/client-copy-template.ts");
const { LocalFiles } = await import("../api/src/front-office/files.ts");
const feature = (await import("../api/src/features/front-office-assessment.ts")).default;
const shareFeature = (await import("../api/src/features/front-office-assessment-share.ts")).default;
type StaffContext = import("../api/src/platform/identity/keys.ts").StaffContext;

const apps: { close(): Promise<void> }[] = [];
const owner = new PrismaClient({ adapter: new PrismaPg({ connectionString: URL_, options: "-c TimeZone=UTC" }) });
try {
  await seedSampleFirms(owner); await seedSampleFirmsFrontOffice(owner);
  const db = new Db();
  const A = one(`select id from platform_firm where key='sample-firm'`);
  const ws = await platformAuditWorkspaceId(db as never);
  await writeSetting(db, { firmId: A, key: EVERYONE_SEES_ALL.key, value: true, by: "seed:as2c", workspaceId: ws });
  const sid = (actor: string) => one(`select id from platform_staff where actor_id='${actor}'`);
  const local = new LocalIdentity("as2c-check-signing-key-0123456789abcdef", () => Date.now());
  const tok = (staffId: string) => local.issue(staffId, { authTimeMs: Date.now() - 60_000, secondStep: true });
  const ctxOf = (actorId: string): StaffContext => {
    const [id, firmId] = one(`select id || '|' || firm_id from platform_staff where actor_id = '${actorId}'`).split("|");
    const roles = one(`select string_agg(role::text, ',') from platform_role_grant where staff_id = '${id}'`).split(",");
    const keys = one(`select string_agg(distinct permission_key, ',') from platform_role_permission where role::text = any(string_to_array('${roles.join(",")}', ','))`).split(",");
    return { staffId: id, firmId, firmKey: "sample-firm", roles, keys, duties: dutiesOf(new Set(keys)), authTime: 0, via: "local" };
  };
  const R = { id: sid("user-R"), token: tok(sid("user-R")) }, O = { id: sid("user-O"), token: tok(sid("user-O")) };
  // Another firm's owner (the Sample solo firm).
  const otherOwner = one(`select s.id from platform_staff s join platform_role_grant g on g.staff_id = s.id join platform_firm f on f.id = s.firm_id where f.key = 'sample-solo' and g.role = 'OWNER' limit 1`);
  const B = { id: otherOwner, token: tok(otherOwner) };

  const releases = SAMPLE_RELEASES.map((r, i) => ({ ...r, release_id: `00000000-0000-4000-a000-00000000000${i + 1}`, content_hash: String(i + 1).repeat(64) }));
  const [VISIT] = releases.map((r) => r.release_id);
  const port = fakeEligibility(releases);
  const pdfPort = docxTextPdf();
  const providers = [Db, { provide: APP_GUARD, useClass: ConfigReadGuard }, { provide: PlatformClock, useValue: { now: () => Date.now() } }, { provide: IDENTITY_PORT, useValue: local }, PlatformIdentity, PlatformGuard, { provide: APP_GUARD, useExisting: PlatformGuard },
    { provide: ELIGIBILITY_PORT, useValue: port }, Assessments,
    { provide: SHARE_DOCUMENT_RENDER, useFactory: clientCopyRender }, { provide: SHARE_DOCUMENT_PDF, useValue: pdfPort }, { provide: LocalFiles, useValue: new LocalFiles(FILES) }, AssessmentShares];
  @Module({ controllers: [...feature.controllers, ...shareFeature.controllers] as never[], providers: providers as never[] }) class TestApp {}
  const app = await NestFactory.create(TestApp, { logger: process.env.AS2C_LOG ? ["error"] : false });
  await app.listen(0, "127.0.0.1"); apps.push(app);
  const BASE = `http://127.0.0.1:${(app.getHttpServer().address() as { port: number }).port}/api/front-office/people`;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- answers read loosely, as the other suites
  const call = async (method: string, path: string, token: string, body?: unknown): Promise<{ status: number; body: any }> => {
    const r = await fetch(`${BASE}/${path}`, { method, headers: { authorization: `Bearer ${token}`, ...(body === undefined ? {} : { "content-type": "application/json" }) }, body: body === undefined ? undefined : JSON.stringify(body) });
    const text = await r.text(); let b: unknown = text; try { b = JSON.parse(text); } catch { /* text */ } return { status: r.status, body: b };
  };
  const files = new LocalFiles(FILES);
  const copyText = async (key: string) => { const f = await files.get(A, key); return f ? textPdfLines(f.bytes).join(" ") : ""; };
  const shares = (aid: string) => Number(one(`select count(*) from fo_assessment_share where assessment_id = '${aid}'`));
  const setReview = (on: boolean) => writeSetting(db, { firmId: A, key: REVIEW_BEFORE_SHARING.key, value: on, by: "seed:as2c", workspaceId: ws });

  const salesPorts = { audit: auditEvent, consent: new ConsentStore(auditEvent), publicOrigin: "http://localhost:4400" } as never;
  const leads = new Leads(owner as never, salesPorts), pros = new Prospects(owner as never, salesPorts);
  clearingConflicts(owner as never, { prospects: Prospects.prototype });
  const Rc = ctxOf("user-R");
  let n = 1;
  const lead = async (given: string) => (await leads.add(Rc, { requestId: globalThis.crypto.randomUUID(), givenNames: given, familyName: "Sample", email: `${given.toLowerCase().replace(/ /g, ".")}.${n++}@example.com`, source: "Phone call" })) as { id: string; person: { id: string } };
  const CANARY = "AS2C-FACT-VALUE-NEVER-PRINTED", OTHER = "AS2C-OTHER-PERSONS-VALUE";
  const facts = { facts: [{ role: "principal", key: "sample.travel_document", value: true }, { role: "principal", key: "sample.ties_reviewed", value: true }, { role: "principal", key: "sample.private_note", value: CANARY }] };
  const runOn = async (pid: string) => { await call("PUT", `${pid}/assessment/facts`, R.token, facts); return (await call("POST", `${pid}/assessment/run`, R.token, { release_ids: [VISIT] })).body.assessments?.[0]?.id as string; };

  // ---------------------------------------------------------------------------------------------- DW0: the migration
  ok(`AS-2c DW0 pass: its migration has its own stamp, after FO-15a's and FO-15b's (newest before: ${all.filter((d) => d < NEW).at(-1)})`,
    all.includes(NEW) && all.filter((d) => d.slice(0, 14) === NEW.slice(0, 14)).length === 1 && NEW > "20261205021806_shared__fo15b_assessment_erasure");
  ok("AS-2c DW0: the catalogue already holds agent/assessment:share (PF-3's seed): the Owner, Admin and Case Manager, never a Case Officer",
    one(`select count(*) from platform_role_permission where permission_key = 'agent/assessment:share' and role = 'CASE_OFFICER'`) === "0" && one(`select count(*) from platform_role_permission where permission_key = 'agent/assessment:share' and role in ('OWNER', 'ADMIN', 'CASE_MANAGER')`) === "3");
  ok("AS-2c DW0: the default template renders (the Word file's paragraphs carry the placeholders' values)",
    docxParagraphs((await clientCopyRender().render(CLIENT_COPY_TEMPLATE, { program: "Sample P", firm: "F", client: "C", outcome: "Likely eligible", overridden: false, note: "", has_note: false, factors: [{ words: "W", state: "Met", source: "Source: Sample" }], more_factors: "", needed: [], has_needed: false, disclaimer: "D", release: "R", rules_as_of: "x", run_on: "y", reviewed: "z", shared_on: "t" })).bytes).includes("- W: Met. Source: Sample"));

  // DocumentPdfPort's shared contract on docxTextPdf, the demo's and CI's real adapter (check-port-contracts.mjs, PF-0c).
  const CONTRACT_DOCX = (await clientCopyRender().render(CLIENT_COPY_TEMPLATE, { program: "Sample P", firm: "F", client: "C", outcome: "Likely eligible", overridden: false, note: "", has_note: false, factors: [], more_factors: "", needed: [], has_needed: false, disclaimer: "Sample", release: "Sample", rules_as_of: "not known", run_on: "2026-12-05", reviewed: "not reviewed", shared_on: "2026-12-05" } as never)).bytes;
  const CONTRACT_CORRUPT = new Uint8Array([0x50, 0x4b, 0x03, 0x04, ...new TextEncoder().encode("UNREADABLE ".repeat(60))]);
  const textHarness = (): PdfHarness => { const pdf = docxTextPdf(); return { pdf, slow: docxTextPdf({ timeoutMs: 50, delayMs: 3000 }), slowLimitMs: 50, docx: CONTRACT_DOCX, corrupt: CONTRACT_CORRUPT, sent: () => pdf.calls }; };
  const textRun = await runContract(documentPdfPortContract, "docxTextPdf", textHarness, ok);
  ok("AS-2c DW0: docxTextPdf keeps every case of DocumentPdfPort's contract (PF-Fp)", textRun.failed.length === 0 && textRun.passed.length === documentPdfPortContract(textHarness).length, textRun);

  // ---------------------------------------------------------------------------------------------- DW1: a neutral lead (AG02-D9(3))
  const lNeutral = await lead("Client N");
  const aNeutral = await runOn(lNeutral.person.id);
  await call("POST", `${lNeutral.person.id}/assessment/${aNeutral}/review`, R.token, {});
  const sNeutral = await call("POST", `${lNeutral.person.id}/assessment/${aNeutral}/share`, R.token, {});
  ok("AS-2c DW1 fail: sharing a neutral lead's (reviewed) assessment → 409 \"Engage first\", nothing stored",
    sNeutral.status === 409 && sNeutral.body.code === "ENGAGE_FIRST" && /Engage/.test(sNeutral.body.title) && shares(aNeutral) === 0, sNeutral.body);
  await pros.engage(Rc, lNeutral.id);
  const sEngaged = await call("POST", `${lNeutral.person.id}/assessment/${aNeutral}/share`, R.token, {});
  ok("AS-2c DW1 pass: the same lead engaged (a prospect) → 201, the copy stored and attached to the run", sEngaged.status === 201 && shares(aNeutral) === 1 && sEngaged.body.pdf === true && (await files.exists(A, sEngaged.body.file_key)), sEngaged.body);

  // ---------------------------------------------------------------------------------------------- DW2: review before sharing (P-607 (6))
  const lP = await lead("Client P");
  await pros.engage(Rc, lP.id);
  const P = lP.person.id, aP = await runOn(P);
  const before = await call("POST", `${P}/assessment/${aP}/share`, R.token, {});
  ok("AS-2c DW2 fail: the setting on by default; sharing before review → 409 \"Review first\", nothing stored",
    before.status === 409 && before.body.code === "REVIEW_FIRST" && shares(aP) === 0 && one(`select count(*) from platform_firm_setting where firm_id = '${A}' and key = '${REVIEW_BEFORE_SHARING.key}'`) === "0", before.body);
  await setReview(false);
  const off = await call("POST", `${P}/assessment/${aP}/share`, R.token, {});
  ok("AS-2c DW2 pass: the setting switched off → allowed (201), the footer says it was not reviewed", off.status === 201 && /Reviewed by not reviewed/.test(await copyText(off.body.file_key)), { off: off.body });
  await setReview(true);

  // ---------------------------------------------------------------------------------------------- DW3: the key
  const noKey = await call("POST", `${P}/assessment/${aP}/share`, O.token, {});
  ok("AS-2c DW3 fail: a Case Officer (no agent/assessment:share) → 403, nothing stored", noKey.status === 403 && shares(aP) === 1, noKey.status);
  await call("POST", `${P}/assessment/${aP}/review`, R.token, { note: "Sample review" });
  const withKey = await call("POST", `${P}/assessment/${aP}/share`, R.token, {});
  ok("AS-2c DW3 pass: the Owner, after review → 201", withKey.status === 201 && shares(aP) === 2, withKey.body);

  // ---------------------------------------------------------------------------------------------- DW4: what the copy says
  const NOTE = "Sample note: the consultant read the document as expired";
  await call("POST", `${P}/assessment/${aP}/override`, R.token, { consultant_label: "NOT_ELIGIBLE", reason: "Sample reason kept inside the firm", note: NOTE });
  const over = await call("POST", `${P}/assessment/${aP}/share`, R.token, {});
  const tOver = await copyText(over.body.file_key);
  const runDay = one(`select to_char(created_at at time zone 'America/Toronto', 'YYYY-MM-DD') from fo_assessment where id = '${aP}'`);
  ok("AS-2c DW4 pass: the copy holds the consultant's outcome with the note (not the engine's), the disclaimer, and the footer's release, version and date run",
    over.status === 201 && over.body.outcome_shown === "NOT_ELIGIBLE" && /Outcome: Not eligible/.test(tOver) && tOver.includes(NOTE) && /your consultant's assessment/.test(tOver)
    && !/Likely eligible/.test(tOver) && tOver.includes("Sample: indicative only.") && tOver.includes("Sample visit, version 1") && tOver.includes(`Assessed on ${runDay}`) && /Reviewed by .+ on \d{4}-\d{2}-\d{2}/.test(tOver)
    && !tOver.includes("Sample reason kept inside the firm"), tOver);
  const tPlain = await copyText(withKey.body.file_key);
  ok("AS-2c DW4 fail (no override): the earlier copy shows the engine's outcome in plain words, with its rules (each labelled Sample) and no consultant's line",
    /Outcome: Likely eligible/.test(tPlain) && !/consultant's/.test(tPlain) && /Sample: holds a travel document: Met\. Source: Sample/.test(tPlain), tPlain);
  // A cited rule prints its page, section and date (AS-2a's RuleSource); written directly as a run of the person.
  const cited = one(`insert into fo_assessment (firm_id, person_id, release_id, content_hash, result, disclaimer_text, disclaimer_locale, run_type, reason, created_by) values ('${A}', '${P}', '${VISIT}', '${"1".repeat(64)}',
    '{"outcome": "NOT_ELIGIBLE", "reasons": [{"kind": "GATE_NOT_MET", "role": "principal", "ref": "sample.document", "words": "Sample: holds a travel document"}], "missing_facts": [], "scores": [], "disclaimer": "Sample: indicative only.",
      "rules": [{"role": "principal", "ref": "sample.document", "words": "Sample: holds a travel document", "state": "not_met", "source": {"url": "https://example.org/sample-page", "section": "Sample section 2", "quote": "Sample quote", "date": "2026-11-30"}}],
      "rules_version": {"release_id": "${VISIT}", "content_hash": "${"1".repeat(64)}"}, "program": {"combination_id": "sample-combination-visit", "name": "Sample visit", "version": 1}}',
    'Sample: indicative only.', 'en-CA', 'RERUN', 'Sample cited run', 'staff:test') returning id`);
  await call("POST", `${P}/assessment/${cited}/review`, R.token, {});
  const tCited = await copyText((await call("POST", `${P}/assessment/${cited}/share`, R.token, {})).body.file_key);
  ok("AS-2c DW4 pass (a cited rule): the rule it failed is named, Not met, with its page, section and the day it was read; rules as of that day",
    /Outcome: Not eligible/.test(tCited) && tCited.includes("Sample: holds a travel document: Not met. Source: Sample section 2, https://example.org/sample-page (read 2026-11-30)") && tCited.includes("Rules as of: 2026-11-30"), tCited);

  // ---------------------------------------------------------------------------------------------- DW5: no fact, no one else's
  const lOther = await lead("Client Q");
  await call("PUT", `${lOther.person.id}/assessment/facts`, R.token, { facts: [{ role: "principal", key: "sample.private_note", value: OTHER }] });
  const everything = [tOver, tPlain, tCited, await copyText(off.body.file_key), await copyText(sEngaged.body.file_key)].join("\n");
  ok("AS-2c DW5 pass: no copy holds a fact value (the person's own answer, true or the typed words) nor another person's answer or name",
    !everything.includes(CANARY) && !everything.includes(OTHER) && !/Client Q/.test(everything) && !/\btrue\b|private_note|sample\.travel_document/.test(everything), everything.slice(0, 400));
  ok("AS-2c DW5 fail (the read is real): the copy does name its own client and firm (words the client gave, and the firm's name)",
    /Prepared by .+ for Client P Sample\./.test(tPlain) && /for Client N Sample\./.test(await copyText(sEngaged.body.file_key)), tPlain.slice(0, 200));

  // ---------------------------------------------------------------------------------------------- DW6: nothing is sent
  const msgTables = sql(`select string_agg(table_name, ',') from information_schema.tables where table_schema = 'public' and table_name in ('msg_outbox', 'msg_event', 'msg_email')`).split(",");
  const msgRows = msgTables.map((t) => Number(one(`select count(*) from ${t}`))).reduce((a, b) => a + b, 0);
  ok("AS-2c DW6 pass: after every share, no message row exists (no outbox, event or email row): the share itself sends nothing", msgTables.length >= 2 && msgRows === 0, { msgTables, msgRows });
  ok("AS-2c DW6 fail (it was stored): each share's file exists under the firm's assessment folder with the hash on its row",
    (await Promise.all(sql(`select file_key || '|' || sha256 from fo_assessment_share`).split("\n").map(async (l) => { const [k, h] = l.split("|"); const f = await files.get(A, k); return !!f && f.sha256 === h && /^assessment\//.test(k); }))).every(Boolean), sql(`select file_key from fo_assessment_share`));

  // ---------------------------------------------------------------------------------------------- DW7: the audit line
  const lines = sql(`select entity_key || '|' || coalesce(detail::text, '') || '|' || summary from audit_event where action = 'assessment.shared' order by id`).split("\n").filter(Boolean);
  const rowsN = Number(one(`select count(*) from fo_assessment_share`));
  const shaOf = (id: string) => one(`select sha256 from fo_assessment_share where id = '${id}'`);
  ok(`AS-2c DW7 pass: one audit line per share (${rowsN}), each naming its run and the file's sha256`,
    lines.length === rowsN && lines.every((l) => { const [id] = l.split("|"); return l.includes(shaOf(id)) && l.includes("assessmentId"); }), lines.slice(0, 2));
  ok("AS-2c DW7 fail: no audit line holds a fact value, the consultant's note or the override's reason",
    !lines.some((l) => l.includes(CANARY) || l.includes(NOTE) || l.includes("Sample reason kept") || /"value"/.test(l)), lines.filter((l) => l.includes(CANARY)));

  // ---------------------------------------------------------------------------------------------- DW8: the firm wall
  const cross = await call("POST", `${P}/assessment/${aP}/share`, B.token, {});
  const before8 = shares(aP);
  ok("AS-2c DW8 fail: firm B's owner sharing firm A's assessment → 404, nothing stored", cross.status === 404 && shares(aP) === before8, cross);
  const wrongPerson = await call("POST", `${lOther.person.id}/assessment/${aP}/share`, R.token, {});
  const bad = await call("POST", `${P}/assessment/not-a-uuid/share`, R.token, {});
  const extra = await call("POST", `${P}/assessment/${aP}/share`, R.token, { send: true });
  ok("AS-2c DW8 pass (the one 404): a run of another person → 404; a malformed id → 404; a body field → 422 (nothing to send, nothing to change)",
    wrongPerson.status === 404 && bad.status === 404 && extra.status === 422, [wrongPerson.status, bad.status, extra.status]);

  // ---------------------------------------------------------------------------------------------- DW9: kept
  const frozen = tried(`update fo_assessment_share set sha256 = repeat('0', 64)`);
  const gone = tried(`delete from fo_assessment_share`);
  ok("AS-2c DW9 fail: a copy's row cannot be changed or removed (insert-only)", /written once/.test(frozen) && /written once/.test(gone), [frozen, gone]);
  const badKey = tried(`insert into fo_assessment_share (firm_id, assessment_id, file_key, sha256, content_type, shared_by) values ('${A}', '${aP}', 'elsewhere/x.pdf', repeat('a', 64), 'application/pdf', 'staff:test')`);
  ok("AS-2c DW9 fail: a row naming a key outside the run's assessment folder is refused (the shape check)", /fo_assessment_share_shape/.test(badKey), badKey);
  const otherRun = tried(`insert into fo_assessment_share (firm_id, assessment_id, file_key, sha256, content_type, shared_by) values ('${A}', '${aP}', 'assessment/${aNeutral}/client-copy-aaaaaaaaaaaa.pdf', repeat('a', 64), 'application/pdf', 'staff:test')`);
  ok("AS-2c DW9 fail (Copilot, Lead 31): a row whose key is in another run's folder of the same firm is refused (the shape check)", /fo_assessment_share_shape/.test(otherRun), otherRun);
  ok("AS-2c DW9 pass: the shared time is the database's; the export lists the table and its files", one(`select count(*) from fo_assessment_share where shared_at > now() - interval '1 hour'`) === String(rowsN)
    && (await import("../api/src/front-office/export/sections.ts")).FO_TABLES.some((t) => t[2] === "FoAssessmentShare"));

  // ---------------------------------------------------------------------------------------------- DW11: review round 1 (I1, I2, N3, N4)
  // I1: a client the case side made (a case client linked to the person) has no prospect: it is a client, not a lead.
  const lC = await lead("Zoë Client");
  const aC = await runOn(lC.person.id);
  await call("POST", `${lC.person.id}/assessment/${aC}/review`, R.token, {});
  const cNone = await call("POST", `${lC.person.id}/assessment/${aC}/share`, R.token, {});
  const wsId = one(`select id from workspace order by created_at limit 1`);
  sql(`select set_config('app.firm_id', '${A}', false); insert into case_client (id, workspace_id, firm_key, firm_id, client_number, display_name, display_kind, fo_person_id, created_by)
    values (gen_random_uuid(), '${wsId}', 'sample-firm', '${A}', 9901, 'Zoë Client Sample', 'PERSON', '${lC.person.id}', 'user-O')`);
  const cYes = await call("POST", `${lC.person.id}/assessment/${aC}/share`, R.token, {});
  const tC = cYes.status === 201 ? await copyText(cYes.body.file_key) : "";
  ok("AS-2c DW11 pass (review I1, N3): a case client linked to the person, with no prospect, is a client → 201; an accented name prints as itself (WinAnsi), not \"?\"",
    cNone.status === 409 && cNone.body.code === "ENGAGE_FIRST" && cYes.status === 201 && tC.includes("for Zoë Client Sample.") && !tC.includes("Zo?"), { cNone: cNone.body?.code, cYes: cYes.body, t: tC.slice(0, 160) });
  // I2: a run of 12 rules failing only the last: the failed rule leads the copy (never cut); N4: a question with no wording
  // (the engine's fallback to its key) prints in words, never the key.
  const rule = (i: number, state: string) => `{"role": "principal", "ref": "sample.rule_${i}", "words": "Sample rule ${i}", "state": "${state}", "source": {"sample": true}}`;
  const many = one(`insert into fo_assessment (firm_id, person_id, release_id, content_hash, result, disclaimer_text, disclaimer_locale, run_type, reason, created_by) values ('${A}', '${P}', '${VISIT}', '${"1".repeat(64)}',
    '{"outcome": "NOT_ELIGIBLE", "reasons": [{"kind": "GATE_NOT_MET", "role": "principal", "ref": "sample.rule_12", "words": "Sample rule 12"}, {"kind": "FACT_MISSING", "role": "principal", "ref": "sample.no_wording", "words": "sample.no_wording"}],
      "missing_facts": [], "scores": [], "disclaimer": "Sample: indicative only.", "rules": [${Array.from({ length: 11 }, (_x, i) => rule(i + 1, "met")).join(", ")}, ${rule(12, "not_met")}],
      "rules_version": {"release_id": "${VISIT}", "content_hash": "${"1".repeat(64)}"}, "program": {"combination_id": "sample-combination-visit", "name": "Sample visit", "version": 1}}',
    'Sample: indicative only.', 'en-CA', 'RERUN', 'Sample twelve rules', 'staff:test') returning id`);
  await call("POST", `${P}/assessment/${many}/review`, R.token, {});
  const tMany = await copyText((await call("POST", `${P}/assessment/${many}/share`, R.token, {})).body.file_key);
  ok("AS-2c DW11 fail (review I2): the 12th rule, the one failed, is in the copy (Not met, first), the cut drops met ones and counts them",
    tMany.includes("- Sample rule 12: Not met.") && tMany.indexOf("Sample rule 12:") < tMany.indexOf("Sample rule 1:") && !tMany.includes("Sample rule 11:") && tMany.includes("And 2 more rules"), tMany.slice(0, 400));
  ok("AS-2c DW11 fail (review N4): a needed answer whose words are only its key prints in words, never the key", !tMany.includes("sample.no_wording") && tMany.includes("One more answer"), tMany.slice(-400));

  // A rule saved with no source (RuleLine.source null) is labelled Sample, never "not given" (AGENTS rule 4; Copilot, Lead 31).
  const unsourced = one(`insert into fo_assessment (firm_id, person_id, release_id, content_hash, result, disclaimer_text, disclaimer_locale, run_type, reason, created_by) values ('${A}', '${P}', '${VISIT}', '${"2".repeat(64)}',
    '{"outcome": "LIKELY_ELIGIBLE", "reasons": [], "missing_facts": [], "scores": [], "disclaimer": "Sample: indicative only.", "rules": [{"role": "principal", "ref": "sample.unsourced", "words": "Sample unsourced rule", "state": "met", "source": null}],
      "rules_version": {"release_id": "${VISIT}", "content_hash": "${"2".repeat(64)}"}, "program": {"combination_id": "sample-combination-visit", "name": "Sample visit", "version": 1}}',
    'Sample: indicative only.', 'en-CA', 'RERUN', 'Sample unsourced rule', 'staff:test') returning id`);
  await call("POST", `${P}/assessment/${unsourced}/review`, R.token, {});
  const uShare = await call("POST", `${P}/assessment/${unsourced}/share`, R.token, {});
  const tUnsourced = uShare.status === 201 ? await copyText(uShare.body.file_key) : `status ${uShare.status}`;
  ok("AS-2c DW11 fail (Copilot, Lead 31): a rule with no source prints the Sample label, never \"not given\"",
    /Sample unsourced rule: Met\. Source: Sample \(not an official value\)/.test(tUnsourced) && !/not given/.test(tUnsourced), tUnsourced.slice(0, 400));

  // ---------------------------------------------------------------------------------------------- DW12: the firm's day (LR-138)
  // Two zones 25 hours apart: at any instant their days differ, so at least one differs from the UTC day.
  const madeOn: { zone: string; ok: boolean; got: string }[] = [];
  for (const zone of ["Pacific/Kiritimati", "Pacific/Pago_Pago"]) {
    await writeSetting(db, { firmId: A, key: TIME_ZONE.key, value: zone, by: "seed:as2c", workspaceId: ws });
    const before = localDate(zone, new Date()), r = await call("POST", `${P}/assessment/${aP}/share`, R.token, {}), after = localDate(zone, new Date());
    const got = r.status === 201 ? (/Copy made on (\d{4}-\d{2}-\d{2})/.exec(await copyText(r.body.file_key))?.[1] ?? "") : `status ${r.status}`;
    madeOn.push({ zone, ok: got === before || got === after, got });
  }
  await writeSetting(db, { firmId: A, key: TIME_ZONE.key, value: "America/Toronto", by: "seed:as2c", workspaceId: ws });
  ok("AS-2c DW12 pass: the copy's \"Copy made on\" day is the firm's day in its zone (UTC+14 and UTC-11 both)", madeOn.every((x) => x.ok), madeOn);
  ok("AS-2c DW12 fail: the two zones' days differ, so a UTC day would fail one of them", madeOn.length === 2 && madeOn[0].got !== madeOn[1].got, madeOn);

  // ---------------------------------------------------------------------------------------------- DW10: erasure says so
  const { KEPT_SQL, keptNote } = await import("../api/src/front-office/erase/eraser.ts");
  const q = KEPT_SQL.find(([c]) => c === "assessment_copies_not_yet_erasable")?.[1] ?? "";
  const keptOf = (pid: string) => Number(one(q.replace(/\$1::uuid/g, `'${A}'::uuid`).replace(/\$2::uuid/g, `'${pid}'::uuid`)));
  const mine = Number(one(`select count(*) from fo_assessment_share s join fo_assessment a on a.id = s.assessment_id where a.person_id = '${P}'`));
  ok("AS-2c DW10 pass: an erasure of a person with client copies counts them as kept, in words (\"not yet erasable\": their clearing is a later row), never silently",
    !!q && mine > 0 && keptOf(P) === mine && /Kept \(not yet erasable\): assessment client copies \d+\./.test(keptNote([{ cls: "assessment_copies_not_yet_erasable", n: mine }], "Cleared: none.")), { mine, kept: q ? keptOf(P) : "no class" });
  ok("AS-2c DW10 fail: a person with no copy has none counted (another firm's or person's copies never count)", !!q && keptOf(lOther.person.id) === 0, q ? keptOf(lOther.person.id) : "no class");
} catch (e) {
  fail++; console.log(`FAIL  AS-2c: the suite stopped — ${String((e as Error)?.stack ?? e).slice(0, 1500)}`);
} finally {
  for (const a of apps) await a.close().catch(() => undefined);
  await owner.$disconnect();
  try { execFileSync(join(BIN, "dropdb"), [...PG, "--if-exists", "--force", DB]); } catch { /* left for the sweep */ }
  rmSync(FILES, { recursive: true, force: true });
}
console.log(`\nAS-2c: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
