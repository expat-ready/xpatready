// PF-10s (R1.35; concept screens/PF-10s/concept.md, challenge B1, M1, M2, m1-m4 taken in): the shapes the Import pages
// read from PF-10b part 1's routes (/api/platform/imports/*) and PF-10t's People target, parsed at the edge, and the
// pages' pure helpers: the state words, the one-column-per-field mapping, why Import is disabled, the template CSV.
// No imports from the app, so a test reads it in Node. The server decides every rule (BR-1..BR-6); the page shows it.
// AG18-CLOSEDa (concept-addendum-ag18-closeda.md §4, §5): the Programs step's shapes, words and pure helpers (a group's
// choice as a select value and back, "Map all selected to …", "Not this group", the footer's count, the map sent).
import { z } from "zod";

export const KEY = { run: "agent/import:run", view: "agent/import:view-report", undo: "agent/import:undo" } as const;

const Field = z.object({ key: z.string(), label: z.string(), required: z.boolean(), kind: z.string(), aliases: z.array(z.string()).optional(), values: z.array(z.string()).optional(), help: z.string().optional() });
export type Field = z.infer<typeof Field>;
export const Targets = z.object({
  targets: z.array(z.object({ key: z.string(), label: z.string(), personalData: z.boolean(), keyField: z.string(), fields: z.array(Field) })),
  attestation: z.object({ version: z.string(), unconfirmed: z.string(), words: z.string() }),
  declaration: z.string(),
});
export type Targets = z.infer<typeof Targets>;
export const Attestation = z.object({ current: z.object({ id: z.string(), at: z.string() }).nullable(), wording: z.object({ version: z.string(), words: z.string(), unconfirmed: z.string() }), canAttest: z.boolean() });
export type Attestation = z.infer<typeof Attestation>;

const Totals = z.object({ CREATE: z.number(), MERGE: z.number(), SKIP: z.number(), ERROR: z.number() });
const Counts = z.object({ created: z.number(), merged: z.number(), skipped: z.number(), errors: z.number() });
export const State = z.enum(["DRAFT", "DRY_RUN_READY", "RUNNING", "COMPLETED", "PARTIAL", "FAILED", "UNDOING", "UNDONE"]);
export type State = z.infer<typeof State>;
export const Batch = z.object({
  id: z.string(), target: z.string(), targetLabel: z.string(), sourceName: z.string(), state: State, rows: z.number(), header: z.array(z.string()), sample: z.array(z.array(z.string())),
  mapping: z.object({ columns: z.record(z.string(), z.string().nullable()), declared: z.boolean().optional(), programs: z.object({ groups: z.array(z.object({ names: z.array(z.string()), to: z.unknown(), confirmed: z.boolean() })) }).optional() }).nullable(), dryRunHash: z.string().nullable(), phase: z.enum(["DRY_RUN", "RUN"]),
  totals: Totals, attestationNeeded: z.boolean(), counts: Counts, createdAt: z.string(), finishedAt: z.string().nullable(), mappingFrom: z.enum(["saved", "headers"]).optional(),
  // PF-10b part 2: the undo window and what an undo did (removed, put back, kept as worked on since, not undone).
  undoDeadline: z.string().nullable().optional(), canUndo: z.boolean().optional(),
  undo: z.object({ removed: z.number(), restored: z.number(), kept: z.number(), errors: z.number() }).nullable().optional(),
  // AG18-CLOSEDa: the target's program field (null: no Programs step) and the rows not imported as cases.
  programField: z.string().nullable().optional(), noProgram: z.number().optional(),
});
export type Batch = z.infer<typeof Batch>;
export const Outcome = z.enum(["CREATE", "MERGE", "SKIP", "ERROR"]);
export type Outcome = z.infer<typeof Outcome>;
export const Rows = z.object({
  phase: z.enum(["DRY_RUN", "RUN", "UNDO"]), page: z.number(), pageSize: z.number(), total: z.number(),
  rows: z.array(z.object({ row: z.number(), outcome: Outcome, reasons: z.array(z.object({ field: z.string(), rule: z.string(), words: z.string() })), recordKind: z.string().nullable(), recordId: z.string().nullable() })),
});
export type Rows = z.infer<typeof Rows>;
export const List = z.object({ page: z.number(), pageSize: z.number(), total: z.number(), imports: z.array(z.object({ id: z.string(), target: z.string(), targetLabel: z.string(), sourceName: z.string(), state: State, counts: Counts, importerStaffId: z.string(), createdAt: z.string() })) });
export type List = z.infer<typeof List>;

