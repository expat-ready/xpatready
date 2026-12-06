// PF-117 part 3 (R1.117; SA-7-4, -5, -6, -10, -15, -22, -23, -30; SA-2-26): the Staff page's and the accept-invite page's
// answers and words. The shapes are PF-117 part 1's and part 2's (api/src/platform/system-identity/invites.ts list, staff.ts
// answers, system-console/account-manager.ts handover), read as answered; the page never re-sorts or re-judges a status.
import { z } from "zod";

export const STAFF_LIST_KEY = "system/platform-user:list";
export const STAFF_MANAGE_KEY = "system/platform-user:manage";   // invite, resend, cancel, reactivate, reset two-step (Owner, SA7-D5)
export const STAFF_REMOVE_KEY = "system/platform-user:remove";   // deactivate, end sessions (Owner and Admin, SA7-D5)
export const FIRM_EDIT_KEY = "system/firm:edit";                 // set an account manager, the handover (part 2)

export const STAFF_STATUSES = ["Invited", "Invite expired", "Setup incomplete", "Active", "Deactivated"] as const;
export type StaffStatus = (typeof STAFF_STATUSES)[number];

/** SA-07 v2.17 §2 (the roles table, "What they do"), one line each for the Invite form (SA7-D15: "each shown with a
 *  one-line job description"). The codes and names are the server's (keys.ts SYSTEM_ROLES). */
export const ROLES: { code: string; name: string; job: string }[] = [
  { code: "platform-owner", name: "Platform Owner", job: "Owns the platform: invites and manages staff, approves live plan and price changes, sets security settings." },
  { code: "platform-admin", name: "Admin", job: "Creates firms, sends sign-up links and looks after assigned firms as their account manager." },
  { code: "platform-support", name: "Support", job: "Answers firm issues; opens read-only support sessions." },
  { code: "platform-billing-ops", name: "Billing", job: "Plans, price change requests, discounts, refunds and the overdue list." },
  { code: "platform-content-publisher", name: "Content publisher", job: "Writes and publishes the country packs and firm starter templates, for their countries." },
  { code: "platform-auditor", name: "Auditor", job: "Reads the audit trail, Activity and the support-sessions list; read-only." },
];
export const CONTENT_PUBLISHER = "platform-content-publisher";
/** SA7-D15: countries show only when Content publisher is ticked, pre-set to Canada. */
export const DEFAULT_COUNTRY = "CA";

export const StaffRow = z.object({
  staffId: z.string(), name: z.string(), email: z.string(),
  roles: z.array(z.object({ code: z.string(), name: z.string() })),
  status: z.enum(STAFF_STATUSES), lastSignInAt: z.string().nullable(), countries: z.array(z.string()),
});
export type StaffRow = z.infer<typeof StaffRow>;
export const StaffList = z.object({ staff: z.array(StaffRow) }).passthrough();

const ManagedFirm = z.object({ firmId: z.string(), name: z.string() });
const Eligible = z.object({ staffId: z.string(), name: z.string(), roles: z.array(z.string()) });
export const Handover = z.object({ firms: z.array(ManagedFirm), eligible: z.array(Eligible) });
export type Handover = z.infer<typeof Handover>;
/** A deactivation's (or a role change's) answer: the firms the person managed, for the handover prompt (SA-7-30). */
export const Deactivated = z.object({ staffId: z.string(), handover: Handover.nullable().optional() }).passthrough();

export const InviteLook = z.object({ name: z.string(), email: z.string(), next: z.enum(["password", "second-step"]), expiresAt: z.string() });
export type InviteLook = z.infer<typeof InviteLook>;
export const InviteAccepted = z.object({ next: z.string().nullable().optional(), staffId: z.string() }).passthrough();

export type RowAction = "resend" | "cancel" | "deactivate" | "reactivate" | "reset" | "end";
/** Which row actions a status offers; the keys decide who sees them (SA7-D5). The server refuses anything else in words. */
/** SA7-D5: the lighter removal actions are refused on a privileged target (a Platform Owner) unless the actor holds Manage
 *  staff, so they are not offered there (breaker r1 m5). */
export function actionsFor(status: StaffStatus, keys: string[], privileged = false): RowAction[] {
  const manage = keys.includes(STAFF_MANAGE_KEY), remove = keys.includes(STAFF_REMOVE_KEY) && (!privileged || manage);
  const out: RowAction[] = [];
  if (status === "Deactivated") { if (manage) out.push("reactivate"); return out; }
  if (status !== "Active" && manage) out.push("resend", "cancel");
  if (status === "Active" && manage) out.push("reset");
  if (status === "Active" && remove) out.push("end");
  if (remove) out.push("deactivate");
  return out;
}

