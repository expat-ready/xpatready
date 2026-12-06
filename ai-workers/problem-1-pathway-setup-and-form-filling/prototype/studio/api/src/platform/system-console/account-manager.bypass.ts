// PF-117 part 2 (SA-2-26, SA-7-22, SA-7-30): our staff setting or handing over a firm's account manager, and a staff
// deactivation that lists the firms they manage, cross into firms' rows (P-785 (2): declared beside the module).
import { defineBypassUse } from "../firm-scope.ts";

export const ACCOUNT_MANAGER_SET = defineBypassUse("platform.console.account-manager", {
  why: "our Platform Owner or Admin sets or reassigns one firm's account manager (its row, its audit line; PF-117 part 2, SA-2-26); that firm's own platform.bypass line",
  routes: [/^PUT \/api\/system\/firms\/[^/]+\/account-manager$/i], audit: "per-firm",
});

export const ACCOUNT_MANAGER_HANDOVER = defineBypassUse("platform.console.account-manager-handover", {
  why: "the handover after a deactivation reassigns the chosen firms to another Owner or Admin (their rows, one audit line each; PF-117 part 2, SA-2-26, SA-7-30); each firm's own platform.bypass line",
  routes: [/^POST \/api\/system\/staff\/[^/]+\/handover$/i], audit: "per-firm",
});

export const STAFF_ROLES = defineBypassUse("platform.system.staff-roles", {
  why: "a role change (no firm) that ends an account manager's last Owner or Admin role reads the firms they manage and writes each one's fallback line (PF-117 part 2, SA-7-30; breaker r1 M1); one firm-less line, and each such firm's own platform.bypass line",
  routes: [/^PUT \/api\/system\/staff\/[^/]+\/roles$/i], audit: "platform",
});

export const STAFF_DEACTIVATE = defineBypassUse("platform.system.staff-deactivate", {
  why: "a staff deactivation (no firm) reads the firms the person manages and writes each one's fallback line (alerts to the team inbox until reassigned; PF-117 part 2, SA-7-30); one firm-less line, and each such firm's own platform.bypass line",
  routes: [/^POST \/api\/system\/staff\/[^/]+\/deactivate$/i], audit: "platform",
});
