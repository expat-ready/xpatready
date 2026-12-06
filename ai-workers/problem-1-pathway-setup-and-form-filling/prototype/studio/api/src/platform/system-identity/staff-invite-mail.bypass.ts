// PF-117 part 1 (review I1, breaker B1): a staff invite's email is a platform account message (PF-19p: no firm), written
// in the change's own transaction (review I2), so that transaction runs on this use. PF-117 part 2 (breaker r1 M2): a
// reactivation also releases the firms the person managed (their account-manager rows and each firm's line).
import { defineBypassUse } from "../firm-scope.ts";

export const STAFF_INVITE_MAIL_USE = defineBypassUse("platform.system.staff-invite-mail", {
  why: "an invite, a Resend or a reactivation of our own staff writes its platform account email (no firm) in the change's transaction (PF-117, SA-7-5; PF-19p's row shape); a reactivation also releases the firms the person managed, each firm's own platform.bypass line (PF-117 part 2)",
  routes: [/^POST \/api\/system\/staff$/i, /^POST \/api\/system\/staff\/[^/]+\/(resend-invite|reactivate)$/i], audit: "platform",
});
