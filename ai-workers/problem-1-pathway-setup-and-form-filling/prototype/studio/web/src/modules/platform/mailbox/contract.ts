// PF-19ms (R1.52, PR 1): what the mailbox screens read from the API, and their words (concept screens/R1.52 §5).
// The server decides every rule (who sees which mailbox, entry or record; who may link); these pages only draw it.
import { z } from "zod";

export const MailboxView = z.object({ id: z.string(), kind: z.enum(["FIRM", "PERSONAL"]), provider: z.string(), address: z.string(), isMain: z.boolean(), status: z.string(), lastCheckedAt: z.string().nullable(), lastErrorCode: z.string().nullable() });
export type MailboxView = z.infer<typeof MailboxView>;
export const MailboxList = z.object({ firm: z.array(MailboxView).nullable(), mine: z.array(MailboxView), canConnectFirm: z.boolean(), provider: z.string().nullable() });
export const ConnectAnswer = z.object({ url: z.string() });

export const RecordLabel = z.object({ record: z.object({ kind: z.string(), id: z.string() }), label: z.string() });
export type RecordLabel = z.infer<typeof RecordLabel>;
export const UnmatchedView = z.object({ id: z.string(), emailId: z.string(), mailbox: z.enum(["FIRM", "PERSONAL"]), via: z.string(), from: z.string(), subject: z.string().nullable(), sentAt: z.string(), suggestions: z.array(RecordLabel), moreSuggestions: z.number() });
export type UnmatchedView = z.infer<typeof UnmatchedView>;
export const UnmatchedPage = z.object({ total: z.number(), items: z.array(UnmatchedView), next: z.string().nullable(), canLink: z.boolean() });
export const LinkAnswer = z.object({ linked: z.literal(true), learned: z.boolean() });
/** The front office's own prospect list (FO-2), read for the Link picker's search: only what the person may see. */
export const ProspectItem = z.object({ id: z.string(), number: z.string(), name: z.string() });

export const EmailMessage = z.object({ id: z.string(), direction: z.enum(["INBOUND", "OUTBOUND"]), from: z.string(), to: z.array(z.string()), cc: z.array(z.string()), subject: z.string().nullable(), sentAt: z.string(), text: z.string().nullable() });
export const EmailThread = z.object({ key: z.string(), subject: z.string().nullable(), via: z.string(), mailbox: z.enum(["FIRM", "OWN", "COLLEAGUE"]), count: z.number(), lastAt: z.string(), messages: z.array(EmailMessage) });
export type EmailThread = z.infer<typeof EmailThread>;
export const RecordEmail = z.object({ record: z.object({ kind: z.string(), id: z.string(), label: z.string() }), total: z.number(), shown: z.number(), threads: z.array(EmailThread) });

export const KEY = { firmMailbox: "agent/integration-mail-receive:manage", resolve: "agent/communication:resolve-unmatched", view: "agent/communication:view", prospectShow: "agent/prospect:show", sendEmail: "agent/communication:send-email" } as const;
/** PF-19ms PR 2 (R1.52-F2, QA-926): what POST /api/platform/emails/:id/reply answers (PF-19mi part 2's SentAsMailbox). */
export const ReplyAnswer = z.object({ outboxId: z.string(), state: z.enum(["QUEUED", "SENT", "DELIVERED", "BOUNCED", "FAILED", "SUPPRESSED"]), reason: z.string().nullable(), repeated: z.boolean(), to: z.string(), cc: z.array(z.string()) });
export type ReplyAnswer = z.infer<typeof ReplyAnswer>;

/** The callback's reason words → plain words (BR-5). Only these are read from the address. */
export const BACK: Record<string, string> = {
  connected: "Connected.",
  cancelled: "Not connected: the sign-in was cancelled.",
  "link-not-valid": "Not connected: the sign-in link was not valid or had expired. Start again.",
  "other-browser": "Not connected: the sign-in finished in another browser. Start again in this one.",
  "code-refused": "Not connected: the provider refused the sign-in. Start again.",
  "not-allowed": "Not connected: your role can't connect this mailbox.",
  "check-failed": "Not connected: the mailbox could not be read. Try again.",
  "address-in-use": "Not connected: that address is already connected in your firm. One address has one role.",
  "not-set-up": "Not connected: connecting email is not set up on this server yet.",
  "no-permission": "Not connected: no permission was ticked on Google's screen. Tick every check box on Google's screen (or Select all), then Continue. Nothing was stored.",
  "permissions-missing": "Not connected: some permissions were not ticked on Google's screen. Tick every check box on Google's screen, then Continue. Nothing was stored.",
};
/** CONNECT-PARTIAL-GRANT: the callback's &missing= words → the permission as the person reads it; the reasons that offer Try again. */
export const MISSING: Record<string, string> = { read: "Read your email", send: "Send email for you" };
export const TRY_AGAIN_REASONS: readonly string[] = ["no-permission", "permissions-missing", "cancelled"];

