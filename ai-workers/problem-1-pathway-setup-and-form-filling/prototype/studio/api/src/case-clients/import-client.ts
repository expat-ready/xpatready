// AG18-PEOPLE point (2) (R1.35; AG-18-85; AG18-D13): the case side's adapter of ImportClientPort (ports/import-client.ts).
// A people-import row marked as a client becomes a PERSON case_client linked to the row's front-office person, numbered
// from the firm's one counter (case_client_next_number, the same as an opening and a won prospect: never reused, the code
// CL-00001), its old number kept as "Old system number" (never the client number, AG18-D13), its file owner the staff
// member the row names (or none), marked with the batch so the batch's undo removes only this client, and never one a case
// uses. One case-side audit line each way (a directly made client's pattern, runtime.ts: no client.created event, which
// is the won prospect's). Everything in the engine's row transaction, as the row's firm (firmScope); quiet: nothing sent.
import { Prisma } from "@prisma/client";
import { ImportRowRefused } from "../../../ports/import-target.ts";
import type { FileOwnerOf, ImportClientPort, ImportedClient } from "../../../ports/import-client.ts";
import { Audit } from "../core.ts";
import { clientCode } from "../clients.ts";
import { firmScope } from "../platform/firm-scope.ts";
import { FIRM_KEY, dutiesOf } from "../platform/identity/keys.ts";

type Tx = Prisma.TransactionClient;
const of = (c: { id: string; clientNumber: number; oldSystemNumber: string | null; fileOwner: string | null }): ImportedClient =>
  ({ id: c.id, clientCode: clientCode(c.clientNumber), oldSystemNumber: c.oldSystemNumber, fileOwner: c.fileOwner });
const PICK = { id: true, clientNumber: true, oldSystemNumber: true, fileOwner: true } as const;

export class CaseImportClients implements ImportClientPort<Tx> {
  /** The workspace the firm's clients live in (core.ts Workspace.id). */
  constructor(private readonly workspaceId: () => Promise<string>) {}

  async clientOf(tx: Tx, firmId: string, foPersonId: string): Promise<ImportedClient | null> {
    const c = await tx.caseClient.findFirst({ where: { firmId: firmScope(firmId).firmId, displayKind: "PERSON", foPersonId }, orderBy: { clientNumber: "asc" }, select: PICK });
    return c ? of(c) : null;
  }

  async oldNumberTaken(tx: Tx, firmId: string, oldSystemNumber: string): Promise<boolean> {
    const [r] = await tx.$queryRaw<{ n: number }[]>`select count(*)::int as n from case_client where firm_id = ${firmScope(firmId).firmId}::uuid and old_system_number is not null and upper(old_system_number) = upper(${oldSystemNumber})`;
    return r.n > 0;
  }

  async fileOwnerOf(tx: Tx, firmId: string, email: string): Promise<FileOwnerOf> {
    const firm = firmScope(firmId).firmId;
    // Plain equality: platform_staff.email is lower case by its own check and the cell was lower-cased (as AG18-CASE's owner).
    const s = await tx.platformStaff.findFirst({ where: firmScope(firm, { email }), select: { id: true, status: true, grants: { where: { endedAt: null }, select: { role: true } } } });
    if (!s) return { rule: "owner_not_found" };
    if (s.status !== "ACTIVE") return { rule: "owner_inactive" };
    const roles = s.grants.map((g) => g.role);
    const keys = roles.length ? (await tx.platformRolePermission.findMany({ where: { role: { in: roles } }, select: { permissionKey: true } })).map((k) => k.permissionKey).filter((k) => FIRM_KEY.test(k)) : [];
    return dutiesOf(new Set(keys)).includes("case") ? { staffId: s.id } : { rule: "owner_not_case_staff" };
  }

