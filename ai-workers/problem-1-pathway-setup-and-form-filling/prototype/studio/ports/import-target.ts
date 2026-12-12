// PF-10b parts 1 and 2 (R1.35; map row 35; AG-18-1, -8, -9, -12, -13, -15, -16, -17, -38, -40, -41): the contract between the one import
// engine (api/src/platform/import/) and the record kinds areas register as import targets (PF-10t: people). The engine
// never branches on a target: a target declares its fields, how one row is checked (reasons are {field, rule} names,
// never the value, AG-18-12), its natural key, how it finds the firm's existing record, creates one and merges into one
// (a merge fills ONLY empty fields, AG-18-38), and how an undo tests, removes and restores a record. Every write runs in the transaction the engine opens for that row.
// This folder imports only zod and its own files (case-side contract v0.1 §1 rule 3).
import { z } from "zod";
import { AuditActor, FirmId } from "./audit.ts";
/** A name as PF-10a's checks read it: a target key, a record kind, a reason's field or rule (pf_import_reasons_ok). */
export const NAME = /^[A-Za-z][A-Za-z0-9_.-]{0,63}$/;
export const Reason = z.strictObject({ field: z.string().regex(NAME), rule: z.string().regex(NAME) });
export type Reason = z.infer<typeof Reason>;
/** At most this many reasons on one row (PF-10a's check allows 50). */
export const MAX_REASONS = 20;
/** The engine's own rules, named in a row's reasons beside a target's: a required cell empty; a natural key an earlier row
 *  of the file has (that row wins, AG-18-13); nothing to fill on the record (AG-18-38); a line with the wrong cell count. */
export const ENGINE_RULE = { required: "required", duplicateInFile: "duplicate_in_file", nothingNew: "nothing_new", cellCount: "cell_count",
  /** AG18-CLOSEDa (BUILD-13): the row's program name maps to no program and no service, so the row is not imported as a
   *  case; a note on a row that is otherwise imported (its client still is), never an error by itself. */
  noProgram: "no_program",
  /** AG18-CLOSEDa (breaker r2, #6425): the row's mapped program was retired, or its service switched off, after the run
   *  started: the row is an error, written as nothing (re-checked in the row's own write, rows held: ImportPrograms.offeredCheck). */
  programGone: "program_gone" } as const;
/** One field a column can be mapped to. `kind` tells the screen how to show it; `values` lists a field's allowed values
 *  (a cell outside them makes the row an error, never a default: AG-18-8, -9). */
export const TargetField = z.strictObject({
  key: z.string().regex(NAME), label: z.string().min(1).max(80), required: z.boolean().default(false),
  /** AG18-CLOSEDa: PROGRAM is a column naming a program in the file's own words; a target declares at most one, and its
   *  check() then gets the program the person mapped (never the raw cell). */
  kind: z.enum(["TEXT", "EMAIL", "PHONE", "LANGUAGE", "CONSENT", "PROGRAM"]),
  /** Header words a column may carry for this field (lower case), so the first mapping is suggested (AG-18-11). */
  aliases: z.array(z.string().min(1).max(80)).max(10).default([]),
  values: z.array(z.string().min(1).max(40)).max(20).optional(), help: z.string().max(300).optional(),
});
export type TargetField = z.output<typeof TargetField>;
/** What a row's check gives: reasons (the row is an error) or the record's values and its natural key (null: no key, so it
 *  is always a new record). Values are the target's own normalised form, never shown in a reason. */
export type RowCheck = { reasons: Reason[] } | { values: Record<string, string>; naturalKey: string | null };
/** Who imports, for which batch, and whether the importer ticked the declaration that the people in the file agreed to what
 *  a consent column says (AG-18-45). */
export const ImportContext = z.strictObject({ firmId: FirmId, actor: AuditActor, batchId: z.string().uuid(), sourceName: z.string().min(1).max(200), declared: z.boolean(),
  /** AG18-CASE (AG-18-23 rule 14): the file row being written (from 1), given to create(): with the batch, the re-run key of a
   *  target whose record is written outside the row's transaction (a case's own opening), so a resumed job makes none twice. */
  rowNumber: z.number().int().positive().optional() });
