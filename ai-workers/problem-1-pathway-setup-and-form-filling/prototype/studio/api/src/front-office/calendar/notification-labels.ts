// FO-3s4 (3): the words and page of a calendar-disconnected home item: the reader's OWN connection only (any other id is
// left out, so its row shows no link), opening My account → Calendar.
import { Inject, Injectable, Optional, type OnModuleInit } from "@nestjs/common";
import type { PrismaClient } from "@prisma/client";
import { Db } from "../../core.ts";
import { firmScope } from "../../platform/firm-scope.ts";
import type { StaffContext } from "../../platform/identity/keys.ts";
import { NotificationLabels, type ItemLabel } from "../../platform/notifications/labels.ts";

@Injectable()
export class CalendarNotificationLabels implements OnModuleInit {
  constructor(@Inject(Db) private readonly db: PrismaClient, @Optional() @Inject(NotificationLabels) private readonly labels?: NotificationLabels) {}
  onModuleInit() { this.labels?.register("calendar-connection", (reader, ids) => this.of(reader, ids)); }

  async of(reader: StaffContext, ids: string[]): Promise<Map<string, ItemLabel>> {
    const out = new Map<string, ItemLabel>();
    if (!ids.length) return out;
    const rows = await this.db.foCalendarConnection.findMany({ where: firmScope(reader.firmId, { id: { in: ids }, staffId: reader.staffId }), select: { id: true } });
    for (const r of rows) out.set(r.id, { label: "Your calendar", link: "/account/calendar" });
    return out;
  }
}
