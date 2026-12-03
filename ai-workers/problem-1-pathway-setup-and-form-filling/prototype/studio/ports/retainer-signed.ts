// ports/retainer-signed.ts — R1.60 part a1 (product/screens/R1.60/rules.md B2-B4, R2-R5; AG-6-61 §5.1-§5.3): what the
// front office tells another module, inside its own transaction, when a retainer version becomes signed (every client
// signer and the firm e-signed it, or it was signed on paper). Ids, the version's own fee rows and money only: no name,
// no email. The front office owns the call (front-office/retainers/signed-hooks.ts); client money is the one listener
// (client-money/trust/on-signed.ts: the deposit request, AG-6-61). Imports only zod.
import { z } from "zod";

const Uuid = z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, "a uuid");

/** One fee row of the signed version, in its schedule order (the first is the deposit row, AG-6-61 §5.2). */
export const SignedFeeRow = z.strictObject({
  label: z.string().min(1).max(200),
  /** Minor units as digits (a bigint does not survive JSON); null when the row has no amount. */
  amountMinor: z.string().regex(/^\d{1,13}$/).nullable(),
  currency: z.string().regex(/^[A-Z]{3}$/),
  when: z.string().regex(/^[A-Z_]{1,30}$/),
});

export const RetainerSigned = z.strictObject({
  retainerId: Uuid,
  /** The signed version's id: the one key a deposit request is made once for (AG-6-61 §5.7, §9). */
  retainerVersionId: Uuid,
  version: z.number().int().min(1),
  kind: z.enum(["RETAINER", "CONSULTATION"]),
  via: z.enum(["E_SIGNED", "SIGNED_OFFLINE"]),
  /** Who signed for the firm: the file owner before a case exists (AG-6-61 §5.4, gap G1). */
  representativeStaffId: Uuid,
  /** The client: the signer person, or the company (exactly one is set for a retainer that names a client). */
  personId: Uuid.nullable(),
  companyId: Uuid.nullable(),
  prospectId: Uuid.nullable(),
  /** The audit actor: `system:signing-webhook` for an e-signature, `staff:<id>` for the person who recorded the paper. */
  actor: z.string().regex(/^(system|staff):[A-Za-z0-9:._-]{1,100}$/),
  fees: z.array(SignedFeeRow).max(50),
});
export type RetainerSigned = z.infer<typeof RetainerSigned>;

/** A listener: runs in the signing's transaction, before its event row (contracts §0.5). It may write its own module's
 *  rows only. A throw never undoes the signature: the caller runs it in a savepoint and records that it was held. */
export type RetainerSignedHook<Tx = unknown> = (tx: Tx, firmId: string, signed: RetainerSigned) => Promise<void>;

/** R1.60 part a2, gap G5 (rules.md R17): is this retainer version still signed? Client money asks it at Send, in its own
 *  transaction, so a PREPARED deposit request of a retainer undone after signing refuses Send (nothing is cancelled by
 *  itself). Until AG-05's "Marked signed by mistake" exists, the adapter answers from the version's signed state. Another
 *  firm's version, or no such version, answers false. Fake and adapter pass one contract test (check_r160_deposit_send). */
export interface RetainerVersionSignedPort<Tx = unknown> {
  retainerVersionSigned(tx: Tx, firmId: string, retainerVersionId: string): Promise<boolean>;
}
export type FakeRetainerVersionSigned = RetainerVersionSignedPort<unknown> & { sign(firmId: string, retainerVersionId: string): void; unsign(firmId: string, retainerVersionId: string): void };
/** In memory: the versions marked signed, per firm. */
export function fakeRetainerVersionSigned(): FakeRetainerVersionSigned {
  const signed = new Set<string>(), key = (f: string, v: string) => `${f.toLowerCase()}|${v.toLowerCase()}`;
  return {
    async retainerVersionSigned(_tx, firmId, v) { return signed.has(key(firmId, v)); },
    sign(firmId, v) { signed.add(key(firmId, v)); },
    unsign(firmId, v) { signed.delete(key(firmId, v)); },
  };
}

/** R1.60 part b, gap G3 (rules.md R13; AG-6-61 §5.13): the signed retainers of a firm, for the deposit requests owed when
 *  the Owner answers trust Yes after they were signed. One row per retainer whose current version is signed (every
 *  signer and the firm e-signed it, or it was signed on paper), a retainer (never a consultation agreement), whose first
 *  fee row is "On signing" with an amount: its facts as the signing told them (`RetainerSigned` less the actor, which is
 *  the Owner who answered), and the deposit row's own id. The front office cannot see client money: which of them already
 *  has a request, or a deposit row already billed, is client money's to drop (client-money/trust/on-signed.ts). Read in
 *  the caller's transaction. Fake and adapter pass one contract test (check_r160_deposit_catch_up). */
export const SignedOpen = z.strictObject({ signed: RetainerSigned.omit({ actor: true }), depositRowId: Uuid });
export type SignedOpen = z.infer<typeof SignedOpen>;
export interface SignedRetainersPort<Tx = unknown> {
  signedUnrequested(tx: Tx, firmId: string): Promise<SignedOpen[]>;
}
export type FakeSignedRetainers = SignedRetainersPort<unknown> & { add(firmId: string, open: SignedOpen): void };
/** In memory: the signed retainers a test names, per firm, in the order added; the same rules as the adapter's read. */
export function fakeSignedRetainers(): FakeSignedRetainers {
  const rows: { firmId: string; open: SignedOpen }[] = [];
  return {
    async signedUnrequested(_tx, firmId) {
      return rows.filter((r) => r.firmId.toLowerCase() === firmId.toLowerCase() && r.open.signed.kind === "RETAINER" && r.open.signed.fees[0]?.when === "ON_SIGNING" && r.open.signed.fees[0].amountMinor !== null && BigInt(r.open.signed.fees[0].amountMinor) > 0n)
        .map((r) => SignedOpen.parse(r.open));
    },
    add(firmId, open) { rows.push({ firmId, open: SignedOpen.parse(open) }); },
  };
}
