// CS-98d part 1 (R1.98; brief night/briefs/2026-12-19-2.md; BACKLOG CS-98d): submit an LMIA file and record its decision,
// API only. Requirements: AG-17-36@9b097e82 (the submission: date, application number, the submitted copy as documents,
// who), AG-17-35 and AG17-D46 (submitting without sign-off asks one confirmation, never a CRITICAL), AG-17-39@7f769295
// (the decision: outcome approved · refused, date, letter, positions approved ≤ requested; staff choose which positions
// are "Not approved"), BR-9, AG-17-85@2de08d79 (refused or withdrawn: every Requested position becomes Not approved and
// its named worker is unlinked), AG-17-86@bde8bcc0 (a Closed file lapses its open positions), AG-17-89@01d02da8 (Withdraw
// any time before the decision, by agent/case:record-decision: the existing withdraw route, case-close.ts). Keys:
// agent/case:submit and agent/case:record-decision (no new key). Position moves follow AG-17 §6.B.
//   * The submission uses the case side's own records (filing, submission_group, filing_record): an LMIA file has no
//     filing until it is submitted, so Submit writes one filing on the principal, in a one-filing group, and its record,
//     in one transaction. `factsOf` then reads it as submitted, and the decision row names that filing.
//   * Sign-off: the record is CS-98s3b's (`corp_sign_off`, a migration not on main). Until it exists no file is signed
//     off, so every Submit asks its one confirmation (`confirmWithoutSignOff: true`); `signOffOf` is the one place to read it.
//   * The decision is a `case_decision` row (kind DECISION, contract §3.4), insert-only, on a locked case row: two
//     decisions at the same moment, one wins and the other is refused in plain words. The file stays open: a decision is
//     not a close (AG-17 §6.A: Decision → After decision → Closed).
//   * Withdraw and close stay the case's own routes (case-close.ts), which write `case.closed` once with reason
//     WITHDRAWAL or DECISION; the hooks registered here run inside their transaction: a corporate file lapses its open
//     positions and stores its step there, and the general decision route refuses an LMIA file (it has no positions).
//   * Every write locks the file's case row, writes, writes one audit line, calls recomputeStep, then commits. Another
//     firm's file is 404, never 403 (BR-20); a case the viewer may not see (CS-K3) is 404 too.
// No immigration value is typed here: the outcomes are case-close's Sample list (DECISION_OUTCOMES). US$0.
import { HttpException, Inject, Injectable } from "@nestjs/common";
import type { Prisma } from "@prisma/client";
import { createHash } from "node:crypto";
import { z } from "zod";
import { DECISION_OUTCOMES, NOTE_MAX } from "../../../../contracts/runtime.ts";
import { Audit, Db } from "../../core.ts";
import { caseCloseHooks } from "../../case-close.ts";
import { caseScope, caseScopeWhere } from "../../case-access.ts";
import { localDate, readFirmCalendar } from "../../platform/calendar/working-days.ts";
import { problem, type StaffContext } from "../../platform/identity/keys.ts";
import { recomputeStep } from "./step.ts";
import { factsOf } from "./summary.ts";

type Tx = Prisma.TransactionClient;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const notFound = (what = "LMIA file"): never => problem(404, "Not found", `No such ${what} in your firm.`, { code: "NOT_FOUND" });
const conflict = (detail: string, code: string, extra: Record<string, unknown> = {}): never => problem(409, "Not possible now", detail, { code, ...extra });
const refuse = (field: string, detail: string, code = "INVALID"): never => problem(422, "Check the details", detail, { code, fields: { [field]: detail } });
const day = (d: Date) => d.toISOString().slice(0, 10);   // utc-day: @db.Date columns (decided_on, submitted_on) arrive as UTC midnight

