// PF-11x (PF-11's "the case side registers its own"; map row 22; SA-2-33, AG-16-20): the case side's sections of the firm's
// full data download, module `case-side` on the platform's PgFirmExport, registered from its own feature file
// (features/case-firm-export.ts), the same shape as the platform's and the front office's. Three groups, in this order:
// * cases: the case side's clients, cases, their stages, team, decisions, milestones, tasks, notes and at-risk marks; the parties on them,
//   their profiles and relationships, and who is on each case;
// * forms: the answers (every row with its history; a removed row is a tombstone, kept), each subject, the sections marked
//   entered, submission groups, filings, their applicants and items (the forms and other items on each filing), forms
//   added and filing changes, eligibility assessments, each filled form, the answers it was filled from and its validated copies, signing steps, the
//   submission records, their person records and corrections;
// * documents: each case document, signed scan and fee receipt (metadata with sha256); the document checklist lines, the
//   document reads, the values read and the answers checked against them (these four have no firm column: read through
//   their case's firm, `case: { firmId }`, review r1 I1). A case document the scan passed
//   (plat_file CLEAN) is attached from the file store; one quarantined, still scanning or never scanned is listed only
//   (CS-X1's rule). Signed scans, fee receipts, filled forms and validated copies are kept on the server's disk, not in
//   the file store: since PF-11x-p2 their bytes come too, read by platform/firm-export/disk-file.ts (A601).
// Walls on (P-607): every read names the exporting firm (`firm_id`, through tableSection; the files through plat_file in
// the firm), inside PgFirmExport's read-only transaction in withFirm(firmId), and checkModuleExport refuses any row whose
// firm_id is another firm's. A party-side row with no firm yet (CS-W2 part answers: "a party can still have no firm") is
// not in any firm's download. A server disk path (`path`) is held back: a location on our server, not the firm's data.
// Legal reading Unconfirmed: no counsel.
import type { ModuleExportInput } from "../../../ports/firm-export.ts";
import { tableSection, type TableSpec } from "../platform/firm-export/platform-sections.ts";
import type { Tx } from "../platform/firm-export/registry.ts";
import { diskKey } from "../platform/firm-export/disk-file.ts";
import { join, normalize, sep } from "node:path";
import { ROOT, VAR, WORKSPACE_KEY } from "../core.ts";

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
    ["case-at-risk", "At-risk marks (a government deadline passed)", "CaseAtRisk"],
    // AG7-IMPORTCASE (R1.35): the values an import brought for a case, each a proposal until an officer confirmed it.
    ["imported-values", "Imported values (proposed, or confirmed and by whom)", "CaseImportedValue"],
    // RQ-07 part 1 (AG-7-53): links between two cases of the firm, ACTIVE or ENDED (never deleted).
    ["case-links", "Links between cases (kind, active or ended, and by whom)", "CaseLink"],
    // CS-98a (R1.98, A601): the LMIA file's tables (case-corporate.prisma), each read by its own firm_id.
    ["lmia-work-locations", "Employers' work locations", "CorpEmployerLocation"], ["lmia-jobs", "LMIA jobs (one per case)", "CorpJob"],
    ["lmia-positions", "LMIA positions and their workers", "CorpPosition"], ["lmia-recruitment-channels", "Recruitment channels", "CorpRecruitmentChannel"],
    ["lmia-candidates", "Candidate log", "CorpCandidate"], ["lmia-officer-contacts", "Officer contacts", "CorpOfficerContact"],
    ["lmia-case-links", "Links between LMIA and other cases", "CorpCaseLink"],
    // AG17-OFFER (GJ7): the job offers generated on an LMIA file (template version, hashes, printed values) and their sends.
    ["lmia-job-offers", "LMIA job offers (generated, and sent for signature)", "CorpJobOffer"],
    // CS-98b part 1: the set-up warnings passed on a file (waived with a reason, or acknowledged), by whom and when.
    ["lmia-warning-passes", "LMIA warnings passed (waived or acknowledged, with the reason)", "CorpWarningPass"],
  ],
  forms: [
    ["answer-subjects", "Each person answered for", "AnswerSubject"], ["answers", "Answers (with their history)", "ClientCanonicalAnswer"],
    ["answer-rows", "Repeating answer rows (removed rows kept, marked)", "ClientFactRecord"], ["group-answers", "Answers in repeating rows", "ClientGroupAnswer"],
    ["entered-sections", "Sections marked entered", "EnteredSection"], ["submission-groups", "Submission groups", "SubmissionGroup"],
    ["filings", "Filings", "Filing"], ["filing-applicants", "Applicants on each filing", "FilingApplicant"],
    ["filing-items", "Forms and other items on each filing", "FilingItem"], ["filing-form-additions", "Forms added to a filing", "FilingFormAddition"],
    ["filing-changes", "Filing changes", "FilingChange"], ["assessments", "Eligibility assessments", "Assessment"],
    ["assessment-overrides", "Assessment overrides", "AssessmentOverride"], ["assessment-reviews", "Assessment reviews", "AssessmentReview", ["assessmentId"]],
    ["form-inputs", "The answers each form was filled from (frozen copies)", "AnswerSnapshot"], ["forms", "Filled forms", "FormInstance", undefined, PATH], ["validated-copies", "Validated form copies", "ValidatedCopy", undefined, PATH],
    ["sign-steps", "Signing steps", "SignStep"], ["submission-records", "Submission records", "FilingRecord"],
    ["submission-person-records", "Each person's submission record", "FilingPersonRecord"], ["submission-corrections", "Submission record corrections", "FilingRecordCorrection"],
    // PF-11x-p2 (A601): the representative's review and the client links.
    ["review-rounds", "Review rounds", "ReviewRound"], ["review-round-filings", "Filings in each review round", "ReviewRoundFiling"],
    ["review-round-forms", "Forms in each review round", "ReviewRoundForm"], ["review-checks", "Review checks", "ReviewCheck"],
    ["review-findings", "Review findings", "ReviewFinding"], ["filing-reviews", "Filing reviews", "FilingReview"], ["readiness-passes", "Ready to file passes", "ReadinessPass"],
    ["client-links", "Links sent to people on a case", "PersonLink", undefined, ["send_key"]],
  ],
  documents: [
    ["documents", "Case documents", "CaseDocument", undefined, PATH], ["signed-scans", "Signed form scans", "SignedScan", undefined, PATH],
    ["fee-receipts", "Fee receipts", "FeeReceiptFile", undefined, PATH],
    ["checklist", "Document checklist lines and their decisions", "ChecklistLine"], ["document-reads", "Document reads", "DocumentReview"],
    ["document-read-values", "Values read from documents", "ReadValue"], ["answer-checks", "Answers checked against documents", "AnswerCheck"],
  ],
};
/** The case-linked tables with no firm column (evidence.prisma): read through their case's firm (`case: { firmId }`). */
export const VIA_CASE: ReadonlySet<string> = new Set(["ChecklistLine", "DocumentReview", "ReadValue", "AnswerCheck"]);

