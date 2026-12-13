// AG7-IMPORTCASE (R1.35; AG-7-63 rules 1, 2, 3, 8, AG-7-117): what an imported case carries, beside Runtime.createCase.
// An import target (AG18-CASE's) calls Runtime.createImportedCase with the case's opening body and this: the batch it
// belongs to, and the values the source holds for the case's people. The case is written by createCase (one opening path:
// the plan limit, the case number, the client, the release pin of today, AG-7-63 rule 2) marked origin IMPORT with the
// batch (rule 1); each value is kept as a proposal on case_imported_value that fills no form until an officer confirms it
// on Verify imported values (rule 3, AG-7-117); and nothing the source does not carry is set (rule 8): an imported case
// opens at its first stage with no stage marked done, no submission, decision or document status. The starting stage a
// row's own dates support is AG18-CASE's; Not started and the send check are AG18-QUIET's; key dates AG18-DATES'.
import { HttpStatus } from "@nestjs/common";
import type { Prisma } from "@prisma/client";
import { z } from "zod";
import { fail } from "./core.ts";
import { isFilingFact } from "../../engine/resolver.ts";
import { USES_REPRESENTATIVE } from "../../engine/runtime/team.ts";
import { PutAnswer } from "../../contracts/runtime.ts";
import { localDate } from "./platform/calendar/working-days.ts";

/** Break r1 F4: blank in any shape (spaces, an empty list or group), as saveAnswer's background rule reads it. */
const isBlank = (v: unknown): boolean => v === null || v === undefined || (typeof v === "string" && !v.trim()) || (Array.isArray(v) && v.every(isBlank)) || (typeof v === "object" && !Array.isArray(v) && Object.values(v as object).every(isBlank));
const FACT = /^[a-z][a-z0-9_]*(\.[a-z0-9_]+)+$/;
/** The people a value can be about at opening: the application ("case") or the principal applicant. */
export const IMPORT_SUBJECTS = ["case", "principal"] as const;

export const ImportedCase = z.strictObject({
  /** The import batch (plat_import_batch.id) of the opener's own firm. */
  batchId: z.string({ message: "Name the import batch." }).uuid("Name the import batch."),
  /** The source's name as the batch has it (its file name), shown on every proposal. */
  sourceName: z.string({ message: "Name the import's source." }).trim().min(1, "Name the import's source.").max(200, "A source name is at most 200 characters."),
  values: z.array(z.strictObject({
    subject: z.enum(IMPORT_SUBJECTS, { message: "An imported value is about the application or the principal applicant." }),
    fact: z.string().regex(FACT, "Name the fact by its library key."),
    value: z.unknown().refine((v) => !isBlank(v), "An imported value is never empty (spaces, an empty list or group are empty)."),
  })).max(200, "At most 200 imported values per case.").default([]),
});
export type ImportedCase = z.output<typeof ImportedCase>;

/** The confirm's body (review r1 I2): the id of the person's current answer the officer saw beside the proposal (the
 *  list's `current.id`), or null when there was none. */
export const ConfirmImported = z.strictObject({ expectedId: PutAnswer.shape.expectedId });

/** Rule 8: the opening body of an imported case marks no stage done before we started: a stage the source dates is
 *  AG18-CASE's to place, never assumed. Refused in words, before anything is read. */
export function refuseCarriedSteps(body: unknown): void {
  const earlier = (body as { earlier?: unknown[] } | null)?.earlier;
  if (Array.isArray(earlier) && earlier.length) fail("An imported case opens with no stage marked done: the import sets no government step, submission or decision its source does not date. Nothing was created.", HttpStatus.UNPROCESSABLE_ENTITY);
}

