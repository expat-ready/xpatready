// SA1B-VALIDITY (CR-580; SA-1B-22, SA-1B-155, SA-1B-156; extends CS-D7, R1.70): document validity against the filing
// date and the stay. CS-D7 warns when an expiry is before today; this adds:
// (1) a document type names the day its expiry is checked against (`expiry_reference`, from the case's pinned release):
//     SUBMISSION (the default for a type that sets one) or END_OF_STAY (the passport). A type with none keeps today's rule.
// (2) SUBMISSION: per filing, against the filing's target filing date (staff set it here): a document that will have
//     ended by then is flagged; no target date → today's rule alone (unchanged). At submission the check runs again
//     against the day it was submitted and the result is kept on the submission record (filing_record.filed_facts, one
//     `{ validity }` entry; the forms' entries are unchanged).
// (3) END_OF_STAY: on a work permit, study permit or visitor record filing (samples/stay-validity.json) with a requested
//     end of stay, a passport ending before it gives one warning in fixed words; otherwise it is checked as (2).
// Never a block: warnings only, as CS-D7's. The IRCC rule behind (3) is not cited yet, so its words carry "Sample".
// Rules only, no AI (US$0).
//   GET  /api/runtime/filings/:id/target-filing-date   { filing, target_filing_on, read_only }
//   POST /api/runtime/filings/:id/target-filing-date   { target_filing_on: "YYYY-MM-DD" | null, seen: the date read | null } → the same (409 when changed since)
import { Body, Controller, Get, Headers, HttpCode, HttpException, HttpStatus, Inject, Injectable, Param, Post } from "@nestjs/common";
import { z } from "zod";
import STAY from "../../samples/stay-validity.json" with { type: "json" };
import type { SnapTypeDefaults } from "../../engine/snapshot.ts";
import { actorOf, Audit, CaseRead, Db, type Actor } from "./core.ts";
import { Runtime } from "./runtime.ts";

type H = string | undefined;
export type ExpiryReference = NonNullable<SnapTypeDefaults["expiry_reference"]>;
export type StayRule = { filings: Record<string, { kind: string; fact: string }>; citation: { quote: string; source: string; read_on: string } | null };
/** The Sample table (P-319): which combinations' filings are checked against the requested end of stay, each with the
 *  fact its pack already asks for that end (a `person.` fact is the filing owner's, a `case.` fact the application's). */
export const STAY_RULE = STAY as unknown as StayRule;
export type Warning = { key: string; words: string };
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const day = (d: Date) => d.toISOString().slice(0, 10);   // utc-day: applied only to @db.Date columns (expires_on, target_filing_on), which arrive as UTC midnight; their ISO date is the stored day
const realDay = (x: unknown): string | null => (typeof x === "string" && DAY.test(x) && !Number.isNaN(Date.parse(`${x}T00:00:00Z`)) && day(new Date(`${x}T00:00:00Z`)) === x ? x : null);

export type ValidityAt = {
  /** Today (readiness) or the day it was submitted (the record). */
  today: string;
  /** The day the document must still be valid on: the filing's target filing date, or the day it was submitted; null = none. */
  filingDay: string | null;
  /** Readiness: "target" (CS-D7's expired warning already covers an expiry before today); the record: "submitted". */
  mode: "target" | "submitted";
  /** The filing's words in samples/stay-validity.json ("work permit"), when its combination is listed; else null. */
  stayKind: string | null;
  /** The requested end of stay (the answer to the filing's fact in STAY_RULE), a real day or null. */
  requestedEnd: string | null;
  /** Whether the IRCC rule behind the stay warning is cited (STAY_RULE.citation). */
  cited: boolean;
};

/** (2) and (3) for one document: pure, the clock is the caller's. A type with no reference, or a document with no expiry
 *  date, gives nothing here (CS-D7's own warnings still apply). */
export function validityWarnings(doc: { id: string; expiresOn: string | null; typeName: string }, ref: ExpiryReference | null | undefined, at: ValidityAt): Warning[] {
  const exp = realDay(doc.expiresOn);
  if (!exp || !ref) return [];
  const end = realDay(at.requestedEnd);
  if (ref === "END_OF_STAY" && at.stayKind && end) {
    if (exp >= end) return [];
    return [{ key: `validity|stay|${doc.id}|${exp}|${end}`, words: `${at.cited ? "" : "Sample: "}${doc.typeName} ends on ${exp}, before the requested end of stay on ${end}: a ${at.stayKind} is not normally given past the passport's expiry. Check whether to renew it before filing. Nothing is blocked.` }];
  }
  const on = realDay(at.filingDay);
  if (!on || exp >= on) return [];
  if (at.mode === "submitted") return [{ key: `validity|submitted|${doc.id}|${exp}|${on}`, words: `${doc.typeName} had ended on ${exp}, before the filing was submitted on ${on}.` }];
  if (exp < at.today) return []; // CS-D7's "Expired on …" already says it (one warning per fact)
  return [{ key: `validity|filing|${doc.id}|${exp}|${on}`, words: `${doc.typeName} ends on ${exp}, before the target filing date ${on}: ask for one still valid then, or move the date. Nothing is blocked.` }];
}

