// CP1-PORTAL-SWITCH (R1.62, GJ10; CP-1-30, CP-1-35, AG15-D9): the file's portal switch: staff set a case's switch
// (agent/portal:configure-visibility) and the firm's default (agent/portal:configure-policy); PortalSwitch is the read port
// later portal rows inject (api/src/platform/client-identity/portal-switch.ts).
import type { Feature } from "../features.ts";
import { PortalSwitch, PortalSwitchController } from "../platform/client-identity/portal-switch.ts";

export default {
  controllers: [PortalSwitchController],
  providers: [PortalSwitch],
} satisfies Feature;