/** Inside the opening's transaction: the imported values as proposals on the case just written. A fact the pinned release
 *  does not ask for, or a value twice for one person and fact, refuses the whole opening (nothing written). So does a
 *  value the officer's confirm could never save (review r1 I1: a proposal only ever moves to CONFIRMED, so one that
 *  cannot be confirmed would wait for good): saveAnswer's own rules, checked here first. A fact asked in rows, a fact
 *  asked once on the application filed on the person (or the other way), a declaration (only the client makes it), "Uses
 *  a representative" (the case team sets it), and a value saveAnswer's checks refuse (too deep, too long, control
 *  characters). */
/** `importedBy`: who imports, the opening's own audit actor (`by`), never a name the caller sends (break r2 N2). */
export async function writeProposals(tx: Prisma.TransactionClient, opened: { id: string }, imp: ImportedCase, importedBy: string): Promise<number> {
  if (!imp.values.length) return 0;
  const c = await tx.case.findUniqueOrThrow({ where: { id: opened.id }, select: { workspaceId: true, firmId: true, participants: { select: { role: true, subjectId: true } }, pins: { orderBy: { revision: "desc" }, take: 1, select: { release: { select: { snapshot: true } } } } } });
  const snap = (c.pins[0]?.release.snapshot ?? {}) as ImportSnapshot;
  const seen = new Set<string>();
  for (const v of imp.values) {
    const why = proposalProblem(snap, v);
    if (why) fail(`${why} Nothing was created.`, HttpStatus.UNPROCESSABLE_ENTITY);
    if (seen.has(`${v.subject}|${v.fact}`)) fail(`${v.fact} is imported twice for the same person. Nothing was created.`, HttpStatus.UNPROCESSABLE_ENTITY);
    seen.add(`${v.subject}|${v.fact}`);
  }
  const subjectOf = (role: string) => c.participants.find((p) => p.role === role)?.subjectId ?? fail(`This case has no ${role} to import a value for. Nothing was created.`, HttpStatus.CONFLICT);
  await tx.caseImportedValue.createMany({ data: imp.values.map((v) => ({ workspaceId: c.workspaceId, firmId: c.firmId, caseId: opened.id, subjectId: subjectOf(v.subject), fact: v.fact, valueJson: v.value as Prisma.InputJsonValue, sourceName: imp.sourceName, importedBy })) });
  return imp.values.length;
}

type ImportSnapshot = { canonical_fields?: { id: string; value_type?: string }[]; placements?: { fact: string; repeats: string; section_id: string; collected_from: string; scope?: string }[] };
/** Why the officer's confirm could never save this value on a case pinned to `snap` (saveAnswer's rules), or null. */
export function proposalProblem(snap: ImportSnapshot, v: { subject: string; fact: string; value: unknown }): string | null {
  const field = (snap.canonical_fields ?? []).find((f) => f.id === v.fact), place = (snap.placements ?? []).find((p) => p.fact === v.fact);
  if (!field || !place) return `The release this case opens on does not ask for ${v.fact}, so it cannot be imported.`;
  if (place.repeats === "per_row") return `${v.fact} is asked in rows, so it cannot be imported as one value.`;
  if (isFilingFact(v.fact, place) !== (v.subject === "case")) return v.subject === "case" ? `${v.fact} is asked for a person, not for the application.` : `${v.fact} is asked once, on the application, not for a person.`;
  if (field.value_type === "declaration") return `${v.fact} is a declaration: only the client makes it, so it is never imported.`;
  if (v.fact === USES_REPRESENTATIVE) return `${v.fact} comes from the case team, so it is never imported.`;
  const value = PutAnswer.shape.value.safeParse(v.value);
  return value.success ? null : `${v.fact}: ${value.error.issues[0]?.message ?? "this value cannot be saved."}`;
}

/** "imported from <source>, <date>, by <user>" (AG-7-63 rule 3): the line every proposal shows. The date is the firm's
 *  own day in its zone (`zone`: readFirmCalendar's), never the UTC date (firm-day check, Lead 7 on #6424). */
export const importedLine = (v: { sourceName: string; importedAt: Date; importedBy: string }, zone: string) => `Imported from ${v.sourceName}, ${localDate(zone, v.importedAt)}, by ${v.importedBy}`;
