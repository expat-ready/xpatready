// CS-W4 part 2 (R1.3; BACKLOG row CS-W4-pl): the case side's demo inbox (GET /api/demo/inbox, stand-in SI-20) lists the
// link and code emails sent to one address, whatever firm's case sent them, as the platform demo inbox does for its own
// mail (platform.demo.inbox, PF-19b). demo_message is walled since CS-W4 part 2, and the inbox has no firm of its own.
// Demo workspace only (404 elsewhere); each firm whose message is listed gets its own platform.bypass line first.
import { defineBypassUse } from "./platform/firm-scope.ts";

export const CASE_DEMO_INBOX = defineBypassUse("case.demo.inbox", {
  why: "the case side's demo inbox lists every demo firm's link and code emails by address; demo workspace only (SI-20, CS-W4 part 2)",
  routes: [/^GET \/api\/demo\/inbox$/i], direct: true, audit: "per-firm",
});
