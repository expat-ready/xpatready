// R1.60 part a2, gap G5 (product/screens/R1.60/rules.md R17; ports/retainer-signed.ts RetainerVersionSignedPort): the
// retainers module's answer to "is this retainer version still signed?", read in the caller's transaction. A version is
// signed while it is its retainer's current version and the retainer reads Signed (every signer and the firm) or Signed on
// paper (review a2 Nit 1: an earlier, replaced version is not the signed one). AG-05's "Marked signed by
// mistake" does not exist on main; when it does, it changes the retainer's status and this answer follows it. An
// amendment's own versions are part b's (R14). Another firm's version, or none, answers false (firm-scoped read).
import type { RetainerVersionSignedPort } from "../../../../ports/retainer-signed.ts";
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
