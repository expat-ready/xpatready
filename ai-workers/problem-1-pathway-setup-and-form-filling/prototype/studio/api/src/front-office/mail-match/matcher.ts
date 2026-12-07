// PF-19mi part 1 (R1.52; AG-10-10 rule 3 for the front office's people, AG-10-69 rule 5's lead and prospect rungs):
// the front office's MailMatcher. An email fits a lead when its address is the lead's person's email and the lead is
// open (OPEN; an ENGAGED lead lives on as its prospect, AG-2-75, so the prospect is the record), and a prospect when its address is the prospect's primary contact's or subject person's email
// and the prospect sits in an ACTIVE stage. Whole addresses, lower case; never a domain or a name (AG-10-10 rules 6, 13);
// a merged-away person never matches (its survivor does). Read-only, inside the caller's firm (firmScope), nothing logged.
// PF-19mi part 3: `owner` answers the record's owner for the lead-replied notification (AG-10-11, AG-10-69 rule 9).
// Clients: the front office has no client record yet ("not known"; the case side's matcher covers people on cases).
import type { MailCandidate, MailMatcher, MailMatchQuery, MailOwner, MailRecord, MailViewer } from "../../../../ports/mail-match.ts";
import type { Db } from "../../core.ts";
import { firmScope, withFirm } from "../../platform/firm-scope.ts";
import type { StaffContext } from "../../platform/identity/keys.ts";
import { sees, visibilityOf } from "../sales/common.ts";

export const FO_LEAD = "fo-lead", FO_PROSPECT = "fo-prospect";
const OPEN_LEAD = ["OPEN"] as const;
/** The leads' and prospects' own read key (GET leads/:id and prospects/:id, @OwnOrAll("agent/prospect")). */
export const PROSPECT_SHOW = "agent/prospect:show";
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

  /** PF-19mi part 3 (AG-10-11, AG-10-69's ladder: the open lead's owner, else the open prospect's): the record's owner
   *  while it is open and owned by an ACTIVE staff member of the firm; else nobody (an Unassigned or closed record, or a
   *  deactivated owner, tells no one). The item kind names the record on the person's notification list. */
  async owner(firmId: string, r: MailRecord): Promise<MailOwner | null> {
    return withFirm(firmId, async () => {
      const row = r.kind === FO_LEAD ? await this.db.foLead.findFirst({ where: firmScope(firmId, { id: r.id, state: { in: [...OPEN_LEAD] } }), select: { ownerStaffId: true } })
        : r.kind === FO_PROSPECT ? await this.db.foProspect.findFirst({ where: firmScope(firmId, { id: r.id, stage: { kind: "ACTIVE" as const } }), select: { ownerStaffId: true } }) : null;
      if (!row?.ownerStaffId) return null;
      const active = await this.db.platformStaff.count({ where: firmScope(firmId, { id: row.ownerStaffId, status: "ACTIVE" as const }) });
      return active === 1 ? { staffId: row.ownerStaffId, notice: "lead-replied", itemKind: r.kind === FO_LEAD ? "lead" : "prospect" } : null;
    });
  }

  /** PF-19mi part 3 (AG-10-83 §8): the records this person may open, by the leads' and prospects' own reads: the key
   *  agent/prospect:show; a lead when all are visible, it is their own, or it is Unassigned (no ACTIVE owner) and
   *  Unassigned leads are visible (leads.ts `visible`); a prospect when all are visible or it is their own (prospects.ts
   *  `seer`). Another firm's id is simply not found. */
  async opens(viewer: MailViewer, records: readonly MailRecord[]): Promise<MailRecord[]> {
    if (!records.length || !viewer.keys.includes(PROSPECT_SHOW)) return [];
    const ids = (k: string) => records.filter((r) => r.kind === k).map((r) => r.id);
    const ctx = { firmId: viewer.firmId, staffId: viewer.staffId, keys: [...viewer.keys] } as unknown as StaffContext;
    return withFirm(viewer.firmId, async () => {
      const vis = await visibilityOf(this.db, ctx);
      const [leads, prospects] = await Promise.all([
        ids(FO_LEAD).length ? this.db.foLead.findMany({ where: firmScope(viewer.firmId, { id: { in: ids(FO_LEAD) } }), select: { id: true, ownerStaffId: true } }) : [],
        ids(FO_PROSPECT).length ? this.db.foProspect.findMany({ where: firmScope(viewer.firmId, { id: { in: ids(FO_PROSPECT) } }), select: { id: true, ownerStaffId: true } }) : [],
      ]);
      const owners = [...new Set(leads.map((l) => l.ownerStaffId).filter((o): o is string => !!o))];
      const active = new Set(owners.length ? (await this.db.platformStaff.findMany({ where: firmScope(viewer.firmId, { id: { in: owners }, status: "ACTIVE" as const }), select: { id: true } })).map((s) => s.id) : []);
      const ok = new Set([
        ...leads.filter((l) => sees(vis, ctx, l.ownerStaffId && active.has(l.ownerStaffId) ? l.ownerStaffId : null)).map((l) => `${FO_LEAD}:${l.id}`),
        ...prospects.filter((p) => vis.seesAll || p.ownerStaffId === viewer.staffId).map((p) => `${FO_PROSPECT}:${p.id}`),
      ]);
      return records.filter((r) => ok.has(`${r.kind}:${r.id}`));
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
