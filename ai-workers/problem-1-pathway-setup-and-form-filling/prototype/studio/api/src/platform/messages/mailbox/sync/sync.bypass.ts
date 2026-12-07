// PF-19mi part 3: the mailbox sweep's bypass use (P-785 (2): declared beside its module, never on the frozen list).
import { defineBypassUse } from "../../../firm-scope.ts";

export const MAILBOX_SWEEP_BYPASS = defineBypassUse("job:messages.mailbox.sweep", {
  why: "the 5-minute mailbox sweep lists which firms have a connected mailbox, then queues each firm's sync, which runs in its own firm scope (PF-19mi, AG-10-62)",
  routes: [], outside: true, audit: "per-firm",
});