export const COPY = {
  title: "Import", subtitle: "Bring people in from a spreadsheet (CSV). You see a preview before anything is saved.",
  newImport: "New import", template: "Download the template",
  empty: "No imports yet", emptyHelp: "Download the template, fill it in, then choose New import.",
  noAccess: "You do not have access to imports", noAccessAsk: "Ask your firm's Owner or an Admin.",
  limits: "CSV, UTF-8, at most 10 MB and 5,000 rows.",
  mergeNote: "Merge fills only empty fields; nothing already on a person is changed.",
  stale: "The columns changed. Preview again before importing.", nothingNew: "Nothing new to import.",
  staleProgram: "The programs changed. Preview again before importing.",
  ownerFirst: "An Owner must confirm first; then Preview again.", adminWait: "An Owner of your firm must confirm this once before people can be imported.",
  continue: "Continue import", stalled: "No new row for a minute. Continue import goes on from the first row not yet written (each row is written once).",
  noRows: "No rows with this outcome.",
} as const;
export const TIPS: Record<Outcome, string> = {
  CREATE: "A new person is added.",
  MERGE: "This person is already in your firm (same email or phone). Only empty fields are filled.",
  SKIP: "Nothing new for this person, or a repeat of an earlier row.",
  ERROR: "Rows that will not be imported, with the reason.",
};
export const OUTCOME_WORDS: Record<Outcome, { preview: string; run: string; tone: string }> = {
  CREATE: { preview: "To create", run: "Created", tone: "ok" }, MERGE: { preview: "To merge", run: "Merged", tone: "info" },
  SKIP: { preview: "Skip", run: "Skipped", tone: "neutral" }, ERROR: { preview: "Errors", run: "Not imported", tone: "danger" },
};

/** A batch's state in words (concept §4: Draft · Preview ready · Running · Done · Done with errors · Nothing imported). */
export function stateWords(s: State, c?: { created: number; merged: number }): { text: string; tone: string } {
  if (s === "DRAFT") return { text: "Draft", tone: "neutral" };
  if (s === "DRY_RUN_READY") return { text: "Preview ready", tone: "info" };
  if (s === "RUNNING") return { text: "Running", tone: "info" };
  if (s === "COMPLETED") return c && c.created + c.merged === 0 ? { text: "Nothing imported", tone: "neutral" } : { text: "Done", tone: "ok" };
  if (s === "PARTIAL") return { text: "Done with errors", tone: "warn" };
  if (s === "FAILED") return { text: "Nothing imported", tone: "danger" };
  return { text: s === "UNDOING" ? "Undoing" : "Undone", tone: "neutral" };
}
/** Where a list row opens (challenge m3): Draft → Columns; Preview ready → Preview; Running → running; else the result. */
export const stepOf = (s: State): "columns" | "preview" | "running" | "result" => (s === "DRAFT" ? "columns" : s === "DRY_RUN_READY" ? "preview" : s === "RUNNING" ? "running" : "result");

export type Columns = Record<string, string | null>;
/** The fields another column already uses (one column per field, BR concept §4 step 2). */
export const usedElsewhere = (columns: Columns, column: string) => new Set(Object.entries(columns).filter(([c, f]) => c !== column && f).map(([, f]) => f as string));
/** Is a consent field mapped (then the declaration is needed, BR-3)? */
export const consentMapped = (columns: Columns, fields: Field[]) => Object.values(columns).some((k) => fields.find((f) => f.key === k)?.kind === "CONSENT");
/** The columns as the server's mapping: every header named, unmapped as null. */
export const sameColumns = (a: Columns, b: Columns | null | undefined) => !!b && Object.keys({ ...a, ...b }).every((k) => (a[k] ?? null) === (b[k] ?? null));

