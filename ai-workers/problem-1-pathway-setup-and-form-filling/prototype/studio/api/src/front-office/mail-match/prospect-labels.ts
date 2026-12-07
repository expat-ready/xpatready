// PF-19mi part 3 (R1.52; AG-10-11): the front office's labeller for notification items of kind `prospect` (an email filed
// to a prospect tells its owner, new-inbound-message), registered on the platform's NotificationLabels at start-up as
// lead-notification-labels.ts registers `lead`. A prospect is named and linked only when the reader may open it now, by
// the very read GET prospects/:id answers (Prospects.read: the firm, the key agent/prospect:show and the owner rule); any
// other id answers nothing. The label is the person's or company's name (cut to 160 characters) and the prospect's number,
// never an email, a phone or a subject (AG-7-39 r10).
import { Inject, Injectable, type OnModuleInit } from "@nestjs/common";
import type { StaffContext } from "../../platform/identity/keys.ts";
import { NotificationLabels, type ItemLabel } from "../../platform/notifications/labels.ts";
import { Prospects } from "../sales/prospects.ts";

const READ_KEY = "agent/prospect:show", NAME_MAX = 160;
const shortName = (n: string) => { const c = [...n]; return c.length > NAME_MAX ? `${c.slice(0, NAME_MAX - 1).join("")}…` : n; };

@Injectable()
export class ProspectNotificationLabels implements OnModuleInit {
  constructor(@Inject(Prospects) private readonly prospects: Prospects, @Inject(NotificationLabels) private readonly labels: NotificationLabels) {}
  onModuleInit() { this.labels.register("prospect", (reader, ids) => this.of(reader, ids)); }

  /** The prospects among `ids` this reader may open now, each with its words and page. */
  async of(reader: StaffContext, ids: string[]): Promise<Map<string, ItemLabel>> {
    const out = new Map<string, ItemLabel>();
    if (!ids.length || !reader.keys.includes(READ_KEY)) return out;
    for (const id of ids.slice(0, 100)) {
      const p = await this.prospects.read(reader, id).catch(() => null);
      if (p) out.set(p.id, { label: `${shortName(p.person?.name ?? p.company?.name ?? "(no name)")} (${p.number})`, link: `/front-office/prospects/${p.id}` });
    }
    return out;
  }
}
