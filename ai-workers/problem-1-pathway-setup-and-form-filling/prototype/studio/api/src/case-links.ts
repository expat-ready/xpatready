// RQ-07 part 1 (BACKLOG row RQ-07, R1.3; design/rq-rows-shape-2026-11-24.md §3 "RQ-07"): a link between two cases of one
// firm, made and ended by hand and listed from both ends. No screen (part 2: the badge and "New case from this case").
// Rules: AG-7-53 r1 (two cases of one firm; kinds worker permit, re-application of, stream changed; RELATED added for
// P-492 (2), Lead 6 on #6546), r2 (shown on both cases), r3 (never across firms: another firm's case is 404 and nothing is
// written; the database's composite keys refuse it too), r4 (never deleted: ACTIVE → ENDED once, with when and by whom),
// r5 (by hand with agent/case:edit, the routes' keys in features/case-links.ts), r6 (the reader's case visibility applies:
// a case they may not open is listed by its number only, never its id). §9: one audit line when a link is made and one
// when it ends; no domain event, no notification. Who ends a link is open in the requirements (AG-07 D9 Q133): ended with
// the same key as making one, agent/case:edit, until it is answered.
// Visibility is the case side's one rule, caseScope (case-access.ts, AG-7-88): the case in the path must be in the reader's
// scope, else 404 in the same words as another firm's (BR-20). Linking also needs the other case in scope: a person links
// only cases they can open (never one found by guessing an id). Every change is one transaction: both cases locked in id
// order (two links at once never deadlock), the row, then the audit line.
import { HttpException, Inject, Injectable } from "@nestjs/common";
import type { Prisma } from "@prisma/client";
import { Audit, Db } from "./core.ts";
import { caseScope, caseScopeWhere, type CaseScope } from "./case-access.ts";
import { forbidden, problem, type StaffContext } from "./platform/identity/keys.ts";
import { CaseLinkBody, CASE_LINK_KINDS, type CaseLinksView } from "../../contracts/runtime.ts";

type Tx = Prisma.TransactionClient;
type Kind = (typeof CASE_LINK_KINDS)[number];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** The kinds in the requirement's own words (AG-7-53 rule 1), for audit lines. */
export const KIND_WORDS: Record<Kind, string> = { WORKER_PERMIT: "worker permit", REAPPLICATION_OF: "re-application of", STREAM_CHANGED: "stream changed", RELATED: "related" };

const notFound = (what = "case"): never => problem(404, "Not found", `No such ${what} in your firm.`, { code: "NOT_FOUND" });
const conflict = (detail: string, code: string): never => problem(409, "Not possible now", detail, { code });
/** AG-7-53 rule 5: making a link needs agent/case:edit (the routes' declared key, features/case-links.ts). */
const LINK_KEY = "agent/case:edit";
const noKey = (): never => forbidden("Opening a case linked to another needs the right to edit cases (agent/case:edit). Nothing was opened.");

function parsed(b: unknown) {
  const r = CaseLinkBody.safeParse(b && typeof b === "object" && !Array.isArray(b) ? b : {});
  if (r.success) return r.data;
  const i = r.error.issues[0], field = String(i.path[0] ?? "body");
  return problem(400, "Check the details", i.message, { code: "INVALID", fields: { [field]: i.message } });
}

type LinkRow = { id: string; fromCaseId: string; toCaseId: string; kind: string; status: string; createdBy: string; createdAt: Date; endedAt: Date | null; endedBy: string | null };

@Injectable()
export class CaseLinks {
  constructor(@Inject(Db) private readonly db: Db) {}

  private async run<T>(fn: (tx: Tx) => Promise<T>): Promise<T> {
    try { return await this.db.$transaction((tx) => fn(tx)); }
    catch (e) {
      if (e instanceof HttpException) throw e;
      const m = String((e as Error)?.message ?? e);
      if (/case_link_one_active/.test(m)) conflict("These two cases already have an active link of this kind. Nothing was added.", "LINK_EXISTS");
      if (/P2034|could not serialize|deadlock/i.test(m)) conflict("This case changed at the same time. Open it again.", "CHANGED");
      throw e;
    }
  }

  /** The case if it is the firm's and in the reader's scope; null otherwise (the caller answers 404, never 403). */
  private async visible(db: Tx | Db, scope: CaseScope, id: string) {
    if (typeof id !== "string" || !UUID.test(id)) return null;
    return db.case.findFirst({ where: { AND: [caseScopeWhere(scope), { id }] }, select: { id: true, workspaceId: true, caseNumber: true } });
  }

