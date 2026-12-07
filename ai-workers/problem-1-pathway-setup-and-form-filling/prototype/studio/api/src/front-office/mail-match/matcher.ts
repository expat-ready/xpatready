// PF-19mi part 1 (R1.52; AG-10-10 rule 3 for the front office's people, AG-10-69 rule 5's lead and prospect rungs):
// the front office's MailMatcher. An email fits a lead when its address is the lead's person's email and the lead is
// open (OPEN; an ENGAGED lead lives on as its prospect, AG-2-75, so the prospect is the record), and a prospect when its address is the prospect's primary contact's or subject person's email
// and the prospect sits in an ACTIVE stage. Whole addresses, lower case; never a domain or a name (AG-10-10 rules 6, 13);
// a merged-away person never matches (its survivor does). Read-only, inside the caller's firm (firmScope), nothing logged.
// Clients: the front office has no client record yet ("not known"; the case side's matcher covers people on cases).
import type { MailCandidate, MailMatcher, MailMatchQuery, MailRecord, MailViewer } from "../../../../ports/mail-match.ts";
import { sees, visibilityOf } from "../sales/common.ts";
import type { Db } from "../../core.ts";
import { firmScope, withFirm } from "../../platform/firm-scope.ts";

export const FO_LEAD = "fo-lead", FO_PROSPECT = "fo-prospect";
const OPEN_LEAD = ["OPEN"] as const;
/** The key every lead and prospect read requires (PF-19mi-2b: `visible` asks it too). */
const SHOW_KEY = "agent/prospect:show";
/** At most this many addresses are compared for one email (MailboxMessage allows 500 To and 500 Cc: all of them). */
const MAX_ADDRESSES = 1000;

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

  /** The records still open: a lead OPEN, a prospect in an ACTIVE stage (the same test as `match`). */
  async open(firmId: string, records: readonly MailRecord[]): Promise<MailRecord[]> {
    const ids = (k: string) => records.filter((r) => r.kind === k).map((r) => r.id);
    if (!records.length) return [];
    return withFirm(firmId, async () => {
      const [leads, prospects] = await Promise.all([
        ids(FO_LEAD).length ? this.db.foLead.findMany({ where: firmScope(firmId, { id: { in: ids(FO_LEAD) }, state: { in: [...OPEN_LEAD] } }), select: { id: true } }) : [],
        ids(FO_PROSPECT).length ? this.db.foProspect.findMany({ where: firmScope(firmId, { id: { in: ids(FO_PROSPECT) }, stage: { kind: "ACTIVE" as const } }), select: { id: true } }) : [],
      ]);
      const live = new Set([...leads.map((l) => `${FO_LEAD}:${l.id}`), ...prospects.map((p) => `${FO_PROSPECT}:${p.id}`)]);
      return records.filter((r) => live.has(`${r.kind}:${r.id}`));
    });
  }

  /** PF-19mi-2b: the front office's own-versus-all rule (sales/common.ts visibilityOf, AG-2-64), as each record's read
   *  applies it: a lead by `sees` with an owner who is no longer active counted as none (Leads.visible); a prospect to all
   *  with view.all and "everyone sees all", else to its owner (Prospects.seer). Both need agent/prospect:show, as their reads. */
  async visible(v: MailViewer, r: MailRecord): Promise<boolean> {
    // The reads' own route key first (GET leads/:id and prospects/:id, sales/routes.ts; review 2b nit 1).
    if ((r.kind !== FO_LEAD && r.kind !== FO_PROSPECT) || !v.keys.includes(SHOW_KEY)) return false;
    return withFirm(v.firmId, async () => {
      const ctx = { firmId: v.firmId, staffId: v.staffId, keys: [...v.keys] };
      const vis = await visibilityOf(this.db, ctx);
      if (r.kind === FO_PROSPECT) {
        const p = await this.db.foProspect.findFirst({ where: firmScope(v.firmId, { id: r.id }), select: { ownerStaffId: true } });
        return !!p && (vis.seesAll || p.ownerStaffId === v.staffId);
      }
      const l = await this.db.foLead.findFirst({ where: firmScope(v.firmId, { id: r.id }), select: { ownerStaffId: true } });
      if (!l) return false;
      const owner = l.ownerStaffId ? await this.db.platformStaff.findFirst({ where: firmScope(v.firmId, { id: l.ownerStaffId }), select: { status: true } }) : null;
      return sees(vis, ctx, owner?.status === "ACTIVE" ? l.ownerStaffId : null);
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
