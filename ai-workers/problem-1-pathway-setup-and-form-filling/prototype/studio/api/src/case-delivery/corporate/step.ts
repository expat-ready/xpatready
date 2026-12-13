// CS-98b part 1, amendment (1) (Lead 4 on #3002, Q2): the LMIA file's stored step. `recomputeStep(tx, caseId)` is called
// in the transaction of EVERY corporate write (this row's, and CS-98c, CS-98d and CS-98e's, one line each) and writes
// `corp_job.current_step`, which the board (CS-98s1) groups, counts and pages in SQL; nothing reads the step per file.
//   * AG-17-18@3031b202, before submission: the furthest step in which any item has started (summary.ts ITEMS), counting
//     only the steps up to Preparation & quality check; a worker named on a Requested position does not move the file.
//   * From submission on, recorded events: a filing record → Submitted; a decision → Decision; Workers & permits at the
//     decision if an approved position already has a worker, else at the first worker assigned; Compliance at the first
//     worker's start date. A closed file → Closed (AG17-D32).
//   * AG-17-55@59dca6e7, BR-16: the forward override (placed_step) shows while it is ahead of the computed step and the
//     file is not submitted; once the computed step reaches or passes it, or on submission, it is cleared here.
import type { Prisma } from "@prisma/client";
import { factsOf, itemsOf, started, stepIndex, STEPS, type Facts, type Step } from "./summary.ts";

type Tx = Prisma.TransactionClient;
const PRE_LAST = stepIndex("PREPARATION_QUALITY_CHECK");
const WITH_WORKER = new Set(["WORKER_ASSIGNED", "CASE_LINKED", "WORKING", "ENDED"]);

/** The computed step of a file's facts (no override). */
export function computedStep(f: Facts & object): Step {
  if (f.case.status === "CLOSED") return "CLOSED";
  if (!f.submitted) {
    const furthest = Math.max(0, ...itemsOf(f).filter((r) => started(r.status) && stepIndex(r.step) <= PRE_LAST).map((r) => stepIndex(r.step)));
    return STEPS[furthest];
  }
  if (f.positions.some((p) => p.startOn && p.workerPartyId)) return "COMPLIANCE";
  if (f.decided && f.positions.some((p) => WITH_WORKER.has(p.status) || (p.status === "APPROVED" && p.workerPartyId))) return "WORKERS_PERMITS";
  return f.decided ? "DECISION" : "SUBMITTED";
}

/** The step a file shows, with whether its override still stands. */
export function stepOf(f: Facts & object): { step: Step; keepPlaced: boolean } {
  const computed = computedStep(f), placed = f.job.placedStep as Step | null;
  const keepPlaced = !!placed && !f.submitted && computed !== "CLOSED" && stepIndex(placed) > stepIndex(computed);
  return { step: keepPlaced ? placed! : computed, keepPlaced };
}

/** Recompute and store the file's step in the caller's transaction (a case with no LMIA job: nothing). */
export async function recomputeStep(tx: Tx, caseId: string): Promise<Step | null> {
  const f = await factsOf(tx, caseId);
  if (!f) return null;
  const { step, keepPlaced } = stepOf(f);
  const clear = !keepPlaced && f.job.placedStep !== null;
  if (step !== f.job.currentStep || clear)
    await tx.corpJob.update({ where: { caseId }, data: { currentStep: step, ...(clear ? { placedStep: null, placedBy: null, placedAt: null } : {}) } });
  return step;
}