  private async audit(tx: Tx, ctx: StaffContext, c: { id: string; workspaceId: string; caseNumber: string }, action: string, summary: string, detail: Record<string, unknown>) {
    await new Audit(tx as never).log(c.workspaceId, `staff:${ctx.staffId}`, action, "case", c.id, `${c.caseNumber}: ${summary}`.slice(0, 600), { ...detail, firmId: ctx.firmId } as Prisma.InputJsonValue);
  }

  /** POST cases/:id/links: link this case (from) to another case of the firm (to), of one kind. */
  async link(ctx: StaffContext, caseId: string, body: unknown): Promise<CaseLinksView["links"][number]> {
    const { toCaseId, kind } = parsed(body);
    const scope = await caseScope(this.db, ctx);
    return this.run(async (tx) => {
      const from = await this.visible(tx, scope, caseId);
      if (!from) return notFound();
      if (toCaseId.toLowerCase() === from.id.toLowerCase()) problem(400, "Check the details", "A case is not linked to itself: choose the other case.", { code: "SELF_LINK", fields: { toCaseId: "A case is not linked to itself." } });
      const to = await this.visible(tx, scope, toCaseId);
      if (!to) return notFound("case to link to");
      // Both cases held for the transaction (review r1 N2: FOR NO KEY UPDATE, as submission.ts, so other writes on the
      // cases go on), so neither case's row changes firm or goes away under the insert; taken in id order.
      await tx.$queryRaw`select id from runtime_case where id = any(${[from.id, to.id].sort()}::uuid[]) and firm_id = ${ctx.firmId}::uuid order by id for no key update`;
      const row = await tx.caseLink.create({ data: { firmId: ctx.firmId, fromCaseId: from.id, toCaseId: to.id, kind, createdBy: `staff:${ctx.staffId}` } });
      await this.audit(tx, ctx, from, "case.link.created", `Linked to ${to.caseNumber} (${KIND_WORDS[kind]})`, { linkId: row.id, toCaseId: to.id, toCaseNumber: to.caseNumber, kind });
      return this.lineOf(row, from.id, { id: to.id, caseNumber: to.caseNumber, canOpen: true });
    });
  }

  /** RQ-07 part 2: whether this person may open a new case linked from `caseId` ("New case from this case"), checked
   *  before anything is written: agent/case:edit (rule 5; 403), and the earlier case is the firm's and in their scope
   *  (rule 6; 404 in part 1's words otherwise). `linkOpening` checks both again inside the opening's transaction. */
  async mayLinkFrom(ctx: StaffContext, caseId: string): Promise<void> {
    if (!ctx.keys.includes(LINK_KEY)) noKey();
    if (!(await this.visible(this.db, await caseScope(this.db, ctx), caseId))) notFound("case to link to");
  }

  /** RQ-07 part 2 (AG-7-1 r9(b), P-492 (2)): links a case being opened (`opened`, the link's `from`) to the earlier case
   *  (`toCaseId`), in the caller's transaction, so a refused link leaves no case (the opening rolls back with it). Part 1's
   *  checks: agent/case:edit, the earlier case of the firm and in the reader's scope; the opened case is read by id and
   *  firm only (it is the caller's own, written in this transaction). One `case.link.created` line on the opened case. */
  async linkOpening(tx: Tx, ctx: StaffContext, opened: { id: string; caseNumber: string }, toCaseId: string, kind: Kind): Promise<void> {
    if (!ctx.keys.includes(LINK_KEY)) noKey();
    const from = await tx.case.findFirst({ where: { id: opened.id, firmId: ctx.firmId }, select: { id: true, workspaceId: true, caseNumber: true } });
    if (!from) return notFound();
    const to = await this.visible(tx, await caseScope(tx, ctx), toCaseId);
    if (!to) return notFound("case to link to");
    await tx.$queryRaw`select id from runtime_case where id = ${to.id}::uuid and firm_id = ${ctx.firmId}::uuid for no key update`;
    const row = await tx.caseLink.create({ data: { firmId: ctx.firmId, fromCaseId: from.id, toCaseId: to.id, kind, createdBy: `staff:${ctx.staffId}` } });
    await this.audit(tx, ctx, from, "case.link.created", `Opened as ${KIND_WORDS[kind]} ${to.caseNumber}`, { linkId: row.id, toCaseId: to.id, toCaseNumber: to.caseNumber, kind, opening: true });
  }

