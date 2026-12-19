// CS-98d part 2 (AG-17-42; Lead 21's answer 2 on CS-98d): ClientMoneyFeeOfferPort's contract (ports/client-money.ts), run on
// its fake (fakeFeeOffers) in tests/check_cs98d_lmia_decision.ts; FO-7b's adapter runs the same contract when it lands
// (P-606 (8)). The port file's sentences: the line is GOVERNMENT_FEE and never taxed, its amount quantity × unit; the
// same key and offer answer the same line (replayed), the same key with another offer is refused; another firm's
// company, or an offer that does not read, is refused, never thrown.
import { defineContract, expect } from "./contract.ts";
import type { ClientMoneyFeeOfferPort, GovernmentFeeOffer } from "../client-money.ts";

/** A firm with one company, another firm, and a case id of that firm. */
export type ClientMoneyFeeOfferHarness = { port: ClientMoneyFeeOfferPort; firmId: string; otherFirmId: string; companyId: string; caseId: string };
const offer = (h: ClientMoneyFeeOfferHarness, over: Partial<GovernmentFeeOffer> = {}): GovernmentFeeOffer =>
  ({ companyId: h.companyId, caseId: h.caseId, quantity: 3, unitMinor: 12_345, currency: "CAD", description: "Test fixture: processing fee, 3 positions", idempotencyKey: `contract-${crypto.randomUUID()}`, ...over });

export const clientMoneyFeeOfferPortContract = defineContract("ClientMoneyFeeOfferPort", (make: () => Promise<ClientMoneyFeeOfferHarness> | ClientMoneyFeeOfferHarness) => [
  {
    name: "an offer becomes one GOVERNMENT_FEE line, never taxed, amount quantity × unit",
    async run() {
      const h = await make(), got = await h.port.offerGovernmentFee(h.firmId, offer(h));
      expect(got.offered && got.line.kind === "GOVERNMENT_FEE" && got.line.ratePpm === 0 && got.line.taxMinor === 0 && got.line.amountMinor === 3 * 12_345 && !got.replayed, "a GOVERNMENT_FEE line of 37035, tax 0", got);
    },
  },
  {
    name: "the same key and offer answer the same line; the same key with another offer is refused",
    async run() {
      const h = await make(), o = offer(h), a = await h.port.offerGovernmentFee(h.firmId, o), b = await h.port.offerGovernmentFee(h.firmId, o), c = await h.port.offerGovernmentFee(h.firmId, { ...o, quantity: 4 });
      expect(a.offered && b.offered && b.replayed && a.line.lineId === b.line.lineId && !c.offered && c.reason === "KEY_REUSED", "one line, replayed, then KEY_REUSED", [a, b, c]);
    },
  },
  {
    name: "another firm's company and an offer that does not read are refused, never thrown",
    async run() {
      const h = await make();
      const got = [await h.port.offerGovernmentFee(h.otherFirmId, offer(h)), await h.port.offerGovernmentFee(h.firmId, offer(h, { quantity: 0 })), await h.port.offerGovernmentFee("x", offer(h))];
      expect(!got[0].offered && got[0].reason === "NOT_FOUND" && !got[1].offered && got[1].reason === "INVALID" && !got[2].offered, "NOT_FOUND, INVALID, refused", got);
    },
  },
  {
    name: "a description with a broken, control, C1 or bidi character, or no visible text, is refused, never thrown",
    async run() {
      const h = await make();
      const bad = ["fee \ud800", "fee \u0085", "fee \u009b", "fee \u202e", "\u200b\u200b", "fee\tline"];
      const got = await Promise.all(bad.map((description) => h.port.offerGovernmentFee(h.firmId, offer(h, { description }))));
      expect(got.every((g) => !g.offered && g.reason === "INVALID"), "INVALID for each", got);
    },
  },
]);
