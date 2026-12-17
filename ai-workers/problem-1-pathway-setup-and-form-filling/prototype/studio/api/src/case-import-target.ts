// AG18-CASE (R1.35; AG-18-23, AG-18-24, AG-18-95, AG-18-102; Lead 14's answers): open cases as an import target on the one
// engine (ports/import-target.ts, api/src/platform/import/engine.ts). One row makes one case (AG-18-23 rule 1):
//   * the client is found by its email inside the firm, a person client whose front-office person has that email (Lead
//     14 (1): the Old system number match needs the client field AG18-PEOPLE makes and joins that row's Done when); none,
//     or two clients with one email, is a row error; a case batch never makes a client;
//   * the program is the confirmed program map's (AG18-CLOSEDa): a pack program (its combination), or a firm service with
//     a program behind it; a row whose name maps to nothing is skipped as a case with the engine's "No program or service:
//     not imported as a case", its client untouched (rule 3, BUILD-13);
//   * the case opens through AG7-IMPORTCASE's Runtime.createImportedCase (origin IMPORT, the batch, today's release pin,
//     AG-18-24) as the importing staff member, Not started (automation_state NOT_STARTED, rule 13; Lead 14 (2));
//   * the starting stage (AG-18-95, AG-7-63 rule 8): Submitted when the row carries a submission date, else the first
//     delivery stage; a status text naming a later step with no date for it, or one this target does not know, starts at
//     the stage the dates support with a warning; the trial run shows "Starts at: <stage>" on every case row;
//   * the old case number is kept as Old system number, searchable (AG-18-102; search/party-search.ts);
//   * a row with no owner, or a deactivated owner, makes an unassigned case: no current case officer (rule 11); an owner
//     not on the firm's staff is a row error (BR-2);
//   * the country rule (rule 4, BR-4): a country cell other than the firm's one country is a row error;
//   * the re-run key is the batch plus the row number (rule 14): the engine writes each row once, and the case's own opening
//     (its own transaction) carries the key `import:<batch>:<row>`, so a job resumed after a crash makes no second case;
//   * the corporate columns (rule 10) are read and checked only; AG18-DUP's LMIA check reads them from the file.
// Quiet: nothing here sends, invites or starts anything (AG-18-23 §10).
import type { Prisma } from "@prisma/client";
import { HttpException } from "@nestjs/common";
import { ImportRowRefused, type CheckOptions, type Existing, type ImportContext, type ImportTarget, type Reason, type RowCheck, type RowResolve, type TargetField } from "../../ports/import-target.ts";
import { normaliseEmail } from "../../ports/matching.ts";
import type { Runtime } from "./runtime.ts";
import { Audit } from "./core.ts";
import { groupOfCombination } from "./case-count.ts";
import { caseIdOfStaff } from "./firms.ts";
import { localDate, readFirmCalendar } from "./platform/calendar/working-days.ts";
import { firmScope } from "./platform/firm-scope.ts";
import { FIRM_KEY, dutiesOf } from "./platform/identity/keys.ts";
import { staffActorOf } from "./platform/identity/session/case-person.ts";

type Tx = Prisma.TransactionClient;
type Opener = Pick<Runtime, "createImportedCase">;
const CONTROL = /[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u2069\ufeff]/; // eslint-disable-line no-control-regex -- control characters are what a cell may not hold
/** The simulated client login a case still names (NewCase.clientActor, the prototype's questionnaire login). Sample: the
 *  prototype's one client login, as the Sample case uses (sample-case.ts); never a person of the file. */
export const SAMPLE_CLIENT_LOGIN = "user-P";
/** The starting stages and their words (AG-7-63 rule 8). The first delivery stage's own name is AG-07's stage list, not
 *  built here: "First delivery stage" until it is. */
export const START_STAGES = { FIRST_DELIVERY: "First delivery stage", SUBMITTED: "Submitted" } as const;
export type StartStage = keyof typeof START_STAGES;
/** Status texts this target reads (lower case, spaces collapsed; Sample lists, AG-18-95 rule 4): before the submission,
 *  the submission itself, and later steps. A later step's date is not a column of this target, so its status always
 *  starts at the stage the dates support, with a warning; any other text is unknown, with a warning. */