export const STAFF_COPY = {
  title: "Staff",
  lead: "ExpatReady's own staff: who they are, their roles and where their access stands. Times in UTC.",
  invite: "Invite new staff member",
  inviteTitle: "Invite a staff member",
  inviteLead: "They get one email with a link that works for 72 hours. The email must be on an approved company domain.",
  showDeactivated: "Show deactivated",
  empty: "No staff match these filters.",
  loadFailed: "The staff list could not be loaded.",
  never: "Never",
  action: { resend: "Resend invite", cancel: "Cancel invite", deactivate: "Deactivate", reactivate: "Reactivate", reset: "Reset two-step", end: "End sessions" } satisfies Record<RowAction, string>,
  done: {
    invite: (email: string) => `Invite sent to ${email}. The link works for 72 hours.`,
    resend: (name: string) => `A new invite was sent to ${name}. The earlier link no longer works.`,
    cancel: (name: string) => `${name}'s invite was cancelled. Its link no longer works.`,
    deactivate: (name: string) => `${name} was deactivated. Their password and second step were removed and their sessions ended.`,
    reactivate: (name: string) => `${name} was reactivated. They get a fresh invite and set a new password and second step, as a new hire.`,
    reset: (name: string) => `${name}'s second step was reset. Their sessions ended; they set up a new second step at their next sign-in.`,
    end: (name: string) => `${name}'s sessions were ended. They sign in again to continue.`,
    handover: (n: number, to: string) => `${n} ${n === 1 ? "firm was" : "firms were"} handed over to ${to}.`,
  },
  confirm: {
    deactivate: "Their password and second step are removed and every session ends at once. Firms they manage can be handed over next.",
    reactivate: "They get a fresh invite, and set a new password and a new second step, as a new hire.",
    reset: "Their sessions end at once and they set up a new second step at their next sign-in. Confirm you checked who they are another way first.",
    end: "Every session they have open ends at once. Nothing else changes.",
    cancel: "The invite link stops working. You can send a new invite later.",
    resend: "A new link is sent and the earlier one stops working.",
  } satisfies Partial<Record<RowAction, string>>,
  verified: "I checked who they are another way (a call or a video meeting).",
  reasonLabel: "Reason",
  reasonHint: "Required. Kept on the audit trail.",
  reasonNeeded: "Give a reason. Nothing was sent.",
  ownerReason: "Giving the Platform Owner role needs a written reason.",
  ownerReasonHint: "Required for the Platform Owner role. Kept on the audit trail.",
  handoverTitle: "Hand over their firms",
  handoverLead: (name: string, n: number) => `${name} was the account manager of ${n} ${n === 1 ? "firm" : "firms"}. Until you hand them over, our staff see "account manager inactive" on them and their alerts go to the team inbox.`,
  handoverTo: "Move them to",
  handoverAll: (n: number) => `Move all ${n} ${n === 1 ? "firm" : "firms"}`,
  handoverLater: "Later",
  handoverNone: "No other active Platform Owner or Admin can take them yet. Hand them over later from the Firms page.",
  handoverNoKey: "You cannot hand firms over: a Platform Owner or Admin does it from here or from the Firms page.",
} as const;

export const ACCEPT_COPY = {
  title: "Set up your staff account",
  checking: "Checking your invite link…",
  noToken: "This page needs the link from your invite email. Open the link in the email again, or ask a Platform Owner to send a new invite.",
  greeting: (name: string, email: string) => `Welcome, ${name}. You are setting up ${email} for ExpatReady's staff console.`,
  expires: (when: string) => `This link works until ${when}.`,
  step1: "Step 1 of 2: set a password",
  step2: "Step 2 of 2: set up your second step",
  passwordLabel: "Password",
  passwordHint: "At least 12 characters. Not your email address.",
  confirmLabel: "Type it again",
  mismatch: "The two passwords are not the same.",
  tooShort: "Use at least 12 characters.",
  savePassword: "Save password",
  secondStepLead: "On this demo the second step is a stand-in: no app is needed. In the live product you scan a code with an authenticator app.",
  secondStepDone: "Set up my second step",
  doneTitle: "You are all set",
  done: "Your password and second step are set. Sign in to the console with your work email.",
  signIn: "Go to the sign-in",
  linkFailed: "Link not working",
} as const;
