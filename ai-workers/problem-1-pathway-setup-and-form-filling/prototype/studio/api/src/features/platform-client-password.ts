// CP1-PASSWORD (GJ10; CR-644): a client's forgotten password, a change of password (api/src/platform/client-identity/password.ts).
// The forgot-password link goes through MESSAGE_PORT; the password port and the client port are PF-4p's and PF-4pa's
// (features/platform-client-identity.ts).
import type { Feature } from "../features.ts";
import { ClientPassword, PORTAL_PASSWORD_MESSAGES, PortalPasswordController } from "../platform/client-identity/password.ts";
import { PlatformClock } from "../platform/identity/port.ts";
import { MESSAGE_PORT } from "./platform-messages.ts";

export default {
  controllers: [PortalPasswordController],
  providers: [PlatformClock, { provide: PORTAL_PASSWORD_MESSAGES, useExisting: MESSAGE_PORT }, ClientPassword],
} satisfies Feature;