  async make(tx: Tx, ctx: { firmId: string; actor: string; batchId: string }, a: { foPersonId: string; displayName: string; oldSystemNumber: string | null; fileOwner: string | null }): Promise<ImportedClient> {
    const firmId = firmScope(ctx.firmId).firmId;
    const firm = await tx.platformFirm.findUnique({ where: { id: firmId }, select: { key: true } });
    if (!firm) throw new Error("import client: the firm is not there");
    // One client per person per firm: the person's row is held, so two rows (two batches) for one person wait here.
    await tx.$queryRaw`select 1 from fo_person where firm_id = ${firmId}::uuid and id = ${a.foPersonId}::uuid for update`;
    if (await this.clientOf(tx, firmId, a.foPersonId)) throw new Error("import client: the person is a client already");
    const workspaceId = await this.workspaceId();
    const [{ n }] = await tx.$queryRaw<{ n: number }[]>`select case_client_next_number(${workspaceId}::uuid, ${firm.key}) as n`;
    // Breaker F6: the name is cut by whole characters (code points), never half an emoji.
    // Review r1 I2: the old number is unique in the firm at the database (a unique partial index), so two imports at once
    // cannot both write one; the loser's row is the named row error, never "could not be saved".
    const c = await tx.caseClient.create({ data: { workspaceId, firmKey: firm.key, firmId, clientNumber: Number(n), displayName: [...a.displayName.trim()].slice(0, 200).join("").trim(), displayKind: "PERSON",
      foPersonId: a.foPersonId, fileOwner: a.fileOwner, oldSystemNumber: a.oldSystemNumber, importBatchId: ctx.batchId, createdBy: ctx.actor }, select: PICK }).catch((e: unknown) => {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002" && a.oldSystemNumber) throw new ImportRowRefused({ field: "oldSystemNumber", rule: "old_number_taken" });
      throw e;
    });
    await new Audit(tx as never).log(workspaceId, ctx.actor, "added", "case client", c.id, `Client ${clientCode(c.clientNumber)} added by an import${a.oldSystemNumber ? ", its old system number kept" : ""}${a.fileOwner ? "" : ", no file owner"}`, { batchId: ctx.batchId, foPersonId: a.foPersonId, fileOwner: a.fileOwner });
    return of(c);
  }

  async ofBatch(tx: Tx, firmId: string, foPersonId: string, batchId: string): Promise<{ id: string; inUse: boolean } | null> {
    const firm = firmScope(firmId).firmId;
    const c = await tx.caseClient.findFirst({ where: { firmId: firm, foPersonId, importBatchId: batchId }, select: { id: true } });
    if (!c) return null;
    // Held for the rest of the undo row's transaction: a case opening, a note or a work location on it waits, or came
    // first and is counted. In use (review r1 I1): a case, a client note (its delete trigger would take the notes with
    // the client) or an employer work location (its key RESTRICTs the delete) — every row that names the client.
    await tx.$queryRaw`select 1 from case_client where firm_id = ${firm}::uuid and id = ${c.id}::uuid for update`;
    const [r] = await tx.$queryRaw<{ used: boolean }[]>`select exists (select 1 from runtime_case where firm_id = ${firm}::uuid and client_id = ${c.id}::uuid)
      or exists (select 1 from case_note where case_client_id = ${c.id}::uuid)
      or exists (select 1 from corp_employer_location where firm_id = ${firm}::uuid and client_id = ${c.id}::uuid) as used`;
    return { id: c.id, inUse: r.used };
  }

  async removeOfBatch(tx: Tx, ctx: { firmId: string; actor: string; batchId: string }, foPersonId: string): Promise<void> {
    const mine = await this.ofBatch(tx, ctx.firmId, foPersonId, ctx.batchId);
    if (!mine) return;
    // Never a client a case uses (the target's undo test keeps those): refuse rather than leave it without its person.
    if (mine.inUse) throw new Error("import client: a case, a note or a work location names the client this batch added");
    const firm = firmScope(ctx.firmId).firmId;
    const c = await tx.caseClient.findFirstOrThrow({ where: { firmId: firm, id: mine.id }, select: { workspaceId: true, clientNumber: true } });
    const n = await tx.caseClient.deleteMany({ where: { firmId: firm, id: mine.id, importBatchId: ctx.batchId } });
    if (n.count !== 1) throw new Error("import client: the client is not there to remove");
    await new Audit(tx as never).log(c.workspaceId, ctx.actor, "removed", "case client", mine.id, `Client ${clientCode(c.clientNumber)} removed: the import that added it was undone`, { batchId: ctx.batchId, foPersonId });
  }
}