/** The firm-scoped tables of the case side's area files left out on purpose, each with its reason (the check compares the
 *  schema's firm tables in CASE_AREA_FILES with CASE_TABLES plus these). */
export const CASE_LEFT_OUT: Readonly<Record<string, string>> = Object.freeze({
  FirmCaseCounter: "the next case number (plumbing)",
  PackWorkPin: "which configuration release a case's work is pinned to (plumbing)",
  CasePartyIndex: "the case finder's search index, built by the database from the answers, profiles and participants above (derived)",
  PersonLinkSession: "a person's sign-in session on a link (its token's hash only): a secret, never firm content",
  DemoMessage: "the stand-in inbox copy of each link and code email: its body holds the link's live token and the one-time code (secrets; review I1); each link is in client-links.csv",
});
/** The schema area files whose firm tables, and case-linked tables, the case side owns for this download. */
export const CASE_AREA_FILES = Object.freeze(["cases", "answers", "evidence", "filings", "submission", "case-notes", "case-at-risk", "case-search", "review", "links", "case-corporate", "case-links"]);

/** A transaction whose `findMany` on each table reads `where: { case: { firmId } }` in place of tableSection's
 *  `where: { firmId }` (the same firm, through the row's case; the rest of tableSection's work unchanged). */
const throughCase = (tx: Tx): Tx => new Proxy(tx, { get: (t, k) => {
  const d = (t as unknown as Record<string | symbol, { findMany(a: { where: { firmId: string } }): Promise<unknown> }>)[k];
  return { findMany: (a: { where: { firmId: string } }) => d.findMany({ ...a, where: { case: { firmId: a.where.firmId } } } as never) };
} });

/** A stored document's name in the zip: `document-<id>-<its name, plain letters only>`, keeping an extension; a name with
 *  none (empty, or every letter outside A-Z) takes its stored key's (break r1 minor). documents.csv keeps the real name. */
