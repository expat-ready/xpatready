// AG18-CLOSEDa (R1.35; concept addendum screens/PF-10s/concept-addendum-ag18-closeda.md, Question 2): SCAFFOLDING, check
// only. No real import target has a PROGRAM field until AG18-CASE (the case target), so the Programs step's checks need one
// that does: "Sample matters (check)". Registered only when IMPORT_CHECK_TARGET=1 (features/import-check-target.ts), and
// refused at start-up when the configuration's environment is production. AG18-CASE removes this file, its feature file
// and the switch, and re-runs tests/check_ag18_closeda_browser.ts on the real case target (P-33).
// What it does: one row is a client and a matter. The client is the person target's (fo_person: the same checks, merge,
// undo and audit lines, PersonImportTarget). The matter is NOT written anywhere: a row whose program is mapped gets one
// audit line naming the program or service its matter would open on; a row whose program maps to nothing is noted by the
// engine "No program or service: not imported as a case" and its client is still imported (BUILD-13).
import type { Prisma } from "@prisma/client";
import type { AuditPort } from "../../../../ports/audit.ts";
import type { ConsentPort } from "../../../../ports/consent.ts";
import type { CheckOptions, Existing, ImportContext, ImportTarget, RowCheck, TargetField } from "../../../../ports/import-target.ts";
import { firmScope } from "../../platform/firm-scope.ts";
import { PERSON_FIELDS, PersonImportTarget } from "./person.ts";

type Tx = Prisma.TransactionClient;
/** The values key the mapped program travels under, from check() to create(); never a person's column. */
const PROGRAM = "program";
const without = (v: Record<string, string>) => Object.fromEntries(Object.entries(v).filter(([k]) => k !== PROGRAM));

export const SAMPLE_MATTER_FIELDS: TargetField[] = [
  ...PERSON_FIELDS.filter((f) => f.kind !== "CONSENT"),
  { key: PROGRAM, label: "Program or service", required: false, kind: "PROGRAM", aliases: ["program", "programme", "service", "matter type", "case type"], help: "The file's own name for the program; you say what each name means in the next step." },
];

export class SampleMatterCheckTarget implements ImportTarget<Tx> {
  readonly key = "sample_matter_check";
  readonly label = "Sample matters (check)";
  readonly recordKind = "fo_person";
  readonly personalData = true;
  readonly version = 1;
  readonly keyField = "email";
  readonly fields = SAMPLE_MATTER_FIELDS;
  private readonly person: PersonImportTarget;
  constructor(private readonly audit: AuditPort<Tx>, consent: ConsentPort<Tx>) { this.person = new PersonImportTarget(audit, consent); }

  check(cells: Record<string, string>, opts?: CheckOptions): RowCheck {
    const c = this.person.check(cells);
    if ("reasons" in c || !opts?.program) return c;
    return { values: { ...c.values, [PROGRAM]: opts.program }, naturalKey: c.naturalKey };
  }
  find(tx: Tx, firmId: string, naturalKey: string) { return this.person.find(tx, firmId, naturalKey); }
  fills(e: Existing, v: Record<string, string>) { return this.person.fills(e, without(v)); }
  async create(tx: Tx, ctx: ImportContext, v: Record<string, string>) {
    const r = await this.person.create(tx, ctx, without(v));
    await this.matter(tx, ctx, r.id, v[PROGRAM]);
    return r;
  }
  async merge(tx: Tx, ctx: ImportContext, e: Existing, v: Record<string, string>, fields: string[]) {
    const r = await this.person.merge(tx, ctx, e, without(v), fields.filter((f) => f !== PROGRAM));
    await this.matter(tx, ctx, e.id, v[PROGRAM]);
    return r;
  }
  workedOnSince(tx: Tx, firmId: string, id: string, w: Parameters<PersonImportTarget["workedOnSince"]>[3]) { return this.person.workedOnSince(tx, firmId, id, { ...w, values: without(w.values) }); }
  remove(tx: Tx, ctx: ImportContext, id: string) { return this.person.remove(tx, ctx, id); }
  restore(tx: Tx, ctx: ImportContext, id: string, before: Record<string, string | null>, values: Record<string, string>) { return this.person.restore(tx, ctx, id, before, without(values)); }

  /** The matter, check only: one audit line naming what it would open on (nothing else is written). */
  private async matter(tx: Tx, ctx: ImportContext, personId: string, program: string | undefined) {
    if (!program) return;
    await this.audit.record(tx, { firmId: firmScope(ctx.firmId).firmId, actor: ctx.actor, action: "platform.import.check_matter", entity: "fo_person", entityKey: personId, summary: "Check only: an imported matter would open on the program or service mapped.", detail: { batchId: ctx.batchId, program }, before: null, after: { program } });
  }
}
