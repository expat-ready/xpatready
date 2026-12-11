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

const FACT = /^[a-z][a-z0-9_]*(\.[a-z0-9_]+)+$/;
/** The people a value can be about at opening: the application ("case") or the principal applicant. */
export const IMPORT_SUBJECTS = ["case", "principal"] as const;

export const ImportedCase = z.strictObject({
  /** The import batch (plat_import_batch.id) of the opener's own firm. */
  batchId: z.string({ message: "Name the import batch." }).uuid("Name the import batch."),
  /** The source's name as the batch has it (its file name), shown on every proposal. */
  sourceName: z.string({ message: "Name the import's source." }).trim().min(1, "Name the import's source.").max(200, "A source name is at most 200 characters."),
  /** Who imports, as the audit names them (staff:<id>). */
  importedBy: z.string({ message: "Name who imports." }).trim().min(1, "Name who imports.").max(80, "Name who imports."),
  values: z.array(z.strictObject({
    subject: z.enum(IMPORT_SUBJECTS, { message: "An imported value is about the application or the principal applicant." }),
    fact: z.string().regex(FACT, "Name the fact by its library key."),
    value: z.unknown().refine((v) => v !== undefined && v !== null && v !== "", "An imported value is never empty."),
  })).max(200, "At most 200 imported values per case.").default([]),
});
export type ImportedCase = z.output<typeof ImportedCase>;

/** Rule 8: the opening body of an imported case marks no stage done before we started: a stage the source dates is
 *  AG18-CASE's to place, never assumed. Refused in words, before anything is read. */
export function refuseCarriedSteps(body: unknown): void {
  const earlier = (body as { earlier?: unknown[] } | null)?.earlier;
  if (Array.isArray(earlier) && earlier.length) fail("An imported case opens with no stage marked done: the import sets no government step, submission or decision its source does not date. Nothing was created.", HttpStatus.UNPROCESSABLE_ENTITY);
}

/** Inside the opening's transaction: the imported values as proposals on the case just written. A fact the pinned release
 *  does not ask for, or a value twice for one person and fact, refuses the whole opening (nothing written). */
export async function writeProposals(tx: Prisma.TransactionClient, opened: { id: string }, imp: ImportedCase): Promise<number> {
  if (!imp.values.length) return 0;
  const c = await tx.case.findUniqueOrThrow({ where: { id: opened.id }, select: { workspaceId: true, firmId: true, participants: { select: { role: true, subjectId: true } }, pins: { orderBy: { revision: "desc" }, take: 1, select: { release: { select: { snapshot: true } } } } } });
  const asked = new Set(((c.pins[0]?.release.snapshot as { canonical_fields?: { id: string }[] } | undefined)?.canonical_fields ?? []).map((f) => f.id));
  const seen = new Set<string>();
  for (const v of imp.values) {
    if (!asked.has(v.fact)) fail(`The release this case opens on does not ask for ${v.fact}, so it cannot be imported. Nothing was created.`, HttpStatus.UNPROCESSABLE_ENTITY);
    if (seen.has(`${v.subject}|${v.fact}`)) fail(`${v.fact} is imported twice for the same person. Nothing was created.`, HttpStatus.UNPROCESSABLE_ENTITY);
    seen.add(`${v.subject}|${v.fact}`);
  }
  const subjectOf = (role: string) => c.participants.find((p) => p.role === role)?.subjectId ?? fail(`This case has no ${role} to import a value for. Nothing was created.`, HttpStatus.CONFLICT);
  await tx.caseImportedValue.createMany({ data: imp.values.map((v) => ({ workspaceId: c.workspaceId, firmId: c.firmId, caseId: opened.id, subjectId: subjectOf(v.subject), fact: v.fact, valueJson: v.value as Prisma.InputJsonValue, sourceName: imp.sourceName, importedBy: imp.importedBy })) });
  return imp.values.length;
}

/** "imported from <source>, <date>, by <user>" (AG-7-63 rule 3): the line every proposal shows. */
export const importedLine = (v: { sourceName: string; importedAt: Date; importedBy: string }) => `Imported from ${v.sourceName}, ${v.importedAt.toISOString().slice(0, 10)}, by ${v.importedBy}`;