export type ImportContext = z.infer<typeof ImportContext>;
export type Existing = { id: string; values: Record<string, string | null> };
/** AG18-CLOSEDa: what the engine passes to check() beside the cells. */
export type CheckOptions = { program?: string | null };
/** AG18-CASE: what a target's resolve() gives: reasons (the row is an error), or notes shown on the row (never an error:
 *  a "Starts at" line, a warning) with the values create() gets (resolve may add what it found, e.g. a record's id); `skip`:
 *  the row is not imported as a record (its notes say why). */
export type RowResolve = { reasons: Reason[] } | { notes: Reason[]; values: Record<string, string>; skip?: boolean };
/** One import target. `Tx` is the engine's transaction for one row (Prisma's in the API). */
export interface ImportTarget<Tx = unknown> {
  readonly key: string;
  readonly label: string;
  /** The record kind a row names (PF-10a's record_kind), e.g. fo_person. */
  readonly recordKind: string;
  /** A batch of this target holds personal data, so it needs the Owner's attestation (AG-18-49). */
  readonly personalData: boolean;
  /** Bumped when the row rules change; a dry run names it, and a run under another version is refused. */
  readonly version: number;
  readonly fields: readonly TargetField[];
  /** The field whose reason names a natural-key duplicate. */
  readonly keyField: string;
  /** Checks one row's mapped cells (field key → trimmed cell; empty cells left out). Pure: no database. AG18-CLOSEDa: for
   *  a target with a PROGRAM field, its cell is left out of `cells` and `opts.program` carries what the person mapped the
   *  row's program name to — "PROGRAM:<combinationKey>" or "SERVICE:<id>" — or null (mapped to nothing, unconfirmed, or
   *  the cell empty: the engine notes the row ENGINE_RULE.noProgram); `opts` is absent for a target without one. */
  check(cells: Record<string, string>, opts?: CheckOptions): RowCheck;
  /** AG18-CASE (optional): the row against the firm's records, after check() passed — what a pure check cannot know (a
   *  client found by a reference, an owner who is deactivated). Read only, in the dry run and again in the row's own write
   *  transaction; the same answer in both for an unchanged firm. */
  resolve?(tx: Tx, firmId: string, values: Record<string, string>, opts?: CheckOptions): Promise<RowResolve>;
  /** AG18-CASE (optional): the words of a target's own rules. `ruleWords` follow the field's label ("Client's email: <words>");
   *  `lines` are said as they are, with no label (a note such as "Starts at: Submitted"). A rule in neither reads as its name. */
  readonly ruleWords?: Readonly<Record<string, string>>;
  readonly lines?: Readonly<Record<string, string>>;
  /** Optional (AG18-CASE, breaker r1 M1/M2): the record this row's create already committed in its own transaction, found
   *  by the row's re-run key, when the engine's row write failed after it; the engine then records the row as created. */
  recover?(tx: Tx, ctx: ImportContext): Promise<{ id: string } | null>;
  /** The firm's record with this natural key, if any (in the row's transaction). */
  find(tx: Tx, firmId: string, naturalKey: string): Promise<Existing | null>;
  /** The fields a merge would fill: those empty on the record that the row gives (AG-18-38). Empty: nothing new. */
  fills(existing: Existing, values: Record<string, string>): string[];
  create(tx: Tx, ctx: ImportContext, values: Record<string, string>): Promise<{ id: string }>;
  /** Fills only `fields` (from fills()) on the record; returns the record's values before, for undo (AG-18-40). */
  merge(tx: Tx, ctx: ImportContext, existing: Existing, values: Record<string, string>, fields: string[]): Promise<{ before: Record<string, string | null> }>;
  /** PF-10b part 2 (AG-18-41): why the record must be kept by an undo — a rule name (a name, never a value), e.g.
   *  `edited_since` — or null when no one worked on it since the import. `w.created`: this batch made the record (so
   *  anything linked to it came after), else it merged into it (`w.before`, its before-image). `w.values`: what the row
   *  imported (check()'s values, from the file), so a target compares the record's content with what the import left,
   *  whatever the clocks say; `w.since` is when the row was written (the database's time). This batch's own work is not work since. In the undo row's
   *  transaction. */
  workedOnSince(tx: Tx, firmId: string, id: string, w: { since: Date; batchId: string; created: boolean; values: Record<string, string>; before: Record<string, string | null> | null }): Promise<string | null>;
  /** Removes a record this batch created, with what the import made with it (AG-18-40); throws if it cannot. */
  remove(tx: Tx, ctx: ImportContext, id: string): Promise<void>;
  /** Puts back a record this batch merged into: only the fields the merge filled (empty in `before` and given by the
   *  row's `values`) are empty again, and what else the merge added (a consent) is undone (AG-18-40). Never touches a
   *  field `before` had, nor one the row did not give. */
  restore(tx: Tx, ctx: ImportContext, id: string, before: Record<string, string | null>, values: Record<string, string>): Promise<void>;
}
/** A target's refusal of one row with a named reason (AG18-CASE review r1 I2): the engine records it as that row's error,
 *  in place of "could not be saved". */
