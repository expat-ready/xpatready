// R1.60 part a2, gap G5: RetainerVersionSignedPort's contract (ports/retainer-signed.ts), run on its fake
// (fakeRetainerVersionSigned) and its adapter (api/src/front-office/retainers/signed-read.ts pgRetainerVersionSigned) in
// tests/check_r160_deposit_send.ts (P-606 (8)). The port file's sentences: a signed version of the firm answers true; a
// version no longer signed, another firm's version, an unknown id and a string that is not an id answer false, never
// throw; an earlier version of a signed retainer answers false; the answer is the one the caller's transaction sees.
import { defineContract, expect } from "./contract.ts";
import type { RetainerVersionSignedPort } from "../retainer-signed.ts";

/** A firm with one signed version, another firm, a transaction (rolled back after), and a change in it that unsigns it. */
export type RetainerVersionSignedHarness = {
  port: RetainerVersionSignedPort<any>;   // eslint-disable-line @typescript-eslint/no-explicit-any -- the transaction type is the adapter's
  firmId: string;
  otherFirmId: string;
  signedVersionId: string;
  /** An earlier version of the same signed retainer (version 1, replaced by version 2 before it was signed). */
  earlierVersionId: string;
  inTransaction<T>(fn: (tx: unknown) => Promise<T>): Promise<T>;
  /** In the transaction: the version's retainer is no longer signed. */
  unsign(tx: unknown): Promise<void>;
};

export const retainerVersionSignedPortContract = defineContract("RetainerVersionSignedPort", (make: () => Promise<RetainerVersionSignedHarness> | RetainerVersionSignedHarness) => [
  {
    name: "a signed version of the firm answers true, in any letter case",
    async run() {
      const h = await make();
      const got = await h.inTransaction(async (tx) => [await h.port.retainerVersionSigned(tx, h.firmId, h.signedVersionId), await h.port.retainerVersionSigned(tx, h.firmId, h.signedVersionId.toUpperCase())]);
      expect(got.every((g) => g === true), "true, true", got);
    },
  },
  {
    name: "another firm's version, an unknown id, and a string that is not an id answer false, never throw",
    async run() {
      const h = await make();
      const got = await h.inTransaction(async (tx) => [await h.port.retainerVersionSigned(tx, h.otherFirmId, h.signedVersionId),
        await h.port.retainerVersionSigned(tx, h.firmId, "00000000-0000-4000-8000-000000000000"), await h.port.retainerVersionSigned(tx, h.firmId, "x"), await h.port.retainerVersionSigned(tx, "x", h.signedVersionId)]);
      expect(got.every((g) => g === false), "false for each", got);
    },
  },
  {
    name: "an earlier version of a signed retainer answers false (only the signed version is signed)",
    async run() {
      const h = await make();
      const got = await h.inTransaction(async (tx) => h.port.retainerVersionSigned(tx, h.firmId, h.earlierVersionId));
      expect(got === false, "false for version 1 when version 2 was signed", got);
    },
  },
  {
    name: "a version no longer signed answers false, as the caller's transaction sees it",
    async run() {
      const h = await make();
      const got = await h.inTransaction(async (tx) => { await h.unsign(tx); return h.port.retainerVersionSigned(tx, h.firmId, h.signedVersionId); });
      expect(got === false, "false after the unsign, in the transaction", got);
    },
  },
]);
