// PF-116 part 1 (R1.116): our own staff's auto-logout (api/src/platform/system-identity/session-policy.ts). The system
// guard runs the check when SYSTEM_SESSION_POLICY is provided; PF-115's registry applies the production rule when
// PLATFORM_SETTING_RULES is. GET /api/system/session and POST /api/system/session/stay.
import type { Feature } from "../features.ts";
import { PLATFORM_SETTING_RULES } from "../platform/platform-settings/service.ts";
import { SYSTEM_SESSION_POLICY } from "../platform/system-identity/keys.ts";
import { deploymentFromConfig, productionRule, STAFF_DEPLOYMENT, StaffSessionController, StaffSessionPolicy, type StaffDeployment } from "../platform/system-identity/session-policy.ts";

export default {
  controllers: [StaffSessionController],
  providers: [
    { provide: STAFF_DEPLOYMENT, useFactory: deploymentFromConfig },
    StaffSessionPolicy,
    { provide: SYSTEM_SESSION_POLICY, useExisting: StaffSessionPolicy },
    { provide: PLATFORM_SETTING_RULES, useFactory: (d: StaffDeployment) => [productionRule(d)], inject: [STAFF_DEPLOYMENT] },
  ],
} satisfies Feature;