const BEFORE = ["open", "new", "active", "intake", "preparing", "in preparation", "drafting", "not submitted", "pending"];
const SUBMITTED = ["submitted", "filed", "lodged", "in process", "in processing", "processing", "under review"];
const LATER = ["approved", "approval", "refused", "refusal", "rejected", "granted", "decided", "decision", "decision made", "withdrawn", "biometrics", "medical", "ppr", "passport request", "adr", "interview"];

/** One column per field (AG-18-23 field 7; the full column list is open, Part D7 item 65). */
export const CASE_FIELDS: TargetField[] = [
  { key: "clientEmail", label: "Client's email", required: true, kind: "EMAIL", aliases: ["client email", "email", "e-mail", "client e-mail", "courriel"], help: "Finds the client among your firm's clients. A case import never creates a client." },
  { key: "program", label: "Program or service", required: false, kind: "PROGRAM", aliases: ["program", "programme", "service", "matter type", "case type"], help: "The file's own name for the program; you say what each name means in the next step." },
  { key: "oldSystemNumber", label: "Old system number", required: false, kind: "TEXT", aliases: ["old case number", "case number", "case no.", "case no", "file number", "matter number", "reference"], help: "The case's number in your old system. Kept on the case and searchable; never the case number." },
  { key: "submissionDate", label: "Submission date", required: false, kind: "TEXT", aliases: ["submitted", "submitted on", "date submitted", "submission"], help: "Written 2026-10-12 or 12 Oct 2026. A case with a submission date starts at Submitted." },
  { key: "status", label: "Status in the old system", required: false, kind: "TEXT", aliases: ["status", "stage", "case status"], help: "Read for a warning only: the starting stage follows the dates." },
  { key: "owner", label: "Case owner's email", required: false, kind: "EMAIL", aliases: ["owner", "case owner", "assigned to", "officer", "responsible"], help: "A staff member of your firm. No owner, or a deactivated one: the case is unassigned." },
  { key: "country", label: "Country", required: false, kind: "TEXT", aliases: ["country", "pays"], help: "Your firm's country, as a code (CA) or its name. Another country is an error." },
  { key: "employer", label: "Employer", required: false, kind: "TEXT", aliases: ["employer", "company"], help: "Corporate rows: for the LMIA file check." },
  { key: "occupation", label: "Occupation", required: false, kind: "TEXT", aliases: ["occupation", "noc", "job title"], help: "Corporate rows: for the LMIA file check." },
  { key: "workLocation", label: "Work location", required: false, kind: "TEXT", aliases: ["work location", "location"], help: "Corporate rows: for the LMIA file check." },
  { key: "positions", label: "Number of positions", required: false, kind: "TEXT", aliases: ["positions", "number of positions"], help: "Corporate rows: for the LMIA file check." },
  { key: "stream", label: "Stream", required: false, kind: "TEXT", aliases: ["stream"], help: "Corporate rows: for the LMIA file check." },
];
const TEXT_MAX: Record<string, number> = { oldSystemNumber: 100, status: 100, country: 60, employer: 200, occupation: 200, workLocation: 200, positions: 10, stream: 100 };
/** The values keys resolve() adds for create() (never a column of the file). */
const FOUND = { client: "_clientId", clientName: "_clientName", combination: "_combinationId", officer: "_officer", stage: "_startStage" } as const;
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const MONTH_NAMES = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
/** A month written as its name or its 3-letter short form ("sept" too); anything else is no month (breaker r1 m2). */
const monthOf = (w: string) => { const i = MONTH_NAMES.indexOf(w); if (i >= 0) return i + 1; const j = MONTHS.indexOf(w === "sept" ? "sep" : w); return j + 1; };

/** A date written without doubt: 2026-10-12, or a day, a month's name and a year (12 Oct 2026, October 12, 2026). A date
 *  in digits only with slashes or dots (03/04/2026) is refused: day and month cannot be told apart (AG-18 scene 4). */
