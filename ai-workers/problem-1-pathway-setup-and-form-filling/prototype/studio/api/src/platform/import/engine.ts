// PF-10b part 1 (R1.35; map row 35; AG-18-1, -6, -8, -9, -11, -12, -13, -15, -16, -17, -19, -20, -38, -49, -52, -54, -58): the
// one import engine. Upload a CSV (FilesPort, its SHA-256 on the batch) → map columns (a saved mapping per source offered
// first) → a DRY RUN checks every row (CREATE | MERGE | SKIP | ERROR, {field, rule} reasons, never a value) and writes no
// record → the RUN, only for the dry run's code and after the Owner's attestation for personal data, is a PF-14 job: each
// row in its own transaction, re-checked, its natural key locked, its RUN row keyed (batch, RUN, row) so a job started
// again writes no row twice. One audit line per step, counts only. The firm is the session's; PF-12's walls hold every table.
// Part 2 (AG-18-17, -21, -22, -39, -40, -41): the result report (a formula-safe CSV of every row), a PF-18n notification
// when a run or an undo ends, and the UNDO within the window as a job: per record the run created or merged, in its own
// transaction, the target's "worked on since" test, then remove or restore; an UNDO row (batch, UNDO, row) so a stopped
// undo resumes without touching a record twice; a record worked on since is kept and listed (UNDO SKIP with its reason).
// AG18-CLOSEDa (CR-560 part a; AG-18-10; concept addendum screens/PF-10s/concept-addendum-ag18-closeda.md): a target with a
// PROGRAM field gets a program map. GET :id/programs lists the column's distinct names in groups with a suggestion each
// (programs.ts) and the firm's choices (ImportPrograms: the newest startable releases by combination key, and the firm's
// services); the dry run takes the map, refuses a program or service that is not the firm's (404, one wording), keeps it
// in the batch's mapping, in its hash and in the saved mapping (with the release version). check() gets the mapped
// program in a named argument; an unconfirmed group maps to nothing, so its rows carry ENGINE_RULE.noProgram (BUILD-13).
import type { Prisma, PrismaClient } from "@prisma/client";
import { z } from "zod";
import type { AuditPort } from "../../../../ports/audit.ts";
import type { FilesPort } from "../../../../ports/files.ts";
import type { JobPort } from "../../../../ports/jobs.ts";
import { NOTIFICATION_KIND, type NotificationPort } from "../../../../ports/notifications.ts";
import { ENGINE_RULE, ImportRowRefused, ImportTargetUnavailable, MAX_REASONS, Mapping, ProgramMap, Reason, mappingFaults, suggestMapping, type CheckOptions, type ImportContext, type ImportPrograms, type ImportTarget, type ImportTargets, type ProgramGroup } from "../../../../ports/import-target.ts";
import { FIELD_ERROR_STATUS, idParam, parseInput, query } from "../http/input.ts";
import { actorWord } from "../identity/audit.ts";
import { problem, type StaffContext } from "../identity/keys.ts";
import { withFirm } from "../firm-scope.ts";
import { CsvRefused, readCsv, safeCell, type Csv } from "./csv.ts";
import { canonicalGroups, groupNames, picksOf, programNames, suggestFor } from "./programs.ts";

type Tx = Prisma.TransactionClient;
export const RUN_KEY = "agent/import:run";
export const VIEW_KEY = "agent/import:view-report";
export const UNDO_KEY = "agent/import:undo";
/** The job that writes a batch's rows (PF-14's runner; one key per start, so a stopped job can be queued again). */
export const RUN_JOB = "platform.import.run";
/** The job that undoes a batch (AG-18-39: asynchronous, audited; the batch is UNDOING meanwhile). */
export const UNDO_JOB = "platform.import.undo";
/** The attestation's wording (AG-18-49; Sample wording, Unconfirmed: no counsel). A new wording is a new version. */
export const ATTESTATION = { version: "2026-11-25.1", unconfirmed: "Unconfirmed: no counsel",
  words: "I confirm, as an Owner of this firm, that the firm may lawfully transfer the personal data in the files we import, and that the people in them were told how the firm uses their data." } as const;
/** The importer's declaration for a consent column (AG-18-45; Sample wording). */
export const DECLARATION = "I declare that each person marked \"yes\" in the consent column agreed to receive that kind of message from our firm, and that we can show how.";
/** How long a finished batch can be undone (AG-18-39, Sample 14 days). */
export const UNDO_DAYS = 14;
const PAGE = 50;

/** The words a person reads for a reason's rule (a target's own rules fall back to their name). */
export const RULE_WORDS: Record<string, string> = {
  required: "is required", duplicate_in_file: "is the same as an earlier row of this file (that row is imported)", nothing_new: "is already on the record: nothing to add",
  program_gone: "was retired or switched off after the import started, so this row was not imported", cell_count: "has a different number of cells from the header", not_email: "is not an email address", not_phone: "is not a phone number",
  not_language: "is not a language code (for example en or fr)", not_allowed_value: "is not one of the allowed values", too_long: "is too long",
  no_contact: "needs an email or a phone", write_failed: "could not be saved (nothing of it was imported)", name_needed: "needs a given or family name", needs_email: "needs an email (consent is for email)", not_text: "has characters that cannot be saved",
  // The undo's reasons for keeping a record (AG-18-41), the target's own names.
  gone: "was already removed", merged_since: "was merged with another record since the import", edited_since: "was edited since the import",
  linked_since: "has work linked to it since the import (a lead, call, note, booking, case or payment)", messaged_since: "was sent a message since the import",
  consent_changed: "had its consent changed since the import", undo_failed: "could not be undone (left as it is)",
};
/** AG18-CLOSEDa: BUILD-13's line, said as it is (no field label before it). */
export const NO_PROGRAM_LINE = "No program or service: not imported as a case";
/** AG18-CLOSEDa (BR-4): one wording for another firm's service and a program not in the firm's pack (nothing leaks). */
export const NO_SUCH_PROGRAM = "No such program or service in your firm.";
/** A reason's field in words: the target's label, "Record" for the undo's own reasons (about the whole record), else the name. */
const FIELD_WORDS: Record<string, string> = { record: "Record" };
/** AG18-CASE: a target's own `lines` are said as they are; its `ruleWords` follow the field's label like the engine's own. */
export const reasonWords = (t: ImportTarget<unknown> | undefined, r: Reason) => r.rule === ENGINE_RULE.noProgram ? NO_PROGRAM_LINE : t?.lines && Object.hasOwn(t.lines, r.rule) ? t.lines[r.rule] : `${t?.fields.find((f) => f.key === r.field)?.label ?? FIELD_WORDS[r.field] ?? r.field}: ${(t?.ruleWords && Object.hasOwn(t.ruleWords, r.rule) ? t.ruleWords[r.rule] : undefined) ?? RULE_WORDS[r.rule] ?? r.rule.replace(/_/g, " ")}`;

export type ImportDeps = { db: PrismaClient; audit: AuditPort<Tx>; files: FilesPort; targets: ImportTargets<Tx>; jobs: JobPort; notifications: NotificationPort<Tx>; now?: () => Date;
  /** AG18-CLOSEDa: what program names may be mapped to; none given: no program and no service (every group maps to nothing). */
  programs?: ImportPrograms };
