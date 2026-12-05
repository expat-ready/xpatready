// ports/events/bulk-send.ts — the events of Message many (front office: automation, FO-12c; AG-2-90 §9): their names
// (module_event.type) and the shape their consumer (reporting) reads. One file per owner module (P-785 (2)). Imports only
// zod. tests/check_ports_events.ts keeps every name unique across the folder.
import { z } from "zod";

/** Event names (module_event.type), one per line. */
export const BULK_SEND_EVENT = {
  /** A person clicked Send after the preview (AG-2-90 rule 4). Key bulkSendId:started. */
  BULK_SEND_STARTED: "bulk-send.started",
  /** Every recipient was handled, or the send was cancelled (AG-2-90 rules 5, 6). Key bulkSendId:completed. */
  BULK_SEND_COMPLETED: "bulk-send.completed",
} as const;

/** What both events carry: ids and counts only (never a name, address or the words). module_event.subject_id is the send's id. */
export const BulkSendPayload = z.strictObject({
  key: z.string().min(1).max(100), bulkSendId: z.string().uuid(), channel: z.enum(["EMAIL", "WHATSAPP"]),
  recipientCount: z.number().int().min(0), sentCount: z.number().int().min(0), skippedCount: z.number().int().min(0),
});
export type BulkSendPayload = z.infer<typeof BulkSendPayload>;
