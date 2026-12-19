// CS-98b part 1, amendment (2) (Lead 4 on #3002, Q2, Q3; concept screens/CS-98-lmia/concept.md): the LMIA file's summary,
// GET /api/runtime/cases/:id/corporate/summary → { header, steps, currentStep, whatsNext }.
//   * The items per step are DATA (ITEMS below): each names its step, its label, whose work it is and the record it reads;
//     `read` maps that record's facts to a status. A step is listed only when it has an item (AG-17-15@1045741c).
//   * A step is done when every item is done, passed with a reason or not applicable (AG-17-17@2ec4be2b); in progress
//     when any item has started; not applicable when every item is.
//   * What's next (AG-17-19@1f1c89a9): the open items, the viewer's first, then the employer's, then others; by due
//     date (undated last), then step order.
//   * Steps with no item yet (Employer onboarding, Employer documents, Preparation & quality check) are absent until the
//     rows that own them add items here (CS-98s3a, CS-98c). The firm's renamed step labels: none are stored on `main`
//     yet, so the default labels are read (a question in the PR).
// It also holds `factsOf`, the one read of a file's facts that the summary and the stored step (step.ts) share.
import type { Prisma } from "@prisma/client";
import { corporateRulesOf, type SnapRules } from "../../../../engine/corporate-rules.ts";
import type { CorpItemStatus, CorpSummary } from "../../../../contracts/case-corporate.ts";
import { warningsOf, ymdToday, type Warning } from "./checks.ts";
import { RECRUITMENT_CODES, bandOfCombination, fileClockOf, recruitmentWarningsOf, requirementsOf } from "./advertising-clock.ts";
import { AFTER_CODES, afterSubmissionWarningsOf } from "./after-checks.ts";

type Tx = Prisma.TransactionClient;
type Reader = Pick<Tx, "case" | "corpJob" | "corpPosition" | "corpRecruitmentChannel" | "corpCandidate" | "corpOfficerContact" | "corpWarningPass" | "packWorkPin" | "configRelease" | "filingRecord" | "caseDecision" | "caseTeamMember">;

/** AG-17-14's steps in order (CS-98a's enum) with their default labels. */
export const STEPS = ["SET_UP", "EMPLOYER_ONBOARDING", "EMPLOYER_DOCUMENTS", "ADVERTISING_RECRUITMENT", "PREPARATION_QUALITY_CHECK", "SUBMITTED", "DECISION", "WORKERS_PERMITS", "COMPLIANCE", "CLOSED"] as const;
export type Step = (typeof STEPS)[number];
export const STEP_LABELS: Record<Step, string> = { SET_UP: "Set-up", EMPLOYER_ONBOARDING: "Employer onboarding", EMPLOYER_DOCUMENTS: "Employer documents", ADVERTISING_RECRUITMENT: "Advertising & recruitment", PREPARATION_QUALITY_CHECK: "Preparation & quality check", SUBMITTED: "Submitted", DECISION: "Decision", WORKERS_PERMITS: "Workers & permits", COMPLIANCE: "Compliance", CLOSED: "Closed" };
export const stepIndex = (s: string) => STEPS.indexOf(s as Step);

export type PassedWarning = Warning & { passed: null | { reason: string | null; by: string; at: string } };
export type Facts = Awaited<ReturnType<typeof factsOf>>;

/** The pinned release's rule tables of a case (contract §1 rule 4: the pinned snapshot only; the newest pin, so an adopted release, C9.5, is read). */
export async function rulesOfCase(db: Pick<Tx, "packWorkPin" | "configRelease">, caseId: string): Promise<{ rules: SnapRules[] | null }> {
  const pin = await db.packWorkPin.findFirst({ where: { caseId }, orderBy: [{ revision: "desc" }, { pinnedAt: "desc" }], select: { configReleaseId: true } });
  const rel = pin ? await db.configRelease.findUnique({ where: { id: pin.configReleaseId }, select: { snapshot: true } }) : null;
  return { rules: corporateRulesOf(rel?.snapshot as { corporate_rules?: SnapRules[] } | null) };
}

