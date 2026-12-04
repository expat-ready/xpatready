// CS-X1 (R1.34, PF-26 part 4; AG-2-93 rules 3, 4, 5, 11; SA-11-36, SA-11-40): the case side's sections of one person's
// export (module `case-side`, one of PF-26 part 2's REQUIRED_MODULES). For the person record and every earlier record merged
// into it (`s.records`, FO-9b's lineage), the exporter finds the case side's clients that name that person
// (`case_client.fo_person_id`, CS-K1) in the firm, then their cases, and returns, complete and unmasked (rule 5):
// * clients: the client record (number, name, kind, contact);
// * cases: number, combination, status, the closing and withdrawal fields, with their stages, decisions and milestones;
// * answers: the person's own answers on each case, where they are the case's client (the principal, or
//   the former principal once Make principal swapped the roles, clientPersonOf): every
//   answer with its history (`current` false once superseded), every repeating-group row and group answer; a removed
//   (tombstoned) row is in it, marked `removed: true`;
// * documents: metadata with sha256; a file the scan passed (plat_file CLEAN) is attached as its file-store reference
//   (AG-2-93 rule 4: "documents and assessments (as references)"); one the scan quarantined (INFECTED), still scanning,
//   or never scanned is listed with no reference (`attached: false`);
// * filings: the filings the person is on, their submission records (without `filed_facts`, which holds every applicant's
//   facts) and the person's own UCI records and corrections;
// * tasks: the case side's tasks on the person's cases (case_task) and the platform's tasks hosted on their cases or
//   client record (plat_task); notes: the case notes on their cases or client record, every version;
// * family links: the relationships of the person's party (type, role, the other party's id only: never their details).
// Never a family member's data: people are per case, and only the client's own subject is read; a
// spouse or dependant on the same case is a subject of their own and is never swept in (rule 3, SA-11-40). A party with no
// case-side client gets every section empty, never an error (rule 4's "empty and still builds"). Nothing on the case side
// is in "Recently deleted" on main (a removed answer is a tombstone, a new row), so no item carries `deleted`.
// Read-only; the job's one transaction, in the firm's scope. Legal reading Unconfirmed: no counsel.
import type { Prisma } from "@prisma/client";
import type { ExportItem, ExportSubject, PersonExporter } from "../../../ports/person-export.ts";
import type { Participant } from "../../../engine/runtime/case.ts";
import { clientPersonOf } from "../../../engine/runtime/filing-changes.ts";

type Tx = Prisma.TransactionClient;
/** The row without the named columns (a credential, or another party's data: left out on purpose, said in the header). */
const drop = (row: object, ...keys: string[]): Record<string, unknown> => Object.fromEntries(Object.entries(row).filter(([k]) => !keys.includes(k)));

/** A row as plain JSON: times as ISO strings, a counter as text, nested rows the same, every other value as stored. */
const plainRow = (row: Record<string, unknown>): ExportItem => Object.fromEntries(Object.entries(row).map(([k, v]) => [k, plainValue(v)])) as ExportItem;
const plainValue = (v: unknown): unknown => v instanceof Date ? v.toISOString() : typeof v === "bigint" ? v.toString() : Array.isArray(v) ? v.map(plainValue)
  : v && typeof v === "object" ? plainRow(v as Record<string, unknown>) : (v ?? null);