export function readDate(v: string): string | null {
  const t = v.trim().toLowerCase().replace(/,/g, " ").replace(/\s+/g, " ");
  let y: number, m: number, d: number;
  let x = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t);
  if (x) { y = +x[1]; m = +x[2]; d = +x[3]; }
  else if ((x = /^(\d{1,2}) ([a-z]+)\.? (\d{4})$/.exec(t))) { d = +x[1]; m = monthOf(x[2]); y = +x[3]; }
  else if ((x = /^([a-z]+)\.? (\d{1,2}) (\d{4})$/.exec(t))) { m = monthOf(x[1]); d = +x[2]; y = +x[3]; }
  else return null;
  if (m < 1 || m > 12 || d < 1 || y < 1900) return null;
  const at = new Date(Date.UTC(y, m - 1, d));
  return at.getUTCMonth() === m - 1 && at.getUTCDate() === d ? at.toISOString().slice(0, 10) : null;   // utc-day: the cell's own year, month and day at UTC midnight, written back as text; no clock is read
}
/** createCase's refusal of a row, as a named row reason (review r1 I2, breaker r1 m1): never only "could not be saved". */
async function refusedAsRow<T>(open: () => Promise<T>): Promise<T> {
  try { return await open(); } catch (e) {
    if (!(e instanceof HttpException)) throw e;
    const r = e.getResponse() as { code?: string; fields?: Record<string, unknown> } | string;
    const code = typeof r === "object" ? r.code : undefined;
    const errs = typeof r === "object" && Array.isArray((r as { errors?: unknown }).errors) ? (r as { errors: { field?: string }[] }).errors.map((x) => x.field) : [];
    const fields = [...(typeof r === "object" && r.fields ? Object.keys(r.fields) : []), ...errs];
    const rule = code === "PLAN_LIMIT_REACHED" ? "plan_limit" : code === "CLIENT_KIND_MISMATCH" ? "client_kind_mismatch" : fields.includes("representative") ? "no_representative" : e.getStatus() === 403 ? "importer_cannot_open" : "case_refused";
    throw new ImportRowRefused({ field: rule === "client_kind_mismatch" ? "program" : "row", rule });
  }
}
const said = (v: string) => v.normalize("NFC").trim().toLowerCase().replace(/\s+/g, " ");

export class CaseImportTarget implements ImportTarget<Tx> {
  readonly key = "case";
  readonly label = "Open cases";
  readonly recordKind = "runtime_case";
  readonly personalData = true;
  readonly version = 1;
  readonly keyField = "clientEmail";
  readonly fields = CASE_FIELDS;
  readonly ruleWords: Readonly<Record<string, string>> = {
    client_not_found: "no client of your firm has this email (a case import never creates a client)",
    client_ambiguous: "more than one client of your firm has this email: merge them first",
    not_date: "is not a date written without doubt (write 2026-10-12 or 12 Oct 2026)",
    date_in_future: "is after today",
    owner_not_found: "is not a staff member of your firm",
    owner_not_case_staff: "does not work on cases (their role has no case editing)",
    not_firm_country: "is not your firm's country",
    program_unavailable: "is mapped to a program that has no released version, or was retired",
    service_without_program: "is mapped to a firm service with no program behind it: a firm-service case is not built yet",
    client_name_short: "names a client whose name is too short to name the principal applicant (at least 2 characters)",
    case_kept: "is a case: an undo keeps the cases an import opened (left as they are)",
    client_kind_mismatch: "is mapped to an employer's (Corporate) program: a case import opens cases for person clients only",
    plan_limit: "could not be opened: your plan's limit of active cases is reached (nothing of it was imported)",
    no_representative: "could not be opened: your firm has no default representative of record, so choose one in your firm's settings (nothing of it was imported)",
    importer_cannot_open: "could not be opened: you cannot open this case yourself (your role, or you see only your own cases) (nothing of it was imported)",
    case_refused: "could not be opened: the case's opening refused it (nothing of it was imported)",
  };
  readonly lines: Readonly<Record<string, string>> = {
    starts_first_delivery: `Starts at: ${START_STAGES.FIRST_DELIVERY}`,
    starts_submitted: `Starts at: ${START_STAGES.SUBMITTED}`,
    status_not_dated: "Warning: the status names a later step the file gives no date for, so the case starts at the stage its dates support",
    status_unknown: "Warning: the status is not one we know, so the case starts at the stage its dates support",
    no_owner: "No owner: the case is unassigned",
    owner_inactive: "The owner is deactivated: the case is unassigned",
  };
  constructor(private readonly opener: Opener, private readonly now: () => Date = () => new Date()) {}

