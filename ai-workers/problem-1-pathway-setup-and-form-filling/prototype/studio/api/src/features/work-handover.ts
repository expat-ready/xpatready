// AG1-LEAVER (R1.75): a leaver's open work in one screen — the read (`GET /api/platform/staff/:id/open-work`) and the
// later hand-over (`POST …/:id/hand-over`); the deactivate request's `work` is PF-6's (platform-identity). Each module's
// port joins the registry (ports/work-handover.ts) here at start-up: tasks, leads and prospects, the case team; the
// booking module's joins from its own service (front-office/booking/public.controller.ts), FO-3's availability check
// being that service's.
import type { Feature } from "../features.ts";
import "../platform/tasks/handover.ts";
import "../front-office/sales/work-handover.ts";
import "../team-handover.ts";
import { WorkHandover, WorkHandoverController } from "../platform/identity/work-handover.ts";

export default { controllers: [WorkHandoverController], providers: [WorkHandover] } satisfies Feature;
