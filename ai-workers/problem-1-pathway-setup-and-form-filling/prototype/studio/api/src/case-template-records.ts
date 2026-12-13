// SA5-CASE-FIELDS (CR-620; SA-5-12, -20, -67; AG-12-89): the cases a person may preview a case message template with, and
// the fill-in values of one, for the platform's templates (CASE_TEMPLATE_RECORDS, wired in features/platform-templates.ts
// so platform code never imports case code). Who may see a case is the one rule, case-access.ts caseScope: a case
// outside it is "not found" here too. Values are raw (templates.ts formatValue writes each by its field's kind): the
// outstanding documents are every checklist line still asked of the client (requested, or sent back: the client's own
// Still needed rule, engine/runtime/still-needed.ts OPEN_LINE_STATES), each item once, in the checklist's order.
import { Inject, Injectable } from "@nestjs/common";
import type { PrismaClient } from "@prisma/client";
import { OPEN_LINE_STATES } from "../../engine/runtime/still-needed.ts";
import { CaseChecklists } from "./case-checklist.ts";
import { Db } from "./core.ts";
import { Runtime } from "./runtime.ts";
import { caseScope, caseScopeWhere } from "./case-access.ts";
import { firmScope } from "./platform/firm-scope.ts";
import { problem, type StaffContext } from "./platform/identity/keys.ts";
import type { RawValue, TemplateRecords } from "./platform/messages/templates/templates.ts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const notFound = (): never => problem(404, "Not found", "No such case in your firm.", { code: "NOT_FOUND" });
/** A case's open checklist lines, as the case side reads them (CaseChecklists.peopleLines over the reached case). */
export type OutstandingLines = (caseId: string) => Promise<{ person: string; label: string }[]>;

export class CaseTemplateRecords implements TemplateRecords {
  constructor(private readonly db: PrismaClient, private readonly outstanding: OutstandingLines) {}

  /** Up to 20 cases in the person's scope, matched by case number or client name (newest first). */
  async find(ctx: StaffContext, q: string) {
    const scope = caseScopeWhere(await caseScope(this.db, ctx));
    const words = q.trim().split(/\s+/).filter(Boolean).slice(0, 4);
    // `%` and `_` are the words' own letters, never wildcards (break B5).
    const match = words.map((w) => w.replace(/[\\%_]/g, "\\$&")).map((w) => ({ OR: [{ caseNumber: { contains: w, mode: "insensitive" as const } }, { client: { displayName: { contains: w, mode: "insensitive" as const } } }] }));
    const rows = await this.db.case.findMany({
      where: { AND: [scope, firmScope(ctx.firmId), ...match] }, orderBy: [{ createdAt: "desc" }, { id: "asc" }], take: 20,
      select: { id: true, caseNumber: true, client: { select: { displayName: true } } },
    });
    return rows.map((c) => ({ id: c.id, label: `${c.client.displayName} (${c.caseNumber})`, number: c.caseNumber }));
  }

  /** The raw values of one case in the person's scope; else 404. A value the case lacks is null. */
  async values(ctx: StaffContext, id: string): Promise<{ label: string; language: string | null; values: Record<string, RawValue> }> {
    if (typeof id !== "string" || !UUID.test(id)) return notFound();
    const scope = caseScopeWhere(await caseScope(this.db, ctx));
    const c = await this.db.case.findFirst({ where: { AND: [scope, firmScope(ctx.firmId, { id })] }, select: { id: true, caseNumber: true, client: { select: { displayName: true, displayKind: true, foPersonId: true } } } });
    if (!c) return notFound();
    const person = c.client.foPersonId ? await this.db.foPerson.findFirst({ where: firmScope(ctx.firmId, { id: c.client.foPersonId }), select: { givenNames: true, familyName: true } }) : null;
    // A case whose checklist cannot be read now (its release, its workspace) shows the documents missing, never a failed
    // preview: the rest of its values still fill, and a message with a missing value is not sent (break B4).
    const lines = await this.outstanding(c.id).catch(() => null);
    // A family's lines name whose each is (two people may each owe a passport); one person's need no name.
    const many = new Set((lines ?? []).map((l) => l.person)).size > 1;
    const full = [person?.givenNames, person?.familyName].map((x) => x?.trim()).filter(Boolean).join(" ") || c.client.displayName.trim() || null;
    return {
      label: `${c.client.displayName} (${c.caseNumber})`, language: null,
      values: {
        case_number: c.caseNumber, client_full_name: full, client_first_name: person?.givenNames?.trim() || null,
        outstanding_documents: lines ? [...new Set(lines.map((l) => (many && l.person ? `${l.label} (${l.person})` : l.label)))] : null,   // each item once (break B6)
      },
    };
  }
}

/** The lines still asked of the client, every person's, in the checklist's order (the Still needed rule's states). */
export const openLines = (people: readonly { label: string; lines: readonly { label: string; state: string }[] }[]) =>
  people.flatMap((p) => p.lines.filter((l) => OPEN_LINE_STATES.includes(l.state)).map((l) => ({ person: p.label, label: l.label })));

/** The Nest provider: the case's lines from CaseChecklists over the reached case (its pinned release), open ones only. */
@Injectable()
export class CaseTemplateRecordsProvider extends CaseTemplateRecords {
  constructor(@Inject(Db) db: Db, @Inject(Runtime) runtime: Runtime, @Inject(CaseChecklists) checklists: CaseChecklists) {
    super(db as unknown as PrismaClient, async (caseId) => openLines(await checklists.peopleLines(await runtime.reachByLink(caseId))));
  }
}
