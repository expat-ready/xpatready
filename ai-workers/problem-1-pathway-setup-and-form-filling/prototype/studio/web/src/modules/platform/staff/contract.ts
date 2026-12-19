// PF-6 part 2a (concept pf-6-staff r2 §3, §4, §6): the shapes the staff screens read from PF-4/PF-4b/PF-6r's routes,
// parsed at the edge, and the six starter roles in SA-06 Appendix C's plain words. No imports from the app, so a test
// reads it in Node. The screens show what the API answers; the server decides every rule.
import { z } from "zod";
import { dateTimeWords, zoneWords as zoneCaption } from "../../../lib/format.ts";   // the one formatter (cluster G); relative and pure, so a test still reads this file in Node

/** `booked`: the limit is a lower plan booked for the renewal, named in `plan` (QA-774). */
export const Seats = z.object({ used: z.number(), limit: z.number(), plan: z.string().nullable(), booked: z.boolean().optional(), line: z.string() });
export const StaffRow = z.object({
  id: z.string(), displayName: z.string(), email: z.string(), roles: z.array(z.string()), status: z.string(),
  twoStep: z.object({ method: z.string().nullable() }).passthrough().nullable(), lastSignInAt: z.string().nullable(), licensed: z.boolean(),
});
export type StaffRow = z.infer<typeof StaffRow>;
/** `zone`: the firm's zone (QA-1365), for the dates the Team table writes. */
export const StaffList = z.object({ staff: z.array(StaffRow), seats: Seats, zone: z.string() });
/** QA-1365: a moment in words in the firm's zone, "16 Dec 2026, 06:54"; null is "Never" (never toLocaleString()). */
export const whenWords = (iso: string | null, zone: string) => (iso ? dateTimeWords(iso, zone) : "Never");
/** "Toronto time" for America/Toronto, "UTC" for UTC: named once under the table. */
export const zoneWords = (zone: string) => zoneCaption(zone);
export const Person = StaffRow.extend({ deactivationReason: z.string().nullable() });
export const Invitation = z.object({ id: z.string(), email: z.string(), roles: z.array(z.string()), status: z.string(), createdAt: z.string(), expiresAt: z.string() });
export type Invitation = z.infer<typeof Invitation>;
export const Invitations = z.object({ invitations: z.array(Invitation) });
export const RoleKey = z.object({ key: z.string(), class: z.enum(["GENERAL", "MONEY", "LICENCE"]), scope: z.string() });
export const Role = z.object({ role: z.string(), keys: z.array(RoleKey), moneyKeys: z.number(), licenceKeys: z.number() });
export type Role = z.infer<typeof Role>;
export const Roles = z.object({ roles: z.array(Role) });