  /** The cells alone (no database): the email, the dates, the lengths. The mapped program travels in `program`. */
  check(c: Record<string, string>, opts?: CheckOptions): RowCheck {
    const reasons: Reason[] = [];
    for (const [k, v] of Object.entries(c)) {
      if (CONTROL.test(v)) reasons.push({ field: k, rule: "not_text" });
      else if (TEXT_MAX[k] !== undefined && [...v].length > TEXT_MAX[k]) reasons.push({ field: k, rule: "too_long" });
    }
    const email = normaliseEmail(c.clientEmail ?? "");
    if (c.clientEmail !== undefined && !email) reasons.push({ field: "clientEmail", rule: "not_email" });
    const owner = c.owner !== undefined ? normaliseEmail(c.owner) : null;
    if (c.owner !== undefined && !owner) reasons.push({ field: "owner", rule: "not_email" });
    let submitted: string | null = null;
    if (c.submissionDate !== undefined) {
      submitted = readDate(c.submissionDate);
      if (!submitted) reasons.push({ field: "submissionDate", rule: "not_date" });   // after today: resolve, on the firm's day
    }
    if (reasons.length) return { reasons };
    const values: Record<string, string> = { clientEmail: email! };
    for (const k of ["oldSystemNumber", "status", "country", "employer", "occupation", "workLocation", "positions", "stream"]) if (c[k] !== undefined) values[k] = c[k].normalize("NFC").trim();
    if (owner) values.owner = owner;
    if (submitted) values.submissionDate = submitted;
    if (opts?.program) values.program = opts.program;
    return { values, naturalKey: null };   // every row is a new case: the re-run key is the batch and the row (rule 14)
  }