  /** Review r1 I-1: the link a case was opened with (linkOpening's own audit line names it), or null; a retry of the
   *  opening's create-request key must ask for the same one. */
  async openingLinkOf(ctx: StaffContext, caseId: string): Promise<{ caseId: string; kind: string } | null> {
    const [row] = await this.db.$queryRaw<{ to_case_id: string; kind: string }[]>`select l.to_case_id::text, l.kind::text from audit_event a
      join case_link l on l.id = (a.detail->>'linkId')::uuid and l.firm_id = ${ctx.firmId}::uuid
      where a.action = 'case.link.created' and a.entity = 'case' and a.entity_key = ${caseId} and a.detail->>'opening' = 'true' limit 1`;
    return row ? { caseId: row.to_case_id, kind: row.kind } : null;
  }

  /** POST cases/:id/links/:link/end: ends a link of this case, once; it stays on record (AG-7-53 rule 4). */
  async end(ctx: StaffContext, caseId: string, linkId: string): Promise<CaseLinksView["links"][number]> {
    const scope = await caseScope(this.db, ctx);
    return this.run(async (tx) => {
      const c = await this.visible(tx, scope, caseId);
      if (!c) return notFound();
      if (typeof linkId !== "string" || !UUID.test(linkId)) return notFound("link on this case");
      const [held] = await tx.$queryRaw<{ id: string }[]>`select id::text from case_link where id = ${linkId}::uuid and firm_id = ${ctx.firmId}::uuid and (from_case_id = ${c.id}::uuid or to_case_id = ${c.id}::uuid) for update`;
      if (!held) return notFound("link on this case");
      const was = await tx.caseLink.findUniqueOrThrow({ where: { id: held.id } });
      if (was.status !== "ACTIVE") conflict("This link has already ended; it stays on record.", "LINK_ENDED");
      const row = await tx.caseLink.update({ where: { id: was.id }, data: { status: "ENDED", endedAt: new Date(), endedBy: `staff:${ctx.staffId}` } });
      const otherId = row.fromCaseId === c.id ? row.toCaseId : row.fromCaseId;
      const other = await tx.case.findFirst({ where: { id: otherId, firmId: ctx.firmId }, select: { caseNumber: true } });
      const sees = !!(await this.visible(tx, scope, otherId));
      await this.audit(tx, ctx, c, "case.link.ended", `Link to ${other?.caseNumber ?? "another case"} (${KIND_WORDS[row.kind as Kind]}) ended`, { linkId: row.id, otherCaseNumber: other?.caseNumber ?? null, kind: row.kind });   // review r1 N3: the number, never an id the person may not open
      return this.lineOf(row, c.id, { id: sees ? otherId : null, caseNumber: other?.caseNumber ?? "", canOpen: sees });
    });
  }

  /** GET cases/:id/links: every link of this case, made from it or to it, ACTIVE and ENDED, oldest first. */
  async list(ctx: StaffContext, caseId: string): Promise<CaseLinksView> {
    const scope = await caseScope(this.db, ctx);
    const c = await this.visible(this.db, scope, caseId);
    if (!c) return notFound();
    const rows = await this.db.caseLink.findMany({ where: { firmId: ctx.firmId, OR: [{ fromCaseId: c.id }, { toCaseId: c.id }] }, orderBy: [{ createdAt: "asc" }, { id: "asc" }] });
    const others = [...new Set(rows.map((r) => (r.fromCaseId === c.id ? r.toCaseId : r.fromCaseId)))];
    const numbers = new Map((others.length ? await this.db.case.findMany({ where: { firmId: ctx.firmId, id: { in: others } }, select: { id: true, caseNumber: true } }) : []).map((x) => [x.id, x.caseNumber]));
    const open = new Set((others.length ? await this.db.case.findMany({ where: { AND: [caseScopeWhere(scope), { id: { in: others } }] }, select: { id: true } }) : []).map((x) => x.id));
    return {
      caseId: c.id,
      links: rows.map((r) => { const o = r.fromCaseId === c.id ? r.toCaseId : r.fromCaseId; return this.lineOf(r, c.id, { id: open.has(o) ? o : null, caseNumber: numbers.get(o) ?? "", canOpen: open.has(o) }); }),
    };
  }

  private lineOf(r: LinkRow, here: string, other: { id: string | null; caseNumber: string; canOpen: boolean }): CaseLinksView["links"][number] {
    return { id: r.id, kind: r.kind as Kind, status: r.status as "ACTIVE" | "ENDED", direction: r.fromCaseId === here ? "from" : "to", other,
      createdBy: r.createdBy, createdAt: r.createdAt.toISOString(), endedAt: r.endedAt?.toISOString() ?? null, endedBy: r.endedBy };
  }
}
