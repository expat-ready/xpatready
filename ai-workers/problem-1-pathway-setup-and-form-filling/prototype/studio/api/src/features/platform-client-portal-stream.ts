// PF-4ps part (b1) (R1.62): the client's progress stream read, GET /api/portal/stream (platform/client-identity/stream.ts).
// Its own feature file (challenge M1), so PortalController's suites and front-office-activity.ts stay as they are. The port
// is FO-14's Engagement (features/front-office-activity.ts provides it), bound by token: no import across modules.
import type { Feature } from "../features.ts";
import { Engagement } from "../front-office/activity/service.ts";
import { ClientStream, PORTAL_STREAM, PortalStreamController } from "../platform/client-identity/stream.ts";

export default {
  controllers: [PortalStreamController],
  providers: [{ provide: PORTAL_STREAM, useExisting: Engagement }, ClientStream],
} satisfies Feature;