  /** The row against the firm: its client, its program, its owner, its country; the starting stage and its warnings. */
  async resolve(tx: Tx, firmId: string, v: Record<string, string>): Promise<RowResolve> {
    const firm = firmScope(firmId).firmId;
    const reasons: Reason[] = [], notes: Reason[] = [];
    // Breaker r1 B1 / review I1: plain equality, never ILIKE (`_` and `%` are wildcards there); fo_person.email and
    // platform_staff.email are lower-case by their own checks and check() lower-cased the cell.
    const persons = await tx.foPerson.findMany({ where: firmScope(firm, { email: v.clientEmail, mergedIntoId: null }), select: { id: true } });
    const clients = persons.length ? await tx.caseClient.findMany({ where: { firmId: firm, displayKind: "PERSON", foPersonId: { in: persons.map((p) => p.id) } }, select: { id: true, displayName: true }, take: 2 }) : [];
    if (!clients.length) reasons.push({ field: "clientEmail", rule: "client_not_found" });
    else if (clients.length > 1) reasons.push({ field: "clientEmail", rule: "client_ambiguous" });
    else if ([...clients[0].displayName.trim()].length < 2) reasons.push({ field: "clientEmail", rule: "client_name_short" });
    if (v.country !== undefined) {
      const f = await tx.platformFirm.findUnique({ where: { id: firm }, select: { countryCode: true } });
      const code = f?.countryCode.trim().toUpperCase() ?? "";
      const named = code ? await tx.platCountry.findUnique({ where: { code }, select: { name: true } }) : null;
      if (said(v.country) !== code.toLowerCase() && (!named || said(v.country) !== said(named.name))) reasons.push({ field: "country", rule: "not_firm_country" });
    }
    // Breaker r1 m3: "after today" is the firm's own day (its zone), not the UTC day.
    if (v.submissionDate && v.submissionDate > localDate((await readFirmCalendar(tx, firm)).zone, this.now())) reasons.push({ field: "submissionDate", rule: "date_in_future" });
    let officer = "";
    if (v.owner !== undefined) {
      const s = await tx.platformStaff.findFirst({ where: firmScope(firm, { email: v.owner }), select: { id: true, actorId: true, status: true, grants: { where: { endedAt: null }, select: { role: true } } } });
      if (!s) reasons.push({ field: "owner", rule: "owner_not_found" });
      else if (s.status !== "ACTIVE") notes.push({ field: "owner", rule: "owner_inactive" });
      else {
        const roles = s.grants.map((g) => g.role);
        const keys = roles.length ? (await tx.platformRolePermission.findMany({ where: { role: { in: roles } }, select: { permissionKey: true } })).map((k) => k.permissionKey).filter((k) => FIRM_KEY.test(k)) : [];
        if (!dutiesOf(new Set(keys)).includes("case")) reasons.push({ field: "owner", rule: "owner_not_case_staff" });
        else officer = caseIdOfStaff(s);
      }
    } else notes.push({ field: "owner", rule: "no_owner" });
    if (reasons.length) return { reasons };
    // Rule 3 (BUILD-13): a name mapped to nothing is skipped as a case; the client is untouched (the engine's note says it).
    if (!v.program) return { notes: [], values: v, skip: true };
    const at = v.program.indexOf(":"), kind = v.program.slice(0, at), ref = v.program.slice(at + 1);
    let combinationId: string | null = null;
    if (kind === "PROGRAM") combinationId = (await tx.combination.findFirst({ where: { combinationKey: ref, retiredAt: null, releases: { some: {} } }, select: { id: true } }))?.id ?? null;
    else if (kind === "SERVICE") {
      const svc = await tx.foService.findFirst({ where: firmScope(firm, { id: ref, active: true }), select: { combinationId: true } });
      if (svc && !svc.combinationId) return { reasons: [{ field: "program", rule: "service_without_program" }] };
      combinationId = svc?.combinationId ? (await tx.combination.findFirst({ where: { id: svc.combinationId, retiredAt: null, releases: { some: {} } }, select: { id: true } }))?.id ?? null : null;
    }
    if (!combinationId) return { reasons: [{ field: "program", rule: "program_unavailable" }] };
    // Review r1 I2: a case import finds person clients only; an employer's (Corporate) program cannot open for one.
    if ((await groupOfCombination(tx, combinationId)) === "corporate") return { reasons: [{ field: "program", rule: "client_kind_mismatch" }] };
    const stage: StartStage = v.submissionDate ? "SUBMITTED" : "FIRST_DELIVERY";
    notes.unshift({ field: "submissionDate", rule: stage === "SUBMITTED" ? "starts_submitted" : "starts_first_delivery" });
    if (v.status !== undefined) {
      const st = said(v.status);
      if (LATER.includes(st) || (SUBMITTED.includes(st) && stage !== "SUBMITTED")) notes.push({ field: "status", rule: "status_not_dated" });
      else if (!BEFORE.includes(st) && !SUBMITTED.includes(st)) notes.push({ field: "status", rule: "status_unknown" });
    }
    return { notes, values: { ...v, [FOUND.client]: clients[0].id, [FOUND.clientName]: clients[0].displayName.trim().slice(0, 120), [FOUND.combination]: combinationId, [FOUND.officer]: officer, [FOUND.stage]: stage } };
  }

  find(): Promise<Existing | null> { return Promise.resolve(null); }   // no natural key: never a merge
  fills(): string[] { return []; }

