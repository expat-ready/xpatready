// FO-12s (R1.36; concept screens/fo-12s-automation r2): the shapes and words of the follow-up, Message many and lead
// assignment screens, on the routes FO-12b/c and FO-10 keep stable (no new endpoint):
//   GET  /api/front-office/automation/leads/:id | prospects/:id            agent/prospect:show      going-cold mark and "Enrolled in"
//   POST /api/front-office/automation/leads/:id/follow-up | prospects/…    agent/prospect:sequence  { recipeKey }
//   POST /api/front-office/message-many/preview, POST /message-many,
//   GET  /message-many/:id, POST /message-many/:id/cancel                  agent/communication:bulk-send
//   GET  /api/front-office/assignment-rules, POST, POST /:id/off           agent/prospect:configure-source
// Parsed at the edge, so a changed answer fails loudly, not on a screen.
import { z } from "zod";

export const KEYS = { show: "agent/prospect:show", sequence: "agent/prospect:sequence", bulk: "agent/communication:bulk-send", assign: "agent/prospect:configure-source", sharing: "agent/firm-capability:manage" } as const;
export const MM_PATH = "/front-office/message-many";
export const MM_PAGE = "/front-office/message-many";
export const ASSIGN_PAGE = "/front-office/settings/assignment";
export const ASSIGN_PATH = "/front-office/assignment-rules";
/** The one list Message many reads today (FO-12c LIST_KIND); the clients list is not known yet in the engine. */
export const LIST_KIND = "fo.sales.leads";
/** "Write my own" (concept Q2, challenge B1): the firm's templates use merge fields Message many refuses, so R1 sends the
 *  person's own words under this key until AG-12 adds a "Message many" template use. */
export const OWN_WORDS_KEY = "fo.message_many";
export const MERGE_FIELDS = [{ field: "{{ first_name }}", label: "First name" }, { field: "{{ full_name }}", label: "Full name" }, { field: "{{ firm_name }}", label: "Firm name" }] as const;

/** The follow-ups a person may add someone to by hand (FO-12b FOLLOW_UPS), with the library's labels. The recipes read needs
 *  agent/template:configure, which Case Managers and Officers lack (challenge M2), so the labels live here and no On/Off is
 *  shown: an off follow-up is refused in the server's words. */
export const FOLLOW_UPS = [
  { key: "fo.going_cold", label: "Going-cold follow-up", about: "A check-in, then one more three days later, then a last note." },
  { key: "fo.no_show", label: "No-show recovery", about: "An offer to book a new time, then a reminder two days later." },
  { key: "fo.post_consult", label: "Post-consult follow-up", about: "A thank-you with next steps, then a follow-up three days later." },
] as const;
export type FollowUpKey = (typeof FOLLOW_UPS)[number]["key"];

const iso = z.string();
export const Step = z.object({ position: z.number(), dueAt: iso, state: z.string(), reason: z.string().nullable(), outboxId: z.string().nullable(), doneAt: iso.nullable() });
export const Run = z.object({ id: z.string(), recipeKey: z.string(), label: z.string(), state: z.string(), exitReason: z.string().nullable(), startedAt: iso, endedAt: iso.nullable(), steps: z.array(Step) });
export type Run = z.infer<typeof Run>;
export const RecordAutomation = z.object({
  goingCold: z.object({ cold: z.boolean(), openDays: z.number(), since: iso, lastActivityAt: iso }).nullable(),
  enrolledIn: z.array(Run),
});
export type RecordAutomation = z.infer<typeof RecordAutomation>;
export const Added = z.object({ started: z.literal(true), runId: z.string(), recipeKey: z.string() });

/** A step's state in words (concept BR-4): Queued, Sent, Skipped: <reason>, Waiting for approval, Cancelled: <reason>. */
export function reasonWords(reason: string | null): string {
  if (!reason) return "";
  const r = reason.trim();
  if (/^NO_CONSENT\b/.test(r)) return "no consent";
  if (/^WITHDRAWN\b/.test(r)) return "consent withdrawn";
  if (/^ADDRESS_UNSUBSCRIBED\b|^SUPPRESSED: (UNSUBSCRIBE|STOP)\b/.test(r)) return "unsubscribed";
  if (/^SUPPRESSED: COMPLAINT\b/.test(r)) return "marked as spam";
  if (/^SUPPRESSED\b/.test(r)) return "address not usable";
  if (/^QUIET: not started/.test(r)) return "not started (quiet)";
  if (/^QUIET\b/.test(r)) return "quiet state not known";
  if (/^[A-Z_]+(: |$)/.test(r)) return r.replace(/^([A-Z_]+)/, (m) => m.toLowerCase().replace(/_/g, " ")).replace(/: .*$/, "");
  return r;
}
export function stepWords(s: Pick<z.infer<typeof Step>, "state" | "reason">): string {
  const why = reasonWords(s.reason);
  switch (s.state) {
    case "QUEUED": return "Queued";
    case "SUCCESS": return "Sent";
    case "SKIPPED": return why ? `Skipped: ${why}` : "Skipped";
    case "AWAITING_APPROVAL": return "Waiting for approval";
    case "CANCELLED": return why ? `Cancelled: ${why}` : "Cancelled";
    case "FAILED": return why ? `Not sent: ${why}` : "Not sent";
    default: return s.state.charAt(0) + s.state.slice(1).toLowerCase().replace(/_/g, " ");
  }
}
export const runWords = (r: Pick<Run, "state" | "exitReason">) => r.state === "RUNNING" ? "Running" : `Ended: ${r.exitReason ?? "no reason recorded"}`;
/** Status never by colour alone (BR-10): the tone only repeats the words. */
export const stepTone = (state: string) => state === "SUCCESS" ? "ok" : state === "SKIPPED" || state === "FAILED" ? "warn" : state === "CANCELLED" ? "neutral" : "info";

