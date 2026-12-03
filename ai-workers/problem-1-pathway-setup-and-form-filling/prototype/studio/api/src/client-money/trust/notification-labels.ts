// FO-7s3n part 1 (R1.60 j_60 W3b; screens/R1.60/rules.md R6, B10; AG-6-61, AG-7-39 r10): the client-money module's
// labeller for notification items of kind `trust-request` (the Needs you item a deposit request prepared on signing
// writes, on-signed.ts), as front-office/retainers/notification-labels.ts is for `retainer`: registered on the platform's
// NotificationLabels at start-up. A request is named and linked only to a reader who may open it now, by the request
// page's own read (`TrustReads.request`, GET …/trust/requests/:id: its key agent/invoice:show, the firm, trust showing and
// the C5 view, Lead B on #1878); any other id answers nothing, and the row shows no name and no link. The label is
// "Deposit request for <the client's name>" (cut to 160 characters), with the DR- number once the request is sent; never an
// amount or an email (AG-7-39 r10). The link is the request's app page.
import { Inject, Injectable, Optional, type OnModuleInit } from "@nestjs/common";
import type { PrismaClient } from "@prisma/client";
import { Db } from "../../core.ts";
import { firmScope } from "../../platform/firm-scope.ts";
import type { StaffContext } from "../../platform/identity/keys.ts";
import { NotificationLabels, type ItemLabel } from "../../platform/notifications/labels.ts";
import { TrustReads } from "./reads.ts";

const READ_KEY = "agent/invoice:show";   // GET trust/requests/:id's key (routes.ts)
const NAME_MAX = 160;
const shortName = (n: string) => { const c = [...n]; return c.length > NAME_MAX ? `${c.slice(0, NAME_MAX - 1).join("")}…` : n; };
/** The read's "not this request for you" (404: unknown, another firm's, trust not showing, or outside the C5 view). */
const unseen = (e: unknown) => (e as { getStatus?: () => number })?.getStatus?.() === 404;

@Injectable()
export class TrustRequestNotificationLabels implements OnModuleInit {
  // NotificationLabels is optional: an app (or a suite) without PF-18n's notifications has no list to label.
  constructor(@Inject(Db) private readonly db: PrismaClient, @Inject(TrustReads) private readonly reads: TrustReads, @Optional() @Inject(NotificationLabels) private readonly labels?: NotificationLabels) {}
  onModuleInit() { this.labels?.register("trust-request", (reader, ids) => this.of(reader, ids)); }

  /** The trust requests among `ids` this reader may open now, each with its words and page. */
  async of(reader: StaffContext, ids: string[]): Promise<Map<string, ItemLabel>> {
    const out = new Map<string, ItemLabel>();
    if (!ids.length || !reader.keys.includes(READ_KEY)) return out;
    for (const id of ids) {
      let r: { id: string; number: string | null; personId: string | null; companyId: string | null };
      try { r = await this.reads.request(reader, id); } catch (e) { if (unseen(e)) continue; throw e; }
      const name = await this.clientName(reader.firmId, r);
      const words = `Deposit request for ${shortName(name)}`;
      out.set(id, { label: r.number ? `${words}, ${r.number}` : words, link: `/money/trust/requests/${r.id}` });
    }
    return out;
  }

  /** The client's name as the request page shows it: the person's names, or the company's operating name. */
  private async clientName(firmId: string, r: { personId: string | null; companyId: string | null }): Promise<string> {
    if (r.personId) {
      const p = await this.db.foPerson.findFirst({ where: firmScope(firmId, { id: r.personId }), select: { givenNames: true, familyName: true } });
      return (p && [p.givenNames, p.familyName].filter(Boolean).join(" ")) || "Client";
    }
    if (r.companyId) {
      const c = await this.db.foCompany.findFirst({ where: firmScope(firmId, { id: r.companyId }), select: { operatingName: true } });
      return c?.operatingName || "Client";
    }
    return "Client";
  }
}