/** Why Import (Run) is disabled, or null when it may run (BR-1, BR-2, BR-6, challenge M1). */
export function runBlocked(b: Batch, columns: Columns, declared: boolean, programs: UiGroup[] | null = null): string | null {
  if (b.state !== "DRY_RUN_READY" || !b.dryRunHash) return null;
  if (!sameColumns(columns, b.mapping?.columns) || declared !== !!b.mapping?.declared) return COPY.stale;
  if (!samePrograms(programs, b.mapping?.programs)) return COPY.staleProgram;
  if (b.attestationNeeded) return COPY.ownerFirst;
  if (b.totals.CREATE + b.totals.MERGE === 0) return COPY.nothingNew;
  return null;
}
/** The primary button's words: "Import 3 people" (create + merge). */
/** QA-1251: an open-cases import counts cases ("Import 1 case"), the People target people. */
export const importWords = (b: Pick<Batch, "target" | "totals">) => { const n = b.totals.CREATE + b.totals.MERGE, cases = b.target === "case";
  return `Import ${n} ${cases ? (n === 1 ? "case" : "cases") : n === 1 ? "person" : "people"}`; };
/** QA-1251: the merge note is the People target's; a case row never merges, so an open-cases import shows none. */
export const mergeNoteOf = (b: Pick<Batch, "target">) => (b.target === "case" ? null : COPY.mergeNote);
/** "Done: 2 created, 1 merged, 1 skipped, 1 not imported." */
export const doneWords = (c: { created: number; merged: number; skipped: number; errors: number }) => `Done: ${c.created} created, ${c.merged} merged, ${c.skipped} skipped, ${c.errors} not imported.`;
/** PF-10b part 2: "Undone: 1 removed, 1 put back as before, 1 kept (worked on since the import)." */
export const undoneWords = (u: { removed: number; restored: number; kept: number; errors: number }) =>
  `Undone: ${u.removed} removed, ${u.restored} put back as before, ${u.kept} kept (worked on since the import)${u.errors ? `, ${u.errors} not undone` : ""}.`;
/** "You can undo this import until 14 December 2026." in the reader's zone. */
export const undoUntilWords = (iso: string) => `You can undo this import until ${new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric" }).format(new Date(iso))}. Undo removes the people it added and empties again the fields it filled; anyone worked on since is kept.`;
/** The People template (AG-18-5): the target's field labels as the header, no rows (a Sample row would be imported as a
 *  real person, break m8). */
