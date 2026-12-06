// PF-11x (PF-11's "the case side registers its own"; map row 22; SA-2-33, AG-16-20): the case side's sections of the firm's
// full data download, module `case-side` on the platform's PgFirmExport, registered from its own feature file
// (features/case-firm-export.ts), the same shape as the platform's and the front office's. Three groups, in this order:
// * cases: the case side's clients, cases, their stages, team, decisions, milestones, tasks and notes; the parties on them,
//   their profiles and relationships, and who is on each case;
// * forms: the answers (every row with its history; a removed row is a tombstone, kept), each subject, the sections marked
//   entered, submission groups, filings, their applicants and items (the forms and other items on each filing), forms
//   added and filing changes, eligibility assessments, each filled form and its validated copies, signing steps, the
//   submission records, their person records and corrections;
// * documents: each case document, signed scan and fee receipt (metadata with sha256). A case document the scan passed
//   (plat_file CLEAN) is attached from the file store; one quarantined, still scanning or never scanned is listed only
//   (CS-X1's rule). Signed scans, fee receipts and filled forms are listed with their sha256 (they are kept on the
//   server's disk, not in the file store this download reads).
// Walls on (P-607): every read names the exporting firm (`firm_id`, through tableSection; the files through plat_file in
// the firm), inside PgFirmExport's read-only transaction in withFirm(firmId), and checkModuleExport refuses any row whose
// firm_id is another firm's. A party-side row with no firm yet (CS-W2 part answers: "a party can still have no firm") is
// not in any firm's download. A server disk path (`path`) is held back: a location on our server, not the firm's data.
// Legal reading Unconfirmed: no counsel.
import type { ModuleExportInput } from "../../../ports/firm-export.ts";
import { tableSection, type TableSpec } from "../platform/firm-export/platform-sections.ts";
import type { Tx } from "../platform/firm-export/registry.ts";

export const CASE_FIRM_MODULE = "case-side";
const PATH = ["path"] as const;

/** The case side's tables, grouped cases, forms, documents (the check reads the groups by the section keys' order). */
export const CASE_TABLES: { readonly cases: readonly TableSpec[]; readonly forms: readonly TableSpec[]; readonly documents: readonly TableSpec[] } = {
  cases: [
    ["clients", "Clients", "CaseClient"], ["cases", "Cases", "Case"], ["case-stages", "Case stages", "CaseStage"],
    ["case-team", "Case team", "CaseTeamMember"], ["case-decisions", "Decisions and withdrawals", "CaseDecision"],
    ["case-milestones", "Case milestones", "CaseMilestone"], ["case-tasks", "Case tasks", "CaseTask"], ["case-notes", "Case notes (every version)", "CaseNote"],
    ["parties", "People and organisations on cases", "Party"], ["party-profiles", "Their profiles", "PartyProfile"],
    ["party-relationships", "Family and other relationships", "PartyRelationship"], ["case-participants", "Who is on each case", "CaseParticipant"],
  ],
  forms: [
    ["answer-subjects", "Each person answered for", "AnswerSubject"], ["answers", "Answers (with their history)", "ClientCanonicalAnswer"],
    ["answer-rows", "Repeating answer rows (removed rows kept, marked)", "ClientFactRecord"], ["group-answers", "Answers in repeating rows", "ClientGroupAnswer"],
    ["entered-sections", "Sections marked entered", "EnteredSection"], ["submission-groups", "Submission groups", "SubmissionGroup"],
    ["filings", "Filings", "Filing"], ["filing-applicants", "Applicants on each filing", "FilingApplicant"],
    ["filing-items", "Forms and other items on each filing", "FilingItem"], ["filing-form-additions", "Forms added to a filing", "FilingFormAddition"],
    ["filing-changes", "Filing changes", "FilingChange"], ["assessments", "Eligibility assessments", "Assessment"],
    ["assessment-overrides", "Assessment overrides", "AssessmentOverride"], ["assessment-reviews", "Assessment reviews", "AssessmentReview", ["assessmentId"]],
    ["forms", "Filled forms", "FormInstance", undefined, PATH], ["validated-copies", "Validated form copies", "ValidatedCopy", undefined, PATH],
    ["sign-steps", "Signing steps", "SignStep"], ["submission-records", "Submission records", "FilingRecord"],
    ["submission-person-records", "Each person's submission record", "FilingPersonRecord"], ["submission-corrections", "Submission record corrections", "FilingRecordCorrection"],
  ],
  documents: [
    ["documents", "Case documents", "CaseDocument", undefined, PATH], ["signed-scans", "Signed form scans", "SignedScan", undefined, PATH],
    ["fee-receipts", "Fee receipts", "FeeReceiptFile", undefined, PATH],
  ],
};

/** The firm-scoped tables of the case side's area files left out on purpose, each with its reason (the check compares the
 *  schema's firm tables in CASE_AREA_FILES with CASE_TABLES plus these). */
export const CASE_LEFT_OUT: Readonly<Record<string, string>> = Object.freeze({
  FirmCaseCounter: "the next case number (plumbing)",
  PackWorkPin: "which configuration release a case's work is pinned to (plumbing)",
  AnswerSnapshot: "a frozen copy of the answers each form was filled from; the answers and their history are in answers.csv",
});
/** The schema area files whose firm tables the case side owns for this download. */
export const CASE_AREA_FILES = Object.freeze(["cases", "answers", "evidence", "filings", "submission", "case-notes"]);

const fileName = (id: string, name: string) => `document-${id}-${name.replace(/[^A-Za-z0-9._-]/g, "_")}`.slice(0, 150);

/** The case side's exporter for the firm's full download. */
export async function caseFirmSections(firmId: string, tx: Tx): Promise<ModuleExportInput> {
  const sections = [];
  for (const t of [...CASE_TABLES.cases, ...CASE_TABLES.forms, ...CASE_TABLES.documents]) sections.push(await tableSection(tx, firmId, t));
  const docs = await tx.caseDocument.findMany({ where: { firmId, storageKey: { not: null } }, orderBy: { id: "asc" }, select: { id: true, storageKey: true, fileName: true } });
  const clean = new Map((await tx.platFile.findMany({ where: { firmId, scanState: "CLEAN", key: { in: docs.map((d) => d.storageKey!) } }, select: { key: true, sha256: true } })).map((f) => [f.key, f.sha256]));
  const files = docs.filter((d) => clean.has(d.storageKey!)).map((d) => ({ key: d.storageKey!, name: fileName(d.id, d.fileName), sha256: clean.get(d.storageKey!)! }));
  return { module: CASE_FIRM_MODULE, sections, files, words: "Cases, then forms, then documents. Each case document the virus scan passed is included; one quarantined, still being scanned or never scanned is listed in documents.csv only. Signed scans, fee receipts and filled forms are listed with their sha256; their files are not in this download yet. A location on our server (path) is not included. Review rounds and findings, client portal links and at-risk flags are not in this download yet." };
}