/** One read of a file's facts (null: no LMIA job on this case). The caller has already checked the firm. */
export async function factsOf(db: Reader, caseId: string, onDate = ymdToday()) {
  const c = await db.case.findUnique({ where: { id: caseId }, select: { id: true, caseNumber: true, status: true, workspaceId: true, firmId: true } });
  const job = c ? await db.corpJob.findUnique({ where: { caseId }, include: { location: true } }) : null;
  if (!c || !job) return null;
  const [positions, channelRows, candidateRows, contacts, passes, filed, decided, team, pinned] = await Promise.all([
    db.corpPosition.findMany({ where: { caseId }, orderBy: { sequence: "asc" } }),
    db.corpRecruitmentChannel.findMany({ where: { caseId }, orderBy: [{ startOn: "asc" }, { createdAt: "asc" }] }),
    db.corpCandidate.findMany({ where: { caseId }, orderBy: [{ receivedOn: "asc" }, { createdAt: "asc" }] }),
    db.corpOfficerContact.findMany({ where: { caseId }, orderBy: { at: "asc" }, select: { id: true, at: true, respondBy: true } }),
    db.corpWarningPass.findMany({ where: { caseId }, orderBy: { passedAt: "desc" } }),
    db.filingRecord.findFirst({ where: { caseId }, orderBy: { submittedOn: "asc" }, select: { submittedOn: true } }),
    db.caseDecision.count({ where: { caseId, kind: "DECISION" } }),
    db.caseTeamMember.findMany({ where: { caseId, endedAt: null }, select: { userId: true } }),
    rulesOfCase(db, caseId),
  ]);
  const raised = warningsOf(pinned.rules, { province: job.location.province, regionCodes: job.location.regionCodes, occupationRef: job.occupationRef, hourlyWageMinor: job.hourlyWageMinor, wageCurrency: job.wageCurrency,
    prevailingWageMinor: job.prevailingWageMinor, positionsRequested: job.positionsRequested, workforceTotal: job.workforceTotal, workforceLowWage: job.workforceLowWage }, onDate);
  // CS-98c (AG-17-29): the recruitment warnings join the file's list, so they are passed the same way (BR-6).
  const submittedOn = filed ? day(filed.submittedOn) : null;
  raised.push(...recruitmentWarningsOf(pinned.rules, { stream: job.stream, today: onDate, submittedOn,
    job: { hourlyWageMinor: job.hourlyWageMinor, hoursPerWeek: Number(job.hoursPerWeek), locationId: job.locationId },
    channels: channelRows.map((c) => ({ id: c.id, kind: c.kind, wherePosted: c.wherePosted, startOn: day(c.startOn)!, endOn: day(c.endOn), proofDocumentIds: c.proofDocumentIds,
      adWageMinor: c.adWageMinor, adHoursPerWeek: c.adHoursPerWeek === null ? null : Number(c.adHoursPerWeek), adLocationId: c.adLocationId, dutiesMatch: c.dutiesMatch })),
    candidates: candidateRows }));
  // CS-98d part 2 (AG-17-38): after submission, a channel the stream requires to stay posted until the decision.
  raised.push(...afterSubmissionWarningsOf({ open: c.status === "OPEN", submittedOn, decided: decided > 0, today: onDate, requirements: requirementsOf(pinned.rules, bandOfCombination(pinned.rules, job.stream), onDate),
    channels: channelRows.map((x) => ({ kind: x.kind, startOn: day(x.startOn)!, endOn: day(x.endOn) })) }));
  const warnings: PassedWarning[] = raised.map((w) => {
    const p = passes.find((x) => x.code === w.code && x.fingerprint === w.fingerprint);
    return { ...w, passed: p ? { reason: p.reason, by: p.passedBy, at: p.passedAt.toISOString() } : null };
  });
  return { case: c, job, positions, channels: channelRows.length, candidates: candidateRows.length, channelRows, candidateRows, contacts, warnings, submitted: !!filed, submittedOn, today: onDate, decided: decided > 0, team: team.map((t) => t.userId), rules: pinned.rules };
}

type Owner = "STAFF" | "EMPLOYER";
type ItemRead = { status: CorpItemStatus; due?: string | null; reason?: string | null };
/** An item: the step it belongs to, its label, whose work it is, the record it reads, and how that record reads as a
 *  status. `each` lists one item per row of its record (an officer's contact, a position's renewal). */
type Item = { step: Step; key: string; label: string; owner: Owner; reads: string; link: string } & ({ read: (f: Facts & object) => ItemRead } | { each: (f: Facts & object) => (ItemRead & { key: string; label: string })[] });
const day = (d: Date | null) => (d ? d.toISOString().slice(0, 10) : null);   // utc-day: only @db.Date columns (respond_by, renewal_due_on; CS-98c: start_on, end_on, submitted_on) arrive here, as UTC midnight; their ISO date is the stored day
const POSITIONS_APPROVED = new Set(["APPROVED", "WORKER_ASSIGNED", "CASE_LINKED", "WORKING"]);