export const WORDS = {
  connectionsTitle: "Connections",
  connectionsIntro: "Connect your firm's shared mailboxes, such as info@. Emails from clients file themselves to their records.",
  emailTitle: "Email",
  emailIntro: "Connect your own mailbox. Emails with your clients are filed to their records.",
  shareLine: "Emails with your clients are visible to colleagues on that client's file. Nothing else is shared.",
  connect: "Connect your email",
  gmail: "Gmail",
  check: "Check now",
  disconnect: "Disconnect",
  keep: "Cancel",
  main: "Main · Automatic messages send from this address",
  failedHint: "Disconnect it, then connect it again.",
  none: (firm: boolean) => (firm ? "No firm mailbox is connected yet." : "Your own mailbox is not connected yet."),
  status: { CONNECTED: "Connected", CHECKING: "Checking", FAILED: "Failed" } as Record<string, string>,
  checked: (at: string | null) => (at ? `Last checked ${new Date(at).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}` : "Not checked yet"),
  confirmTitle: (address: string) => `Disconnect ${address}?`,
  confirmBody: "New email stops coming in, and email that was never filed to a record is removed. Email already filed stays on its records. Disconnecting may also end this Google account's calendar connection and its connection in another firm.",
  notSetUp: "Connecting email is not set up on this server yet.",
  unmatchedTitle: "Unmatched",
  unmatchedIntro: "Emails we could not file to a record. Link each one to the right record.",
  unmatchedEmpty: "Nothing to file. Every email has found its record.",
  link: "Link",
  linkTitle: "Link this email",
  suggested: "Suggested records",
  search: "Search prospects",
  searchHint: "Type part of a name or number.",
  noResults: "No prospect matches.",
  learn: (label: string) => `Add this address to ${label}'s record?`,
  linked: "Linked.",
  alreadyLinked: "Already linked by a colleague.",
  cannotFile: "Your role can't file emails — ask a colleague.",
  pick: "Choose a record first.",
  more: (n: number) => `and ${n} more`,
  via: (v: string) => `via ${v}`,
  emailSection: "Emails",   // not "Email": the record page already has a field named Email (QA-779; Lead 46 on #5621)
  noEmail: "No email on this record yet.",
  noText: "(no text)",
  shownOf: (shown: number, total: number) => `Showing the newest ${shown} of ${total} emails.`,
  // PF-19ms PR 2 (concept BR-8, BR-9; challenge M4, M5; Lead 42 on #5482 answers 2 and 3: Reply only, no Forward yet).
  reply: "Reply",
  send: "Send",
  replyLabel: "Your reply",
  replyFrom: (via: string) => `From ${via}`,
  replyHint: "Goes to the client on this email, with every other outside address on it on copy.",
  replyEmpty: "Write something to send.",
  replyEditNotSent: "Your first Send had already gone, as first written. The changes after it were not sent. Send again to send this version as a new reply.",
  replyUnsure: "Your last Send may already have gone, so the words stay as they are until it is answered. Send again to check; it goes once.",
  replyTooLong: "This reply is longer than 100,000 characters. Shorten it, then send.",
  colleagueMailbox: "This email came to a colleague's own mailbox.",
  cannotSend: "Your role can't send emails — ask a colleague.",
  // The answer is the outbox's (QUEUED: on its way; the worker sends it). "Sent" is never claimed before the mailbox has sent it.
  replyQueued: (via: string, to: string, cc: string[]) => `Reply on its way from ${via} to ${to}${cc.length ? `, copy ${cc.join(", ")}` : ""}. It joins this thread once the mailbox has sent it.`,
  replySent: (via: string, to: string, cc: string[]) => `Reply sent from ${via} to ${to}${cc.length ? `, copy ${cc.join(", ")}` : ""}.`,
  replyFailed: "Not sent: the mailbox could not send this reply. Check the mailbox in Connections, then reply again.",
  replyStopped: "Not sent: an address on this reply is on the do-not-email list.",
};
