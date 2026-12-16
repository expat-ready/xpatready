// PF-18np (rows rev 16.31, 16.41; brief lead-b-briefs/PF-18np.md): the shared notification port, interface and fake only.
// A caller tells one person, inside its own transaction, that one item needs them: ids only, no free text, names or
// numbers (AG-7-39 rule 10). One notification per person, item and kind (AG-7-39 rule 2; "Duplicate beats a miss", AG16-60):
// a repeat marks it unread again with the new time (PF-18n part 1, brief PF-18n1.md), never a second one.
// The call promises no delivery: the real adapter (PF-18n) checks preferences, builds the link and stores the row.
// Consumers only ADD lines to NOTIFICATION_KIND, NOTIFICATION_GROUP and NOTIFICATION_ITEM_KIND, never reorder or rename.
// This folder imports only zod and its own files.
import { z } from "zod";
const Uuid = z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, "a uuid");
/** The eight groups of AG-16 §3.3 (security emails are always on and are not a group). */
export const NotificationGroup = z.enum(["WORK_HANDED_TO_ME", "NEEDS_YOU", "MY_DEADLINES", "CLIENT_MESSAGED_ME", "MENTIONS", "TEAM_WATCH", "PAYMENTS", "FIRM_AND_CONNECTIONS"]);
export type NotificationGroup = z.infer<typeof NotificationGroup>;
/** Kind names to kebab-case strings. Each consumer row adds its own line. */
export const NOTIFICATION_KIND = {
  PORT_SELF_TEST: "port-self-test",
  CASE_STAGE_DEADLINE: "case-stage-deadline", // CS-DL1 part 2: a cited stage deadline's reminder (AG-7-94 r5)
  CASE_MILESTONE_DEADLINE: "case-milestone-deadline", // CS-DL3 part 1: a government step's due date, from IRCC's letter
  PAYMENT_ACCOUNT_DISCONNECTED: "payment-account-disconnected", // FO-7c part 1: the firm's payment account broke; the Owner's home item (AG-16-16)
  LEAD_ASSIGNED: "lead-assigned", // PF-18n part 2: a lead handed to me by the firm's rule or by someone's Assign (AG-16-10 test 1, AG-10-29a)
  VIDEO_LINK_NEEDED: "video-link-needed", // FO-3v part 1: "Add a video link for <booker>'s <time> call" (AG-4-29 rule 7, AG-16-73 1a)
  KEEP_PERIOD_PASSED: "keep-period-passed", // CS-D6 part 2: a closed client file is past the firm's keep period (SA-11-33; a reminder, weekly)
  TRUST_TO_MOVE_WAITING: "trust-to-move-waiting", // FO-7t part 3: a "To move" line has waited more than 25 days (AG-6-73 rule 5); item: the firm
  RETAINER_DECLINED: "retainer-declined", // FO-5d: the client declined a retainer; the prospect's owner (else its representative) is told (AG-5-68 r4); item: the retainer
  NOTE_MENTION: "note-mention", // CS-NT1 part 3: I was @mentioned in a note (AG-13-22); item: its case, or its case client
  IMPORT_FINISHED: "import-finished", // PF-10b part 2: my import's run or undo ended (completed, partly, failed; AG-18-22); item: the import
  DEPOSIT_REQUEST_PREPARED: "deposit-request-prepared", // R1.60 a1: a signed retainer prepared a trust deposit request, Ask me first (AG-6-61 §5.4); item: the request
  TASK_ASSIGNED: "task-assigned", // PF-29c part 2c (R1.75): a task was given to me by someone else (AG-13-2, concept PF-29f); item: the task
  FILE_QUARANTINED: "file-quarantined", // PF-F3 part 4 (R1.66): the virus check removed a stored file as unsafe; each Owner of the firm (SA-8-36); item: the file
  FILES_SCANNER_DOWN: "files-scanner-down", // PF-F3 part 5 (R1.66): the virus check has not answered for 10 minutes and the firm's files wait; each Owner of the firm (SA-8-36); item: the firm
  MAILBOX_FAILED: "mailbox-failed", // PF-19mc (R1.52): a connected mailbox stopped working (its token was refused at a check); the mailbox's person and each Owner (AG-16-16); item: the firm
  LEAD_REPLIED: "lead-replied", // PF-19mi part 3 (R1.52): an email was filed by rule to a lead or prospect I own, in a mailbox not my own (AG-10-11; AG-10-69 rule 9: lead-replied on the lead and prospect rungs); item: the lead or the prospect
  CALENDAR_DISCONNECTED: "calendar-disconnected", // FO-3s4 (R1.43): my own calendar connection was refused by its provider (AG-4-43, AG-16-16); item: the connection, opening My account → Calendar
  CARD_PAYMENT_DISPUTED: "card-payment-disputed", // CONNECT-DISPUTES-REFUNDS: a card payment was disputed by the card holder's bank, or the dispute was lost; each Owner (AG-16-16); item: the firm
  CARD_REFUND_FAILED: "card-refund-failed", // CONNECT-DISPUTES-REFUNDS: a card refund did not reach the client; each Owner (AG-16-16); item: the firm
  DOCUMENTS_CHASED: "documents-chased", // AG11-DOCCHASE (R1.63): a client was chased for documents still missing on a case whose file I own (AG-11-15); item: the case
  CORPORATE_RECRUITMENT_DUE: "corporate-recruitment-due", // CS-98c part 2 (R1.80): an LMIA file's advertising reaches its minimum (earliest recruitment complete, AG-17-23); item: the case
  CORPORATE_SUBMISSION_LATEST: "corporate-submission-latest", // CS-98c part 2 (R1.80): an LMIA file's latest submission date nears (AG-17-24); item: the case
} as const;
export type NotificationKind = (typeof NOTIFICATION_KIND)[keyof typeof NOTIFICATION_KIND];
/** Each kind's group, from AG-16 §3.3 "What is in it": a kind without a group fails the type check. */
export const NOTIFICATION_GROUP: Record<NotificationKind, NotificationGroup> = {
  [NOTIFICATION_KIND.PORT_SELF_TEST]: "NEEDS_YOU",
  [NOTIFICATION_KIND.CASE_STAGE_DEADLINE]: "MY_DEADLINES",
  [NOTIFICATION_KIND.CASE_MILESTONE_DEADLINE]: "MY_DEADLINES",
  [NOTIFICATION_KIND.PAYMENT_ACCOUNT_DISCONNECTED]: "FIRM_AND_CONNECTIONS",
  [NOTIFICATION_KIND.LEAD_ASSIGNED]: "WORK_HANDED_TO_ME",
  [NOTIFICATION_KIND.VIDEO_LINK_NEEDED]: "NEEDS_YOU",
  [NOTIFICATION_KIND.KEEP_PERIOD_PASSED]: "NEEDS_YOU",
  [NOTIFICATION_KIND.TRUST_TO_MOVE_WAITING]: "PAYMENTS",
  [NOTIFICATION_KIND.RETAINER_DECLINED]: "NEEDS_YOU",
  [NOTIFICATION_KIND.NOTE_MENTION]: "MENTIONS",
  [NOTIFICATION_KIND.IMPORT_FINISHED]: "NEEDS_YOU",
  [NOTIFICATION_KIND.DEPOSIT_REQUEST_PREPARED]: "NEEDS_YOU",
  [NOTIFICATION_KIND.TASK_ASSIGNED]: "WORK_HANDED_TO_ME",
  [NOTIFICATION_KIND.FILE_QUARANTINED]: "NEEDS_YOU",
  [NOTIFICATION_KIND.FILES_SCANNER_DOWN]: "FIRM_AND_CONNECTIONS",
  [NOTIFICATION_KIND.MAILBOX_FAILED]: "FIRM_AND_CONNECTIONS",
  [NOTIFICATION_KIND.CALENDAR_DISCONNECTED]: "FIRM_AND_CONNECTIONS",
  [NOTIFICATION_KIND.DOCUMENTS_CHASED]: "NEEDS_YOU",
  [NOTIFICATION_KIND.CORPORATE_RECRUITMENT_DUE]: "MY_DEADLINES",
  [NOTIFICATION_KIND.CORPORATE_SUBMISSION_LATEST]: "MY_DEADLINES",
  [NOTIFICATION_KIND.CARD_PAYMENT_DISPUTED]: "PAYMENTS",
  [NOTIFICATION_KIND.CARD_REFUND_FAILED]: "PAYMENTS",
  [NOTIFICATION_KIND.LEAD_REPLIED]: "CLIENT_MESSAGED_ME",
};
/** What a notification points at. Consumers add their own. */
export const NOTIFICATION_ITEM_KIND = ["case", "firm", "staff", "review-round", "case-stage", "case-milestone", "lead", "retainer", "booking", "case-client", "import", "trust-request", "task", "file", "calendar-connection", "prospect"] as const;   // lead: PF-18n part 2; retainer: FO-5d; booking: FO-3v part 1; case-client: CS-NT1 part 3 (a note's @mention); import: PF-10b part 2; trust-request: R1.60 a1; task: PF-29c part 2c; file: PF-F3 part 4 (a plat_file, no page of its own); calendar-connection: FO-3s4 (the person's own, My account → Calendar); prospect: PF-19mi part 3 (an email filed to it)
export type NotificationItemKind = (typeof NOTIFICATION_ITEM_KIND)[number];
export const NotificationKindSchema = z.enum(NOTIFICATION_KIND);
export const NotificationRecipient = z.strictObject({ staffId: Uuid });
export const NotificationItem = z.strictObject({ kind: z.enum(NOTIFICATION_ITEM_KIND), id: Uuid });
export type NotificationRecipient = z.infer<typeof NotificationRecipient>;
export type NotificationItem = z.infer<typeof NotificationItem>;
/** Checks every argument before anything is written (a ZodError on an unknown kind, item kind or a non-uuid id). */
export function parseNotify(recipient: unknown, kind: unknown, item: unknown) {
  return { recipient: NotificationRecipient.parse(recipient), kind: NotificationKindSchema.parse(kind), item: NotificationItem.parse(item) };
}
export interface NotificationPort<Tx = unknown> {
  /** Inside the caller's transaction. Promises no delivery (preferences, a deactivated person: the adapter's). */
  notify(tx: Tx, recipient: NotificationRecipient, kind: NotificationKind, item: NotificationItem): Promise<void>;
}
export type NotificationRecord = { staffId: string; kind: NotificationKind; item: NotificationItem; at: Date; read: boolean };
export type FakeNotifications = NotificationPort<unknown> & {
  sent(): NotificationRecord[];
  markRead(staffId: string, item: NotificationItem): void;
};
/** In memory. A second notify for the same person, item and kind marks its record unread with the new time and adds none. */
export function fakeNotifications(opts: { now?: () => Date } = {}): FakeNotifications {
  const records: NotificationRecord[] = [], now = opts.now ?? (() => new Date());
  const of = (staffId: string, item: NotificationItem) => records.filter((r) => r.staffId === staffId && r.item.kind === item.kind && r.item.id === item.id);
  return {
    async notify(_tx, recipient, kind, item) {
      const p = parseNotify(recipient, kind, item), same = of(p.recipient.staffId, p.item).find((r) => r.kind === p.kind);
      if (same) Object.assign(same, { read: false, at: now() });
      else records.push({ staffId: p.recipient.staffId, kind: p.kind, item: p.item, at: now(), read: false });
    },
    sent: () => records.map((r) => ({ ...r, item: { ...r.item } })),
    markRead(staffId, item) { for (const r of of(staffId, item)) r.read = true; },
  };
}