/** A warnings item: none raised → not applicable (or `none`), any open → in progress, all passed → passed with their reasons. */
function warningsItem(ws: PassedWarning[], none: CorpItemStatus = "NOT_APPLICABLE"): ItemRead {
  const open = ws.filter((w) => !w.passed);
  return !ws.length ? { status: none, reason: "No warning was raised." } : open.length ? { status: "IN_PROGRESS", reason: `Open: ${[...new Set(open.map((w) => w.code))].join(", ")}` } : { status: "PASSED", reason: ws.map((w) => w.passed!.reason ?? "acknowledged").join("; ") };
}

export const ITEMS: readonly Item[] = [
  { step: "SET_UP", key: "job", label: "Job details", owner: "STAFF", reads: "corp_job", link: "job", read: () => ({ status: "DONE" }) },
  { step: "SET_UP", key: "stream", label: "Stream confirmed", owner: "STAFF", reads: "corp_job.stream", link: "job", read: (f) => ({ status: "DONE", reason: f.job.streamReason }) },
  { step: "SET_UP", key: "warnings", label: "Set-up warnings", owner: "STAFF", reads: "corp_warning_pass", link: "warnings", read: (f) => warningsItem(f.warnings.filter((w) => !RECRUITMENT_CODES.has(w.code) && !AFTER_CODES.has(w.code))) },
  { step: "SET_UP", key: "workforce", label: "Workforce figures (Sample)", owner: "EMPLOYER", reads: "corp_job.workforce_total", link: "job", read: (f) => ({ status: f.job.workforceTotal === null ? "NOT_STARTED" : "DONE" }) },
  // CS-98c (Lead 4's amendment on #3002): the clock with its latest submission date, the candidates, their reasons, the ads.
  { step: "ADVERTISING_RECRUITMENT", key: "channels", label: "Advertising channels and clock", owner: "STAFF", reads: "corp_recruitment_channel", link: "recruitment", read: (f) => {
    const c = fileClockOf(requirementsOf(f.rules, bandOfCombination(f.rules, f.job.stream), f.today), f.channelRows.map((x) => ({ kind: x.kind, startOn: day(x.startOn)!, endOn: day(x.endOn) })), f.today, f.submittedOn);
    const met = c.channels.length > 0 && c.channels.every((x) => ["MINIMUM_MET", "WINDOW_CLOSING", "SATISFIED"].includes(x.state));
    return { status: !f.channels ? "NOT_STARTED" : met ? "DONE" : "IN_PROGRESS", due: c.latestSubmission, reason: `Clock: ${c.words}${c.sample ? " (Sample rule)" : ""}` };
  } },
  { step: "ADVERTISING_RECRUITMENT", key: "candidates", label: "Candidate log", owner: "STAFF", reads: "corp_candidate", link: "recruitment", read: (f) => ({ status: f.candidates ? "IN_PROGRESS" : "NOT_STARTED" }) },
  { step: "ADVERTISING_RECRUITMENT", key: "rejection_reasons", label: "Rejection reasons", owner: "STAFF", reads: "corp_candidate.rejection_reason_ref", link: "recruitment", read: (f) => (!f.candidates ? { status: "NOT_APPLICABLE", reason: "No candidate is logged." } : warningsItem(f.warnings.filter((w) => w.code === "REJECTION_REASON_MISSING"), "DONE")) },
  { step: "ADVERTISING_RECRUITMENT", key: "ads", label: "Ads match the job", owner: "STAFF", reads: "corp_recruitment_channel.ad_*", link: "recruitment", read: (f) => (!f.channels ? { status: "NOT_STARTED" } : warningsItem(f.warnings.filter((w) => w.code === "AD_DIFFERS"), "DONE")) },
  { step: "ADVERTISING_RECRUITMENT", key: "recruitment_warnings", label: "Recruitment warnings", owner: "STAFF", reads: "corp_warning_pass", link: "recruitment", read: (f) => warningsItem(f.warnings.filter((w) => RECRUITMENT_CODES.has(w.code))) },
  { step: "SUBMITTED", key: "submission", label: "Application submitted", owner: "STAFF", reads: "filing_record", link: "filing", read: (f) => ({ status: f.submitted ? "DONE" : "NOT_STARTED" }) },
  { step: "SUBMITTED", key: "advertising_kept", label: "Advertising kept up until the decision", owner: "STAFF", reads: "corp_recruitment_channel", link: "recruitment", read: (f) => (!f.submitted ? { status: "NOT_APPLICABLE", reason: "Not submitted yet." } : warningsItem(f.warnings.filter((w) => AFTER_CODES.has(w.code)), "DONE")) },
  { step: "SUBMITTED", key: "officer", label: "Answer the officer", owner: "STAFF", reads: "corp_officer_contact", link: "officer", each: (f) => f.contacts.filter((x) => x.respondBy).map((x) => ({ key: `officer:${x.id}`, label: "Answer the officer", status: f.decided ? "DONE" as const : "IN_PROGRESS" as const, due: day(x.respondBy), reason: f.decided ? "The decision is recorded." : null })) },
  { step: "DECISION", key: "decision", label: "Decision recorded", owner: "STAFF", reads: "case_decision", link: "decision", read: (f) => ({ status: f.decided ? "DONE" : "NOT_STARTED" }) },
  { step: "WORKERS_PERMITS", key: "workers", label: "Workers named on approved positions", owner: "STAFF", reads: "corp_position", link: "positions", read: (f) => {
    const approved = f.positions.filter((p) => POSITIONS_APPROVED.has(p.status)), named = approved.filter((p) => p.workerPartyId);
    return !approved.length ? { status: "NOT_APPLICABLE", reason: "No position is approved yet." } : { status: named.length === approved.length ? "DONE" : named.length ? "IN_PROGRESS" : "NOT_STARTED" };
  } },
  { step: "WORKERS_PERMITS", key: "renewal", label: "Permit renewal", owner: "STAFF", reads: "corp_position.renewal_due_on", link: "positions", each: (f) => f.positions.filter((p) => p.renewalDueOn).map((p) => ({ key: `renewal:${p.id}`, label: `Permit renewal, position ${p.sequence}`, status: "NOT_STARTED" as const, due: day(p.renewalDueOn) })) },
  { step: "COMPLIANCE", key: "start", label: "Worker start dates", owner: "STAFF", reads: "corp_position.start_on", link: "positions", read: (f) => ({ status: f.positions.some((p) => p.startOn) ? "IN_PROGRESS" : "NOT_STARTED" }) },
];

