// FO-12b (R1.36; P-785 (2)): the front office's automation poller reads every firm's new lead, prospect and booking
// events (module_event is walled, PF-12) and lists the firms whose going-cold follow-up is on. Only the reads cross
// firms: each start, end and scan then runs as its own firm (withFirm), never on this use; each firm read is touched
// once a run (touchFirms: one platform.bypass line in that firm's trail).
import { defineBypassUse } from "../../../platform/firm-scope.ts";

export const RECIPES_POLL_USE = defineBypassUse("front-office.automation.poll", {
  why: "every few seconds, every firm's new lead.created, lead.closed, lead.engaged, prospect.won, prospect.lost, booking.scheduled, booking.no_show and booking.completed events are listed, and every few minutes the firms with the going-cold follow-up on (each is then handled as its own firm, never on this use) (FO-12b, R1.36)",
  routes: [], outside: true, audit: "per-firm",
});
