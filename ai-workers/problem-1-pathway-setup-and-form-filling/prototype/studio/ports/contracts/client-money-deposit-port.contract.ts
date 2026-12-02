// R1.60 part b (rules.md R12, case 12): ClientMoneyDepositPort's contract (ports/client-money.ts), run on its fake
// (fakeDepositReceived) and its adapter (api/src/client-money/port.ts ClientMoney) in tests/check_r160_deposit_catch_up.ts
// (P-606 (8)). The port file's sentences: true while the version's deposit request holds money received into trust; false
// for a request with nothing received (a PREPARED one), for another firm's version, an unknown id, and a string that is
// not an id (never a throw); an id in capitals is the same id.
import { defineContract, expect } from "./contract.ts";
import type { ClientMoneyDepositPort } from "../client-money.ts";

/** A firm with one version whose request holds a deposit, one whose request holds none, and another firm. */
export type ClientMoneyDepositHarness = { port: ClientMoneyDepositPort; firmId: string; otherFirmId: string; receivedVersionId: string; preparedVersionId: string };

export const clientMoneyDepositPortContract = defineContract("ClientMoneyDepositPort", (make: () => Promise<ClientMoneyDepositHarness> | ClientMoneyDepositHarness) => [
  {
    name: "a version whose deposit request received money answers true, in any letter case",
    async run() {
      const h = await make();
      const got = [await h.port.depositReceived(h.firmId, h.receivedVersionId), await h.port.depositReceived(h.firmId.toUpperCase(), h.receivedVersionId.toUpperCase())];
      expect(got.every((g) => g === true), "true, true", got);
    },
  },
  {
    name: "a PREPARED request (nothing received) answers false",
    async run() {
      const h = await make();
      const got = await h.port.depositReceived(h.firmId, h.preparedVersionId);
      expect(got === false, "false", got);
    },
  },
  {
    name: "another firm's version, an unknown id, and a string that is not an id answer false, never throw",
    async run() {
      const h = await make();
      const got = [await h.port.depositReceived(h.otherFirmId, h.receivedVersionId), await h.port.depositReceived(h.firmId, "00000000-0000-4000-8000-000000000000"),
        await h.port.depositReceived(h.firmId, "x"), await h.port.depositReceived("x", h.receivedVersionId)];
      expect(got.every((g) => g === false), "false for each", got);
    },
  },
]);