export class ImportRowRefused extends Error { constructor(readonly reason: Reason) { super(`row refused: ${reason.rule}`); this.name = "ImportRowRefused"; } }
/** A target's store cannot be reached (not a fault of the row): the engine stops the job, to be retried from the first
 *  row not written. Any other error a target throws makes that row an error and the run goes on. */
export class ImportTargetUnavailable extends Error { constructor(m = "the record store is not reachable") { super(m); this.name = "ImportTargetUnavailable"; } }
/** AG18-CLOSEDa (AG-18-10): what one group of program names is imported as: a program of the firm's released pack (its
 *  combination key, and the release version the map was made against) or one of the firm's own services; null: nothing
 *  (its rows are not imported as cases). */
export const ProgramTo = z.union([
  z.strictObject({ kind: z.literal("PROGRAM"), key: z.string().min(1).max(200), version: z.number().int().positive().optional() }),
  z.strictObject({ kind: z.literal("SERVICE"), id: z.string().uuid() }),
]).nullable();
export type ProgramTo = z.output<typeof ProgramTo>;
/** One group: the file's names (trimmed, as written) that mean one thing, what they are imported as, and whether a person
 *  confirmed it (nothing is imported on a suggestion: an unconfirmed group maps to nothing). */
/** A program name is one CSV cell, so it is as long as a cell may be (api/src/platform/import/csv.ts MAX_CELL; review I1 on
 *  #6425: a 200 cap here made a file with a longer name impossible to preview). This folder imports only zod, so the number
 *  is repeated; tests/check_ag18_closeda_program_map.ts holds the two equal. */
export const MAX_PROGRAM_NAME = 2000;
export const ProgramGroup = z.strictObject({ names: z.array(z.string().min(1).max(MAX_PROGRAM_NAME)).min(1).max(5000), to: ProgramTo, confirmed: z.boolean() });
export type ProgramGroup = z.output<typeof ProgramGroup>;
export const ProgramMap = z.strictObject({ groups: z.array(ProgramGroup).max(5000) });
export type ProgramMap = z.output<typeof ProgramMap>;
/** The engine's mapping, as stored on the batch: each file column (by its header) to one field or to nothing; for a
 *  target with a PROGRAM field, the program map (AG18-CLOSEDa; optional, so every mapping saved before it still reads). */