export function templateCsv(fields: Field[]): string {
  const q = (v: string) => (/[",\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);
  return `${fields.map((f) => q(f.label)).join(",")}\r\n`;
}

// ------------------------------------------------------------------------------------- AG18-CLOSEDa: the Programs step
const To = z.union([z.object({ kind: z.literal("PROGRAM"), key: z.string(), version: z.number().optional() }), z.object({ kind: z.literal("SERVICE"), id: z.string() })]).nullable();
export type To = z.infer<typeof To>;
export const ProgramsView = z.object({
  field: z.string().nullable(), column: z.string().nullable(), fromSaved: z.boolean(),
  groups: z.array(z.object({
    id: z.string(), names: z.array(z.object({ name: z.string(), rows: z.number() })), rows: z.number(), joinedByInitials: z.boolean(),
    suggestion: z.object({ kind: z.enum(["EXACT", "NEAR"]), to: To, label: z.string() }).nullable(),
    choice: z.object({ to: To, confirmed: z.boolean() }), fromSaved: z.boolean(), gone: z.boolean(),
  })),
  programs: z.array(z.object({ key: z.string(), label: z.string(), version: z.number() })),
  services: z.array(z.object({ id: z.string(), label: z.string(), programKey: z.string().nullable() })),
});
export type ProgramsView = z.infer<typeof ProgramsView>;
/** One group as the step holds it: the select's value ("" nothing chosen, "none" not a case, "P:<key>", "S:<id>"). */
export type UiGroup = { id: string; names: { name: string; rows: number }[]; suggestion: ProgramsView["groups"][number]["suggestion"]; value: string; confirmed: boolean; fromSaved: boolean; gone: boolean; isNew: boolean };
export const PROGRAM_COPY = {
  heading: "Programs", intro: "Your file names programs in its own words. Say once what each name means; nothing is imported on a guess.",
  exact: "This name matches a program of your pack.", near: "This looks like a program of your pack. Check it before confirming.",
  notCase: "Rows with this name are not imported as cases. Their clients still are.", gone: "No longer in your pack: choose again.", isNew: "New in this file.",
  choose: "Choose…", notCaseOption: "Not a case (skip these rows)", addService: "Add a service", mapAll: "Map all selected to", apply: "Apply", split: "Not this group",
  allConfirmed: "Every program is confirmed.", noColumn: "No column is mapped to the program: every row will be imported without a case.",
} as const;
export const savedProgramsWords = (source: string) => `Programs from your last import from ${source}.`;
export const valueOf = (to: To | undefined): string => (!to ? "" : to.kind === "PROGRAM" ? `P:${to.key}` : `S:${to.id}`);
export const toOf = (v: string): To => (v.startsWith("P:") ? { kind: "PROGRAM", key: v.slice(2) } : v.startsWith("S:") ? { kind: "SERVICE", id: v.slice(2) } : null);
/** The step's groups from the server's answer: the saved choice (confirmed as saved), else the suggestion (never confirmed). */
export const uiGroups = (v: ProgramsView): UiGroup[] => v.groups.map((g) => ({ id: g.id, names: g.names, suggestion: g.suggestion, value: g.choice.confirmed && !g.choice.to ? "none" : valueOf(g.choice.to), confirmed: g.choice.confirmed, fromSaved: g.fromSaved, gone: g.gone, isNew: v.fromSaved && !g.fromSaved }));   // Copilot on #6425: the saved map applies even when none of its names are in this file
/** "Map all selected to …": an explicit act by the person, so the groups chosen are confirmed. */
export const mapSelected = (gs: UiGroup[], ids: ReadonlySet<string>, value: string): UiGroup[] => gs.map((g) => (ids.has(g.id) && value ? { ...g, value, confirmed: true } : g));
/** "Not this group": one name taken out of its group into a group of its own, nothing chosen. */
export function splitName(gs: UiGroup[], id: string, name: string): UiGroup[] {
  const at = gs.findIndex((g) => g.id === id);
  if (at < 0 || gs[at].names.length < 2) return gs;
  const g = gs[at], n = g.names.find((x) => x.name === name);
  if (!n) return gs;
  const left = { ...g, names: g.names.filter((x) => x.name !== name) }, own: UiGroup = { id: `${g.id}-${gs.length + 1}`, names: [n], suggestion: null, value: "", confirmed: false, fromSaved: false, gone: false, isNew: false };
  return [...gs.slice(0, at), left, own, ...gs.slice(at + 1)];
}
/** The map the dry run receives: a group counts as confirmed only with something chosen. */
export const programsPayload = (gs: UiGroup[]) => ({ groups: gs.map((g) => ({ names: g.names.map((n) => n.name), to: g.value === "none" ? null : toOf(g.value), confirmed: g.confirmed && g.value !== "" })) });
/** The footer: "2 programs not confirmed: their 7 rows will not be imported as cases." */
export function unconfirmedWords(gs: UiGroup[]): string {
  const open = gs.filter((g) => !(g.confirmed && g.value !== "")), rows = open.reduce((n, g) => n + g.names.reduce((m, x) => m + x.rows, 0), 0);
  return open.length ? `${open.length} program${open.length === 1 ? "" : "s"} not confirmed: ${open.length === 1 ? "its" : "their"} ${rows} row${rows === 1 ? "" : "s"} will not be imported as cases.` : PROGRAM_COPY.allConfirmed;
}
/** Does the step's map differ from the one the preview was made with (BR-2's stale reason)? Order does not count. */
export function samePrograms(gs: UiGroup[] | null, stored: { groups: { names: string[]; to: unknown; confirmed: boolean }[] } | undefined): boolean {
  if (!gs) return true;
  const key = (g: { names: string[]; to: unknown; confirmed: boolean }) => JSON.stringify([[...g.names].sort(), g.confirmed ? valueOf(g.to as To) || "none" : ""]);
  const mine = programsPayload(gs).groups.filter((g) => g.names.length).map(key).sort(), theirs = (stored?.groups ?? []).map(key).sort();
  return mine.length === theirs.length && mine.every((k, i) => k === theirs[i]);
}
