// FO-7b part 1b (Lead B amendment 5): ClientMoneyPort's adapter over the money_* tables (the interface and its fake are
// in ports/client-money.ts). Other modules ask this; nothing outside api/src/client-money/ reads or writes money_*.
import type { PrismaClient } from "@prisma/client";
import { MoneyParty, type ClientMoneyDepositPort, type ClientMoneyPort } from "../../../ports/client-money.ts";
import { firmScope } from "../platform/firm-scope.ts";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class ClientMoney implements ClientMoneyPort, ClientMoneyDepositPort {
  constructor(private readonly db: PrismaClient) {}
  /** Any invoice (draft or issued), trust request, trust entry or credit entry of the party in the firm. Every payment
   *  hangs from one of them (an invoice, a request, or its trust deposit), so none is missed. FO-9b part 2: also a tax
   *  treatment set for the party (money_party_tax_treatment) and a trust entry that names the party as its payee (a
   *  refund paid to them), so a party with either is never merged by itself (P-574 (2)). */
  async hasMoney(firmId: string, party: MoneyParty): Promise<boolean> {
    const p = MoneyParty.parse(party), where = firmScope(firmId, p.personId ? { personId: p.personId.toLowerCase() } : { companyId: p.companyId!.toLowerCase() });
    const payee = firmScope(firmId, p.personId ? { payeePersonId: p.personId.toLowerCase() } : { payeeCompanyId: p.companyId!.toLowerCase() });
    const found = await Promise.all([this.db.moneyInvoice.findFirst({ where, select: { id: true } }), this.db.moneyTrustRequest.findFirst({ where, select: { id: true } }),
      this.db.moneyTrustEntry.findFirst({ where, select: { id: true } }), this.db.moneyCreditEntry.findFirst({ where, select: { id: true } }),
      this.db.moneyPartyTaxTreatment.findFirst({ where, select: { id: true } }), this.db.moneyTrustEntry.findFirst({ where: payee, select: { id: true } })]);
    return found.some(Boolean);
  }

  /** R1.60 part b (R12): the version's deposit request(s) hold money received into trust, net of reversals of those
   *  deposits (each a CORRECTION naming its DEPOSIT entry). The request is found by its version (one per version, B4). */
  async depositReceived(firmId: string, retainerVersionId: string): Promise<boolean> {
    if (!UUID.test(firmId) || !UUID.test(retainerVersionId)) return false;
    const f = firmScope(firmId.toLowerCase()).firmId;
    const [r] = await this.db.$queryRaw<{ received: string }[]>`
      select coalesce(sum(d.amount_minor + coalesce((select sum(c.amount_minor) from money_trust_entry c where c.firm_id = d.firm_id and c.corrects_entry_id = d.id and c.kind = 'CORRECTION'), 0)), 0)::text as received
      from money_trust_request q join money_trust_entry d on d.firm_id = q.firm_id and d.trust_request_id = q.id and d.kind = 'DEPOSIT'
      where q.firm_id = ${f}::uuid and q.retainer_version_id = ${retainerVersionId.toLowerCase()}::uuid`;
    return BigInt(r?.received ?? "0") > 0n;
  }
}