  /** Opens the case as the importing staff member, through AG7-IMPORTCASE's opening (its own transaction), keyed by the batch
   *  and the row; in that transaction the import's own fields, and an unassigned case's officers ended. */
  async create(tx: Tx, ctx: ImportContext, v: Record<string, string>): Promise<{ id: string }> {
    if (!ctx.rowNumber) throw new Error("case import: the row number is the re-run key");
    const firm = firmScope(ctx.firmId).firmId;
    const staffId = /^staff:([0-9a-f-]{36})$/i.exec(ctx.actor)?.[1];
    const me = staffId ? await tx.platformStaff.findFirst({ where: firmScope(firm, { id: staffId, status: "ACTIVE" as const }), select: { id: true, displayName: true, actorId: true, grants: { where: { endedAt: null }, select: { role: true } }, firm: { select: { key: true } } } }) : null;
    if (!me) throw new Error("case import: the importer is not an active staff member of the firm");
    const roles = me.grants.map((g) => g.role);
    const keys = roles.length ? (await tx.platformRolePermission.findMany({ where: { role: { in: roles } }, select: { permissionKey: true } })).map((k) => k.permissionKey).filter((k) => FIRM_KEY.test(k)) : [];
    const actor = staffActorOf({ staffId: me.id, firmId: firm, firmKey: me.firm.key, roles, keys }, me);
    const stage = v[FOUND.stage] as StartStage, officer = v[FOUND.officer];
    const body = { combinationId: v[FOUND.combination], clientActor: SAMPLE_CLIENT_LOGIN, principal: { displayName: v[FOUND.clientName] }, clientId: v[FOUND.client],
      idempotencyKey: `import:${ctx.batchId}:${ctx.rowNumber}`, ...(officer ? { caseOfficers: [officer] } : {}) };
    const opened = await refusedAsRow(() => this.opener.createImportedCase(actor, body, { batchId: ctx.batchId, sourceName: ctx.sourceName, values: [] }, ctx.actor, async (otx, o) => {
      await otx.case.update({ where: { id: o.id }, data: { oldSystemNumber: v.oldSystemNumber || null, automationState: "NOT_STARTED", startStage: stage, submittedOn: stage === "SUBMITTED" ? new Date(`${v.submissionDate}T00:00:00Z`) : null } });
      // Rule 11: no owner, or a deactivated one: no current case officer, so the case is in the Unassigned-cases queue.
      if (!officer) await otx.caseTeamMember.updateMany({ where: { caseId: o.id, role: "OFFICER", endedAt: null }, data: { endedAt: new Date(), endedBy: actor.id, endReason: "Imported with no active owner: unassigned" } });
      // AG-18-23 §9, AG-18-95 §9: "case created by import", with the starting stage and the batch (ids and codes only).
      const ws = (await otx.case.findUniqueOrThrow({ where: { id: o.id }, select: { workspaceId: true } })).workspaceId;
      await new Audit(otx as never).log(ws, ctx.actor, "imported", "case", o.id, `${o.caseNumber}: case created by import, Not started, starting at ${START_STAGES[stage]}${officer ? "" : ", unassigned"}`, { batchId: ctx.batchId, row: ctx.rowNumber, startStage: stage, unassigned: !officer } as Prisma.InputJsonValue);
    })) as { id: string; created: boolean };
    return { id: opened.id };
  }

  /** The case this row's opening already made (its key `import:<batch>:<row>`), for the engine to record when the row's own
   *  write failed after the opening committed (breaker r1 M1, M2): a slow opening, or a resumed job whose inputs changed. */
  async recover(tx: Tx, ctx: ImportContext): Promise<{ id: string } | null> {
    if (!ctx.rowNumber) return null;
    return tx.case.findFirst({ where: { firmId: firmScope(ctx.firmId).firmId, importBatchId: ctx.batchId, idempotencyKey: `import:${ctx.batchId}:${ctx.rowNumber}` }, select: { id: true } });
  }
  merge(): Promise<{ before: Record<string, string | null> }> { return Promise.reject(new Error("case import: a case is never merged")); }
  /** PF-10b part 2's undo of an imported case is not this row's (AG-18-39 for cases): the undo keeps it and lists it. */
  async workedOnSince(): Promise<string | null> { return "case_kept"; }
  remove(): Promise<void> { return Promise.reject(new Error("case import: an undo keeps the case")); }
  restore(): Promise<void> { return Promise.reject(new Error("case import: a case is never merged")); }
}