export type ItemRow = { step: Step; key: string; label: string; status: CorpItemStatus; due: string | null; owner: Owner; reason: string | null; link: string };
/** Every item of a file, as rows (the data above read against its facts). */
export function itemsOf(f: Facts & object): ItemRow[] {
  return ITEMS.flatMap((i) => ("each" in i ? i.each(f).map((r) => ({ ...r, step: i.step, owner: i.owner, link: i.link, due: r.due ?? null, reason: r.reason ?? null }))
    : [{ step: i.step, key: i.key, label: i.label, owner: i.owner, link: i.link, ...(() => { const r = i.read(f); return { status: r.status, due: r.due ?? null, reason: r.reason ?? null }; })() }]));
}
const finished = (s: CorpItemStatus) => s === "DONE" || s === "PASSED" || s === "NOT_APPLICABLE";
export const started = (s: CorpItemStatus) => s !== "NOT_STARTED" && s !== "NOT_APPLICABLE";

/** The summary a viewer reads (their own items first). `viewer` is the case-side id of the staff member. */
export function summaryOf(f: Facts & object, viewer: string): CorpSummary {
  const rows = itemsOf(f), mine = f.team.includes(viewer);
  const owner = (o: Owner) => (o === "EMPLOYER" ? "EMPLOYER" as const : mine ? "VIEWER" as const : "OTHER" as const);
  const link = (l: string) => `/cases/${f.case.id}/corporate#${l}`;
  const steps = STEPS.filter((s) => rows.some((r) => r.step === s)).map((step) => {
    const items = rows.filter((r) => r.step === step);
    const status = items.every((r) => r.status === "NOT_APPLICABLE") ? "NOT_APPLICABLE" as const : items.every((r) => finished(r.status)) ? "DONE" as const : items.some((r) => started(r.status)) ? "IN_PROGRESS" as const : "NOT_STARTED" as const;
    return { step, label: STEP_LABELS[step], status, items: items.map((r) => ({ key: r.key, label: r.label, status: r.status, due: r.due, owner: owner(r.owner), reason: r.reason, link: link(r.link) })) };
  });
  const rank = { VIEWER: 0, EMPLOYER: 1, OTHER: 2 } as const;
  const whatsNext = rows.filter((r) => !finished(r.status)).map((r) => ({ step: r.step as string, key: r.key, label: r.label, due: r.due, owner: owner(r.owner), reason: r.reason, link: link(r.link) }))
    .map((r, i) => ({ r, i })).sort((a, b) => rank[a.r.owner] - rank[b.r.owner] || (a.r.due ?? "9999") .localeCompare(b.r.due ?? "9999") || stepIndex(a.r.step) - stepIndex(b.r.step) || a.i - b.i).map((x) => x.r);
  const j = f.job;
  return {
    header: { caseId: f.case.id, caseNumber: f.case.caseNumber, stream: j.stream, streamProposed: j.streamProposed, positionsRequested: j.positionsRequested, placed: j.placedStep ? { step: j.placedStep, by: j.placedBy!, at: j.placedAt!.toISOString() } : null },
    steps, currentStep: j.currentStep, whatsNext,
  };
}
