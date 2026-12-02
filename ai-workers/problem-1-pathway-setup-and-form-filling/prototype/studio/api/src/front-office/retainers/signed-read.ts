// R1.60 part a2, gap G5 (product/screens/R1.60/rules.md R17; ports/retainer-signed.ts RetainerVersionSignedPort): the
// retainers module's answer to "is this retainer version still signed?", read in the caller's transaction. A version is
// signed while it is its retainer's current version and the retainer reads Signed (every signer and the firm) or Signed on
// paper (review a2 Nit 1: an earlier, replaced version is not the signed one). AG-05's "Marked signed by
// mistake" does not exist on main; when it does, it changes the retainer's status and this answer follows it. An
// amendment's own versions are part b's (R14). Another firm's version, or none, answers false (firm-scoped read).
import type { RetainerVersionSignedPort, SignedOpen, SignedRetainersPort } from "../../../../ports/retainer-signed.ts";
import type { Tx } from "../sales/common.ts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const pgRetainerVersionSigned: RetainerVersionSignedPort<Tx> = {
  async retainerVersionSigned(tx, firmId, retainerVersionId) {
    if (!UUID.test(firmId) || !UUID.test(retainerVersionId)) return false;
    const [r] = await tx.$queryRaw<{ status: string }[]>`select r.status::text as status from fo_retainer_version v
      join fo_retainer r on r.firm_id = v.firm_id and r.id = v.retainer_id and r.current_version = v.n where v.firm_id = ${firmId}::uuid and v.id = ${retainerVersionId}::uuid`;
    return r?.status === "SIGNED" || r?.status === "SIGNED_OFFLINE";
  },
};

// R1.60 part b, gap G3 (rules.md R13; ports/retainer-signed.ts SignedRetainersPort): the firm's signed retainers whose
// current version's first fee row is "On signing" with an amount, for the deposit requests owed when the Owner answers
// trust Yes. Signed means as above (Signed, or Signed on paper; a client signature alone is not, B2); the client, the
// representative (the file owner before a case, gap G1) and the fee rows are the retainer's as signed, as the two signing
// paths tell them (signing/service.ts, retainers/service.ts). Client money drops those it already holds a request for.
export const pgSignedRetainers: SignedRetainersPort<Tx> = {
  async signedUnrequested(tx, firmId) {
    if (!UUID.test(firmId)) return [];
    // One query, whatever the number of retainers (review b I-1, break b M2: never a read per retainer inside the Owner's
    // answer): each signed current version with its fee rows in schedule order, as signedFees reads them.
    const rows = await tx.$queryRaw<{ id: string; versionId: string; n: number; status: string; subject: string; signer: string | null; company: string | null; prospect: string | null; rep: string; depositRowId: string;
      fees: { label: string; amountMinor: string | null; currency: string; when: string }[] }[]>`
      select r.id::text as id, v.id::text as "versionId", v.n, r.status::text as status, r.subject::text as subject, r.signer_person_id::text as signer, r.company_id::text as company,
        r.prospect_id::text as prospect, r.representative_staff_id::text as rep, f.id::text as "depositRowId",
        (select json_agg(json_build_object('label', x.label, 'amountMinor', x.amount_minor::text, 'currency', x.currency, 'when', x.when::text) order by x.position)
           from fo_retainer_fee_row x where x.firm_id = v.firm_id and x.version_id = v.id) as fees
      from fo_retainer r join fo_retainer_version v on v.firm_id = r.firm_id and v.retainer_id = r.id and v.n = r.current_version
        join lateral (select x.id, x.when, x.amount_minor from fo_retainer_fee_row x where x.firm_id = v.firm_id and x.version_id = v.id order by x.position limit 1) f on true
      where r.firm_id = ${firmId}::uuid and r.kind = 'RETAINER' and r.status in ('SIGNED', 'SIGNED_OFFLINE') and f.when = 'ON_SIGNING' and f.amount_minor > 0
      order by r.created_at, r.id`;
    return rows.map((r): SignedOpen => ({ depositRowId: r.depositRowId, signed: { retainerId: r.id, retainerVersionId: r.versionId, version: r.n, kind: "RETAINER", via: r.status === "SIGNED" ? "E_SIGNED" : "SIGNED_OFFLINE",
      representativeStaffId: r.rep, personId: r.subject === "COMPANY" ? null : r.signer, companyId: r.subject === "COMPANY" ? r.company : null, prospectId: r.prospect,
      fees: r.fees.map((f) => ({ label: f.label, amountMinor: f.amountMinor, currency: f.currency.trim(), when: f.when })) } }));
  },
};
