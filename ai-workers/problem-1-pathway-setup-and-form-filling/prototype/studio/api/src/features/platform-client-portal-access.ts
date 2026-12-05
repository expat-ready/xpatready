// PF-4pw (R1.62 part 2): the firm's staff manage a client's portal access (api/src/platform/client-identity/staff/), and the
// client's invitation link check under /api/portal (guarded by PF-4p's ClientGuard). Invitations go through MESSAGE_PORT.
import type { Feature } from "../features.ts";
import { PlatformClock } from "../platform/identity/port.ts";
import { ClientPortalAccessController, PortalInvitationController } from "../platform/client-identity/staff/routes.ts";
import { PORTAL_INVITE_MESSAGES, ClientPortalAccess } from "../platform/client-identity/staff/service.ts";
import { MESSAGE_PORT } from "./platform-messages.ts";

export default {
  controllers: [ClientPortalAccessController, PortalInvitationController],
  providers: [PlatformClock, { provide: PORTAL_INVITE_MESSAGES, useExisting: MESSAGE_PORT }, ClientPortalAccess],
} satisfies Feature;
