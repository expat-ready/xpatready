// PF-113 part 1: a maintenance change writes firm-less rows the walls keep from a session with no firm: the Platform
// Owners' notices (PLATFORM_ACCOUNT outbox rows, PF-19p) beside the change, its event and our staff's line, in one
// transaction (P-785 (2): declared beside its module). It touches no firm's rows: one firm-less platform.bypass line.
import { defineBypassUse } from "../firm-scope.ts";

export const MAINTENANCE_CHANGE = defineBypassUse("platform.console.maintenance", {
  why: "our Platform Owner turns platform-wide maintenance mode on or off (PF-113, SA-12-20, SA-12-22): the change, its event, our staff's audit line and one platform account email to each active Platform Owner, in one transaction; no firm's rows",
  routes: [/^POST \/api\/system\/maintenance$/i], audit: "platform",
});