export type ValidityFiling = { id: string; owner: string; subjects: string[]; target: string | null; combination: string };
/** The case's active filings on its current stage, each with its owner and applying people (review round 2, finding 7:
 *  someone only declared on a filing is not checked), its target filing date and combination
 *  (review I1: a person on two filings is checked against each filing's own date, never one of them for both). */
export async function filingsOfCase(db: Pick<Db, "filing">, caseId: string): Promise<ValidityFiling[]> {
  const rows = await db.filing.findMany({ where: { caseId, active: true, stage: { state: "CURRENT" } }, orderBy: [{ createdAt: "asc" }, { id: "asc" }], select: { id: true, subjectId: true, combinationKey: true, targetFilingOn: true, applicants: { select: { subjectId: true, mode: true } } } });
  return rows.map((f) => ({ id: f.id, owner: f.subjectId, subjects: [...new Set([f.subjectId, ...f.applicants.filter((a) => a.mode === "applying").map((a) => a.subjectId)])], target: f.targetFilingOn ? day(f.targetFilingOn) : null, combination: f.combinationKey }));
}
/** The key a filing's own validity warnings are kept under in readiness (beside CS-D7's `<subject>|<type>`). */
export const filingKey = (filing: string, subject: string, type: string) => `${filing}|${subject}|${type}`;

/** The filing's stay words and its requested end of stay, from the answers (as checked): the table's fact for its
 *  combination, read from the filing's owner for a `person.` fact, from the application (role "case") for a `case.` one. */
export function stayOf(answers: { subjectId: string; field: string; value: unknown; rowKey?: string | null }[], f: { combination: string; owner: string }, caseSubject: string | undefined): { kind: string | null; end: string | null } {
  const rule = Object.hasOwn(STAY_RULE.filings, f.combination) ? STAY_RULE.filings[f.combination] : undefined;
  if (!rule) return { kind: null, end: null };
  const about = rule.fact.startsWith("case.") ? caseSubject : f.owner;
  return { kind: rule.kind, end: realDay(answers.find((a) => a.subjectId === about && a.field === rule.fact && !a.rowKey)?.value) };
}

/** Whether any type of the release names a reference day (else nothing is recorded, and every reading is as before). */
export const anyReference = (types: { defaults?: SnapTypeDefaults }[]) => types.some((t) => !!t.defaults?.expiry_reference);

/** (2) at submission: what the check finds against the day the filing was submitted, kept on its record. */
export function submittedValidity(docs: { id: string; subjectId: string; documentType: string; expiresOn: Date | null; fileName: string }[], subjects: string[], types: { key: string; name: string; defaults?: SnapTypeDefaults }[], at: { submittedOn: string; stayKind: string | null; requestedEnd: string | null; checkedOn: string }) {
  const stayKind = at.stayKind;
  const warnings = docs.filter((d) => subjects.includes(d.subjectId)).flatMap((d) => {
    const t = types.find((x) => x.key === d.documentType);
    return validityWarnings({ id: d.id, expiresOn: d.expiresOn ? day(d.expiresOn) : null, typeName: t?.name ?? d.documentType }, t?.defaults?.expiry_reference, { today: at.submittedOn, filingDay: at.submittedOn, mode: "submitted", stayKind, requestedEnd: at.requestedEnd, cited: !!STAY_RULE.citation })
      .map((w) => ({ document: d.id, subject: d.subjectId, document_type: d.documentType, file_name: d.fileName, ...w }));
  });
  return { validity: { checked_on: at.checkedOn, submitted_on: at.submittedOn, requested_end_of_stay: stayKind ? at.requestedEnd : null, sample: !STAY_RULE.citation, warnings } };
}

const problem = (status: number, code: string, title: string, detail: string): never => { throw new HttpException({ type: `https://expatready.local/problems/${code}`, title, status, code, detail }, status); };
const dateOrNull = (what: string) => z.string({ message: `${what} is a date, YYYY-MM-DD, or null (no target).` }).refine((x) => { const d = realDay(x); return !!d && Number(d.slice(0, 4)) >= 2000 && Number(d.slice(0, 4)) <= 2200; }, `${what} is not a real date between 2000 and 2200.`).nullable();
/** Break I2 (STANDARDS §4, optimistic concurrency): the date the person saw is sent back; a later change by someone else
 *  is a 409 naming it, never overwritten in silence. */