// ------------------------------------------------------------------------------------------------ Message many
export const MmFilter = z.object({ view: z.string().optional(), source: z.array(z.string()).optional(), owner: z.string().optional(), from: z.string().optional(), to: z.string().optional() });
export type MmFilter = z.infer<typeof MmFilter>;
export const Preview = z.object({
  previewKey: z.string(), total: z.number(), willSend: z.number(), skipped: z.number(), byReason: z.record(z.string(), z.number()), line: z.string(),
  people: z.array(z.object({ partyId: z.string(), leadId: z.string(), leadNumber: z.string(), name: z.string(), eligibility: z.string(), reason: z.string().nullable() })),
});
export type Preview = z.infer<typeof Preview>;
export const Sent = z.object({ id: z.string(), state: z.string(), recipientCount: z.number(), skippedCount: z.number() });
export const Results = z.object({
  id: z.string(), state: z.string(), channel: z.string(), subject: z.string(), startedAt: iso, finishedAt: iso.nullable(), cancelledAt: iso.nullable(),
  preview: z.object({ willSend: z.number(), skipped: z.number() }),
  totals: z.object({ recipients: z.number(), sent: z.number(), skipped: z.number(), opened: z.number(), replied: z.number(), cancelled: z.number() }),
  people: z.array(z.object({ partyId: z.string(), leadId: z.string().nullable(), name: z.string(), eligibility: z.string(), sendState: z.string().nullable(), reason: z.string().nullable(), sentAt: iso.nullable(), openedAt: iso.nullable(), repliedAt: iso.nullable() })),
});
export type Results = z.infer<typeof Results>;
export const SendList = z.array(z.object({ id: z.string(), state: z.string(), channel: z.string(), subject: z.string(), startedAt: iso, recipients: z.number(), sent: z.number(), skipped: z.number() }));
export const Cancelled = z.object({ id: z.string(), state: z.string(), cancelled: z.number(), sentCount: z.number() });
/** A preview's reason with a capital, or "Will get it" (AG-2-91 rule 5's words, the server's). */
export const personReason = (p: { eligibility: string; reason: string | null }) => p.eligibility === "ELIGIBLE" ? "Will get it" : p.reason ? p.reason.charAt(0).toUpperCase() + p.reason.slice(1) : "Skipped";
export function recipientWords(p: { eligibility: string; sendState: string | null; reason: string | null }): string {
  if (p.eligibility !== "ELIGIBLE" && p.sendState === null) return `Skipped: ${p.reason ?? "no reason"}`;
  switch (p.sendState) {
    case "SENT": return "Sent";
    case "QUEUED": return "Queued";
    case "CANCELLED": return "Cancelled";
    case "SKIPPED": return `Skipped: ${p.reason ?? "checked again at send time"}`;
    case "FAILED": return "Not sent";
    default: return p.sendState ? p.sendState.charAt(0) + p.sendState.slice(1).toLowerCase().replace(/_/g, " ") : "Skipped";
  }
}
export const SEND_STATE: Record<string, string> = { SENDING: "Sending", SENT: "Sent", CANCELLED: "Cancelled" };

// ------------------------------------------------------------------------------------------------ assignment (FO-10)
export const Rule = z.object({ id: z.string(), door: z.string().nullable(), serviceId: z.string().nullable(), serviceLabel: z.string().nullable(), serviceActive: z.boolean().nullable(), strategy: z.string(), ownerStaffId: z.string().nullable(), eligibleStaffIds: z.array(z.string()), active: z.boolean(), updatedAt: iso });
export type Rule = z.infer<typeof Rule>;
export const Rules = z.array(Rule);
/** The doors a rule may name (FO-10 RULE_DOORS); a lead added by hand belongs to its adder (AG-2-13b), so it is not offered. */
export const DOORS = [{ value: "WEB_FORM", label: "Web form" }, { value: "BOOKING", label: "Booking" }] as const;
export const doorWords = (d: string | null) => d === null ? "Any door" : DOORS.find((x) => x.value === d)?.label ?? d;
/** QA-894: the going-cold mark carries the firm's setting `n` (the mark shows once n open days pass with no activity), not
 *  the count since the last activity, so it says "n or more": a lead idle for 40 days never reads "for 7 open days". */
export const goingColdWords = (n: number) => `No activity for ${n} or more open ${n === 1 ? "day" : "days"}`;