/** The outcome words of the result report (AG-18-21) and of the undo's rows. */
export const OUTCOME_WORDS = { CREATE: "Created", MERGE: "Merged", SKIP: "Skipped", ERROR: "Not imported" } as const;
export const UNDO_WORDS = { CREATE: "Removed", MERGE: "Put back as before", SKIP: "Kept", ERROR: "Not undone" } as const;
const TRANSIENT = ["P1001", "P1002", "P1008", "P1017", "P2024"];
const dateWords = (d: Date) => new Intl.DateTimeFormat("en-CA", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(d);

const sha256 = async (s: string | Uint8Array) => Buffer.from(await crypto.subtle.digest("SHA-256", new Uint8Array(typeof s === "string" ? new TextEncoder().encode(s) : s))).toString("hex");
// AG18-CLOSEDa (challenge M2): the program map is part of the code, so a dry run that changes only the map has a new one;
// a mapping without one hashes exactly as before.
const canonical = (m: Mapping) => JSON.stringify({ columns: Object.fromEntries(Object.entries(m.columns).sort(([a], [b]) => (a < b ? -1 : 1))), declared: m.declared, ...(m.programs ? { programs: canonicalGroups(m.programs.groups) } : {}) });
/** AG18-CLOSEDa: the target's PROGRAM field, if it declares one. */
const programField = (t: ImportTarget<unknown>) => t.fields.find((f) => f.kind === "PROGRAM");
const picksCache = new WeakMap<object, Map<string, string | null>>();
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SourceName = z.string().trim().min(1, "This is required.").max(200, "At most 200 characters.").refine((v) => /[\p{L}\p{N}]/u.test(v) && !/[\p{Cc}\p{Cf}\u2028\u2029]/u.test(v), "Name the source in ordinary words (letters or digits, one line).");
const DryRunBody = z.strictObject({ columns: Mapping.shape.columns, declared: z.boolean().default(false), saveMapping: z.boolean().default(true), programs: ProgramMap.optional() });
const RunBody = z.strictObject({ dryRunHash: z.string().regex(/^[0-9a-f]{64}$/, "This is not a dry run's code.") });
const UndoBody = z.strictObject({ confirm: z.literal(true, { message: "Confirm that you want to undo this import." }) });
const AttestBody = z.strictObject({ version: z.literal(ATTESTATION.version, { message: "The attestation's wording has changed: read it again." }), confirm: z.literal(true, { message: "Tick the box to confirm." }) });

const fail = (status: number, code: string, detail: string, extra: Record<string, unknown> = {}): never => problem(status, status === 409 ? "Not now" : "Not imported", detail, { code, ...extra });
/** PF-28: the query strings, each key named (an unknown one is refused 422, naming it). */
export const UploadQuery = query("target", "source", "name");
export const RowsQuery = query("outcome", "page", "phase");
export const ListQuery = query("page");
export const ProgramsQuery = query("column");

export class ImportService {
  private readonly now: () => Date;
  constructor(private readonly d: ImportDeps) { this.now = d.now ?? (() => new Date()); }

  private target(key: string): ImportTarget<Tx> { return this.d.targets.get(key) ?? fail(404, "NO_SUCH_TARGET", "There is nothing to import into by that name."); }
  private async batch(db: Tx | PrismaClient, s: StaffContext, id: string) {
    const b = UUID.test(id) ? await db.platImportBatch.findFirst({ where: { firmId: s.firmId, id: id.toLowerCase() } }) : null;
    return b ?? fail(404, "NO_SUCH_IMPORT", "No such import in your firm.");
  }
  private async file(s: StaffContext, b: { fileKey: string; fileSha256: string }): Promise<Csv> {
    const f = await this.d.files.get(s.firmId, b.fileKey);
    if (!f || f.sha256 !== b.fileSha256) fail(409, "FILE_CHANGED", "The uploaded file cannot be read back as it was: upload it again.");
    return readCsv(f!.bytes);
  }
  /** GET targets: what can be imported, each field with its words, and the wordings a person ticks. */
  targets() {
    return {
      targets: this.d.targets.list().map((t) => ({ key: t.key, label: t.label, personalData: t.personalData, keyField: t.keyField, fields: t.fields })),
      attestation: ATTESTATION, declaration: DECLARATION,
    };
  }
  /** GET attestation: the firm's latest attestation of the current wording, if any. */
  async attestation(s: StaffContext) {
    const a = await this.d.db.platImportAttestation.findFirst({ where: { firmId: s.firmId, wordingVersion: ATTESTATION.version }, orderBy: { at: "desc" } });
    return { current: a ? { id: a.id, at: a.at.toISOString(), byStaffId: a.ownerStaffId } : null, wording: ATTESTATION, canAttest: s.roles.includes("OWNER") };
  }
  /** POST attestation: an Owner attests the current wording (AG-18-49); the database also refuses anyone else. */
  async attest(s: StaffContext, raw: unknown) {
    if (!s.roles.includes("OWNER")) fail(403, "OWNER_ONLY", "Only an Owner of the firm gives this confirmation.");
    parseInput(AttestBody, raw ?? {});
    return this.d.db.$transaction(async (tx) => {
      const a = await tx.platImportAttestation.create({ data: { firmId: s.firmId, ownerStaffId: s.staffId, wordingVersion: ATTESTATION.version } });
      await this.d.audit.record(tx, { firmId: s.firmId, actor: actorWord(s.staffId), action: "platform.import.attested", entity: "plat_import_attestation", entityKey: a.id, summary: "An Owner confirmed the firm may import personal data.", detail: { wordingVersion: ATTESTATION.version }, before: null, after: { wordingVersion: ATTESTATION.version } });
      return { id: a.id, at: a.at.toISOString() };
    });
  }
  /** POST /imports (a text/csv body): stores the file and makes a DRAFT batch; answers its columns, the first rows'
   *  cells (for the person mapping them) and the mapping offered (the saved one for this source, else by header). */
  async upload(s: StaffContext, q: z.output<typeof UploadQuery>, bytes: Uint8Array) {
    const t = this.target(String(q.target ?? ""));
    const src = SourceName.safeParse(q.source ?? "");
    if (!src.success) problem(FIELD_ERROR_STATUS, "Not imported", "Name where the file comes from.", { code: "INVALID_INPUT", fields: { source: src.error.issues[0].message } });
    let csv: Csv;
    try { csv = readCsv(bytes); } catch (e) { if (e instanceof CsvRefused) fail(FIELD_ERROR_STATUS, e.code, e.message); throw e; }
    const id = crypto.randomUUID(), key = `imports/${id}.csv`;
    const put = await this.d.files.put(s.firmId, key, bytes, "text/csv");
    const sourceName = src.data!;
    const saved = await this.d.db.platImportMapping.findFirst({ where: { firmId: s.firmId, sourceName, targetKey: t.key } });
    const savedMapping = saved ? Mapping.safeParse(saved.mapping) : null;
    const offered: Mapping = savedMapping?.success && !mappingFaults(t, csv!.header, savedMapping.data).length ? { ...savedMapping.data, declared: false } : suggestMapping(t, csv!.header);
    // AG18-CLOSEDa (BR-7): the saved program map is offered again, whatever its columns.
    if (programField(t) && savedMapping?.success && savedMapping.data.programs) offered.programs = savedMapping.data.programs;
    const b = await this.d.db.$transaction(async (tx) => {
      const b = await tx.platImportBatch.create({ data: { id, firmId: s.firmId, targetKey: t.key, sourceName, fileKey: key, fileSha256: put.sha256, fileKind: "CSV", mapping: offered, importerStaffId: s.staffId } });
      await this.d.audit.record(tx, { firmId: s.firmId, actor: actorWord(s.staffId), action: "platform.import.uploaded", entity: "plat_import_batch", entityKey: id, summary: `A file of ${csv!.rows.length} rows was uploaded to import into ${t.label}.`, detail: { batchId: id, target: t.key, rows: csv!.rows.length, columns: csv!.header.length }, before: null, after: { state: "DRAFT", target: t.key } });
      return b;
    });
    return { ...(await this.view(s, b.id)), mappingFrom: savedMapping?.success && offered.columns === savedMapping.data.columns ? "saved" : "headers" };
  }
  /** POST /imports/:id/dry-run: checks the mapping, then every row; writes the preview rows and the dry-run hash. */
  async dryRun(s: StaffContext, id: string, raw: unknown) {
    const bid = idParam(id, "import"), body = parseInput(DryRunBody, raw ?? {});   // PF-28: the id's form, then the input, then the lookup
    const b0 = await this.batch(this.d.db, s, bid), t = this.target(b0.targetKey);
    if (!["DRAFT", "DRY_RUN_READY"].includes(b0.state)) fail(409, "ALREADY_RUN", "This import has run: start a new import to change it.");
    const csv = await this.file(s, b0);
    const mapping: Mapping = { columns: Object.fromEntries(csv.header.map((h) => [h, Object.hasOwn(body.columns, h) ? body.columns[h] : null])), declared: body.declared };
    const faults = mappingFaults(t, csv.header, { ...mapping, columns: { ...mapping.columns, ...Object.fromEntries(Object.keys(body.columns).filter((c) => !csv.header.includes(c)).map((c) => [c, body.columns[c]])) } });
    if (faults.length) fail(FIELD_ERROR_STATUS, "MAPPING_REFUSED", "The column mapping cannot be used: see each column named.", { faults: faults.map((f) => ({ ...f, words: mappingWords(t, f) })) });
    const consentMapped = Object.values(mapping.columns).some((k) => t.fields.find((f) => f.key === k)?.kind === "CONSENT");
    if (consentMapped && !mapping.declared) fail(FIELD_ERROR_STATUS, "DECLARATION_NEEDED", "A consent column is mapped: tick the declaration that the people agreed, or leave that column unmapped.", { declaration: DECLARATION });
    const programs = await this.programMap(s, t, csv, mapping, body.programs);
    if (programs) mapping.programs = programs;
    const att = t.personalData ? await this.d.db.platImportAttestation.findFirst({ where: { firmId: s.firmId, wordingVersion: ATTESTATION.version }, orderBy: { at: "desc" } }) : null;
    const plan = await this.plan(this.d.db, s.firmId, t, csv, mapping);
    const hash = await sha256(`${b0.fileSha256}\n${t.key}@${t.version}\n${canonical(mapping)}`);
    await this.d.db.$transaction(async (tx) => {
      const b = await tx.platImportBatch.findFirstOrThrow({ where: { firmId: s.firmId, id: b0.id } });
      if (!["DRAFT", "DRY_RUN_READY"].includes(b.state)) fail(409, "ALREADY_RUN", "This import has run: start a new import to change it.");
      await tx.platImportRow.deleteMany({ where: { firmId: s.firmId, batchId: b.id, phase: "DRY_RUN" } });
      await tx.platImportBatch.update({ where: { id: b.id }, data: { mapping, dryRunHash: hash, state: "DRY_RUN_READY", attestationId: att?.id ?? null } });
      await tx.platImportRow.createMany({ data: plan.map((p) => ({ firmId: s.firmId, batchId: b.id, phase: "DRY_RUN" as const, rowNumber: p.row, outcome: p.outcome, reasons: p.reasons, recordKind: p.recordId ? t.recordKind : null, recordId: p.recordId })) });
      if (body.saveMapping) {
        // AG18-CLOSEDa (M2, BR-7): the program map is saved with the columns; names of earlier files this one lacks are kept.
        const before = programs ? Mapping.safeParse((await tx.platImportMapping.findFirst({ where: { firmId: s.firmId, sourceName: b.sourceName, targetKey: t.key } }))?.mapping) : null;
        const saved = { columns: mapping.columns, declared: false, ...(programs ? { programs: { groups: keptGroups(programs.groups, before?.success ? before.data.programs?.groups ?? [] : []) } } : {}) };
        await tx.platImportMapping.upsert({ where: { firmId_sourceName_targetKey: { firmId: s.firmId, sourceName: b.sourceName, targetKey: t.key } }, create: { firmId: s.firmId, sourceName: b.sourceName, targetKey: t.key, mapping: saved, savedBy: s.staffId }, update: { mapping: saved, savedBy: s.staffId, savedAt: this.now() } });
      }
      const totals = tally(plan.map((p) => p.outcome));
      await this.d.audit.record(tx, { firmId: s.firmId, actor: actorWord(s.staffId), action: "platform.import.dry_run", entity: "plat_import_batch", entityKey: b.id, summary: `Dry run: ${totals.CREATE} to create, ${totals.MERGE} to merge, ${totals.SKIP} to skip, ${totals.ERROR} with errors.`, detail: { batchId: b.id, target: t.key, ...totals }, before: { state: b.state }, after: { state: "DRY_RUN_READY" } });
    }).catch((e: unknown) => { if ((e as { code?: string }).code === "P2002") fail(409, "PREVIEW_BUSY", "Another preview of this import is being made: look again in a moment."); throw e; });
    return this.view(s, b0.id);
  }
  /** AG18-CLOSEDa: the program map a dry run keeps, or undefined for a target without a PROGRAM field. Only the file's
   *  names are kept, each in one group; a program or service that is not the firm's is refused (404, BR-4) and a program
   *  keeps the version of the release it was mapped against. A name in no group maps to nothing (BR-3). */
  private async programMap(s: StaffContext, t: ImportTarget<Tx>, csv: Csv, mapping: Mapping, given: ProgramMap | undefined): Promise<ProgramMap | undefined> {
    const pf = programField(t);
    if (!pf) return undefined;
    const col = csv.header.findIndex((h) => mapping.columns[h] === pf.key);
    const inFile = new Set(col < 0 ? [] : programNames(csv.rows.map((r) => r[col] ?? "")).map((n) => n.name));
    const opts = given?.groups.some((g) => g.to) ? await this.programOptions(s.firmId) : { programs: [], services: [] };
    const seen = new Set<string>(), groups: ProgramGroup[] = [];
    for (const g of given?.groups ?? []) {
      let to = g.to;
      if (to?.kind === "PROGRAM") { const key = to.key, p = opts.programs.find((x) => x.key === key); if (!p) fail(404, "NO_SUCH_PROGRAM", NO_SUCH_PROGRAM); to = { kind: "PROGRAM", key: p!.key, version: p!.version }; }
      if (to?.kind === "SERVICE") { const id = to.id.toLowerCase(); if (!opts.services.some((x) => x.id === id)) fail(404, "NO_SUCH_PROGRAM", NO_SUCH_PROGRAM); to = { kind: "SERVICE", id }; }
      const names = [...new Set(g.names.map((n) => n.trim()))].filter((n) => inFile.has(n));
      const twice = names.find((n) => seen.has(n));
      if (twice !== undefined) fail(FIELD_ERROR_STATUS, "PROGRAM_MAP_REFUSED", `The program name "${twice.slice(0, 80)}" is in two groups: keep it in one.`);
      names.forEach((n) => seen.add(n));
      if (names.length) groups.push({ names: names.sort(), to, confirmed: g.confirmed });
    }
    // Stored in one order (the hash's), so the same map sent in another order is the same mapping (PF-10a's trigger).
    return { groups: groups.sort((x, y) => (x.names[0] < y.names[0] ? -1 : x.names[0] > y.names[0] ? 1 : 0)) };
  }
  private async programOptions(firmId: string) { return this.d.programs ? this.d.programs.listFor(firmId) : { programs: [], services: [] }; }
  /** GET /imports/:id/programs?column=: the Programs step (AG18-CLOSEDa §4): the column's names in groups, each with its
   *  rows, its suggestion and the choice offered (the saved map's when it still holds, else the suggestion, never
   *  confirmed), and the firm's programs and services to choose from. */
  async programGroups(s: StaffContext, id: string, raw: unknown) {
    const bid = idParam(id, "import"), q = parseInput(ProgramsQuery, raw ?? {});
    const b = await this.batch(this.d.db, s, bid), t = this.target(b.targetKey), pf = programField(t);
    // Copilot on #6425: a target without a program field gets no firm programs or services (and no configuration read).
    if (!pf) return { field: null, column: null, groups: [], fromSaved: false, programs: [], services: [] };
    const opts = await this.programOptions(s.firmId);
    const csv = await this.file(s, b), col = csv.header.indexOf(String(q.column ?? ""));
    if (col < 0) problem(FIELD_ERROR_STATUS, "Not imported", "Choose a column of this file.", { code: "INVALID_INPUT", fields: { column: "Choose a column of this file." } });
    const stored = Mapping.safeParse(b.mapping), savedGroups = stored.success ? stored.data.programs?.groups ?? [] : [];
    const holds = (to: ProgramGroup["to"]) => !to || (to.kind === "PROGRAM" ? opts.programs.some((p) => p.key === to.key) : opts.services.some((x) => x.id === to.id.toLowerCase()));
    const groups = groupNames(programNames(csv.rows.map((r) => r[col] ?? "")), savedGroups).map((g, i) => {
      const suggestion = suggestFor(g, opts.programs, opts.services);
      const gone = !!g.saved && !holds(g.saved.to);
      const choice = g.saved && !gone ? { to: g.saved.to, confirmed: g.saved.confirmed } : { to: suggestion?.to ?? null, confirmed: false };
      return { id: `g${i + 1}`, names: g.names, rows: g.names.reduce((n, x) => n + x.rows, 0), joinedByInitials: g.joinedByInitials, suggestion, choice, fromSaved: !!g.saved, gone };
    });
    return { field: pf.key, column: csv.header[col], groups, fromSaved: !b.dryRunHash && savedGroups.length > 0, ...opts };
  }
  /** A row's mapped cells for check() and, for a target with a PROGRAM field, its program (the cell left out). */
  private checkArgs(t: ImportTarget<Tx>, mapped: Record<string, string>, m: Mapping): [Record<string, string>, CheckOptions | undefined] {
    const pf = programField(t);
    if (!pf) return [mapped, undefined];
    const { [pf.key]: name, ...rest } = mapped;
    let picks = m.programs ? picksCache.get(m.programs) : undefined;
    if (m.programs && !picks) { picks = picksOf(m.programs.groups); picksCache.set(m.programs, picks); }
    return [rest, { program: name === undefined ? null : picks?.get(name) ?? null }];
  }
  /** The program or service a row is imported as ("PROGRAM:<key>" / "SERVICE:<id>"), or null. */
  private pickOfRow(t: ImportTarget<Tx>, header: string[], cells: string[], m: Mapping): string | null {
    const pf = programField(t);
    if (!pf || cells.length !== header.length) return null;
    const mapped: Record<string, string> = {};
    header.forEach((h, k) => { const f = m.columns[h]; const v = cells[k].trim(); if (f && v !== "") mapped[f] = v; });
    return this.checkArgs(t, mapped, m)[1]?.program ?? null;
  }
  /** The outcome of each row against the firm as it is now (read only). */
  private async plan(db: Tx | PrismaClient, firmId: string, t: ImportTarget<Tx>, csv: Csv, m: Mapping) {
    const seen = new Set<string>(), out: { row: number; outcome: "CREATE" | "MERGE" | "SKIP" | "ERROR"; reasons: Reason[]; recordId: string | null }[] = [];
    for (let i = 0; i < csv.rows.length; i++) {
      const r = await this.decide(db, firmId, t, csv.header, csv.rows[i], m, seen);
      out.push({ row: i + 1, outcome: r.outcome, reasons: r.reasons, recordId: r.existing?.id ?? null });
    }
    return out;
  }
  /** One row's outcome: its check, a duplicate earlier in the file, then the firm's record by natural key. */
  private async decide(db: Tx | PrismaClient, firmId: string, t: ImportTarget<Tx>, header: string[], cells: string[], m: Mapping, seen: Set<string>) {
    if (cells.length !== header.length) return { outcome: "ERROR" as const, reasons: [{ field: "row", rule: ENGINE_RULE.cellCount }], existing: null };
    const mapped: Record<string, string> = {};
    header.forEach((h, k) => { const f = m.columns[h]; const v = cells[k].trim(); if (f && v !== "") mapped[f] = v; });
    const reasons: Reason[] = t.fields.filter((f) => f.required && !(f.key in mapped)).map((f) => ({ field: f.key, rule: ENGINE_RULE.required }));
    const [cellsIn, opts] = this.checkArgs(t, mapped, m);
    const c = t.check(cellsIn, opts);
    if ("reasons" in c) reasons.push(...c.reasons);
    if (reasons.length) return { outcome: "ERROR" as const, reasons: reasons.slice(0, MAX_REASONS).map((r) => Reason.parse(r)), existing: null };
    let ok = c as { values: Record<string, string>; naturalKey: string | null };
    // AG18-CLOSEDa (BR-5, BUILD-13): a row whose program maps to nothing is noted; the target decides what it imports.
    let note: Reason[] = opts && opts.program === null ? [{ field: programField(t)!.key, rule: ENGINE_RULE.noProgram }] : [];
    // AG18-CASE: a target that reads the firm's records for a row (resolve) may refuse it, note it, or skip it as a record.
    if (t.resolve) {
      const rr = await t.resolve(db as Tx, firmId, ok.values, opts);
      if ("reasons" in rr) return { outcome: "ERROR" as const, reasons: rr.reasons.slice(0, MAX_REASONS).map((r) => Reason.parse(r)), existing: null };
      note = [...note, ...rr.notes].slice(0, MAX_REASONS).map((r) => Reason.parse(r));
      if (rr.skip) return { outcome: "SKIP" as const, reasons: note, existing: null, values: rr.values };
      ok = { values: rr.values, naturalKey: ok.naturalKey };
    }
    if (ok.naturalKey !== null) {
      if (seen.has(ok.naturalKey)) return { outcome: "SKIP" as const, reasons: [{ field: t.keyField, rule: ENGINE_RULE.duplicateInFile }, ...note], existing: null, values: ok.values };
      seen.add(ok.naturalKey);
      const existing = await t.find(db as Tx, firmId, ok.naturalKey);
      if (existing) {
        const fills = t.fills(existing, ok.values);
        return fills.length ? { outcome: "MERGE" as const, reasons: note, existing, values: ok.values, fills, naturalKey: ok.naturalKey } : { outcome: "SKIP" as const, reasons: [{ field: t.keyField, rule: ENGINE_RULE.nothingNew }, ...note], existing, values: ok.values };
      }
    }
    return { outcome: "CREATE" as const, reasons: note, existing: null, values: ok.values, naturalKey: ok.naturalKey };
  }
  /** POST /imports/:id/run: only for the dry run the person saw (its hash), after the attestation where needed. It moves
   *  the batch to RUNNING and queues the job (STANDARDS §3: never inside a web request); a RUNNING batch whose job
   *  stopped (the worker was lost) is queued again, and the job goes on from the first row it has not written. */
  async run(s: StaffContext, id: string, raw: unknown) {
    const bid = idParam(id, "import"), body = parseInput(RunBody, raw ?? {});
    const b0 = await this.batch(this.d.db, s, bid), t = this.target(b0.targetKey);
    if (["COMPLETED", "PARTIAL", "FAILED", "UNDOING", "UNDONE"].includes(b0.state)) fail(409, "ALREADY_RUN", "This import has already run.");
    if (b0.state === "DRAFT" || !b0.dryRunHash) fail(409, "DRY_RUN_NEEDED", "Run the preview (the dry run) first: nothing is imported without one.");
    if (body.dryRunHash !== b0.dryRunHash) fail(409, "DRY_RUN_CHANGED", "The preview has changed since you looked at it (a new mapping or a new preview): check the new preview, then run it.");
    if (b0.state === "DRY_RUN_READY") {
      const hash = await sha256(`${b0.fileSha256}\n${t.key}@${t.version}\n${canonical(Mapping.parse(b0.mapping))}`);
      if (hash !== b0.dryRunHash) fail(409, "DRY_RUN_CHANGED", "The rules for this kind of record changed since the preview: run the preview again.");
      // The attestation the batch runs under is the one its dry run named (frozen from the run on, PF-10a's trigger).
      if (t.personalData && !b0.attestationId) fail(409, "ATTESTATION_NEEDED", "An Owner of the firm must first confirm the firm may import personal data; then run the preview again.");
      // Breaker M1 (#6425, 7e90c4be): the hash proves the map is the one previewed, not that its programs and services are
      // still offered. A program retired, or a service switched off, since the preview stops the run before anything is written.
      const confirmedTo = (Mapping.parse(b0.mapping).programs?.groups ?? []).filter((g) => g.confirmed && g.to).map((g) => g.to!);
      if (confirmedTo.length) {
        const opts = await this.programOptions(s.firmId);
        const gone = confirmedTo.filter((to) => to.kind === "PROGRAM" ? !opts.programs.some((p) => p.key === to.key) : !opts.services.some((x) => x.id === to.id));
        if (gone.length) fail(409, "PROGRAMS_CHANGED", "A program or service in your map was retired or switched off after the preview, so nothing was imported. Open Programs, map those names again, then preview again.");
      }
      await this.d.db.$transaction(async (tx) => {
        const n = await tx.platImportBatch.updateMany({ where: { firmId: s.firmId, id: b0.id, state: "DRY_RUN_READY", dryRunHash: body.dryRunHash }, data: { state: "RUNNING" } });
        if (n.count !== 1) fail(409, "ALREADY_RUNNING", "This import has already started.");
        await this.d.audit.record(tx, { firmId: s.firmId, actor: actorWord(s.staffId), action: "platform.import.started", entity: "plat_import_batch", entityKey: b0.id, summary: `Import into ${t.label} started.`, detail: { batchId: b0.id, target: t.key }, before: { state: "DRY_RUN_READY" }, after: { state: "RUNNING" } });
      });
    }
    const written = await this.d.db.platImportRow.count({ where: { firmId: s.firmId, batchId: b0.id, phase: "RUN" } });
    await this.d.jobs.enqueue(RUN_JOB, { batchId: b0.id }, { firmId: s.firmId, key: `import:${b0.id}:run:${written}:${Math.floor(this.now().getTime() / 60_000)}` });   // two clicks in a minute: one job
    return this.view(s, b0.id);
  }
  /** The job: writes each row not yet written, each in its own transaction, re-checked against the firm as it is now
   *  (AG-18-17). A row the target refuses is recorded as an error and the run goes on (AG-18-19); only
   *  ImportTargetUnavailable (the store is down) stops the job, to be retried from the first row not written (AG-18-20). */
  async work(firmId: string, batchId: string): Promise<void> {
    const b = await this.d.db.platImportBatch.findFirst({ where: { firmId, id: batchId } });
    if (!b || b.state !== "RUNNING") return;
    const t = this.target(b.targetKey), mapping = Mapping.parse(b.mapping);
    const ctx: ImportContext = { firmId, actor: actorWord(b.importerStaffId), batchId, sourceName: b.sourceName, declared: mapping.declared };
    const csv = await this.file({ firmId } as StaffContext, b);
    const done = new Map((await this.d.db.platImportRow.findMany({ where: { firmId, batchId, phase: "RUN" }, select: { rowNumber: true, outcome: true } })).map((r) => [r.rowNumber, r.outcome]));
    // A later row's duplicate is decided by the earlier rows the file imports: a written row adds its key unless it was
    // an error (as the dry run did), so a resumed job decides exactly as one that never stopped.
    const seen = new Set<string>();
    // Review r3 I3: what is offered is read once per run; each row then holds its own program or service in its write.
    const offered = programField(t) && this.d.programs ? await this.d.programs.offeredCheck(firmId) : null;
    for (let i = 0; i < csv.rows.length; i++) {
      const row = i + 1, had = done.get(row);
      if (had !== undefined) { if (had !== "ERROR") this.keyOf(t, csv.header, csv.rows[i], mapping, seen); continue; }
      const before0 = new Set(seen);
      try {
        await this.d.db.$transaction(async (tx) => {
          const k = this.keyOf(t, csv.header, csv.rows[i], mapping, new Set());
          if (k !== null) await tx.$executeRaw`select pg_advisory_xact_lock(hashtextextended(${`import:${firmId}:${t.key}:${k}`}, 0))`;
          // AG18-CASE review r2 I4: a row whose create already committed (a job stopped after it) is that record, before any
          // re-decision: the firm may have changed since (a program no longer offered, a client merged), and a re-decided
          // error would orphan it. Its reasons are the ones the importer saw in the trial run.
          const made = t.recover ? await t.recover(tx, { ...ctx, rowNumber: row }) : null;
          if (made) {
            const dry = await tx.platImportRow.findFirst({ where: { firmId, batchId, phase: "DRY_RUN", rowNumber: row }, select: { reasons: true } });
            await tx.platImportRow.create({ data: { firmId, batchId, phase: "RUN", rowNumber: row, outcome: "CREATE", reasons: (dry?.reasons ?? []) as Prisma.InputJsonValue, recordKind: t.recordKind, recordId: made.id } });
            this.keyOf(t, csv.header, csv.rows[i], mapping, seen);
            return;
          }
          const r = await this.decide(tx, firmId, t, csv.header, csv.rows[i], mapping, seen);
          // Breaker r2 (#6425): the click's check is not enough (the job writes later, a resumed job skips it), so each
          // row re-checks its own program or service in its own write; one gone since is an error, nothing written.
          const pick = r.outcome === "CREATE" || r.outcome === "MERGE" ? this.pickOfRow(t, csv.header, csv.rows[i], mapping) : null;
          if (pick && !(offered && await offered(tx, pick))) {
            seen.clear(); for (const k of before0) seen.add(k);
            await tx.platImportRow.create({ data: { firmId, batchId, phase: "RUN", rowNumber: row, outcome: "ERROR", reasons: [{ field: programField(t)!.key, rule: ENGINE_RULE.programGone }] } });
            return;
          }
          let recordId: string | null = r.existing?.id ?? null, before: Record<string, string | null> | null = null;
          if (r.outcome === "CREATE") recordId = (await t.create(tx, { ...ctx, rowNumber: row }, r.values!)).id;   // AG18-CASE: the row's re-run key
          if (r.outcome === "MERGE") before = (await t.merge(tx, ctx, r.existing!, r.values!, r.fills!)).before;
          await tx.platImportRow.create({ data: { firmId, batchId, phase: "RUN", rowNumber: row, outcome: r.outcome, reasons: r.reasons, recordKind: recordId ? t.recordKind : null, recordId, beforeImage: before ?? undefined } });
        }, t.recover ? { timeout: 20_000, maxWait: 10_000 } : undefined);   // AG18-CASE breaker r1 M1: longer than the case opening's own 15 s
      } catch (e) {
        seen.clear(); for (const k of before0) seen.add(k);
        // The store or the database is not reachable (a passing fault, re-review N3): the job stops, to be retried.
        if (e instanceof ImportTargetUnavailable || ["P1001", "P1002", "P1008", "P1017", "P2024"].includes(String((e as { code?: string }).code))) throw e;
        if ((await this.d.db.platImportBatch.findFirst({ where: { firmId, id: batchId }, select: { state: true } }))?.state !== "RUNNING") return;   // another job finished it
        // Another job wrote this row first (its write stands), or the target refused the row: recorded, the run goes on.
        const other = await this.d.db.platImportRow.findFirst({ where: { firmId, batchId, phase: "RUN", rowNumber: row }, select: { outcome: true } });
        if (other) { if (other.outcome !== "ERROR") this.keyOf(t, csv.header, csv.rows[i], mapping, seen); continue; }
        // AG18-CASE (breaker r1 M1, M2): the target's create committed in its own transaction and this row's write did not
        // (a slow opening, a resumed job whose inputs changed since): the record it made is this row's, recorded as created.
        const made = t.recover ? await this.d.db.$transaction((tx) => t.recover!(tx, { ...ctx, rowNumber: row })) : null;
        if (made) {
          this.keyOf(t, csv.header, csv.rows[i], mapping, seen);
          // Breaker r2 m5: the trial run's reasons (what the importer saw for this record), never a later re-decision's.
          const dry = await this.d.db.platImportRow.findFirst({ where: { firmId, batchId, phase: "DRY_RUN", rowNumber: row }, select: { reasons: true } });
          await this.d.db.platImportRow.create({ data: { firmId, batchId, phase: "RUN", rowNumber: row, outcome: "CREATE", reasons: (dry?.reasons ?? []) as Prisma.InputJsonValue, recordKind: t.recordKind, recordId: made.id } }).catch((e2: unknown) => { if ((e2 as { code?: string }).code !== "P2002") throw e2; });
          continue;
        }
        const refused = e instanceof ImportRowRefused ? [e.reason] : [{ field: "row", rule: "write_failed" }];   // review r1 I2: a named refusal
        await this.d.db.platImportRow.create({ data: { firmId, batchId, phase: "RUN", rowNumber: row, outcome: "ERROR", reasons: refused } }).catch((e2: unknown) => { if ((e2 as { code?: string }).code !== "P2002") throw e2; });
      }
    }
    const rows = await this.d.db.platImportRow.findMany({ where: { firmId, batchId, phase: "RUN" }, select: { outcome: true } });
    const n = tally(rows.map((r) => r.outcome)), at = this.now();
    const state = n.ERROR === 0 ? "COMPLETED" : n.CREATE + n.MERGE > 0 ? "PARTIAL" : "FAILED";
    await this.d.db.$transaction(async (tx) => {
      const moved = await tx.platImportBatch.updateMany({ where: { firmId, id: batchId, state: "RUNNING" }, data: { state, createdCount: n.CREATE, mergedCount: n.MERGE, skippedCount: n.SKIP, errorCount: n.ERROR, finishedAt: at, undoDeadline: state === "FAILED" ? null : new Date(at.getTime() + UNDO_DAYS * 86_400_000) } });
      if (moved.count !== 1) return;
      await this.d.audit.record(tx, { firmId, actor: ctx.actor, action: "platform.import.finished", entity: "plat_import_batch", entityKey: batchId, summary: `Import into ${t.label} finished: ${n.CREATE} created, ${n.MERGE} merged, ${n.SKIP} skipped, ${n.ERROR} with errors.`, detail: { batchId, target: t.key, ...n }, before: { state: "RUNNING" }, after: { state } });
      // AG-18-22: the importer is told it ended (completed, partly or failed); in the same transaction, so never twice.
      await withFirm(firmId, () => this.d.notifications.notify(tx, { staffId: b.importerStaffId }, NOTIFICATION_KIND.IMPORT_FINISHED, { kind: "import", id: batchId }));
    });
  }
  /** What a row imports (the target's check of its mapped cells), or null when it no longer passes the check. */
  private valuesOf(t: ImportTarget<Tx>, header: string[], cells: string[], m: Mapping): Record<string, string> | null {
    if (cells.length !== header.length) return null;
    const mapped: Record<string, string> = {};
    header.forEach((h, k) => { const f = m.columns[h]; const v = cells[k].trim(); if (f && v !== "") mapped[f] = v; });
    const c = t.check(...this.checkArgs(t, mapped, m));
    return "values" in c ? c.values : null;
  }
  /** A row's natural key, added to `seen`, or null (a row that fails its check or has no key). */
  private keyOf(t: ImportTarget<Tx>, header: string[], cells: string[], m: Mapping, seen: Set<string>): string | null {
    if (cells.length !== header.length) return null;
    const mapped: Record<string, string> = {};
    header.forEach((h, k) => { const f = m.columns[h]; const v = cells[k].trim(); if (f && v !== "") mapped[f] = v; });
    if (t.fields.some((f) => f.required && !(f.key in mapped))) return null;
    const c = t.check(...this.checkArgs(t, mapped, m));
    const key = "naturalKey" in c ? c.naturalKey : null;
    if (key !== null) seen.add(key);
    return key;
  }
  /** GET /imports/:id: the batch, its columns, its mapping and the totals of its preview or its run. */
  async view(s: StaffContext, id: string) {
    const b = await this.batch(this.d.db, s, id), t = this.d.targets.get(b.targetKey);
    const phase = ["DRAFT", "DRY_RUN_READY"].includes(b.state) ? "DRY_RUN" : "RUN";
    const groups = await this.d.db.platImportRow.groupBy({ by: ["phase", "outcome"], where: { firmId: s.firmId, batchId: b.id, phase: { in: [phase, "UNDO"] } }, _count: { _all: true } });
    const totals = { CREATE: 0, MERGE: 0, SKIP: 0, ERROR: 0 }, undone = { CREATE: 0, MERGE: 0, SKIP: 0, ERROR: 0 };
    for (const g of groups) (g.phase === "UNDO" ? undone : totals)[g.outcome] = g._count._all;
    const undoing = b.state === "UNDOING" || b.state === "UNDONE";
    // AG18-CLOSEDa (BR-3): how many rows of the preview or the run are not imported as cases (BUILD-13's line).
    const noProgram = t && programField(t) ? await this.d.db.platImportRow.count({ where: { firmId: s.firmId, batchId: b.id, phase, reasons: { array_contains: [{ rule: ENGINE_RULE.noProgram }] } } }) : 0;
    const f = await this.d.files.get(s.firmId, b.fileKey);
    let header: string[] = [], sample: string[][] = [], rows = 0;
    if (f) try { const c = readCsv(f.bytes); header = c.header; sample = c.rows.slice(0, 3); rows = c.rows.length; } catch { /* stored files were read once; nothing to show */ }
    return {
      id: b.id, target: b.targetKey, targetLabel: t?.label ?? b.targetKey, sourceName: b.sourceName, state: b.state, rows, header, sample,
      mapping: b.mapping, dryRunHash: b.dryRunHash, phase, totals, attestationNeeded: !!t?.personalData && !b.attestationId && phase === "DRY_RUN",
      counts: { created: b.createdCount, merged: b.mergedCount, skipped: b.skippedCount, errors: b.errorCount },
      importerStaffId: b.importerStaffId, createdAt: b.createdAt.toISOString(), finishedAt: b.finishedAt?.toISOString() ?? null, undoDeadline: b.undoDeadline?.toISOString() ?? null,
      canUndo: (b.state === "COMPLETED" || b.state === "PARTIAL") && !!b.undoDeadline && b.undoDeadline > this.now(),
      programField: t ? programField(t)?.key ?? null : null, noProgram,
      undo: undoing ? { removed: undone.CREATE, restored: undone.MERGE, kept: undone.SKIP, errors: undone.ERROR } : null,
    };
  }
  /** GET /imports/:id/rows: one page of the preview's or the run's rows, each reason in words (never a cell's value). */
  async rows(s: StaffContext, id: string, raw: unknown) {
    const bid = idParam(id, "import"), q = parseInput(RowsQuery, raw ?? {});
    const b = await this.batch(this.d.db, s, bid), t = this.d.targets.get(b.targetKey);
    const phase = q.phase === "UNDO" && (b.state === "UNDOING" || b.state === "UNDONE") ? "UNDO" : ["DRAFT", "DRY_RUN_READY"].includes(b.state) ? "DRY_RUN" : "RUN";
    const outcome = q.outcome && ["CREATE", "MERGE", "SKIP", "ERROR"].includes(q.outcome) ? (q.outcome as "CREATE") : undefined;
    const page = Math.max(1, Math.min(10_000, Number.parseInt(q.page ?? "1", 10) || 1));
    const where = { firmId: s.firmId, batchId: b.id, phase: phase as "RUN" | "UNDO" | "DRY_RUN", ...(outcome ? { outcome } : {}) };
    const [total, list] = await Promise.all([this.d.db.platImportRow.count({ where }), this.d.db.platImportRow.findMany({ where, orderBy: { rowNumber: "asc" }, skip: (page - 1) * PAGE, take: PAGE })]);
    return { phase, page, pageSize: PAGE, total, rows: list.map((r) => ({ row: r.rowNumber, outcome: r.outcome, reasons: (r.reasons as Reason[]).map((x) => ({ ...x, words: reasonWords(t, x) })), recordKind: r.recordKind, recordId: r.recordId })) };
  }

  /** GET /imports/:id/report: the result report (AG-18-21): one line per row of the file — its outcome, whether it
   *  differs from the preview (AG-18-17), the record it made or matched, its reasons in words, the undo's outcome once
   *  undone — then the row's own cells. Every cell through safeCell (a leading =, +, -, @ is never a formula), UTF-8 with
   *  a byte-order mark for spreadsheets, English (en-CA; the importer's locale is not known yet). One audit line. */
  async report(s: StaffContext, id: string): Promise<{ filename: string; csv: string }> {
    const b = await this.batch(this.d.db, s, idParam(id, "import")), t = this.d.targets.get(b.targetKey);
    if (["DRAFT", "DRY_RUN_READY", "RUNNING"].includes(b.state)) fail(409, "NOT_FINISHED", "The result report is ready when the import has finished.");
    const csv = await this.file(s, b);
    const rows = await this.d.db.platImportRow.findMany({ where: { firmId: s.firmId, batchId: b.id }, orderBy: { rowNumber: "asc" } });
    const of = (phase: string) => new Map(rows.filter((r) => r.phase === phase).map((r) => [r.rowNumber, r]));
    const run = of("RUN"), dry = of("DRY_RUN"), undo = of("UNDO");
    const words = (r: { reasons: unknown }) => (r.reasons as Reason[]).map((x) => reasonWords(t, x)).join("; ");
    const lines = [["Row", "Outcome", "Different from the preview", "Record", "Reasons", "Undo", ...csv.header]];
    for (let i = 0; i < csv.rows.length; i++) {
      const n = i + 1, r = run.get(n), d = dry.get(n), u = undo.get(n);
      lines.push([String(n), r ? OUTCOME_WORDS[r.outcome] : "Not written", r && d && d.outcome !== r.outcome ? `Yes (preview: ${OUTCOME_WORDS[d.outcome]})` : "",
        r?.recordId ? `${r.recordKind}/${r.recordId}` : "", r ? words(r) : "", u ? `${UNDO_WORDS[u.outcome]}${u.outcome === "SKIP" || u.outcome === "ERROR" ? `: ${words(u)}` : ""}` : "", ...csv.rows[i]]);
    }
    await this.d.db.$transaction((tx) => this.d.audit.record(tx, { firmId: s.firmId, actor: actorWord(s.staffId), action: "platform.import.report_downloaded", entity: "plat_import_batch", entityKey: b.id, summary: `The result report of an import (${csv.rows.length} rows) was downloaded.`, detail: { batchId: b.id, rows: csv.rows.length }, before: null, after: null }));
    return { filename: `import-${b.id.slice(0, 8)}-result.csv`, csv: `\ufeff${lines.map((l) => l.map(safeCell).join(",")).join("\r\n")}\r\n` };
  }
  /** POST /imports/:id/undo (agent/import:undo; AG-18-39): only a COMPLETED or PARTIAL batch, within its window, and not
   *  while a later batch merged into one of its records (AG-18-41: undo that one first). Moves it to UNDOING and queues
   *  the job; an UNDOING batch whose job stopped is queued again (it goes on from the first record not yet undone). */
  async undo(s: StaffContext, id: string, raw: unknown) {
    const bid = idParam(id, "import");
    parseInput(UndoBody, raw ?? {});
    const b = await this.batch(this.d.db, s, bid), t = this.target(b.targetKey);
    if (b.state === "UNDONE") fail(409, "ALREADY_UNDONE", "This import has already been undone.");
    if (b.state !== "UNDOING") {
      if (b.state === "FAILED") fail(409, "NOTHING_TO_UNDO", "This import added nothing, so there is nothing to undo.");
      if (b.state !== "COMPLETED" && b.state !== "PARTIAL") fail(409, "NOT_FINISHED", "Only a finished import can be undone.");
      if (!b.undoDeadline || b.undoDeadline <= this.now()) fail(409, "UNDO_WINDOW_PASSED", `This import can no longer be undone: the ${UNDO_DAYS} days to undo it ended on ${b.undoDeadline ? dateWords(b.undoDeadline) : "its finish"}.`);
      // A later batch: another batch's merge into one of these records, written after this batch's own rows (both times
      // the database's), and not undone.
      const own = await this.d.db.platImportRow.findMany({ where: { firmId: s.firmId, batchId: b.id, phase: "RUN", outcome: { in: ["CREATE", "MERGE"] } }, select: { recordId: true, writtenAt: true } });
      const mine = own.map((r) => r.recordId!).filter(Boolean), last = own.reduce((m, r) => (r.writtenAt > m ? r.writtenAt : m), new Date(0));
      const later = mine.length ? await this.d.db.platImportRow.findFirst({ where: { firmId: s.firmId, phase: "RUN", outcome: "MERGE", recordKind: t.recordKind, recordId: { in: mine }, batchId: { not: b.id }, writtenAt: { gt: last }, batch: { state: { not: "UNDONE" } } }, include: { batch: { select: { sourceName: true, createdAt: true } } } }) : null;
      // An import into the same kind of record still running may yet merge into these records (break F4): wait for it.
      const running = await this.d.db.platImportBatch.findFirst({ where: { firmId: s.firmId, targetKey: b.targetKey, state: "RUNNING", id: { not: b.id } }, select: { id: true } });
      if (running) fail(409, "IMPORT_RUNNING", `Another import into ${t.label.toLowerCase()} is running: undo this one when it has finished.`, { runningImportId: running.id });
      if (later) fail(409, "LATER_IMPORT", `A later import (from ${later.batch.sourceName.slice(0, 80)}, ${dateWords(later.batch.createdAt)}) added to records of this one: undo that import first.`, { laterImportId: later.batchId });
      await this.d.db.$transaction(async (tx) => {
        const n = await tx.platImportBatch.updateMany({ where: { firmId: s.firmId, id: b.id, state: { in: ["COMPLETED", "PARTIAL"] } }, data: { state: "UNDOING" } });
        if (n.count !== 1) fail(409, "ALREADY_UNDONE", "This import is already being undone.");
        await this.d.audit.record(tx, { firmId: s.firmId, actor: actorWord(s.staffId), action: "platform.import.undo_started", entity: "plat_import_batch", entityKey: b.id, summary: `Undo of an import into ${t.label} started.`, detail: { batchId: b.id, target: t.key }, before: { state: b.state }, after: { state: "UNDOING" } });
      });
    }
    const done = await this.d.db.platImportRow.count({ where: { firmId: s.firmId, batchId: b.id, phase: "UNDO" } });
    await this.d.jobs.enqueue(UNDO_JOB, { batchId: b.id, staffId: s.staffId }, { firmId: s.firmId, key: `import:${b.id}:undo:${done}:${Math.floor(this.now().getTime() / 60_000)}` });
    return this.view(s, b.id);
  }
  /** The undo job: each record the run created or merged and not yet undone, in its own transaction (its record locked):
   *  kept with the target's reason if worked on since the batch finished (AG-18-41), else removed (created) or put back
   *  to its before-image (merged; AG-18-40). A record that cannot be undone is an UNDO ERROR and the job goes on; only a
   *  passing database fault stops it, to be queued again. Then UNDONE, one audit line, the person who undid it told. */
  async undoWork(firmId: string, batchId: string, staffId: string): Promise<void> {
    const b = await this.d.db.platImportBatch.findFirst({ where: { firmId, id: batchId } });
    if (!b || b.state !== "UNDOING") return;
    const t = this.target(b.targetKey), actor = actorWord(staffId);
    const ctx: ImportContext = { firmId, actor, batchId, sourceName: b.sourceName, declared: false };
    const done = new Set((await this.d.db.platImportRow.findMany({ where: { firmId, batchId, phase: "UNDO" }, select: { rowNumber: true } })).map((r) => r.rowNumber));
    // What each row imported, read again from the stored file (review I1: the target compares the record with it and a
    // restore empties only the fields the merge filled, whatever happened to the record's other fields meanwhile).
    const csv = await this.file({ firmId } as StaffContext, b), mapping = Mapping.parse(b.mapping);
    const todo = await this.d.db.platImportRow.findMany({ where: { firmId, batchId, phase: "RUN", outcome: { in: ["CREATE", "MERGE"] } }, orderBy: { rowNumber: "asc" } });
    for (const r of todo) {
      if (done.has(r.rowNumber) || !r.recordId || !r.recordKind) continue;
      const row = { firmId, batchId, phase: "UNDO" as const, rowNumber: r.rowNumber, recordKind: r.recordKind, recordId: r.recordId };
      try {
        await this.d.db.$transaction(async (tx) => {
          await tx.$executeRaw`select pg_advisory_xact_lock(hashtextextended(${`import-undo:${firmId}:${r.recordKind}:${r.recordId}`}, 0))`;
          const values = this.valuesOf(t, csv.header, csv.rows[r.rowNumber - 1] ?? [], mapping), before = r.outcome === "MERGE" ? (r.beforeImage ?? {}) as Record<string, string | null> : null;
          // Since the row's own write (break F2: work done while the batch still ran is work since; both times the database's).
          const why = values === null ? "undo_failed" : await t.workedOnSince(tx, firmId, r.recordId!, { since: r.writtenAt, batchId, created: r.outcome === "CREATE", values, before });
          if (why !== null) { await tx.platImportRow.create({ data: { ...row, outcome: why === "undo_failed" ? "ERROR" : "SKIP", reasons: [Reason.parse({ field: "record", rule: why })] } }); return; }
          if (r.outcome === "CREATE") await t.remove(tx, ctx, r.recordId!);
          else await t.restore(tx, ctx, r.recordId!, before!, values!);
          await tx.platImportRow.create({ data: { ...row, outcome: r.outcome } });
        });
      } catch (e) {
        if (e instanceof ImportTargetUnavailable || TRANSIENT.includes(String((e as { code?: string }).code))) throw e;
        if ((await this.d.db.platImportBatch.findFirst({ where: { firmId, id: batchId }, select: { state: true } }))?.state !== "UNDOING") return;   // another job finished it
        await this.d.db.platImportRow.create({ data: { ...row, outcome: "ERROR", reasons: [{ field: "record", rule: "undo_failed" }] } }).catch((e2: unknown) => { if ((e2 as { code?: string }).code !== "P2002") throw e2; });   // another job wrote it first
      }
    }
    const n = tally((await this.d.db.platImportRow.findMany({ where: { firmId, batchId, phase: "UNDO" }, select: { outcome: true } })).map((r) => r.outcome));
    await this.d.db.$transaction(async (tx) => {
      const moved = await tx.platImportBatch.updateMany({ where: { firmId, id: batchId, state: "UNDOING" }, data: { state: "UNDONE" } });
      if (moved.count !== 1) return;
      await this.d.audit.record(tx, { firmId, actor, action: "platform.import.undone", entity: "plat_import_batch", entityKey: batchId, summary: `Import into ${t.label} undone: ${n.CREATE} removed, ${n.MERGE} put back, ${n.SKIP} kept (worked on since), ${n.ERROR} not undone.`, detail: { batchId, target: t.key, removed: n.CREATE, restored: n.MERGE, kept: n.SKIP, errors: n.ERROR }, before: { state: "UNDOING" }, after: { state: "UNDONE" } });
      await withFirm(firmId, () => this.d.notifications.notify(tx, { staffId }, NOTIFICATION_KIND.IMPORT_FINISHED, { kind: "import", id: batchId }));
    });
  }

  /** GET /imports: the firm's batches, newest first (AG-18-56). */
  async list(s: StaffContext, raw: unknown) {
    const q = parseInput(ListQuery, raw ?? {}), page = Math.max(1, Math.min(10_000, Number.parseInt(q.page ?? "1", 10) || 1));
    const where = { firmId: s.firmId };
    const [total, list] = await Promise.all([this.d.db.platImportBatch.count({ where }), this.d.db.platImportBatch.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * PAGE, take: PAGE })]);
    return { page, pageSize: PAGE, total, imports: list.map((b) => ({ id: b.id, target: b.targetKey, targetLabel: this.d.targets.get(b.targetKey)?.label ?? b.targetKey, sourceName: b.sourceName, state: b.state, counts: { created: b.createdCount, merged: b.mergedCount, skipped: b.skippedCount, errors: b.errorCount }, importerStaffId: b.importerStaffId, createdAt: b.createdAt.toISOString(), finishedAt: b.finishedAt?.toISOString() ?? null, undoDeadline: b.undoDeadline?.toISOString() ?? null })) };
  }  /** GET /imports/origin/:kind/:id: where an imported record came from (AG-18-42: origin Import, the batch, its source). */
  async origin(s: StaffContext, kind: string, id: string) {
    if (!this.d.targets.list().some((t) => t.recordKind === kind)) fail(404, "NOT_FOUND", "No such kind of record.");   // PF-28: an unknown kind is not found
    const rid = idParam(id, "record");   // and so is a malformed id
    const r = await this.d.db.platImportRow.findFirst({ where: { firmId: s.firmId, phase: "RUN", outcome: "CREATE", recordKind: kind, recordId: rid }, include: { batch: true } });
    return r ? { imported: true, origin: "IMPORT", batchId: r.batchId, sourceName: r.batch.sourceName, at: r.writtenAt.toISOString() } : { imported: false };
  }
}