export const SetTarget = z.strictObject({
  target_filing_on: dateOrNull("target_filing_on"),
  seen: z.union([dateOrNull("seen"), z.undefined()]).refine((x) => x !== undefined, "Send \"seen\": the target filing date you read (null when there was none)."),
});

@Injectable()
export class FilingTargets {
  constructor(@Inject(Runtime) private readonly r: Runtime, @Inject(Db) private readonly db: Db, @Inject(Audit) private readonly audit: Audit) {}

  /** Staff of the case's firm only; one 404 for an unknown id or another firm's. */
  private async reach(actor: Actor, id: string) {
    if (!(actor.duties as readonly string[]).includes("case")) problem(403, "staff_only", "Staff only", `${actor.name} (simulated) cannot set a filing's target filing date: firm staff do.`);
    if (!UUID.test(id)) problem(404, "no_filing", "No such filing", "No such filing.");
    const f = await this.db.filing.findUnique({ where: { id: id.toLowerCase() }, select: { id: true, caseId: true, status: true, active: true, targetFilingOn: true, stage: { select: { state: true } } } });
    if (!f) return problem(404, "no_filing", "No such filing", "No such filing.");
    const c = await this.r.reach(actor, f.caseId, "officer").catch((e: unknown) => { if (e instanceof HttpException && e.getStatus() === HttpStatus.NOT_FOUND) problem(404, "no_filing", "No such filing", "No such filing."); throw e; });
    return { f, c };
  }
  private view(f: { id: string; status: string; active: boolean; targetFilingOn: Date | null; stage: { state: string } }) {
    // Break N2: a filing on an ended stage is read-only too (its readiness is no longer read).
    return { filing: f.id, target_filing_on: f.targetFilingOn ? day(f.targetFilingOn) : null, read_only: f.status === "SUBMITTED" || !f.active || f.stage.state !== "CURRENT" };
  }

  async read(actor: Actor, id: string) { return this.view((await this.reach(actor, id)).f); }

  async set(actor: Actor, id: string, body: unknown) {
    if (!(actor.duties as readonly string[]).includes("case")) problem(403, "staff_only", "Staff only", `${actor.name} (simulated) cannot set a filing's target filing date: firm staff do.`);
    if (!UUID.test(id)) problem(404, "no_filing", "No such filing", "No such filing.");
    const b = SetTarget.safeParse(body);
    if (!b.success) problem(400, "check_date", "Check the date", b.error!.issues[0]?.message ?? "Check the date.");
    const { f, c } = await this.reach(actor, id);
    if (this.view(f).read_only) problem(409, "read_only", "Read-only", "This filing is submitted, no longer filed, or on a stage that has ended: its target filing date stays as it was. Nothing was changed.");
    const before = f.targetFilingOn ? day(f.targetFilingOn) : null, after = b.data!.target_filing_on;
    if ((b.data!.seen ?? null) !== before) problem(409, "changed", "Changed since you read it", `Someone set this filing's target filing date to ${before ?? "none"} after you read it: read it again, then try again. Nothing was changed.`);
    if (before === after) return this.view(f);
    const done = await this.db.$transaction(async (tx) => {
      // Only while it is still open and unchanged (a submission or another change at the same moment wins).
      const n = await tx.filing.updateMany({ where: { id: f.id, active: true, status: { not: "SUBMITTED" }, targetFilingOn: f.targetFilingOn }, data: { targetFilingOn: after ? new Date(`${after}T00:00:00Z`) : null } });
      if (n.count !== 1) problem(409, "changed", "Changed since you read it", "This filing changed at the same moment (submitted, or its date set): read it again. Nothing was changed.");
      await new Audit(tx as never).log(c.workspaceId, actor.id, "target filing date set", "filing", f.id, `${actor.name} set the target filing date of a filing on case ${c.id.slice(0, 8)}: ${before ?? "none"} → ${after ?? "none"}`, { before, after });
      return tx.filing.findUnique({ where: { id: f.id }, select: { id: true, status: true, active: true, targetFilingOn: true, stage: { select: { state: true } } } });
    });
    return this.view(done!);
  }
}

@CaseRead()
@Controller("api/runtime")
export class FilingTargetsController {
  constructor(@Inject(FilingTargets) private readonly s: FilingTargets) {}
  @Get("filings/:id/target-filing-date") read(@Headers("x-actor") a: H, @Param("id") id: string) { return this.s.read(actorOf(a), id); }
  @Post("filings/:id/target-filing-date") @HttpCode(200) set(@Headers("x-actor") a: H, @Param("id") id: string, @Body() b: unknown) { return this.s.set(actorOf(a), id, b); }
}
