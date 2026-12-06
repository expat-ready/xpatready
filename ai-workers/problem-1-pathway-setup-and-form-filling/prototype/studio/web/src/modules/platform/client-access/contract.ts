// PF-4ps part (c) (R1.62; concept screens/R1.62/concept.md BR-9, BR-10; PF-4pw's routes): one client's portal access as
// the staff panel reads it, and which action each state and key allows. The server decides every action; this table only
// decides which buttons are drawn (a button the state or the person's keys do not allow is never drawn, BR-9).
import { z } from "zod";

export const PORTAL_KEY = { list: "agent/portal:list", invite: "agent/portal:invite", manage: "agent/portal:manage" } as const;

export const PortalStatus = z.enum(["NOT_INVITED", "PENDING_ACTIVATION", "ACTIVE", "SUSPENDED", "REVOKED"]);
export type PortalStatus = z.infer<typeof PortalStatus>;
export const Invitation = z.object({ id: z.string(), sentAt: z.string(), expiresAt: z.string(), state: z.enum(["LIVE", "USED", "VOIDED", "EXPIRED"]) });
export type Invitation = z.infer<typeof Invitation>;
/** GET /api/platform/clients/:personId/portal, and every action's answer (the sends add `sent` and `message`). */
export const PortalAccess = z.object({
  personId: z.string(), status: PortalStatus, lastSignInAt: z.string().nullable(), sessionMayBeOpen: z.boolean(),
  invitations: z.array(Invitation), moreInvitations: z.boolean(),
  sent: z.boolean().optional(), message: z.string().nullable().optional(),
});
export type PortalAccess = z.infer<typeof PortalAccess>;

/** How an action asks: at once, a side panel with a required reason, or a yes/no with an optional reason (BR-11). */
export type Ask = "now" | "reason" | "confirm";
export type Action = { id: "invite" | "resend" | "reinvite" | "suspend" | "unsuspend" | "revoke" | "endSessions"; path: string; key: string; ask: Ask };
const A: Record<Action["id"], Action> = {
  invite: { id: "invite", path: "invite", key: PORTAL_KEY.invite, ask: "now" },
  resend: { id: "resend", path: "resend", key: PORTAL_KEY.invite, ask: "now" },
  reinvite: { id: "reinvite", path: "reinvite", key: PORTAL_KEY.manage, ask: "now" },
  suspend: { id: "suspend", path: "suspend", key: PORTAL_KEY.manage, ask: "reason" },
  unsuspend: { id: "unsuspend", path: "unsuspend", key: PORTAL_KEY.manage, ask: "now" },
  revoke: { id: "revoke", path: "revoke", key: PORTAL_KEY.manage, ask: "confirm" },
  endSessions: { id: "endSessions", path: "sessions/end", key: PORTAL_KEY.manage, ask: "confirm" },
};
/** BR-9: the actions each state allows, the state's main step first (it is the filled button). */
export const ACTIONS: Record<PortalStatus, Action[]> = {
  NOT_INVITED: [A.invite],
  PENDING_ACTIVATION: [A.resend, A.revoke],
  ACTIVE: [A.suspend, A.endSessions, A.revoke],
  SUSPENDED: [A.unsuspend, A.revoke],
  REVOKED: [A.reinvite],
};
export const allowedActions = (status: PortalStatus, keys: readonly string[]) => ACTIONS[status].filter((a) => keys.includes(a.key));
export const portalPath = (personId: string, action?: Action) => `/platform/clients/${encodeURIComponent(personId)}/portal${action ? `/${action.path}` : ""}`;
/** The panel shows the newest few invitations; the rest behind "Show all" (challenge m3: the API lists up to 20). */
export const HISTORY_SHOWN = 5;
// round 2 (breaker M1): the audit line keeps at most 200 characters of a reason (ports/audit.ts DetailScalar), though PF-4pw's rule
// says 300; the panel offers 200 until a runtime row settles the server (Question for the tech lead on #5371).
export const REASON_MAX = 200;
