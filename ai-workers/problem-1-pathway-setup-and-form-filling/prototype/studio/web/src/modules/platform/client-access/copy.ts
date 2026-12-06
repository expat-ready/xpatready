// PF-4ps part (c): the Portal access panel's words in one place (concept §5; English only, AG-15-37). Refusals are the
// server's own words (BR-10), never rewritten here.
import type { Action, Invitation, PortalStatus } from "./contract";

export const PANEL_TITLE = "Portal access";
export const STATUS_WORDS: Record<PortalStatus, { label: string; tone: string; line: string }> = {
  NOT_INVITED: { label: "Not invited", tone: "neutral", line: "This client has no portal login yet. Invite sends a link by email; it works once, for 7 days." },
  PENDING_ACTIVATION: { label: "Invited, waiting for the client", tone: "info", line: "The client has not set up their portal yet. Resend sends a fresh link and stops the earlier one." },
  ACTIVE: { label: "Active", tone: "ok", line: "The client can sign in and follow their cases." },
  SUSPENDED: { label: "Paused", tone: "warn", line: "Sign-in is paused; nothing is deleted. Restore gives access back." },
  REVOKED: { label: "Revoked", tone: "danger", line: "Sign-in is stopped and every session ended. The record is kept; Re-invite starts again." },
};
export const ACTION_LABEL: Record<Action["id"], string> = {
  invite: "Invite", resend: "Resend invitation", reinvite: "Re-invite", suspend: "Suspend", unsuspend: "Restore", revoke: "Revoke", endSessions: "End sessions",
};
export const DONE: Record<Action["id"], string> = {
  invite: "Invitation sent. It works once, for 7 days.", resend: "A fresh invitation is sent. The earlier link no longer works.", reinvite: "Invitation sent. It works once, for 7 days.",
  suspend: "Access paused. The client's sessions have ended.", unsuspend: "Access restored. The client signs in again.", revoke: "Access revoked. Every session has ended.", endSessions: "Every session of this client has ended.",
};
export const LAST_SIGN_IN = (at: string | null, fmt: (s: string) => string) => (at ? `Last sign-in: ${fmt(at)}` : "Last sign-in: never");
export const SESSION_OPEN = "A session may be open now.";
export const NO_ACTIONS = "You can see this client's portal access; changing it needs another role.";
export const LOAD_FAILED = "Portal access could not be loaded.";
export const NOT_AVAILABLE = "Portal access is not available for this record.";
export const TRY_AGAIN = "Try again";
export const HISTORY_TITLE = "Invitations";
export const HISTORY_EMPTY = "No invitation sent yet.";
export const HISTORY_MORE = "Older invitations are in the audit trail.";
export const INVITATION_STATE: Record<Invitation["state"], string> = { LIVE: "Live", USED: "Used", VOIDED: "Stopped", EXPIRED: "Expired" };
export const SHOW_ALL = (n: number) => `Show all ${n}`;
export const SHOW_FEWER = "Show fewer";
export const SUSPEND_TITLE = "Suspend portal access";
export const SUSPEND_DESCRIPTION = (name: string) => `${name} cannot sign in until access is restored. Their sessions end now; nothing is deleted.`;
export const REASON_LABEL = "Why is access paused?";
export const REASON_OPTIONAL = "Reason (optional)";
export const REASON_HINT = "Only your firm sees it, on the audit trail. Leave email addresses out.";
export const CANCEL = "Cancel";
export const CONFIRM: Record<"revoke" | "endSessions", { title: (n: string) => string; description: string; yes: string; no: string }> = {
  revoke: { title: (n) => `Revoke ${n}'s portal access?`, description: "Every session ends now and sign-in stops. The record is kept; you can re-invite later.", yes: "Yes, revoke", no: "No, keep access" },
  endSessions: { title: (n) => `End every portal session of ${n}?`, description: "The client is signed out on every device now and can sign in again.", yes: "Yes, end sessions", no: "No, keep them" },
};
