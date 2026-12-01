// R1.60 part b: the deposit requests owed when the Owner answers trust Yes (rules.md R13). Its own file beside the signing
// listener (on-signed.ts), which names no invoice table (check_r160_deposit_prepare case 15): this one reads, and never
// writes, whether a deposit row is already on an invoice line.
import type { Prisma } from "@prisma/client";
import { RetainerSigned, type SignedRetainersPort } from "../../../../ports/retainer-signed.ts";
import { prepareDepositOnSigning, type DepositDeps } from "./on-signed.ts";

type Tx = Prisma.TransactionClient;
// R1.60 part b (product/screens/R1.60/rules.md R13, B4, R16; AG-6-61 §5.13; MS-D20(17), MS-D6): "When the Owner answers
// Yes, one deposit request is prepared for each signed retainer whose deposit row is unpaid and has no request, as Ask me
// first, in the case lead's Needs you." Run by the Owner's answer (TrustMoney.setAnswer) in its own transaction, when the
// answer moves to YES. The signed retainers come from the front office's read (gap G3, SignedRetainersPort). Each goes
// through the signing's own path (prepareDepositOnSigning: the same amount, tax, holder, Needs you item and audit line;
// the actor is the Owner, R16), so:
// * "has no request": a version already holding one (prepared, sent or cancelled) writes nothing (B4, quiet).
// * "whose deposit row is unpaid": a deposit row already on an invoice (Bill this bills a fee row once, from the moment
//   it is on any invoice line: invoices/drafts.ts) is billed and paid there, never asked again from trust.
// * Each retainer in its own savepoint: one that cannot be prepared (a merged-away client, a fault) never undoes the
//   Owner's answer or another retainer's request; one `trust_money.request_held` line names it, for a person to do.
export type CatchUpDeps = DepositDeps & { signed: SignedRetainersPort<Tx> };
export async function prepareSignedBeforeYes(tx: Tx, deps: CatchUpDeps, firmId: string, actor: string): Promise<{ prepared: string[]; billed: string[]; held: string[] }> {
  const out = { prepared: [] as string[], billed: [] as string[], held: [] as string[] };
  for (const open of await deps.signed.signedUnrequested(tx, firmId)) {
    const v = open.signed.retainerVersionId;
    const [b] = await tx.$queryRaw<{ billed: boolean }[]>`select exists (select 1 from money_invoice_line l where l.firm_id = ${firmId}::uuid and l.source_fee_row_id = ${open.depositRowId}::uuid) as billed`;
    if (b.billed) { out.billed.push(v); continue; }
    await tx.$executeRaw`savepoint trust_catch_up`;
    try {
      const made = await prepareDepositOnSigning(tx, deps, firmId, RetainerSigned.parse({ ...open.signed, actor }));
      await tx.$executeRaw`release savepoint trust_catch_up`;
      if (made) out.prepared.push(made.id);
    } catch (e) {
      await tx.$executeRaw`rollback to savepoint trust_catch_up`;
      const fault = e instanceof Error ? e.name.slice(0, 60) : "Error";
      await deps.audit.record(tx, { firmId, actor, action: "trust_money.request_held", entity: "fo_retainer_version", entityKey: v,
        summary: "Trust turned on: the deposit request owed for this signed retainer was not prepared. Prepare it by hand.", detail: { retainerId: open.signed.retainerId, retainerVersionId: v, fault }, before: null, after: null });
      out.held.push(v);
    }
  }
  return out;
}
