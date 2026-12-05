// R1.60 part b, gap G3 (rules.md R13): SignedRetainersPort's contract (ports/retainer-signed.ts), run on its fake
// (fakeSignedRetainers) and its adapter (api/src/front-office/retainers/signed-read.ts pgSignedRetainers) in
// tests/check_r160_deposit_catch_up.ts (P-606 (8)). The port file's sentences: the firm's signed retainers whose first fee
// row is "On signing" with an amount, each with its signed version's facts and its deposit row's id; not a retainer whose
// first row is another kind, not one that is not signed, not another firm's; an id that is not one answers none.
import { defineContract, expect } from "./contract.ts";
import type { SignedRetainersPort } from "../retainer-signed.ts";

/** A firm with one signed retainer owing a deposit (its version and deposit row), one signed with no deposit row, one sent
 *  and not signed, and another firm; a transaction to read in (rolled back after). */
export type SignedRetainersHarness = {
  port: SignedRetainersPort<any>;   // eslint-disable-line @typescript-eslint/no-explicit-any -- the transaction type is the adapter's
  firmId: string;
  otherFirmId: string;
  owing: { retainerId: string; versionId: string; depositRowId: string; amountMinor: string };
  noDepositRetainerId: string;
  notSignedRetainerId: string;
  inTransaction<T>(fn: (tx: unknown) => Promise<T>): Promise<T>;
};

export const signedRetainersPortContract = defineContract("SignedRetainersPort", (make: () => Promise<SignedRetainersHarness> | SignedRetainersHarness) => [
  {
    name: "a signed retainer with an On signing first row is listed once, with its version, deposit row and amount",
    async run() {
      const h = await make();
      const got = await h.inTransaction((tx) => h.port.signedUnrequested(tx, h.firmId));
      const mine = got.filter((g) => g.signed.retainerId === h.owing.retainerId);
      expect(mine.length === 1 && mine[0].signed.retainerVersionId === h.owing.versionId && mine[0].depositRowId === h.owing.depositRowId && mine[0].signed.kind === "RETAINER"
        && mine[0].signed.fees[0]?.when === "ON_SIGNING" && mine[0].signed.fees[0]?.amountMinor === h.owing.amountMinor, "one row with the signed facts", mine);
    },
  },
  {
    name: "a signed retainer with no deposit row, and one not signed, are not listed",
    async run() {
      const h = await make();
      const got = await h.inTransaction((tx) => h.port.signedUnrequested(tx, h.firmId));
      expect(!got.some((g) => g.signed.retainerId === h.noDepositRetainerId || g.signed.retainerId === h.notSignedRetainerId), "neither listed", got.map((g) => g.signed.retainerId));
    },
  },
  {
    name: "another firm, and a string that is not an id, list none of this firm's",
    async run() {
      const h = await make();
      const got = await h.inTransaction(async (tx) => [await h.port.signedUnrequested(tx, h.otherFirmId), await h.port.signedUnrequested(tx, "x")]);
      expect(got.every((g) => !g.some((x) => x.signed.retainerId === h.owing.retainerId)), "none of firm A's", got);
    },
  },
]);