/** Words a person reads: no control character but tab and new line (as contracts/runtime.ts). */
const badText = (s: string) => [...s].some((ch) => { const n = ch.charCodeAt(0); return (n < 32 && n !== 9 && n !== 10 && n !== 13) || n === 127; });
const plain = (max: number) => z.string().trim().min(1, "Fill this in.").max(max, `At most ${max} characters.`).refine((s) => !badText(s), "Plain text only.");
const ymd = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "A real date as YYYY-MM-DD.").refine((d) => !Number.isNaN(Date.parse(`${d}T00:00:00Z`)) && day(new Date(`${d}T00:00:00Z`)) === d && d >= "1900-01-01", "A real date as YYYY-MM-DD.");
// Break r2 C1, C2: ids in any letter case are one id (lower-cased and de-duplicated as read).
const ids = z.array(z.uuid({ error: "This is not a valid id." })).max(200, "At most 200.").transform((xs) => [...new Set(xs.map((x) => x.toLowerCase()))]);

/** POST …/corporate/submission (AG-17-36). */
export const CorpSubmitBody = z.strictObject({
  submittedOn: ymd,
  applicationNumber: plain(60),
  portal: plain(100).optional(),
  ourReference: plain(100).optional(),
  /** The submitted application copy and other submitted documents (case documents of the file's people; no re-typing). */
  documentIds: ids.optional(),
  /** AG17-D46: the one confirmation asked when the file has no sign-off. */
  confirmWithoutSignOff: z.boolean().optional(),
});

/** POST …/corporate/decision (AG-17-39, BR-9). */
export const CorpDecisionBody = z.strictObject({
  outcome: z.enum(DECISION_OUTCOMES, { error: `One of ${DECISION_OUTCOMES.join(", ")} (Sample list).` }),
  decidedOn: ymd,
  /** Approved only: how many positions the letter approves (≤ requested). */
  positionsApproved: z.int("A whole number.").min(1, "At least 1 on an approval; a refusal approves none.").max(10_000).optional(),
  /** Approved, fewer than requested: the positions staff mark "Not approved" (exactly requested − approved of them). */
  notApprovedPositionIds: ids.optional(),
  /** The decision letter (a case document of the file's people). */
  letterDocumentId: z.uuid({ error: "This is not a valid id." }).transform((x) => x.toLowerCase()).optional(),
  note: plain(NOTE_MAX).optional(),
  idempotencyKey: z.string().regex(/^[A-Za-z0-9._:-]{1,100}$/, "1-100 letters, digits, . _ : -").optional(),
});

/** The first failed check answers with its field. A body that is not an object is an empty one. */
function parsed<S extends z.ZodType>(schema: S, b: unknown): z.infer<S> {
  const r = schema.safeParse(b && typeof b === "object" && !Array.isArray(b) ? b : {});
  if (r.success) return r.data;
  const i = r.error.issues[0], field = i.path.map(String).join(".") || "body";
  return problem(400, "Check the details", i.message, { code: "INVALID", fields: { [field]: i.message } });
}

/** Positions still waiting for the decision (§6.B), and the ones approved and not yet linked to a worker's case. */
const REQUESTED = ["REQUESTED", "REQUESTED_WITH_WORKER"] as const;
const OPEN_APPROVED = ["APPROVED", "WORKER_ASSIGNED"] as const;

/** The file's sign-off (AG-17-35): CS-98s3b's `corp_sign_off` fills this. Until then no file is signed off. */
export async function signOffOf(tx: Tx, caseId: string): Promise<{ by: string; at: string } | null> { void tx; void caseId; return null; }

/** AG-17-85, AG-17-86 (§6.B): on a close, a Requested position (named or not) becomes Not approved with its worker
 *  unlinked, and an approved position with no worker's case becomes Lapsed. Positions linked to a worker's own case
 *  (CASE_LINKED, WORKING) keep their state: their dated reminders keep working after closing (AG17-D63). Answers the
 *  counts. Called inside the close's transaction, after the case row is CLOSED, so the stored step reads Closed. */
export async function lapseOpenPositions(tx: Tx, caseId: string): Promise<{ notApproved: number; lapsed: number } | null> {
  if (!(await tx.corpJob.findUnique({ where: { caseId }, select: { id: true } }))) return null;   // not an LMIA file
  const notApproved = await tx.corpPosition.updateMany({ where: { caseId, status: { in: [...REQUESTED] } }, data: { status: "NOT_APPROVED", workerPartyId: null } });
  const lapsed = await tx.corpPosition.updateMany({ where: { caseId, status: { in: [...OPEN_APPROVED] } }, data: { status: "LAPSED" } });
  await recomputeStep(tx, caseId);
  return { notApproved: notApproved.count, lapsed: lapsed.count };
}

