// PF-19mi part 1 (R1.52; AG-10-10 rule 3 for the front office's people, AG-10-69 rule 5's lead and prospect rungs):
// the front office's MailMatcher. An email fits a lead when its address is the lead's person's email and the lead is
// open (OPEN; an ENGAGED lead lives on as its prospect, AG-2-75, so the prospect is the record), and a prospect when its address is the prospect's primary contact's or subject person's email
// and the prospect sits in an ACTIVE stage. Whole addresses, lower case; never a domain or a name (AG-10-10 rules 6, 13);
// a merged-away person never matches (its survivor does). Read-only, inside the caller's firm (firmScope), nothing logged.
// Clients: the front office has no client record yet ("not known"; the case side's matcher covers people on cases).
import type { MailCandidate, MailMatcher, MailMatchQuery, MailRecord } from "../../../../ports/mail-match.ts";
import type { Db } from "../../core.ts";
import { firmScope, withFirm } from "../../platform/firm-scope.ts";

export const FO_LEAD = "fo-lead", FO_PROSPECT = "fo-prospect";
const OPEN_LEAD = ["OPEN"] as const;
/** At most this many addresses are compared for one email (a long Cc list is cut, never widened). */
const MAX_ADDRESSES = 50;

export class FrontOfficeMailMatcher implements MailMatcher {
  readonly kinds = [FO_LEAD, FO_PROSPECT] as const;
  constructor(private readonly db: Db) {}

  async match(q: MailMatchQuery): Promise<MailCandidate[]> {
    const addresses = [...new Set(q.addresses)].slice(0, MAX_ADDRESSES);
    if (!addresses.length) return [];
    return withFirm(q.firmId, async () => {
      const people = await this.db.foPerson.findMany({ where: firmScope(q.firmId, { mergedIntoId: null, email: { in: addresses, mode: "insensitive" as const } }), select: { id: true } });
      const ids = people.map((p) => p.id);
      if (!ids.length) return [];
      const [leads, prospects] = await Promise.all([
        this.db.foLead.findMany({ where: firmScope(q.firmId, { personId: { in: ids }, state: { in: [...OPEN_LEAD] } }), select: { id: true }, orderBy: { id: "asc" } }),
        this.db.foProspect.findMany({ where: firmScope(q.firmId, { stage: { kind: "ACTIVE" as const }, OR: [{ primaryContactPersonId: { in: ids } }, { subjectPersonId: { in: ids } }] }), select: { id: true }, orderBy: { id: "asc" } }),
      ]);
      return [
        ...leads.map((l): MailCandidate => ({ record: { kind: FO_LEAD, id: l.id }, rule: "lead-address" })),
        ...prospects.map((p): MailCandidate => ({ record: { kind: FO_PROSPECT, id: p.id }, rule: "prospect-address" })),
      ];
    });
  }

  async exists(firmId: string, r: MailRecord): Promise<boolean> {
    return withFirm(firmId, async () => {
      if (r.kind === FO_LEAD) return (await this.db.foLead.count({ where: firmScope(firmId, { id: r.id }) })) === 1;
      if (r.kind === FO_PROSPECT) return (await this.db.foProspect.count({ where: firmScope(firmId, { id: r.id }) })) === 1;
      return false;
    });
  }
}
