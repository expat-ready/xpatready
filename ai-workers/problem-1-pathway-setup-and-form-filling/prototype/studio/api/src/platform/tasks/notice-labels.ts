// PF-29c part 2c (R1.75; AG-7-39 r10, AG-13-67): the tasks' labeller for notification items of kind `task` (the "task
// assigned" notice), registered on the platform's NotificationLabels at start-up when that registry is present. A task is
// named and linked only to a reader who may read it now (Tasks.canRead, the one rule of GET /api/platform/tasks/:id):
// its title (at most 100 characters: the list keeps a label of up to 200 UTF-16 units), and the record's page when the record is visible to them, else the Tasks page. Anything else answers
// nothing, so the row shows no title and no link.
import { Inject, Injectable, Optional, type OnModuleInit } from "@nestjs/common";
import type { PrismaClient } from "@prisma/client";
import { Db } from "../../core.ts";
import { firmScope } from "../firm-scope.ts";
import type { StaffContext } from "../identity/keys.ts";
import { NotificationLabels, type ItemLabel } from "../notifications/labels.ts";
import { cutText } from "./hosts.ts";
import { Tasks } from "./service.ts";

@Injectable()
export class TaskNotificationLabels implements OnModuleInit {
  constructor(@Inject(Db) private readonly db: PrismaClient, @Inject(Tasks) private readonly tasks: Tasks, @Optional() @Inject(NotificationLabels) private readonly labels?: NotificationLabels) {}
  onModuleInit() { this.labels?.register("task", (reader, ids) => this.of(reader, ids)); }

  /** The tasks among `ids` this reader may read now, each with its title and page. */
  async of(reader: StaffContext, ids: string[]): Promise<Map<string, ItemLabel>> {
    const out = new Map<string, ItemLabel>();
    if (!ids.length) return out;
    const rows = await this.db.platTask.findMany({ where: firmScope(reader.firmId, { id: { in: ids }, archivedAt: null }) });
    const hosts = await this.tasks.hostsOf(reader, rows);
    for (const r of rows) { const h = hosts.get(r.id); if (this.tasks.canRead(reader, r, h)) out.set(r.id, { label: cutText(r.title, 100), link: h?.url ?? "/tasks" }); }
    return out;
  }
}