/** AG18-CLOSEDa (BR-7): the map saved for the source: this file's groups, then the earlier saved groups' names this file
 *  does not have (so a name learnt once is offered again on a later file). */
function keptGroups(now: readonly ProgramGroup[], before: readonly ProgramGroup[]): ProgramGroup[] {
  const have = new Set(now.flatMap((g) => g.names));
  return [...now, ...before.map((g) => ({ ...g, names: g.names.filter((n) => !have.has(n)) })).filter((g) => g.names.length)];
}
const tally = (o: string[]) => ({ CREATE: o.filter((x) => x === "CREATE").length, MERGE: o.filter((x) => x === "MERGE").length, SKIP: o.filter((x) => x === "SKIP").length, ERROR: o.filter((x) => x === "ERROR").length });
const MAPPING_WORDS: Record<string, string> = { unknown_column: "is not a column of this file", unknown_field: "is mapped to a field that does not exist", field_mapped_twice: "is mapped to a field another column already uses (one column per field)", required_field_not_mapped: "is required: map a column to it", nothing_mapped: "Map at least one column." };
function mappingWords(t: ImportTarget<unknown>, f: { column?: string; field?: string; rule: string }): string {
  if (f.rule === "nothing_mapped") return MAPPING_WORDS.nothing_mapped;
  if (f.rule === "required_field_not_mapped") return `${t.fields.find((x) => x.key === f.field)?.label ?? f.field} ${MAPPING_WORDS[f.rule]}`;
  return `Column "${(f.column ?? "").slice(0, 80)}" ${MAPPING_WORDS[f.rule] ?? f.rule}`;
}