/** SA-06 Appendix C, "Shape" column, in plain words (concept §4: never AG-01's older example line, never a key). */
export const ROLE_WORDS: Record<string, { label: string; can: string; cannot: string }> = {
  OWNER: { label: "Owner", can: "Everything, including the Owner-only actions: cancel the plan, connect the payment account, the firm profile, the firm data export, support access, switching AI", cannot: "Nothing is held back" },
  ADMIN: { label: "Admin", can: "Staff, roles, settings and billing payments; everything else except the Owner-only actions", cannot: "Owner-only actions; case and form sign-off and reopen; plan upgrade, downgrade and billing details; legal settings" },
  CASE_MANAGER: { label: "Case Manager", can: "All case work, including approvals, assigning, exports and dashboards", cannot: "Staff, roles, settings or billing set-up" },
  CASE_OFFICER: { label: "Case Officer", can: "Day-to-day work on cases, clients, prospects, documents, notes, tasks and forms; passes critical warnings", cannot: "Other approvals, settings or exports" },
  BILLING_FINANCE: { label: "Billing and finance", can: "Billing work, billing views and financial reports, time entries, reminders; reads notes", cannot: "Case work" },
  READ_ONLY: { label: "Read only", can: "View, list and open records; their own reports and time entries", cannot: "Change anything" },
  // SALES-ROLE (P-1049, SA6-D12): the keys of migration 20261217100100_platform__sales_intake_keys, in words.
  SALES_INTAKE: { label: "Sales / Intake", can: "Leads and prospects, bookings, retainers (draft and send); sees the client and case lists", cannot: "Open a client or case, forms, documents, invoices, payments, reports or settings" },
};
export const roleLabel = (r: string) => ROLE_WORDS[r]?.label ?? r;
/** The one always-visible line under a role choice (AG-1-69). */
export const roleLine = (roles: readonly string[]) => roles.map((r) => `${roleLabel(r)}: ${ROLE_WORDS[r]?.can ?? ""} · not: ${ROLE_WORDS[r]?.cannot ?? ""}`).join("; ");
/** A permission key in words (agent/billing-report:view → "Billing report: view"); shown only in the money and licence groups. */
export const keyWords = (k: string) => { const [noun, verb] = k.replace(/^agent\//, "").split(":"); const n = noun.replace(/-/g, " "); return `${n.charAt(0).toUpperCase()}${n.slice(1)}: ${(verb ?? "").replace(/[-.]/g, " ")}`; };

/** The roles a person may give: those whose every key they hold (SA-6-29), Owner only by an Owner and never at invite
 *  (BR-1). The server checks the same and its refusal is shown word for word; this only keeps the picker honest. */
export function givable(roles: readonly Role[], me: { roles: readonly string[]; keys: readonly string[] }, atInvite: boolean) {
  const held = new Set(me.keys);
  return roles.filter((r) => (r.role === "OWNER" ? !atInvite && me.roles.includes("OWNER") : r.keys.every((k) => held.has(k.key)))).map((r) => r.role);
}
/** The money keys the added roles bring, counted once (as PF-6m's audit line counts them). */
export function moneyKeysAdded(roles: readonly Role[], added: readonly string[]) {
  return new Set(roles.filter((r) => added.includes(r.role)).flatMap((r) => r.keys.filter((k) => k.class === "MONEY").map((k) => k.key))).size;
}
export const moneyLine = (name: string, n: number) => `This gives ${name} ${n} money ${n === 1 ? "permission" : "permissions"}.`;
export const STATUS_WORDS: Record<string, string> = { ACTIVE: "Active", SUSPENDED: "Suspended", DEACTIVATED: "Inactive", PENDING: "Invited", EXPIRED: "Invitation expired" };
export const shownName = (s: { displayName: string; status: string }) => (s.status === "DEACTIVATED" ? `(Inactive) ${s.displayName}` : s.displayName);

/** TEAM-RESET-TWO-STEP (R1.5; brief 2026-12-19-17): who may see "Reset two-step" on a person's panel, by the door's own
 *  rules (api/src/platform/identity/session/service.ts resetTwoStep): the key agent/staff:manage, an Owner or Admin,
 *  never their own, an Owner's only by an Owner; and, by the brief ("an active person's panel"), an active person only,
 *  stricter than the door, which refuses only a deactivated person (a suspended one: the PR's Question). The door still
 *  decides; this only hides a button bound to be refused. Words from our own staff's console (modules/system/staff-contract.ts, PF-117). */
export function canResetTwoStep(me: { staffId: string; roles: readonly string[]; keys: readonly string[] }, p: { id: string; roles: readonly string[]; status: string }): boolean {
  if (!me.keys.includes("agent/staff:manage") || !(me.roles.includes("OWNER") || me.roles.includes("ADMIN"))) return false;
  if (p.id === me.staffId || p.status !== "ACTIVE") return false;
  return !p.roles.includes("OWNER") || me.roles.includes("OWNER");
}
export const RESET_TWO_STEP = {
  button: "Reset two-step",
  title: (name: string) => `Reset ${name}'s two-step sign-in?`,
  words: (name: string) => `${name}'s sessions end at once and they set up a new second step at their next sign-in. We email them that it was reset. Confirm you checked who they are another way first.`,
  verified: "I checked who they are another way (a call or a video meeting).",
  tickFirst: "Tick that you checked who they are first.",
  done: (name: string) => `${name}'s second step was reset. Their sessions ended; they set up a new second step at their next sign-in.`,
  need: "reset a person's two-step sign-in",
} as const;