export const Mapping = z.strictObject({
  columns: z.record(z.string().max(200), z.string().regex(NAME).nullable()),
  declared: z.boolean().default(false),
  programs: ProgramMap.optional(),
});
export type Mapping = z.output<typeof Mapping>;
/** A mapping's own faults, against the target and the file's header: names only (shown as words by the engine). */
export function mappingFaults(t: Pick<ImportTarget, "fields">, header: readonly string[], m: Mapping): { column?: string; field?: string; rule: string }[] {
  const out: { column?: string; field?: string; rule: string }[] = [];
  const known = new Set(t.fields.map((f) => f.key)), seen = new Map<string, string>();
  for (const col of Object.keys(m.columns)) if (!header.includes(col)) out.push({ column: col, rule: "unknown_column" });
  for (const [col, field] of Object.entries(m.columns)) {
    if (field === null) continue;
    if (!known.has(field)) { out.push({ column: col, field, rule: "unknown_field" }); continue; }
    if (seen.has(field)) out.push({ column: col, field, rule: "field_mapped_twice" });
    seen.set(field, col);
  }
  for (const f of t.fields) if (f.required && !seen.has(f.key)) out.push({ field: f.key, rule: "required_field_not_mapped" });
  if (!seen.size) out.push({ rule: "nothing_mapped" });
  return out;
}
/** The first mapping offered for a file: a column whose header (lower case, trimmed) is a field's key, label or alias. */
export function suggestMapping(t: Pick<ImportTarget, "fields">, header: readonly string[]): Mapping {
  const columns: Record<string, string | null> = {}, used = new Set<string>();
  for (const col of header) {
    const h = col.trim().toLowerCase();
    const f = t.fields.find((x) => !used.has(x.key) && (x.key.toLowerCase() === h || x.label.toLowerCase() === h || x.aliases.includes(h)));
    columns[col] = f ? f.key : null;
    if (f) used.add(f.key);
  }
  return { columns, declared: false };
}
/** AG18-CLOSEDa: the programs and services a firm's program names may be mapped to. A program is a combination of the
 *  newest startable release, named by its combination key; a service is one of the firm's active services (with the key of
 *  the program it is linked to, if any). The API's adapter reads the configuration's releases and the front office's
 *  services, so the engine needs neither. */
export type ImportProgramOption = { key: string; label: string; version: number };
export type ImportServiceOption = { id: string; label: string; programKey: string | null };
export interface ImportPrograms {
  listFor(firmId: string): Promise<{ programs: ImportProgramOption[]; services: ImportServiceOption[] }>;
  /** Once per run (review r3 I3, #6425): the startable programs are read here, once. The check it returns runs in each
   *  row's own write transaction and says whether "PROGRAM:<key>" / "SERVICE:<id>" is still offered, holding the
   *  program's not-retired combination row or the firm's active service row FOR SHARE until the write commits: a retire or
   *  a switch-off waits for the row or comes before it. A program no longer startable for another reason (a newer
   *  release missing a form) is seen at the next run, not mid-run. */
  offeredCheck(firmId: string): Promise<(tx: unknown, pick: string) => Promise<boolean>>;
}
/** The registry the engine reads; areas register their targets at start-up. A second target with one key is refused. */
export class ImportTargets<Tx = unknown> {
  private readonly byKey = new Map<string, ImportTarget<Tx>>();
  register(t: ImportTarget<Tx>): void {
    if (!NAME.test(t.key) || !NAME.test(t.recordKind) || !NAME.test(t.keyField)) throw new Error(`ImportTargets: ${t.key}: key, record kind and key field are names`);
    if (this.byKey.has(t.key)) throw new Error(`ImportTargets: ${t.key} is already registered`);
    const fields = t.fields.map((f) => TargetField.parse(f));
    if (new Set(fields.map((f) => f.key)).size !== fields.length || !fields.some((f) => f.key === t.keyField)) throw new Error(`ImportTargets: ${t.key}: field keys are unique and include the key field`);
    if (fields.filter((f) => f.kind === "PROGRAM").length > 1) throw new Error(`ImportTargets: ${t.key}: at most one PROGRAM field`);
    this.byKey.set(t.key, t);
  }
  get(key: string): ImportTarget<Tx> | undefined { return this.byKey.get(key); }
  list(): ImportTarget<Tx>[] { return [...this.byKey.values()]; }
}