export const caseSideExporter: PersonExporter<Tx> = {
  module: "case-side",
  declares: ["clients", "cases", "answers", "documents", "filings", "tasks", "notes", "family-links"],
  async sections(tx: Tx, s: ExportSubject) {
    // CS-W3 (census; Lead 18 on #4936): every case-table read names the firm, never a case id alone. A table with firm_id is
    // read with it (inFirm); the answer tables have none and are read through their subject's case participant in the firm.
    const inFirm = { firmId: s.firmId };
    const clients = await tx.caseClient.findMany({ where: { firmId: s.firmId, foPersonId: { in: s.records } }, orderBy: [{ clientNumber: "asc" }, { id: "asc" }] });
    const clientIds = clients.map((c) => c.id);
    const cases = await tx.case.findMany({ where: { firmId: s.firmId, clientId: { in: clientIds } }, orderBy: [{ createdAt: "asc" }, { id: "asc" }],
      include: { combination: { select: { label: true } }, stages: { where: inFirm, orderBy: { ord: "asc" } }, decisions: { where: inFirm, orderBy: [{ recordedAt: "asc" }, { id: "asc" }] },
        milestones: { where: inFirm, orderBy: [{ recordedAt: "asc" }, { id: "asc" }] } } });
    const caseIds = cases.map((c) => c.id);
    // The client's own subject on each case: the principal, unless Make principal (C6.13) swapped the roles in place; the
    // client then stays the person who was principal at the case's first swap (break R1.34 finding 1). The app's own rule:
    // engine/runtime/filing-changes.ts clientPersonOf, as runtime.ts clientSubjectOf reads it.
    const people = await tx.caseParticipant.findMany({ where: { ...inFirm, caseId: { in: caseIds }, role: { not: "case" } }, include: { subject: { select: { id: true, partyId: true, label: true } } } });
    const swaps = await tx.filingChange.findMany({ where: { ...inFirm, caseId: { in: caseIds }, kind: "make_principal" }, orderBy: [{ changedAt: "asc" }, { id: "asc" }],
      select: { caseId: true, kind: true, subjectId: true, otherSubjectId: true, changedAt: true } });
    // Keyed by case and subject, so a stray change naming another case's person never matches (break R1.34 round 2, R2-1).
    const clientOf = new Set(caseIds.map((id) => `${id}:${clientPersonOf(
      people.filter((p) => p.caseId === id).map((p) => ({ subjectId: p.subjectId, role: p.role, label: p.subject.label, applies: p.applies }) as Participant),
      swaps.filter((x) => x.caseId === id).map((x) => ({ kind: "make_principal" as const, subject: x.subjectId, other: x.otherSubjectId, at: x.changedAt.toISOString() })))}`));
    const own = people.filter((p) => clientOf.has(`${p.caseId}:${p.subjectId}`));
    const subjectIds = own.map((p) => p.subjectId), partyIds = [...new Set(own.map((p) => p.subject.partyId))];
    const caseOf = new Map(own.map((p) => [p.subjectId, p.caseId]));
    const subjects = { subjectId: { in: subjectIds } };
    const answerScope = { ...subjects, subject: { participant: { ...inFirm, caseId: { in: caseIds } } } };
    const answers = await tx.clientCanonicalAnswer.findMany({ where: answerScope, orderBy: [{ effectiveAt: "asc" }, { id: "asc" }] });
    const rows = await tx.clientFactRecord.findMany({ where: answerScope, orderBy: [{ effectiveAt: "asc" }, { id: "asc" }] });
    const groups = await tx.clientGroupAnswer.findMany({ where: answerScope, orderBy: [{ effectiveAt: "asc" }, { id: "asc" }] });
    const docs = await tx.caseDocument.findMany({ where: { firmId: s.firmId, ...subjects }, orderBy: [{ uploadedAt: "asc" }, { id: "asc" }] });
    const keys = docs.map((d) => d.storageKey).filter((k): k is string => !!k);
    const scans = new Map((await tx.platFile.findMany({ where: { firmId: s.firmId, key: { in: keys } }, select: { key: true, scanState: true, sha256: true } })).map((f) => [f.key, f]));
    const applicants = await tx.filingApplicant.findMany({ where: { ...inFirm, ...subjects }, orderBy: { id: "asc" } });
    const filings = await tx.filing.findMany({ where: { ...inFirm, caseId: { in: caseIds }, OR: [{ subjectId: { in: subjectIds } }, { id: { in: applicants.map((a) => a.filingId) } }] },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }], include: { record: true } });
    const filingIds = filings.map((f) => f.id);
    const uci = await tx.filingPersonRecord.findMany({ where: { ...inFirm, filingId: { in: filingIds }, ...subjects }, orderBy: [{ recordedAt: "asc" }, { id: "asc" }] });
    const corrections = await tx.filingRecordCorrection.findMany({ where: { ...inFirm, filingId: { in: filingIds }, ...subjects }, orderBy: [{ correctedAt: "asc" }, { id: "asc" }] });
    // A task or decision on another person's filing (the spouse's) is theirs: only the case's own and the person's filings (rule 3).
    const mine = new Set(filingIds);
    const ownFiling = { OR: [{ filingId: null }, { filingId: { in: filingIds } }] };
    const caseTasks = await tx.caseTask.findMany({ where: { ...inFirm, caseId: { in: caseIds }, ...ownFiling }, orderBy: [{ createdAt: "asc" }, { id: "asc" }] });
    const platTasks = await tx.platTask.findMany({ where: { firmId: s.firmId, OR: [{ hostType: "case", hostId: { in: caseIds } }, { hostType: "case_client", hostId: { in: clientIds } }] },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }] });
    const notes = await tx.caseNote.findMany({ where: { firmId: s.firmId, OR: [{ caseId: { in: caseIds } }, { caseClientId: { in: clientIds } }] }, orderBy: [{ createdAt: "asc" }, { id: "asc" }] });
    const links = await tx.partyRelationship.findMany({ where: { ...inFirm, OR: [{ fromPartyId: { in: partyIds } }, { toPartyId: { in: partyIds } }] }, orderBy: { id: "asc" } });
    return [
      { name: "clients", title: "Client record", items: clients.map(plainRow) },
      { name: "cases", title: "Cases", items: cases.map((c) => plainRow({ ...c, decisions: c.decisions.filter((d) => d.filingId === null || mine.has(d.filingId)) })) },
      { name: "answers", title: "Answers on file", items: [
        ...answers.map((a) => ({ kind: "answer", caseId: caseOf.get(a.subjectId) ?? null, current: a.supersededById === null, ...plainRow(a) })),
        ...rows.map(({ tombstone, ...r }) => ({ kind: "group-row", caseId: caseOf.get(r.subjectId) ?? null, current: r.supersededById === null, ...plainRow(r), ...(tombstone ? { removed: true } : {}) })),
        ...groups.map((g) => ({ kind: "group", caseId: caseOf.get(g.subjectId) ?? null, current: g.supersededById === null, ...plainRow(g) })),
      ] },
      { name: "documents", title: "Documents", items: docs.map((d) => {
        const f = d.storageKey ? scans.get(d.storageKey) : undefined, clean = f?.scanState === "CLEAN";
        const { storageKey } = d, meta = drop(d, "storageKey", "path");
        return { caseId: caseOf.get(d.subjectId) ?? null, ...plainRow(meta), scanState: f?.scanState ?? "NOT_SCANNED", attached: clean, file: clean ? { key: storageKey, sha256: f!.sha256 } : null };
      }) },
      { name: "filings", title: "Filings and submissions", items: [
        ...filings.map(({ record, ...f }) => ({ kind: "filing", ...plainRow(f), record: record ? plainRow(drop(record, "filedFacts")) : null })),
        ...uci.map((u) => ({ kind: "person-record", ...plainRow(u) })),
        ...corrections.map((c) => ({ kind: "correction", ...plainRow(c) })),
      ] },
      { name: "tasks", title: "Tasks", items: [...caseTasks.map((t) => ({ kind: "case-task", ...plainRow(t) })), ...platTasks.map((t) => ({ kind: "task", ...plainRow(t) }))] },
      { name: "notes", title: "Case notes", items: notes.map(plainRow) },
      { name: "family-links", title: "Family links", items: links.map((l) => ({ id: l.id, relationshipType: l.relationshipType, role: l.role,
        direction: partyIds.includes(l.fromPartyId) ? "from-person" : "to-person", otherPartyId: partyIds.includes(l.fromPartyId) ? l.toPartyId : l.fromPartyId })) },
    ];
  },
};