const fileName = (id: string, name: string, key: string) => {
  const ext = (n: string) => /\.([A-Za-z0-9]{1,10})$/.exec(n)?.[1];
  const e = ext(name) ?? ext(key), plain = name.replace(/\.[^.]*$/, "").replace(/[^A-Za-z0-9._-]/g, "_").replace(/^[._-]+/, "");
  return `document-${id}${plain ? `-${plain}` : ""}`.slice(0, 140) + (e ? `.${e}` : "");
};

/** PF-11x-p2 (A601): the working-files disk files (key `disk:<absolute path>`, read by the platform's disk-file.ts only
 *  inside the working files and only when the bytes match the sha256): filled forms and validated copies (a path from the
 *  repository root, as fill-case.ts reads them), signed scans and fee receipts (a path inside this workspace's files, under
 *  their own case's folder: one pointing elsewhere is not listed). Named `<kind>-<row id>.<extension>`. */
async function diskFiles(firmId: string, tx: Tx) {
  const out: { key: string; name: string; sha256: string }[] = [];
  const ext = (p: string) => /\.([A-Za-z0-9]{1,10})$/.exec(p)?.[1] ?? "pdf";
  const add = (kind: string, id: string, abs: string, sha256: string | null) => { if (sha256 && /^[0-9a-f]{64}$/.test(sha256)) out.push({ key: diskKey(abs), name: `${kind}-${id}.${ext(abs)}`, sha256 }); };
  for (const f of await tx.formInstance.findMany({ where: { firmId, status: "GENERATED", path: { not: null } }, orderBy: { id: "asc" }, select: { id: true, path: true, sha256: true } })) add("form", f.id, join(ROOT, f.path!), f.sha256);
  const own = (caseId: string, rel: string) => normalize(rel).startsWith(join("cases", caseId) + sep);
  // A validated copy lies under its own case's folder (fill-case.ts: <workspace>/cases/<case>/validated; review N1).
  for (const v of await tx.validatedCopy.findMany({ where: { firmId }, orderBy: { id: "asc" }, select: { id: true, path: true, sha256: true, copy: { select: { caseId: true } } } }))
    if (normalize(join(ROOT, v.path)).includes(sep + join("cases", v.copy.caseId) + sep)) add("validated-form", v.id, join(ROOT, v.path), v.sha256);
  for (const x of await tx.signedScan.findMany({ where: { firmId }, orderBy: { id: "asc" }, select: { id: true, caseId: true, path: true, sha256: true } })) if (own(x.caseId, x.path)) add("signed-scan", x.id, join(VAR(WORKSPACE_KEY), x.path), x.sha256);
  for (const x of await tx.feeReceiptFile.findMany({ where: { firmId }, orderBy: { id: "asc" }, select: { id: true, caseId: true, path: true, sha256: true } })) if (own(x.caseId, x.path)) add("fee-receipt", x.id, join(VAR(WORKSPACE_KEY), x.path), x.sha256);
  return out;
}

/** The case side's exporter for the firm's full download. */
export async function caseFirmSections(firmId: string, tx: Tx): Promise<ModuleExportInput> {
  const sections = [];
  for (const t of [...CASE_TABLES.cases, ...CASE_TABLES.forms, ...CASE_TABLES.documents]) sections.push(await tableSection(VIA_CASE.has(t[2]) ? throughCase(tx) : tx, firmId, t));
  const docs = await tx.caseDocument.findMany({ where: { firmId, storageKey: { not: null } }, orderBy: { id: "asc" }, select: { id: true, storageKey: true, fileName: true } });
  const clean = new Map((await tx.platFile.findMany({ where: { firmId, scanState: "CLEAN", key: { in: docs.map((d) => d.storageKey!) } }, select: { key: true, sha256: true } })).map((f) => [f.key, f.sha256]));
  const files = docs.filter((d) => clean.has(d.storageKey!)).map((d) => ({ key: d.storageKey!, name: fileName(d.id, d.fileName, d.storageKey!), sha256: clean.get(d.storageKey!)! }));
  files.push(...await diskFiles(firmId, tx));
  return { module: CASE_FIRM_MODULE, sections, files, words: "Cases, then forms, then documents. Each case document the virus scan passed is included; one quarantined, still being scanned or never scanned is listed in documents.csv only. Each filled form, validated copy, signed scan and fee receipt is included, named by its row's id, once its bytes match the sha256 its row holds. A location on our server (path) and a link's sign-in secret are not included." };
}