// The case's own close and withdraw (case-close.ts) run these inside their transaction (registered once, at import);
// the case's general decision route and its view's `can.decide` leave an LMIA file to its own route (review r1 I2).
caseCloseHooks.onClose.push(async (tx, caseId) => { await lapseOpenPositions(tx, caseId); });
caseCloseHooks.ownDecision.push({ owns: async (db, caseId) => !!(await db.corpJob.findUnique({ where: { caseId }, select: { id: true } })),
  refusal: { detail: "This is an LMIA file: record its decision on the file's Decision step, which also marks its positions.", code: "USE_LMIA_DECISION" } });

@Injectable()
export class CorporateDecisions {
  constructor(@Inject(Db) private readonly db: Db) {}

  /** Called last inside every write's transaction; a test overrides it to force a rollback. */
  protected async beforeCommit(tx: Tx): Promise<void> { void tx; }

  private async run<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
    try { return await this.db.$transaction(async (tx) => { const r = await fn(tx); await this.beforeCommit(tx); return r; }, { timeout: 15_000, maxWait: 10_000 }); }
    catch (e) {
      if (e instanceof HttpException) throw e;
      if (/P2034|could not serialize|deadlock/i.test(String((e as Error)?.message ?? e))) conflict("This file changed at the same time. Open it again.", "CHANGED");
      throw e;
    }
  }

  /** The file's case, visible to the viewer and of their firm, locked for this transaction; 404 otherwise. The lock comes
   *  before every read of the file's state, so a second writer waits and then reads the first one's result. */
  private async locked(tx: Tx, ctx: StaffContext, id: string, lock = true) {
    if (typeof id !== "string" || !UUID.test(id)) return notFound();
    // Review r1 I1, break M1: the row is locked BEFORE the case is read, so a withdraw or close that committed while this
    // request waited is seen here (its status), never an older read.
    if (lock) await tx.$queryRaw`select id from runtime_case where id = ${id}::uuid and firm_id = ${ctx.firmId}::uuid for update`;
    const scope = await caseScope(tx, ctx);
    const c = await tx.case.findFirst({ where: { AND: [caseScopeWhere(scope), { id, firmId: ctx.firmId }] }, select: { id: true, workspaceId: true, caseNumber: true, status: true, combinationId: true, firmId: true } });
    if (!c) return notFound();
    const f = await factsOf(tx, id);
    if (!f) return notFound();
    return { c, f };
  }

  private async audit(tx: Tx, ctx: StaffContext, c: { id: string; workspaceId: string; caseNumber: string }, action: string, summary: string, detail: Record<string, unknown>) {
    await new Audit(tx as never).log(c.workspaceId, `staff:${ctx.staffId}`, action, "case", c.id, `${c.caseNumber}: ${summary}`.slice(0, 600), { ...detail, firmId: ctx.firmId } as Prisma.InputJsonValue);
  }

  /** Documents of the file's people only (a document of another case, or of another firm, is "No such document"). */
  private async documents(tx: Tx, caseId: string, firmId: string, wanted: string[], field: string) {
    if (!wanted.length) return;
    const subjects = (await tx.caseParticipant.findMany({ where: { caseId }, select: { subjectId: true } })).map((p) => p.subjectId);
    const found = await tx.caseDocument.count({ where: { id: { in: wanted }, firmId, subjectId: { in: subjects } } });
    if (found !== new Set(wanted).size) refuse(field, "No such document on this file.", "NO_SUCH_DOCUMENT");
  }

  /** GET …/corporate/decision: the submission, the decision and the positions, with what the file allows now. */
  async view(ctx: StaffContext, caseId: string) {
    return this.run(async (tx) => {
      const { c, f } = await this.locked(tx, ctx, caseId, false);   // a read: no lock
      const rec = await tx.filingRecord.findFirst({ where: { caseId: c.id }, orderBy: { submittedOn: "asc" }, select: { submittedOn: true, applicationNumber: true, reviewedBy: true, filedFacts: true } });
      const d = await tx.caseDecision.findFirst({ where: { caseId: c.id, kind: "DECISION" }, orderBy: [{ recordedAt: "desc" }, { id: "desc" }], select: { id: true, outcome: true, decidedOn: true, note: true, recordedAt: true } });
      const open = c.status === "OPEN", withdrawn = await tx.caseDecision.count({ where: { caseId: c.id, kind: "WITHDRAWAL" } });
      return {
        caseId: c.id, status: c.status, signOff: await signOffOf(tx, c.id),
        submission: rec ? { submittedOn: day(rec.submittedOn), applicationNumber: rec.applicationNumber, withoutSignOff: !rec.reviewedBy } : null,
        decision: d ? { id: d.id, outcome: d.outcome, decidedOn: day(d.decidedOn), note: d.note, recordedAt: d.recordedAt.toISOString(), positionsApproved: f.job.positionsApproved } : null,
        positionsRequested: f.job.positionsRequested,
        positions: f.positions.map((p) => ({ id: p.id, sequence: p.sequence, status: p.status, workerPartyId: p.workerPartyId })),
        outcomes: [...DECISION_OUTCOMES], sample: true,
        // Review r1 N1: a withdrawn file that was reopened may be withdrawn again (the case's own route allows it).
        can: { submit: open && !f.submitted, decide: open && f.submitted && !d, withdraw: open && !d },
        withdrawals: withdrawn,
      };
    });
  }

  /** POST …/corporate/submission (AG-17-36; AG17-D46). 201 with the record. */
  async submit(ctx: StaffContext, caseId: string, body: unknown) {
    const b = parsed(CorpSubmitBody, body);
    return this.run(async (tx) => {
      const { c, f } = await this.locked(tx, ctx, caseId);
      if (f.case.status !== "OPEN") conflict("This file is closed. Reopen it first.", "CASE_CLOSED");   // read after the lock
      if (f.submitted) conflict("This file's submission is already recorded.", "ALREADY_SUBMITTED");
      const today = localDate((await readFirmCalendar(tx as never, c.firmId)).zone, new Date());
      if (b.submittedOn > today) refuse("submittedOn", "The submission date cannot be after today.", "SUBMITTED_IN_FUTURE");
      await this.documents(tx, c.id, c.firmId, b.documentIds ?? [], "documentIds");
      const signOff = await signOffOf(tx, c.id);
      if (!signOff && b.confirmWithoutSignOff !== true)
        conflict("This file has no sign-off. Submit it anyway?", "SIGN_OFF_MISSING", { confirm: { field: "confirmWithoutSignOff", question: "This file has no sign-off. Submit it anyway?" } });
      const stage = await tx.caseStage.findFirst({ where: { caseId: c.id, state: "CURRENT" }, select: { id: true } });
      const principal = await tx.caseParticipant.findFirst({ where: { caseId: c.id, role: "principal" }, orderBy: { order: "asc" }, select: { subjectId: true } });
      const combo = await tx.combination.findUnique({ where: { id: c.combinationId }, select: { combinationKey: true } });
      if (!stage || !principal || !combo) conflict("This file has no current stage or principal, so its submission cannot be recorded.", "NO_FILING_PLACE");
      const by = `staff:${ctx.staffId}`;
      const group = await tx.submissionGroup.create({ data: { workspaceId: c.workspaceId, caseId: c.id, stageId: stage!.id, kind: "FAMILY", createdBy: by } });
      const filing = await tx.filing.create({ data: { workspaceId: c.workspaceId, caseId: c.id, stageId: stage!.id, submissionGroupId: group.id, subjectId: principal!.subjectId, combinationKey: combo!.combinationKey,
        mode: "files_own", status: "SUBMITTED", applicationNumber: b.applicationNumber } });
      const rec = await tx.filingRecord.create({ data: { workspaceId: c.workspaceId, caseId: c.id, filingId: filing.id, submissionGroupId: group.id, portal: b.portal ?? null, ourReference: b.ourReference ?? c.caseNumber,
        submittedOn: new Date(`${b.submittedOn}T00:00:00Z`), applicationNumber: b.applicationNumber, preparedBy: by, reviewedBy: signOff?.by ?? null, recordedBy: by,
        filedFacts: { kind: "LMIA", documentIds: b.documentIds ?? [], signOff, withoutSignOffConfirmed: !signOff } as Prisma.InputJsonValue } });
      // AG-7-95 safety: no application number in the summary or the detail.
      await this.audit(tx, ctx, c, "lmia_file.submitted", `Submission recorded${signOff ? "" : " without sign-off (confirmed)"}`, { filingId: filing.id, recordId: rec.id, submittedOn: b.submittedOn, documents: (b.documentIds ?? []).length, withoutSignOff: !signOff });
      const step = await recomputeStep(tx, c.id);
      return { submission: { filingId: filing.id, submittedOn: b.submittedOn, withoutSignOff: !signOff }, step };
    });
  }

  /** POST …/corporate/decision (AG-17-39, BR-9, AG-17-85). 201 with the decision and the positions. */
  async decide(ctx: StaffContext, caseId: string, body: unknown) {
    const b = parsed(CorpDecisionBody, body);
    const fingerprint = createHash("sha256").update(JSON.stringify([b.outcome, b.decidedOn, b.positionsApproved ?? null, [...(b.notApprovedPositionIds ?? [])].sort(), b.letterDocumentId ?? null, b.note ?? null])).digest("hex");
    return this.run(async (tx) => {
      const { c, f } = await this.locked(tx, ctx, caseId);
      // STANDARDS §4: the same key again (a retry after a lost answer) returns the first decision, never a second row.
      if (b.idempotencyKey) {
        const again = await tx.caseDecision.findUnique({ where: { caseId_idempotencyKey: { caseId: c.id, idempotencyKey: b.idempotencyKey } } });
        if (again && again.idempotencyFingerprint !== fingerprint) conflict("This idempotency key was already used for a different decision; nothing was recorded. Use a new key.", "IDEMPOTENCY_KEY_REUSED");
        if (again) return { decision: { id: again.id, outcome: again.outcome, decidedOn: day(again.decidedOn) }, positions: f.positions.map((p) => ({ id: p.id, sequence: p.sequence, status: p.status })), replayed: true };
      }
      if (f.case.status !== "OPEN") conflict("This file is closed. Reopen it first.", "CASE_CLOSED");   // read after the lock
      if (!f.submitted) conflict("Record the submission first: a decision comes after it (AG-7-33 rule 2).", "NOT_SUBMITTED");
      const earlier = await tx.caseDecision.findFirst({ where: { caseId: c.id, kind: "DECISION" }, select: { recordedAt: true } });
      if (earlier) conflict(`This file already has a decision, recorded ${earlier.recordedAt.toISOString().slice(0, 16).replace("T", " ")} UTC. Nothing was recorded; open the file again to see it.`, "ALREADY_DECIDED");
      const today = localDate((await readFirmCalendar(tx as never, c.firmId)).zone, new Date());
      if (b.decidedOn > today) refuse("decidedOn", "The decision date cannot be after today.", "DECIDED_IN_FUTURE");   // break S4
      if (b.decidedOn < day(f.submittedOn ? new Date(`${f.submittedOn}T00:00:00Z`) : new Date(0))) refuse("decidedOn", "The decision date cannot be before the submission date.", "DECIDED_BEFORE_SUBMISSION");
      const filing = await tx.filingRecord.findFirst({ where: { caseId: c.id }, orderBy: { submittedOn: "asc" }, select: { filingId: true } });
      if (b.letterDocumentId) await this.documents(tx, c.id, c.firmId, [b.letterDocumentId], "letterDocumentId");
      const waiting = f.positions.filter((p) => (REQUESTED as readonly string[]).includes(p.status));
      const requested = waiting.length;
      let notApproved: string[];
      if (b.outcome === "REFUSED") {
        if (b.positionsApproved !== undefined || b.notApprovedPositionIds?.length) refuse("positionsApproved", "A refusal approves no position: leave the positions out.", "REFUSAL_HAS_POSITIONS");
        notApproved = waiting.map((p) => p.id);   // AG-17-85
      } else if (b.outcome === "APPROVED") {   // break C3: each outcome by name
        const n = b.positionsApproved ?? refuse("positionsApproved", "Give how many positions the letter approves.", "POSITIONS_APPROVED_REQUIRED");
        // BR-9: never more than requested (the job's count and the positions still waiting for the decision).
        if (n > requested || n > f.job.positionsRequested)
          refuse("positionsApproved", requested === f.job.positionsRequested
            ? `${n} positions approved, but this file requested ${requested}. Approved positions cannot be more than requested.`
            : `${n} positions approved, but only ${requested} of this file's ${f.job.positionsRequested} requested positions are waiting for a decision. Approved positions cannot be more than that.`, "MORE_THAN_REQUESTED");   // review r1 N2
        const picked = b.notApprovedPositionIds ?? [], want = requested - n;
        if (picked.length !== want)
          refuse("notApprovedPositionIds", want === 0 ? "Every position is approved: mark none \"Not approved\"." : `Choose the ${want} position${want === 1 ? "" : "s"} marked "Not approved" (${n} of ${requested} approved).`, "CHOOSE_NOT_APPROVED");
        if (picked.some((id) => !waiting.some((p) => p.id === id))) refuse("notApprovedPositionIds", "No such requested position on this file.", "NO_SUCH_POSITION");
        notApproved = picked;
      } else return conflict(`The outcome ${String(b.outcome)} is not handled here.`, "OUTCOME_NOT_HANDLED");
      const row = await tx.caseDecision.create({ data: { firmId: c.firmId, caseId: c.id, filingId: filing!.filingId, kind: "DECISION", outcome: b.outcome, decidedOn: new Date(`${b.decidedOn}T00:00:00Z`),
        note: b.note ?? null, recordedBy: `staff:${ctx.staffId}`, idempotencyKey: b.idempotencyKey ?? null, idempotencyFingerprint: b.idempotencyKey ? fingerprint : null } });
      // §6.B: Not approved positions lose their named worker; approved ones become Approved, or Worker assigned when a
      // worker was named before filing.
      if (notApproved.length) await tx.corpPosition.updateMany({ where: { caseId: c.id, id: { in: notApproved } }, data: { status: "NOT_APPROVED", workerPartyId: null } });
      const approved = waiting.filter((p) => !notApproved.includes(p.id));
      const unnamed = approved.filter((p) => p.status === "REQUESTED").map((p) => p.id), named = approved.filter((p) => p.status === "REQUESTED_WITH_WORKER").map((p) => p.id);
      if (unnamed.length) await tx.corpPosition.updateMany({ where: { caseId: c.id, id: { in: unnamed } }, data: { status: "APPROVED" } });
      if (named.length) await tx.corpPosition.updateMany({ where: { caseId: c.id, id: { in: named } }, data: { status: "WORKER_ASSIGNED" } });
      await tx.corpJob.update({ where: { caseId: c.id }, data: { positionsApproved: b.outcome === "APPROVED" ? approved.length : 0 } });
      await this.audit(tx, ctx, c, "lmia_file.decision.recorded", `Decision ${b.outcome.toLowerCase()} recorded: ${approved.length} of ${requested} positions approved`,
        { decisionId: row.id, outcome: b.outcome, decidedOn: b.decidedOn, approved: approved.map((p) => p.id), notApproved, letterDocumentId: b.letterDocumentId ?? null });
      const step = await recomputeStep(tx, c.id);
      const positions = await tx.corpPosition.findMany({ where: { caseId: c.id }, orderBy: { sequence: "asc" }, select: { id: true, sequence: true, status: true } });
      return { decision: { id: row.id, outcome: row.outcome, decidedOn: b.decidedOn }, positionsApproved: b.outcome === "APPROVED" ? approved.length : 0, positions, step };
    });
  }
}
